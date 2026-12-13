
export type Role = "USER" | "ADMIN";

export type User = { id: string; name: string; email: string; role: Role };

export type AuthResponse = { user: User; token: string };

export type EventSummary = {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPricePaise: number;
  seatsAvailable: number;
};

export type BookingStatus = "CONFIRMED" | "CANCELLED";

export type Booking = {
  id: string;
  tickets: number;
  totalPricePaise: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: Omit<EventSummary, "seatsAvailable">;
};

/** PUT body: every editable detail, never seatsAvailable. */
export type EventDetailsInput = {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPricePaise: number;
};

export type NewEventInput = EventDetailsInput & { seatsAvailable: number };

export type EventSearchFilters = {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
};

export type ErrorDetail = { field: string; message: string };

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ErrorDetail[];

  constructor(status: number, code: string, message: string, details: ErrorDetail[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let sessionToken: string | null = null;
let handleRejectedSession: (() => void) | null = null;

/** Called by the auth layer whenever the session changes. */
export function configureApiSession(token: string | null, onRejected: (() => void) | null): void {
  sessionToken = token;
  handleRejectedSession = onRejected;
}

function parseApiError(status: number, payload: unknown): ApiError {
  if (typeof payload === "object" && payload !== null && "error" in payload) {
    const error = (payload as { error: { code?: unknown; message?: unknown; details?: unknown } })
      .error;
    if (typeof error.code === "string" && typeof error.message === "string") {
      const details = Array.isArray(error.details) ? (error.details as ErrorDetail[]) : [];
      return new ApiError(status, error.code, error.message, details);
    }
  }
  return new ApiError(status, "UNEXPECTED_RESPONSE", "The server returned an unexpected response.");
}

async function request<T>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const tokenUsed = sessionToken;
  if (tokenUsed !== null) {
    headers.Authorization = `Bearer ${tokenUsed}`;
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Could not reach the server. Please check that it is running and try again.",
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    // A 401 on a request that carried a token: the session is no longer valid.
    if (response.status === 401 && tokenUsed !== null) {
      handleRejectedSession?.();
    }
    throw parseApiError(response.status, payload);
  }
  return payload as T;
}

function eventPath(eventId: string): string {
  return `/api/events/${encodeURIComponent(eventId)}`;
}

export const api = {
  register: (input: { name: string; email: string; password: string }) =>
    request<AuthResponse>("POST", "/api/auth/register", input),

  login: (input: { email: string; password: string }) =>
    request<AuthResponse>("POST", "/api/auth/login", input),

  listEvents: () => request<EventSummary[]>("GET", "/api/events"),

  /** No filters: the plain upcoming list. Otherwise the search endpoint (filters combine with AND). */
  searchEvents: (filters: EventSearchFilters) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== "") {
        params.set(key, String(value));
      }
    }
    const query = params.toString();
    return request<EventSummary[]>("GET", query === "" ? "/api/events" : `/api/events/search?${query}`);
  },

  createEvent: (input: NewEventInput) => request<EventSummary>("POST", "/api/events", input),

  updateEvent: (eventId: string, input: EventDetailsInput) =>
    request<EventSummary>("PUT", eventPath(eventId), input),

  deleteEvent: (eventId: string) => request<void>("DELETE", eventPath(eventId)),

  addSeats: (eventId: string, seats: number) =>
    request<EventSummary>("POST", `${eventPath(eventId)}/add-seats`, { seats }),

  bookTickets: (eventId: string, tickets: number) =>
    request<Booking>("POST", `${eventPath(eventId)}/book`, { tickets }),

  myBookings: () => request<Booking[]>("GET", "/api/bookings/me"),

  cancelBooking: (bookingId: string) =>
    request<Booking>("POST", `/api/bookings/${encodeURIComponent(bookingId)}/cancel`),
};

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

/** First server message per field, keyed by the API's field name. */
export function apiFieldErrors(error: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (error instanceof ApiError) {
    for (const detail of error.details) {
      if (result[detail.field] === undefined) {
        result[detail.field] = detail.message;
      }
    }
  }
  return result;
}