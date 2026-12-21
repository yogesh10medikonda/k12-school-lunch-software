// school-lunch-backend/src/routes/monitoring.routes.js
import { Router } from 'express';
import mongoose from 'mongoose';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { AnalyticsEvent } from '../models/analyticsEvent.model.js';
import { Feedback } from '../models/feedback.model.js';
import { authenticate, permit } from '../middleware/auth.js';

const ALLOWED_EVENTS = new Set([
  'cta_click',
  'contact_submit',
  'sign_up',
  'login',
  'first_menu_created',
  'sample_data_loaded',
  'feedback_submitted',
]);

const ALLOWED_CATEGORIES = new Set(['bug', 'feature', 'usability', 'general']);
const ALLOWED_STATUSES = new Set(['new', 'reviewed', 'resolved']);

function sanitizeMeta(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  for (const [key, val] of Object.entries(raw).slice(0, 10)) {
    if (!key || key.startsWith('$') || key.includes('.') || key.length > 40) {
      continue;
    }
    if (typeof val === 'string') clean[key] = val.slice(0, 120);
    else if (typeof val === 'number' && Number.isFinite(val)) clean[key] = val;
    else if (typeof val === 'boolean') clean[key] = val;
  }
  return clean;
}

function cleanString(val, maxLen) {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : undefined;
}

export const publicMonitoringRouter = Router();
export const adminMonitoringRouter = Router();

// Public product & conversion events
publicMonitoringRouter.post(
  '/events',
  asyncHandler(async (req, res) => {
    const { eventName, source, utmMedium, utmCampaign, role, path, meta } =
      req.body || {};

    if (!ALLOWED_EVENTS.has(eventName)) {
      throw new ApiError(400, 'Invalid event name');
    }

    const event = await AnalyticsEvent.create({
      eventName,
      source: cleanString(source, 80) || 'direct',
      utmMedium: cleanString(utmMedium, 80),
      utmCampaign: cleanString(utmCampaign, 120),
      role: cleanString(role, 40),
      path: cleanString(path, 200),
      meta: sanitizeMeta(meta),
    });

    res.status(201).json({ success: true, data: { id: event._id } });
  })
);

// Public customer feedback submission
publicMonitoringRouter.post(
  '/feedback',
  asyncHandler(async (req, res) => {
    const { category, rating, message, pagePath, role } = req.body || {};
    const parsedRating = Number(rating);
    const trimmedMessage = cleanString(message, 1000);

    if (!ALLOWED_CATEGORIES.has(category)) {
      throw new ApiError(400, 'Invalid feedback category');
    }
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      throw new ApiError(400, 'Rating must be an integer between 1 and 5');
    }
    if (!trimmedMessage || trimmedMessage.length < 5) {
      throw new ApiError(400, 'Message must be at least 5 characters');
    }

    const doc = await Feedback.create({
      category,
      rating: parsedRating,
      message: trimmedMessage,
      pagePath: cleanString(pagePath, 200),
      role: cleanString(role, 40),
    });

    res.status(201).json({ success: true, data: doc });
  })
);

// Admin-only feedback list
adminMonitoringRouter.get(
  '/feedback',
  authenticate,
  permit('Administrator'),
  asyncHandler(async (_req, res) => {
    const items = await Feedback.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, data: items });
  })
);

// Admin-only feedback triage
adminMonitoringRouter.patch(
  '/feedback/:id',
  authenticate,
  permit('Administrator'),
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new ApiError(400, 'Invalid feedback ID');
    }

    const { status } = req.body || {};
    if (!ALLOWED_STATUSES.has(status)) {
      throw new ApiError(400, 'Invalid status');
    }

    const updated = await Feedback.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).lean();

    if (!updated) {
      throw new ApiError(404, 'Feedback not found');
    }

    res.json({ success: true, data: updated });
  })
);

// Admin-only summary & daily acquisition (IST)
adminMonitoringRouter.get(
  '/analytics/admin-summary',
  authenticate,
  permit('Administrator'),
  asyncHandler(async (req, res) => {
    const rawDays = Number.parseInt(String(req.query.days ?? '30'), 10);
    const days = Number.isFinite(rawDays)
      ? Math.min(Math.max(rawDays, 1), 90)
      : 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [totalsByEvent, dailyAcquisition, topSources, openFeedback] =
      await Promise.all([
        AnalyticsEvent.aggregate([
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: '$eventName', count: { $sum: 1 } } },
        ]),
        AnalyticsEvent.aggregate([
          {
            $match: {
              createdAt: { $gte: since },
              eventName: { $in: ['sign_up', 'contact_submit'] },
            },
          },
          {
            $group: {
              _id: {
                day: {
                  $dateToString: {
                    format: '%Y-%m-%d',
                    date: '$createdAt',
                    timezone: 'Asia/Kolkata',
                  },
                },
                eventName: '$eventName',
              },
              count: { $sum: 1 },
            },
          },
          { $sort: { '_id.day': 1 } },
        ]),
        AnalyticsEvent.aggregate([
          {
            $match: {
              createdAt: { $gte: since },
              eventName: 'sign_up',
            },
          },
          { $group: { _id: '$source', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 10 },
        ]),
        Feedback.countDocuments({ status: 'new' }),
      ]);

    res.json({
      success: true,
      data: {
        windowDays: days,
        totalsByEvent,
        dailyAcquisition,
        topSources,
        openFeedback,
      },
    });
  })
);
