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

function validate<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
  message: string,
): z.infer<Schema> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError(400, "VALIDATION_ERROR", message, toErrorDetails(result.error));
  }
  return result.data;
}

/** Validates a JSON body; throws 400 VALIDATION_ERROR listing every invalid field. */
export function validateRequestBody<Schema extends z.ZodType>(
  schema: Schema,
  body: unknown,
): z.infer<Schema> {
  return validate(schema, body, "Request body is invalid");
}

/** Validates query parameters; throws 400 VALIDATION_ERROR on any problem. */
export function validateRequestQuery<Schema extends z.ZodType>(
  schema: Schema,
  query: unknown,
): z.infer<Schema> {
  return validate(schema, query, "Query parameters are invalid");
}

/** Path ids are UUIDs; anything else cannot match a row. */
export function isValidUuid(value: string): boolean {
  return uuidSchema.safeParse(value).success;
}