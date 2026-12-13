import { describe, expect, it } from "vitest";
import { bookingUnavailableReason, bookingView, canCancelBooking, validateTicketQuantity } from "./booking.availability";

const now = new Date("2027-01-10T12:00:00.000Z");
const future = "2027-01-15T13:30:00.000Z";

describe("bookingUnavailableReason (Book button state)", () => {
  it("allows booking an upcoming event with seats", () => {
    expect(bookingUnavailableReason({ startsAt: future, seatsAvailable: 5 }, now)).toBeNull();
  });

  it("disables booking when the event is sold out", () => {
    expect(bookingUnavailableReason({ startsAt: future, seatsAvailable: 0 }, now)).toBe("SOLD_OUT");
  });

  it("disables booking from the exact start time onwards", () => {
    expect(bookingUnavailableReason({ startsAt: now.toISOString(), seatsAvailable: 5 }, now)).toBe("STARTED");
  });
});

describe("validateTicketQuantity", () => {
  it("accepts a whole number from 1 up to the seats available", () => {
    expect(validateTicketQuantity("1", 3)).toBeNull();
    expect(validateTicketQuantity("3", 3)).toBeNull();
  });

  it.each(["0", "-1", "1.5", "abc", ""])("rejects %j", (input) => {
    expect(validateTicketQuantity(input, 3)).not.toBeNull();
  });

  it("rejects more tickets than seats available", () => {
    expect(validateTicketQuantity("4", 3)).toBe("Only 3 seats are available.");
  });

  it("rejects any quantity when sold out", () => {
    expect(validateTicketQuantity("1", 0)).toBe("This event is sold out.");
  });
});

describe("cancel availability and booking views", () => {
  it("shows Cancel only for a confirmed booking whose event has not started", () => {
    expect(canCancelBooking({ status: "CONFIRMED", event: { startsAt: future } }, now)).toBe(true);
    expect(canCancelBooking({ status: "CANCELLED", event: { startsAt: future } }, now)).toBe(false);
    expect(canCancelBooking({ status: "CONFIRMED", event: { startsAt: now.toISOString() } }, now)).toBe(false);
  });

  it("sorts bookings into upcoming, past and cancelled", () => {
    expect(bookingView({ status: "CONFIRMED", event: { startsAt: future } }, now)).toBe("UPCOMING");
    expect(bookingView({ status: "CONFIRMED", event: { startsAt: "2027-01-01T00:00:00Z" } }, now)).toBe("PAST");
    expect(bookingView({ status: "CANCELLED", event: { startsAt: future } }, now)).toBe("CANCELLED");
  });
});