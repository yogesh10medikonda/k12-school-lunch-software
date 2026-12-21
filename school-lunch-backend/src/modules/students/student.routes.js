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
  validate(studentCreateSchema),
  permit('Administrator'),
  studentController.createStudent
);

router.get(
  '/',
  validate(studentListQuerySchema),
  permit('Administrator'),
  studentController.listStudents
);

router.get(
  '/:id',
  validate(studentIdParamSchema),
  permit('Administrator'),
  studentController.getStudent
);

router.put(
  '/:id',
  validate({ params: studentIdParamSchema.params, body: studentUpdateSchema.body }),
  permit('Administrator'),
  studentController.updateStudent
);

router.delete(
  '/:id',
  validate(studentIdParamSchema),
  permit('Administrator'),
  studentController.deleteStudent
);

export default router;