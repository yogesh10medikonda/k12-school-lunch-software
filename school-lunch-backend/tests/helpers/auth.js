import request from 'supertest';
import { signHs256Jwt } from '../../src/modules/auth/jwt.util.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 16) {
  process.env.JWT_SECRET = 'test-only-jwt-secret-key-at-least-32-chars';
}

const ROLE_IDS = {
  Administrator: '507f1f77bcf86cd799439011',
  Nutritionist: '507f1f77bcf86cd799439012',
  'Inventory Manager': '507f1f77bcf86cd799439013',
  'Kitchen Staff': '507f1f77bcf86cd799439014',
};

export function createTestToken(role = 'Administrator') {
  return signHs256Jwt(
    {
      sub: ROLE_IDS[role] || '507f1f77bcf86cd799439099',
      name: `Test ${role}`,
      email: `${role.toLowerCase().replace(/\s+/g, '.')}@test.local`,
      role,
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
