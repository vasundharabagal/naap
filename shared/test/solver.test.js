import { describe, expect, it } from "vitest";
import { TAILORING_RULES } from "../src/rules.js";
import { planSize } from "../src/solver.js";

describe("Naap size solver", () => {
	const body = {
		bust: 900,
		waist: 760,
		hip: 980,
		shoulder: 380,
		length: 1000,
	};

	it("recommends a size when all garment measurements fit perfectly", () => {
		const chart = {
			chartType: "garment",
			sizes: [
				{
					label: "S",
					bust: 1002,
					waist: 862,
					hip: 1082,
					shoulder: 380,
					length: 1000,
				},
				{
					label: "M",
					bust: 1050,
					waist: 910,
					hip: 1130,
					shoulder: 400,
					length: 1000,
				},
			],
		};

		const result = planSize(
			body,
			chart,
			{ fit: "fitted" },
			{},
			TAILORING_RULES,
		);

		expect(result.verdict).toBe("buy");
		expect(result.size).toBe("S");
		expect(result.alterations).toEqual([]);
	});

	it("rejects a size that needs more let-out than allowed", () => {
		const chart = {
			chartType: "garment",
			sizes: [
				{
					label: "S",
					bust: 950,
					waist: 862,
					hip: 1082,
					shoulder: 380,
					length: 1000,
				},
			],
		};

		const result = planSize(
			body,
			chart,
			{ fit: "fitted" },
			{},
			TAILORING_RULES,
		);

		expect(result.verdict).toBe("skip");
	});

	it("rejects a size that needs more take-in than allowed", () => {
		const chart = {
			chartType: "garment",
			sizes: [
				{
					label: "S",
					bust: 1002,
					waist: 950,
					hip: 1082,
					shoulder: 380,
					length: 1000,
				},
			],
		};

		const result = planSize(
			body,
			chart,
			{ fit: "fitted" },
			{},
			TAILORING_RULES,
		);

		expect(result.verdict).toBe("skip");
	});

	it("does not narrow an embroidered shoulder", () => {
		const chart = {
			chartType: "garment",
			sizes: [
				{
					label: "S",
					bust: 1002,
					waist: 862,
					hip: 1082,
					shoulder: 410,
					length: 1000,
				},
			],
		};

		const result = planSize(
			body,
			chart,
			{ fit: "fitted", embroidered: { shoulder: true } },
			{},
			TAILORING_RULES,
		);

		expect(result.verdict).toBe("skip");
	});

	it("does not shorten a bordered hem", () => {
		const chart = {
			chartType: "garment",
			sizes: [
				{
					label: "S",
					bust: 1002,
					waist: 862,
					hip: 1082,
					shoulder: 380,
					length: 1050,
				},
			],
		};

		const result = planSize(
			body,
			chart,
			{ fit: "fitted", embroidered: { hem: true } },
			{},
			TAILORING_RULES,
		);

		expect(result.verdict).toBe("skip");
	});

	it("uses community calibration after five measurements", () => {
		const chart = {
			chartType: "garment",
			sizes: [
				{
					label: "S",
					bust: 1002,
					waist: 862,
					hip: 1082,
					shoulder: 380,
					length: 1000,
				},
			],
		};

		const measured = {
			S: {
				bust: { medianMm: 950, count: 5 },
			},
		};

		const result = planSize(
			body,
			chart,
			{ fit: "fitted" },
			measured,
			TAILORING_RULES,
		);

		expect(result.verdict).toBe("skip");
	});

	it("identifies the part that rules out the next smaller size", () => {
		const chart = {
			chartType: "garment",
			sizes: [
				{
					label: "S",
					bust: 950,
					waist: 862,
					hip: 1082,
					shoulder: 380,
					length: 1000,
				},
				{
					label: "M",
					bust: 1002,
					waist: 862,
					hip: 1082,
					shoulder: 380,
					length: 1000,
				},
			],
		};

		const result = planSize(
			body,
			chart,
			{ fit: "fitted" },
			{},
			TAILORING_RULES,
		);

		expect(result.verdict).toBe("buy");
		expect(result.size).toBe("M");
		expect(result.decidingPart).toBe("bust");
	});

	it("recommends lengthening when the garment is too short", () => {
		const chart = {
			chartType: "garment",
			sizes: [
				{
					label: "S",
					bust: 1002,
					waist: 862,
					hip: 1082,
					shoulder: 380,
					length: 980,
				},
			],
		};

		const result = planSize(
			body,
			chart,
			{ fit: "fitted" },
			{},
			TAILORING_RULES,
		);

		expect(result.verdict).toBe("buy");
		expect(result.alterations).toContainEqual({
			part: "length",
			action: "lengthen",
			mm: 20,
		});
	});

	it("rejects lengthening beyond the allowed limit", () => {
		const chart = {
			chartType: "garment",
			sizes: [
				{
					label: "S",
					bust: 1002,
					waist: 862,
					hip: 1082,
					shoulder: 380,
					length: 970,
				},
			],
		};

		const result = planSize(
			body,
			chart,
			{ fit: "fitted" },
			{},
			TAILORING_RULES,
		);

		expect(result.verdict).toBe("skip");
	});

	it("uses chart order when two sizes have equal scores and alterations", () => {
		const chart = {
			chartType: "garment",
			sizes: [
				{
					label: "Z",
					bust: 1002,
					waist: 862,
					hip: 1082,
					shoulder: 380,
					length: 1000,
				},
				{
					label: "A",
					bust: 1010,
					waist: 870,
					hip: 1090,
					shoulder: 390,
					length: 1010,
				},
			],
		};

		const result = planSize(
			body,
			chart,
			{ fit: "fitted" },
			{},
			TAILORING_RULES,
		);

		expect(result.verdict).toBe("buy");
		expect(result.size).toBe("Z");
		expect(result.alterations).toEqual([]);
	});

	it("takes in an 8mm shoulder slack when unembroidered and skips when embroidered", () => {
		const chart = {
			chartType: "garment",
			sizes: [
				{
					label: "S",
					bust: 1002,
					waist: 862,
					hip: 1082,
					shoulder: 388,
					length: 1000,
				},
			],
		};

		const plain = planSize(
			body,
			chart,
			{ fit: "fitted", embroidered: { shoulder: false } },
			{},
			TAILORING_RULES,
		);
		const embroidered = planSize(
			body,
			chart,
			{ fit: "fitted", embroidered: { shoulder: true } },
			{},
			TAILORING_RULES,
		);

		expect(plain.verdict).toBe("buy");
		expect(plain.alterations).toContainEqual({
			part: "shoulder",
			action: "take_in",
			mm: 8,
		});
		expect(embroidered.verdict).toBe("skip");
	});

	it("enforces shoulder tolerance and take-in boundaries (5mm, 10mm, 11mm)", () => {
		const makeChart = (shoulder) => ({
			chartType: "garment",
			sizes: [
				{
					label: "S",
					bust: 1002,
					waist: 862,
					hip: 1082,
					shoulder,
					length: 1000,
				},
			],
		});

		const atTolerance = planSize(
			body,
			makeChart(385),
			{ fit: "fitted" },
			{},
			TAILORING_RULES,
		);
		expect(atTolerance.verdict).toBe("buy");
		expect(atTolerance.alterations).toEqual([]);

		const atMaxTakeIn = planSize(
			body,
			makeChart(390),
			{ fit: "fitted" },
			{},
			TAILORING_RULES,
		);
		expect(atMaxTakeIn.verdict).toBe("buy");
		expect(atMaxTakeIn.alterations).toContainEqual({
			part: "shoulder",
			action: "take_in",
			mm: 10,
		});

		const overMaxTakeIn = planSize(
			body,
			makeChart(391),
			{ fit: "fitted" },
			{},
			TAILORING_RULES,
		);
		expect(overMaxTakeIn.verdict).toBe("skip");
	});
});
