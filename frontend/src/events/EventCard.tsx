import type { EventSummary } from "../api/api.client";
import { bookingUnavailableReason } from "../bookings/booking.availability";
import { EventPoster } from "../components/EventPoster";
import { Button } from "../components/FormControls";
import { formatEventDateTime, formatPaise } from "../formatting";

const labelClass = "text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft";

export function EventCard({
  event,
  featured,
  onBook,
}: {
  event: EventSummary;
  featured: boolean;
  onBook: (event: EventSummary) => void;
}) {
  const unavailable = bookingUnavailableReason(event, new Date());

  return (
    <article
      className={`flex overflow-hidden rounded-3xl border border-ink/15 bg-white/60 ${
        featured ? "flex-col md:col-span-2 md:flex-row" : "flex-col"
      }`}
    >
      <div className={featured ? "md:w-5/12" : ""}>
        <EventPoster event={event} size={featured ? "large" : "regular"} />
      </div>
      <div className="flex flex-1 flex-col gap-5 p-6 md:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-paper">{event.category}</span>
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">{event.code}</span>
        </div>
        <h3 className={`font-display font-bold leading-[1.05] ${featured ? "text-4xl md:text-5xl" : "text-2xl"}`}>
          {event.name}
        </h3>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className={labelClass}>When</dt>
            <dd className="mt-0.5 font-medium">{formatEventDateTime(event.startsAt)}</dd>
          </div>
          <div>
            <dt className={labelClass}>Where</dt>
            <dd className="mt-0.5 font-medium">{event.venue}</dd>
          </div>
          <div>
            <dt className={labelClass}>Price</dt>
            <dd className="mt-0.5 font-medium">{formatPaise(event.ticketPricePaise)} per ticket</dd>
          </div>
          <div>
            <dt className={labelClass}>Seats</dt>
            <dd className={`mt-0.5 font-medium ${event.seatsAvailable === 0 ? "text-vermilion-deep" : ""}`}>
              {event.seatsAvailable === 0 ? "Sold out" : `${event.seatsAvailable} available`}
            </dd>
          </div>
        </dl>
        <div className="mt-auto flex items-center justify-between gap-4 pt-1">
          <p className="text-sm text-ink-soft">
            {unavailable === "STARTED" && "This event has started."}
            {unavailable === "SOLD_OUT" && "No seats left."}
          </p>
          <Button
            type="button"
            onClick={() => onBook(event)}
            disabled={unavailable !== null}
            aria-label={`Book tickets for ${event.name}`}
          >
            Book
          </Button>
        </div>
      </div>
    </article>
  );
}