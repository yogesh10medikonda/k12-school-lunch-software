import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate, permit } from '../../middleware/auth.js';
import * as authController from './auth.controller.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many login attempts. Please wait 15 minutes and try again.',
  },
});

const otpRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many verification code requests. Please wait 15 minutes and try again.',
  },
});

const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many verification attempts. Please wait 15 minutes and try again.',
  },
});

router.post('/login', loginLimiter, authController.login);
router.post('/forgot-password', otpRequestLimiter, authController.forgotPassword);
router.post('/reset-password', otpVerifyLimiter, authController.resetPassword);

router.get('/me', authenticate, authController.me);
router.post('/change-password', authenticate, authController.changePassword);
router.post('/send-verification-otp', authenticate, otpRequestLimiter, authController.sendVerificationOtp);
router.post('/verify-email', authenticate, otpVerifyLimiter, authController.verifyEmail);

// Closed, admin-only account provisioning
router.get('/users', authenticate, permit('Administrator'), authController.listUsers);
router.post('/users', authenticate, permit('Administrator'), authController.createUser);
router.patch('/users/:id', authenticate, permit('Administrator'), authController.updateUser);

export default router;