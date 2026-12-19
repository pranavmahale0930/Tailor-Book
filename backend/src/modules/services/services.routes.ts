import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { validateBody, validateQuery } from '../../middleware/validate';
import { servicesController } from './services.controller';
import {
  createServiceSchema,
  updateServiceSchema,
  listServicesQuerySchema,
} from './services.validation';

const router = Router();
router.use(authenticate);

router.get('/', validateQuery(listServicesQuerySchema), servicesController.list);
router.post('/', validateBody(createServiceSchema), servicesController.create);
router.patch('/:id', validateBody(updateServiceSchema), servicesController.update);

export const servicesRouter = router;
