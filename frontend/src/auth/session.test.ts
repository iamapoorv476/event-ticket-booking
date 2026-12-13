import { describe, expect, it } from "vitest";
import { isTokenExpired, tokenExpiresAt } from "./session";

function base64Url(value: object): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function tokenWithPayload(payload: object): string {
  return `${base64Url({ alg: "HS256", typ: "JWT" })}.${base64Url(payload)}.signature`;
}

describe("session expiry", () => {
  const nowMs = Date.parse("2027-01-10T12:00:00.000Z");
  const nowSeconds = nowMs / 1000;

  it("reads the token's expiry", () => {
    expect(tokenExpiresAt(tokenWithPayload({ exp: nowSeconds + 60 }))).toBe(nowMs + 60_000);
  });

  it("keeps a session whose token has not expired", () => {
    expect(isTokenExpired(tokenWithPayload({ exp: nowSeconds + 60 }), nowMs)).toBe(false);
  });

  it("drops a session whose token has expired", () => {
    expect(isTokenExpired(tokenWithPayload({ exp: nowSeconds - 1 }), nowMs)).toBe(true);
  });

  it("treats a malformed token or one without expiry as expired", () => {
    expect(isTokenExpired("not-a-token", nowMs)).toBe(true);
    expect(isTokenExpired(tokenWithPayload({ sub: "user" }), nowMs)).toBe(true);
  });
});