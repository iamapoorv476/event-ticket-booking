import { prisma } from "../database/prisma.client";
import { prismaErrorCode } from "../database/prisma.errors";
import { AppError } from "../errors/app.error";
import { isValidUuid } from "../request.validation";
import type { CreateEventInput, UpdateEventInput } from "./event.validation";

const publicEventFields = {
  id: true,
  code: true,
  name: true,
  venue: true,
  category: true,
  startsAt: true,
  ticketPricePaise: true,
  seatsAvailable: true,
} as const;

function eventNotFoundError(): AppError {
  return new AppError(404, "EVENT_NOT_FOUND", "Event not found");
}

function eventCodeTakenError(): AppError {
  return new AppError(
    409,
    "EVENT_CODE_ALREADY_EXISTS",
    "Another event already uses this event code",
  );
}

export async function createEvent(input: CreateEventInput) {
  try {
    return await prisma.event.create({ data: input, select: publicEventFields });
  } catch (error) {
    
    if (prismaErrorCode(error) === "P2002") {
      throw eventCodeTakenError();
    }
    throw error;
  }
}

export async function updateEvent(eventId: string, input: UpdateEventInput) {
  if (!isValidUuid(eventId)) {
    throw eventNotFoundError();
  }

  try {
    return await prisma.event.update({
      where: { id: eventId },
      data: input,
      select: publicEventFields,
    });
  } catch (error) {
    const code = prismaErrorCode(error);
    if (code === "P2002") {
      throw eventCodeTakenError();
    }
    if (code === "P2025") {
      throw eventNotFoundError();
    }
    throw error;
  }
}

export async function deleteEvent(eventId: string): Promise<void> {
  if (!isValidUuid(eventId)) {
    throw eventNotFoundError();
  }

  try {
    await prisma.event.delete({ where: { id: eventId } });
  } catch (error) {
    if (prismaErrorCode(error) === "P2025") {
      throw eventNotFoundError();
    }
    throw error;
  }
}

export function listUpcomingEvents(now: Date) {
  return prisma.event.findMany({
    where: { startsAt: { gt: now } },
    orderBy: [{ startsAt: "asc" }, { name: "asc" }],
    select: publicEventFields,
  });
}