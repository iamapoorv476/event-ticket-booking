import type { Request, Response } from "express";
import { validateRequestBody, validateRequestQuery } from "../request.validation";
import * as eventService from "./event.service";
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsSchema,
  updateEventSchema,
} from "./event.validation";

export async function listUpcomingEvents(_req: Request, res: Response): Promise<void> {
  res.status(200).json(await eventService.listUpcomingEvents(new Date()));
}

export async function searchEvents(req: Request, res: Response): Promise<void> {
  const filters = validateRequestQuery(searchEventsSchema, req.query);
  res.status(200).json(await eventService.searchUpcomingEvents(filters, new Date()));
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

export async function addSeats(req: Request, res: Response): Promise<void> {
  const { seats } = validateRequestBody(addSeatsSchema, req.body);
  res.status(200).json(await eventService.addSeats(String(req.params.id), seats));
}