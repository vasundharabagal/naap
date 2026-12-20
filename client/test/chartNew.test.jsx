// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as chartNew from "../src/routes/chartNew.jsx";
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

describe("chartNew route", () => {
	it("shows line-specific parse error under the rows textarea", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async (input) => {
				if (String(input) === "/api/me") {
					return jsonResponse({
						user: {
							id: "u1",
							email: "asha@example.com",
							body: BODY,
							unit: "in",
						},
					});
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
							path: "charts/new",
							action: chartNew.action,
							Component: chartNew.Component,
						},
					],
				},
			],
			{ initialEntries: ["/charts/new"] },
		);

		const user = userEvent.setup();
		render(<RouterProvider router={router} />);

		const textarea = await screen.findByLabelText(/Measurement rows/i);
		await user.type(
			textarea,
			"Size Bust Waist Hip Shoulder Length\nS 36 31 38 13.5 42\nM 38 33",
		);

		await waitFor(() => {
			expect(screen.getByRole("alert").textContent).toBe(
				"Line 3: expected 6 values",
			);
		});
		expect(textarea.getAttribute("aria-invalid")).toBe("true");
		expect(textarea.getAttribute("aria-describedby")).toContain("rows-error");
	});
});
