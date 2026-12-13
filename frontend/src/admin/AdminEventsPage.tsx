import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, errorMessage } from "../api/api.client";
import type { EventSummary } from "../api/api.client";
import { Dialog } from "../components/Dialog";
import { Button, TextField } from "../components/FormControls";
import { Notice } from "../components/Notice";
import { formatEventDateTime, formatPaise } from "../formatting";
import { EventEditor } from "./EventEditor";

type EditorState = { mode: "create" } | { mode: "edit"; event: EventSummary } | null;

function AddSeatsForm({
  event,
  onCancel,
  onSaved,
}: {
  event: EventSummary;
  onCancel: () => void;
  onSaved: (updated: EventSummary) => void;
}) {
  const [seatsText, setSeatsText] = useState("50");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (!/^\d+$/.test(seatsText.trim()) || Number(seatsText.trim()) < 1) {
      setError("Enter a whole number of at least 1.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      onSaved(await api.addSeats(event.id, Number(seatsText.trim())));
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <p className="text-ink-soft">
        <strong className="text-ink">{event.name}</strong> currently has {event.seatsAvailable} seats available.
      </p>
      <TextField label="Seats to add" inputMode="numeric" value={seatsText} onChange={(changeEvent) => setSeatsText(changeEvent.target.value)} />
      {error !== null && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? "Adding…" : "Add seats"}</Button>
      </div>
    </form>
  );
}

export function AdminEventsPage() {
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [editor, setEditor] = useState<EditorState>(null);
  const [seatsTarget, setSeatsTarget] = useState<EventSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventSummary | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    setLoadState("loading");
    try {
      setEvents(await api.listEvents());
      setLoadState("ready");
    } catch (error) {
      setLoadError(errorMessage(error));
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function finish(message: string) {
    setEditor(null);
    setSeatsTarget(null);
    setDeleteTarget(null);
    setConfirmation(message);
    void loadEvents();
  }

  async function confirmDelete() {
    if (deleteTarget === null) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteEvent(deleteTarget.id);
      finish(`Deleted ${deleteTarget.name}.`);
    } catch (error) {
      setDeleteError(errorMessage(error));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-6 border-b border-ink/15 pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-vermilion-deep">Admin</p>
          <h1 className="mt-3 font-display text-5xl font-black tracking-tight sm:text-7xl">Manage events</h1>
          <p className="mt-3 max-w-xl text-sm text-ink-soft">
            Shows upcoming events. Past events are not returned by the API, so they cannot be managed here.
          </p>
        </div>
        <Button type="button" onClick={() => setEditor({ mode: "create" })}>New event</Button>
      </header>

      {confirmation !== null && <Notice tone="success">{confirmation}</Notice>}
      {loadState === "loading" && <p className="text-ink-soft">Loading events…</p>}
      {loadState === "error" && <Notice tone="error">{loadError}</Notice>}
      {loadState === "ready" && events.length === 0 && (
        <p className="rounded-3xl border border-dashed border-ink/30 p-10 text-center font-display text-2xl font-bold">
          No upcoming events. Create the first one.
        </p>
      )}

      {loadState === "ready" && events.length > 0 && (
        <ul className="divide-y divide-ink/10 overflow-hidden rounded-3xl border border-ink/15 bg-white/60">
          {events.map((event) => (
            <li key={event.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-ink px-3 py-1 text-paper">{event.code}</span>
                  <span className="uppercase tracking-[0.14em] text-ink-soft">{event.category}</span>
                </div>
                <p className="mt-2 font-display text-xl font-bold">{event.name}</p>
                <p className="text-sm text-ink-soft">
                  {formatEventDateTime(event.startsAt)} · {event.venue} · {formatPaise(event.ticketPricePaise)} ·{" "}
                  <span className={event.seatsAvailable === 0 ? "font-semibold text-vermilion-deep" : ""}>
                    {event.seatsAvailable} seats
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={() => setEditor({ mode: "edit", event })}>Edit</Button>
                <Button type="button" variant="secondary" onClick={() => setSeatsTarget(event)}>Add seats</Button>
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteTarget(event);
                  }}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editor !== null} title={editor?.mode === "edit" ? "Edit event" : "New event"} onClose={() => setEditor(null)}>
        {editor !== null && (
          <EventEditor
            event={editor.mode === "edit" ? editor.event : null}
            onCancel={() => setEditor(null)}
            onSaved={(saved) => finish(editor.mode === "edit" ? `Saved changes to ${saved.name}.` : `Created ${saved.name}.`)}
          />
        )}
      </Dialog>

      <Dialog open={seatsTarget !== null} title="Add seats" onClose={() => setSeatsTarget(null)}>
        {seatsTarget !== null && (
          <AddSeatsForm
            event={seatsTarget}
            onCancel={() => setSeatsTarget(null)}
            onSaved={(updated) => finish(`${updated.name} now has ${updated.seatsAvailable} seats available.`)}
          />
        )}
      </Dialog>

      <Dialog open={deleteTarget !== null} title="Delete this event?" onClose={() => setDeleteTarget(null)}>
        {deleteTarget !== null && (
          <div className="flex flex-col gap-6">
            <p>
              <strong>{deleteTarget.name}</strong> will be removed permanently. Events with bookings cannot be deleted.
            </p>
            {deleteError !== null && <Notice tone="error">{deleteError}</Notice>}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)}>Keep event</Button>
              <Button type="button" variant="danger" disabled={deleting} onClick={() => void confirmDelete()}>
                {deleting ? "Deleting…" : "Delete event"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}