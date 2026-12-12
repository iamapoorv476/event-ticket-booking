import type { NextFunction, Request, Response } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorHandler } from "../../src/errors/error.middleware";

/**
 * Minimal stand-in for an Express response: records what the handler
 * sends so the test can assert on status and body without a server.
 */
function createFakeResponse(headersSent = false) {
  const recorded: { statusCode: number | undefined; body: unknown } = {
    statusCode: undefined,
    body: undefined,
  };

  const response = {
    headersSent,
    status(code: number) {
      recorded.statusCode = code;
      return this;
    },
    json(body: unknown) {
      recorded.body = body;
      return this;
    },
  };

  return { response: response as unknown as Response, recorded };
}

/**
 * Express types `next` as several overloaded signatures, which a Vitest
 * mock cannot satisfy directly. The cast happens once, here; tests
 * assert on `nextMock`.
 */
function createFakeNext() {
  const nextMock = vi.fn();
  return { next: nextMock as unknown as NextFunction, nextMock };
}

const fakeRequest = {} as Request;

describe("errorHandler with unexpected errors", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("responds with a generic 500 that does not expose the internal error message", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { response, recorded } = createFakeResponse();
    const { next, nextMock } = createFakeNext();
    const internalError = new Error(
      "connect ECONNREFUSED 10.0.0.5:5432 password=secret",
    );

    errorHandler(internalError, fakeRequest, response, next);

    expect(recorded.statusCode).toBe(500);
    expect(recorded.body).toEqual({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred",
      },
    });
    expect(JSON.stringify(recorded.body)).not.toContain("secret");
    expect(nextMock).not.toHaveBeenCalled();
  });

  it("logs the original error on the server for debugging", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { response } = createFakeResponse();
    const { next } = createFakeNext();
    const internalError = new Error("database connection lost");

    errorHandler(internalError, fakeRequest, response, next);

    expect(consoleError).toHaveBeenCalledWith(internalError);
  });

  it("returns the same generic 500 when the thrown value is not an Error", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { response, recorded } = createFakeResponse();
    const { next } = createFakeNext();

    errorHandler("plain string failure", fakeRequest, response, next);

    expect(recorded.statusCode).toBe(500);
    expect(recorded.body).toEqual({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred",
      },
    });
  });

  it("hands the error to Express when the response has already started", () => {
    const { response, recorded } = createFakeResponse(true);
    const { next, nextMock } = createFakeNext();
    const lateError = new Error("failed while streaming the response");

    errorHandler(lateError, fakeRequest, response, next);

    expect(nextMock).toHaveBeenCalledWith(lateError);
    expect(recorded.statusCode).toBeUndefined();
    expect(recorded.body).toBeUndefined();
  });
});