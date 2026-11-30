import { z } from "zod";

/** Closed list of business error codes an endpoint may return (plan §6.4, point 5). */
export const errorCodeSchema = z.enum(["FORBIDDEN", "LAST_ADMIN", "NOT_FOUND", "CONFLICT"]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

/** Body of every non-2xx answer. Field errors only travel with INVALID_INPUT. */
export const errorBodySchema = z.object({
  code: z.string(),
  message: z.string(),
  fields: z.record(z.string(), z.array(z.string())).optional(),
});
export type ErrorBody = z.infer<typeof errorBodySchema>;

/** A business error with a Spanish message. `detail` only reaches an ADMIN. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly detail?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}
