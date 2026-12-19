import path from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import authRouter from "./routes/auth.js";
import chartsRouter from "./routes/charts.js";
import plansRouter from "./routes/plans.js";

const clientDistPath = fileURLToPath(
	new URL("../../../client/dist", import.meta.url),
);

const app = express();

app.set("trust proxy", 1);
app.use(helmet());
app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
	res.status(200).json({
		ok: true,
		db: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
	});
});

app.use("/api", authRouter);
app.use("/api/charts", chartsRouter);
app.use("/api/plans", plansRouter);

if (process.env.NODE_ENV === "production") {
	app.use(express.static(clientDistPath));
	app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
		res.sendFile(path.join(clientDistPath, "index.html"));
	});
}

app.use(notFound);
app.use(errorHandler);

export default app;
