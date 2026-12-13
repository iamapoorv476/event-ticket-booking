import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/database/prisma.client";
import { resetDatabase } from "../support/test-database";
import { insertEvent } from "../support/test-events";
import { createUserWithToken } from "../support/test-users";

/**
 * These tests fire requests in parallel against real PostgreSQL. With a
 * pool of 10 connections, up to 10 transactions run at once and the rest
 * queue for a connection; row locks are what keep the results correct.
 *
 * The 30-second limit replaces Vitest's 5-second default, so a slow Docker
 * host cannot fail a test for reasons unrelated to the application.
 */
const app = createApp();

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function confirmedTicketTotal(eventId: string): Promise<number> {
  const result = await prisma.booking.aggregate({
    where: { eventId, status: "CONFIRMED" },
    _sum: { tickets: true },
  });
  return result._sum.tickets ?? 0;
}

async function seatsOf(eventId: string): Promise<number> {
  return (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;
}

describe("Concurrent booking, cancellation and seat additions", { timeout: 30_000 }, () => {
  it("never oversells: 20 simultaneous single-ticket bookings for 5 seats", async () => {
    const { authorization } = await createUserWithToken("USER");
    const event = await insertEvent({ seatsAvailable: 5 });

    const responses = await Promise.all(
      Array.from({ length: 20 }, () =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set("Authorization", authorization)
          .send({ tickets: 1 }),
      ),
    );

    const succeeded = responses.filter((response) => response.status === 201);
    const rejected = responses.filter((response) => response.status === 409);
    expect(succeeded).toHaveLength(5);
    expect(rejected).toHaveLength(15);
    expect(rejected.every((response) => response.body.error.code === "INSUFFICIENT_SEATS")).toBe(
      true,
    );
    expect(await seatsOf(event.id)).toBe(0);
    expect(await confirmedTicketTotal(event.id)).toBe(5);
  });

  it("keeps inventory exact with multi-ticket bookings: 8 requests of 3 tickets for 10 seats", async () => {
    const { authorization } = await createUserWithToken("USER");
    const event = await insertEvent({ seatsAvailable: 10 });

    const responses = await Promise.all(
      Array.from({ length: 8 }, () =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set("Authorization", authorization)
          .send({ tickets: 3 }),
      ),
    );

    expect(responses.filter((response) => response.status === 201)).toHaveLength(3);
    expect(await seatsOf(event.id)).toBe(1);
    expect(await confirmedTicketTotal(event.id)).toBe(9);
  });

  it("returns a booking's tickets exactly once under 5 simultaneous cancellations", async () => {
    const { authorization } = await createUserWithToken("USER");
    const event = await insertEvent({ seatsAvailable: 10 });
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", authorization)
      .send({ tickets: 4 });

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/bookings/${booked.body.id}/cancel`)
          .set("Authorization", authorization),
      ),
    );

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([200, 409, 409, 409, 409]);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it("keeps seats = start − booked + returned + added when bookings, a cancellation and add-seats run together", async () => {
    const owner = await createUserWithToken("USER");
    const buyer = await createUserWithToken("USER");
    const admin = await createUserWithToken("ADMIN");
    const event = await insertEvent({ seatsAvailable: 10 });
    const existing = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", owner.authorization)
      .send({ tickets: 4 });
    expect(await seatsOf(event.id)).toBe(6);

    const responses = await Promise.all([
      ...Array.from({ length: 6 }, () =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set("Authorization", buyer.authorization)
          .send({ tickets: 1 }),
      ),
      request(app)
        .post(`/api/bookings/${existing.body.id}/cancel`)
        .set("Authorization", owner.authorization),
      request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", admin.authorization)
        .send({ seats: 5 }),
    ]);

    // 6 seats were free and only seats are added or returned, so all 6 succeed.
    expect(responses.slice(0, 6).every((response) => response.status === 201)).toBe(true);
    expect(responses[6]?.status).toBe(200);
    expect(responses[7]?.status).toBe(200);
    // 6 − 6 booked + 4 returned + 5 added = 9
    expect(await seatsOf(event.id)).toBe(9);
    expect(await confirmedTicketTotal(event.id)).toBe(6);
  });

  it("never lets simultaneous seat additions push an event past the 100,000-seat limit", async () => {
    const { authorization } = await createUserWithToken("ADMIN");
    const event = await insertEvent({ seatsAvailable: 20_000 });

    // 20,000 + 30,000 + 30,000 = 80,000 fits; a third addition would reach 110,000.
    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set("Authorization", authorization)
          .send({ seats: 30_000 }),
      ),
    );

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([200, 200, 409, 409]);
    expect(await seatsOf(event.id)).toBe(80_000);
  });
});