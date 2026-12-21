import mongoose from 'mongoose';

const authCodeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    purpose: {
      type: String,
      required: true,
      enum: ['password_reset', 'email_verify', 'account_setup'],
    },
    codeHash: {
      type: String,
      required: true,
      select: false,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    consumedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

authCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
authCodeSchema.index({ userId: 1, purpose: 1, consumedAt: 1, createdAt: -1 });

export const AuthCode =
  mongoose.models.AuthCode || mongoose.model('AuthCode', authCodeSchema);
export default AuthCode;