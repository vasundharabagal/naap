export function tapeScale(minMm, maxMm, widthPx) {
	const span = maxMm - minMm;

	return function toPx(mm) {
		if (!Number.isFinite(mm) || !Number.isFinite(span) || span <= 0) {
			return 0;
		}
		const clamped = Math.min(maxMm, Math.max(minMm, mm));
		return ((clamped - minMm) / span) * widthPx;
	};
}
