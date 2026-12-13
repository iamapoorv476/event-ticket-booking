import { Router } from "express";
import { requireAuthentication } from "../auth/auth.middleware";
import { cancelBooking, listMyBookings } from "./booking.controller";

export const bookingRouter = Router();

bookingRouter.use(requireAuthentication);

bookingRouter.get("/me", listMyBookings);
bookingRouter.post("/:id/cancel", cancelBooking);