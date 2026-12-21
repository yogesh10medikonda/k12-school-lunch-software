import crypto from 'node:crypto';
import mongoose from 'mongoose';
import OnboardingRequest from './onboarding.model.js';
import { School } from '../schools/school.model.js';
import { generateUniqueSchoolSlug } from '../schools/school.controller.js';
import { ApiError } from '../../utils/ApiError.js';
import { env } from '../../config/env.js';
import {
  isMailerConfigured,
  sendOnboardingAdminAlertEmail,
  sendOnboardingReceivedEmail,
  sendOnboardingApprovalEmail,
} from '../../utils/mailer.util.js';
import { User } from '../auth/user.model.js';
import { AuthCode } from '../auth/authCode.model.js';
import { hashPassword } from '../auth/password.util.js';
import { generateSixDigitOtp, hashOtp } from '../auth/otp.util.js';

const SETUP_OTP_TTL_MS = 24 * 60 * 60 * 1000;

function getPrimaryFrontendBaseUrl() {
  return (env.FRONTEND_ORIGIN || 'https://www.nutrikitchen.cv')
    .split(',')[0]
    .trim()
    .replace(/\/$/, '');
}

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
        'School and Administrator created, but no email provider is configured yet. Set Resend or SMTP env vars, or set a password manually in Staff Accounts.',
    };
  }

  const baseUrl = getPrimaryFrontendBaseUrl();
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
      emailNote: `Activation completed. Setup code emailed to ${user.email}.`,
    };
  } catch (err) {
    console.error('[mailer] Onboarding approval email failed:', err.message);
    return {
      emailSent: false,
      emailNote:
        'School and Administrator created, but email delivery failed. Check Resend/SMTP settings and click Resend Invite, or set a password manually in Staff Accounts.',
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
          : 'A request from this email is already waiting for review. We will email you once activated.'
      );
    }

    const created = await OnboardingRequest.create(req.body);
    let adminNotified = false;

    if (isMailerConfigured()) {
      const reviewUrl = `${getPrimaryFrontendBaseUrl()}/super-admin`;
      try {
        await sendOnboardingAdminAlertEmail({
          schoolName: created.schoolName,
          country: created.country,
          schoolType: created.schoolType,
          gradeRange: created.gradeRange,
          approxStudents: created.approxStudents,
          mealsPerDay: created.mealsPerDay,
          goals: created.goals,
          contactName: created.contactName,
          contactEmail: created.email,
          phone: created.phone,
          reviewUrl,
        });
        adminNotified = true;
        created.adminAlertSentAt = new Date();
        created.adminAlertError = null;
        await created.save();
      } catch (mailErr) {
        console.error('[mailer] Super Admin onboarding alert failed:', mailErr.message);
        created.adminAlertError = String(mailErr.message || 'Email send failed').slice(0, 300);
        await created.save();
      }

      if (env.SEND_ONBOARDING_RECEIPT_EMAIL === 'true') {
        try {
          await sendOnboardingReceivedEmail({
            to: created.email,
            name: created.contactName,
            schoolName: created.schoolName,
          });
        } catch (receiptErr) {
          console.error('[mailer] Onboarding receipt email failed:', receiptErr.message);
        }
      }
    }

    res.status(201).json({
      success: true,
      message: 'Request received and submitted for review.',
      data: {
        received: true,
        email: created.email,
        adminNotified,
      },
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
    const update = {
      status: req.body.status,
      rejectionReason:
        req.body.status === 'Rejected'
          ? req.body.rejectionReason || null
          : null,
    };

    const updated = await OnboardingRequest.findByIdAndUpdate(
      req.params.id,
      { $set: update },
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

    const slug = await generateUniqueSchoolSlug(request.schoolName);
    const school = await School.create({
      name: request.schoolName,
      slug,
      country: request.country,
      schoolType: request.schoolType,
      gradeRange: request.gradeRange,
      approxStudents: request.approxStudents,
      mealsPerDay: request.mealsPerDay,
      goals: request.goals || [],
      status: 'Active',
      contactName: request.contactName,
      contactEmail: request.email,
      contactPhone: request.phone || '',
      onboardingRequestId: request._id,
    });

    let user;
    try {
      const randomPlaceholder = crypto.randomBytes(32).toString('base64url');
      user = await User.create({
        name: request.contactName,
        email: request.email,
        passwordHash: await hashPassword(randomPlaceholder),
        role: 'Administrator',
        schoolId: school._id,
        isActive: true,
        emailVerified: false,
        tokenVersion: 0,
      });
    } catch (userErr) {
      await School.deleteOne({ _id: school._id }).catch(() => {});
      throw userErr;
    }

    school.primaryAdminUserId = user._id;
    await school.save();

    request.status = 'Approved';
    request.approvedAt = new Date();
    request.approvedBy = mongoose.isValidObjectId(req.user?.id) ? req.user.id : null;
    request.provisionedUserId = user._id;
    request.schoolId = school._id;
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
        school: school.toObject(),
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          schoolId: String(school._id),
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

export const deleteRequest = async (req, res, next) => {
  try {
    const request = await OnboardingRequest.findById(req.params.id).lean();
    if (!request) {
      throw new ApiError(404, 'Onboarding request not found');
    }
    if (request.status === 'Approved') {
      throw new ApiError(
        409,
        'Approved requests cannot be deleted. Suspend the school in Schools instead.'
      );
    }

    await OnboardingRequest.deleteOne({ _id: request._id });
    res.json({
      success: true,
      message: 'Onboarding request deleted',
      data: { id: String(request._id) },
    });
  } catch (err) {
    next(err);
  }
};