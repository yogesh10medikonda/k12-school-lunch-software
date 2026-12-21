import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { env } from '../../config/env.js';
import { isMailerConfigured, sendOtpEmail } from '../../utils/mailer.util.js';
import { User } from './user.model.js';
import { School } from '../schools/school.model.js';
import { AuthCode } from './authCode.model.js';
import {
  hashPassword,
  verifyPassword,
  verifyDummyPassword,
} from './password.util.js';
import { signHs256Jwt } from './jwt.util.js';
import { generateSixDigitOtp, hashOtp, verifyOtpHash } from './otp.util.js';
import {
  loginSchema,
  createUserSchema,
  updateUserSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from './auth.validation.js';

const OTP_TTL_MS = 15 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

function toSafeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    schoolId: user.schoolId ? String(user.schoolId) : null,
    isActive: user.isActive,
    emailVerified: Boolean(user.emailVerified),
    lastLoginAt: user.lastLoginAt || null,
    createdAt: user.createdAt || null,
  };
}

function issueUserToken(user, secret) {
  const expiresIn = Number(env.JWT_EXPIRES_IN_SECONDS) || 43200;
  const token = signHs256Jwt(
    {
      sub: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      tv: user.tokenVersion ?? 0,
    },
    secret,
    expiresIn
  );
  return { token, expiresIn };
}

async function consumeMatchingOtp({ userId, email, purposes, code, secret }) {
  const now = new Date();
  const records = await AuthCode.find({
    userId,
    email,
    purpose: { $in: purposes },
    consumedAt: null,
    expiresAt: { $gt: now },
  })
    .select('+codeHash')
    .sort({ createdAt: -1 })
    .limit(5);

  if (records.length === 0) {
    console.warn('[auth][otp] rejected: no_active_code', { purposes });
    return false;
  }

  const activeRecords = [];
  for (const record of records) {
    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      await AuthCode.updateOne(
        { _id: record._id, consumedAt: null },
        { $set: { consumedAt: new Date() } }
      );
      continue;
    }
    activeRecords.push(record);
  }

  if (activeRecords.length === 0) {
    console.warn('[auth][otp] rejected: attempts_exhausted', { purposes });
    return false;
  }

  let matchedRecord = null;
  for (const record of activeRecords) {
    if (verifyOtpHash(record.purpose, email, code, record.codeHash, secret)) {
      matchedRecord = record;
      break;
    }
  }

  if (!matchedRecord) {
    for (const record of activeRecords) {
      const bumped = await AuthCode.findByIdAndUpdate(
        record._id,
        { $inc: { attempts: 1 } },
        { returnDocument: 'after' }
      ).lean();
      if (bumped && bumped.attempts >= MAX_OTP_ATTEMPTS) {
        await AuthCode.updateOne(
          { _id: record._id, consumedAt: null },
          { $set: { consumedAt: new Date() } }
        );
      }
    }
    const latest = activeRecords[0];
    console.warn('[auth][otp] rejected: hash_mismatch', {
      checkedPurposes: activeRecords.map((r) => r.purpose),
      latestAgeSec: latest.createdAt
        ? Math.round((Date.now() - new Date(latest.createdAt).getTime()) / 1000)
        : null,
      latestTtlLeftSec: Math.round((new Date(latest.expiresAt).getTime() - Date.now()) / 1000),
      latestAttempts: latest.attempts + 1,
    });
    return false;
  }

  const claimed = await AuthCode.findOneAndUpdate(
    { _id: matchedRecord._id, consumedAt: null },
    { $set: { consumedAt: new Date() } },
    { returnDocument: 'after' }
  ).lean();

  if (!claimed) {
    console.warn('[auth][otp] rejected: race_claim_failed', {
      purpose: matchedRecord.purpose,
    });
    return false;
  }

  return true;
}

export async function login(req, res, next) {
  try {
    const { email, password } = loginSchema.parse(req.body || {});
    const secret = process.env.JWT_SECRET;
    if (!secret || !secret.trim()) {
      throw new ApiError(500, 'Authentication secret is not configured');
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      await verifyDummyPassword(password);
      throw new ApiError(401, 'Invalid email or password');
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      throw new ApiError(401, 'Invalid email or password');
    }

    if (!user.isActive) {
      throw new ApiError(403, 'This account has been deactivated');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const { token, expiresIn } = issueUserToken(user, secret);

    return res.json({
      success: true,
      data: {
        token,
        tokenType: 'Bearer',
        expiresIn,
        user: toSafeUser(user),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    if (!req.user?.id) {
      throw new ApiError(401, 'Authentication required');
    }

    if (!mongoose.isValidObjectId(req.user.id)) {
      if (
        process.env.NODE_ENV === 'development' &&
        process.env.ALLOW_DEV_AUTH_BYPASS === 'true'
      ) {
        return res.json({ success: true, data: req.user });
      }
      throw new ApiError(401, 'Invalid user session');
    }

    const user = await User.findById(req.user.id).lean();
    if (!user || !user.isActive) {
      throw new ApiError(401, 'Account not found or inactive');
    }

    return res.json({ success: true, data: toSafeUser(user) });
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.user?.id)) {
      throw new ApiError(400, 'Password changes require a real user account');
    }

    const secret = process.env.JWT_SECRET;
    if (!secret || !secret.trim()) {
      throw new ApiError(500, 'Authentication secret is not configured');
    }

    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body || {});
    if (currentPassword === newPassword) {
      throw new ApiError(400, 'New password must be different from your current password');
    }

    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!user || !user.isActive) {
      throw new ApiError(401, 'Account not found or inactive');
    }

    const matches = await verifyPassword(currentPassword, user.passwordHash);
    if (!matches) {
      throw new ApiError(401, 'Current password is incorrect');
    }

    user.passwordHash = await hashPassword(newPassword);
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    const { token, expiresIn } = issueUserToken(user, secret);

    return res.json({
      success: true,
      message: 'Password updated successfully',
      data: {
        token,
        tokenType: 'Bearer',
        expiresIn,
        user: toSafeUser(user),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function forgotPassword(req, res, next) {
  const genericMessage =
    'If an active account exists for that email, a 6-digit verification code has been sent.';

  try {
    const { email } = forgotPasswordSchema.parse(req.body || {});
    const secret = process.env.JWT_SECRET;
    if (!secret || !secret.trim()) {
      throw new ApiError(500, 'Authentication secret is not configured');
    }

    const user = await User.findOne({ email }).lean();
    if (!user || !user.isActive) {
      return res.json({ success: true, message: genericMessage });
    }

    const recent = await AuthCode.findOne({
      userId: user._id,
      purpose: 'password_reset',
      createdAt: { $gt: new Date(Date.now() - OTP_COOLDOWN_MS) },
    }).lean();

    if (recent) {
      console.warn('[auth][otp] skipped_send: cooldown_active', { purpose: 'password_reset' });
      return res.json({ success: true, message: genericMessage });
    }

    await AuthCode.updateMany(
      { userId: user._id, purpose: 'password_reset', consumedAt: null },
      { $set: { consumedAt: new Date() } }
    );

    const code = generateSixDigitOtp();
    await AuthCode.create({
      userId: user._id,
      email: user.email,
      purpose: 'password_reset',
      codeHash: hashOtp('password_reset', user.email, code, secret),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    if (isMailerConfigured()) {
      try {
        await sendOtpEmail({
          to: user.email,
          name: user.name,
          code,
          purpose: 'password_reset',
          expiresMinutes: 15,
        });
      } catch (mailErr) {
        console.error('[mailer] Password reset email failed:', mailErr.message);
      }
    } else if (process.env.NODE_ENV !== 'production') {
      console.warn('[mailer] SMTP not configured — password reset email skipped.');
    }

    return res.json({ success: true, message: genericMessage });
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { email, code, newPassword } = resetPasswordSchema.parse(req.body || {});
    const secret = process.env.JWT_SECRET;
    if (!secret || !secret.trim()) {
      throw new ApiError(500, 'Authentication secret is not configured');
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !user.isActive) {
      console.warn('[auth][otp] rejected:', !user ? 'user_not_found' : 'user_inactive');
      throw new ApiError(400, 'Invalid or expired verification code');
    }

    const ok = await consumeMatchingOtp({
      userId: user._id,
      email: user.email,
      purposes: ['password_reset', 'account_setup'],
      code,
      secret,
    });

    if (!ok) {
      throw new ApiError(400, 'Invalid or expired verification code');
    }

    user.passwordHash = await hashPassword(newPassword);
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    if (!user.emailVerified) {
      user.emailVerified = true;
      user.emailVerifiedAt = new Date();
    }
    await user.save();

    await AuthCode.updateMany(
      {
        userId: user._id,
        purpose: { $in: ['password_reset', 'account_setup'] },
        consumedAt: null,
      },
      { $set: { consumedAt: new Date() } }
    );

    return res.json({
      success: true,
      message: 'Password updated successfully. You can now sign in.',
    });
  } catch (err) {
    return next(err);
  }
}

export async function sendVerificationOtp(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.user?.id)) {
      throw new ApiError(400, 'Email verification requires a real user account');
    }
    const secret = process.env.JWT_SECRET;
    if (!secret || !secret.trim()) {
      throw new ApiError(500, 'Authentication secret is not configured');
    }

    const user = await User.findById(req.user.id).lean();
    if (!user || !user.isActive) {
      throw new ApiError(401, 'Account not found or inactive');
    }
    if (user.emailVerified) {
      return res.json({
        success: true,
        message: 'Your email address is already verified.',
      });
    }
    if (!isMailerConfigured()) {
      throw new ApiError(
        503,
        'Email delivery is not configured yet. Set SMTP environment variables on the server.'
      );
    }

    const recent = await AuthCode.findOne({
      userId: user._id,
      purpose: 'email_verify',
      createdAt: { $gt: new Date(Date.now() - OTP_COOLDOWN_MS) },
    }).lean();

    if (recent) {
      throw new ApiError(429, 'Please wait 60 seconds before requesting another code.');
    }

    await AuthCode.updateMany(
      { userId: user._id, purpose: 'email_verify', consumedAt: null },
      { $set: { consumedAt: new Date() } }
    );

    const code = generateSixDigitOtp();
    await AuthCode.create({
      userId: user._id,
      email: user.email,
      purpose: 'email_verify',
      codeHash: hashOtp('email_verify', user.email, code, secret),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    await sendOtpEmail({
      to: user.email,
      name: user.name,
      code,
      purpose: 'email_verify',
      expiresMinutes: 15,
    });

    return res.json({
      success: true,
      message: `Verification code sent to ${user.email}.`,
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.user?.id)) {
      throw new ApiError(400, 'Email verification requires a real user account');
    }
    const secret = process.env.JWT_SECRET;
    if (!secret || !secret.trim()) {
      throw new ApiError(500, 'Authentication secret is not configured');
    }

    const { code } = verifyEmailSchema.parse(req.body || {});
    const user = await User.findById(req.user.id);
    if (!user || !user.isActive) {
      throw new ApiError(401, 'Account not found or inactive');
    }
    if (user.emailVerified) {
      return res.json({
        success: true,
        message: 'Email address already verified.',
        data: toSafeUser(user),
      });
    }

    const ok = await consumeMatchingOtp({
      userId: user._id,
      email: user.email,
      purposes: ['email_verify'],
      code,
      secret,
    });

    if (!ok) {
      throw new ApiError(400, 'Invalid or expired verification code');
    }

    user.emailVerified = true;
    user.emailVerifiedAt = new Date();
    await user.save();

    return res.json({
      success: true,
      message: 'Email verified successfully.',
      data: toSafeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function listUsers(req, res, next) {
  try {
    const filter = {};
    if (req.isSuperAdmin) {
      if (req.schoolId) {
        filter.schoolId = req.schoolId;
      }
    } else {
      if (!req.schoolId) {
        throw new ApiError(403, 'Your account is not assigned to a school workspace');
      }
      filter.schoolId = req.schoolId;
      filter.role = { $ne: 'Super Admin' };
    }

    const users = await User.find(filter).sort({ createdAt: -1 }).lean();
    return res.json({ success: true, data: users.map(toSafeUser) });
  } catch (err) {
    return next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const data = createUserSchema.parse(req.body || {});
    if (data.role === 'Super Admin' && req.user?.role !== 'Super Admin') {
      throw new ApiError(403, 'Only a Super Admin can create a Super Admin account');
    }

    let targetSchoolId = null;
    if (data.role === 'Super Admin') {
      targetSchoolId = null;
    } else if (req.isSuperAdmin) {
      targetSchoolId = data.schoolId ?? req.schoolId ?? null;
      if (targetSchoolId) {
        const schoolExists = await School.exists({ _id: targetSchoolId });
        if (!schoolExists) {
          throw new ApiError(404, 'School not found');
        }
      }
    } else {
      if (!req.schoolId) {
        throw new ApiError(403, 'Your account is not assigned to a school workspace');
      }
      if (data.schoolId && data.schoolId !== req.schoolId) {
        throw new ApiError(403, 'Cannot assign users to another school');
      }
      targetSchoolId = req.schoolId;
    }

    const existing = await User.findOne({ email: data.email }).lean();
    if (existing) {
      throw new ApiError(409, 'A user with this email already exists');
    }

    const passwordHash = await hashPassword(data.password);
    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash,
      role: data.role,
      schoolId: targetSchoolId,
      isActive: true,
      emailVerified: true,
      emailVerifiedAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      data: toSafeUser(user),
      message: 'User created',
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new ApiError(400, 'Invalid user ID');
    }

    const data = updateUserSchema.parse(req.body || {});
    const isSelf = req.user?.id === id;

    if (isSelf && data.isActive === false) {
      throw new ApiError(400, 'You cannot deactivate your own account');
    }

    const existing = await User.findById(id).lean();
    if (!existing) {
      throw new ApiError(404, 'User not found');
    }

    if (!req.isSuperAdmin) {
      if (!req.schoolId) {
        throw new ApiError(403, 'Your account is not assigned to a school workspace');
      }
      if (!existing.schoolId || String(existing.schoolId) !== req.schoolId) {
        throw new ApiError(404, 'User not found');
      }
    }

    if (
      (existing.role === 'Super Admin' || data.role === 'Super Admin') &&
      req.user?.role !== 'Super Admin'
    ) {
      throw new ApiError(403, 'Only a Super Admin can modify or assign the Super Admin role');
    }

    if (isSelf && data.role && data.role !== existing.role) {
      throw new ApiError(400, 'You cannot change your own role');
    }

    const updates = {};
    let revokeSessions = false;

    if (data.name !== undefined) updates.name = data.name;
    if (data.role !== undefined) {
      updates.role = data.role;
      if (data.role === 'Super Admin') updates.schoolId = null;
      if (data.role !== existing.role) revokeSessions = true;
    }
    if (data.isActive !== undefined) {
      updates.isActive = data.isActive;
      if (data.isActive === false && existing.isActive) revokeSessions = true;
    }
    if (data.password !== undefined) {
      updates.passwordHash = await hashPassword(data.password);
      revokeSessions = true;
    }

    const updateDoc = revokeSessions
      ? { $set: updates, $inc: { tokenVersion: 1 } }
      : { $set: updates };

    const updated = await User.findByIdAndUpdate(id, updateDoc, {
      returnDocument: 'after',
      runValidators: true,
    }).lean();

    return res.json({
      success: true,
      data: toSafeUser(updated),
      message: 'User updated',
    });
  } catch (err) {
    return next(err);
  }
}