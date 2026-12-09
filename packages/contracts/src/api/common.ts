import { z } from 'zod';

// A Mongo ObjectId as it appears on the wire: 24 hex characters.
export const ObjectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

// ISO-8601 with an explicit offset ('Z' or ±hh:mm). A time without a zone is ambiguous, so reject it.
export const IsoDateTime = z.iso.datetime({ offset: true });

// Query strings arrive as text, so coerce to numbers before checking bounds.
export const PaginationQuery = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationQuery = z.infer<typeof PaginationQuery>;

export const paginated = <T extends z.ZodType>(item: T) =>
  z.strictObject({
    data: z.array(item),
    page: z.number().int(),
    limit: z.number().int(),
    total: z.number().int(),
  });

// RFC 9457 problem details: the one error shape every endpoint returns.
export const ProblemDetails = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string().optional(),
  instance: z.string().optional(),
  errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});
export type ProblemDetails = z.infer<typeof ProblemDetails>;
