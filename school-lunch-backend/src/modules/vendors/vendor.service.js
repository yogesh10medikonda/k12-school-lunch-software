import { Vendor } from './vendor.model.js';
import { VendorIngredient } from './vendorIngredient.model.js';
import { getPagination, getMeta } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { applyTenantScope, toSchoolObjectId } from '../../utils/tenant.js';

export const createVendor = async (data, schoolId = null) => {
  const { schoolId: _ignored, ...safeData } = data;
  const tenantSchoolId = toSchoolObjectId(schoolId);
  const existing = await Vendor.findOne(
    applyTenantScope({ name: safeData.name }, tenantSchoolId)
  ).lean();
  if (existing) {
    throw new ApiError(409, `Vendor "${safeData.name}" already exists`);
  }
  const vendor = await Vendor.create({ ...safeData, schoolId: tenantSchoolId });
  return vendor.toObject ? vendor.toObject() : vendor;
};

export const listVendors = async (query, schoolId = null) => {
  const { page, limit, skip } = getPagination(query.page, query.limit);
  const filter = applyTenantScope({}, schoolId);

  if (query.search) {
    const regex = { $regex: query.search, $options: 'i' };
    filter.$or = [{ name: regex }, { contactPerson: regex }];
  }
  if (query.status) filter.status = query.status;

  const sort = {};
  if (query.sort) {
    const field = query.sort.startsWith('-') ? query.sort.slice(1) : query.sort;
    const order = query.sort.startsWith('-') ? -1 : 1;
    sort[field] = order;
  } else {
    sort.createdAt = -1;
  }

  const [vendors, total] = await Promise.all([
    Vendor.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Vendor.countDocuments(filter),
  ]);

  return { data: vendors, meta: getMeta(page, limit, total) };
};

export const getVendorById = async (id, schoolId = null) => {
  if (!/^[0-9a-fA-F]{24}$/.test(id)) throw new ApiError(400, 'Invalid vendor ID format');
  const vendor = await Vendor.findOne(applyTenantScope({ _id: id }, schoolId)).lean();
  if (!vendor) throw new ApiError(404, 'Vendor not found');
  return vendor;
};

export const updateVendor = async (id, data, schoolId = null) => {
  if (!/^[0-9a-fA-F]{24}$/.test(id)) throw new ApiError(400, 'Invalid vendor ID format');
  const { schoolId: _ignored, ...safeData } = data;
  const current = await Vendor.findOne(applyTenantScope({ _id: id }, schoolId)).lean();
  if (!current) throw new ApiError(404, 'Vendor not found');
  const effectiveSchoolId = current.schoolId ?? toSchoolObjectId(schoolId);
  if (safeData.name) {
    const existing = await Vendor.findOne(
      applyTenantScope({ name: safeData.name, _id: { $ne: id } }, effectiveSchoolId)
    ).lean();
    if (existing) {
      throw new ApiError(409, `Vendor "${safeData.name}" already exists`);
    }
  }
  const vendor = await Vendor.findOneAndUpdate(
    applyTenantScope({ _id: id }, schoolId),
    safeData,
    { returnDocument: 'after', runValidators: true }
  ).lean();
  if (!vendor) throw new ApiError(404, 'Vendor not found');
  return vendor;
};

export const deleteVendor = async (id, schoolId = null) => {
  if (!/^[0-9a-fA-F]{24}$/.test(id)) throw new ApiError(400, 'Invalid vendor ID format');
  // Confirm the vendor exists before deleting.
  const vendor = await Vendor.findOne(applyTenantScope({ _id: id }, schoolId)).lean();
  if (!vendor) throw new ApiError(404, 'Vendor not found');
  // Never leave orphaned price-catalog rows behind.
  const effectiveSchoolId = vendor.schoolId ?? toSchoolObjectId(schoolId);
  const ingredientCount = await VendorIngredient.countDocuments(
    applyTenantScope({ vendor: id }, effectiveSchoolId)
  );
  if (ingredientCount > 0) {
    throw new ApiError(
      409,
      'Cannot delete vendor with existing ingredient price records. Remove them first.'
    );
  }
  await Vendor.findOneAndDelete(applyTenantScope({ _id: id }, schoolId));
  return vendor;
};

/* -------- VendorIngredient (price catalog) -------- */

export const upsertVendorIngredient = async (data, schoolId = null) => {
  const vendor = await Vendor.findOne(applyTenantScope({ _id: data.vendor }, schoolId))
    .select('_id schoolId')
    .lean();
  if (!vendor) throw new ApiError(404, 'Vendor not found');

  const effectiveSchoolId = vendor.schoolId ?? toSchoolObjectId(schoolId);
  const record = await VendorIngredient.findOneAndUpdate(
    { schoolId: effectiveSchoolId, vendor: data.vendor, ingredient: data.ingredient },
    {
      $set: { price: data.price, unit: data.unit },
      $setOnInsert: { schoolId: effectiveSchoolId },
    },
    { upsert: true, returnDocument: 'after', runValidators: true }
  ).lean();
  return record;
};

export const listVendorIngredients = async (vendorId, schoolId = null) => {
  if (!/^[0-9a-fA-F]{24}$/.test(vendorId)) throw new ApiError(400, 'Invalid vendor ID format');
  const vendor = await Vendor.findOne(applyTenantScope({ _id: vendorId }, schoolId))
    .select('_id schoolId')
    .lean();
  if (!vendor) throw new ApiError(404, 'Vendor not found');
  const effectiveSchoolId = vendor.schoolId ?? toSchoolObjectId(schoolId);
  return VendorIngredient.find(applyTenantScope({ vendor: vendorId }, effectiveSchoolId))
    .sort({ ingredient: 1 })
    .lean();
};

export const deleteVendorIngredient = async (ingredientId, schoolId = null) => {
  if (!/^[0-9a-fA-F]{24}$/.test(ingredientId)) throw new ApiError(400, 'Invalid ingredient price ID format');
  const record = await VendorIngredient.findOneAndDelete(
    applyTenantScope({ _id: ingredientId }, schoolId)
  ).lean();
  if (!record) throw new ApiError(404, 'Vendor ingredient price not found');
  return record;
};