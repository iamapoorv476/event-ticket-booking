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

  
  next(error);
};