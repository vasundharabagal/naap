import { fromMm } from "../../../shared/src/units.js";
import styles from "../styles/ChartNew.module.css";

const PARTS = ["bust", "waist", "hip", "shoulder", "length"];

export function ChartPreview({ result, unit = "in" }) {
	if (!result) return null;

	if (result.error) {
		return (
			<p className={styles.error} role="alert">
				{result.error}
			</p>
		);
	}

	const sizes = result.sizes ?? [];
	if (sizes.length === 0) return null;

	return (
		<section className={styles.card} aria-label="Parsed chart preview">
			<h2 className={styles.previewTitle}>Preview ({sizes.length} sizes)</h2>
			<div className={styles.tableWrap}>
				<table>
					<thead>
						<tr>
							<th>Size</th>
							{PARTS.map((part) => (
								<th key={part}>{part}</th>
							))}
						</tr>
					</thead>
					<tbody>
						{sizes.map((size) => (
							<tr key={size.label}>
								<th>{size.label}</th>
								{PARTS.map((part) => (
									<td key={part}>
										{fromMm(size[part], unit).toFixed(1)} {unit}
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</section>
	);
}
