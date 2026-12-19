import { toTailorInches } from "./units.js";

const PART_NAMES = {
	bust: { hindi: "Chhati", english: "bust" },
	waist: { hindi: "Kamar", english: "waist" },
	hip: { hindi: "Hip", english: "hip" },
	shoulder: { hindi: "Kandha", english: "shoulder" },
	length: { hindi: "Lambai", english: "length" },
};

const ACTIONS = {
	take_in: { hindi: "andar", english: "Take in" },
	let_out: { hindi: "bahar", english: "Let out" },
	shorten: { hindi: "kam", english: "Shorten" },
	lengthen: { hindi: "badhao", english: "Lengthen" },
};

export function chitText(result) {
	if (result.verdict === "skip") {
		return "SKIP — Is garment ko mat kharidein.\nSKIP — This garment is not suitable.";
	}

	if (!result.alterations?.length) {
		return `Size ${result.size}\nNo alterations needed.`;
	}

	const lines = [`Size ${result.size}`, "Darzi instructions / Darzi ke liye:"];

	for (const alteration of result.alterations) {
		const part = PART_NAMES[alteration.part];
		const action = ACTIONS[alteration.action];

		if (!part || !action) continue;

		const amount = toTailorInches(alteration.mm);

		lines.push(
			`${part.hindi} ${amount} inch ${action.hindi}`,
			`${action.english} ${part.english} ${amount} inch`,
		);
	}

	return lines.join("\n");
}
