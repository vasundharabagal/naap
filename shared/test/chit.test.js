import { describe, expect, it } from "vitest";
import { chitText } from "../src/chit.js";

describe("chitText", () => {
	it("generates bilingual instructions for alterations", () => {
		const result = {
			verdict: "buy",
			size: "M",
			alterations: [
				{
					part: "waist",
					action: "take_in",
					mm: 31.75,
				},
			],
		};

		expect(chitText(result)).toContain("Kamar 1¼ inch andar");

		expect(chitText(result)).toContain("Take in waist 1¼ inch");
	});

	it("returns a clear message when no alterations are needed", () => {
		const result = {
			verdict: "buy",
			size: "M",
			alterations: [],
		};

		expect(chitText(result)).toContain("No alterations");
	});

	it("returns a skip message for an unsuitable garment", () => {
		const result = {
			verdict: "skip",
			size: null,
			alterations: [],
		};

		expect(chitText(result)).toContain("SKIP");
	});
});
