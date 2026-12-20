export class ApiError extends Error {
	constructor(status, code, message, field) {
		super(message);
		this.name = "ApiError";
		this.status = status;
		this.code = code;
		this.field = field;
	}
}

export async function api(path, options = {}) {
	const response = await fetch(path, {
		...options,
		credentials: "same-origin",
		headers: {
			...(options.body && {
				"Content-Type": "application/json",
			}),
			...options.headers,
		},
	});

	const data = await response.json().catch(() => ({}));

	if (!response.ok) {
		const error = data.error ?? {};

		throw new ApiError(
			response.status,
			error.code ?? "REQUEST_FAILED",
			error.message ?? "Something went wrong",
			error.field,
		);
	}

	return data;
}
