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

function hasFullSnapshot(plan) {
	const hasBody = PARTS.every((part) => Number.isFinite(plan.body?.[part]));
	const hasSizes =
		Array.isArray(plan.sizes) &&
		plan.sizes.length > 0 &&
		plan.sizes.every((size) =>
			PARTS.every((part) => Number.isFinite(size?.[part])),
		);
	return hasBody && hasSizes;
}

function getFixWindow(part, youMm, embroidered, maxMark) {
	if (part === "shoulder") {
		const canNarrow =
			!embroidered.shoulder || TAILORING_RULES.embroideredShoulderCanNarrow;
		return {
			minMm: youMm,
			maxMm: youMm + (canNarrow ? TAILORING_RULES.shoulderTakeInMaxMm : 0),
		};
	}

	if (part === "length") {
		const canLengthen = !embroidered.hem;
		const canShorten =
			!embroidered.hem || TAILORING_RULES.borderedHemCanShorten;
		return {
			minMm: youMm - (canLengthen ? TAILORING_RULES.lengthenMaxMm : 0),
			maxMm: canShorten
				? Math.max(youMm + TAILORING_RULES.looseToleranceMm, maxMark)
				: youMm + TAILORING_RULES.looseToleranceMm,
		};
	}

	return {
		minMm: youMm - TAILORING_RULES.letOutMaxMm,
		maxMm: youMm + TAILORING_RULES.takeInMaxMm,
	};
}

function fullSnapshotTape(part, plan) {
	const { body, sizes, fit, embroidered = {}, result } = plan;
	const hasEase = ["bust", "waist", "hip"].includes(part);
	// Snapshot omits chartType, so garment ease is assumed for bust/waist/hip.
	const ease = hasEase ? (TAILORING_RULES.easeMm[fit] ?? 0) : 0;
	const youMm = body[part] + ease;

	const marks = sizes.map((size) => {
		const isChosen = result.verdict === "buy" && result.size === size.label;
		const isRejected = result.rejected.some(
			(item) => item.size === size.label && item.part === part,
		);
		const state = isChosen ? "chosen" : isRejected ? "rejected" : "ok";
		return { label: size.label, mm: size[part], state };
	});

	const maxMark = Math.max(youMm, ...marks.map((mark) => mark.mm));
	return {
		youMm,
		marks,
		fixWindow: getFixWindow(part, youMm, embroidered, maxMark),
		relative: false,
	};
}

function fallbackSnapshotTape(part, plan) {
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

	return {
		youMm: 0,
		marks,
		fixWindow: getFixWindow(part, 0, embroidered, signedMm),
		relative: true,
	};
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
	const fitLabel = plan.fit === "straight" ? "Straight" : "Fitted";
	const savedDate = new Date(plan.createdAt).toLocaleDateString();

	return (
		<section className={styles.card} aria-label="Plan details">
			<h2>Saved details</h2>
			<dl className={styles.meta}>
				{plan.brand && (
					<div>
						<dt>Brand</dt>
						<dd>{plan.brand}</dd>
					</div>
				)}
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
				<h2>{hasFullSnapshot(plan) ? "Fit tapes" : "Alteration window"}</h2>
				<div className={styles.tapes}>
					{PARTS.map((part) => {
						const tape = hasFullSnapshot(plan)
							? fullSnapshotTape(part, plan)
							: fallbackSnapshotTape(part, plan);
						return (
							<Tape
								key={part}
								part={PART_LABELS[part]}
								unit={unit}
								youMm={tape.youMm}
								marks={tape.marks}
								fixWindow={tape.fixWindow}
								deciding={result.decidingPart === part}
								targetLabel={tape.relative ? "Your target" : "Target"}
								relative={tape.relative}
							/>
						);
					})}
				</div>
			</section>

			<PlanAlterations result={result} unit={unit} />
			<PlanRejected rejected={result.rejected} unit={unit} />

			<Chit text={chitText(result)} title="Tailor chit" />

			<nav className={styles.actions} aria-label="Next steps">
				<Link to="/check" className={styles.primaryLink}>
					Check another kurta
				</Link>
				<Link to="/naap" className={styles.secondaryLink}>
					My measurements
				</Link>
			</nav>
		</main>
	);
}
