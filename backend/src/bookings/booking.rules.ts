export type BookingStatus = "CONFIRMED" | "CANCELLED";

export type BookingDecision = {
  totalPricePaise: number;
  seatsRemaining: number;
};

export function hasEventStarted(_startsAt: Date, _now: Date): boolean {
  throw new Error("hasEventStarted is not implemented yet");
}

export function decideBooking(
  _event: { startsAt: Date; seatsAvailable: number; ticketPricePaise: number },
  _tickets: number,
  _now: Date,
): BookingDecision {
  throw new Error("decideBooking is not implemented yet");
}

export function assertBookingCanBeCancelled(
  _booking: { userId: string; status: BookingStatus },
  _eventStartsAt: Date,
  _actorUserId: string,
  _now: Date,
): void {
  throw new Error("assertBookingCanBeCancelled is not implemented yet");
}