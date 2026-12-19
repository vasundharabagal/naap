import app from "./app.js";
import connectDB from "./config/database.js";
import { env } from "./config/env.js";

const startServer = async () => {
	try {
		// Connect to MongoDB first
		await connectDB();

		// Start Express server
		app.listen(env.port, () => {
			console.log(`Naap server running on port ${env.port}`);
			console.log(`Health check: http://localhost:${env.port}/api/health`);
		});
	} catch (error) {
		console.error("Server startup failed:", error.message);
		process.exit(1);
	}
};

startServer();
