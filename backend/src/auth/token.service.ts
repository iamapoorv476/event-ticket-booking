import jwt from "jsonwebtoken";
import { config } from "../config";
import { AppError } from "../errors/app.error";

export type UserRole = "USER" | "ADMIN";

export type AuthenticatedUser = {
  userId: string;
  role: UserRole;
};

export function issueAccessToken(userId: string, role: UserRole): string {
  return jwt.sign({ role }, config.jwtSecret, {
    algorithm: "HS256",
    subject: userId,
    expiresIn: config.jwtExpiresInSeconds,
  });
}

function invalidTokenError(): AppError {
  return new AppError(401, "INVALID_TOKEN", "Access token is invalid or has expired");
}

export function verifyAccessToken(token: string): AuthenticatedUser {
  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
  } catch {
    throw invalidTokenError();
  }

  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    (payload.role !== "USER" && payload.role !== "ADMIN")
  ) {
    throw invalidTokenError();
  }

  return { userId: payload.sub, role: payload.role };
}