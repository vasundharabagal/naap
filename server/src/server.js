import mongoose from "mongoose";
import app from "./app.js";
import connectDB from "./config/database.js";
import { env } from "./config/env.js";

const startServer = async () => {
	try {
		await connectDB();

		const server = app.listen(env.port, () => {
			console.log(`Naap server running on port ${env.port}`);
			console.log(`Health check: http://localhost:${env.port}/api/health`);
		});

		const shutdown = () => {
			server.close(async () => {
				await mongoose.connection.close();
				process.exit(0);
			});
		};

		process.on("SIGTERM", shutdown);
	} catch (error) {
		console.error("Server startup failed:", error.message);
		process.exit(1);
	}
};

startServer();
