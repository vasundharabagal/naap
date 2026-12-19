import cors from "cors";
import express from "express";

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Health check API
app.get("/api/health", (_req, res) => {
	res.status(200).json({
		success: true,
		message: "Naap API is running",
	});
});

export default app;
