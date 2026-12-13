import express from "express";
import type { Express } from "express";
import { authRouter } from "./auth/auth.routes";
import { bookingRouter } from "./bookings/booking.routes";
import { errorHandler, notFoundHandler } from "./errors/error.middleware";
import { eventRouter } from "./events/event.routes";


export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");

  app.use(express.json({ limit: "10kb" }));

  app.use("/api/auth", authRouter);
  app.use("/api/events", eventRouter);
  app.use("/api/bookings", bookingRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}