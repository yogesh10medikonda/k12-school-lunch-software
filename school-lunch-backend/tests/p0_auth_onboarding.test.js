import 'dotenv/config';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import app from '../src/app.js';
import { User } from '../src/modules/auth/user.model.js';
import { AuthCode } from '../src/modules/auth/authCode.model.js';
import { hashPassword } from '../src/modules/auth/password.util.js';
import { hashOtp } from '../src/modules/auth/otp.util.js';
import OnboardingRequest from '../src/modules/onboarding/onboarding.model.js';
import { ROLE_IDS, createTestToken, seedTestUsers } from './helpers/auth.js';

let mongod;
const savedSmtp = {};

beforeAll(async () => {
  for (const key of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM_EMAIL']) {
    savedSmtp[key] = process.env[key];
    process.env[key] = '';
  }
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
  for (const [key, val] of Object.entries(savedSmtp)) {
    if (val === undefined) delete process.env[key];
    else process.env[key] = val;
  }
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await seedTestUsers();
});

describe('P0 session revocation, OTP reset, and email verification', () => {
  it('immediately revokes active JWTs on deactivation and role change', async () => {
    const adminAuth = { Authorization: `Bearer ${createTestToken('Administrator')}` };
    const kitchenAuth = { Authorization: `Bearer ${createTestToken('Kitchen Staff')}` };

    expect((await request(app).get('/api/menus').set(kitchenAuth)).statusCode).toBe(200);

    const deactivate = await request(app)
      .patch(`/api/auth/users/${ROLE_IDS['Kitchen Staff']}`)
      .set(adminAuth)
      .send({ isActive: false });
    expect(deactivate.statusCode).toBe(200);

    expect((await request(app).get('/api/menus').set(kitchenAuth)).statusCode).toBe(401);

    const nutAuth = { Authorization: `Bearer ${createTestToken('Nutritionist')}` };
    expect((await request(app).get('/api/nutrition/food-items').set(nutAuth)).statusCode).toBe(200);

    const roleChange = await request(app)
      .patch(`/api/auth/users/${ROLE_IDS.Nutritionist}`)
      .set(adminAuth)
      .send({ role: 'Kitchen Staff' });
    expect(roleChange.statusCode).toBe(200);

    expect((await request(app).get('/api/nutrition/food-items').set(nutAuth)).statusCode).toBe(401);
  });

  it('returns a fresh token and revokes the old token on change-password', async () => {
    await User.create({
      name: 'Principal User',
      email: 'principal@school.test',
      passwordHash: await hashPassword('OldStrongPass#2026'),
      role: 'Administrator',
      isActive: true,
      emailVerified: true,
      tokenVersion: 0,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'principal@school.test', password: 'OldStrongPass#2026' });
    expect(loginRes.statusCode).toBe(200);
    const oldToken = loginRes.body.data.token;

    const changeRes = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${oldToken}`)
      .send({
        currentPassword: 'OldStrongPass#2026',
        newPassword: 'NewStrongPass#2026',
      });
    expect(changeRes.statusCode).toBe(200);
    const newToken = changeRes.body.data.token;
    expect(newToken).toBeTruthy();

    expect(
      (await request(app).get('/api/auth/me').set('Authorization', `Bearer ${oldToken}`)).statusCode
    ).toBe(401);
    expect(
      (await request(app).get('/api/auth/me').set('Authorization', `Bearer ${newToken}`)).statusCode
    ).toBe(200);
  });

  it('hashes reset OTPs, locks out after 5 wrong tries, and resets password once', async () => {
    const user = await User.create({
      name: 'Reset User',
      email: 'reset@school.test',
      passwordHash: await hashPassword('InitialPass#2026'),
      role: 'Nutritionist',
      isActive: true,
      emailVerified: false,
      tokenVersion: 0,
    });

    const unknownRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@school.test' });
    expect(unknownRes.statusCode).toBe(200);

    const reqRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'reset@school.test' });
    expect(reqRes.statusCode).toBe(200);

    const stored = await AuthCode.findOne({ userId: user._id, purpose: 'password_reset' }).select('+codeHash');
    expect(stored).toBeTruthy();
    expect(stored.codeHash).toMatch(/^[0-9a-f]{64}$/);

    // Lockout after 5 failed attempts
    await AuthCode.updateOne(
      { _id: stored._id },
      { $set: { codeHash: hashOtp('password_reset', user.email, '246810', process.env.JWT_SECRET) } }
    );
    for (let i = 0; i < 5; i += 1) {
      const bad = await request(app)
        .post('/api/auth/reset-password')
        .send({ email: user.email, code: '000000', newPassword: 'UpdatedPass#2026' });
      expect(bad.statusCode).toBe(400);
    }
    const afterLockout = await request(app)
      .post('/api/auth/reset-password')
      .send({ email: user.email, code: '246810', newPassword: 'UpdatedPass#2026' });
    expect(afterLockout.statusCode).toBe(400);

    // Fresh valid code works once, verifies email, and cannot be reused
    await AuthCode.create({
      userId: user._id,
      email: user.email,
      purpose: 'password_reset',
      codeHash: hashOtp('password_reset', user.email, '135790', process.env.JWT_SECRET),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });

    const resetOk = await request(app)
      .post('/api/auth/reset-password')
      .send({ email: user.email, code: '135790', newPassword: 'UpdatedPass#2026' });
    expect(resetOk.statusCode).toBe(200);

    const reuse = await request(app)
      .post('/api/auth/reset-password')
      .send({ email: user.email, code: '135790', newPassword: 'AnotherPass#2026' });
    expect(reuse.statusCode).toBe(400);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'UpdatedPass#2026' });
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.body.data.user.emailVerified).toBe(true);
  });

  it('returns 503 for send-verification-otp when SMTP is not configured', async () => {
    const user = await User.create({
      name: 'Unverified Admin',
      email: 'unverified@school.test',
      passwordHash: await hashPassword('VerifyPass#2026'),
      role: 'Administrator',
      isActive: true,
      emailVerified: false,
      tokenVersion: 0,
    });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'VerifyPass#2026' });

    const res = await request(app)
      .post('/api/auth/send-verification-otp')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);
    expect(res.statusCode).toBe(503);
  });
});

describe('P0 onboarding approval to login flow', () => {
  const sampleOnboarding = {
    schoolName: 'Sunrise Public School',
    country: 'India',
    schoolType: 'Private',
    gradeRange: 'K-12',
    approxStudents: 650,
    mealsPerDay: 'Lunch only',
    goals: ['Reduce food waste'],
    contactName: 'Priya Nair',
    email: 'priya@sunriseschool.test',
    phone: '+91 98480 99887',
    consent: true,
  };

  it('protects admin routes, approves request, provisions Administrator, and completes OTP setup', async () => {
    const createRes = await request(app)
      .post('/api/onboarding/requests')
      .send(sampleOnboarding);
    expect(createRes.statusCode).toBe(201);

    const doc = await OnboardingRequest.findOne({ email: sampleOnboarding.email }).lean();
    expect(doc).toBeTruthy();

    // Unauthenticated & Kitchen Staff blocked
    expect((await request(app).get('/api/onboarding/requests')).statusCode).toBe(401);
    const kitchenAuth = { Authorization: `Bearer ${createTestToken('Kitchen Staff')}` };
    expect((await request(app).get('/api/onboarding/requests').set(kitchenAuth)).statusCode).toBe(403);
    expect(
      (await request(app).post(`/api/onboarding/requests/${doc._id}/approve`).set(kitchenAuth)).statusCode
    ).toBe(403);

    const adminAuth = { Authorization: `Bearer ${createTestToken('Administrator')}` };
    const statusRes = await request(app)
      .patch(`/api/onboarding/requests/${doc._id}/status`)
      .set(adminAuth)
      .send({ status: 'Contacted' });
    expect(statusRes.statusCode).toBe(200);
    expect(statusRes.body.data.status).toBe('Contacted');

    const approveRes = await request(app)
      .post(`/api/onboarding/requests/${doc._id}/approve`)
      .set(adminAuth);
    expect(approveRes.statusCode).toBe(201);
    expect(approveRes.body.data.request.status).toBe('Approved');
    expect(approveRes.body.data.user.role).toBe('Administrator');
    expect(approveRes.body.data.emailSent).toBe(false);

    const createdUser = await User.findOne({ email: sampleOnboarding.email }).lean();
    expect(createdUser).toBeTruthy();
    expect(createdUser.emailVerified).toBe(false);

    const setupCode = await AuthCode.findOne({
      userId: createdUser._id,
      purpose: 'account_setup',
    }).select('+codeHash');
    expect(setupCode).toBeTruthy();
    expect(setupCode.codeHash).toMatch(/^[0-9a-f]{64}$/);

    // Complete setup using the account_setup code
    await AuthCode.updateOne(
      { _id: setupCode._id },
      { $set: { codeHash: hashOtp('account_setup', sampleOnboarding.email, '654321', process.env.JWT_SECRET) } }
    );

    const setPw = await request(app)
      .post('/api/auth/reset-password')
      .send({
        email: sampleOnboarding.email,
        code: '654321',
        newPassword: 'SchoolAdmin#2026',
      });
    expect(setPw.statusCode).toBe(200);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: sampleOnboarding.email, password: 'SchoolAdmin#2026' });
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.body.data.user.role).toBe('Administrator');
    expect(loginRes.body.data.user.emailVerified).toBe(true);
  });
});