import { prisma } from "../database/prisma.client";
import { AppError } from "../errors/app.error";
import { eventNotFoundError } from "../events/event.service";
import { isValidUuid } from "../request.validation";
import { assertBookingCanBeCancelled, decideBooking } from "./booking.rules";
import type { BookingStatus } from "./booking.rules";

/**
 * Short transactions; waiting for a pooled connection or a row lock is
 * bounded, so a stuck request fails instead of hanging.
 */
const TRANSACTION_OPTIONS = { maxWait: 5_000, timeout: 10_000 };

const publicBookingFields = {
  id: true,
  tickets: true,
  totalPricePaise: true,
  status: true,
  bookedAt: true,
  cancelledAt: true,
  event: {
    select: {
      id: true,
      code: true,
      name: true,
      venue: true,
      category: true,
      startsAt: true,
      ticketPricePaise: true,
    },
  },
} as const;

type BookingRecord = {
  id: string;
  tickets: number;
  totalPricePaise: bigint;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  event: {
    id: string;
    code: string;
    name: string;
    venue: string;
    category: string;
    startsAt: Date;
    ticketPricePaise: number;
  };
};

/** BigInt cannot be serialised to JSON; totals stay far below Number.MAX_SAFE_INTEGER. */
function toPublicBooking(booking: BookingRecord) {
  return { ...booking, totalPricePaise: Number(booking.totalPricePaise) };
}

function bookingNotFoundError(): AppError {
  return new AppError(404, "BOOKING_NOT_FOUND", "Booking not found");
}

type LockedEventRow = {
  startsAt: Date | string;
  seatsAvailable: number;
  ticketPricePaise: number;
};

/**
 * Locks the event row, decides with the pure rules, then writes the new
 * seat count and the booking in the same transaction. Any failure rolls
 * both back, so seats never change for a rejected booking.
 */
export async function bookTickets(userId: string, eventId: string, tickets: number, now: Date) {
  if (!isValidUuid(eventId)) {
    throw eventNotFoundError();
  }

  return prisma.$transaction(async (tx) => {
    // Concurrent bookings, cancellations and seat additions for this event
    // wait here, so the seat check below always sees the latest committed count.
    const lockedRows = await tx.$queryRaw<LockedEventRow[]>`
      SELECT starts_at AS "startsAt",
             seats_available AS "seatsAvailable",
             ticket_price_paise AS "ticketPricePaise"
      FROM events
      WHERE id = ${eventId}::uuid
      FOR UPDATE
    `;
    const lockedEvent = lockedRows[0];
    if (lockedEvent === undefined) {
      throw eventNotFoundError();
    }

    const decision = decideBooking(
      {
        startsAt: new Date(lockedEvent.startsAt),
        seatsAvailable: lockedEvent.seatsAvailable,
        ticketPricePaise: lockedEvent.ticketPricePaise,
      },
      tickets,
      now,
    );

    await tx.event.update({
      where: { id: eventId },
      data: { seatsAvailable: decision.seatsRemaining },
    });

    const booking = await tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPricePaise: BigInt(decision.totalPricePaise),
        status: "CONFIRMED",
        bookedAt: now,
      },
      select: publicBookingFields,
    });

    return toPublicBooking(booking);
  }, TRANSACTION_OPTIONS);
}

type LockedBookingRow = {
  userId: string;
  status: BookingStatus;
  tickets: number;
};

/**
 * Lock order is always event first, then booking (the same order every
 * operation uses), which prevents deadlocks. The status is re-read under the
 * lock, so of two simultaneous cancellations only one can succeed.
 */
export async function cancelBooking(actorUserId: string, bookingId: string, now: Date) {
  if (!isValidUuid(bookingId)) {
    throw bookingNotFoundError();
  }

  const existing = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { eventId: true },
  });
  if (existing === null) {
    throw bookingNotFoundError();
  }

  return prisma.$transaction(async (tx) => {
    const eventRows = await tx.$queryRaw<Array<{ startsAt: Date | string }>>`
      SELECT starts_at AS "startsAt" FROM events WHERE id = ${existing.eventId}::uuid FOR UPDATE
    `;
    const bookingRows = await tx.$queryRaw<LockedBookingRow[]>`
      SELECT user_id AS "userId", status, tickets
      FROM bookings
      WHERE id = ${bookingId}::uuid
      FOR UPDATE
    `;
    const lockedEvent = eventRows[0];
    const lockedBooking = bookingRows[0];
    if (lockedEvent === undefined || lockedBooking === undefined) {
      throw bookingNotFoundError();
    }

    assertBookingCanBeCancelled(
      { userId: lockedBooking.userId, status: lockedBooking.status },
      new Date(lockedEvent.startsAt),
      actorUserId,
      now,
    );

    await tx.event.update({
      where: { id: existing.eventId },
      data: { seatsAvailable: { increment: lockedBooking.tickets } },
    });

    const cancelled = await tx.booking.update({
      where: { id: bookingId },
      data: { status: "CANCELLED", cancelledAt: now },
      select: publicBookingFields,
    });

    return toPublicBooking(cancelled);
  }, TRANSACTION_OPTIONS);
}

export async function listBookingsForUser(userId: string) {
  const bookings = await prisma.booking.findMany({
    where: { userId },
    orderBy: [{ bookedAt: "desc" }, { id: "asc" }],
    select: publicBookingFields,
  });
  return bookings.map(toPublicBooking);
}