
import 'dotenv/config';

import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';

import { env } from './config/env.js';
import { authenticate } from './middleware/auth.js';
import { sanitize } from './middleware/sanitize.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

// Route imports
import onboardingRoutes from './modules/onboarding/onboarding.routes.js';
import studentRoutes from './modules/students/student.routes.js';
import vendorRoutes from './modules/vendors/vendor.routes.js';
import inventoryRoutes from './modules/inventory/inventory.routes.js';
import nutritionRoutes from './modules/nutrition/nutrition.routes.js';
import menuRoutes from './modules/menus/menu.routes.js';
import foodWasteRoutes from './modules/food-waste/foodWaste.routes.js';
import purchaseOrderRoutes from './modules/purchase-orders/purchaseOrder.routes.js';
import reportRoutes from './modules/reports/report.routes.js';
import aiRoutes from './modules/ai/ai.routes.js';
import cmsRoutes from './modules/cms/cms.routes.js';

const app = express();

// Trust the Render proxy
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration
const defaultOrigins = [
  'https://www.nutrikitchen.cv',
  'https://nutrikitchen.cv',
  'https://k12-school-lunch-vercel.vercel.app',
  'http://localhost:3000',
];

const envOrigins = (env.FRONTEND_ORIGIN || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

const allowedOrigins = [...new Set([...defaultOrigins, ...envOrigins])];

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

// API Rate Limiting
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

app.use(apiLimiter);

// Request parsing
app.use(express.json());
app.use(sanitize);
app.use(morgan('dev'));

// Root route (Render health checks)
app.get('/', (_req, res) => {
  return res.json({
    success: true,
    message: 'K-12 School Lunch API is running',
  });
});

// Health check
app.get('/api/health', (_req, res) => {
  return res.json({
    success: true,
    message: 'Server healthy',
  });
});

// Public onboarding route
app.use('/api/onboarding', onboardingRoutes);

// Public + Admin CMS routes
// Public endpoints remain accessible without login.
// Admin authentication is enforced inside cms.routes.js.
app.use('/api/cms', cmsRoutes);

// Protected application routes
app.use('/api/students', authenticate, studentRoutes);
app.use('/api/vendors', authenticate, vendorRoutes);
app.use('/api/inventory', authenticate, inventoryRoutes);
app.use('/api/nutrition', authenticate, nutritionRoutes);
app.use('/api/menus', authenticate, menuRoutes);
app.use('/api/food-waste', authenticate, foodWasteRoutes);
app.use('/api/purchase-orders', authenticate, purchaseOrderRoutes);
app.use('/api/reports', authenticate, reportRoutes);

// AI routes
app.use('/api/ai', authenticate, aiRoutes);

// 404 handler
app.use(notFound);

// Central error handler (must be last)
app.use(errorHandler);

export default app;
