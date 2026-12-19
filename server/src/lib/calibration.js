import { GarmentMeasurement } from "../models/garmentMeasurement.js";

export async function getCalibration(chartId) {
	const rows = await GarmentMeasurement.aggregate([
		{ $match: { chartId } },
		{
			$group: {
				_id: { size: "$size", part: "$part" },
				medianMm: {
					$median: { input: "$measuredMm", method: "approximate" },
				},
				count: { $sum: 1 },
			},
		},
	]);

	const measured = {};
	for (const row of rows) {
		const { size, part } = row._id;
		measured[size] ??= {};
		measured[size][part] = {
			medianMm: row.medianMm,
			count: row.count,
		};
	}

	return measured;
}
