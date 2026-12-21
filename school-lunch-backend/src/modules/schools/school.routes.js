import { Router } from 'express';
import { permit } from '../../middleware/auth.js';
import {
  getMySchool,
  listSchools,
  getSchoolById,
  createSchool,
  updateSchool,
} from './school.controller.js';

const router = Router();

// Authenticated user's current school (or monitored school for Super Admin)
router.get('/me', getMySchool);

// Super Admin platform-wide school management
router.get('/', permit('Super Admin'), listSchools);
router.get('/:id', permit('Super Admin'), getSchoolById);
router.post('/', permit('Super Admin'), createSchool);
router.patch('/:id', permit('Super Admin'), updateSchool);

export default router;