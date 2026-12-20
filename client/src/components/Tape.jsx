import { fromMm } from "../../../shared/src/units.js";
import { tapeScale } from "../lib/tapeScale.js";
import styles from "../styles/Tape.module.css";

function formatVal(mm, unit) {
	if (!Number.isFinite(mm)) return "—";
	return `${fromMm(mm, unit).toFixed(1)} ${unit}`;
}

function getBounds(youMm, marks, fixWindow) {
	const values = [];
	if (Number.isFinite(youMm)) values.push(youMm);
	if (fixWindow) {
		if (Number.isFinite(fixWindow.minMm)) values.push(fixWindow.minMm);
		if (Number.isFinite(fixWindow.maxMm)) values.push(fixWindow.maxMm);
	}
	for (const mark of marks) {
		if (Number.isFinite(mark.mm)) values.push(mark.mm);
	}

	const rawMin = values.length ? Math.min(...values) : 0;
	const rawMax = values.length ? Math.max(...values) : 100;
	const pad = Math.max(12, Math.round((rawMax - rawMin) * 0.12));

	return { minMm: rawMin - pad, maxMm: rawMax + pad };
}

function buildSummary(part, unit, youMm, marks, deciding) {
	const markText = marks
		.map((mark) => `${mark.label} ${formatVal(mark.mm, unit)} (${mark.state})`)
		.join(", ");
	const prefix = deciding ? `${part} (deciding part)` : part;
	return `${prefix}. Target ${formatVal(youMm, unit)}. Sizes: ${markText || "none"}.`;
}

export function Tape({
	part,
	unit = "in",
	youMm,
	marks = [],
	fixWindow,
	deciding = false,
	targetLabel = "Target",
	relative = false,
}) {
	const { minMm, maxMm } = getBounds(youMm, marks, fixWindow);
	const toPct = tapeScale(minMm, maxMm, 100);
	const winStart = fixWindow ? toPct(Math.max(minMm, fixWindow.minMm)) : null;
	const winEnd = fixWindow ? toPct(Math.min(maxMm, fixWindow.maxMm)) : null;
	const showWindow = winStart !== null && winEnd !== null && winEnd > winStart;

	return (
		<article
			className={`${styles.tapeCard} ${deciding ? styles.deciding : ""}`}
		>
			<div className={styles.header}>
				<h3 className={styles.title}>{part}</h3>
				{deciding && <span className={styles.badge}>Deciding part</span>}
				{!relative && (
					<span className={styles.youLabel}>
						{targetLabel}: {formatVal(youMm, unit)}
					</span>
				)}
			</div>

			<p className="visually-hidden">
				{buildSummary(part, unit, youMm, marks, deciding)}
			</p>

			<div className={styles.track} aria-hidden="true">
				{showWindow && (
					<div
						className={styles.window}
						style={{ left: `${winStart}%`, width: `${winEnd - winStart}%` }}
					/>
				)}

				{Number.isFinite(youMm) && (
					<div className={styles.youPin} style={{ left: `${toPct(youMm)}%` }} />
				)}

				{marks.map((mark) => (
					<div
						key={`${mark.label}-${mark.state}`}
						className={`${styles.mark} ${styles[mark.state] ?? ""}`}
						style={{ left: `${toPct(mark.mm)}%` }}
					>
						<span className={styles.dot} />
						<span className={styles.markLabel}>{mark.label}</span>
					</div>
				))}
			</div>

			<div className={styles.legend} aria-hidden="true">
				<span>
					{relative ? "Alterable window" : `Min ${formatVal(minMm, unit)}`}
				</span>
				<span>{relative ? targetLabel : `Max ${formatVal(maxMm, unit)}`}</span>
			</div>
		</article>
	);
}
