import { HttpError } from "../lib/httpError.js";
import { hashToken } from "../lib/keys.js";
import { Session } from "../models/session.js";
import { User } from "../models/user.js";

export const SESSION_COOKIE = "naap_session";

export async function requireUser(req, _res, next) {
	const token = req.cookies?.[SESSION_COOKIE];
	if (!token) {
		return next(new HttpError(401, "UNAUTHORIZED", "Authentication required"));
	}

	const session = await Session.findOne({
		tokenHash: hashToken(token),
		expiresAt: { $gt: new Date() },
	});
	if (!session) {
		return next(new HttpError(401, "UNAUTHORIZED", "Session expired"));
	}

	const user = await User.findById(session.userId);
	if (!user) {
		return next(new HttpError(401, "UNAUTHORIZED", "Authentication required"));
	}

	req.user = user;
	req.session = session;
	return next();
}
