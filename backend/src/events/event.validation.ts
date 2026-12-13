import { z } from "zod";

export const MAX_TICKET_PRICE_PAISE = 10_000_000; 
export const MAX_SEATS = 100_000;

function requiredText(label: string, maxLength: number) {
  return z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(maxLength, `${label} must be at most ${maxLength} characters`);
}

const eventDetailsShape = {
  code: requiredText("Event code", 50).toUpperCase(),
  name: requiredText("Name", 200),
  venue: requiredText("Venue", 200),
  category: requiredText("Category", 100),
  startsAt: z.iso
    .datetime({
      offset: true,
      error: "startsAt must be an ISO 8601 date-time with a timezone, e.g. 2027-01-15T19:00:00+05:30",
    })
    .transform((value) => new Date(value)),
  ticketPricePaise: z
    .number()
    .int("Ticket price must be a whole number of paise")
    .min(0, "Ticket price cannot be negative")
    .max(MAX_TICKET_PRICE_PAISE, `Ticket price must be at most ${MAX_TICKET_PRICE_PAISE} paise`),
};

export const createEventSchema = z.strictObject({
  ...eventDetailsShape,
  seatsAvailable: z
    .number()
    .int("Seats available must be a whole number")
    .min(0, "Seats available cannot be negative")
    .max(MAX_SEATS, `Seats available must be at most ${MAX_SEATS}`),
});

export const updateEventSchema = z.strictObject(eventDetailsShape);

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;