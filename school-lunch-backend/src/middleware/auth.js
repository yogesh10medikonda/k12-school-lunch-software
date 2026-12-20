// src/middleware/auth.js
import crypto from 'node:crypto';
import { ApiError } from '../utils/ApiError.js';

/**
 * User roles matching the frontend (src/lib/auth/roles.tsx).
 */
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

function verifyHs256Jwt(token, secret) {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new ApiError(401, 'Invalid token format');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  let header;
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
  } catch {
    throw new ApiError(401, 'Malformed token header');
  }

  if (header?.alg !== 'HS256') {
    throw new ApiError(401, 'Unsupported token algorithm');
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

  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    throw new ApiError(401, 'Malformed token payload');
  }

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp === 'number' && now >= payload.exp) {
    throw new ApiError(401, 'Token expired');
  }
  if (typeof payload.nbf === 'number' && now < payload.nbf) {
    throw new ApiError(401, 'Token not yet valid');
  }

  return payload;
}

/**
 * Set AUTH_ENFORCED=true and JWT_SECRET=<strong-random-secret> once
 * the frontend login flow stores a real backend JWT in localStorage ('token').
 */
export const authenticate = (req, _res, next) => {
  const authEnforced = process.env.AUTH_ENFORCED === 'true';

  if (!authEnforced) {
    req.user = {
      id: 'dev-user-01',
      name: 'Development User',
      role: 'Administrator',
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
    const payload = verifyHs256Jwt(token, secret);
    const role = normalizeRole(payload.role);
    if (!USER_ROLES.includes(role)) {
      return next(new ApiError(403, 'Invalid user role'));
    }

    req.user = {
      id: String(payload.sub || payload.id || payload.userId || ''),
      name: payload.name || payload.email || 'Staff User',
      email: payload.email,
      role,
    };
    return next();
  } catch (err) {
    return next(err instanceof ApiError ? err : new ApiError(401, 'Invalid token'));
  }
};

export const permit = (...roles) => (req, _res, next) => {
  if (
    process.env.NODE_ENV === 'development' &&
    process.env.AUTH_ENFORCED !== 'true'
  ) {
    return next();
  }
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, 'Insufficient permissions'));
  }
  return next();
};
