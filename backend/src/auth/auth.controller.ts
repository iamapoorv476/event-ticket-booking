import type { Request, Response } from "express";
import { validateRequestBody } from "../request.validation";
import { loginUser, registerUser } from "./auth.service";
import { loginSchema, registerSchema } from "./auth.validation";

export async function register(req: Request, res: Response): Promise<void> {
  const input = validateRequestBody(registerSchema, req.body);
  res.status(201).json(await registerUser(input));
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = validateRequestBody(loginSchema, req.body);
  res.status(200).json(await loginUser(input));
}