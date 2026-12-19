import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { requireAuth } from '../../middleware/auth';
import { authService } from './auth.service';

function getRequestMeta(req: Request) {
  return {
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
    ipAddress: req.ip || null,
  };
}

export const authController = {
  register: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.register(req.body, getRequestMeta(req));
    res.status(201).json({ success: true, data: result });
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.login(req.body, getRequestMeta(req));
    res.json({ success: true, data: result });
  }),

  refresh: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.refresh(req.body.refreshToken, getRequestMeta(req));
    res.json({ success: true, data: result });
  }),

  logout: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.logout(req.body?.refreshToken);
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
