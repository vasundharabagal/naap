import {
	Link,
	redirect,
	useLoaderData,
	useRouteLoaderData,
} from "react-router";
import { chitText } from "../../../shared/src/chit.js";
import { TAILORING_RULES } from "../../../shared/src/rules.js";
import { fromMm } from "../../../shared/src/units.js";
import { api } from "../api.js";
import { Chit } from "../components/Chit.jsx";
import { Tape } from "../components/Tape.jsx";
import { Verdict } from "../components/Verdict.jsx";
import styles from "../styles/Plan.module.css";

const PARTS = ["bust", "waist", "hip", "shoulder", "length"];

const PART_LABELS = {
	bust: "Bust",
	waist: "Waist",
	hip: "Hip",
	shoulder: "Shoulder",
	length: "Length",
};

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

function formatEmbroidery(embroidered) {
	const items = [];
	if (embroidered?.shoulder) items.push("Embroidered shoulder");
	if (embroidered?.hem) items.push("Bordered hem");
	return items.length > 0 ? items.join(", ") : "None";
}

function snapshotTape(part, plan) {
	const { result, embroidered = {} } = plan;
	const alt = result.alterations?.find((item) => item.part === part);
	const signedMm = alt
		? alt.action === "let_out" || alt.action === "lengthen"
			? -alt.mm
			: alt.mm
		: 0;

	const marks =
		result.verdict === "buy" && result.size
			? [{ label: result.size, mm: signedMm, state: "chosen" }]
			: [];

	let fixWindow;
	if (part === "shoulder") {
		const canNarrow =
			!embroidered.shoulder || TAILORING_RULES.embroideredShoulderCanNarrow;
		fixWindow = {
			minMm: 0,
			maxMm: canNarrow ? TAILORING_RULES.shoulderTakeInMaxMm : 0,
		};
	} else if (part === "length") {
		const canLengthen = !embroidered.hem;
		const canShorten =
			!embroidered.hem || TAILORING_RULES.borderedHemCanShorten;
		fixWindow = {
			minMm: canLengthen ? -TAILORING_RULES.lengthenMaxMm : 0,
			maxMm: canShorten
				? Math.max(TAILORING_RULES.looseToleranceMm, signedMm)
				: TAILORING_RULES.looseToleranceMm,
		};
	} else {
		fixWindow = {
			minMm: -TAILORING_RULES.letOutMaxMm,
			maxMm: TAILORING_RULES.takeInMaxMm,
		};
	}

	return { marks, fixWindow };
}

export async function loader({ params, request }) {
	try {
		const data = await api(`/api/plans/${encodeURIComponent(params.id)}`);
		return { plan: data.plan };
	} catch (error) {
		if (error?.status === 401) {
			const url = new URL(request.url);
			const next = `${url.pathname}${url.search}`;
			throw redirect(`/signin?next=${encodeURIComponent(next)}`);
		}
		throw error;
	}
}

function PlanMeta({ plan }) {
	const chartLabel = plan.chart?.brand ?? plan.chartId;
	const fitLabel = plan.fit === "straight" ? "Straight" : "Fitted";
	const savedDate = new Date(plan.createdAt).toLocaleDateString();

	return (
		<section className={styles.card} aria-label="Plan details">
			<h2>Saved details</h2>
			<dl className={styles.meta}>
				<div>
					<dt>Chart</dt>
					<dd>{chartLabel}</dd>
				</div>
				<div>
					<dt>Fit</dt>
					<dd>{fitLabel}</dd>
				</div>
				<div>
					<dt>Embroidery</dt>
					<dd>{formatEmbroidery(plan.embroidered)}</dd>
				</div>
				<div>
					<dt>Saved</dt>
					<dd>{savedDate}</dd>
				</div>
			</dl>
		</section>
	);
}

function PlanAlterations({ result, unit }) {
	if (result.verdict !== "buy") return null;

	return (
		<section className={styles.card}>
			<h2>Alterations</h2>
			{result.alterations?.length > 0 ? (
				<ul className={styles.list}>
					{result.alterations.map((item) => (
						<li key={`${item.part}-${item.action}`}>
							<strong>{PART_LABELS[item.part] ?? item.part}</strong>:{" "}
							{item.action.replace("_", " ")} {formatMm(item.mm, unit)}
						</li>
					))}
				</ul>
			) : (
				<p>No alterations required.</p>
			)}
		</section>
	);
}

function PlanRejected({ rejected, unit }) {
	if (!rejected?.length) return null;

	return (
		<section className={styles.card}>
			<h2>Rejected sizes</h2>
			<ul className={styles.list}>
				{rejected.map((item) => (
					<li key={`${item.size}-${item.part}`}>
						{item.size} — {PART_LABELS[item.part] ?? item.part}:{" "}
						{formatReason(item.reason, unit)}
					</li>
				))}
			</ul>
		</section>
	);
}

export function Component() {
	const { plan } = useLoaderData();
	const rootData = useRouteLoaderData("root");
	const unit = rootData?.user?.unit === "cm" ? "cm" : "in";
	const result = plan.result;

	return (
		<main className={styles.page}>
			<Verdict
				verdict={result.verdict}
				size={result.size}
				eyebrow="Saved fit snapshot"
				note={
					result.decidingPart
						? `Deciding part: ${PART_LABELS[result.decidingPart] ?? result.decidingPart}`
						: undefined
				}
			/>

			<PlanMeta plan={plan} />

			<section className={styles.card} aria-label="Snapshot fit tapes">
				<h2>Alteration window</h2>
				<div className={styles.tapes}>
					{PARTS.map((part) => {
						const { marks, fixWindow } = snapshotTape(part, plan);
						return (
							<Tape
								key={part}
								part={PART_LABELS[part]}
								unit={unit}
								youMm={0}
								marks={marks}
								fixWindow={fixWindow}
								deciding={result.decidingPart === part}
								targetLabel="Your target"
								relative
							/>
						);
					})}
				</div>
			</section>

			<PlanAlterations result={result} unit={unit} />
			<PlanRejected rejected={result.rejected} unit={unit} />

			<Chit text={chitText(result)} title="Tailor chit" />

			<div className={styles.actions}>
				<Link to="/check" className={styles.link}>
					Check another chart
				</Link>
				<Link to="/naap" className={styles.link}>
					Back to measurements
				</Link>
			</div>
		</main>
	);
}
