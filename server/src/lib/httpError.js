export class HttpError extends Error {
	constructor(status, code, message, field) {
		super(message);
		this.status = status;
		this.code = code;
		if (field) this.field = field;
	}
}
