import { AppError } from "../errors/app.error";

/**
 * Pure booking rules: no database, no HTTP, no clock. Every function takes
 * the facts it needs, including "now", so each rule is unit-testable.
 */
export type BookingStatus = "CONFIRMED" | "CANCELLED";

export type BookingDecision = {
  totalPricePaise: number;
  seatsRemaining: number;
};

/** An event has started once its start time is at or before `now`. */
export function hasEventStarted(startsAt: Date, now: Date): boolean {
  return startsAt.getTime() <= now.getTime();
}

/**
 * Decides a booking against the event's current, locked state.
 * The total is the current ticket price times the tickets: a snapshot
 * that later price changes do not affect.
 */
export function decideBooking(
  event: { startsAt: Date; seatsAvailable: number; ticketPricePaise: number },
  tickets: number,
  now: Date,
): BookingDecision {
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new AppError(
      400,
      "INVALID_TICKET_COUNT",
      "Number of tickets must be a whole number of at least 1",
    );
  }
  if (hasEventStarted(event.startsAt, now)) {
    throw new AppError(
      409,
      "EVENT_ALREADY_STARTED",
      "This event has already started and can no longer be booked",
    );
  }
  if (tickets > event.seatsAvailable) {
    throw new AppError(
      409,
      "INSUFFICIENT_SEATS",
      `Only ${event.seatsAvailable} seats are available`,
    );
  }
  return {
    totalPricePaise: event.ticketPricePaise * tickets,
    seatsRemaining: event.seatsAvailable - tickets,
  };
}

/**
 * Ownership is checked first, so someone else's request learns nothing
 * about the booking's status.
 */
export function assertBookingCanBeCancelled(
  booking: { userId: string; status: BookingStatus },
  eventStartsAt: Date,
  actorUserId: string,
  now: Date,
): void {
  if (booking.userId !== actorUserId) {
    throw new AppError(
      403,
      "NOT_BOOKING_OWNER",
      "Only the user who made this booking can cancel it",
    );
  }
  if (booking.status === "CANCELLED") {
    throw new AppError(
      409,
      "BOOKING_ALREADY_CANCELLED",
      "This booking has already been cancelled",
    );
  }
  if (hasEventStarted(eventStartsAt, now)) {
    throw new AppError(
      409,
      "EVENT_ALREADY_STARTED",
      "This event has already started, so the booking can no longer be cancelled",
    );
  }
}