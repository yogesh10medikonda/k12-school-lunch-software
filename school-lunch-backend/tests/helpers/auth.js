import mongoose from 'mongoose';
import request from 'supertest';
import { User } from '../../src/modules/auth/user.model.js';
import { signHs256Jwt } from '../../src/modules/auth/jwt.util.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 16) {
  process.env.JWT_SECRET = 'test-only-jwt-secret-key-at-least-32-chars';
}

export const TEST_SCHOOL_ID = '507f1f77bcf86cd799439001';

export const ROLE_IDS = {
  'Super Admin': '507f1f77bcf86cd799439010',
  Administrator: '507f1f77bcf86cd799439011',
  Nutritionist: '507f1f77bcf86cd799439012',
  'Inventory Manager': '507f1f77bcf86cd799439013',
  'Kitchen Staff': '507f1f77bcf86cd799439014',
};

const TEST_PASSWORD_PLACEHOLDER = 'scrypt$00000000000000000000000000000000$00';

export async function seedTestUsers() {
  const ids = Object.values(ROLE_IDS).map((id) => new mongoose.Types.ObjectId(id));
  await User.deleteMany({ _id: { $in: ids } });

  const schoolObjectId = new mongoose.Types.ObjectId(TEST_SCHOOL_ID);
  const docs = Object.entries(ROLE_IDS).map(([role, id]) => ({
    _id: new mongoose.Types.ObjectId(id),
    name: `Test ${role}`,
    email: `${role.toLowerCase().replace(/\s+/g, '.')}@test.local`,
    passwordHash: TEST_PASSWORD_PLACEHOLDER,
    role,
    schoolId: schoolObjectId,
    isActive: true,
    emailVerified: true,
    emailVerifiedAt: new Date(),
    tokenVersion: 0,
  }));

  await User.insertMany(docs);
}

export function createTestToken(role = 'Administrator') {
  return signHs256Jwt(
    {
      sub: ROLE_IDS[role] || '507f1f77bcf86cd799439099',
      name: `Test ${role}`,
      email: `${role.toLowerCase().replace(/\s+/g, '.')}@test.local`,
      role,
      schoolId: TEST_SCHOOL_ID,
      tv: 0,
    },
    process.env.JWT_SECRET,
    3600
  );
}

export function authedRequest(app, role = 'Administrator') {
  const token = createTestToken(role);
  const make = (method) => (...args) =>
    request(app)[method](...args).set('Authorization', `Bearer ${token}`);
  return {
    get: make('get'),
    post: make('post'),
    put: make('put'),
    patch: make('patch'),
    delete: make('delete'),
  };
}