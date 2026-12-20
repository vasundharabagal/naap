import mongoose from "mongoose";

const alterationSchema = new mongoose.Schema(
	{
		part: {
			type: String,
			enum: ["bust", "waist", "hip", "shoulder", "length"],
			required: true,
		},
		action: {
			type: String,
			enum: ["take_in", "let_out", "shorten", "lengthen"],
			required: true,
		},
		mm: {
			type: Number,
			required: true,
			min: 0,
		},
	},
	{ _id: false },
);

const rejectedSchema = new mongoose.Schema(
	{
		size: { type: String, required: true },
		part: {
			type: String,
			enum: ["bust", "waist", "hip", "shoulder", "length"],
			required: true,
		},
		reason: { type: String, required: true },
	},
	{ _id: false },
);

const resultSchema = new mongoose.Schema(
	{
		verdict: {
			type: String,
			enum: ["buy", "skip"],
			required: true,
		},
		size: {
			type: String,
			default: null,
		},
		decidingPart: {
			type: String,
			enum: ["bust", "waist", "hip", "shoulder", "length", null],
			default: null,
		},
		alterations: {
			type: [alterationSchema],
			default: [],
		},
		rejected: {
			type: [rejectedSchema],
			default: [],
		},
	},
	{ _id: false },
);

const snapshotBodySchema = new mongoose.Schema(
	{
		bust: { type: Number },
		waist: { type: Number },
		hip: { type: Number },
		shoulder: { type: Number },
		length: { type: Number },
	},
	{ _id: false },
);

const snapshotSizeSchema = new mongoose.Schema(
	{
		label: { type: String, trim: true },
		bust: { type: Number },
		waist: { type: Number },
		hip: { type: Number },
		shoulder: { type: Number },
		length: { type: Number },
	},
	{ _id: false },
);

const planSchema = new mongoose.Schema(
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

		fit: {
			type: String,
			enum: ["fitted", "straight"],
			required: true,
		},

		embroidered: {
			shoulder: { type: Boolean, default: false },
			hem: { type: Boolean, default: false },
		},

		brand: {
			type: String,
			trim: true,
		},

		body: {
			type: snapshotBodySchema,
		},

		sizes: {
			type: [snapshotSizeSchema],
		},

		result: {
			type: resultSchema,
			required: true,
		},
	},
	{
		timestamps: true,
	},
);

export const Plan = mongoose.model("Plan", planSchema);
