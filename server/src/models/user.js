import mongoose from "mongoose";

const bodySchema = new mongoose.Schema(
	{
		bust: { type: Number, min: 100, max: 3000 },
		waist: { type: Number, min: 100, max: 3000 },
		hip: { type: Number, min: 100, max: 3000 },
		shoulder: { type: Number, min: 100, max: 3000 },
		length: { type: Number, min: 100, max: 3000 },
	},
	{ _id: false },
);

const userSchema = new mongoose.Schema(
	{
		email: {
			type: String,
			required: true,
			unique: true,
			lowercase: true,
			trim: true,
		},

		passwordHash: {
			type: String,
			required: true,
		},

		body: {
			type: bodySchema,
			default: () => ({}),
		},

		unit: {
			type: String,
			enum: ["in", "cm"],
			default: "in",
		},
	},
	{
		timestamps: true,
	},
);

export const User = mongoose.model("User", userSchema);
