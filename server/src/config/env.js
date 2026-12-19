import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config({
	path: fileURLToPath(new URL("../../../.env", import.meta.url)),
});

const requiredEnvVariables = ["PORT", "MONGODB_URI"];

for (const variable of requiredEnvVariables) {
	if (!process.env[variable]) {
		throw new Error(`Missing required environment variable: ${variable}`);
	}
}

export const env = {
	nodeEnv: process.env.NODE_ENV || "development",
	port: Number(process.env.PORT),
	mongoUri: process.env.MONGODB_URI,
};
