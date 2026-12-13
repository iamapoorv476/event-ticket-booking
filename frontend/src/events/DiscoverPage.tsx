import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link } from "react-router";
import { api, errorMessage } from "../api/api.client";
import type { Booking, EventSearchFilters, EventSummary } from "../api/api.client";
import { Dialog } from "../components/Dialog";
import { Button, TextField } from "../components/FormControls";
import { Notice } from "../components/Notice";
import { formatPaise } from "../formatting";
import { BookingForm } from "./BookingForm";
import { EventCard } from "./EventCard";
import { buildSearchFilters, emptyFilterForm } from "./event.filters";
import type { FilterFormValues } from "./event.filters";

type LoadState = "loading" | "ready" | "error";

export function DiscoverPage() {
  const [form, setForm] = useState<FilterFormValues>(emptyFilterForm);
  const [appliedFilters, setAppliedFilters] = useState<EventSearchFilters>({});
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState("");
  const [filterError, setFilterError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [bookingEvent, setBookingEvent] = useState<EventSummary | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const latestRequest = useRef(0);

  // Only the newest request may update the list, so a slow earlier search
  // cannot overwrite a newer result.
  const loadEvents = useCallback(async (filters: EventSearchFilters) => {
    latestRequest.current += 1;
    const requestId = latestRequest.current;
    setLoadState("loading");
    try {
      const result = await api.searchEvents(filters);
      if (requestId === latestRequest.current) {
        setEvents(result);
        setLoadState("ready");
      }
    } catch (error) {
      if (requestId === latestRequest.current) {
        setLoadError(errorMessage(error));
        setLoadState("error");
      }
    }
  }, []);

  useEffect(() => {
    void loadEvents(appliedFilters);
  }, [appliedFilters, loadEvents]);

  const update = (field: keyof FilterFormValues) => (changeEvent: ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [field]: changeEvent.target.value }));

  function applyFilters(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const result = buildSearchFilters(form);
    if (!result.ok) {
      setFilterError(result.error);
      return;
    }
    setFilterError(null);
    setAppliedFilters(result.filters);
  }

  function clearFilters() {
    setForm(emptyFilterForm);
    setFilterError(null);
    setAppliedFilters({});
  }

  function handleBooked(booking: Booking) {
    setBookingEvent(null);
    setConfirmation(
      `Booked ${booking.tickets} ticket${booking.tickets === 1 ? "" : "s"} for ${booking.event.name}, ${formatPaise(booking.totalPricePaise)} in total.`,
    );
    void loadEvents(appliedFilters);
  }

  const hasFilters = Object.keys(appliedFilters).length > 0;

  return (
    <div className="flex flex-col gap-10">
      <section className="grid gap-6 border-b border-ink/15 pb-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-vermilion-deep">Discover · Upcoming events</p>
          <h1 className="mt-3 font-display text-6xl font-black leading-[0.95] tracking-tight sm:text-8xl">
            What&apos;s on<span className="text-vermilion">.</span>
          </h1>
        </div>
        <p className="max-w-md text-lg text-ink-soft lg:justify-self-end">
          Every upcoming event in one place. Filter by name, venue, category, dates or price, then book in a couple of taps.
        </p>
      </section>

      {confirmation !== null && (
        <Notice tone="success">
          {confirmation}{" "}
          <Link to="/bookings" className="font-semibold underline underline-offset-4">View my bookings</Link>
        </Notice>
      )}

      <section aria-labelledby="filters-heading" className="rounded-3xl bg-paper-deep p-5 sm:p-7">
        <div className="flex items-center justify-between gap-4">
          <h2 id="filters-heading" className="font-display text-2xl font-bold">Find an event</h2>
          <Button
            type="button"
            variant="secondary"
            className="md:hidden"
            aria-expanded={filtersOpen}
            aria-controls="event-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            {filtersOpen ? "Hide filters" : "Show filters"}
          </Button>
        </div>
        <form
          id="event-filters"
          noValidate
          onSubmit={applyFilters}
          className={`${filtersOpen ? "grid" : "hidden"} mt-5 gap-4 sm:grid-cols-2 md:grid lg:grid-cols-4`}
        >
          <TextField label="Name" value={form.name} onChange={update("name")} placeholder="e.g. jazz" />
          <TextField label="Venue" value={form.venue} onChange={update("venue")} placeholder="e.g. Mumbai" />
          <TextField label="Category" value={form.category} onChange={update("category")} placeholder="e.g. concert" />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Min ₹" inputMode="decimal" value={form.minPrice} onChange={update("minPrice")} />
            <TextField label="Max ₹" inputMode="decimal" value={form.maxPrice} onChange={update("maxPrice")} />
          </div>
          <TextField label="From date" type="date" value={form.fromDate} onChange={update("fromDate")} />
          <TextField label="To date" type="date" value={form.toDate} onChange={update("toDate")} />
          <div className="flex items-end gap-3 sm:col-span-2">
            <Button type="submit">Apply filters</Button>
            <Button type="button" variant="secondary" onClick={clearFilters}>Clear</Button>
          </div>
          {filterError !== null && (
            <p role="alert" className="text-sm font-medium text-vermilion-deep sm:col-span-2 lg:col-span-4">
              {filterError}
            </p>
          )}
        </form>
      </section>

      <section aria-labelledby="results-heading" aria-busy={loadState === "loading"}>
        <h2 id="results-heading" className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-ink-soft">
          {loadState === "ready" && (hasFilters ? `${events.length} matching events` : `${events.length} upcoming events`)}
          {loadState === "loading" && "Loading events…"}
          {loadState === "error" && "Events"}
        </h2>

        {loadState === "loading" && (
          <div className="grid gap-6 md:grid-cols-2">
            {[0, 1, 2].map((placeholder) => (
              <div
                key={placeholder}
                className={`h-72 rounded-3xl bg-ink/10 motion-safe:animate-pulse ${placeholder === 0 ? "md:col-span-2" : ""}`}
              />
            ))}
          </div>
        )}

        {loadState === "error" && (
          <div className="flex flex-col items-start gap-4">
            <Notice tone="error">{loadError}</Notice>
            <Button type="button" variant="secondary" onClick={() => void loadEvents(appliedFilters)}>Try again</Button>
          </div>
        )}

        {loadState === "ready" && events.length === 0 && (
          <div className="rounded-3xl border border-dashed border-ink/30 p-10 text-center">
            <p className="font-display text-2xl font-bold">
              {hasFilters ? "No events match these filters." : "No upcoming events yet."}
            </p>
            <p className="mt-2 text-ink-soft">
              {hasFilters ? "Try widening the dates or price range." : "Check back soon."}
            </p>
            {hasFilters && (
              <Button type="button" variant="secondary" className="mt-5" onClick={clearFilters}>Clear filters</Button>
            )}
          </div>
        )}

        {loadState === "ready" && events.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2">
            {events.map((event, index) => (
              <EventCard key={event.id} event={event} featured={index === 0} onBook={setBookingEvent} />
            ))}
          </div>
        )}
      </section>

      <Dialog open={bookingEvent !== null} title="Book tickets" onClose={() => setBookingEvent(null)}>
        {bookingEvent !== null && (
          <BookingForm
            event={bookingEvent}
            onCancel={() => setBookingEvent(null)}
            onBooked={handleBooked}
            onAvailabilityChanged={() => void loadEvents(appliedFilters)}
          />
        )}
      </Dialog>
    </div>
  );
}