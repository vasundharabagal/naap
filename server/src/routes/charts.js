import { Router } from "express";
import { TAILORING_RULES } from "../../../shared/src/rules.js";
import { toMm } from "../../../shared/src/units.js";
import { getCalibration } from "../lib/calibration.js";
import { HttpError } from "../lib/httpError.js";
import { requireUser } from "../middleware/requireUser.js";
import { Chart } from "../models/chart.js";
import { GarmentMeasurement } from "../models/garmentMeasurement.js";

const PARTS = new Set(["bust", "waist", "hip", "shoulder", "length"]);
const FLAT_DOUBLED_PARTS = new Set(["bust", "waist", "hip"]);

function escapeRegex(value) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validateMeasurementInput(chart, body) {
	const { size, part, value, unit, measuredFlat } = body ?? {};

	if (!chart.sizes.some((row) => row.label === size)) {
		throw new HttpError(
			400,
			"VALIDATION_ERROR",
			`Size "${size}" is not in this chart`,
			"size",
		);
	}
	if (!PARTS.has(part)) {
		throw new HttpError(400, "VALIDATION_ERROR", "Invalid part", "part");
	}
	if (!Number.isFinite(value) || value <= 0) {
		throw new HttpError(
			400,
			"VALIDATION_ERROR",
			"Value must be a positive number",
			"value",
		);
	}
	if (unit !== "in" && unit !== "cm") {
		throw new HttpError(
			400,
			"VALIDATION_ERROR",
			"Unit must be 'in' or 'cm'",
			"unit",
		);
	}

	const baseMm = toMm(value, unit);
	const measuredMm =
		measuredFlat && FLAT_DOUBLED_PARTS.has(part) ? baseMm * 2 : baseMm;

	return { size, part, measuredMm };
}

const router = Router();

router.get("/", async (req, res) => {
	const filter = {};
	const brand =
		typeof req.query.brand === "string" ? req.query.brand.trim() : "";
	if (brand) filter.brand = new RegExp(escapeRegex(brand), "i");

	const charts = await Chart.find(filter).sort({ createdAt: -1 });
	res.status(200).json({ charts });
});

router.get("/:id", async (req, res) => {
	const chart = await Chart.findById(req.params.id);
	if (!chart) throw new HttpError(404, "NOT_FOUND", "Chart not found");

	const measured = await getCalibration(chart._id);
	res.status(200).json({ chart, measured });
});

router.post("/", requireUser, async (req, res) => {
	const { brand, category, chartType, sizes, sourceUrl } = req.body ?? {};
	const chart = await Chart.create({
		brand,
		category,
		chartType,
		sizes,
		sourceUrl,
		addedBy: req.user._id,
	});
	res.status(201).json({ chart });
});

router.post("/:id/measurements", requireUser, async (req, res) => {
	const chart = await Chart.findById(req.params.id);
	if (!chart) throw new HttpError(404, "NOT_FOUND", "Chart not found");

	const { size, part, measuredMm } = validateMeasurementInput(chart, req.body);

	await GarmentMeasurement.findOneAndUpdate(
		{ userId: req.user._id, chartId: chart._id, size, part },
		{ $set: { measuredMm } },
		{ upsert: true, returnDocument: "after", runValidators: true },
	);

	const measured = await getCalibration(chart._id);
	const entry = measured[size]?.[part] ?? { count: 0, medianMm: 0 };

	res.status(200).json({
		count: entry.count,
		medianMm: entry.medianMm,
		applied: entry.count >= TAILORING_RULES.calibrationMinCount,
	});
});

export default router;
