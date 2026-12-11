import { z } from 'zod';
import { ObjectId, paginated } from './common';

const ServiceFields = z.strictObject({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(1000),
  // Also the slot length: bookings start on a grid of this size (R1).
  durationMinutes: z.number().int().min(15).max(480).multipleOf(15),
  // Integer cents: floats can't represent money exactly (0.1 + 0.2 !== 0.3).
  priceCents: z.number().int().min(0),
});

// Defaults only on create: in a partial update a default would overwrite stored values.
export const CreateServiceRequest = ServiceFields.extend({
  description: ServiceFields.shape.description.default(''),
});
export type CreateServiceRequest = z.infer<typeof CreateServiceRequest>;

export const UpdateServiceRequest = ServiceFields.extend({ active: z.boolean() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field');
export type UpdateServiceRequest = z.infer<typeof UpdateServiceRequest>;

export const Service = z.object({
  id: ObjectId,
  name: z.string(),
  description: z.string(),
  durationMinutes: z.number().int(),
  priceCents: z.number().int(),
  active: z.boolean(),
});
export type Service = z.infer<typeof Service>;

export const ServiceList = paginated(Service);
export type ServiceList = z.infer<typeof ServiceList>;
