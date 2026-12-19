import { describe, expect, it } from "vitest";
import { LoginAttempt } from "./loginAttempt.js";

const validAttempt = {
	ip: "192.168.1.10",
	attempts: 3,
	windowStartedAt: new Date(),
	expiresAt: new Date(Date.now() + 15 * 60 * 1000),
};

describe("LoginAttempt model", () => {
	it("accepts valid login attempt data", async () => {
		const attempt = new LoginAttempt(validAttempt);

		await expect(attempt.validate()).resolves.toBeUndefined();
	});

	it("requires IP address and timestamps", async () => {
		const attempt = new LoginAttempt({});

		await expect(attempt.validate()).rejects.toMatchObject({
			errors: {
				ip: expect.anything(),
				windowStartedAt: expect.anything(),
				expiresAt: expect.anything(),
			},
		});
	});

	it("defaults attempts to zero", () => {
		const attempt = new LoginAttempt({
			ip: "192.168.1.10",
			windowStartedAt: new Date(),
			expiresAt: new Date(Date.now() + 15 * 60 * 1000),
		});

		expect(attempt.attempts).toBe(0);
	});

	it("rejects negative attempt counts", async () => {
		const attempt = new LoginAttempt({
			...validAttempt,
			attempts: -1,
		});

		await expect(attempt.validate()).rejects.toMatchObject({
			errors: {
				attempts: expect.anything(),
			},
		});
	});

	it("defines a unique IP index", () => {
		const indexes = LoginAttempt.schema.indexes();

		expect(indexes).toContainEqual([{ ip: 1 }, { unique: true }]);
	});

	it("defines a TTL index on expiresAt", () => {
		const indexes = LoginAttempt.schema.indexes();

		expect(indexes).toContainEqual([
			{ expiresAt: 1 },
			{ expireAfterSeconds: 0 },
		]);
	});
});
