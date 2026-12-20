import { useMemo, useState } from "react";
import { Form, redirect, useActionData, useNavigation } from "react-router";
import { parseChart } from "../../../shared/src/parseChart.js";
import { ApiError, api } from "../api.js";
import { ChartPreview } from "../components/ChartPreview.jsx";
import styles from "../styles/ChartNew.module.css";

const EXAMPLE_ROWS = [
	"Size Bust Waist Hip Shoulder Length",
	"S 36 31 38 13.5 42",
	"M 38 33 40 14 42",
].join("\n");

function isValidUrl(value) {
	try {
		const parsed = new URL(value);
		return parsed.protocol === "http:" || parsed.protocol === "https:";
	} catch {
		return false;
	}
}

function validateForm({ brand, sourceUrl, chartType, parsed }) {
	const fieldErrors = {};

	if (!brand) fieldErrors.brand = "Brand name is required.";
	if (!sourceUrl || !isValidUrl(sourceUrl)) {
		fieldErrors.sourceUrl = "Enter a valid http:// or https:// URL.";
	}
	if (chartType !== "garment" && chartType !== "body") {
		fieldErrors.chartType = "Select garment or body chart type.";
	}
	if (parsed.error) fieldErrors.rows = parsed.error;

	return fieldErrors;
}

export async function action({ request }) {
	const formData = await request.formData();
	const brand = String(formData.get("brand") ?? "").trim();
	const sourceUrl = String(formData.get("sourceUrl") ?? "").trim();
	const chartType = String(formData.get("chartType") ?? "garment");
	const measuredFlat = formData.get("measuredFlat") === "on";
	const rows = String(formData.get("rows") ?? "");

	const parsed = parseChart(rows, { measuredFlat });
	const fieldErrors = validateForm({ brand, sourceUrl, chartType, parsed });
	if (Object.keys(fieldErrors).length > 0) {
		return { fieldErrors, formError: null };
	}

	try {
		const data = await api("/api/charts", {
			method: "POST",
			body: JSON.stringify({
				brand,
				category: "kurta",
				chartType,
				sourceUrl,
				sizes: parsed.sizes,
			}),
		});
		return redirect(`/check?chart=${encodeURIComponent(data.chart._id)}`);
	} catch (error) {
		if (error instanceof ApiError) {
			if (error.status === 401) throw redirect("/signin?next=/charts/new");
			const mappedField = error.field === "sizes" ? "rows" : error.field;
			if (mappedField) {
				return { fieldErrors: { [mappedField]: error.message } };
			}
			return { fieldErrors: {}, formError: error.message };
		}
		throw error;
	}
}

function FieldError({ id, message }) {
	if (!message) return null;
	return (
		<p id={id} className={styles.error} role="alert">
			{message}
		</p>
	);
}

function ChartMetaFields({ errors }) {
	return (
		<>
			<div className={styles.field}>
				<label htmlFor="brand" className={styles.label}>
					Brand
				</label>
				<input
					id="brand"
					name="brand"
					type="text"
					required
					className={styles.input}
					aria-invalid={errors.brand ? "true" : undefined}
					aria-describedby={errors.brand ? "brand-error" : undefined}
				/>
				<FieldError id="brand-error" message={errors.brand} />
			</div>

			<div className={styles.field}>
				<label htmlFor="sourceUrl" className={styles.label}>
					Source URL
				</label>
				<input
					id="sourceUrl"
					name="sourceUrl"
					type="url"
					required
					placeholder="https://example.com/size-chart"
					className={styles.input}
					aria-invalid={errors.sourceUrl ? "true" : undefined}
					aria-describedby={errors.sourceUrl ? "sourceUrl-error" : undefined}
				/>
				<FieldError id="sourceUrl-error" message={errors.sourceUrl} />
			</div>

			<fieldset className={styles.fieldset}>
				<legend className={styles.legend}>Chart type</legend>
				<div className={styles.radioRow}>
					<label className={styles.checkLabel}>
						<input
							type="radio"
							name="chartType"
							value="garment"
							defaultChecked
						/>
						Garment measurements
					</label>
					<label className={styles.checkLabel}>
						<input type="radio" name="chartType" value="body" />
						Body measurements
					</label>
				</div>
				<FieldError id="chartType-error" message={errors.chartType} />
			</fieldset>
		</>
	);
}

export function Component() {
	const actionData = useActionData();
	const navigation = useNavigation();
	const [rows, setRows] = useState("");
	const [measuredFlat, setMeasuredFlat] = useState(false);

	const preview = useMemo(() => {
		if (!rows.trim()) return { sizes: null, error: null };
		return parseChart(rows, { measuredFlat });
	}, [rows, measuredFlat]);

	const errors = actionData?.fieldErrors ?? {};
	const rowsError = errors.rows ?? preview.error ?? null;
	const submitting = navigation.state === "submitting";

	return (
		<main className={styles.page}>
			<h1>Add a size chart</h1>
			<p className={styles.intro}>
				Paste a brand's kurta size chart in inches. Rows are parsed live before
				saving.
			</p>

			<Form method="post" className={styles.card}>
				<ChartMetaFields errors={errors} />

				<div className={styles.field}>
					<label className={styles.checkLabel}>
						<input
							type="checkbox"
							name="measuredFlat"
							checked={measuredFlat}
							onChange={(event) => setMeasuredFlat(event.target.checked)}
						/>
						Measured flat (double bust, waist and hip)
					</label>
				</div>

				<div className={styles.field}>
					<label htmlFor="rows" className={styles.label}>
						Measurement rows (inches)
					</label>
					<p id="rows-hint" className={styles.hint}>
						One size per line: Size Bust Waist Hip Shoulder Length. Mixed
						fractions like 13 1/2 are supported.
					</p>
					<textarea
						id="rows"
						name="rows"
						required
						rows={6}
						value={rows}
						onChange={(event) => setRows(event.target.value)}
						placeholder={EXAMPLE_ROWS}
						className={styles.textarea}
						aria-invalid={rowsError ? "true" : undefined}
						aria-describedby={rowsError ? "rows-hint rows-error" : "rows-hint"}
					/>
					<FieldError id="rows-error" message={rowsError} />
				</div>

				<FieldError id="form-error" message={actionData?.formError} />

				<button
					type="submit"
					className={styles.submitButton}
					disabled={submitting}
				>
					{submitting ? "Creating chart..." : "Create chart"}
				</button>
			</Form>

			<ChartPreview result={preview.sizes ? preview : null} />
		</main>
	);
}
