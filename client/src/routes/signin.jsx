import { Form, redirect, useActionData, useNavigation } from "react-router";
import { ApiError, api } from "../api.js";
import styles from "../styles/Signin.module.css";

const MIN_PASSWORD_LENGTH = 8;
const FIELDS = ["email", "password"];
const DEFAULT_UNIT = "in";

/**
 * Returns a safe internal path from ?next=, or null.
 * Rejects external URLs, protocol-relative URLs ("//evil.com"),
 * backslash tricks ("/\evil.com") and links back to /signin.
 */
function getSafeNext(request) {
	const { origin, searchParams } = new URL(request.url);
	const next = searchParams.get("next");

	if (!next?.startsWith("/")) return null;
	if (next.startsWith("//") || next.startsWith("/\\")) return null;
	if (new URL(next, origin).origin !== origin) return null;
	if (next === "/signin" || next.startsWith("/signin?")) return null;

	return next;
}

function validate(intent, email, password) {
	if (intent !== "login" && intent !== "register") {
		return { error: "Invalid form action." };
	}
	if (!email) {
		return { intent, field: "email", error: "Email is required." };
	}
	if (!password) {
		return { intent, field: "password", error: "Password is required." };
	}
	if (intent === "register" && password.length < MIN_PASSWORD_LENGTH) {
		return {
			intent,
			field: "password",
			error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
		};
	}
	return null;
}

function buildPayload(intent, email, password) {
	if (intent === "register") {
		return { email, password, unit: DEFAULT_UNIT };
	}
	return { email, password };
}

export async function action({ request }) {
	const formData = await request.formData();
	const intent = formData.get("intent");
	const email = String(formData.get("email") ?? "").trim();
	const password = String(formData.get("password") ?? "");

	const invalid = validate(intent, email, password);
	if (invalid) return invalid;

	try {
		await api(`/api/auth/${intent}`, {
			method: "POST",
			body: JSON.stringify(buildPayload(intent, email, password)),
		});
	} catch (error) {
		if (error instanceof ApiError) {
			return { intent, field: error.field, error: error.message };
		}
		throw error;
	}

	// New accounts always start by saving measurements.
	if (intent === "register") return redirect("/naap");

	return redirect(getSafeNext(request) ?? "/naap");
}

function FieldError({ id, message }) {
	return (
		<p id={id} className={styles.error} role="alert">
			{message}
		</p>
	);
}

export function Component() {
	const actionData = useActionData();
	const navigation = useNavigation();

	const pendingIntent = navigation.formData?.get("intent");
	const isSubmitting = Boolean(pendingIntent);
	const intent = pendingIntent ?? actionData?.intent ?? "login";

	const errorField = FIELDS.includes(actionData?.field)
		? actionData.field
		: null;
	const emailError = errorField === "email" ? actionData.error : null;
	const passwordError = errorField === "password" ? actionData.error : null;
	const formError = actionData?.error && !errorField ? actionData.error : null;

	return (
		<main className={styles.page}>
			<section className={styles.card} aria-labelledby="signin-title">
				<h1 id="signin-title" className={styles.title}>
					Who are you?
				</h1>

				<p className={styles.subtitle}>
					Sign in to continue, or create an account to start your Naap
					measurements.
				</p>

				<Form method="post" className={styles.form}>
					<label htmlFor="email" className={styles.label}>
						Email
					</label>
					<input
						id="email"
						name="email"
						type="email"
						autoComplete="email"
						required
						className={styles.input}
						aria-invalid={emailError ? "true" : undefined}
						aria-describedby={emailError ? "email-error" : undefined}
					/>
					{emailError && <FieldError id="email-error" message={emailError} />}

					<label htmlFor="password" className={styles.label}>
						Password
					</label>
					<input
						id="password"
						name="password"
						type="password"
						autoComplete={
							intent === "register" ? "new-password" : "current-password"
						}
						minLength={intent === "register" ? MIN_PASSWORD_LENGTH : undefined}
						required
						className={styles.input}
						aria-invalid={passwordError ? "true" : undefined}
						aria-describedby={passwordError ? "password-error" : undefined}
					/>
					{passwordError && (
						<FieldError id="password-error" message={passwordError} />
					)}

					{formError && (
						<p className={styles.error} role="alert">
							{formError}
						</p>
					)}

					<button
						type="submit"
						name="intent"
						value="login"
						disabled={isSubmitting}
						className={styles.primaryButton}
					>
						{isSubmitting && intent === "login" ? "Signing in..." : "Sign in"}
					</button>
					<button
						type="submit"
						name="intent"
						value="register"
						disabled={isSubmitting}
						className={styles.secondaryButton}
					>
						{isSubmitting && intent === "register"
							? "Creating account..."
							: "Create account"}
					</button>
				</Form>
			</section>
		</main>
	);
}
