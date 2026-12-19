import mongoose from "mongoose";

const sizeSchema = new mongoose.Schema(
	{
		label: {
			type: String,
			required: true,
			trim: true,
		},
		bust: { type: Number, required: true, min: 1 },
		waist: { type: Number, required: true, min: 1 },
		hip: { type: Number, required: true, min: 1 },
		shoulder: { type: Number, required: true, min: 1 },
		length: { type: Number, required: true, min: 1 },
	},
	{ _id: false },
);

const chartSchema = new mongoose.Schema(
	{
		brand: {
			type: String,
			required: true,
			trim: true,
		},

		category: {
			type: String,
			enum: ["kurta"],
			default: "kurta",
			required: true,
		},

		chartType: {
			type: String,
			enum: ["garment", "body"],
			required: true,
		},

		sizes: {
			type: [sizeSchema],
			required: true,
			validate: [
				{
					validator: (sizes) => sizes.length >= 2 && sizes.length <= 10,
					message: "A chart must contain between 2 and 10 sizes",
				},
				{
					validator: (sizes) =>
						new Set(sizes.map((size) => size.label)).size === sizes.length,
					message: "Size labels must be unique",
				},
				{
					validator: (sizes) =>
						["bust", "waist", "hip"].every((part) =>
							sizes.every(
								(size, index) =>
									index === 0 || size[part] > sizes[index - 1][part],
							),
						),
					message: "Bust, waist and hip measurements must increase with size",
				},
			],
		},

		sourceUrl: {
			type: String,
			trim: true,
			default: "",
		},

		addedBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
	},
	{
		timestamps: true,
	},
);

chartSchema.index({ brand: 1, category: 1 }, { unique: true });

export const Chart = mongoose.model("Chart", chartSchema);
