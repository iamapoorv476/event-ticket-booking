import bcrypt from "bcryptjs";
import { config } from "../config";

export function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, config.passwordHashRounds);
}

export function verifyPassword(
  plainPassword: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}