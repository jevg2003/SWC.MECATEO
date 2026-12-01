type DbError = { name?: string; query?: unknown; severity?: unknown; code?: unknown; constraint?: unknown; cause?: unknown };

/**
 * What may be logged about an error. Database errors repeat the values of the statement (prices among
 * them) in their message and detail, so only the code, the constraint and the parameterised SQL stay.
 */
export function loggable(error: unknown): unknown {
  const outer = error as DbError | null;
  const inner = (outer?.cause ?? outer) as DbError | null;
  if (outer?.query === undefined && inner?.severity === undefined) return error;
  return { name: outer?.name, code: inner?.code, constraint: inner?.constraint, query: outer?.query };
}
