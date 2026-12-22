import 'dotenv/config';

import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';

import { env } from './config/env.js';
import { ApiError } from './utils/ApiError.js';
import { authenticate, permit } from './middleware/auth.js';
import { sanitize } from './middleware/sanitize.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

import onboardingRoutes from './modules/onboarding/onboarding.routes.js';
import schoolRoutes from './modules/schools/school.routes.js';
import studentRoutes from './modules/students/student.routes.js';
import vendorRoutes from './modules/vendors/vendor.routes.js';
import inventoryRoutes from './modules/inventory/inventory.routes.js';
import nutritionRoutes from './modules/nutrition/nutrition.routes.js';
import menuRoutes from './modules/menus/menu.routes.js';
import foodWasteRoutes from './modules/food-waste/foodWaste.routes.js';
import purchaseOrderRoutes from './modules/purchase-orders/purchaseOrder.routes.js';
import reportRoutes from './modules/reports/report.routes.js';
import aiRoutes from './modules/ai/ai.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import cmsRoutes from './modules/cms/cms.routes.js';
import { publicMonitoringRouter, adminMonitoringRouter } from './routes/monitoring.routes.js';

const app = express();

app.set('trust proxy', 1);
app.use(helmet());

const defaultOrigins = [
  'https://www.nutrikitchen.cv',
  'https://nutrikitchen.cv',
  'https://k12-school-lunch-vercel.vercel.app',
  ...(env.NODE_ENV === 'production' ? [] : ['http://localhost:3000']),
];

const envOrigins = (env.FRONTEND_ORIGIN || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

const allowedOrigins = [...new Set([...defaultOrigins, ...envOrigins])];

const vercelPreviewRegex = /^https:\/\/k12-school-lunch-vercel-[a-z0-9-]+-medikonda\.vercel\.app$/i;

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || vercelPreviewRegex.test(origin)) {
      return callback(null, true);
    }
    return callback(new ApiError(403, 'Origin not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-School-Id'],
  credentials: true,
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 2000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again shortly.',
  },
  skip: () => process.env.NODE_ENV === 'test',
});

const publicWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many submissions from this IP. Please wait a few minutes.',
  },
  skip: () => process.env.NODE_ENV === 'test',
});

app.use(apiLimiter);
app.use(express.json({ limit: '1mb' }));
app.use(sanitize);
app.use(
  env.NODE_ENV === 'production'
    ? morgan(':method :status :response-time ms')
    : morgan('dev')
);

app.get('/', (_req, res) => {
  return res.json({
    success: true,
    message: 'K-12 School Lunch API is running',
  });
});

app.get('/api/health', (_req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  return res.status(dbConnected ? 200 : 503).json({
    success: dbConnected,
    data: {
      status: dbConnected ? 'ok' : 'degraded',
      dbConnected,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

app.use('/api/onboarding', publicWriteLimiter, onboardingRoutes);

app.post('/api/events', publicWriteLimiter);
app.post('/api/feedback', publicWriteLimiter);
app.get('/api/feedback', authenticate, permit('Super Admin'));
app.patch('/api/feedback/:id', authenticate, permit('Super Admin'));
app.get('/api/analytics/admin-summary', authenticate, permit('Super Admin'));

app.use('/api', publicMonitoringRouter);
app.use('/api', adminMonitoringRouter);

app.use('/api/auth', authRoutes);

app.post('/api/cms/public/contact', publicWriteLimiter);
app.post('/api/cms/public/careers/:jobId/apply', publicWriteLimiter);
app.use('/api/cms', cmsRoutes);

app.use('/api/schools', authenticate, schoolRoutes);
app.use('/api/students', authenticate, studentRoutes);
app.use('/api/vendors', authenticate, vendorRoutes);
app.use('/api/inventory', authenticate, inventoryRoutes);
app.use('/api/nutrition', authenticate, nutritionRoutes);
app.use('/api/menus', authenticate, menuRoutes);
app.use('/api/food-waste', authenticate, foodWasteRoutes);
app.use('/api/purchase-orders', authenticate, purchaseOrderRoutes);
app.use('/api/reports', authenticate, reportRoutes);
app.use('/api/ai', authenticate, aiRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;