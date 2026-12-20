// src/models/analyticsEvent.model.js
import mongoose from 'mongoose';

const analyticsEventSchema = new mongoose.Schema(
  {
    eventName: {
      type: String,
      required: true,
      enum: [
        'cta_click',
        'contact_submit',
        'sign_up',
        'login',
        'first_menu_created',
        'sample_data_loaded',
        'feedback_submitted',
      ],
      index: true,
    },
    source: { type: String, default: 'direct', trim: true, maxlength: 80 },
    utmMedium: { type: String, trim: true, maxlength: 80 },
    utmCampaign: { type: String, trim: true, maxlength: 120 },
    role: { type: String, trim: true, maxlength: 40 },
    path: { type: String, trim: true, maxlength: 200 },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

analyticsEventSchema.index({ createdAt: -1, eventName: 1 });

export const AnalyticsEvent =
  mongoose.models.AnalyticsEvent ||
  mongoose.model('AnalyticsEvent', analyticsEventSchema);
