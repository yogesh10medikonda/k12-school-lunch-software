// src/middleware/errorHandler.js
import { ApiError } from '../utils/ApiError.js';

/**
 * Centralized error handler.
 * Response envelope: { success: false, message, errors? }
 * Never logs request bodies, query strings, or stacks — student allergy/dietary
 * data must never appear in logs.
 */
export const errorHandler = (err, _req, res, _next) => {
  let statusCode = err instanceof ApiError ? err.statusCode : err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let errors = err.errors;

  if (err?.name === 'ZodError') {
    statusCode = 400;
    message = 'Validation error';
    errors = err.issues.map((i) => ({
      path: (i.path || []).join('.'),
      message: i.message,
    }));
  } else if (err?.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    message = 'Validation error';
    errors = Object.values(err.errors).map((e) => ({
      path: e.path,
      message: e.message,
    }));
  } else if (err?.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `A record with this ${field} already exists`;
    errors = [{ path: field, message: `${field} already exists` }];
  } else if (err?.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid ID format';
  }

  // Safe logging: status + message only
  console.error(`[${new Date().toISOString()}] ${statusCode} ${message}`);

  // Do not leak internal 5xx error details in production
  const publicMessage =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal Server Error'
      : message;

  const body = { success: false, message: publicMessage };
  if (errors && statusCode < 500) body.errors = errors;
  return res.status(statusCode).json(body);
};
