import { HttpError } from "../lib/httpError.js";

export function notFound(_req, _res, next) {
	next(new HttpError(404, "NOT_FOUND", "Route not found"));
}

export function errorHandler(err, _req, res, _next) {
	if (err instanceof HttpError) {
		const body = { code: err.code, message: err.message };
		if (err.field) body.field = err.field;
		return res.status(err.status).json({ error: body });
	}

	if (err?.type === "entity.too.large" || err?.status === 413) {
		return res.status(413).json({
			error: { code: "PAYLOAD_TOO_LARGE", message: "Request body too large" },
		});
	}

	if (err?.name === "ValidationError") {
		const field = Object.keys(err.errors ?? {})[0];
		const message = field ? err.errors[field].message : err.message;
		return res.status(400).json({
			error: { code: "VALIDATION_ERROR", message, ...(field && { field }) },
		});
	}

	if (err?.code === 11000) {
		const field = Object.keys(err.keyPattern ?? {})[0];
		return res.status(409).json({
			error: {
				code: "CONFLICT",
				message: field ? `${field} already exists` : "Duplicate value",
				...(field && { field }),
			},
		});
	}

	if (err?.name === "CastError") {
		return res.status(400).json({
			error: {
				code: "INVALID_ID",
				message: `Invalid ${err.path}`,
				field: err.path,
			},
		});
	}

	console.error(err);
	return res.status(500).json({
		error: { code: "INTERNAL_ERROR", message: "Something went wrong" },
	});
}
