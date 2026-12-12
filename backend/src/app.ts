import express from "express";
import type { Express } from "express";
import { authRouter } from "./auth/auth.routes";
import { errorHandler, notFoundHandler } from "./errors/error.middleware";

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");

  app.use(express.json({ limit: "10kb" }));

  app.use("/api/auth", authRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}