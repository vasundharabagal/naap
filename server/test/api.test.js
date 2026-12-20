import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { Chart } from "../src/models/chart.js";
import { GarmentMeasurement } from "../src/models/garmentMeasurement.js";
import { LoginAttempt } from "../src/models/loginAttempt.js";
import { Plan } from "../src/models/plan.js";
import { Session } from "../src/models/session.js";
import { User } from "../src/models/user.js";

let mongo;

const BODY = {
	bust: 900,
	waist: 750,
	hip: 950,
	shoulder: 380,
	length: 1000,
};

const VALID_CHART = {
	brand: "Fabindia",
	chartType: "garment",
	sourceUrl: "https://example.com/chart",
	sizes: [
		{
			label: "S",
			bust: 990,
			waist: 840,
			hip: 1040,
			shoulder: 380,
			length: 1000,
		},
		{
			label: "M",
			bust: 1040,
			waist: 890,
			hip: 1090,
			shoulder: 390,
			length: 1020,
		},
	],
};

async function registerAgent(email, password = "password123") {
	const agent = request.agent(app);
	const res = await agent.post("/api/auth/register").send({ email, password });
	return { agent, res };
}

beforeAll(async () => {
	mongo = await MongoMemoryServer.create({
		binary: { version: "8.3.16" },
	});
	await mongoose.connect(mongo.getUri());
	await Promise.all([
		User.syncIndexes(),
		Session.syncIndexes(),
		Chart.syncIndexes(),
		Plan.syncIndexes(),
		GarmentMeasurement.syncIndexes(),
		LoginAttempt.syncIndexes(),
	]);
}, 120000);

afterAll(async () => {
	await mongoose.connection.close();
	if (mongo) await mongo.stop();
});

describe("Naap API end-to-end", () => {
	let primary;
	let chartId;
	let firstPlanId;
	const otherAgents = [];

	it("registers a user and stores a hashed password and session in MongoDB", async () => {
		const { agent, res } = await registerAgent("Asha@Example.com");
		primary = agent;

		expect(res.status).toBe(201);
		expect(res.body.user.email).toBe("asha@example.com");
		expect(res.body.user.passwordHash).toBeUndefined();

		const dbUser = await User.findById(res.body.user.id);
		expect(dbUser).not.toBeNull();
		expect(dbUser.email).toBe("asha@example.com");
		expect(dbUser.passwordHash).toContain(":");
		expect(dbUser.passwordHash).not.toBe("password123");

		const sessionCount = await Session.countDocuments({ userId: dbUser._id });
		expect(sessionCount).toBe(1);
	});

	it("rejects duplicate email with 409", async () => {
		const res = await request(app)
			.post("/api/auth/register")
			.send({ email: "asha@example.com", password: "password123" });

		expect(res.status).toBe(409);
		expect(res.body.error.code).toBe("CONFLICT");
	});

	it("saves body measurements and persists them in MongoDB", async () => {
		const res = await primary.put("/api/me/body").send({ ...BODY, unit: "cm" });

		expect(res.status).toBe(200);
		expect(res.body.user.body).toEqual(BODY);
		expect(res.body.user.unit).toBe("cm");

		const dbUser = await User.findById(res.body.user.id);
		expect(dbUser.body.toObject()).toEqual(BODY);
		expect(dbUser.unit).toBe("cm");
	});

	it("refuses a non-increasing chart and names the offending row", async () => {
		const res = await primary.post("/api/charts").send({
			...VALID_CHART,
			brand: "BadChart",
			sizes: [VALID_CHART.sizes[0], { ...VALID_CHART.sizes[1], bust: 980 }],
		});

		expect(res.status).toBe(400);
		expect(res.body.error.field).toBe("sizes");
		expect(res.body.error.message).toContain("Row 2 (M)");
		expect(res.body.error.message).toContain("bust");

		const dbChart = await Chart.findOne({ brand: "BadChart" });
		expect(dbChart).toBeNull();
	});

	it("creates a valid chart and persists it in MongoDB", async () => {
		const res = await primary.post("/api/charts").send(VALID_CHART);

		expect(res.status).toBe(201);
		expect(res.body.chart.brand).toBe("Fabindia");
		chartId = res.body.chart._id;

		const dbChart = await Chart.findById(chartId);
		expect(dbChart).not.toBeNull();
		expect(dbChart.sizes).toHaveLength(2);

		const listRes = await request(app).get("/api/charts?brand=fab");
		expect(listRes.status).toBe(200);
		expect(listRes.body.charts).toHaveLength(1);
	});

	it("plans a buy decision and stores the snapshot in MongoDB", async () => {
		const res = await primary
			.post("/api/plans")
			.send({ chartId, fit: "fitted", embroidered: { shoulder: false } });

		expect(res.status).toBe(201);
		expect(res.body.planId).toBeTruthy();
		expect(res.body.result.verdict).toBe("buy");
		expect(res.body.result.size).toBe("S");
		expect(res.body.chit).toContain("Size S");

		const dbPlans = await Plan.find({ chartId });
		expect(dbPlans).toHaveLength(1);
		expect(dbPlans[0].result.verdict).toBe("buy");
		expect(dbPlans[0].result.size).toBe("S");
		expect(dbPlans[0]._id.toString()).toBe(res.body.planId);
		expect(dbPlans[0].brand).toBe("Fabindia");
		expect(dbPlans[0].body.toObject()).toEqual(BODY);
		expect(dbPlans[0].sizes.map((size) => size.toObject())).toEqual(
			VALID_CHART.sizes,
		);
		firstPlanId = res.body.planId;
	});

	it("does not apply calibration until 5 measurements exist", async () => {
		const first = await primary
			.post(`/api/charts/${chartId}/measurements`)
			.send({
				size: "S",
				part: "bust",
				value: 48,
				unit: "cm",
				measuredFlat: true,
			});
		expect(first.status).toBe(200);
		expect(first.body).toEqual({ count: 1, medianMm: 960, applied: false });

		const dbOne = await GarmentMeasurement.findOne({ chartId });
		expect(dbOne.measuredMm).toBe(960);

		for (let i = 1; i <= 3; i++) {
			const { agent } = await registerAgent(`m${i}@example.com`);
			otherAgents.push(agent);
			const res = await agent.post(`/api/charts/${chartId}/measurements`).send({
				size: "S",
				part: "bust",
				value: 48,
				unit: "cm",
				measuredFlat: true,
			});
			expect(res.status).toBe(200);
			expect(res.body.count).toBe(i + 1);
			expect(res.body.applied).toBe(false);
		}

		const countInDb = await GarmentMeasurement.countDocuments({ chartId });
		expect(countInDb).toBe(4);

		const planRes = await primary
			.post("/api/plans")
			.send({ chartId, fit: "fitted" });
		expect(planRes.status).toBe(201);
		expect(planRes.body.result.size).toBe("S");
	});

	it("applies calibration on the 5th measurement and changes the plan", async () => {
		const { agent } = await registerAgent("m4@example.com");
		otherAgents.push(agent);

		const res = await agent.post(`/api/charts/${chartId}/measurements`).send({
			size: "S",
			part: "bust",
			value: 48,
			unit: "cm",
			measuredFlat: true,
		});
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ count: 5, medianMm: 960, applied: true });

		const chartRes = await request(app).get(`/api/charts/${chartId}`);
		expect(chartRes.status).toBe(200);
		expect(chartRes.body.measured.S.bust).toEqual({
			medianMm: 960,
			count: 5,
		});

		const planRes = await primary
			.post("/api/plans")
			.send({ chartId, fit: "fitted" });
		expect(planRes.status).toBe(201);
		expect(planRes.body.result.verdict).toBe("buy");
		expect(planRes.body.result.size).toBe("M");
		expect(planRes.body.result.decidingPart).toBe("bust");

		const originalPlan = await Plan.findById(firstPlanId);
		expect(originalPlan.result.size).toBe("S");
	});

	it("replaces an existing user's measurement instead of duplicating it", async () => {
		const res = await primary.post(`/api/charts/${chartId}/measurements`).send({
			size: "S",
			part: "bust",
			value: 49,
			unit: "cm",
			measuredFlat: true,
		});
		expect(res.status).toBe(200);
		expect(res.body.count).toBe(5);
		expect(res.body.applied).toBe(true);

		const dbUser = await User.findOne({ email: "asha@example.com" });
		const dbMeasurement = await GarmentMeasurement.findOne({
			userId: dbUser._id,
			chartId,
			size: "S",
			part: "bust",
		});
		expect(dbMeasurement.measuredMm).toBe(980);
		expect(await GarmentMeasurement.countDocuments({ chartId })).toBe(5);
	});

	it("ignores a client-supplied result field when creating a plan", async () => {
		const res = await primary.post("/api/plans").send({
			chartId,
			fit: "fitted",
			result: { verdict: "skip", size: null, alterations: [], rejected: [] },
		});

		expect(res.status).toBe(201);
		expect(res.body.result.verdict).toBe("buy");
		expect(res.body.result.size).toBe("M");

		const latestPlan = await Plan.findOne({ chartId }).sort({ createdAt: -1 });
		expect(latestPlan.result.verdict).toBe("buy");
		expect(latestPlan.result.size).toBe("M");
	});

	it("scopes plans to the authenticated user and caps list at 5", async () => {
		const listRes = await primary.get("/api/plans");
		expect(listRes.status).toBe(200);
		expect(listRes.body.plans.length).toBeLessThanOrEqual(5);

		const ownRes = await primary.get(`/api/plans/${firstPlanId}`);
		expect(ownRes.status).toBe(200);

		const otherRes = await otherAgents[0].get(`/api/plans/${firstPlanId}`);
		expect(otherRes.status).toBe(404);
	});

	it("deletes the session on logout and rejects further requests with 401", async () => {
		const dbUser = await User.findOne({ email: "asha@example.com" });
		const logoutRes = await primary.post("/api/auth/logout");
		expect(logoutRes.status).toBe(200);

		expect(await Session.countDocuments({ userId: dbUser._id })).toBe(0);

		const meRes = await primary.get("/api/me");
		expect(meRes.status).toBe(401);
	});

	it("rate-limits login after 10 failed attempts with 429 and Retry-After", async () => {
		for (let i = 0; i < 10; i++) {
			const res = await request(app)
				.post("/api/auth/login")
				.set("X-Forwarded-For", "203.0.113.10")
				.send({ email: "asha@example.com", password: "wrong-password" });
			expect(res.status).toBe(401);
		}

		const attempt = await LoginAttempt.findOne({ ip: "203.0.113.10" });
		expect(attempt.attempts).toBe(10);

		const blocked = await request(app)
			.post("/api/auth/login")
			.set("X-Forwarded-For", "203.0.113.10")
			.send({ email: "asha@example.com", password: "password123" });
		expect(blocked.status).toBe(429);
		expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
	});

	it("handles malformed id (400), oversized body (413), and unknown route (404)", async () => {
		const badId = await request(app).get("/api/charts/not-an-id");
		expect(badId.status).toBe(400);
		expect(badId.body.error.code).toBe("INVALID_ID");

		const oversized = await request(app)
			.post("/api/auth/login")
			.send({ email: "a@b.com", password: "x".repeat(20_000) });
		expect(oversized.status).toBe(413);
		expect(oversized.body.error.code).toBe("PAYLOAD_TOO_LARGE");

		const missing = await request(app).get("/api/does-not-exist");
		expect(missing.status).toBe(404);
		expect(missing.body.error.code).toBe("NOT_FOUND");
	});
});
