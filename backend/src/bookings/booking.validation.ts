import { z } from "zod";

/**
 * Whole number, at least 1. "Not more than seats available" depends on
 * the locked event state, so the booking rules check it inside the transaction.
 */
export const bookTicketsSchema = z.strictObject({
  tickets: z
    .number()
    .int("Number of tickets must be a whole number")
    .min(1, "Number of tickets must be at least 1"),
});