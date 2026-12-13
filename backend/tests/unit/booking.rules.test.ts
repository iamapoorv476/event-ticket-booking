import { describe, expect, it } from "vitest";
import {
  assertBookingCanBeCancelled,
  decideBooking,
  hasEventStarted,
} from "../../src/bookings/booking.rules";

const now = new Date("2027-01-10T12:00:00.000Z");
const upcomingEvent = {
  startsAt: new Date("2027-01-15T13:30:00.000Z"),
  seatsAvailable: 10,
  ticketPricePaise: 150000,
};

function captureError(action: () => unknown): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("hasEventStarted", () => {
  it("is true at exactly the start time", () => {
    expect(hasEventStarted(now, now)).toBe(true);
  });

  it("is true after the start time", () => {
    expect(hasEventStarted(new Date(now.getTime() - 1), now)).toBe(true);
  });

  it("is false one millisecond before the start time", () => {
    expect(hasEventStarted(new Date(now.getTime() + 1), now)).toBe(false);
  });
});

describe("decideBooking", () => {
  it("charges the current ticket price per ticket and reduces the seats", () => {
    expect(decideBooking(upcomingEvent, 3, now)).toEqual({
      totalPricePaise: 450000,
      seatsRemaining: 7,
    });
  });

  it("allows booking exactly the remaining seats", () => {
    expect(decideBooking(upcomingEvent, 10, now)).toEqual({
      totalPricePaise: 1500000,
      seatsRemaining: 0,
    });
  });

  it("rejects more tickets than seats available", () => {
    expect(captureError(() => decideBooking(upcomingEvent, 11, now))).toMatchObject({
      statusCode: 409,
      code: "INSUFFICIENT_SEATS",
    });
  });

  it("rejects an event that starts exactly now", () => {
    const startingNow = { ...upcomingEvent, startsAt: now };

    expect(captureError(() => decideBooking(startingNow, 1, now))).toMatchObject({
      statusCode: 409,
      code: "EVENT_ALREADY_STARTED",
    });
  });

  it.each([0, -1, 1.5, Number.NaN])("rejects a ticket count of %s", (tickets) => {
    expect(captureError(() => decideBooking(upcomingEvent, tickets, now))).toMatchObject({
      statusCode: 400,
      code: "INVALID_TICKET_COUNT",
    });
  });
});

describe("assertBookingCanBeCancelled", () => {
  const ownerId = "owner-id";
  const confirmedBooking = { userId: ownerId, status: "CONFIRMED" as const };

  it("allows the owner to cancel a confirmed booking before the event starts", () => {
    expect(() =>
      assertBookingCanBeCancelled(confirmedBooking, upcomingEvent.startsAt, ownerId, now),
    ).not.toThrow();
  });

  it("rejects anyone but the owner, before revealing anything about the booking", () => {
    const cancelledBooking = { userId: ownerId, status: "CANCELLED" as const };

    expect(
      captureError(() =>
        assertBookingCanBeCancelled(cancelledBooking, upcomingEvent.startsAt, "someone-else", now),
      ),
    ).toMatchObject({ statusCode: 403, code: "NOT_BOOKING_OWNER" });
  });

  it("rejects a booking that is already cancelled", () => {
    const cancelledBooking = { userId: ownerId, status: "CANCELLED" as const };

    expect(
      captureError(() =>
        assertBookingCanBeCancelled(cancelledBooking, upcomingEvent.startsAt, ownerId, now),
      ),
    ).toMatchObject({ statusCode: 409, code: "BOOKING_ALREADY_CANCELLED" });
  });

  it("rejects cancellation once the event has started", () => {
    expect(
      captureError(() => assertBookingCanBeCancelled(confirmedBooking, now, ownerId, now)),
    ).toMatchObject({ statusCode: 409, code: "EVENT_ALREADY_STARTED" });
  });
});