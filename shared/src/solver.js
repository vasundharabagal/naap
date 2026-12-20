const PARTS = ["bust", "waist", "hip", "shoulder", "length"];

const DIFFICULTY = {
	shoulder: 4,
	bust: 3,
	waist: 2,
	hip: 2,
	length: 1,
};

function getLimit(part, action, options, rules) {
	if (part === "shoulder") {
		if (action === "let_out") return 0;

		if (options.embroidered?.shoulder && !rules.embroideredShoulderCanNarrow) {
			return 0;
		}

		return rules.shoulderTakeInMaxMm;
	}

	if (part === "length") {
		if (
			options.embroidered?.hem &&
			(action === "lengthen" || !rules.borderedHemCanShorten)
		) {
			return 0;
		}

		if (action === "lengthen") return rules.lengthenMaxMm;

		return Infinity;
	}

	return action === "let_out" ? rules.letOutMaxMm : rules.takeInMaxMm;
}

function evaluateSize(body, size, chart, options, measured, rules) {
	const alterations = [];
	const rejected = [];
	let score = 0;
	let totalMm = 0;

	for (const part of PARTS) {
		const bodyValue = body[part];
		const chartValue = size[part];

		if (!Number.isFinite(bodyValue) || !Number.isFinite(chartValue)) {
			rejected.push({
				size: size.label,
				part,
				reason: "Missing measurement",
			});
			continue;
		}

		const calibrated = measured?.[size.label]?.[part];

		const useCalibration =
			calibrated?.count >= rules.calibrationMinCount &&
			Number.isFinite(calibrated.medianMm);

		const garmentValue = useCalibration ? calibrated.medianMm : chartValue;

		const need =
			useCalibration || chart.chartType === "garment"
				? bodyValue +
					(["bust", "waist", "hip"].includes(part)
						? rules.easeMm[options.fit]
						: 0)
				: bodyValue;

		const slack = garmentValue - need;

		let action = null;
		let amount = 0;

		const tolerance =
			part === "shoulder" ? rules.shoulderToleranceMm : rules.looseToleranceMm;

		if (slack < 0) {
			action = part === "length" ? "lengthen" : "let_out";
			amount = Math.abs(slack);
		} else if (slack > tolerance) {
			action = part === "length" ? "shorten" : "take_in";
			amount = slack;
		}

		if (!action) continue;

		const limit = getLimit(part, action, options, rules);

		if (amount > limit) {
			rejected.push({
				size: size.label,
				part,
				reason: `Requires ${amount}mm alteration; maximum allowed is ${limit}mm`,
			});
			continue;
		}

		alterations.push({
			part,
			action,
			mm: amount,
		});

		score += DIFFICULTY[part] * amount;
		totalMm += amount;
	}

	return {
		size: size.label,
		fixable: rejected.length === 0,
		alterations,
		rejected,
		score,
		totalMm,
	};
}

export function planSize(body, chart, options, measured = {}, rules) {
	if (!rules) {
		throw new Error("Tailoring rules are required");
	}

	if (!["fitted", "straight"].includes(options.fit)) {
		throw new Error("Fit must be 'fitted' or 'straight'");
	}

	const evaluated = chart.sizes.map((size) =>
		evaluateSize(body, size, chart, options, measured, rules),
	);

	// Preserve the chart's original order for the final size tie-breaker.
	const sizeOrder = new Map(
		chart.sizes.map((size, index) => [size.label, index]),
	);

	const fixable = evaluated
		.filter((item) => item.fixable)
		.sort(
			(a, b) =>
				a.score - b.score ||
				a.totalMm - b.totalMm ||
				sizeOrder.get(a.size) - sizeOrder.get(b.size),
		);

	if (fixable.length === 0) {
		return {
			verdict: "skip",
			size: null,
			decidingPart: null,
			alterations: [],
			rejected: evaluated.flatMap((item) => item.rejected),
		};
	}

	const chosen = fixable[0];

	const chosenIndex = chart.sizes.findIndex(
		(size) => size.label === chosen.size,
	);

	const smallerSize = evaluated[chosenIndex - 1];

	const decidingPart =
		chosenIndex === 0
			? chosen.alterations.length === 0
				? null
				: chosen.alterations.reduce((best, alteration) =>
						alteration.mm > best.mm ? alteration : best,
					).part
			: (smallerSize?.rejected[0]?.part ?? null);

	return {
		verdict: "buy",
		size: chosen.size,
		decidingPart,
		alterations: chosen.alterations,
		rejected: evaluated.flatMap((item) => item.rejected),
	};
}
