export class ConverterError extends Error {
	constructor(message: string, public severity?: 'error' | 'warn' | 'info') {
		super(message);
		this.name = 'ConverterError';
		this.severity = severity;
	}
}
