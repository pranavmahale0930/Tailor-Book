import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { validateBody, validateQuery } from '../../middleware/validate';
import { measurementsController } from './measurements.controller';
import {
  createMeasurementSchema,
  updateMeasurementSchema,
  listMeasurementsQuerySchema,
} from './measurements.validation';

const router = Router();
router.use(authenticate);

router.get('/', validateQuery(listMeasurementsQuerySchema), measurementsController.list);
router.get('/:id', measurementsController.getById);
router.post('/', validateBody(createMeasurementSchema), measurementsController.create);
router.patch('/:id', validateBody(updateMeasurementSchema), measurementsController.update);

export const measurementsRouter = router;
