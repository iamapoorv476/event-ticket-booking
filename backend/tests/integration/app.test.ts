import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { prisma } from "../../src/database/prisma.client";
import { resetDatabase } from "../support/test-database";

const app = createApp();
const jwtSecret = String(process.env.JWT_SECRET);

const validRegistration = {
  name: "Asha Rao",
  email: "asha@example.com",
  password: "correct-horse-1",
};

const invalidCredentialsBody = {
  error: {
    code: "INVALID_CREDENTIALS",
    message: "Email or password is incorrect",
  },
};

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/auth/register", () => {
  it("creates a USER account and returns it with a token, without any password data", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(validRegistration);

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: "Asha Rao",
      email: "asha@example.com",
      role: "USER",
    });
    expect(response.body.token).toEqual(expect.any(String));
    expect(JSON.stringify(response.body)).not.toContain(validRegistration.password);
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");
  });

  it("stores a bcrypt hash, never the plain password", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(validRegistration);

    expect(response.status).toBe(201);
    const storedUser = await prisma.user.findUniqueOrThrow({
      where: { email: "asha@example.com" },
    });
    expect(storedUser.passwordHash).not.toBe(validRegistration.password);
    expect(storedUser.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it("issues an HS256 token whose subject is the new user and whose role is USER", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(validRegistration);

    expect(response.status).toBe(201);
    const payload = jwt.verify(response.body.token, jwtSecret, {
      algorithms: ["HS256"],
    }) as jwt.JwtPayload;
    expect(payload.sub).toBe(response.body.user.id);
    expect(payload.role).toBe("USER");
    expect(payload.exp).toEqual(expect.any(Number));
  });

  it("stores the email trimmed and in lower case", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...validRegistration, email: "  Asha@Example.COM " });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe("asha@example.com");
  });

  it("rejects a second account for the same email, regardless of letter case", async () => {
    await request(app).post("/api/auth/register").send(validRegistration);

    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...validRegistration, email: "ASHA@example.com" });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        code: "EMAIL_ALREADY_REGISTERED",
        message: "An account with this email already exists",
      },
    });
    expect(await prisma.user.count()).toBe(1);
  });

  it("creates exactly one account when the same email registers concurrently", async () => {
    // Five spellings of one address, sent at the same time. The unique index
    // must let one through; every other request must get a 409, never a 500.
    const emailVariants = [
      "asha@example.com",
      "ASHA@example.com",
      "Asha@Example.com",
      "asha@EXAMPLE.COM",
      "  asha@example.com  ",
    ];

    const responses = await Promise.all(
      emailVariants.map((email) =>
        request(app)
          .post("/api/auth/register")
          .send({ ...validRegistration, email }),
      ),
    );

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
    expect(await prisma.user.count()).toBe(1);
  });

  it("rejects a role field, so nobody can register as an admin", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...validRegistration, role: "ADMIN" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: "role" })]),
    );
    expect(await prisma.user.count()).toBe(0);
  });

  it.each([
    ["name", { email: "asha@example.com", password: "correct-horse-1" }],
    ["name", { ...validRegistration, name: "   " }],
    ["email", { ...validRegistration, email: "not-an-email" }],
    ["password", { ...validRegistration, password: "seven77" }],
    ["password", { ...validRegistration, password: "a".repeat(73) }],
  ])("rejects an invalid %s with 400 and creates no account", async (field, body) => {
    const response = await request(app).post("/api/auth/register").send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field })]),
    );
    expect(await prisma.user.count()).toBe(0);
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await request(app).post("/api/auth/register").send(validRegistration);
  });

  it("returns the user and a token for correct credentials", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "asha@example.com", password: "correct-horse-1" });

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: "Asha Rao",
      email: "asha@example.com",
      role: "USER",
    });
    const payload = jwt.verify(response.body.token, jwtSecret, {
      algorithms: ["HS256"],
    }) as jwt.JwtPayload;
    expect(payload.sub).toBe(response.body.user.id);
  });

  it("accepts the email in any letter case", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "ASHA@EXAMPLE.COM", password: "correct-horse-1" });

    expect(response.status).toBe(200);
  });

  it("gives the same 401 for a wrong password and for an unknown email", async () => {
    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: "asha@example.com", password: "wrong-password" });
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "correct-horse-1" });

    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body).toEqual(invalidCredentialsBody);
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(invalidCredentialsBody);
  });

  it("rejects a missing password with 400", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "asha@example.com" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});