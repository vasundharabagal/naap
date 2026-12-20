import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { ApiError } from "../api.js";
import styles from "../styles/Layout.module.css";

function describeError(error) {
	if (error instanceof ApiError) {
		return {
			status: error.status,
			title: error.status === 404 ? "Not found" : "Request failed",
			message: error.message,
		};
	}

	if (isRouteErrorResponse(error)) {
		return {
			status: error.status,
			title: error.status === 404 ? "Page not found" : error.statusText,
			message:
				typeof error.data === "string"
					? error.data
					: "We could not load this page.",
		};
	}

	return {
		status: null,
		title: "Something went wrong",
		message: error?.message || "An unexpected error occurred.",
	};
}

export function RouteError() {
	const error = useRouteError();
	const { status, title, message } = describeError(error);

	return (
		<main className={styles.errorPage}>
			<section className={styles.errorCard} role="alert">
				{status && <p className={styles.errorStatus}>Error {status}</p>}
				<h1>{title}</h1>
				<p>{message}</p>
				<Link to="/check" className={styles.errorLink}>
					Back to Fit Check
				</Link>
			</section>
		</main>
	);
}

export function NotFound() {
	return (
		<main className={styles.errorPage}>
			<section className={styles.errorCard}>
				<p className={styles.errorStatus}>Error 404</p>
				<h1>Page not found</h1>
				<p>The page you asked for does not exist.</p>
				<Link to="/check" className={styles.errorLink}>
					Back to Fit Check
				</Link>
			</section>
		</main>
	);
}
