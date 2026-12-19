import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import { Plan } from "./plan.js";

const validPlan = {
	userId: new mongoose.Types.ObjectId(),
	chartId: new mongoose.Types.ObjectId(),
	fit: "fitted",
	embroidered: {
		shoulder: false,
		hem: false,
	},
	result: {
		verdict: "buy",
		size: "M",
		decidingPart: "bust",
		alterations: [
			{
				part: "waist",
				action: "take_in",
				mm: 20,
			},
		],
		rejected: [
			{
				size: "S",
				part: "bust",
				reason: "Requires excessive alteration",
			},
		],
	},
};

describe("Plan model", () => {
	it("accepts valid plan data", async () => {
		const plan = new Plan(validPlan);

		await expect(plan.validate()).resolves.toBeUndefined();
	});

	it("rejects an invalid verdict", async () => {
		const plan = new Plan({
			...validPlan,
			result: {
				...validPlan.result,
				verdict: "maybe",
			},
		});

		await expect(plan.validate()).rejects.toMatchObject({
			errors: {
				"result.verdict": expect.anything(),
			},
		});
	});

	it("rejects an invalid fit preference", async () => {
		const plan = new Plan({
			...validPlan,
			fit: "loose",
		});

		await expect(plan.validate()).rejects.toMatchObject({
			errors: {
				fit: expect.anything(),
			},
		});
	});

	it("rejects an invalid alteration action", async () => {
		const plan = new Plan({
			...validPlan,
			result: {
				...validPlan.result,
				alterations: [
					{
						part: "waist",
						action: "sew",
						mm: 20,
					},
				],
			},
		});

		await expect(plan.validate()).rejects.toMatchObject({
			errors: {
				"result.alterations.0.action": expect.anything(),
			},
		});
	});

	it("requires userId and chartId", async () => {
		const plan = new Plan({
			fit: "fitted",
			result: validPlan.result,
		});

		await expect(plan.validate()).rejects.toMatchObject({
			errors: {
				userId: expect.anything(),
				chartId: expect.anything(),
			},
		});
	});
});
