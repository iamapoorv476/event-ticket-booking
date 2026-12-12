import type { ErrorRequestHandler, RequestHandler } from "express";
import { AppError } from "./app.error";

type ErrorResponseBody = {
  error: {
    code: string;
    message: string;
  };
};

function errorBody(code: string, message: string): ErrorResponseBody {
  return { error: { code, message } };
}

/**
 * express.json() reports parse and size failures with a string `type`
 * property ("entity.parse.failed", "entity.too.large").
 */
function bodyParserErrorType(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    typeof error.type === "string"
  ) {
    return error.type;
  }
  return undefined;
}

/** Runs after every router: no route matched this request. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(
    new AppError(
      404,
      "ROUTE_NOT_FOUND",
      `Route ${req.method} ${req.originalUrl} was not found`,
    ),
  );
};

/**
 * Turns every error into the API's JSON error format.
 * Known errors keep their status and code; anything unexpected becomes a
 * generic 500 so internal details never reach the client.
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  // A response that has started cannot change status; Express's default
  // handler closes the connection instead.
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json(errorBody(error.code, error.message));
    return;
  }

  const parserErrorType = bodyParserErrorType(error);

  if (parserErrorType === "entity.parse.failed") {
    res
      .status(400)
      .json(errorBody("INVALID_JSON", "Request body must be valid JSON"));
    return;
  }

  if (parserErrorType === "entity.too.large") {
    res
      .status(413)
      .json(errorBody("PAYLOAD_TOO_LARGE", "Request body is too large"));
    return;
  }

  // Unexpected: keep full details in the server log only.
  console.error(error);
  res
    .status(500)
    .json(errorBody("INTERNAL_SERVER_ERROR", "An unexpected error occurred"));
};