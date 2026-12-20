import { useState } from "react";
import { announce } from "../routes/root.jsx";
import styles from "../styles/Chit.module.css";

async function shareOrCopy(text) {
	if (typeof navigator !== "undefined" && navigator.share) {
		try {
			await navigator.share({ text });
			return "Shared";
		} catch (error) {
			if (error?.name === "AbortError") return "";
		}
	}

	if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
		await navigator.clipboard.writeText(text);
		return "Copied";
	}

	return "Copy unavailable";
}

export function Chit({ text, title = "Tailor chit" }) {
	const [status, setStatus] = useState("");

	async function handleShare() {
		try {
			const message = await shareOrCopy(text);
			if (!message) return;
			setStatus(message);
			announce(message);
		} catch {
			setStatus("Could not copy");
			announce("Could not copy");
		}
	}

	return (
		<section className={styles.card}>
			<div className={styles.header}>
				<h2 className={styles.title}>{title}</h2>
				<button
					type="button"
					className={styles.shareButton}
					onClick={handleShare}
				>
					Share chit
				</button>
			</div>

			<pre className={styles.chit}>{text}</pre>

			{status && <p className={styles.feedback}>{status}</p>}
		</section>
	);
}
