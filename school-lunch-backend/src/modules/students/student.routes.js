import { Router } from 'express';
import { authenticate, permit } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  studentCreateSchema,
  studentUpdateSchema,
  studentIdParamSchema,
  studentListQuerySchema,
} from './student.validation.js';
import * as studentController from './student.controller.js';

const router = Router();

// Auth stub: allows all in development; real JWT enforcement in Phase 9.
router.use(authenticate);

router.post(
  '/',
    permit('Administrator'),
  validate(studentCreateSchema),
  studentController.createStudent
);

router.get(
  '/',
    permit('Administrator'),
  validate(studentListQuerySchema),
  studentController.listStudents
);

router.get(
  '/:id',
    permit('Administrator'),
  validate(studentIdParamSchema),
  studentController.getStudent
);

router.put(
  '/:id',
    permit('Administrator'),
  validate({ params: studentIdParamSchema.params, body: studentUpdateSchema.body }),
  studentController.updateStudent
);

router.delete(
  '/:id',
    permit('Administrator'),
  validate(studentIdParamSchema),
  studentController.deleteStudent
);

export default router;