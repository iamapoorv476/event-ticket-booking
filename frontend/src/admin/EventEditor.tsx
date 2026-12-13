import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { ApiError, api, apiFieldErrors, errorMessage } from "../api/api.client";
import type { EventDetailsInput, EventSummary } from "../api/api.client";
import { Button, TextField } from "../components/FormControls";
import { Notice } from "../components/Notice";
import { paiseToRupeesInput, rupeesToPaise, toDateTimeLocalValue } from "../formatting";

type EditorValues = {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAtLocal: string;
  priceRupees: string;
  seats: string;
};
type EditorErrors = Partial<Record<keyof EditorValues, string>>;

/** API field name → form field, so server validation errors land on the right input. */
const formFieldForApiField: Record<string, keyof EditorValues> = {
  code: "code",
  name: "name",
  venue: "venue",
  category: "category",
  startsAt: "startsAtLocal",
  ticketPricePaise: "priceRupees",
  seatsAvailable: "seats",
};

function initialValues(event: EventSummary | null): EditorValues {
  if (event === null) {
    return { code: "", name: "", venue: "", category: "", startsAtLocal: "", priceRupees: "", seats: "100" };
  }
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAtLocal: toDateTimeLocalValue(event.startsAt),
    priceRupees: paiseToRupeesInput(event.ticketPricePaise),
    seats: String(event.seatsAvailable),
  };
}

/**
 * Create (event = null) or full update (PUT). The update never sends
 * seatsAvailable: seats change only through Add seats.
 */
export function EventEditor({
  event,
  onCancel,
  onSaved,
}: {
  event: EventSummary | null;
  onCancel: () => void;
  onSaved: (saved: EventSummary) => void;
}) {
  const [values, setValues] = useState<EditorValues>(() => initialValues(event));
  const [errors, setErrors] = useState<EditorErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const update = (field: keyof EditorValues) => (changeEvent: ChangeEvent<HTMLInputElement>) =>
    setValues((current) => ({ ...current, [field]: changeEvent.target.value }));

  function validate(): EditorErrors {
    const found: EditorErrors = {};
    for (const field of ["code", "name", "venue", "category"] as const) {
      if (values[field].trim() === "") {
        found[field] = "Required.";
      }
    }
    if (values.startsAtLocal === "" || Number.isNaN(new Date(values.startsAtLocal).getTime())) {
      found.startsAtLocal = "Choose a date and time.";
    }
    if (rupeesToPaise(values.priceRupees) === null) {
      found.priceRupees = "Enter a rupee amount, such as 499 or 499.50.";
    }
    if (event === null && !/^\d+$/.test(values.seats.trim())) {
      found.seats = "Enter a whole number of seats.";
    }
    return found;
  }

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const found = validate();
    setErrors(found);
    setFormError(null);
    const ticketPricePaise = rupeesToPaise(values.priceRupees);
    if (Object.keys(found).length > 0 || ticketPricePaise === null) {
      return;
    }

    const details: EventDetailsInput = {
      code: values.code.trim(),
      name: values.name.trim(),
      venue: values.venue.trim(),
      category: values.category.trim(),
      startsAt: new Date(values.startsAtLocal).toISOString(),
      ticketPricePaise,
    };

    setSaving(true);
    try {
      const saved =
        event !== null
          ? await api.updateEvent(event.id, details)
          : await api.createEvent({ ...details, seatsAvailable: Number(values.seats.trim()) });
      onSaved(saved);
    } catch (error) {
      const mapped: EditorErrors = {};
      for (const [apiField, message] of Object.entries(apiFieldErrors(error))) {
        const formField = formFieldForApiField[apiField];
        if (formField !== undefined) {
          mapped[formField] = message;
        }
      }
      if (error instanceof ApiError && error.code === "EVENT_CODE_ALREADY_EXISTS") {
        mapped.code = error.message;
      }
      setErrors(mapped);
      setFormError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
      <TextField label="Event code" value={values.code} onChange={update("code")} error={errors.code} hint="Must be unique" />
      <TextField label="Category" value={values.category} onChange={update("category")} error={errors.category} placeholder="e.g. concert" />
      <TextField label="Name" value={values.name} onChange={update("name")} error={errors.name} className="sm:col-span-2" />
      <TextField label="Venue" value={values.venue} onChange={update("venue")} error={errors.venue} className="sm:col-span-2" />
      <TextField
        label="Date and time"
        type="datetime-local"
        value={values.startsAtLocal}
        onChange={update("startsAtLocal")}
        error={errors.startsAtLocal}
        hint="Your local time"
      />
      <TextField
        label="Ticket price (₹)"
        inputMode="decimal"
        value={values.priceRupees}
        onChange={update("priceRupees")}
        error={errors.priceRupees}
      />
      {event === null ? (
        <TextField label="Seats available" inputMode="numeric" value={values.seats} onChange={update("seats")} error={errors.seats} />
      ) : (
        <p className="self-end text-sm text-ink-soft sm:col-span-2">
          Seats ({event.seatsAvailable} available) are changed with <strong>Add seats</strong>, not here.
        </p>
      )}
      {formError !== null && (
        <div className="sm:col-span-2">
          <Notice tone="error">{formError}</Notice>
        </div>
      )}
      <div className="flex flex-col-reverse gap-3 sm:col-span-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : event === null ? "Create event" : "Save changes"}</Button>
      </div>
    </form>
  );
}