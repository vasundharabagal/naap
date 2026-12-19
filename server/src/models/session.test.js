import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import { Session } from "./session.js";

describe("Session model", () => {
	it("accepts valid session data", async () => {
		const session = new Session({
			tokenHash: "hashed-session-token",
			userId: new mongoose.Types.ObjectId(),
			expiresAt: new Date(Date.now() + 86400000),
		});

		await expect(session.validate()).resolves.toBeUndefined();
	});

	it("requires tokenHash", async () => {
		const session = new Session({
			userId: new mongoose.Types.ObjectId(),
			expiresAt: new Date(Date.now() + 86400000),
		});

		await expect(session.validate()).rejects.toMatchObject({
			errors: {
				tokenHash: expect.anything(),
			},
		});
	});

	it("requires userId", async () => {
		const session = new Session({
			tokenHash: "hashed-session-token",
			expiresAt: new Date(Date.now() + 86400000),
		});

		await expect(session.validate()).rejects.toMatchObject({
			errors: {
				userId: expect.anything(),
			},
		});
	});

	it("requires expiresAt", async () => {
		const session = new Session({
			tokenHash: "hashed-session-token",
			userId: new mongoose.Types.ObjectId(),
		});

		await expect(session.validate()).rejects.toMatchObject({
			errors: {
				expiresAt: expect.anything(),
			},
		});
	});

	it("defines an automatic expiry index", () => {
		const indexes = Session.schema.indexes();

		expect(indexes).toContainEqual([
			{ expiresAt: 1 },
			{ expireAfterSeconds: 0 },
		]);
	});
});
