import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError, api, errorMessage } from "../api/api.client";
import type { Booking, EventSummary } from "../api/api.client";
import { validateTicketQuantity } from "../bookings/booking.availability";
import { Button, TextField } from "../components/FormControls";
import { Notice } from "../components/Notice";
import { formatEventDateTime, formatPaise } from "../formatting";

export function BookingForm({
  event,
  onCancel,
  onBooked,
  onAvailabilityChanged,
}: {
  event: EventSummary;
  onCancel: () => void;
  onBooked: (booking: Booking) => void;
  onAvailabilityChanged: () => void;
}) {
  const [quantityText, setQuantityText] = useState("1");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const quantityError = validateTicketQuantity(quantityText, event.seatsAvailable);
  const quantity = quantityError === null ? Number(quantityText.trim()) : 0;
  const maxQuantity = Math.max(event.seatsAvailable, 1);

  function step(delta: number) {
    const current = Number.parseInt(quantityText, 10);
    const next = Math.min(Math.max((Number.isNaN(current) ? 1 : current) + delta, 1), maxQuantity);
    setQuantityText(String(next));
  }

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (quantityError !== null) {
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      onBooked(await api.bookTickets(event.id, quantity));
    } catch (error) {
      setSubmitError(errorMessage(error));
      // Seats changed (or the event started) since the page loaded: refresh the list.
      if (error instanceof ApiError && error.status === 409) {
        onAvailabilityChanged();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div>
        <p className="font-display text-2xl font-bold leading-tight">{event.name}</p>
        <p className="mt-1 text-sm text-ink-soft">
          {formatEventDateTime(event.startsAt)} · {event.venue}
        </p>
      </div>

      <div className="flex items-end gap-2">
        <Button type="button" variant="secondary" aria-label="One ticket fewer" onClick={() => step(-1)} className="h-11 w-11 px-0">
          −
        </Button>
        <TextField
          label="Tickets"
          inputMode="numeric"
          value={quantityText}
          onChange={(changeEvent) => setQuantityText(changeEvent.target.value)}
          error={quantityError ?? undefined}
          hint={`Up to ${event.seatsAvailable} available`}
          className="w-36"
        />
        <Button type="button" variant="secondary" aria-label="One ticket more" onClick={() => step(1)} className="h-11 w-11 px-0">
          +
        </Button>
      </div>

      <dl className="grid grid-cols-[1fr_auto] gap-y-2 rounded-2xl bg-paper-deep p-5 text-sm">
        <dt className="text-ink-soft">Price per ticket</dt>
        <dd className="text-right font-medium">{formatPaise(event.ticketPricePaise)}</dd>
        <dt className="text-ink-soft">Tickets</dt>
        <dd className="text-right font-medium">{quantityError === null ? quantity : "–"}</dd>
        <dt className="mt-2 border-t border-ink/15 pt-3 font-semibold">Total</dt>
        <dd className="mt-2 border-t border-ink/15 pt-3 text-right font-display text-2xl font-bold">
          {quantityError === null ? formatPaise(event.ticketPricePaise * quantity) : "–"}
        </dd>
      </dl>

      {submitError !== null && <Notice tone="error">{submitError}</Notice>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={submitting || quantityError !== null}>
          {submitting ? "Booking…" : "Confirm booking"}
        </Button>
      </div>
    </form>
  );
}