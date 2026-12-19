import { describe, expect, it } from "vitest";
import { fromMm, toMm, toTailorInches } from "../src/units.js";

describe("Measurement conversions", () => {
	it("converts inches to millimetres", () => {
		expect(toMm(1, "in")).toBe(25);
		expect(toMm(10, "in")).toBe(254);
	});

	it("converts centimetres to millimetres", () => {
		expect(toMm(1, "cm")).toBe(10);
		expect(toMm(2.5, "cm")).toBe(25);
	});

	it("converts millimetres to inches", () => {
		expect(fromMm(254, "in")).toBe(10);
	});

	it("converts millimetres to centimetres", () => {
		expect(fromMm(100, "cm")).toBe(10);
	});

	it("formats measurements into quarter inches", () => {
		expect(toTailorInches(25.4)).toBe("1");
		expect(toTailorInches(6.35)).toBe("¼");
		expect(toTailorInches(12.7)).toBe("½");
		expect(toTailorInches(19.05)).toBe("¾");
		expect(toTailorInches(0)).toBe("0");
	});

	it("rejects invalid measurements", () => {
		expect(() => toMm(-5, "in")).toThrow();
		expect(() => toMm(10, "kg")).toThrow();
		expect(() => fromMm(-10, "cm")).toThrow();
	});
});
