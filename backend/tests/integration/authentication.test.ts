import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/database/prisma.client";
import { resetDatabase } from "../support/test-database";
import { createUserWithToken } from "../support/test-users";

const app = createApp();
const jwtSecret = String(process.env.JWT_SECRET);

function base64UrlJson(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Token authentication on protected routes", () => {
  it("rejects a request without an Authorization header", async () => {
    const response = await request(app).get("/api/events");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("AUTHENTICATION_REQUIRED");
  });

  it("rejects an Authorization header that is not a Bearer token", async () => {
    const response = await request(app)
      .get("/api/events")
      .set("Authorization", "Basic dXNlcjpwYXNz");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("AUTHENTICATION_REQUIRED");
  });

  it("rejects a malformed token", async () => {
    const response = await request(app)
      .get("/api/events")
      .set("Authorization", "Bearer not-a-real-token");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_TOKEN");
  });

  it("rejects a token signed with a different secret", async () => {
    const { user } = await createUserWithToken("USER");
    const forgedToken = jwt.sign(
      { role: "USER" },
      "a-completely-different-secret-of-enough-length",
      { algorithm: "HS256", subject: user.id, expiresIn: 3600 },
    );

    const response = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${forgedToken}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_TOKEN");
  });

  it("rejects an expired token", async () => {
    const { user } = await createUserWithToken("USER");
    const expiredToken = jwt.sign({ role: "USER" }, jwtSecret, {
      algorithm: "HS256",
      subject: user.id,
      expiresIn: -60,
    });

    const response = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${expiredToken}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_TOKEN");
  });

  it('rejects an unsigned token that claims "alg": "none"', async () => {
    const { user } = await createUserWithToken("USER");
    const unsignedToken = `${base64UrlJson({ alg: "none", typ: "JWT" })}.${base64UrlJson({
      sub: user.id,
      role: "ADMIN",
      exp: Math.floor(Date.now() / 1000) + 3600,
    })}.`;

    const response = await request(app)
      .get("/api/events")
      .set("Authorization", `Bearer ${unsignedToken}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_TOKEN");
  });

  it("rejects a token whose role claim was edited after signing", async () => {
    const { user, token } = await createUserWithToken("USER");
    const [header, , signature] = token.split(".");
    const editedPayload = base64UrlJson({
      sub: user.id,
      role: "ADMIN",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${header}.${editedPayload}.${signature}`)
      .send({});

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_TOKEN");
    expect(await prisma.event.count()).toBe(0);
  });

  it("lets an authenticated USER list events", async () => {
    const { authorization } = await createUserWithToken("USER");

    const response = await request(app)
      .get("/api/events")
      .set("Authorization", authorization);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});

describe("Admin-only event routes", () => {
  it.each([
    ["POST", "create"],
    ["PUT", "update"],
    ["DELETE", "delete"],
  ])("returns 403 when a USER tries to %s (%s) an event, and changes nothing", async (method) => {
    const { authorization } = await createUserWithToken("USER");
    const existingEvent = await prisma.event.create({
      data: {
        code: "EXISTING",
        name: "Existing Event",
        venue: "Town Hall",
        category: "theatre",
        startsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        ticketPricePaise: 50000,
        seatsAvailable: 100,
      },
    });

    const path = method === "POST" ? "/api/events" : `/api/events/${existingEvent.id}`;
    const response = await request(app)
      [method.toLowerCase() as "post" | "put" | "delete"](path)
      .set("Authorization", authorization)
      .send({});

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("ADMIN_ACCESS_REQUIRED");
    expect(await prisma.event.findUniqueOrThrow({ where: { id: existingEvent.id } })).toEqual(
      existingEvent,
    );
    expect(await prisma.event.count()).toBe(1);
  });
});