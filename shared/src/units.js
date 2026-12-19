const MM_PER_INCH = 25.4;
const MM_PER_CM = 10;

export function toMm(value, unit) {
	if (!Number.isFinite(value) || value < 0) {
		throw new Error("Measurement must be a non-negative number");
	}

	if (unit === "in") {
		return Math.round(value * MM_PER_INCH);
	}

	if (unit === "cm") {
		return Math.round(value * MM_PER_CM);
	}

	throw new Error("Unit must be 'in' or 'cm'");
}

export function fromMm(mm, unit) {
	if (!Number.isFinite(mm) || mm < 0) {
		throw new Error("Measurement must be a non-negative number");
	}

	if (unit === "in") {
		return Number((mm / MM_PER_INCH).toFixed(2));
	}

	if (unit === "cm") {
		return Number((mm / MM_PER_CM).toFixed(2));
	}

	throw new Error("Unit must be 'in' or 'cm'");
}

export function toTailorInches(mm) {
	if (!Number.isFinite(mm) || mm < 0) {
		throw new Error("Measurement must be a non-negative number");
	}

	const quarters = Math.round((mm / MM_PER_INCH) * 4);
	const whole = Math.floor(quarters / 4);
	const fraction = quarters % 4;

	const fractions = ["", "¼", "½", "¾"];

	return `${whole || ""}${fractions[fraction]}` || "0";
}
