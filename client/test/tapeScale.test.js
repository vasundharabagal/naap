import { describe, expect, it } from "vitest";
import { tapeScale } from "../src/lib/tapeScale.js";

describe("tapeScale", () => {
	it("maps min to 0 and max to widthPx", () => {
		const toPx = tapeScale(900, 1100, 400);

		expect(toPx(900)).toBe(0);
		expect(toPx(1100)).toBe(400);
		expect(toPx(1000)).toBe(200);
	});

	it("clamps values outside the range", () => {
		const toPx = tapeScale(900, 1100, 400);

		expect(toPx(800)).toBe(0);
		expect(toPx(1200)).toBe(400);
	});

	it("returns 0 when the span is zero or invalid", () => {
		const toPx = tapeScale(1000, 1000, 400);

		expect(toPx(1000)).toBe(0);
	});
});
