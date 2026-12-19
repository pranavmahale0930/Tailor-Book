import type { Request, Response } from 'express';
import type { OrderStatus } from '@prisma/client';
import { asyncHandler } from '../../utils/asyncHandler';
import { requireAuth } from '../../middleware/auth';
import { ordersService } from './orders.service';

export const ordersController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await ordersService.list(auth.shopId, {
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 20,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      status:
        typeof req.query.status === 'string' ? (req.query.status as OrderStatus) : undefined,
      paymentStatus:
        typeof req.query.paymentStatus === 'string' ? req.query.paymentStatus : undefined,
      customerId: typeof req.query.customerId === 'string' ? req.query.customerId : undefined,
      overdueOnly: Boolean(req.query.overdueOnly),
      fromDate: typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined,
      toDate: typeof req.query.toDate === 'string' ? req.query.toDate : undefined,
      sortBy:
        req.query.sortBy === 'expectedDeliveryDate' || req.query.sortBy === 'totalAmount'
          ? req.query.sortBy
          : 'orderDate',
      sortDir: req.query.sortDir === 'asc' ? 'asc' : 'desc',
    });
    res.json({ success: true, data });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await ordersService.getById(auth.shopId, String(req.params.id));
    res.json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await ordersService.create(auth.shopId, auth.userId, req.body);
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await ordersService.update(
      auth.shopId,
      auth.userId,
      String(req.params.id),
      req.body,
    );
    res.json({ success: true, data });
  }),

  updateStatus: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await ordersService.updateStatus(
      auth.shopId,
      auth.userId,
      String(req.params.id),
      req.body,
    );
    res.json({ success: true, data });
  }),
};
