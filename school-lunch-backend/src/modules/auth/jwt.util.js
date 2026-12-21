import crypto from 'node:crypto';

export function signHs256Jwt(payload, secret, expiresInSeconds = 43200) {
  if (typeof secret !== 'string' || secret.trim().length === 0) {
    throw new Error('JWT secret must be configured');
  }
  if (!Number.isSafeInteger(expiresInSeconds) || expiresInSeconds <= 0) {
    throw new Error('JWT expiry duration must be a positive integer');
  }

  const now = Math.floor(Date.now() / 1000);
  const headerB64 = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    'utf8'
  ).toString('base64url');

  const bodyB64 = Buffer.from(
    JSON.stringify({
      ...payload,
      iat: now,
      exp: now + expiresInSeconds,
    }),
    'utf8'
  ).toString('base64url');

  const sigB64 = crypto
    .createHmac('sha256', secret)
    .update(`${headerB64}.${bodyB64}`)
    .digest('base64url');

  return `${headerB64}.${bodyB64}.${sigB64}`;
}
