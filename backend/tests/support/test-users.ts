import { issueAccessToken } from "../../src/auth/token.service";
import type { UserRole } from "../../src/auth/token.service";
import { prisma } from "../../src/database/prisma.client";

let createdUserCount = 0;

export async function createUserWithToken(role: UserRole) {
  createdUserCount += 1;
  const user = await prisma.user.create({
    data: {
      name: `${role} user ${createdUserCount}`,
      email: `${role.toLowerCase()}${createdUserCount}@example.com`,
      passwordHash: "not-used-by-token-based-tests",
      role,
    },
  });
  const token = issueAccessToken(user.id, role);
  return { user, token, authorization: `Bearer ${token}` };
}