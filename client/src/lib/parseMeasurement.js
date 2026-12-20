export function parseMeasurement(value) {
	const input = String(value ?? "").trim();

	const mixed = input.match(/^(\d+)\s+(\d+)\/(\d+)$/);
	if (mixed) {
		const denominator = Number(mixed[3]);
		if (!denominator) return Number.NaN;
		return Number(mixed[1]) + Number(mixed[2]) / denominator;
	}

	const fraction = input.match(/^(\d+)\/(\d+)$/);
	if (fraction) {
		const denominator = Number(fraction[2]);
		if (!denominator) return Number.NaN;
		return Number(fraction[1]) / denominator;
	}

	if (!/^\d+(\.\d+)?$/.test(input)) return Number.NaN;
	return Number(input);
}
