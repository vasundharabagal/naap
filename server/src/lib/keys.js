import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;

export function generateToken() {
	return randomBytes(32).toString("hex");
}

export function hashToken(token) {
	return createHash("sha256").update(token).digest("hex");
}

export async function hashPassword(password) {
	const salt = randomBytes(16).toString("hex");
	const derived = await scryptAsync(password, salt, KEY_LENGTH);
	return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password, storedHash) {
	const [salt, expectedHex] = String(storedHash).split(":");
	if (!salt || !expectedHex) return false;

	const derived = await scryptAsync(password, salt, KEY_LENGTH);
	const expected = Buffer.from(expectedHex, "hex");
	if (derived.length !== expected.length) return false;

	return timingSafeEqual(derived, expected);
}
