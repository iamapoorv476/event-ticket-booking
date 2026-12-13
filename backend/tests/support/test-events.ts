import { prisma } from "../../src/database/prisma.client";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

export function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * DAY_IN_MS);
}

let insertedEventCount = 0;

export async function insertEvent(
  overrides: {
    code?: string;
    name?: string;
    venue?: string;
    category?: string;
    startsAt?: Date;
    ticketPricePaise?: number;
    seatsAvailable?: number;
  } = {},
) {
  insertedEventCount += 1;
  return prisma.event.create({
    data: {
      code: overrides.code ?? `TEST-${insertedEventCount}`,
      name: overrides.name ?? "Test Event",
      venue: overrides.venue ?? "Town Hall",
      category: overrides.category ?? "theatre",
      startsAt: overrides.startsAt ?? daysFromNow(30),
      ticketPricePaise: overrides.ticketPricePaise ?? 150000,
      seatsAvailable: overrides.seatsAvailable ?? 10,
    },
  });
}