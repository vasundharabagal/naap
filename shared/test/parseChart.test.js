import { describe, expect, it } from "vitest";
import { parseChart } from "../src/parseChart.js";

describe("parseChart", () => {
	it("parses tab-separated size rows and skips the header", () => {
		const text = [
			"Size\tBust\tWaist\tHip\tShoulder\tLength",
			"S\t36\t30\t38\t14\t40",
			"M\t38\t32\t40\t15\t41",
		].join("\n");

		const result = parseChart(text);

		expect(result.sizes).toHaveLength(2);
		expect(result.sizes[0]).toEqual({
			label: "S",
			bust: 914,
			waist: 762,
			hip: 965,
			shoulder: 356,
			length: 1016,
		});
	});

	it("parses fractional inch measurements", () => {
		const text = [
			"Size\tBust\tWaist\tHip\tShoulder\tLength",
			"S\t36 1/2\t30\t38\t14\t40",
		].join("\n");

		const result = parseChart(text);

		expect(result.sizes[0].bust).toBe(927);
	});

	it("reports a short row with its line number", () => {
		const text = [
			"Size\tBust\tWaist\tHip\tShoulder\tLength",
			"S\t36\t30\t38\t14\t40",
			"M\t38\t32",
		].join("\n");

		const result = parseChart(text);

		expect(result.error).toBe("Line 3: expected 6 values");
		expect(result.line).toBe(3);
	});

	it("doubles bust, waist and hip when measurements are flat", () => {
		const text = "S\t18\t15\t19\t14\t40";

		const result = parseChart(text, { measuredFlat: true });

		expect(result.sizes[0]).toEqual({
			label: "S",
			bust: 914,
			waist: 762,
			hip: 965,
			shoulder: 356,
			length: 1016,
		});
	});
});
