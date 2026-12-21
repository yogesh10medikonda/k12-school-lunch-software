import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { env } from '../../config/env.js';
import { User } from './user.model.js';
import {
  hashPassword,
  verifyPassword,
  verifyDummyPassword,
} from './password.util.js';
import { signHs256Jwt } from './jwt.util.js';
import {
  loginSchema,
  createUserSchema,
  updateUserSchema,
  changePasswordSchema,
} from './auth.validation.js';

function toSafeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt || null,
    createdAt: user.createdAt || null,
  };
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

    const expiresIn = Number(env.JWT_EXPIRES_IN_SECONDS) || 43200;
    const token = signHs256Jwt(
      {
        sub: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      },
      secret,
      expiresIn
    );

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
    await user.save();

    return res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    return next(err);
  }
}

export async function listUsers(_req, res, next) {
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean();
    return res.json({ success: true, data: users.map(toSafeUser) });
  } catch (err) {
    return next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const data = createUserSchema.parse(req.body || {});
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
      isActive: true,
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
    if (isSelf && data.role && data.role !== 'Administrator') {
      throw new ApiError(400, 'You cannot remove your own Administrator role');
    }

    const updates = {};
    if (data.name !== undefined) updates.name = data.name;
    if (data.role !== undefined) updates.role = data.role;
    if (data.isActive !== undefined) updates.isActive = data.isActive;
    if (data.password !== undefined) {
      updates.passwordHash = await hashPassword(data.password);
    }

    const updated = await User.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).lean();

    if (!updated) {
      throw new ApiError(404, 'User not found');
    }

    return res.json({
      success: true,
      data: toSafeUser(updated),
      message: 'User updated',
    });
  } catch (err) {
    return next(err);
  }
}
