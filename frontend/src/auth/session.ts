import type { User } from "../api/api.client";

export type Session = { token: string; user: User };

const SESSION_STORAGE_KEY = "event-ticket-booking.session";

export function tokenExpiresAt(token: string): number | null {
  try {
    const payloadPart = token.split(".")[1];
    if (payloadPart === undefined) {
      return null;
    }
    const payload: unknown = JSON.parse(atob(payloadPart.replace(/-/g, "+").replace(/_/g, "/")));
    if (typeof payload === "object" && payload !== null && "exp" in payload && typeof payload.exp === "number") {
      return payload.exp * 1000;
    }
    return null;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string, nowMs: number = Date.now()): boolean {
  const expiresAt = tokenExpiresAt(token);
  return expiresAt === null || expiresAt <= nowMs;
}

export function readStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    const session = JSON.parse(raw) as Session;
    if (typeof session.token !== "string" || isTokenExpired(session.token)) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function storeSession(session: Session): void {
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    
  }
}

export function clearStoredSession(): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    
  }
}