import mongoose from 'mongoose';

const schoolSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 180,
    },
    country: {
      type: String,
      trim: true,
      maxlength: 100,
      default: 'India',
    },
    schoolType: {
      type: String,
      enum: ['Public', 'Private', 'Charter', 'Other'],
      default: 'Public',
    },
    gradeRange: {
      type: String,
      enum: ['K-5', '6-8', '9-12', 'K-8', 'K-12'],
      default: 'K-12',
    },
    approxStudents: {
      type: Number,
      min: 1,
      default: 100,
    },
    mealsPerDay: {
      type: String,
      enum: ['Lunch only', 'Breakfast and lunch', 'Breakfast, lunch and snacks'],
      default: 'Lunch only',
    },
    goals: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['Active', 'Suspended'],
      default: 'Active',
      index: true,
    },
    contactName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    contactEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 200,
      default: '',
    },
    contactPhone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: '',
    },
    onboardingRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OnboardingRequest',
      default: null,
    },
    primaryAdminUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

export function slugifySchoolName(name) {
  const base = String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return base || 'school';
}

export const School =
  mongoose.models.School || mongoose.model('School', schoolSchema);

export default School;