import { prisma } from "../../src/database/prisma.client";

const TEST_DATABASE_NAME = "ticket_booking_test";

/**
 * Empties all tables before each test.
 * Refuses to run unless connected to exactly the test database, so a
 * misconfigured environment can never wipe development data.
 */
export async function resetDatabase(): Promise<void> {
  const rows = await prisma.$queryRaw<Array<{ current_database: string }>>`
    SELECT current_database()
  `;
  const databaseName = rows[0]?.current_database;

  if (databaseName !== TEST_DATABASE_NAME) {
    throw new Error(
      `Refusing to reset database "${databaseName}": tests must run against "${TEST_DATABASE_NAME}"`,
    );
  }

  await prisma.$executeRaw`TRUNCATE TABLE users CASCADE`;
}