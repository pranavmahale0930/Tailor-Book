import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { validateBody, validateQuery } from '../../middleware/validate';
import { customersController } from './customers.controller';
import {
  createCustomerSchema,
  updateCustomerSchema,
  listCustomersQuerySchema,
  checkPhoneQuerySchema,
} from './customers.validation';

const router = Router();
router.use(authenticate);

router.get('/', validateQuery(listCustomersQuerySchema), customersController.list);
router.get('/check-phone', validateQuery(checkPhoneQuerySchema), customersController.checkPhone);
router.get('/:id', customersController.getById);
router.post('/', validateBody(createCustomerSchema), customersController.create);
router.patch('/:id', validateBody(updateCustomerSchema), customersController.update);

export const customersRouter = router;
