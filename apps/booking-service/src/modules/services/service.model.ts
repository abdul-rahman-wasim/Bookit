import type { Service } from '@bookit/contracts/api';
import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const serviceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    durationMinutes: { type: Number, required: true },
    priceCents: { type: Number, required: true },
    active: { type: Boolean, required: true, default: true },
  },
  { timestamps: true },
);

// Serves the public list: filter on active, sort by name then _id.
serviceSchema.index({ active: 1, name: 1, _id: 1 });

export type ServiceDocument = HydratedDocument<InferSchemaType<typeof serviceSchema>>;
export const ServiceModel = model('Service', serviceSchema);

export function toService(service: ServiceDocument): Service {
  return {
    id: service._id.toString(),
    name: service.name,
    description: service.description,
    durationMinutes: service.durationMinutes,
    priceCents: service.priceCents,
    active: service.active,
  };
}
