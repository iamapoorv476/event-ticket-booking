import jwt from "jsonwebtoken";
import { config } from "../config";

export type UserRole = "USER" | "ADMIN";

export function issueAccessToken(userId: string, role: UserRole): string {
  return jwt.sign({ role }, config.jwtSecret, {
    algorithm: "HS256",
    subject: userId,
    expiresIn: config.jwtExpiresInSeconds,
  });
}