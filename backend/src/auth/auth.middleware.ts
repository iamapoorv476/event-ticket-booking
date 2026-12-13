import type { Request, RequestHandler } from "express";
import { AppError } from "../errors/app.error";
import { verifyAccessToken } from "./token.service";
import type { AuthenticatedUser } from "./token.service";

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuthentication for every protected route. */
      auth?: AuthenticatedUser;
    }
  }
}

const BEARER_PREFIX = "Bearer ";

function authenticationRequiredError(): AppError {
  return new AppError(401, "AUTHENTICATION_REQUIRED", "A valid access token is required");
}

/** Requires a valid Bearer token and attaches the caller to req.auth. */
export const requireAuthentication: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;

  if (header === undefined || !header.startsWith(BEARER_PREFIX)) {
    throw authenticationRequiredError();
  }

  req.auth = verifyAccessToken(header.slice(BEARER_PREFIX.length).trim());
  next();
};

/** Must run after requireAuthentication. */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.auth?.role !== "ADMIN") {
    throw new AppError(403, "ADMIN_ACCESS_REQUIRED", "This action requires an administrator");
  }
  next();
};

/** The caller on a route protected by requireAuthentication. */
export function getAuthenticatedUser(req: Request): AuthenticatedUser {
  if (req.auth === undefined) {
    throw authenticationRequiredError();
  }
  return req.auth;
}