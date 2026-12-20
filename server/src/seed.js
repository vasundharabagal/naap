import mongoose from "mongoose";
import connectDB from "./config/database.js";
import * as chartModule from "./models/chart.js";
import * as userModule from "./models/user.js";

const Chart = chartModule.Chart ?? chartModule.default;
const User = userModule.User ?? userModule.default;

const MM_PER_INCH = 25.4;
const PARTS = ["bust", "waist", "hip", "shoulder", "length"];

// Shown in the brand name so every seeded chart is visibly illustrative
// in the picker, the verdict and saved plans. No schema change needed.
const DEMO_LABEL = "(Demo brand, illustrative)";

// Sample garment measurements are written in inches for readability
// and converted to integer millimetres before saving.
const DEMO_CHARTS = [
	{
		name: "Naap Studio",
		sizes: {
			S: [36, 31, 38, 13.5, 42],
			M: [38, 33, 40, 14, 42],
			L: [40, 35, 42, 14.5, 43],
			XL: [42, 37, 44, 15, 43],
			XXL: [44, 39, 46, 15.5, 44],
		},
	},
	{
		name: "Everyday Ethnic",
		sizes: {
			S: [35, 30, 37, 13.5, 41],
			M: [37, 32, 39, 14, 42],
			L: [39, 34, 41, 14.5, 43],
			XL: [41, 36, 43, 15, 44],
		},
	},
	{
		name: "Classic Kurta Co.",
		sizes: {
			S: [37, 32, 39, 14, 44],
			M: [39, 34, 41, 14.5, 44.5],
			L: [41, 36, 43, 15, 45],
			XL: [43, 38, 45, 15.5, 45.5],
			XXL: [45, 40, 47, 16, 46],
		},
	},
];

function toMm(inches) {
	return Math.round(inches * MM_PER_INCH);
}

function buildSizes(sizes) {
	return Object.entries(sizes).map(([label, values]) => {
		const size = { label };
		PARTS.forEach((part, i) => {
			size[part] = toMm(values[i]);
		});
		return size;
	});
}

function buildChart(demo, userId) {
	return {
		brand: `${demo.name} ${DEMO_LABEL}`,
		category: "kurta",
		chartType: "garment",
		sizes: buildSizes(demo.sizes),
		addedBy: userId,
	};
}

// Validates with the real schema, then inserts only if the
// brand + category pair does not exist yet. Returns true if inserted.
async function upsertChart(doc) {
	await new Chart(doc).validate();

	const result = await Chart.updateOne(
		{ brand: doc.brand, category: doc.category },
		{ $setOnInsert: doc },
		{ upsert: true },
	);

	return result.upsertedCount > 0;
}

async function seedCharts(userId) {
	let inserted = 0;
	let existing = 0;

	for (const demo of DEMO_CHARTS) {
		const doc = buildChart(demo, userId);
		const wasInserted = await upsertChart(doc);
		if (wasInserted) inserted += 1;
		else existing += 1;
		console.log(`${wasInserted ? "Inserted" : "Already exists"}: ${doc.brand}`);
	}

	return { inserted, existing };
}

async function main() {
	await connectDB();

	const user = await User.findOne().sort({ _id: 1 });
	if (!user) {
		console.error(
			"No users found. Register an account in the app first, then run the seed again.",
		);
		return;
	}

	const { inserted, existing } = await seedCharts(user._id);
	console.log(`Done. Inserted: ${inserted}. Already existed: ${existing}.`);
}

try {
	await main();
} catch (error) {
	console.error("Seed failed:", error.message);
	process.exitCode = 1;
} finally {
	await mongoose.disconnect();
}
