import crypto from 'node:crypto';
import mongoose from 'mongoose';
import OnboardingRequest from './onboarding.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { env } from '../../config/env.js';
import {
  isMailerConfigured,
  sendOnboardingApprovalEmail,
} from '../../utils/mailer.util.js';
import { User } from '../auth/user.model.js';
import { AuthCode } from '../auth/authCode.model.js';
import { hashPassword } from '../auth/password.util.js';
import { generateSixDigitOtp, hashOtp } from '../auth/otp.util.js';

const SETUP_OTP_TTL_MS = 24 * 60 * 60 * 1000;

async function issueSetupOtpAndEmail({ user, schoolName, secret }) {
  await AuthCode.updateMany(
    { userId: user._id, purpose: 'account_setup', consumedAt: null },
    { $set: { consumedAt: new Date() } }
  );

  const code = generateSixDigitOtp();
  await AuthCode.create({
    userId: user._id,
    email: user.email,
    purpose: 'account_setup',
    codeHash: hashOtp('account_setup', user.email, code, secret),
    expiresAt: new Date(Date.now() + SETUP_OTP_TTL_MS),
  });

  if (!isMailerConfigured()) {
    return {
      emailSent: false,
      emailNote:
        'Account created, but SMTP is not configured yet. Configure SMTP env vars to email setup codes, or set a password manually in Staff Accounts.',
    };
  }

  const baseUrl = (env.FRONTEND_ORIGIN || 'https://www.nutrikitchen.cv').replace(/\/$/, '');
  const setupUrl = `${baseUrl}/forgot-password?email=${encodeURIComponent(user.email)}&mode=setup`;

  try {
    await sendOnboardingApprovalEmail({
      to: user.email,
      name: user.name,
      schoolName,
      code,
      setupUrl,
      expiresHours: 24,
    });
    return {
      emailSent: true,
      emailNote: `Setup code emailed to ${user.email}.`,
    };
  } catch (err) {
    console.error('[mailer] Onboarding approval email failed:', err.message);
    return {
      emailSent: false,
      emailNote:
        'Account created, but email delivery failed. Check SMTP credentials and click Resend Invite, or set a password manually in Staff Accounts.',
    };
  }
}

export const createRequest = async (req, res, next) => {
  try {
    const existing = await OnboardingRequest.findOne({
      email: req.body.email,
      status: { $in: ['New', 'Approved'] },
    }).lean();

    if (existing) {
      throw new ApiError(
        409,
        existing.status === 'Approved'
          ? 'This email has already been approved. Use Sign In or Forgot Password.'
          : 'A request from this email is already waiting. We will contact you soon.'
      );
    }

    await OnboardingRequest.create(req.body);
    res.status(201).json({
      success: true,
      message: 'Request received',
      data: { received: true },
    });
  } catch (err) {
    next(err);
  }
};

export const listRequests = async (_req, res, next) => {
  try {
    const requests = await OnboardingRequest.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ success: true, data: requests });
  } catch (err) {
    next(err);
  }
};

export const updateRequestStatus = async (req, res, next) => {
  try {
    const updated = await OnboardingRequest.findByIdAndUpdate(
      req.params.id,
      { $set: { status: req.body.status } },
      { returnDocument: 'after', runValidators: true }
    ).lean();

    if (!updated) {
      throw new ApiError(404, 'Onboarding request not found');
    }

    res.json({ success: true, data: updated, message: 'Status updated' });
  } catch (err) {
    next(err);
  }
};

export const approveRequest = async (req, res, next) => {
  try {
    const secret = process.env.JWT_SECRET;
    if (!secret || !secret.trim()) {
      throw new ApiError(500, 'Authentication secret is not configured');
    }

    const request = await OnboardingRequest.findById(req.params.id);
    if (!request) {
      throw new ApiError(404, 'Onboarding request not found');
    }
    if (request.status === 'Approved') {
      throw new ApiError(409, 'This onboarding request has already been approved.');
    }
    if (request.status === 'Rejected') {
      throw new ApiError(400, 'Rejected requests cannot be approved directly.');
    }

    const existingUser = await User.findOne({ email: request.email }).lean();
    if (existingUser) {
      throw new ApiError(
        409,
        'An account with this email already exists in Staff Accounts.'
      );
    }

    const randomPlaceholder = crypto.randomBytes(32).toString('base64url');
    const user = await User.create({
      name: request.contactName,
      email: request.email,
      passwordHash: await hashPassword(randomPlaceholder),
      role: 'Administrator',
      isActive: true,
      emailVerified: false,
      tokenVersion: 0,
    });

    request.status = 'Approved';
    request.approvedAt = new Date();
    request.approvedBy = mongoose.isValidObjectId(req.user?.id) ? req.user.id : null;
    request.provisionedUserId = user._id;
    await request.save();

    const mailStatus = await issueSetupOtpAndEmail({
      user,
      schoolName: request.schoolName,
      secret,
    });

    res.status(201).json({
      success: true,
      message: mailStatus.emailNote,
      data: {
        request: request.toObject(),
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
          emailVerified: Boolean(user.emailVerified),
        },
        emailSent: mailStatus.emailSent,
        emailNote: mailStatus.emailNote,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const resendInvite = async (req, res, next) => {
  try {
    const secret = process.env.JWT_SECRET;
    if (!secret || !secret.trim()) {
      throw new ApiError(500, 'Authentication secret is not configured');
    }

    const request = await OnboardingRequest.findById(req.params.id).lean();
    if (!request) {
      throw new ApiError(404, 'Onboarding request not found');
    }
    if (request.status !== 'Approved') {
      throw new ApiError(400, 'Only approved onboarding requests can receive a setup invite.');
    }

    const user = request.provisionedUserId
      ? await User.findById(request.provisionedUserId).lean()
      : await User.findOne({ email: request.email }).lean();

    if (!user || !user.isActive) {
      throw new ApiError(404, 'Provisioned active account not found.');
    }

    const mailStatus = await issueSetupOtpAndEmail({
      user,
      schoolName: request.schoolName,
      secret,
    });

    res.status(mailStatus.emailSent ? 200 : 503).json({
      success: mailStatus.emailSent,
      message: mailStatus.emailNote,
      data: mailStatus,
    });
  } catch (err) {
    next(err);
  }
};