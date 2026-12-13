import type { RequestHandler } from "express";
import { AppError } from "../errors/app.error";
import { verifyAccessToken } from "./token.service";
import type { AuthenticatedUser } from "./token.service";

declare global {
  namespace Express {
    interface Request {
      
      auth?: AuthenticatedUser;
    }
  }
}

const BEARER_PREFIX = "Bearer ";

export const requireAuthentication: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;

  if (header === undefined || !header.startsWith(BEARER_PREFIX)) {
    throw new AppError(401, "AUTHENTICATION_REQUIRED", "A valid access token is required");
  }

  req.auth = verifyAccessToken(header.slice(BEARER_PREFIX.length).trim());
  next();
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.auth?.role !== "ADMIN") {
    throw new AppError(403, "ADMIN_ACCESS_REQUIRED", "This action requires an administrator");
  }
  next();
};