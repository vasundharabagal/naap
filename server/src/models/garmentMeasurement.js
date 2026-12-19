import mongoose from "mongoose";

const garmentMeasurementSchema = new mongoose.Schema(
	{
		userId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},

		chartId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Chart",
			required: true,
		},

		size: {
			type: String,
			required: true,
			trim: true,
		},

		part: {
			type: String,
			enum: ["bust", "waist", "hip", "shoulder", "length"],
			required: true,
		},

		measuredMm: {
			type: Number,
			required: true,
			min: 1,
		},
	},
	{
		timestamps: true,
	},
);

// One measurement per user, chart, size and body part.
garmentMeasurementSchema.index(
	{ userId: 1, chartId: 1, size: 1, part: 1 },
	{ unique: true },
);

export const GarmentMeasurement = mongoose.model(
	"GarmentMeasurement",
	garmentMeasurementSchema,
);
