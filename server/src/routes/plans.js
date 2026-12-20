import { Router } from "express";
import { chitText } from "../../../shared/src/chit.js";
import { TAILORING_RULES } from "../../../shared/src/rules.js";
import { planSize } from "../../../shared/src/solver.js";
import { getCalibration } from "../lib/calibration.js";
import { HttpError } from "../lib/httpError.js";
import { requireUser } from "../middleware/requireUser.js";
import { Chart } from "../models/chart.js";
import { Plan } from "../models/plan.js";

const BODY_PARTS = ["bust", "waist", "hip", "shoulder", "length"];

function assertCompleteBody(body) {
	for (const part of BODY_PARTS) {
		if (!Number.isFinite(body?.[part])) {
			throw new HttpError(
				400,
				"BODY_REQUIRED",
				"Save all body measurements before creating a plan",
				part,
			);
		}
	}
}

const router = Router();

router.use(requireUser);

router.post("/", async (req, res) => {
	// Intentionally ignore any client-supplied `result` field.
	const { chartId, fit, embroidered } = req.body ?? {};
	if (fit !== "fitted" && fit !== "straight") {
		throw new HttpError(
			400,
			"VALIDATION_ERROR",
			"Fit must be 'fitted' or 'straight'",
			"fit",
		);
	}

	assertCompleteBody(req.user.body);

	const chart = await Chart.findById(chartId);
	if (!chart) throw new HttpError(404, "NOT_FOUND", "Chart not found");

	const options = {
		fit,
		embroidered: {
			shoulder: Boolean(embroidered?.shoulder),
			hem: Boolean(embroidered?.hem),
		},
	};
	const measured = await getCalibration(chart._id);
	const result = planSize(
		req.user.body,
		chart,
		options,
		measured,
		TAILORING_RULES,
	);

	const plan = await Plan.create({
		userId: req.user._id,
		chartId: chart._id,
		fit,
		embroidered: options.embroidered,
		brand: chart.brand,
		body: req.user.body.toObject(),
		sizes: chart.sizes.map((size) => size.toObject()),
		result,
	});

	res.status(201).json({
		planId: plan._id.toString(),
		result,
		chit: chitText(result),
	});
});

router.get("/", async (req, res) => {
	const plans = await Plan.find({ userId: req.user._id })
		.sort({ createdAt: -1 })
		.limit(5);
	res.status(200).json({ plans });
});

router.get("/:id", async (req, res) => {
	const plan = await Plan.findOne({
		_id: req.params.id,
		userId: req.user._id,
	});
	if (!plan) throw new HttpError(404, "NOT_FOUND", "Plan not found");
	res.status(200).json({ plan });
});

export default router;
