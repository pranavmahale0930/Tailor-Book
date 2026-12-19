import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { requireAuth } from '../../middleware/auth';
import { authService } from './auth.service';

export const authController = {
  register: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.register(req.body);
    res.status(201).json({ success: true, data: result });
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.login(req.body);
    res.json({ success: true, data: result });
  }),

  me: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const result = await authService.getMe(auth.userId, auth.shopId);
    res.json({ success: true, data: result });
  }),

  updateProfile: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const result = await authService.updateProfile(auth.userId, auth.shopId, req.body);
    res.json({ success: true, data: result });
  }),

  changePassword: asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const result = await authService.changePassword(auth.userId, auth.shopId, req.body);
    res.json({ success: true, data: result });
  }),
};
