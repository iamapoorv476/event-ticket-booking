import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/database/prisma.client";
import { resetDatabase } from "../support/test-database";
import { createUserWithToken } from "../support/test-users";

const app = createApp();
const DAY_IN_MS = 24 * 60 * 60 * 1000;

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * DAY_IN_MS);
}

const validEventBody = {
  code: "JAZZ-2027",
  name: "Summer Jazz Night",
  venue: "Blue Note Hall, Mumbai",
  category: "concert",
  startsAt: "2027-01-15T19:00:00+05:30",
  ticketPricePaise: 150000,
  seatsAvailable: 120,
};

let insertedEventCount = 0;

/** Inserts an event directly, bypassing the API, for test setup. */
async function insertEvent(
  overrides: { code?: string; name?: string; startsAt?: Date; seatsAvailable?: number } = {},
) {
  insertedEventCount += 1;
  return prisma.event.create({
    data: {
      code: overrides.code ?? `EVT-${insertedEventCount}`,
      name: overrides.name ?? "Existing Event",
      venue: "Town Hall",
      category: "theatre",
      startsAt: overrides.startsAt ?? daysFromNow(30),
      ticketPricePaise: 50000,
      seatsAvailable: overrides.seatsAvailable ?? 100,
    },
  });
}

let adminAuthorization: string;
let userAuthorization: string;

beforeEach(async () => {
  await resetDatabase();
  adminAuthorization = (await createUserWithToken("ADMIN")).authorization;
  userAuthorization = (await createUserWithToken("USER")).authorization;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/events", () => {
  it("creates an event with a normalised code and returns it", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", adminAuthorization)
      .send({ ...validEventBody, code: "  jazz-2027 " });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      code: "JAZZ-2027",
      name: "Summer Jazz Night",
      venue: "Blue Note Hall, Mumbai",
      category: "concert",
      startsAt: "2027-01-15T13:30:00.000Z",
      ticketPricePaise: 150000,
      seatsAvailable: 120,
    });
    expect(await prisma.event.count()).toBe(1);
  });

  it("rejects a code that another event already uses, regardless of letter case", async () => {
    await request(app)
      .post("/api/events")
      .set("Authorization", adminAuthorization)
      .send(validEventBody);

    const response = await request(app)
      .post("/api/events")
      .set("Authorization", adminAuthorization)
      .send({ ...validEventBody, code: "jazz-2027", name: "Another Event" });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        code: "EVENT_CODE_ALREADY_EXISTS",
        message: "Another event already uses this event code",
      },
    });
    expect(await prisma.event.count()).toBe(1);
  });

  it("creates exactly one event when the same code is submitted concurrently", async () => {
    const codeVariants = ["JAZZ-2027", "jazz-2027", "Jazz-2027", " JAZZ-2027 ", "jAzZ-2027"];

    const responses = await Promise.all(
      codeVariants.map((code) =>
        request(app)
          .post("/api/events")
          .set("Authorization", adminAuthorization)
          .send({ ...validEventBody, code }),
      ),
    );

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
    expect(await prisma.event.count()).toBe(1);
  });

  it("accepts an event dated in the past (only booking it is forbidden)", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", adminAuthorization)
      .send({ ...validEventBody, startsAt: "2020-03-01T18:00:00Z" });

    expect(response.status).toBe(201);
  });

  it("accepts any non-empty category, not only a fixed list", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", adminAuthorization)
      .send({ ...validEventBody, category: "  Stand-up comedy " });

    expect(response.status).toBe(201);
    expect(response.body.category).toBe("Stand-up comedy");
  });

  const { venue: _omittedVenue, ...bodyWithoutVenue } = validEventBody;

  it.each([
    ["ticketPricePaise", { ...validEventBody, ticketPricePaise: -1 }],
    ["ticketPricePaise", { ...validEventBody, ticketPricePaise: 2.5 }],
    ["ticketPricePaise", { ...validEventBody, ticketPricePaise: "150000" }],
    ["ticketPricePaise", { ...validEventBody, ticketPricePaise: 10_000_001 }],
    ["seatsAvailable", { ...validEventBody, seatsAvailable: -1 }],
    ["seatsAvailable", { ...validEventBody, seatsAvailable: 1.5 }],
    ["startsAt", { ...validEventBody, startsAt: "not-a-date" }],
    ["startsAt", { ...validEventBody, startsAt: "2027-01-15T19:00:00" }],
    ["name", { ...validEventBody, name: "" }],
    ["code", { ...validEventBody, code: "   " }],
    ["category", { ...validEventBody, category: "   " }],
    ["venue", bodyWithoutVenue],
  ])("rejects an invalid %s with 400 and creates nothing", async (field, body) => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", adminAuthorization)
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field })]),
    );
    expect(await prisma.event.count()).toBe(0);
  });
});

describe("PUT /api/events/:id", () => {
  const fullUpdate = {
    code: "jazz-2027-b",
    name: "Winter Jazz Night",
    venue: "NCPA, Mumbai",
    category: "music",
    startsAt: "2027-02-20T20:30:00+05:30",
    ticketPricePaise: 200000,
  };

  it("replaces every editable detail and leaves seats available unchanged", async () => {
    const event = await insertEvent({ seatsAvailable: 100 });

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", adminAuthorization)
      .send(fullUpdate);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: event.id,
      code: "JAZZ-2027-B",
      name: "Winter Jazz Night",
      venue: "NCPA, Mumbai",
      category: "music",
      startsAt: "2027-02-20T15:00:00.000Z",
      ticketPricePaise: 200000,
      seatsAvailable: 100,
    });
  });

  it("requires every editable field (full update, not a partial one)", async () => {
    const event = await insertEvent();
    const { venue: _omitted, ...withoutVenue } = fullUpdate;

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", adminAuthorization)
      .send(withoutVenue);

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: "venue" })]),
    );
    expect(await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).toEqual(event);
  });

  it("rejects seatsAvailable with 400, because seats change only through bookings and add-seats", async () => {
    const event = await insertEvent({ seatsAvailable: 100 });

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", adminAuthorization)
      .send({ ...fullUpdate, seatsAvailable: 5000 });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: "seatsAvailable" })]),
    );
    expect(await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).toEqual(event);
  });

  it("rejects a code used by another event with 409 and changes nothing", async () => {
    await insertEvent({ code: "TAKEN-CODE" });
    const event = await insertEvent();

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", adminAuthorization)
      .send({ ...fullUpdate, code: "taken-code" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EVENT_CODE_ALREADY_EXISTS");
    expect(await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).toEqual(event);
  });

  it("allows saving an event with its own unchanged code", async () => {
    const event = await insertEvent({ code: "KEEP-ME" });

    const response = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", adminAuthorization)
      .send({ ...fullUpdate, code: "KEEP-ME" });

    expect(response.status).toBe(200);
    expect(response.body.code).toBe("KEEP-ME");
  });

  it("returns 404 for an id that does not exist", async () => {
    const response = await request(app)
      .put("/api/events/7f1c6a52-3d1e-4c8e-9a0b-2b7d5e8f1a23")
      .set("Authorization", adminAuthorization)
      .send(fullUpdate);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("EVENT_NOT_FOUND");
  });

  it("returns 404 for an id that is not a UUID, without a server error", async () => {
    const response = await request(app)
      .put("/api/events/not-a-uuid")
      .set("Authorization", adminAuthorization)
      .send(fullUpdate);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("EVENT_NOT_FOUND");
  });
});

describe("GET /api/events", () => {
  it("lists only upcoming events, soonest first, including sold-out ones", async () => {
    await insertEvent({ code: "PAST", startsAt: daysFromNow(-1) });
    await insertEvent({ code: "FAR", startsAt: daysFromNow(60) });
    await insertEvent({ code: "SOLD-OUT", startsAt: daysFromNow(5), seatsAvailable: 0 });

    const response = await request(app)
      .get("/api/events")
      .set("Authorization", userAuthorization);

    expect(response.status).toBe(200);
    expect(response.body.map((event: { code: string }) => event.code)).toEqual([
      "SOLD-OUT",
      "FAR",
    ]);
    expect(Object.keys(response.body[0]).sort()).toEqual([
      "category",
      "code",
      "id",
      "name",
      "seatsAvailable",
      "startsAt",
      "ticketPricePaise",
      "venue",
    ]);
  });
});

describe("DELETE /api/events/:id", () => {
  it("deletes an event that has no bookings", async () => {
    const event = await insertEvent();

    const response = await request(app)
      .delete(`/api/events/${event.id}`)
      .set("Authorization", adminAuthorization);

    expect(response.status).toBe(204);
    expect(await prisma.event.count()).toBe(0);
  });

  it("returns 404 for an id that does not exist", async () => {
    const response = await request(app)
      .delete("/api/events/7f1c6a52-3d1e-4c8e-9a0b-2b7d5e8f1a23")
      .set("Authorization", adminAuthorization);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("EVENT_NOT_FOUND");
  });
});

describe("Database constraints on events", () => {
  it("refuses a negative seat count even when application code is bypassed", async () => {
    const event = await insertEvent();

    await expect(
      prisma.event.update({ where: { id: event.id }, data: { seatsAvailable: -1 } }),
    ).rejects.toThrow();
  });

  it("refuses a negative ticket price even when application code is bypassed", async () => {
    const event = await insertEvent();

    await expect(
      prisma.event.update({ where: { id: event.id }, data: { ticketPricePaise: -1 } }),
    ).rejects.toThrow();
  });
});