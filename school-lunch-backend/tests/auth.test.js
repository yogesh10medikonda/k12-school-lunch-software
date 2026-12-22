import 'dotenv/config';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import app from '../src/app.js';
import { User } from '../src/modules/auth/user.model.js';
import { hashPassword } from '../src/modules/auth/password.util.js';
import { createTestToken, seedTestUsers } from './helpers/auth.js';

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await seedTestUsers();
});

function signWithoutExp(payload) {
  const h = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const s = crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${h}.${p}`).digest('base64url');
  return `${h}.${p}.${s}`;
}

function signExpired(payload) {
  const h = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const p = Buffer.from(
    JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) - 60 })
  ).toString('base64url');
  const s = crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${h}.${p}`).digest('base64url');
  return `${h}.${p}.${s}`;
}

describe('Authentication & JWT hardening', () => {
  it('rejects unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/students');
    expect(res.statusCode).toBe(401);
  });

  it('keeps public CMS routes accessible without auth', async () => {
    const res = await request(app).get('/api/cms/public/services');
    expect(res.statusCode).toBe(200);
  });

  it('rejects a validly signed JWT missing exp', async () => {
    const token = signWithoutExp({ sub: '507f1f77bcf86cd799439011', role: 'Administrator' });
    const res = await request(app).get('/api/students').set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(401);
  });

  it('rejects an expired JWT', async () => {
    const token = signExpired({ sub: '507f1f77bcf86cd799439011', role: 'Administrator' });
    const res = await request(app).get('/api/students').set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(401);
  });

  it('logs in with scrypt password verification and returns a usable JWT without passwordHash', async () => {
    const passwordHash = await hashPassword('Strong$Pass.2026!');
    await User.create({
      name: 'School Admin',
      email: 'admin@school.test',
      passwordHash,
      role: 'Administrator',
      isActive: true,
    });

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@school.test', password: 'wrong-password' });
    expect(bad.statusCode).toBe(401);

    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@school.test', password: 'Strong$Pass.2026!' });
    expect(ok.statusCode).toBe(200);
    expect(ok.body.data.token).toBeTruthy();
    expect(ok.body.data.user.passwordHash).toBeUndefined();

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${ok.body.data.token}`);
    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.data.email).toBe('admin@school.test');
    expect(meRes.body.data.role).toBe('Administrator');
  });

  it('blocks deactivated accounts from logging in', async () => {
    const passwordHash = await hashPassword('Strong$Pass.2026!');
    await User.create({
      name: 'Inactive Staff',
      email: 'inactive@school.test',
      passwordHash,
      role: 'Kitchen Staff',
      isActive: false,
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'inactive@school.test', password: 'Strong$Pass.2026!' });
    expect(res.statusCode).toBe(403);
  });
});

describe('RBAC least-privilege guards', () => {
  it('enforces Kitchen Staff boundaries', async () => {
    const t = createTestToken('Kitchen Staff');
    const auth = { Authorization: `Bearer ${t}` };

    expect((await request(app).get('/api/students').set(auth)).statusCode).toBe(403);
    expect((await request(app).get('/api/purchase-orders').set(auth)).statusCode).toBe(403);
    expect((await request(app).get('/api/vendors').set(auth)).statusCode).toBe(403);
    expect((await request(app).get('/api/reports/summary').set(auth)).statusCode).toBe(403);
    expect((await request(app).get('/api/auth/users').set(auth)).statusCode).toBe(403);
    expect((await request(app).get('/api/cms/admin/pages').set(auth)).statusCode).toBe(403);
    expect((await request(app).get('/api/feedback').set(auth)).statusCode).toBe(403);
    expect((await request(app).get('/api/analytics/admin-summary').set(auth)).statusCode).toBe(403);
    expect((await request(app).post('/api/menus').set(auth).send({})).statusCode).toBe(403);
    expect(
      (await request(app).delete('/api/food-waste/507f1f77bcf86cd799439011').set(auth)).statusCode
    ).toBe(403);
    expect((await request(app).get('/api/menus').set(auth)).statusCode).toBe(200);
    expect((await request(app).get('/api/food-waste').set(auth)).statusCode).toBe(200);
  });

  it('enforces Nutritionist and Inventory Manager boundaries', async () => {
    const nutAuth = { Authorization: `Bearer ${createTestToken('Nutritionist')}` };
    expect((await request(app).get('/api/students').set(nutAuth)).statusCode).toBe(403);
    expect((await request(app).get('/api/inventory').set(nutAuth)).statusCode).toBe(403);
    expect((await request(app).get('/api/vendors').set(nutAuth)).statusCode).toBe(403);
    expect((await request(app).get('/api/purchase-orders').set(nutAuth)).statusCode).toBe(403);
    expect((await request(app).get('/api/nutrition/food-items').set(nutAuth)).statusCode).toBe(200);

    const invAuth = { Authorization: `Bearer ${createTestToken('Inventory Manager')}` };
    expect((await request(app).get('/api/students').set(invAuth)).statusCode).toBe(403);
    expect((await request(app).get('/api/nutrition/food-items').set(invAuth)).statusCode).toBe(403);
    expect((await request(app).get('/api/food-waste').set(invAuth)).statusCode).toBe(403);
    expect((await request(app).post('/api/menus').set(invAuth).send({})).statusCode).toBe(403);
    expect((await request(app).get('/api/purchase-orders').set(invAuth)).statusCode).toBe(200);
  });

  it('allows Administrator on admin endpoints including CMS and monitoring', async () => {
    const adminAuth = { Authorization: `Bearer ${createTestToken('Administrator')}` };
    expect((await request(app).get('/api/students').set(adminAuth)).statusCode).toBe(200);
    expect((await request(app).get('/api/cms/admin/pages').set(adminAuth)).statusCode).toBe(200);
    expect((await request(app).get('/api/feedback').set({ Authorization: `Bearer ${createTestToken('Super Admin')}` })).statusCode).toBe(200);
    expect((await request(app).get('/api/analytics/admin-summary').set({ Authorization: `Bearer ${createTestToken('Super Admin')}` })).statusCode).toBe(200);
  });
});
