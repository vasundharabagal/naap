import { Router } from "express";
import { HttpError } from "../lib/httpError.js";
import {
	generateToken,
	hashPassword,
	hashToken,
	verifyPassword,
} from "../lib/keys.js";
import { requireUser, SESSION_COOKIE } from "../middleware/requireUser.js";
import { LoginAttempt } from "../models/loginAttempt.js";
import { Session } from "../models/session.js";
import { User } from "../models/user.js";

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const BODY_PARTS = ["bust", "waist", "hip", "shoulder", "length"];

function cookieOptions() {
	return {
		httpOnly: true,
		sameSite: "lax",
		secure: process.env.NODE_ENV === "production",
		maxAge: SESSION_TTL_MS,
		path: "/",
	};
}

function toPublicUser(user) {
	return {
		id: user._id,
		email: user.email,
		body: user.body,
		unit: user.unit,
	};
}

async function issueSession(res, userId) {
	const token = generateToken();
	await Session.create({
		tokenHash: hashToken(token),
		userId,
		expiresAt: new Date(Date.now() + SESSION_TTL_MS),
	});
	res.cookie(SESSION_COOKIE, token, cookieOptions());
}

async function getRetryAfterSeconds(ip) {
	const record = await LoginAttempt.findOne({ ip });
	const now = Date.now();
	if (!record || record.expiresAt.getTime() <= now) return 0;
	if (record.attempts < RATE_LIMIT_MAX) return 0;
	return Math.max(1, Math.ceil((record.expiresAt.getTime() - now) / 1000));
}

async function recordLoginFailure(ip) {
	const now = new Date();
	const existing = await LoginAttempt.findOne({ ip });

	if (!existing || existing.expiresAt <= now) {
		await LoginAttempt.findOneAndUpdate(
			{ ip },
			{
				$set: {
					attempts: 1,
					windowStartedAt: now,
					expiresAt: new Date(now.getTime() + RATE_LIMIT_WINDOW_MS),
				},
			},
			{ upsert: true },
		);
		return;
	}

	await LoginAttempt.updateOne(
		{ _id: existing._id },
		{ $inc: { attempts: 1 } },
	);
}

const router = Router();

router.post("/auth/register", async (req, res) => {
	const { email, password, unit } = req.body ?? {};
	if (typeof email !== "string" || !email.trim()) {
		throw new HttpError(400, "VALIDATION_ERROR", "Email is required", "email");
	}
	if (typeof password !== "string" || password.length < 8) {
		throw new HttpError(
			400,
			"VALIDATION_ERROR",
			"Password must be at least 8 characters",
			"password",
		);
	}

	const passwordHash = await hashPassword(password);
	const user = await User.create({
		email,
		passwordHash,
		...(unit !== undefined && { unit }),
	});

	await issueSession(res, user._id);
	res.status(201).json({ user: toPublicUser(user) });
});

router.post("/auth/login", async (req, res) => {
	const ip = req.ip || "unknown";
	const retryAfter = await getRetryAfterSeconds(ip);
	if (retryAfter > 0) {
		res.set("Retry-After", String(retryAfter));
		throw new HttpError(
			429,
			"RATE_LIMITED",
			"Too many failed login attempts. Try again later.",
		);
	}

	const email = String(req.body?.email ?? "")
		.trim()
		.toLowerCase();
	const password = String(req.body?.password ?? "");
	const user = await User.findOne({ email });
	const valid = user && (await verifyPassword(password, user.passwordHash));

	if (!valid) {
		await recordLoginFailure(ip);
		throw new HttpError(
			401,
			"INVALID_CREDENTIALS",
			"Invalid email or password",
		);
	}

	await LoginAttempt.deleteOne({ ip });
	await issueSession(res, user._id);
	res.status(200).json({ user: toPublicUser(user) });
});

router.post("/auth/logout", requireUser, async (req, res) => {
	await Session.deleteOne({ _id: req.session._id });
	const { maxAge: _maxAge, ...clearOpts } = cookieOptions();
	res.clearCookie(SESSION_COOKIE, clearOpts);
	res.status(200).json({ ok: true });
});

router.get("/me", requireUser, (req, res) => {
	res.status(200).json({ user: toPublicUser(req.user) });
});

router.put("/me/body", requireUser, async (req, res) => {
	const body = {};
	for (const part of BODY_PARTS) {
		const value = req.body?.[part];
		if (!Number.isFinite(value)) {
			throw new HttpError(
				400,
				"VALIDATION_ERROR",
				`${part} must be a finite number`,
				part,
			);
		}
		body[part] = value;
	}

	req.user.body = body;
	if (req.body?.unit !== undefined) req.user.unit = req.body.unit;
	await req.user.save();

	res.status(200).json({ user: toPublicUser(req.user) });
});

export default router;
