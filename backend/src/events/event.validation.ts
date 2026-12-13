import { z } from "zod";

/** Safe upper bounds: keep values far from integer overflow. */
export const MAX_TICKET_PRICE_PAISE = 10_000_000; // ₹1,00,000
export const MAX_SEATS = 100_000;

function requiredText(label: string, maxLength: number) {
  return z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(maxLength, `${label} must be at most ${maxLength} characters`);
}

const isoDateTimeWithTimezone = z.iso
  .datetime({
    offset: true,
    error: "Must be an ISO 8601 date-time with a timezone, e.g. 2027-01-15T19:00:00+05:30",
  })
  .transform((value) => new Date(value));

/** The editable details: required on create and on every PUT. */
const eventDetailsShape = {
  code: requiredText("Event code", 50).toUpperCase(),
  name: requiredText("Name", 200),
  venue: requiredText("Venue", 200),
  category: requiredText("Category", 100),
  startsAt: isoDateTimeWithTimezone,
  ticketPricePaise: z
    .number()
    .int("Ticket price must be a whole number of paise")
    .min(0, "Ticket price cannot be negative")
    .max(MAX_TICKET_PRICE_PAISE, `Ticket price must be at most ${MAX_TICKET_PRICE_PAISE} paise`),
};

const seatCount = z
  .number()
  .int("Seats must be a whole number")
  .max(MAX_SEATS, `Seats must be at most ${MAX_SEATS}`);

export const createEventSchema = z.strictObject({
  ...eventDetailsShape,
  seatsAvailable: seatCount.min(0, "Seats available cannot be negative"),
});

/**
 * Full update: every editable detail is required. seatsAvailable is not
 * part of this schema, so strict mode rejects it with a 400.
 */
export const updateEventSchema = z.strictObject(eventDetailsShape);

export const addSeatsSchema = z.strictObject({
  seats: seatCount.min(1, "Seats to add must be at least 1"),
});

/** Treats an empty or blank query value as "filter not supplied". */
function emptyAsMissing<Schema extends z.ZodType>(schema: Schema) {
  return z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    schema.optional(),
  );
}

const paiseQueryValue = z
  .string()
  .regex(/^\d+$/, "Must be a whole number of paise, zero or more")
  .transform(Number);

export const searchEventsSchema = z
  .strictObject({
    name: emptyAsMissing(z.string().trim().max(200)),
    venue: emptyAsMissing(z.string().trim().max(200)),
    category: emptyAsMissing(z.string().trim().max(100)),
    from: emptyAsMissing(isoDateTimeWithTimezone),
    to: emptyAsMissing(isoDateTimeWithTimezone),
    minPrice: emptyAsMissing(paiseQueryValue),
    maxPrice: emptyAsMissing(paiseQueryValue),
  })
  .refine(
    (filters) =>
      filters.from === undefined ||
      filters.to === undefined ||
      filters.from.getTime() <= filters.to.getTime(),
    { message: "from must not be after to", path: ["to"] },
  )
  .refine(
    (filters) =>
      filters.minPrice === undefined ||
      filters.maxPrice === undefined ||
      filters.minPrice <= filters.maxPrice,
    { message: "minPrice must not be above maxPrice", path: ["maxPrice"] },
  );

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsInput = z.infer<typeof searchEventsSchema>;