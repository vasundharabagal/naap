import { describe, expect, it } from "vitest";
import { TAILORING_RULES } from "../src/rules.js";

describe("Tailoring rules", () => {
	it("derives the let-out limit from seam allowances", () => {
		expect(TAILORING_RULES.letOutMaxMm).toBe(
			2 *
				2 *
				(TAILORING_RULES.seamAllowancePerEdgeMm - TAILORING_RULES.seamKeptMm),
		);
	});
	it("defines safe alteration limits", () => {
		expect(TAILORING_RULES.takeInMaxMm).toBe(50);
		expect(TAILORING_RULES.letOutMaxMm).toBe(24);
		expect(TAILORING_RULES.shoulderTakeInMaxMm).toBe(10);
		expect(TAILORING_RULES.shoulderToleranceMm).toBe(5);
		expect(TAILORING_RULES.lengthenMaxMm).toBe(25);
	});

	it("defines ease for both fits", () => {
		expect(TAILORING_RULES.easeMm.fitted).toBe(102);
		expect(TAILORING_RULES.easeMm.straight).toBe(152);
	});

	it("requires five measurements for calibration", () => {
		expect(TAILORING_RULES.calibrationMinCount).toBe(5);
	});

	it("protects embroidered shoulders and bordered hems", () => {
		expect(TAILORING_RULES.embroideredShoulderCanNarrow).toBe(false);
		expect(TAILORING_RULES.borderedHemCanShorten).toBe(false);
	});

	it("prevents accidental modification of the rules object", () => {
		expect(Object.isFrozen(TAILORING_RULES)).toBe(true);
		expect(Object.isFrozen(TAILORING_RULES.easeMm)).toBe(true);
	});
});
