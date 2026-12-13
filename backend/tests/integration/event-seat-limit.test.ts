import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/database/prisma.client";
import { resetDatabase } from "../support/test-database";
import { insertEvent } from "../support/test-events";
import { createUserWithToken } from "../support/test-users";

const app = createApp();
let adminAuthorization: string;

beforeEach(async () => {
  await resetDatabase();
  adminAuthorization = (await createUserWithToken("ADMIN")).authorization;
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function seatsOf(eventId: string): Promise<number> {
  return (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;
}

describe("POST /api/events/:id/add-seats: 100,000-seat limit on the resulting total", () => {
  it("allows additions up to exactly the limit", async () => {
    const event = await insertEvent({ seatsAvailable: 99_990 });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", adminAuthorization)
      .send({ seats: 10 });

    expect(response.status).toBe(200);
    expect(response.body.seatsAvailable).toBe(100_000);
  });

  it("rejects an addition that would take the total past the limit, changing nothing", async () => {
    const event = await insertEvent({ seatsAvailable: 99_990 });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", adminAuthorization)
      .send({ seats: 11 });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("SEAT_LIMIT_EXCEEDED");
    expect(await seatsOf(event.id)).toBe(99_990);
  });
});