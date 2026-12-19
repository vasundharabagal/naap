import { describe, expect, it } from "vitest";
import { User } from "./user.js";

describe("User model", () => {
	it("accepts valid user data", async () => {
		const user = new User({
			email: "test@example.com",
			passwordHash: "hashed-password",
			body: {
				bust: 900,
				waist: 750,
				hip: 950,
				shoulder: 380,
				length: 1000,
			},
			unit: "in",
		});

		await expect(user.validate()).resolves.toBeUndefined();
	});

	it("converts email to lowercase", async () => {
		const user = new User({
			email: "TEST@EXAMPLE.COM",
			passwordHash: "hashed-password",
		});

		expect(user.email).toBe("test@example.com");
		await expect(user.validate()).resolves.toBeUndefined();
	});

	it("rejects an invalid measurement unit", async () => {
		const user = new User({
			email: "test@example.com",
			passwordHash: "hashed-password",
			unit: "kg",
		});

		await expect(user.validate()).rejects.toMatchObject({
			errors: {
				unit: expect.anything(),
			},
		});
	});

	it("requires email and password hash", async () => {
		const user = new User({});

		await expect(user.validate()).rejects.toMatchObject({
			errors: {
				email: expect.anything(),
				passwordHash: expect.anything(),
			},
		});
	});
});
