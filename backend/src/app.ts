import express from "express";
import type { Express } from "express";

/**
 * Builds the Express application without starting a server,
 * so tests can exercise it in-process through Supertest.
 *
 * RED-stage scaffold: deliberately has no JSON body parsing,
 * no 404 handler, no error handler and keeps Express defaults.
 * The error-handling behaviour is added in the GREEN stage.
 */
export function createApp(): Express {
  const app = express();
  return app;
}