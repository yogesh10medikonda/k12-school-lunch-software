import crypto from 'node:crypto';

export function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(purpose, email, code, secret) {
  if (!secret || !secret.trim()) {
    throw new Error('JWT_SECRET must be configured before hashing OTPs');
  }
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedCode = String(code || '').trim();
  return crypto
    .createHmac('sha256', secret)
    .update(`${purpose}:${normalizedEmail}:${normalizedCode}`)
    .digest('hex');
}

export function verifyOtpHash(purpose, email, code, storedHex, secret) {
  if (typeof storedHex !== 'string' || !/^[0-9a-f]+$/i.test(storedHex)) {
    return false;
  }
  const expected = Buffer.from(storedHex, 'hex');
  const actual = Buffer.from(hashOtp(purpose, email, code, secret), 'hex');
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}