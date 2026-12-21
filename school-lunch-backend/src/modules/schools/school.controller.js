import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import { School, slugifySchoolName } from './school.model.js';
import { User } from '../auth/user.model.js';
import { ApiError } from '../../utils/ApiError.js';

const createSchoolBodySchema = z.object({
  name: z.string().trim().min(2).max(150),
  country: z.string().trim().min(2).max(100).default('India'),
  schoolType: z.enum(['Public', 'Private', 'Charter', 'Other']).default('Public'),
  gradeRange: z.enum(['K-5', '6-8', '9-12', 'K-8', 'K-12']).default('K-12'),
  approxStudents: z.number().int().min(1).max(100000).default(100),
  mealsPerDay: z
    .enum(['Lunch only', 'Breakfast and lunch', 'Breakfast, lunch and snacks'])
    .default('Lunch only'),
  goals: z.array(z.string().trim().min(1).max(100)).max(10).default([]),
  contactName: z.string().trim().max(100).optional(),
  contactEmail: z.string().trim().toLowerCase().email().max(200).optional(),
  contactPhone: z.string().trim().max(30).optional(),
});

const updateSchoolBodySchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  country: z.string().trim().min(2).max(100).optional(),
  schoolType: z.enum(['Public', 'Private', 'Charter', 'Other']).optional(),
  gradeRange: z.enum(['K-5', '6-8', '9-12', 'K-8', 'K-12']).optional(),
  approxStudents: z.number().int().min(1).max(100000).optional(),
  mealsPerDay: z
    .enum(['Lunch only', 'Breakfast and lunch', 'Breakfast, lunch and snacks'])
    .optional(),
  status: z.enum(['Active', 'Suspended']).optional(),
  contactName: z.string().trim().max(100).optional(),
  contactEmail: z.string().trim().toLowerCase().email().max(200).optional(),
  contactPhone: z.string().trim().max(30).optional(),
});

export async function generateUniqueSchoolSlug(name) {
  const base = slugifySchoolName(name);
  let candidate = base;
  const exists = await School.findOne({ slug: candidate }).select('_id').lean();
  if (!exists) return candidate;

  for (let i = 0; i < 5; i += 1) {
    candidate = `${base}-${crypto.randomBytes(3).toString('hex')}`;
    const taken = await School.findOne({ slug: candidate }).select('_id').lean();
    if (!taken) return candidate;
  }
  return `${base}-${Date.now()}`;
}

export async function getMySchool(req, res, next) {
  try {
    if (!req.schoolId) {
      return res.json({ success: true, data: null });
    }
    const school = await School.findById(req.schoolId).lean();
    return res.json({ success: true, data: school || null });
  } catch (err) {
    return next(err);
  }
}

export async function listSchools(_req, res, next) {
  try {
    const schools = await School.find().sort({ createdAt: -1 }).lean();
    const counts = await User.aggregate([
      { $match: { schoolId: { $ne: null } } },
      {
        $group: {
          _id: '$schoolId',
          userCount: { $sum: 1 },
          activeUserCount: { $sum: { $cond: ['$isActive', 1, 0] } },
        },
      },
    ]);

    const countMap = new Map(
      counts.map((c) => [String(c._id), { userCount: c.userCount, activeUserCount: c.activeUserCount }])
    );

    const data = schools.map((s) => ({
      ...s,
      userCount: countMap.get(String(s._id))?.userCount ?? 0,
      activeUserCount: countMap.get(String(s._id))?.activeUserCount ?? 0,
    }));

    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function getSchoolById(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new ApiError(400, 'Invalid school ID');
    }
    const school = await School.findById(req.params.id).lean();
    if (!school) {
      throw new ApiError(404, 'School not found');
    }
    const userCount = await User.countDocuments({ schoolId: school._id });
    return res.json({ success: true, data: { ...school, userCount } });
  } catch (err) {
    return next(err);
  }
}

export async function createSchool(req, res, next) {
  try {
    const parsed = createSchoolBodySchema.parse(req.body || {});
    const slug = await generateUniqueSchoolSlug(parsed.name);
    const school = await School.create({
      ...parsed,
      slug,
      status: 'Active',
    });
    return res.status(201).json({
      success: true,
      message: 'School created',
      data: school,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateSchool(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new ApiError(400, 'Invalid school ID');
    }
    const parsed = updateSchoolBodySchema.parse(req.body || {});
    const updated = await School.findByIdAndUpdate(
      req.params.id,
      { $set: parsed },
      { returnDocument: 'after', runValidators: true }
    ).lean();

    if (!updated) {
      throw new ApiError(404, 'School not found');
    }

    return res.json({
      success: true,
      message:
        parsed.status === 'Suspended'
          ? 'School workspace suspended'
          : parsed.status === 'Active'
          ? 'School workspace activated'
          : 'School updated',
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}