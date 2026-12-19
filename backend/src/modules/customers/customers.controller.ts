import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { requireAuth } from '../../middleware/auth';
import { customersService } from './customers.service';

export const customersController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await customersService.list(auth.shopId, {
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 20,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      withBalanceOnly: Boolean(req.query.withBalanceOnly),
    });
    res.json({ success: true, data });
  }),

  checkPhone: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const phone = String(req.query.phone || '');
    const excludeId =
      typeof req.query.excludeId === 'string' ? req.query.excludeId : undefined;
    const data = await customersService.checkPhone(auth.shopId, phone, excludeId);
    res.json({ success: true, data });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await customersService.getById(auth.shopId, String(req.params.id));
    res.json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await customersService.create(auth.shopId, req.body);
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await customersService.update(auth.shopId, String(req.params.id), req.body);
    res.json({ success: true, data });
  }),
};
