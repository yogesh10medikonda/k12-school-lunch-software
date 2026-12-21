import mongoose from 'mongoose';
import { ApiError } from './ApiError.js';

export function toSchoolObjectId(schoolId) {
  if (!schoolId) return null;
  if (schoolId instanceof mongoose.Types.ObjectId) return schoolId;
  if (!mongoose.isValidObjectId(schoolId)) {
    throw new ApiError(400, 'Invalid school ID');
  }
  return new mongoose.Types.ObjectId(String(schoolId));
}

export function resolveSchoolId(req, { required = false } = {}) {
  if (req?.schoolId) {
    return String(toSchoolObjectId(req.schoolId));
  }

  if (!req?.isSuperAdmin) {
    throw new ApiError(403, 'Your account is not assigned to a school workspace');
  }

  if (required) {
    throw new ApiError(400, 'Select a school first (X-School-Id header is required)');
  }

  return null;
}

export function buildTenantFilter(req, baseFilter = {}) {
  const schoolId = resolveSchoolId(req, { required: false });
  if (!schoolId) {
    return { ...baseFilter };
  }
  return { ...baseFilter, schoolId: toSchoolObjectId(schoolId) };
}

export function applyTenantScope(filter, schoolId) {
  if (!schoolId) {
    return { ...filter };
  }
  return { ...filter, schoolId: toSchoolObjectId(schoolId) };
}

export function assertSameSchool(doc, req, resourceName = 'Record') {
  if (!doc) {
    throw new ApiError(404, `${resourceName} not found`);
  }

  const expected = resolveSchoolId(req, { required: false });
  if (expected && (!doc.schoolId || String(doc.schoolId) !== expected)) {
    throw new ApiError(404, `${resourceName} not found`);
  }

  return doc;
}

export function getWriteSchoolId(req, { required = true } = {}) {
  return resolveSchoolId(req, { required });
}
