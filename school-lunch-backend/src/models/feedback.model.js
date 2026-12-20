// src/models/feedback.model.js
import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: ['bug', 'feature', 'usability', 'general'],
      default: 'general',
    },
    rating: { type: Number, min: 1, max: 5, required: true },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    pagePath: { type: String, trim: true, maxlength: 200 },
    role: { type: String, trim: true, maxlength: 40 },
    status: {
      type: String,
      enum: ['new', 'reviewed', 'resolved'],
      default: 'new',
      index: true,
    },
  },
  { timestamps: true }
);

export const Feedback =
  mongoose.models.Feedback || mongoose.model('Feedback', feedbackSchema);
