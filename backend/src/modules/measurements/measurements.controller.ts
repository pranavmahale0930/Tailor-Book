import type { Request, Response } from 'express';
import type { GarmentType } from '@prisma/client';
import { asyncHandler } from '../../utils/asyncHandler';
import { requireAuth } from '../../middleware/auth';
import { measurementsService } from './measurements.service';

export const measurementsController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await measurementsService.list(auth.shopId, {
      customerId: typeof req.query.customerId === 'string' ? req.query.customerId : undefined,
      garmentType:
        typeof req.query.garmentType === 'string'
          ? (req.query.garmentType as GarmentType)
          : undefined,
    });
    res.json({ success: true, data });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await measurementsService.getById(auth.shopId, String(req.params.id));
    res.json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await measurementsService.create(auth.shopId, auth.userId, req.body);
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await measurementsService.update(auth.shopId, String(req.params.id), req.body);
    res.json({ success: true, data });
  }),
};
