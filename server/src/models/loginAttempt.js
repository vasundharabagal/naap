import mongoose from "mongoose";

const loginAttemptSchema = new mongoose.Schema(
	{
		ip: {
			type: String,
			required: true,
		},

		attempts: {
			type: Number,
			default: 0,
			min: 0,
		},

		windowStartedAt: {
			type: Date,
			required: true,
		},

		expiresAt: {
			type: Date,
			required: true,
		},
	},
	{ timestamps: true },
);

loginAttemptSchema.index({ ip: 1 }, { unique: true });

loginAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const LoginAttempt = mongoose.model("LoginAttempt", loginAttemptSchema);
