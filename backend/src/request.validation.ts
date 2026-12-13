import { z } from "zod";
import { AppError } from "./errors/app.error";
import type { ErrorDetail } from "./errors/app.error";

const uuidSchema = z.uuid();

function toErrorDetails(error: z.ZodError): ErrorDetail[] {
  return error.issues.map((issue) => {
    if (issue.code === "unrecognized_keys") {
      return { field: issue.keys.join(", "), message: "Unexpected field" };
    }
    const field = issue.path.map(String).join(".");
    return { field: field === "" ? "body" : field, message: issue.message };
  });
}

export function validateRequestBody<Schema extends z.ZodType>(
  schema: Schema,
  body: unknown,
): z.infer<Schema> {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Request body is invalid",
      toErrorDetails(result.error),
    );
  }
  return result.data;
}

export function isValidUuid(value: string): boolean {
  return uuidSchema.safeParse(value).success;
}