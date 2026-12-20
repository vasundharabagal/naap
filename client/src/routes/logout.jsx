import { redirect } from "react-router";
import { api } from "../api.js";

export function loader() {
	return redirect("/");
}

export async function action() {
	try {
		await api("/api/auth/logout", { method: "POST" });
	} catch (error) {
		if (error?.status !== 401) throw error;
	}

	return redirect("/signin");
}
