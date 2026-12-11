import {
  CreateServiceRequest,
  ObjectId,
  PaginationQuery,
  Service,
  ServiceList,
  UpdateServiceRequest,
} from '@bookit/contracts/api';
import { Router } from 'express';
import { z } from 'zod';
import type { Config } from '../../config';
import { AppError } from '../../lib/errors';
import { sendJson } from '../../lib/respond';
import { authenticate } from '../../middleware/authenticate';
import { requireRole } from '../../middleware/require-role';
import { ServiceModel, toService } from './service.model';

const IdParams = z.strictObject({ id: ObjectId });

export function servicesRouter(config: Pick<Config, 'JWT_SECRET'>): Router {
  const router = Router();
  const adminOnly = [authenticate(config), requireRole('admin')];

  // Public: active services only. _id breaks ties so pages never overlap or skip.
  router.get('/', async (req, res) => {
    const { page, limit } = PaginationQuery.parse(req.query);
    const filter = { active: true };

    const [services, total] = await Promise.all([
      ServiceModel.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
      ServiceModel.countDocuments(filter),
    ]);

    sendJson(res, 200, ServiceList, { data: services.map(toService), page, limit, total });
  });

  router.post('/', ...adminOnly, async (req, res) => {
    const input = CreateServiceRequest.parse(req.body);
    const service = await ServiceModel.create(input);
    sendJson(res, 201, Service, toService(service));
  });

  router.patch('/:id', ...adminOnly, async (req, res) => {
    const { id } = IdParams.parse(req.params);
    const changes = UpdateServiceRequest.parse(req.body);

    const service = await ServiceModel.findByIdAndUpdate(
      id,
      { $set: changes },
      { returnDocument: 'after', runValidators: true },
    );
    if (!service) throw new AppError(404, 'Service not found');

    sendJson(res, 200, Service, toService(service));
  });

  return router;
}
