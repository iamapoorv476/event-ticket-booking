import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/database/prisma.client";
import { resetDatabase } from "../support/test-database";
import { daysFromNow, insertEvent } from "../support/test-events";
import { createUserWithToken } from "../support/test-users";

const app = createApp();
const UNKNOWN_ID = "7f1c6a52-3d1e-4c8e-9a0b-2b7d5e8f1a23";

let user: Awaited<ReturnType<typeof createUserWithToken>>;
let otherUser: Awaited<ReturnType<typeof createUserWithToken>>;
let admin: Awaited<ReturnType<typeof createUserWithToken>>;

beforeEach(async () => {
  await resetDatabase();
  user = await createUserWithToken("USER");
  otherUser = await createUserWithToken("USER");
  admin = await createUserWithToken("ADMIN");
});

afterAll(async () => {
  await prisma.$disconnect();
});

function book(authorization: string, eventId: string, body: unknown) {
  return request(app)
    .post(`/api/events/${eventId}/book`)
    .set("Authorization", authorization)
    .send(body as object);
}

function cancel(authorization: string, bookingId: string) {
  return request(app)
    .post(`/api/bookings/${bookingId}/cancel`)
    .set("Authorization", authorization);
}

async function seatsOf(eventId: string): Promise<number> {
  return (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;
}

describe("POST /api/events/:id/book", () => {
  it("books tickets, reduces seats and stores the total at the current price", async () => {
    const event = await insertEvent({ seatsAvailable: 10, ticketPricePaise: 150000 });

    const response = await book(user.authorization, event.id, { tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      tickets: 2,
      totalPricePaise: 300000,
      status: "CONFIRMED",
      bookedAt: expect.any(String),
      cancelledAt: null,
      event: expect.objectContaining({ id: event.id, name: event.name }),
    });
    expect(await seatsOf(event.id)).toBe(8);
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: response.body.id } });
    expect(stored.userId).toBe(user.user.id);
  });

  it("allows booking exactly the remaining seats", async () => {
    const event = await insertEvent({ seatsAvailable: 3 });

    const response = await book(user.authorization, event.id, { tickets: 3 });

    expect(response.status).toBe(201);
    expect(await seatsOf(event.id)).toBe(0);
  });

  it("rejects more tickets than remain, leaving seats and bookings unchanged", async () => {
    const event = await insertEvent({ seatsAvailable: 3 });

    const response = await book(user.authorization, event.id, { tickets: 4 });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INSUFFICIENT_SEATS");
    expect(await seatsOf(event.id)).toBe(3);
    expect(await prisma.booking.count()).toBe(0);
  });

  it.each([
    ["zero", { tickets: 0 }],
    ["negative", { tickets: -1 }],
    ["fractional", { tickets: 2.5 }],
    ["a string", { tickets: "2" }],
    ["null", { tickets: null }],
    ["missing", {}],
  ])("rejects a %s ticket count with 400, leaving seats unchanged", async (_label, body) => {
    const event = await insertEvent({ seatsAvailable: 10 });

    const response = await book(user.authorization, event.id, body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(await seatsOf(event.id)).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });

  it("rejects an event that has already started", async () => {
    const event = await insertEvent({ startsAt: daysFromNow(-1), seatsAvailable: 10 });

    const response = await book(user.authorization, event.id, { tickets: 1 });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EVENT_ALREADY_STARTED");
    expect(await seatsOf(event.id)).toBe(10);
  });

  it.each([UNKNOWN_ID, "not-a-uuid"])("returns 404 for event id %s", async (eventId) => {
    const response = await book(user.authorization, eventId, { tickets: 1 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("EVENT_NOT_FOUND");
  });

  it("keeps the booked total when the ticket price changes later", async () => {
    const event = await insertEvent({ seatsAvailable: 10, ticketPricePaise: 150000 });
    await book(user.authorization, event.id, { tickets: 2 });

    const priceChange = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", admin.authorization)
      .send({
        code: event.code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        startsAt: event.startsAt.toISOString(),
        ticketPricePaise: 999900,
      });
    expect(priceChange.status).toBe(200);

    const myBookings = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", user.authorization);
    expect(myBookings.body[0].totalPricePaise).toBe(300000);
  });
});

describe("POST /api/events/:id/add-seats", () => {
  it("adds seats to a sold-out event, which then becomes bookable", async () => {
    const event = await insertEvent({ seatsAvailable: 0 });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", admin.authorization)
      .send({ seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.seatsAvailable).toBe(50);
    expect((await book(user.authorization, event.id, { tickets: 1 })).status).toBe(201);
  });

  it("is admin-only", async () => {
    const event = await insertEvent({ seatsAvailable: 5 });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", user.authorization)
      .send({ seats: 50 });

    expect(response.status).toBe(403);
    expect(await seatsOf(event.id)).toBe(5);
  });

  it.each([0, -5, 1.5, "10", 100001])("rejects seats = %s with 400", async (seats) => {
    const event = await insertEvent({ seatsAvailable: 5 });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", admin.authorization)
      .send({ seats });

    expect(response.status).toBe(400);
    expect(await seatsOf(event.id)).toBe(5);
  });

  it("returns 404 for an unknown event", async () => {
    const response = await request(app)
      .post(`/api/events/${UNKNOWN_ID}/add-seats`)
      .set("Authorization", admin.authorization)
      .send({ seats: 5 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("EVENT_NOT_FOUND");
  });
});

describe("GET /api/bookings/me", () => {
  it("lists only the caller's bookings, newest first, including cancelled ones", async () => {
    const event = await insertEvent();
    const older = await prisma.booking.create({
      data: {
        userId: user.user.id,
        eventId: event.id,
        tickets: 1,
        totalPricePaise: 150000n,
        status: "CANCELLED",
        bookedAt: daysFromNow(-2),
        cancelledAt: daysFromNow(-1),
      },
    });
    const newer = await prisma.booking.create({
      data: {
        userId: user.user.id,
        eventId: event.id,
        tickets: 2,
        totalPricePaise: 300000n,
        bookedAt: daysFromNow(-1),
      },
    });
    await prisma.booking.create({
      data: {
        userId: otherUser.user.id,
        eventId: event.id,
        tickets: 1,
        totalPricePaise: 150000n,
      },
    });

    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", user.authorization);

    expect(response.status).toBe(200);
    expect(response.body.map((booking: { id: string }) => booking.id)).toEqual([
      newer.id,
      older.id,
    ]);
    expect(response.body.map((booking: { status: string }) => booking.status)).toEqual([
      "CONFIRMED",
      "CANCELLED",
    ]);
    expect(response.body[0].event).toEqual(
      expect.objectContaining({ id: event.id, name: event.name, startsAt: expect.any(String) }),
    );
  });
});

describe("POST /api/bookings/:id/cancel", () => {
  it("lets the owner cancel and returns the tickets to the event", async () => {
    const event = await insertEvent({ seatsAvailable: 10 });
    const booked = await book(user.authorization, event.id, { tickets: 3 });
    expect(await seatsOf(event.id)).toBe(7);

    const response = await cancel(user.authorization, booked.body.id);

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("CANCELLED");
    expect(response.body.cancelledAt).toEqual(expect.any(String));
    expect(await seatsOf(event.id)).toBe(10);
  });

  it.each([
    ["another user", () => otherUser.authorization],
    ["an admin", () => admin.authorization],
  ])("refuses cancellation by %s and changes nothing", async (_label, authorizationOf) => {
    const event = await insertEvent({ seatsAvailable: 10 });
    const booked = await book(user.authorization, event.id, { tickets: 3 });

    const response = await cancel(authorizationOf(), booked.body.id);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("NOT_BOOKING_OWNER");
    expect(await seatsOf(event.id)).toBe(7);
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booked.body.id } });
    expect(stored.status).toBe("CONFIRMED");
  });

  it("refuses a second cancellation and returns the tickets only once", async () => {
    const event = await insertEvent({ seatsAvailable: 10 });
    const booked = await book(user.authorization, event.id, { tickets: 3 });
    await cancel(user.authorization, booked.body.id);

    const response = await cancel(user.authorization, booked.body.id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("BOOKING_ALREADY_CANCELLED");
    expect(await seatsOf(event.id)).toBe(10);
  });

  it("refuses cancellation once the event has started", async () => {
    const event = await insertEvent({ startsAt: daysFromNow(-1), seatsAvailable: 5 });
    const booking = await prisma.booking.create({
      data: { userId: user.user.id, eventId: event.id, tickets: 2, totalPricePaise: 300000n },
    });

    const response = await cancel(user.authorization, booking.id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EVENT_ALREADY_STARTED");
    expect(await seatsOf(event.id)).toBe(5);
  });

  it.each([UNKNOWN_ID, "not-a-uuid"])("returns 404 for booking id %s", async (bookingId) => {
    const response = await cancel(user.authorization, bookingId);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("BOOKING_NOT_FOUND");
  });
});

describe("DELETE /api/events/:id when bookings exist", () => {
  it.each(["CONFIRMED", "CANCELLED"] as const)(
    "refuses to delete an event with a %s booking",
    async (status) => {
      const event = await insertEvent();
      await prisma.booking.create({
        data: {
          userId: user.user.id,
          eventId: event.id,
          tickets: 1,
          totalPricePaise: 150000n,
          status,
        },
      });

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", admin.authorization);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("EVENT_HAS_BOOKINGS");
      expect(await prisma.event.count()).toBe(1);
    },
  );
});