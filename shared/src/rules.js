const SIDE_SEAMS = 2;
const EDGES_PER_SEAM = 2;

const seamAllowancePerEdgeMm = 12;
const seamKeptMm = 6;

export const TAILORING_RULES = Object.freeze({
	seamAllowancePerEdgeMm,
	seamKeptMm,

	letOutMaxMm:
		SIDE_SEAMS * EDGES_PER_SEAM * (seamAllowancePerEdgeMm - seamKeptMm),

	takeInMaxMm: 50,
	shoulderTakeInMaxMm: 10,
	// Judgment call: a shoulder has no ease, so it gets a much smaller tolerance than bust, waist and hip.
	shoulderToleranceMm: 5,
	looseToleranceMm: 25,
	lengthenMaxMm: 25,

	easeMm: Object.freeze({
		fitted: 102,
		straight: 152,
	}),

	calibrationMinCount: 5,
	embroideredShoulderCanNarrow: false,
	borderedHemCanShorten: false,
});
