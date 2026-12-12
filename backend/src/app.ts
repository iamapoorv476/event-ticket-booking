import express from "express";
import type { Express } from "express";
import { errorHandler, notFoundHandler } from "./errors/error.middleware";

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");


  app.use(express.json({ limit: "10kb" }));


  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}