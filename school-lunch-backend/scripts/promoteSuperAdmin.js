import 'dotenv/config';
import mongoose from 'mongoose';
import { User } from '../src/modules/auth/user.model.js';

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return null;
  return process.argv[idx + 1] || null;
}

async function run() {
  const email = (getArg('--email') || 'care@nutrikitchen.cv').trim().toLowerCase();
  const apply = process.argv.includes('--apply');

  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not set.');
  }

  await mongoose.connect(process.env.MONGODB_URI);

  const user = await User.findOne({ email }).lean();
  if (!user) {
    throw new Error(`No user found with email: ${email}`);
  }

  console.log('Found user:', {
    id: String(user._id),
    email: user.email,
    currentRole: user.role,
    currentSchoolId: user.schoolId ? String(user.schoolId) : null,
    isActive: user.isActive,
    tokenVersion: user.tokenVersion ?? 0,
  });

  if (!apply) {
    console.log('\nDRY RUN — nothing changed. Re-run with --apply to promote to Super Admin.');
    return;
  }

  const updated = await User.findByIdAndUpdate(
    user._id,
    {
      $set: {
        role: 'Super Admin',
        schoolId: null,
        isActive: true,
      },
      $inc: { tokenVersion: 1 },
    },
    { returnDocument: 'after' }
  ).lean();

  console.log('\nPromoted to Super Admin:', {
    id: String(updated._id),
    email: updated.email,
    role: updated.role,
    schoolId: updated.schoolId,
    tokenVersion: updated.tokenVersion,
  });
  console.log('Note: Sign out and sign back in to issue a fresh Super Admin JWT.');
}

run()
  .catch((err) => {
    console.error('promoteSuperAdmin failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.connection.close().catch(() => {});
  });