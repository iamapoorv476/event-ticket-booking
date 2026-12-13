import type { Request, Response } from "express";
import { validateRequestBody } from "../request.validation";
import * as eventService from "./event.service";
import { createEventSchema, updateEventSchema } from "./event.validation";

export async function listUpcomingEvents(_req: Request, res: Response): Promise<void> {
  res.status(200).json(await eventService.listUpcomingEvents(new Date()));
}

export async function createEvent(req: Request, res: Response): Promise<void> {
  const input = validateRequestBody(createEventSchema, req.body);
  res.status(201).json(await eventService.createEvent(input));
}

export async function updateEvent(req: Request, res: Response): Promise<void> {
  const input = validateRequestBody(updateEventSchema, req.body);
  res.status(200).json(await eventService.updateEvent(String(req.params.id), input));
}

export async function deleteEvent(req: Request, res: Response): Promise<void> {
  await eventService.deleteEvent(String(req.params.id));
  res.status(204).end();
}