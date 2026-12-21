import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate, permit } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createOnboardingSchema,
  onboardingIdParamSchema,
  updateOnboardingStatusSchema,
} from './onboarding.validation.js';
import {
  createRequest,
  listRequests,
  updateRequestStatus,
  approveRequest,
  resendInvite,
  deleteRequest,
} from './onboarding.controller.js';

const router = Router();

const submitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, message: 'Too many requests. Please try again later.' },
});

// Public school registration request
router.post('/requests', submitLimiter, validate(createOnboardingSchema), createRequest);

// Super Admin-only onboarding review & provisioning
router.get('/requests', authenticate, permit('Super Admin'), listRequests);
router.patch(
  '/requests/:id/status',
  authenticate,
  permit('Super Admin'),
  validate(updateOnboardingStatusSchema),
  updateRequestStatus
);
router.post(
  '/requests/:id/approve',
  authenticate,
  permit('Super Admin'),
  validate(onboardingIdParamSchema),
  approveRequest
);
router.post(
  '/requests/:id/resend-invite',
  authenticate,
  permit('Super Admin'),
  validate(onboardingIdParamSchema),
  resendInvite
);
router.delete(
  '/requests/:id',
  authenticate,
  permit('Super Admin'),
  validate(onboardingIdParamSchema),
  deleteRequest
);

export default router;