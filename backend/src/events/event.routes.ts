import { Router } from "express";
import { requireAdmin, requireAuthentication } from "../auth/auth.middleware";
import { createEvent, deleteEvent, listUpcomingEvents, updateEvent } from "./event.controller";

export const eventRouter = Router();

eventRouter.use(requireAuthentication);

eventRouter.get("/", listUpcomingEvents);
eventRouter.post("/", requireAdmin, createEvent);
eventRouter.put("/:id", requireAdmin, updateEvent);
eventRouter.delete("/:id", requireAdmin, deleteEvent);