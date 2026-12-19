import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate, requireAuth } from '../../middleware/auth';
import { validateQuery } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { analyticsService, type AnalyticsPeriod } from './analytics.service';

const reportQuerySchema = z.object({
  period: z.enum(['today', 'week', 'month', 'year', 'custom']).default('month'),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
});

const router = Router();
router.use(authenticate);

router.get(
  '/dashboard',
  asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const data = await analyticsService.getDashboard(auth.shopId);
    res.json({ success: true, data });
  }),
);

router.get(
  '/reports',
  validateQuery(reportQuerySchema),
  asyncHandler(async (req: Request, res: Response) => {
    const auth = requireAuth(req);
    const period = (req.query.period as AnalyticsPeriod) || 'month';
    const data = await analyticsService.getReport(
      auth.shopId,
      period,
      typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined,
      typeof req.query.toDate === 'string' ? req.query.toDate : undefined,
    );
    res.json({ success: true, data });
  }),
);

export const analyticsRouter = router;
