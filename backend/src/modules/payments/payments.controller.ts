import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { requireAuth } from '../../middleware/auth';
import { paymentsService } from './payments.service';

export const paymentsController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await paymentsService.list(auth.shopId, {
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 20,
      orderId: typeof req.query.orderId === 'string' ? req.query.orderId : undefined,
      customerId: typeof req.query.customerId === 'string' ? req.query.customerId : undefined,
      method: typeof req.query.method === 'string' ? req.query.method : undefined,
      fromDate: typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined,
      toDate: typeof req.query.toDate === 'string' ? req.query.toDate : undefined,
    });
    res.json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const result = await paymentsService.create(auth.shopId, auth.userId, req.body);
    res.status(result.duplicate ? 200 : 201).json({ success: true, data: result });
  }),

  reverse: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await paymentsService.reversePayment(
      auth.shopId,
      auth.userId,
      String(req.params.id),
      req.body,
    );
    res.json({ success: true, data });
  }),

  createAdjustment: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await paymentsService.createAdjustment(auth.shopId, auth.userId, req.body);
    res.status(201).json({ success: true, data });
  }),
};
