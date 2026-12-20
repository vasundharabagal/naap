import { useState } from "react";
import {
	Form,
	redirect,
	useActionData,
	useLoaderData,
	useNavigation,
	useRouteLoaderData,
} from "react-router";
import { fromMm, toMm } from "../../../shared/src/units.js";
import { ApiError, api } from "../api.js";
import { parseMeasurement } from "../lib/parseMeasurement.js";
import styles from "../styles/Naap.module.css";

const PARTS = [
	{ id: "bust", label: "Bust", hindi: "छाती" },
	{ id: "waist", label: "Waist", hindi: "कमर" },
	{ id: "hip", label: "Hip", hindi: "कूल्हा" },
	{ id: "shoulder", label: "Shoulder", hindi: "कंधा" },
	{ id: "length", label: "Length", hindi: "लंबाई" },
];

function buildInitialValues(body, unit) {
	const values = {};
	for (const part of PARTS) {
		const mm = body[part.id];
		values[part.id] = Number.isFinite(mm) ? String(fromMm(mm, unit)) : "";
	}
	return values;
}

function convertValues(values, fromUnit, toUnit) {
	const next = {};
	for (const part of PARTS) {
		const raw = values[part.id] ?? "";
		const parsed = parseMeasurement(raw);
		if (!raw.trim() || !Number.isFinite(parsed) || parsed <= 0) {
			next[part.id] = raw;
			continue;
		}
		const mm = toMm(parsed, fromUnit);
		next[part.id] = String(Number(fromMm(mm, toUnit).toFixed(1)));
	}
	return next;
}

export async function loader() {
	return api("/api/plans");
}

export async function action({ request }) {
	const formData = await request.formData();
	const unit = formData.get("unit");

	if (unit !== "in" && unit !== "cm") {
		return {
			errors: { unit: "Please select a valid unit." },
		};
	}

	const body = {};
	const errors = {};

	for (const part of PARTS) {
		const rawValue = String(formData.get(part.id) ?? "");
		const value = parseMeasurement(rawValue);

		if (!Number.isFinite(value) || value <= 0) {
			errors[part.id] = "Enter a valid positive measurement.";
			continue;
		}

		try {
			body[part.id] = toMm(value, unit);
		} catch {
			errors[part.id] = "Invalid measurement.";
		}
	}

	if (Object.keys(errors).length > 0) {
		return { errors };
	}

	try {
		await api("/api/me/body", {
			method: "PUT",
			body: JSON.stringify({ ...body, unit }),
		});

		return redirect("/check");
	} catch (error) {
		if (error instanceof ApiError) {
			if (error.field) {
				return {
					errors: { [error.field]: error.message },
				};
			}

			return {
				errors: { general: error.message },
			};
		}

		throw error;
	}
}

export function Component() {
	const rootData = useRouteLoaderData("root");
	const plansData = useLoaderData();
	const user = rootData?.user;

	const actionData = useActionData();
	const navigation = useNavigation();

	const submitting = navigation.state === "submitting";

	const initialUnit = user?.unit === "cm" ? "cm" : "in";
	const body = user?.body ?? {};
	const plans = plansData?.plans ?? [];

	const [unit, setUnit] = useState(initialUnit);
	const [values, setValues] = useState(() =>
		buildInitialValues(body, initialUnit),
	);

	function handleUnitChange(nextUnit) {
		if (nextUnit === unit) return;
		setValues((prev) => convertValues(prev, unit, nextUnit));
		setUnit(nextUnit);
	}

	function handleValueChange(partId, nextValue) {
		setValues((prev) => ({ ...prev, [partId]: nextValue }));
	}

	return (
		<main className={styles.page}>
			<header className={styles.header}>
				<div className={styles.brand}>NAAP</div>

				<p className={styles.eyebrow}>YOUR PERSONAL KURTA FIT CHECK</p>

				<h1>Let's get your measurements.</h1>

				<p className={styles.description}>
					Your measurements help us find the right kurta size before you buy.
				</p>
			</header>

			<section className={styles.card}>
				<div className={styles.sectionHeading}>
					<div>
						<h2>Your body measurements</h2>
						<p>Measure yourself using a flexible tape.</p>
					</div>
				</div>

				<Form method="post">
					<fieldset className={styles.fieldset}>
						<legend>Measurement unit</legend>

						<div className={styles.unitSelector}>
							<label>
								<input
									type="radio"
									name="unit"
									value="in"
									checked={unit === "in"}
									onChange={() => handleUnitChange("in")}
								/>
								Inches
							</label>

							<label>
								<input
									type="radio"
									name="unit"
									value="cm"
									checked={unit === "cm"}
									onChange={() => handleUnitChange("cm")}
								/>
								Centimetres
							</label>
						</div>

						{actionData?.errors?.unit && (
							<p className={styles.error} role="alert">
								{actionData.errors.unit}
							</p>
						)}
					</fieldset>

					<div className={styles.measurements}>
						{PARTS.map((part) => {
							const fieldError = actionData?.errors?.[part.id];

							return (
								<div className={styles.field} key={part.id}>
									<label htmlFor={part.id}>
										<span>{part.label}</span>
										<span className={styles.hindi}>{part.hindi}</span>
									</label>

									<input
										id={part.id}
										name={part.id}
										type="text"
										inputMode="decimal"
										placeholder={unit === "in" ? "36.5" : "92"}
										value={values[part.id] ?? ""}
										onChange={(event) =>
											handleValueChange(part.id, event.target.value)
										}
										aria-invalid={fieldError ? "true" : undefined}
										aria-describedby={
											fieldError ? `${part.id}-error` : undefined
										}
									/>

									{fieldError && (
										<p
											id={`${part.id}-error`}
											className={styles.error}
											role="alert"
										>
											{fieldError}
										</p>
									)}
								</div>
							);
						})}
					</div>

					{actionData?.errors?.general && (
						<p className={styles.error} role="alert">
							{actionData.errors.general}
						</p>
					)}

					<button
						className={styles.saveButton}
						type="submit"
						disabled={submitting}
					>
						{submitting ? "Saving..." : "Save measurements"}
					</button>
				</Form>

				<details className={styles.help}>
					<summary>How to measure yourself</summary>

					<p>
						Use a flexible measuring tape. Keep it comfortable and level around
						your body. Avoid pulling it too tight.
					</p>
				</details>
			</section>

			<section className={styles.history}>
				<h2>Your recent fit checks</h2>

				{plans.length === 0 ? (
					<p className={styles.empty}>
						No checks yet. Save your measurements to get started.
					</p>
				) : (
					<div className={styles.planList}>
						{plans.map((plan) => (
							<a
								key={plan._id}
								href={`/plans/${plan._id}`}
								className={styles.plan}
							>
								<div>
									<strong>
										{plan.result?.verdict === "buy"
											? `BUY ${plan.result.size ?? ""}`
											: "SKIP IT"}
									</strong>

									{plan.brand && <p>{plan.brand}</p>}
									<p>{new Date(plan.createdAt).toLocaleDateString()}</p>
								</div>

								<span aria-hidden="true">→</span>
							</a>
						))}
					</div>
				)}
			</section>
		</main>
	);
}
