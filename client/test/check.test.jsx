// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as check from "../src/routes/check.jsx";
import * as root from "../src/routes/root.jsx";

const BODY = {
	bust: 900,
	waist: 750,
	hip: 950,
	shoulder: 380,
	length: 1000,
};

// Shoulder slack is 8mm (388 - 380), above shoulderToleranceMm (5mm) and
// within shoulderTakeInMaxMm (10mm), so embroidered shoulder flips BUY L -> SKIP IT.
const CHART = {
	_id: "chart-1",
	brand: "Test Kurta Co.",
	category: "kurta",
	chartType: "garment",
	sizes: [
		{
			label: "L",
			bust: 1052,
			waist: 902,
			hip: 1102,
			shoulder: 388,
			length: 1000,
		},
	],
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

describe("check route", () => {
	it("flips verdict from BUY to SKIP IT on embroidered shoulder without refetching", async () => {
		const fetchMock = vi.fn(async (input) => {
			const url = String(input);
			if (url === "/api/me") {
				return jsonResponse({
					user: { id: "u1", email: "asha@example.com", body: BODY, unit: "in" },
				});
			}
			if (url === "/api/charts") {
				return jsonResponse({ charts: [CHART] });
			}
			if (url === "/api/charts/chart-1") {
				return jsonResponse({ chart: CHART, measured: {} });
			}
			return jsonResponse({ error: { code: "NOT_FOUND", message: url } }, 404);
		});
		vi.stubGlobal("fetch", fetchMock);

		const router = createMemoryRouter(
			[
				{
					id: "root",
					path: "/",
					loader: root.loader,
					shouldRevalidate: root.shouldRevalidate,
					Component: root.Component,
					HydrateFallback: () => null,
					children: [
						{
							path: "check",
							loader: check.loader,
							action: check.action,
							shouldRevalidate: check.shouldRevalidate,
							Component: check.Component,
						},
					],
				},
			],
			{ initialEntries: ["/check?chart=chart-1&fit=straight"] },
		);

		const user = userEvent.setup();
		render(<RouterProvider router={router} />);

		await waitFor(() => {
			expect(
				screen.getByRole("heading", { level: 2, name: "BUY L" }),
			).toBeTruthy();
		});
		expect(screen.getByLabelText("Brand and chart").value).toBe("chart-1");

		const callsAfterLoad = fetchMock.mock.calls.length;

		await user.click(screen.getByLabelText("Embroidered shoulder"));

		await waitFor(() => {
			expect(
				screen.getByRole("heading", { level: 2, name: "SKIP IT" }),
			).toBeTruthy();
		});

		expect(fetchMock.mock.calls.length).toBe(callsAfterLoad);
	});
});
