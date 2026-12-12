import type { ErrorRequestHandler, RequestHandler } from "express";
import { AppError } from "./app.error";
import type { ErrorDetail } from "./app.error";

type ErrorResponseBody = {
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
  };
};

function errorBody(
  code: string,
  message: string,
  details?: ErrorDetail[],
): ErrorResponseBody {
  return details === undefined
    ? { error: { code, message } }
    : { error: { code, message, details } };
}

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

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(
    new AppError(
      404,
      "ROUTE_NOT_FOUND",
      `Route ${req.method} ${req.originalUrl} was not found`,
    ),
  );
};


export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    res
      .status(error.statusCode)
      .json(errorBody(error.code, error.message, error.details));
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

  console.error(error);
  res
    .status(500)
    .json(errorBody("INTERNAL_SERVER_ERROR", "An unexpected error occurred"));
};