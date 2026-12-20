import { createBrowserRouter, redirect } from "react-router";
import { NotFound, RouteError } from "./components/RouteError.jsx";
import * as chartNew from "./routes/chartNew.jsx";
import * as check from "./routes/check.jsx";
import * as logout from "./routes/logout.jsx";
import * as naap from "./routes/naap.jsx";
import * as plan from "./routes/plan.jsx";
import * as root from "./routes/root.jsx";
import * as signin from "./routes/signin.jsx";

const router = createBrowserRouter([
	{
		id: "root",
		path: "/",
		loader: root.loader,
		shouldRevalidate: root.shouldRevalidate,
		Component: root.Component,
		ErrorBoundary: RouteError,

		children: [
			{
				index: true,
				loader: () => redirect("/check"),
				ErrorBoundary: RouteError,
			},
			{
				path: "check",
				loader: check.loader,
				action: check.action,
				shouldRevalidate: check.shouldRevalidate,
				Component: check.Component,
				ErrorBoundary: RouteError,
			},
			{
				path: "signin",
				action: signin.action,
				Component: signin.Component,
				ErrorBoundary: RouteError,
			},
			{
				id: "naap",
				path: "naap",
				loader: naap.loader,
				action: naap.action,
				Component: naap.Component,
				ErrorBoundary: RouteError,
			},
			{
				path: "charts/new",
				action: chartNew.action,
				Component: chartNew.Component,
				ErrorBoundary: RouteError,
			},
			{
				path: "plans/:id",
				loader: plan.loader,
				Component: plan.Component,
				ErrorBoundary: RouteError,
			},
			{
				path: "logout",
				loader: logout.loader,
				action: logout.action,
				ErrorBoundary: RouteError,
			},
			{
				path: "*",
				Component: NotFound,
				ErrorBoundary: RouteError,
			},
		],
	},
]);

export default router;
