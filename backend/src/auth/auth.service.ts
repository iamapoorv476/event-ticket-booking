import { prisma } from "../database/prisma.client";
import { AppError } from "../errors/app.error";
import type { LoginInput, RegisterInput } from "./auth.validation";
import { hashPassword, verifyPassword } from "./password.service";
import { issueAccessToken } from "./token.service";
import type { UserRole } from "./token.service";

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

export type AuthResult = {
  user: PublicUser;
  token: string;
};

function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

function toAuthResult(user: PublicUser): AuthResult {
  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    token: issueAccessToken(user.id, user.role),
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);

  try {
    const user = await prisma.user.create({
      data: { name: input.name, email: input.email, passwordHash },
    });
    return toAuthResult(user);
  } catch (error) {
    
    if (isUniqueConstraintViolation(error)) {
      throw new AppError(
        409,
        "EMAIL_ALREADY_REGISTERED",
        "An account with this email already exists",
      );
    }
    throw error;
  }
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  if (user === null || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  }

  return toAuthResult(user);
}