/**
 * An expected, client-facing error: a known HTTP status, a stable
 * machine-readable code, and a message that is safe to show to clients.
 * Services and handlers throw this; the error middleware formats it.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}