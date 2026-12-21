import { Student } from './student.model.js';
import { getPagination, getMeta } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { applyTenantScope, toSchoolObjectId } from '../../utils/tenant.js';

// List projection excludes sensitive allergy/dietary data; those fields are
// returned only by the detail endpoint (GET /:id).
const LIST_FIELDS =
  'name studentId grade class mealEligibility status createdAt updatedAt';

export const createStudent = async (data, schoolId = null) => {
  const { schoolId: _ignored, ...safeData } = data;
  const tenantSchoolId = toSchoolObjectId(schoolId);
  const existing = await Student.findOne(
    applyTenantScope({ studentId: safeData.studentId }, tenantSchoolId)
  ).lean();
  if (existing) {
    throw new ApiError(
      409,
      `Student with studentId "${safeData.studentId}" already exists`
    );
  }
  const student = await Student.create({ ...safeData, schoolId: tenantSchoolId });
  return student.toObject ? student.toObject() : student;
};

export const listStudents = async (query, schoolId = null) => {
  const { page, limit, skip } = getPagination(query.page, query.limit);
  const filter = applyTenantScope({}, schoolId);

  if (query.search) {
    const regex = { $regex: query.search, $options: 'i' };
    filter.$or = [{ name: regex }, { studentId: regex }];
  }
  if (query.grade) filter.grade = query.grade;
  if (query.class) filter.class = query.class;
  if (query.status) filter.status = query.status;
  if (query.mealEligibility) filter.mealEligibility = query.mealEligibility;
  if (query.dietary)
    filter.dietaryRestrictions = query.dietary;

  const sort = {};
  if (query.sort) {
    const field = query.sort.startsWith('-') ? query.sort.slice(1) : query.sort;
    const order = query.sort.startsWith('-') ? -1 : 1;
    sort[field] = order;
  } else {
    sort.createdAt = -1;
  }

  const [students, total] = await Promise.all([
    Student.find(filter)
      .select(LIST_FIELDS)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Student.countDocuments(filter),
  ]);

  return { data: students, meta: getMeta(page, limit, total) };
};

export const getStudentById = async (id, schoolId = null) => {
  if (!/^[0-9a-fA-F]{24}$/.test(id)) throw new ApiError(400, 'Invalid student ID format');
  const student = await Student.findOne(applyTenantScope({ _id: id }, schoolId)).lean();
  if (!student) throw new ApiError(404, 'Student not found');
  return student;
};

export const updateStudent = async (id, data, schoolId = null) => {
  if (!/^[0-9a-fA-F]{24}$/.test(id)) throw new ApiError(400, 'Invalid student ID format');
  const { schoolId: _ignored, ...safeData } = data;
  const current = await Student.findOne(applyTenantScope({ _id: id }, schoolId)).lean();
  if (!current) throw new ApiError(404, 'Student not found');
  const effectiveSchoolId = current.schoolId ?? toSchoolObjectId(schoolId);
  if (safeData.studentId) {
    const existing = await Student.findOne(
      applyTenantScope({ studentId: safeData.studentId, _id: { $ne: id } }, effectiveSchoolId)
    ).lean();
    if (existing) {
      throw new ApiError(
        409,
        `Student with studentId "${safeData.studentId}" already exists`
      );
    }
  }
  const student = await Student.findOneAndUpdate(
    applyTenantScope({ _id: id }, schoolId),
    safeData,
    { returnDocument: 'after', runValidators: true }
  ).lean();
  if (!student) throw new ApiError(404, 'Student not found');
  return student;
};

export const deleteStudent = async (id, schoolId = null) => {
  if (!/^[0-9a-fA-F]{24}$/.test(id)) throw new ApiError(400, 'Invalid student ID format');
  const student = await Student.findOneAndDelete(applyTenantScope({ _id: id }, schoolId)).lean();
  if (!student) throw new ApiError(404, 'Student not found');
  return student;
};