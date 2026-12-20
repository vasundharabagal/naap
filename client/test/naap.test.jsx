// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as naap from "../src/routes/naap.jsx";
import * as root from "../src/routes/root.jsx";

const BODY = {
	bust: 900,
	waist: 750,
	hip: 950,
	shoulder: 380,
	length: 1000,
};

function jsonResponse(body, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

describe("naap route", () => {
	it("renders server field error under the bust input", async () => {
		const errorMessage = "Bust measurement is outside the allowed range.";

		vi.stubGlobal(
			"fetch",
			vi.fn(async (input, init) => {
				const url = String(input);
				if (url === "/api/me") {
					return jsonResponse({
						user: {
							id: "u1",
							email: "asha@example.com",
							body: BODY,
							unit: "in",
						},
					});
				}
				if (url === "/api/plans") {
					return jsonResponse({ plans: [] });
				}
				if (url === "/api/me/body" && init?.method === "PUT") {
					return jsonResponse(
						{
							error: {
								code: "VALIDATION_ERROR",
								message: errorMessage,
								field: "bust",
							},
						},
						400,
					);
				}
				return jsonResponse({ error: { code: "NOT_FOUND", message: "" } }, 404);
			}),
		);

		const router = createMemoryRouter(
			[
				{
					id: "root",
					path: "/",
					loader: root.loader,
					shouldRevalidate: root.shouldRevalidate,
					Component: root.Component,
					children: [
						{
							id: "naap",
							path: "naap",
							loader: naap.loader,
							action: naap.action,
							Component: naap.Component,
						},
					],
				},
			],
			{ initialEntries: ["/naap"] },
		);

		const user = userEvent.setup();
		render(<RouterProvider router={router} />);

		const bustInput = await screen.findByLabelText(/Bust/i);
		await user.click(
			screen.getByRole("button", { name: /Save measurements/i }),
		);

		await waitFor(() => {
			const errorEl = document.getElementById("bust-error");
			expect(errorEl).not.toBeNull();
			expect(errorEl.textContent).toBe(errorMessage);
		});

		expect(bustInput.getAttribute("aria-invalid")).toBe("true");
		expect(bustInput.getAttribute("aria-describedby")).toBe("bust-error");
	});
});
