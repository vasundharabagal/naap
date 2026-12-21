import { useEffect, useRef } from "react";
import { Form, Link, Outlet, redirect, useLocation } from "react-router";
import { api } from "../api.js";
import styles from "../styles/Layout.module.css";

const BODY_PARTS = ["bust", "waist", "hip", "shoulder", "length"];

function hasBodyMeasurements(body) {
	return BODY_PARTS.every(
		(part) => Number.isFinite(body?.[part]) && body[part] > 0,
	);
}

export async function loader({ request }) {
	const url = new URL(request.url);

	if (url.pathname === "/signin" || url.pathname === "/logout") {
		return { user: null };
	}

	try {
		const data = await api("/api/me");
		const user = data.user;

		if (url.pathname !== "/naap" && !hasBodyMeasurements(user?.body)) {
			throw redirect("/naap");
		}

		return data;
	} catch (error) {
		if (error.status === 401) {
			const next = `${url.pathname}${url.search}`;
			throw redirect(`/signin?next=${encodeURIComponent(next)}`);
		}

		throw error;
	}
}

export function shouldRevalidate({ formMethod, defaultShouldRevalidate }) {
	return formMethod ? defaultShouldRevalidate : false;
}

export function announce(message) {
	const region = document.getElementById("announcements");
	if (!region) return;
	region.textContent = "";
	requestAnimationFrame(() => {
		region.textContent = message;
	});
}

function getPageLabel(pathname) {
	if (pathname.startsWith("/charts/new")) return "Add a size chart";
	if (pathname.startsWith("/plans/")) return "Saved fit plan";
	if (pathname === "/check") return "Find your fit";
	if (pathname === "/naap") return "Body measurements";
	if (pathname === "/signin") return "Sign in";
	return "Naap";
}

function Header() {
	return (
		<header className={styles.header}>
			<div className={styles.headerInner}>
				<Link to="/check" className={styles.brand}>
					NAAP
				</Link>
				<nav className={styles.nav} aria-label="Main navigation">
					<Link to="/naap" className={styles.navLink}>
						Measurements
					</Link>
					<Link to="/check" className={styles.navLink}>
						Check fit
					</Link>
					<Link to="/charts/new" className={styles.navLink}>
						Add chart
					</Link>
					<Form method="post" action="/logout">
						<button type="submit" className={styles.logoutButton}>
							Log out
						</button>
					</Form>
				</nav>
			</div>
		</header>
	);
}

export function Component() {
	const { pathname } = useLocation();
	const isFirstRender = useRef(true);
	const showHeader = pathname !== "/signin";

	useEffect(() => {
		if (isFirstRender.current) {
			isFirstRender.current = false;
			return;
		}
		announce(`Navigated to ${getPageLabel(pathname)}`);
	}, [pathname]);

	return (
		<>
			<a href="#main-content" className={styles.skipLink}>
				Skip to content
			</a>
			{showHeader && <Header />}
			<div id="main-content" tabIndex={-1}>
				<Outlet />
			</div>
			<div
				id="announcements"
				className="visually-hidden"
				aria-live="polite"
				aria-atomic="true"
			/>
		</>
	);
}
