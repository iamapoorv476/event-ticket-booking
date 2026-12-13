import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/database/prisma.client";
import { resetDatabase } from "../support/test-database";
import { daysFromNow, insertEvent } from "../support/test-events";
import { createUserWithToken } from "../support/test-users";

const app = createApp();
let authorization: string;
let jazzNightStartsAt: Date;
let comedyStartsAt: Date;

beforeEach(async () => {
  await resetDatabase();
  authorization = (await createUserWithToken("USER")).authorization;

  const jazzNight = await insertEvent({
    code: "A",
    name: "Summer Jazz Night",
    venue: "Blue Note Hall, Mumbai",
    category: "concert",
    startsAt: daysFromNow(10),
    ticketPricePaise: 150000,
  });
  const comedy = await insertEvent({
    code: "B",
    name: "Comedy Central Live",
    venue: "Canvas Laugh Club, Mumbai",
    category: "Stand-up comedy",
    startsAt: daysFromNow(20),
    ticketPricePaise: 80000,
  });
  await insertEvent({
    code: "C",
    name: "Jazz Brunch",
    venue: "Fort House, Pune",
    category: "Concert",
    startsAt: daysFromNow(40),
    ticketPricePaise: 60000,
  });
  await insertEvent({
    code: "PAST",
    name: "Jazz Classics",
    venue: "Old Hall, Mumbai",
    category: "concert",
    startsAt: daysFromNow(-2),
    ticketPricePaise: 50000,
  });

  jazzNightStartsAt = jazzNight.startsAt;
  comedyStartsAt = comedy.startsAt;
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function searchCodes(query: Record<string, string>): Promise<string[]> {
  const response = await request(app)
    .get("/api/events/search")
    .query(query)
    .set("Authorization", authorization);

  expect(response.status).toBe(200);
  return response.body.map((event: { code: string }) => event.code);
}

describe("GET /api/events/search", () => {
  it("matches part of the name, ignoring letter case, among upcoming events only", async () => {
    expect(await searchCodes({ name: "jAzZ" })).toEqual(["A", "C"]);
  });

  it("matches part of the venue, ignoring letter case", async () => {
    expect(await searchCodes({ venue: "mumbai" })).toEqual(["A", "B"]);
  });

  it("matches the whole category, ignoring letter case, but not part of it", async () => {
    expect(await searchCodes({ category: "concert" })).toEqual(["A", "C"]);
    expect(await searchCodes({ category: "conc" })).toEqual([]);
  });

  it("includes events exactly on both ends of the date range", async () => {
    expect(
      await searchCodes({
        from: jazzNightStartsAt.toISOString(),
        to: comedyStartsAt.toISOString(),
      }),
    ).toEqual(["A", "B"]);
  });

  it("includes events exactly on both ends of the price range", async () => {
    expect(await searchCodes({ minPrice: "60000", maxPrice: "80000" })).toEqual(["B", "C"]);
  });

  it("combines all supplied filters with AND", async () => {
    expect(await searchCodes({ name: "jazz", venue: "pune" })).toEqual(["C"]);
    expect(await searchCodes({ name: "jazz", venue: "pune", maxPrice: "50000" })).toEqual([]);
  });

  it("returns all upcoming events when no filters are given, ignoring empty values", async () => {
    expect(await searchCodes({})).toEqual(["A", "B", "C"]);
    expect(await searchCodes({ name: "", minPrice: "" })).toEqual(["A", "B", "C"]);
  });

  it.each([
    ["minPrice above maxPrice", { minPrice: "90000", maxPrice: "10" }],
    ["from after to", { from: "2027-06-01T00:00:00Z", to: "2027-01-01T00:00:00Z" }],
    ["an unreadable date", { from: "yesterday" }],
    ["a non-numeric price", { minPrice: "abc" }],
    ["a negative price", { minPrice: "-5" }],
    ["an unknown parameter", { sort: "name" }],
  ])("rejects %s with 400", async (_label, query) => {
    const response = await request(app)
      .get("/api/events/search")
      .query(query)
      .set("Authorization", authorization);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("requires authentication", async () => {
    const response = await request(app).get("/api/events/search");

    expect(response.status).toBe(401);
  });
});