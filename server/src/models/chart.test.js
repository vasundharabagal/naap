import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import { Chart } from "./chart.js";

const validChart = {
	brand: "Demo Brand",
	chartType: "garment",
	addedBy: new mongoose.Types.ObjectId(),
	sizes: [
		{
			label: "S",
			bust: 900,
			waist: 750,
			hip: 950,
			shoulder: 380,
			length: 1000,
		},
		{
			label: "M",
			bust: 950,
			waist: 800,
			hip: 1000,
			shoulder: 390,
			length: 1020,
		},
	],
};

describe("Chart model", () => {
	it("accepts valid chart data", async () => {
		const chart = new Chart(validChart);

		await expect(chart.validate()).resolves.toBeUndefined();
		expect(chart.category).toBe("kurta");
	});

	it("rejects charts with fewer than two sizes", async () => {
		const chart = new Chart({
			...validChart,
			sizes: [validChart.sizes[0]],
		});

		await expect(chart.validate()).rejects.toMatchObject({
			errors: {
				sizes: expect.anything(),
			},
		});
	});

	it("rejects duplicate size labels", async () => {
		const chart = new Chart({
			...validChart,
			sizes: [validChart.sizes[0], { ...validChart.sizes[1], label: "S" }],
		});

		await expect(chart.validate()).rejects.toMatchObject({
			errors: {
				sizes: expect.anything(),
			},
		});
	});

	it("rejects measurements that do not increase with size", async () => {
		const chart = new Chart({
			...validChart,
			sizes: [validChart.sizes[0], { ...validChart.sizes[1], bust: 850 }],
		});

		await expect(chart.validate()).rejects.toMatchObject({
			errors: {
				sizes: expect.anything(),
			},
		});
	});

	it("rejects an unsupported chart type", async () => {
		const chart = new Chart({
			...validChart,
			chartType: "unknown",
		});

		await expect(chart.validate()).rejects.toMatchObject({
			errors: {
				chartType: expect.anything(),
			},
		});
	});
});
