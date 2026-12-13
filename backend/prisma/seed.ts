import "dotenv/config";
import { hashPassword } from "../src/auth/password.service";
import { prisma } from "../src/database/prisma.client";

function readRequired(name: string): string {
  const value = process.env[name];
  if (value === undefined || value.trim() === "") {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

async function seedAdministrator(): Promise<void> {
  const email = readRequired("ADMIN_EMAIL").trim().toLowerCase();
  const password = readRequired("ADMIN_PASSWORD");
  const name = process.env.ADMIN_NAME?.trim() || "Administrator";

  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters");
  }

  const passwordHash = await hashPassword(password);

  await prisma.user.upsert({
    where: { email },
    create: { name, email, passwordHash, role: "ADMIN" },
    update: { name, passwordHash, role: "ADMIN" },
  });

  console.log(`Administrator account ready: ${email}`);
}

seedAdministrator()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });