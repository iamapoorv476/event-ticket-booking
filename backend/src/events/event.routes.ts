import { Router } from "express";
import { requireAdmin, requireAuthentication } from "../auth/auth.middleware";
import { bookTickets } from "../bookings/booking.controller";
import {
  addSeats,
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} from "./event.controller";

export const eventRouter = Router();

eventRouter.use(requireAuthentication);

eventRouter.get("/", listUpcomingEvents);
eventRouter.get("/search", searchEvents);
eventRouter.post("/", requireAdmin, createEvent);
eventRouter.put("/:id", requireAdmin, updateEvent);
eventRouter.delete("/:id", requireAdmin, deleteEvent);
eventRouter.post("/:id/book", bookTickets);
eventRouter.post("/:id/add-seats", requireAdmin, addSeats);