import { useId } from "react";
import styles from "../styles/Verdict.module.css";

function buildPinkingPoints() {
	const left = [];
	const right = [];
	const step = 12;

	for (let y = 0; y <= 120; y += step) {
		const inset = (y / step) % 2 === 0 ? 10 : 0;
		left.push(`${inset},${y}`);
	}

	for (let y = 120; y >= 0; y -= step) {
		const inset = (y / step) % 2 === 0 ? 350 : 360;
		right.push(`${inset},${y}`);
	}

	return [...left, ...right].join(" ");
}

const PINKING_POINTS = buildPinkingPoints();

export function Verdict({ verdict, size, eyebrow = "Your result", note }) {
	const clipId = useId();
	const isBuy = verdict === "buy";
	const label = isBuy ? `BUY ${size}` : "SKIP IT";

	return (
		<section className={styles.wrapper}>
			<p className={styles.eyebrow}>{eyebrow}</p>
			<h2 className="visually-hidden">{label}</h2>

			<svg
				className={styles.stamp}
				viewBox="0 0 360 120"
				role="presentation"
				aria-hidden="true"
			>
				<defs>
					<clipPath id={clipId}>
						<polygon points={PINKING_POINTS} />
					</clipPath>
				</defs>

				<g clipPath={`url(#${clipId})`}>
					<rect
						className={styles.tapeBg}
						x="0"
						y="0"
						width="360"
						height="120"
					/>
					<line
						className={styles.accentRule}
						x1="18"
						y1="16"
						x2="342"
						y2="16"
					/>
					<line
						className={styles.accentRule}
						x1="18"
						y1="104"
						x2="342"
						y2="104"
					/>
					<text
						className={
							isBuy ? styles.inkBack : `${styles.inkBack} ${styles.skipInkBack}`
						}
						x="184"
						y="79"
						textAnchor="middle"
					>
						{label}
					</text>
					<text
						className={
							isBuy
								? styles.inkFront
								: `${styles.inkFront} ${styles.skipInkFront}`
						}
						x="180"
						y="75"
						textAnchor="middle"
					>
						{label}
					</text>
				</g>
			</svg>

			{note && <p className={styles.note}>{note}</p>}
		</section>
	);
}
