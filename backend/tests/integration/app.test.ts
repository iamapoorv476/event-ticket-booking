import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app";

describe("HTTP application foundation", () => {
  const app = createApp();

  it("returns a JSON 404 error for an unknown route", async () => {
    const response = await request(app).get("/api/route-that-does-not-exist");

    expect(response.status).toBe(404);
    expect(response.headers["content-type"]).toMatch(/application\/json/);
    expect(response.body).toEqual({
      error: {
        code: "ROUTE_NOT_FOUND",
        message: "Route GET /api/route-that-does-not-exist was not found",
      },
    });
  });

  it("rejects a malformed JSON body with 400 instead of crashing", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Content-Type", "application/json")
      .send('{"name": "Unclosed');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: "INVALID_JSON",
        message: "Request body must be valid JSON",
      },
    });
  });

  it("rejects a JSON body larger than the 10 KB limit with 413", async () => {
    const oversizedBody = JSON.stringify({ text: "x".repeat(20 * 1024) });

    const response = await request(app)
      .post("/api/events")
      .set("Content-Type", "application/json")
      .send(oversizedBody);

    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "Request body is too large",
      },
    });
  });

  it("does not reveal the server framework in response headers", async () => {
    const response = await request(app).get("/api/route-that-does-not-exist");

    expect(response.headers["x-powered-by"]).toBeUndefined();
  });
});