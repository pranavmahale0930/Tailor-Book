import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { validateBody, validateQuery } from '../../middleware/validate';
import { paymentsController } from './payments.controller';
import {
  createPaymentSchema,
  reversePaymentSchema,
  createAdjustmentSchema,
  listPaymentsQuerySchema,
} from './payments.validation';

const router = Router();
router.use(authenticate);

router.get('/', validateQuery(listPaymentsQuerySchema), paymentsController.list);
router.post('/', validateBody(createPaymentSchema), paymentsController.create);
router.post('/adjustments', validateBody(createAdjustmentSchema), paymentsController.createAdjustment);
router.post('/:id/reverse', validateBody(reversePaymentSchema), paymentsController.reverse);

export const paymentsRouter = router;
