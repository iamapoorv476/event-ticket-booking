import type { Request, Response } from "express";
import { getAuthenticatedUser } from "../auth/auth.middleware";
import { validateRequestBody } from "../request.validation";
import * as bookingService from "./booking.service";
import { bookTicketsSchema } from "./booking.validation";

export async function bookTickets(req: Request, res: Response): Promise<void> {
  const { tickets } = validateRequestBody(bookTicketsSchema, req.body);
  const { userId } = getAuthenticatedUser(req);
  res
    .status(201)
    .json(await bookingService.bookTickets(userId, String(req.params.id), tickets, new Date()));
}

export async function listMyBookings(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthenticatedUser(req);
  res.status(200).json(await bookingService.listBookingsForUser(userId));
}

export async function cancelBooking(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthenticatedUser(req);
  res
    .status(200)
    .json(await bookingService.cancelBooking(userId, String(req.params.id), new Date()));
}