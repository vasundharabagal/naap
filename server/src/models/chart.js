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

chartSchema.pre("validate", function checkIncreasingSizes() {
	if (!Array.isArray(this.sizes)) return;

	for (let i = 1; i < this.sizes.length; i++) {
		const prev = this.sizes[i - 1];
		const curr = this.sizes[i];

		for (const part of ["bust", "waist", "hip"]) {
			if (
				Number.isFinite(prev[part]) &&
				Number.isFinite(curr[part]) &&
				curr[part] <= prev[part]
			) {
				this.invalidate(
					"sizes",
					`Row ${i + 1} (${curr.label}): ${part} must be larger than ${prev.label}`,
				);
				return;
			}
		}
	}
});

chartSchema.index({ brand: 1, category: 1 }, { unique: true });

export const Chart = mongoose.model("Chart", chartSchema);
