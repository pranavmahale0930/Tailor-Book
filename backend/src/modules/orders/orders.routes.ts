import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { validateBody, validateQuery } from '../../middleware/validate';
import { ordersController } from './orders.controller';
import {
  createOrderSchema,
  updateOrderSchema,
  updateOrderStatusSchema,
  listOrdersQuerySchema,
} from './orders.validation';

const router = Router();
router.use(authenticate);

router.get('/', validateQuery(listOrdersQuerySchema), ordersController.list);
router.get('/:id', ordersController.getById);
router.post('/', validateBody(createOrderSchema), ordersController.create);
router.patch('/:id', validateBody(updateOrderSchema), ordersController.update);
router.patch('/:id/status', validateBody(updateOrderStatusSchema), ordersController.updateStatus);

export const ordersRouter = router;
