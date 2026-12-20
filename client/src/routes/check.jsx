import { useEffect, useMemo, useRef, useState } from "react";
import {
	Form,
	Link,
	redirect,
	useActionData,
	useFetcher,
	useLoaderData,
	useNavigation,
	useRouteLoaderData,
	useSearchParams,
} from "react-router";
import { TAILORING_RULES } from "../../../shared/src/rules.js";
import { planSize } from "../../../shared/src/solver.js";
import { fromMm } from "../../../shared/src/units.js";
import { ApiError, api } from "../api.js";
import { Chit } from "../components/Chit.jsx";
import { Tape } from "../components/Tape.jsx";
import { Verdict } from "../components/Verdict.jsx";
import { parseMeasurement } from "../lib/parseMeasurement.js";
import styles from "../styles/Check.module.css";
import { announce } from "./root.jsx";

const PARTS = ["bust", "waist", "hip", "shoulder", "length"];

const LABELS = {
	bust: "Bust",
	waist: "Waist",
	hip: "Hip",
	shoulder: "Shoulder",
	length: "Length",
};

function redirectToSignin(request) {
	const url = new URL(request.url);
	const next = `${url.pathname}${url.search}`;
	return redirect(`/signin?next=${encodeURIComponent(next)}`);
}

function formatMm(mm, unit) {
	return `${fromMm(mm, unit).toFixed(1)} ${unit}`;
}

function formatReason(reason, unit) {
	return String(reason ?? "").replace(
		/(\d+(?:\.\d+)?)\s*mm\b/gi,
		(_, amount) => {
			return formatMm(Number(amount), unit);
		},
	);
}

function buildPartTape(part, body, chart, measured, fit, embroidered, result) {
	const hasEase = ["bust", "waist", "hip"].includes(part);
	const isCalibrated = chart.sizes.some(
		(size) =>
			measured?.[size.label]?.[part]?.count >=
			TAILORING_RULES.calibrationMinCount,
	);
	const youMm =
		chart.chartType === "garment" || isCalibrated
			? body[part] + (hasEase ? TAILORING_RULES.easeMm[fit] : 0)
			: body[part];

	const marks = chart.sizes.map((size) => {
		const cal = measured?.[size.label]?.[part];
		const useCal =
			cal?.count >= TAILORING_RULES.calibrationMinCount &&
			Number.isFinite(cal.medianMm);
		const isChosen = result.verdict === "buy" && result.size === size.label;
		const isRejected = result.rejected.some(
			(item) => item.size === size.label && item.part === part,
		);
		const state = isChosen ? "chosen" : isRejected ? "rejected" : "ok";
		return { label: size.label, mm: useCal ? cal.medianMm : size[part], state };
	});

	let fixWindow;
	if (part === "shoulder") {
		const canNarrow =
			!embroidered.shoulder || TAILORING_RULES.embroideredShoulderCanNarrow;
		fixWindow = {
			minMm: youMm,
			maxMm: youMm + (canNarrow ? TAILORING_RULES.shoulderTakeInMaxMm : 0),
		};
	} else if (part === "length") {
		const canLengthen = !embroidered.hem;
		const canShorten =
			!embroidered.hem || TAILORING_RULES.borderedHemCanShorten;
		const maxMark = Math.max(youMm, ...marks.map((mark) => mark.mm));
		fixWindow = {
			minMm: youMm - (canLengthen ? TAILORING_RULES.lengthenMaxMm : 0),
			maxMm: canShorten ? maxMark : youMm + TAILORING_RULES.looseToleranceMm,
		};
	} else {
		fixWindow = {
			minMm: youMm - TAILORING_RULES.letOutMaxMm,
			maxMm: youMm + TAILORING_RULES.takeInMaxMm,
		};
	}

	return { part, youMm, marks, fixWindow };
}

export async function loader({ request }) {
	const url = new URL(request.url);
	const chartId = url.searchParams.get("chart");

	try {
		const chartsData = await api("/api/charts");
		const charts = chartsData.charts ?? [];
		const matched = chartId
			? charts.some((item) => item._id === chartId)
			: false;
		const selected = matched
			? await api(`/api/charts/${encodeURIComponent(chartId)}`)
			: null;

		return { charts, selected, invalidChart: Boolean(chartId && !matched) };
	} catch (error) {
		if (error?.status === 401) throw redirectToSignin(request);
		throw error;
	}
}

export function shouldRevalidate({
	currentUrl,
	nextUrl,
	formMethod,
	defaultShouldRevalidate,
}) {
	if (formMethod) return defaultShouldRevalidate;
	return (
		currentUrl.searchParams.get("chart") !== nextUrl.searchParams.get("chart")
	);
}

async function handleSavePlan(formData) {
	const chartId = formData.get("chartId");
	const fit = formData.get("fit");
	const response = await api("/api/plans", {
		method: "POST",
		body: JSON.stringify({
			chartId,
			fit,
			embroidered: {
				shoulder: formData.get("shoulder") === "on",
				hem: formData.get("hem") === "on",
			},
		}),
	});

	// POST /api/plans returns { result, chit } without the new plan id.
	const { plans } = await api("/api/plans");
	const saved = plans?.find(
		(plan) => plan.chartId === chartId && plan.fit === fit,
	);
	if (saved?._id) return redirect(`/plans/${encodeURIComponent(saved._id)}`);

	return { intent: "save", result: response.result, chit: response.chit };
}

async function handleCalibrate(formData) {
	const chartId = formData.get("chartId");
	const value = parseMeasurement(formData.get("value"));
	if (!Number.isFinite(value) || value <= 0) {
		return {
			intent: "calibrate",
			error: "Enter a valid positive measurement (e.g. 19.5 or 19 1/2).",
		};
	}

	const response = await api(
		`/api/charts/${encodeURIComponent(chartId)}/measurements`,
		{
			method: "POST",
			body: JSON.stringify({
				size: formData.get("size"),
				part: formData.get("part"),
				value,
				unit: formData.get("unit"),
				measuredFlat: formData.get("measuredFlat") === "on",
			}),
		},
	);
	return { intent: "calibrate", calibration: response };
}

export async function action({ request }) {
	const formData = await request.formData();
	const intent = formData.get("intent");

	try {
		if (intent === "save") return await handleSavePlan(formData);
		if (intent === "calibrate") return await handleCalibrate(formData);
		return { error: "Invalid action." };
	} catch (error) {
		if (error instanceof ApiError) {
			if (error.status === 401) throw redirectToSignin(request);
			return { intent, error: error.message, field: error.field };
		}
		throw error;
	}
}

function FitControls({ fit, shoulder, hem, onChange }) {
	return (
		<section className={styles.card}>
			<h2>2. Choose your fit</h2>

			<fieldset className={styles.fieldset}>
				<legend className={styles.legend}>Silhouette</legend>
				<div className={styles.options}>
					<label className={styles.checkLabel}>
						<input
							type="radio"
							name="fit"
							checked={fit === "fitted"}
							onChange={() => onChange("fit", "fitted")}
						/>
						Fitted
					</label>
					<label className={styles.checkLabel}>
						<input
							type="radio"
							name="fit"
							checked={fit === "straight"}
							onChange={() => onChange("fit", "straight")}
						/>
						Straight
					</label>
				</div>
			</fieldset>

			<fieldset className={styles.fieldset}>
				<legend className={styles.legend}>Embroidery restrictions</legend>
				<div className={styles.options}>
					<label className={styles.checkLabel}>
						<input
							type="checkbox"
							checked={shoulder}
							onChange={(event) =>
								onChange("shoulder", event.target.checked ? "1" : "")
							}
						/>
						Embroidered shoulder
					</label>
					<label className={styles.checkLabel}>
						<input
							type="checkbox"
							checked={hem}
							onChange={(event) =>
								onChange("hem", event.target.checked ? "1" : "")
							}
						/>
						Bordered hem
					</label>
				</div>
			</fieldset>
		</section>
	);
}

function ResultDetails({ result, unit }) {
	return (
		<>
			{result.verdict === "buy" && (
				<section className={styles.card}>
					<h2>Alterations</h2>
					{result.decidingPart && (
						<p className={styles.decidingNote}>
							Deciding part: <strong>{LABELS[result.decidingPart]}</strong>
						</p>
					)}
					{result.alterations.length > 0 ? (
						<ul className={styles.list}>
							{result.alterations.map((item) => (
								<li key={`${item.part}-${item.action}`}>
									<strong>{LABELS[item.part]}</strong>:{" "}
									{item.action.replace("_", " ")} {formatMm(item.mm, unit)}
								</li>
							))}
						</ul>
					) : (
						<p>No alterations required.</p>
					)}
				</section>
			)}

			{result.rejected.length > 0 && (
				<section className={styles.card}>
					<details className={styles.details}>
						<summary>Why were other sizes rejected?</summary>
						<ul className={styles.list}>
							{result.rejected.map((item) => (
								<li key={`${item.size}-${item.part}`}>
									{item.size} — {LABELS[item.part]}:{" "}
									{formatReason(item.reason, unit)}
								</li>
							))}
						</ul>
					</details>
				</section>
			)}
		</>
	);
}

function CalibrationPanel({ chart, measured, unit, fetcher }) {
	const [size, setSize] = useState(chart.sizes[0]?.label ?? "");
	const [part, setPart] = useState("bust");

	const activeSize = chart.sizes.some((row) => row.label === size)
		? size
		: (chart.sizes[0]?.label ?? "");
	const stats = measured?.[activeSize]?.[part];
	const count = stats?.count ?? 0;
	const minCount = TAILORING_RULES.calibrationMinCount;
	const applied = count >= minCount;

	return (
		<section className={styles.card}>
			<details className={styles.details}>
				<summary>Bought it? Measure the kurta</summary>

				<p className={styles.progress}>
					{count} of {minCount} measurements for {activeSize} {part}
					{applied
						? ` — median active (${formatMm(stats.medianMm, unit)})`
						: " — median not active yet"}
				</p>

				<fetcher.Form method="post">
					<input type="hidden" name="intent" value="calibrate" />
					<input type="hidden" name="chartId" value={chart._id} />
					<input type="hidden" name="unit" value={unit} />

					<label htmlFor="calibration-size" className={styles.label}>
						Garment size
					</label>
					<select
						id="calibration-size"
						name="size"
						className={styles.select}
						value={activeSize}
						onChange={(event) => setSize(event.target.value)}
						required
					>
						{chart.sizes.map((row) => (
							<option key={row.label} value={row.label}>
								{row.label}
							</option>
						))}
					</select>

					<label htmlFor="calibration-part" className={styles.label}>
						Measurement part
					</label>
					<select
						id="calibration-part"
						name="part"
						className={styles.select}
						value={part}
						onChange={(event) => setPart(event.target.value)}
						required
					>
						{PARTS.map((item) => (
							<option key={item} value={item}>
								{LABELS[item]}
							</option>
						))}
					</select>

					<label htmlFor="calibration-value" className={styles.label}>
						Actual measurement ({unit})
					</label>
					<input
						id="calibration-value"
						name="value"
						type="text"
						inputMode="decimal"
						placeholder={unit === "in" ? "19 1/2" : "49.5"}
						className={styles.input}
						aria-invalid={fetcher.data?.error ? "true" : undefined}
						aria-describedby={
							fetcher.data?.error ? "calibration-error" : "calibration-hint"
						}
						required
					/>
					<p id="calibration-hint" className={styles.hint}>
						Decimals or fractions like 19 1/2 are accepted.
					</p>

					<label className={styles.checkLabel}>
						<input type="checkbox" name="measuredFlat" defaultChecked />
						Measured flat (double bust, waist and hip)
					</label>

					<button
						type="submit"
						className={styles.submitButton}
						disabled={fetcher.state !== "idle"}
					>
						{fetcher.state !== "idle" ? "Submitting..." : "Submit measurement"}
					</button>
				</fetcher.Form>

				{fetcher.data?.calibration && (
					<p className={styles.progress} role="status">
						Saved: {fetcher.data.calibration.count} of {minCount} measurements
						{fetcher.data.calibration.applied
							? " — median is now applied."
							: "."}
					</p>
				)}

				{fetcher.data?.error && (
					<p id="calibration-error" className={styles.error} role="alert">
						{fetcher.data.error}
					</p>
				)}
			</details>
		</section>
	);
}

export function Component() {
	const { charts, selected, invalidChart } = useLoaderData();
	const rootData = useRouteLoaderData("root");
	const user = rootData?.user;

	const actionData = useActionData();
	const navigation = useNavigation();
	const calibrationFetcher = useFetcher();
	const [searchParams, setSearchParams] = useSearchParams();
	const lastAnnouncement = useRef("");

	const rawFit = searchParams.get("fit");
	const fit = rawFit === "straight" || rawFit === "fitted" ? rawFit : "fitted";
	const shoulder = searchParams.get("shoulder") === "1";
	const hem = searchParams.get("hem") === "1";

	const chart = selected?.chart ?? null;
	const chartId = chart?._id ?? "";
	const measured = selected?.measured ?? {};
	const body = user?.body ?? {};
	const unit = user?.unit === "cm" ? "cm" : "in";
	const embroidered = useMemo(() => ({ shoulder, hem }), [shoulder, hem]);

	const result = useMemo(() => {
		if (!chart || !PARTS.every((part) => Number.isFinite(body[part]))) {
			return null;
		}
		return planSize(
			body,
			chart,
			{ fit, embroidered },
			measured,
			TAILORING_RULES,
		);
	}, [chart, body, fit, embroidered, measured]);

	const verdictKey = result ? `${result.verdict}:${result.size ?? ""}` : "";
	useEffect(() => {
		if (!result || verdictKey === lastAnnouncement.current) return;
		lastAnnouncement.current = verdictKey;
		const text =
			result.verdict === "buy"
				? `Result: BUY ${result.size}`
				: "Result: SKIP IT";
		announce(text);
	}, [result, verdictKey]);

	const saving =
		navigation.state === "submitting" &&
		navigation.formData?.get("intent") === "save";

	function updateSearch(key, value) {
		const next = new URLSearchParams(searchParams);
		if (value === "" || value === false || value == null) next.delete(key);
		else next.set(key, String(value));
		setSearchParams(next, { replace: true, preventScrollReset: true });
	}

	return (
		<main className={styles.page}>
			<header className={styles.header}>
				<div className={styles.headerLinks}>
					<Link to="/naap" className={styles.back}>
						← Back to measurements
					</Link>
					<Link to="/charts/new" className={styles.addChartLink}>
						+ Add a chart
					</Link>
				</div>
				<h1>Find your fit.</h1>
				<p>Compare your measurements with a brand's size chart.</p>
			</header>

			<section className={styles.card}>
				<h2>1. Choose a size chart</h2>
				<label htmlFor="chart" className={styles.label}>
					Brand and chart
				</label>
				<select
					id="chart"
					className={styles.select}
					value={chartId}
					onChange={(event) => updateSearch("chart", event.target.value)}
				>
					<option value="">Select a chart</option>
					{charts.map((item) => (
						<option key={item._id} value={item._id}>
							{item.brand} — {item.category}
						</option>
					))}
				</select>
				{invalidChart && (
					<p className={styles.error} role="alert">
						The requested chart was not found. Please pick a chart below.
					</p>
				)}
			</section>

			<FitControls
				fit={fit}
				shoulder={shoulder}
				hem={hem}
				onChange={updateSearch}
			/>

			{!chart && (
				<div className={styles.card}>
					<p>Select a size chart to see your fit recommendation.</p>
					<Link to="/charts/new" className={styles.addChartLink}>
						Add a chart
					</Link>
				</div>
			)}

			{chart && result && (
				<>
					<Verdict
						verdict={result.verdict}
						size={result.size}
						note={
							result.verdict === "buy" && result.decidingPart
								? `Deciding part: ${LABELS[result.decidingPart]}`
								: undefined
						}
					/>

					<section className={styles.tapes} aria-label="Fit tapes by part">
						{PARTS.map((part) => {
							const tape = buildPartTape(
								part,
								body,
								chart,
								measured,
								fit,
								embroidered,
								result,
							);
							return (
								<Tape
									key={part}
									part={LABELS[part]}
									unit={unit}
									youMm={tape.youMm}
									marks={tape.marks}
									fixWindow={tape.fixWindow}
									deciding={result.decidingPart === part}
								/>
							);
						})}
					</section>

					<ResultDetails result={result} unit={unit} />

					<section className={styles.card}>
						<h2>Save this result</h2>
						<Form method="post">
							<input type="hidden" name="intent" value="save" />
							<input type="hidden" name="chartId" value={chartId} />
							<input type="hidden" name="fit" value={fit} />
							<input
								type="hidden"
								name="shoulder"
								value={shoulder ? "on" : ""}
							/>
							<input type="hidden" name="hem" value={hem ? "on" : ""} />
							<button
								type="submit"
								className={styles.saveButton}
								disabled={saving}
							>
								{saving ? "Saving..." : "Save & share with darzi"}
							</button>
						</Form>
						{actionData?.intent === "save" && actionData.error && (
							<p className={styles.error} role="alert">
								{actionData.error}
							</p>
						)}
					</section>

					{actionData?.intent === "save" && actionData.chit && (
						<Chit text={actionData.chit} title="Tailor chit" />
					)}

					<CalibrationPanel
						chart={chart}
						measured={measured}
						unit={unit}
						fetcher={calibrationFetcher}
					/>
				</>
			)}
		</main>
	);
}
