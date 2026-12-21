import mongoose from 'mongoose';

const batchSchema = new mongoose.Schema(
  {
    batchNumber: {
      type: String,
      trim: true,
      default: '',
    },
    quantity: {
      type: Number,
      required: [true, 'Batch quantity is required'],
      min: [0, 'Batch quantity cannot be negative'],
    },
    expiryDate: {
      type: Date,
      required: [true, 'Batch expiry date is required'],
    },
    receivedDate: {
      type: Date,
      default: Date.now,
    },
    unitCost: {
      type: Number,
      min: [0, 'Unit cost cannot be negative'],
      default: 0,
    },
  },
  { _id: true }
);

/**
 * Ingredient — master inventory item.
 * One base unit per ingredient: g (mass), ml (volume), or piece (count).
 * quantity is the current on-hand stock; batches enables FEFO expiry tracking.
 */
const ingredientSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      default: null,
    },
    name: {
      type: String,
      required: [true, 'Ingredient name is required'],
      trim: true,
    },
    category: {
      type: String,
      trim: true,
      index: true,
    },
    unit: {
      type: String,
      required: [true, 'Unit is required'],
      enum: {
        values: ['g', 'ml', 'piece'],
        message: 'Unit must be g, ml, or piece',
      },
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0, 'Quantity cannot be negative'],
      default: 0,
    },
    minStockLevel: {
      type: Number,
      min: [0, 'Minimum stock level cannot be negative'],
      default: 0,
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    batches: {
      type: [batchSchema],
      default: [],
    },
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      default: null,
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active',
      index: true,
    },
  },
  { timestamps: true }
);

ingredientSchema.index({ schoolId: 1, name: 1 }, { unique: true });
ingredientSchema.index({ schoolId: 1, category: 1, status: 1 });
ingredientSchema.index({ schoolId: 1, status: 1, quantity: 1 });
ingredientSchema.index({ schoolId: 1, 'batches.expiryDate': 1 });

export const Ingredient = mongoose.model('Ingredient', ingredientSchema);
export default Ingredient;
