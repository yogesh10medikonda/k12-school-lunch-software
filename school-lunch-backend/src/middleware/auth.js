// src/middleware/auth.js
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

export const USER_ROLES = [
  'Administrator',
  'Nutritionist',
  'Kitchen Staff',
  'Inventory Manager',
];

function normalizeRole(role) {
  if (USER_ROLES.includes(role)) return role;

  if (typeof role === 'string' && role.toLowerCase() === 'admin') {
    return 'Administrator';
  }

  return role;
}

// Bypass is permitted only in explicitly enabled local development.
function isDevBypassEnabled() {
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.ALLOW_DEV_AUTH_BYPASS === 'true'
  );
}

function verifyHs256Jwt(token, secret) {
  const parts = token.split('.');

  if (parts.length !== 3 || parts.some((part) => !part)) {
    throw new ApiError(401, 'Invalid token format');
  }

  const [headerB64, payloadB64, signatureB64] = parts;

  let header;
  let payload;

  try {
    header = JSON.parse(
      Buffer.from(headerB64, 'base64url').toString('utf8')
    );
  } catch {
    throw new ApiError(401, 'Malformed token header');
  }

  if (!header || header.alg !== 'HS256') {
    throw new ApiError(401, 'Unsupported token algorithm');
  }

  try {
    payload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    );
  } catch {
    throw new ApiError(401, 'Malformed token payload');
  }

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${headerB64}.${payloadB64}`)
    .digest();

  const actualSig = Buffer.from(signatureB64, 'base64url');

  if (
    expectedSig.length !== actualSig.length ||
    !crypto.timingSafeEqual(expectedSig, actualSig)
  ) {
    throw new ApiError(401, 'Invalid token signature');
  }

  const now = Math.floor(Date.now() / 1000);

  // Expiry is mandatory and must be a valid integer.
  if (!Number.isSafeInteger(payload.exp) || payload.exp <= now) {
    throw new ApiError(401, 'Missing, invalid or expired token expiry');
  }

  if (
    payload.nbf !== undefined &&
    (!Number.isSafeInteger(payload.nbf) || now < payload.nbf)
  ) {
    throw new ApiError(401, 'Token not yet valid');
  }

  return payload;
}

export const authenticate = async (req, _res, next) => {
  // Never create a development Administrator session implicitly.
  if (isDevBypassEnabled()) {
    req.user = {
      id: 'dev-user-01',
      name: 'Development User',
      role: 'Administrator',
      emailVerified: true,
    };

    return next();
  }

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    return next(new ApiError(500, 'Authentication secret is not configured'));
  }

  const header = req.headers.authorization || '';

  if (!header.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Authentication required'));
  }

  try {
    const token = header.slice(7).trim();

    if (!token) {
      throw new ApiError(401, 'Authentication token is empty');
    }

    const payload = verifyHs256Jwt(token, secret);
    const id = payload.sub || payload.id || payload.userId;

    if (typeof id !== 'string' && typeof id !== 'number') {
      throw new ApiError(401, 'Invalid user identity');
    }

    const idStr = String(id).trim();
    if (!idStr || !mongoose.isValidObjectId(idStr)) {
      throw new ApiError(401, 'Invalid user identity');
    }

    const roleFromToken = normalizeRole(payload.role);
    if (!USER_ROLES.includes(roleFromToken)) {
      throw new ApiError(403, 'Invalid user role');
    }

    if (mongoose.connection.readyState !== 1) {
      throw new ApiError(503, 'Database unavailable');
    }

    // Dynamic import avoids circular ES module TDZ with user.model.js
    const { User } = await import('../modules/auth/user.model.js');
    const dbUser = await User.findById(idStr)
      .select('name email role isActive tokenVersion emailVerified')
      .lean();

    if (!dbUser || !dbUser.isActive) {
      throw new ApiError(401, 'Account not found or inactive');
    }

    const tokenVersion = payload.tv ?? 0;
    const currentVersion = dbUser.tokenVersion ?? 0;
    if (!Number.isSafeInteger(tokenVersion) || tokenVersion !== currentVersion) {
      throw new ApiError(401, 'Session has been revoked. Please sign in again.');
    }

    req.user = {
      id: String(dbUser._id),
      name: dbUser.name || dbUser.email || 'Staff User',
      email: dbUser.email,
      role: dbUser.role,
      emailVerified: Boolean(dbUser.emailVerified),
    };

    return next();
  } catch (err) {
    return next(
      err instanceof ApiError ? err : new ApiError(401, 'Invalid token')
    );
  }
};

export const permit = (...roles) => (req, _res, next) => {
  if (isDevBypassEnabled()) {
    return next();
  }

  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, 'Insufficient permissions'));
  }

  return next();
};