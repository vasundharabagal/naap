import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "./app.js";

let server;
let baseUrl;

beforeAll(async () => {
	server = app.listen(0);

	await new Promise((resolve) => {
		server.once("listening", resolve);
	});

	const address = server.address();
	baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
	await new Promise((resolve, reject) => {
		server.close((error) => {
			if (error) reject(error);
			else resolve();
		});
	});
});

describe("Health API", () => {
	it("should return a successful health response", async () => {
		const response = await fetch(`${baseUrl}/api/health`);
		const data = await response.json();

		expect(response.status).toBe(200);
		expect(data).toEqual({
			success: true,
			message: "Naap API is running",
		});
	});
});
