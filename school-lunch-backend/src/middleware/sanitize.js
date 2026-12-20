// src/middleware/sanitize.js
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const clean = (obj, seen = new WeakSet()) => {
  if (!obj || typeof obj !== 'object') return;
  if (seen.has(obj)) return;
  seen.add(obj);

  for (const key of Object.keys(obj)) {
    if (DANGEROUS_KEYS.has(key) || key.startsWith('$') || key.includes('.')) {
      delete obj[key];
    } else {
      clean(obj[key], seen);
    }
  }
};

export const sanitize = (req, _res, next) => {
  clean(req.body);
  clean(req.params);
  next();
};
