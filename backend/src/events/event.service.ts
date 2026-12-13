import { prisma } from "../database/prisma.client";
import { prismaErrorCode } from "../database/prisma.errors";
import { AppError } from "../errors/app.error";
import { isValidUuid } from "../request.validation";
import { MAX_SEATS } from "./event.validation";
import type { CreateEventInput, SearchEventsInput, UpdateEventInput } from "./event.validation";

/** The fields every event response contains, and nothing else. */
const publicEventFields = {
  id: true,
  code: true,
  name: true,
  venue: true,
  category: true,
  startsAt: true,
  ticketPricePaise: true,
  seatsAvailable: true,
} as const;

export function eventNotFoundError(): AppError {
  return new AppError(404, "EVENT_NOT_FOUND", "Event not found");
}

function eventCodeTakenError(): AppError {
  return new AppError(
    409,
    "EVENT_CODE_ALREADY_EXISTS",
    "Another event already uses this event code",
  );
}

export async function createEvent(input: CreateEventInput) {
  try {
    return await prisma.event.create({ data: input, select: publicEventFields });
  } catch (error) {
    // Unique index on code: the real guarantee, also under concurrent creates.
    if (prismaErrorCode(error) === "P2002") {
      throw eventCodeTakenError();
    }
    throw error;
  }
}

export async function updateEvent(eventId: string, input: UpdateEventInput) {
  if (!isValidUuid(eventId)) {
    throw eventNotFoundError();
  }

  try {
    return await prisma.event.update({
      where: { id: eventId },
      data: input,
      select: publicEventFields,
    });
  } catch (error) {
    const code = prismaErrorCode(error);
    if (code === "P2002") {
      throw eventCodeTakenError();
    }
    if (code === "P2025") {
      throw eventNotFoundError();
    }
    throw error;
  }
}

/**
 * Deletes an event only if it has no bookings at all.
 * The event row is locked first, so a booking cannot slip in between the
 * check and the delete. The foreign key (RESTRICT) is a second guarantee.
 */
export async function deleteEvent(eventId: string): Promise<void> {
  if (!isValidUuid(eventId)) {
    throw eventNotFoundError();
  }

  await prisma.$transaction(async (tx) => {
    const lockedRows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE
    `;
    if (lockedRows.length === 0) {
      throw eventNotFoundError();
    }

    const bookingCount = await tx.booking.count({ where: { eventId } });
    if (bookingCount > 0) {
      throw new AppError(
        409,
        "EVENT_HAS_BOOKINGS",
        "This event has bookings and cannot be deleted",
      );
    }

    await tx.event.delete({ where: { id: eventId } });
  });
}

/**
 * Adds seats without letting the total exceed MAX_SEATS, even under
 * concurrent additions.
 *
 * One conditional UPDATE does the check and the increment together. If
 * another transaction is updating the same row, PostgreSQL makes this one
 * wait, then re-checks the WHERE condition against the newly committed count
 * before applying it. No separate read can go stale.
 */
export async function addSeats(eventId: string, seats: number) {
  if (!isValidUuid(eventId)) {
    throw eventNotFoundError();
  }

  return prisma.$transaction(async (tx) => {
    const updatedRowCount = await tx.$executeRaw`
      UPDATE events
      SET seats_available = seats_available + ${seats},
          updated_at = now()
      WHERE id = ${eventId}::uuid
        AND seats_available + ${seats} <= ${MAX_SEATS}
    `;

    if (updatedRowCount === 0) {
      // Only decides which error to report; the write has already been refused.
      const existing = await tx.event.findUnique({
        where: { id: eventId },
        select: { id: true },
      });
      if (existing === null) {
        throw eventNotFoundError();
      }
      throw new AppError(
        409,
        "SEAT_LIMIT_EXCEEDED",
        `Seats available cannot exceed ${MAX_SEATS}`,
      );
    }

    // Same transaction, still holding the row lock: reads exactly what was written.
    return tx.event.findUniqueOrThrow({
      where: { id: eventId },
      select: publicEventFields,
    });
  });
}

/**
 * Upcoming events (start strictly after `now`), filtered with AND.
 * Name and venue: case-insensitive "contains". Category: case-insensitive
 * exact match. Date and price ranges: inclusive at both ends.
 */
export function searchUpcomingEvents(filters: SearchEventsInput, now: Date) {
  return prisma.event.findMany({
    where: {
      startsAt: {
        gt: now,
        ...(filters.from !== undefined ? { gte: filters.from } : {}),
        ...(filters.to !== undefined ? { lte: filters.to } : {}),
      },
      ticketPricePaise: {
        ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
        ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
      },
      ...(filters.name !== undefined
        ? { name: { contains: filters.name, mode: "insensitive" as const } }
        : {}),
      ...(filters.venue !== undefined
        ? { venue: { contains: filters.venue, mode: "insensitive" as const } }
        : {}),
      ...(filters.category !== undefined
        ? { category: { equals: filters.category, mode: "insensitive" as const } }
        : {}),
    },
    orderBy: [{ startsAt: "asc" }, { name: "asc" }],
    select: publicEventFields,
  });
}

export function listUpcomingEvents(now: Date) {
  return searchUpcomingEvents({}, now);
}