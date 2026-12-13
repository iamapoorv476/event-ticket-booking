import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../api/api.client";
import type { Booking } from "../api/api.client";
import { Dialog } from "../components/Dialog";
import { EventPoster } from "../components/EventPoster";
import { Button } from "../components/FormControls";
import { Notice } from "../components/Notice";
import { formatDate, formatEventDateTime, formatPaise } from "../formatting";
import { bookingView, canCancelBooking } from "./booking.availability";
import type { BookingView } from "./booking.availability";

type ViewFilter = BookingView | "ALL";

const viewFilters: Array<{ id: ViewFilter; label: string }> = [
  { id: "ALL", label: "All" },
  { id: "UPCOMING", label: "Upcoming" },
  { id: "PAST", label: "Past" },
  { id: "CANCELLED", label: "Cancelled" },
];

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [viewFilter, setViewFilter] = useState<ViewFilter>("ALL");
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoadState("loading");
    try {
      setBookings(await api.myBookings());
      setLoadState("ready");
    } catch (error) {
      setLoadError(errorMessage(error));
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function confirmCancellation() {
    if (cancelTarget === null) {
      return;
    }
    setCancelling(true);
    setCancelError(null);
    try {
      const cancelled = await api.cancelBooking(cancelTarget.id);
      setCancelTarget(null);
      setConfirmation(`Cancelled your booking for ${cancelled.event.name}. The seats have been released.`);
      await loadBookings();
    } catch (error) {
      setCancelError(errorMessage(error));
      await loadBookings();
    } finally {
      setCancelling(false);
    }
  }

  const now = new Date();
  const visible = bookings.filter((booking) => viewFilter === "ALL" || bookingView(booking, now) === viewFilter);
  const countFor = (filter: ViewFilter) =>
    filter === "ALL" ? bookings.length : bookings.filter((booking) => bookingView(booking, now) === filter).length;

  return (
    <div className="flex flex-col gap-8">
      <header className="border-b border-ink/15 pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-vermilion-deep">Your tickets</p>
        <h1 className="mt-3 font-display text-5xl font-black tracking-tight sm:text-7xl">My bookings</h1>
      </header>

      {confirmation !== null && <Notice tone="success">{confirmation}</Notice>}

      <div role="group" aria-label="Filter bookings" className="flex gap-2 overflow-x-auto">
        {viewFilters.map((filter) => (
          <button
            key={filter.id}
            type="button"
            aria-pressed={viewFilter === filter.id}
            onClick={() => setViewFilter(filter.id)}
            className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
              viewFilter === filter.id ? "border-ink bg-ink text-paper" : "border-ink/25 hover:border-ink"
            }`}
          >
            {filter.label} <span className="opacity-60">{loadState === "ready" ? countFor(filter.id) : ""}</span>
          </button>
        ))}
      </div>

      {loadState === "loading" && <p className="text-ink-soft">Loading your bookings…</p>}

      {loadState === "error" && (
        <div className="flex flex-col items-start gap-4">
          <Notice tone="error">{loadError}</Notice>
          <Button type="button" variant="secondary" onClick={() => void loadBookings()}>Try again</Button>
        </div>
      )}

      {loadState === "ready" && visible.length === 0 && (
        <div className="rounded-3xl border border-dashed border-ink/30 p-10 text-center">
          <p className="font-display text-2xl font-bold">
            {bookings.length === 0 ? "You haven't booked anything yet." : "Nothing in this view."}
          </p>
        </div>
      )}

      {loadState === "ready" && visible.length > 0 && (
        <ul className="flex flex-col gap-5">
          {visible.map((booking) => {
            const view = bookingView(booking, now);
            const cancellable = canCancelBooking(booking, now);
            return (
              <li
                key={booking.id}
                className={`grid overflow-hidden rounded-3xl border border-ink/15 bg-white/60 sm:grid-cols-[10rem_1fr] md:grid-cols-[10rem_1fr_14rem] ${
                  view === "CANCELLED" ? "opacity-70" : ""
                }`}
              >
                <div className="hidden sm:block">
                  <EventPoster event={booking.event} />
                </div>
                <div className="flex flex-col gap-3 p-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        booking.status === "CONFIRMED" ? "bg-teal text-paper" : "bg-ink/10 text-ink"
                      }`}
                    >
                      {booking.status === "CONFIRMED" ? "Confirmed" : "Cancelled"}
                    </span>
                    {view === "PAST" && <span className="text-xs font-semibold text-ink-soft">Event has started</span>}
                  </div>
                  <h2 className="font-display text-2xl font-bold leading-tight">{booking.event.name}</h2>
                  <p className="text-sm text-ink-soft">
                    {formatEventDateTime(booking.event.startsAt)} · {booking.event.venue}
                  </p>
                  <p className="text-xs text-ink-soft">
                    Booked {formatDate(booking.bookedAt)}
                    {booking.cancelledAt !== null && ` · Cancelled ${formatDate(booking.cancelledAt)}`}
                  </p>
                </div>
                <div className="flex flex-row items-center justify-between gap-4 border-t border-ink/10 bg-paper-deep/60 p-6 sm:col-span-2 md:col-span-1 md:flex-col md:items-end md:justify-center md:border-l md:border-t-0">
                  <div className="md:text-right">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">
                      {booking.tickets} ticket{booking.tickets === 1 ? "" : "s"}
                    </p>
                    <p className="font-display text-3xl font-bold">{formatPaise(booking.totalPricePaise)}</p>
                  </div>
                  {cancellable && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setCancelError(null);
                        setCancelTarget(booking);
                      }}
                      aria-label={`Cancel booking for ${booking.event.name}`}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={cancelTarget !== null} title="Cancel this booking?" onClose={() => setCancelTarget(null)}>
        {cancelTarget !== null && (
          <div className="flex flex-col gap-6">
            <p>
              You&apos;re cancelling {cancelTarget.tickets} ticket{cancelTarget.tickets === 1 ? "" : "s"} for{" "}
              <strong>{cancelTarget.event.name}</strong>. The seats will be released, and this can&apos;t be undone.
            </p>
            {cancelError !== null && <Notice tone="error">{cancelError}</Notice>}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" onClick={() => setCancelTarget(null)}>Keep booking</Button>
              <Button type="button" variant="danger" disabled={cancelling} onClick={() => void confirmCancellation()}>
                {cancelling ? "Cancelling…" : "Cancel booking"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}