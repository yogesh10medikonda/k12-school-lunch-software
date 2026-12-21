import mongoose from 'mongoose';

export const PO_STATUSES = ['Draft', 'Pending', 'Ordered', 'Received', 'Cancelled'];

const poItemSchema = new mongoose.Schema(
  {
    ingredient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ingredient',
      required: true,
    },
    quantityOrdered: { type: Number, required: true, min: 0.01 },
    unit: { type: String, required: true, enum: ['g', 'ml', 'piece'] },
    unitPrice: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false }
);

const purchaseOrderSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      default: null,
    },
    poNumber: { type: String, required: true },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
    orderDate: { type: Date, default: Date.now },
    expectedDelivery: { type: Date, default: null },
    receivedDate: { type: Date, default: null },
    status: { type: String, enum: PO_STATUSES, default: 'Pending', index: true },
    items: { type: [poItemSchema], required: true },
    totalAmount: { type: Number, min: 0, default: 0 },
    notes: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true }
);

purchaseOrderSchema.index({ schoolId: 1, poNumber: 1 }, { unique: true });
purchaseOrderSchema.index({ schoolId: 1, createdAt: -1 });
purchaseOrderSchema.index({ schoolId: 1, status: 1, createdAt: -1 });

export const PurchaseOrder = mongoose.model('PurchaseOrder', purchaseOrderSchema);
export default PurchaseOrder;
