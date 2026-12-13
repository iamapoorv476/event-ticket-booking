import type { BookingStatus, EventSummary } from "../api/api.client";

/**
 * UI mirrors of the backend rules, used to disable buttons early.
 * The server remains the authority and enforces every rule again.
 */
export type BookingUnavailableReason = "STARTED" | "SOLD_OUT";

/** Same rule as the backend: started once the start time is at or before now. */
export function hasStarted(startsAt: string, now: Date): boolean {
  return new Date(startsAt).getTime() <= now.getTime();
}

export function bookingUnavailableReason(
  event: Pick<EventSummary, "startsAt" | "seatsAvailable">,
  now: Date,
): BookingUnavailableReason | null {
  if (hasStarted(event.startsAt, now)) {
    return "STARTED";
  }
  if (event.seatsAvailable < 1) {
    return "SOLD_OUT";
  }
  return null;
}

/** null = valid. A whole number from 1 up to the seats available. */
export function validateTicketQuantity(input: string, seatsAvailable: number): string | null {
  if (seatsAvailable < 1) {
    return "This event is sold out.";
  }
  if (!/^\d+$/.test(input.trim())) {
    return "Enter a whole number of tickets.";
  }
  const quantity = Number(input.trim());
  if (quantity < 1) {
    return "Book at least 1 ticket.";
  }
  if (quantity > seatsAvailable) {
    return `Only ${seatsAvailable} ${seatsAvailable === 1 ? "seat is" : "seats are"} available.`;
  }
  return null;
}

type BookingFacts = { status: BookingStatus; event: { startsAt: string } };

export function canCancelBooking(booking: BookingFacts, now: Date): boolean {
  return booking.status === "CONFIRMED" && !hasStarted(booking.event.startsAt, now);
}

export type BookingView = "UPCOMING" | "PAST" | "CANCELLED";

export function bookingView(booking: BookingFacts, now: Date): BookingView {
  if (booking.status === "CANCELLED") {
    return "CANCELLED";
  }
  return hasStarted(booking.event.startsAt, now) ? "PAST" : "UPCOMING";
}