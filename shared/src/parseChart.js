import { toMm } from "./units.js";

function parseMeasurement(value) {
	const fractionMatch = value.match(/^(\d+)\s+(\d+)\/(\d+)$/);

	if (fractionMatch) {
		const [, whole, numerator, denominator] = fractionMatch;

		if (Number(denominator) === 0) return null;

		return Number(whole) + Number(numerator) / Number(denominator);
	}

	const number = Number(value);

	return Number.isFinite(number) && number >= 0 ? number : null;
}

function tokenize(line) {
	return line.match(/\d+(?:\.\d+)?(?:\s+\d+\/\d+)?|[^\s]+/g) ?? [];
}

export function parseChart(text, { measuredFlat = false } = {}) {
	if (typeof text !== "string" || !text.trim()) {
		return { error: "Chart text is empty", line: 1 };
	}

	const lines = text.split(/\r?\n/);
	const sizes = [];

	for (let index = 0; index < lines.length; index++) {
		const line = lines[index].trim();

		if (!line) continue;

		const values = tokenize(line);

		// Skip a header row.
		if (values[0]?.toLowerCase() === "size") {
			continue;
		}

		if (values.length !== 6) {
			return {
				error: `Line ${index + 1}: expected 6 values`,
				line: index + 1,
			};
		}

		const [label, ...measurements] = values;

		const parsed = measurements.map(parseMeasurement);

		if (parsed.some((value) => value === null)) {
			return {
				error: `Line ${index + 1}: invalid measurement`,
				line: index + 1,
			};
		}

		const [bust, waist, hip, shoulder, length] = parsed;

		const size = {
			label,
			bust: toMm(bust * (measuredFlat ? 2 : 1), "in"),
			waist: toMm(waist * (measuredFlat ? 2 : 1), "in"),
			hip: toMm(hip * (measuredFlat ? 2 : 1), "in"),
			shoulder: toMm(shoulder, "in"),
			length: toMm(length, "in"),
		};

		sizes.push(size);
	}

	if (sizes.length === 0) {
		return { error: "No valid size rows found", line: 1 };
	}

	return { sizes };
}
