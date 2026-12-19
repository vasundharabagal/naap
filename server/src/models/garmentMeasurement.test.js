import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import { GarmentMeasurement } from "./garmentMeasurement.js";

const validMeasurement = {
	userId: new mongoose.Types.ObjectId(),
	chartId: new mongoose.Types.ObjectId(),
	size: "M",
	part: "bust",
	measuredMm: 1020,
};

describe("GarmentMeasurement model", () => {
	it("accepts valid measurement data", async () => {
		const measurement = new GarmentMeasurement(validMeasurement);

		await expect(measurement.validate()).resolves.toBeUndefined();
	});

	it("rejects an invalid measurement part", async () => {
		const measurement = new GarmentMeasurement({
			...validMeasurement,
			part: "sleeve",
		});

		await expect(measurement.validate()).rejects.toMatchObject({
			errors: {
				part: expect.anything(),
			},
		});
	});

	it("rejects zero or negative measurements", async () => {
		const measurement = new GarmentMeasurement({
			...validMeasurement,
			measuredMm: 0,
		});

		await expect(measurement.validate()).rejects.toMatchObject({
			errors: {
				measuredMm: expect.anything(),
			},
		});
	});

	it("requires userId, chartId, size, part and measuredMm", async () => {
		const measurement = new GarmentMeasurement({});

		await expect(measurement.validate()).rejects.toMatchObject({
			errors: {
				userId: expect.anything(),
				chartId: expect.anything(),
				size: expect.anything(),
				part: expect.anything(),
				measuredMm: expect.anything(),
			},
		});
	});

	it("defines a unique compound index", () => {
		const indexes = GarmentMeasurement.schema.indexes();

		expect(indexes).toContainEqual([
			{ userId: 1, chartId: 1, size: 1, part: 1 },
			{ unique: true },
		]);
	});
});
