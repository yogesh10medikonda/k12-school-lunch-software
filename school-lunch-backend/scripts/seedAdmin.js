import 'dotenv/config';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/modules/auth/user.model.js';
import { hashPassword } from '../src/modules/auth/password.util.js';

const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';
const name = (process.env.ADMIN_NAME || 'System Administrator').trim();
const resetPassword = process.argv.includes('--reset-password');

if (!email || !email.includes('@')) {
  console.error('Set ADMIN_EMAIL to a valid email address before running seedAdmin.js.');
  process.exit(1);
}
if (password.length < 12) {
  console.error('Set ADMIN_PASSWORD (at least 12 characters) before running seedAdmin.js.');
  process.exit(1);
}

try {
  await connectDB();
  const existing = await User.findOne({ email });
  if (existing) {
    if (!resetPassword) {
      console.log(`Admin user already exists: ${email} (pass --reset-password to rotate password)`);
    } else {
      existing.passwordHash = await hashPassword(password);
      existing.role = 'Administrator';
      existing.isActive = true;
      existing.emailVerified = true;
      existing.emailVerifiedAt = existing.emailVerifiedAt || new Date();
      existing.tokenVersion = (existing.tokenVersion ?? 0) + 1;
      await existing.save();
      console.log(`Updated password and ensured Administrator access for: ${email}`);
    }
  } else {
    const passwordHash = await hashPassword(password);
    await User.create({
      name,
      email,
      passwordHash,
      role: 'Administrator',
      isActive: true,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      tokenVersion: 0,
    });
    console.log(`Created Administrator user: ${email}`);
  }
} finally {
  await disconnectDB();
}