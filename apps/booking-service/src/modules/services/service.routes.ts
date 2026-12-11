import {
  CreateServiceRequest,
  ObjectId,
  Service,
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
