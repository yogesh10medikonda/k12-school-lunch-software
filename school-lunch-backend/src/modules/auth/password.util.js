import crypto from 'node:crypto';

const KEY_LENGTH = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };

function scryptAsync(password, saltHex) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      Buffer.from(saltHex, 'hex'),
      KEY_LENGTH,
      SCRYPT_PARAMS,
      (err, derivedKey) => {
        if (err) return reject(err);
        return resolve(derivedKey);
      }
    );
  });
}

// Random per-process hash used to equalize timing when an email is unknown.
const DUMMY_SALT = crypto.randomBytes(16).toString('hex');
const DUMMY_HASH_PROMISE = scryptAsync('timing-mitigation-placeholder', DUMMY_SALT).then(
  (buf) => `scrypt$${DUMMY_SALT}$${buf.toString('hex')}`
);

export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('Password must be a non-empty string');
  }
  const saltHex = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, saltHex);
  return `scrypt$${saltHex}$${derived.toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || password.length === 0) return false;
  if (typeof storedHash !== 'string') return false;

  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;

  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex || !/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(hashHex)) {
    return false;
  }

  const expected = Buffer.from(hashHex, 'hex');
  const actual = await scryptAsync(password, saltHex);
  if (expected.length !== actual.length) return false;

  return crypto.timingSafeEqual(expected, actual);
}

export async function verifyDummyPassword(password) {
  const dummyHash = await DUMMY_HASH_PROMISE;
  await verifyPassword(typeof password === 'string' && password ? password : 'x', dummyHash);
}
