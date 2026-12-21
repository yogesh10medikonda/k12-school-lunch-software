import mongoose from 'mongoose';

export const WASTE_REASONS = [
  'Overproduction',
  'Plate Waste',
  'Spoilage / Expired',
  'Preparation Trim',
  'Quality Issue',
  'Other',
];

const foodWasteSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      default: null,
    },
    date: { type: Date, required: true, index: true },
    mealType: {
      type: String,
      enum: ['Breakfast', 'Lunch', 'Snack'],
      required: true,
    },
    foodName: { type: String, required: true, trim: true, maxlength: 120 },
    foodItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoodItem',
      default: null,
    },
    preparedQty: { type: Number, required: true, min: 0.01 },
    servedQty: { type: Number, required: true, min: 0 },
    wastedQty: { type: Number, required: true, min: 0.01 },
    unit: { type: String, required: true, enum: ['g', 'ml', 'piece', 'servings'], default: 'g' },
    reason: { type: String, enum: WASTE_REASONS, default: 'Overproduction' },
    estimatedCost: { type: Number, min: 0, default: 0 },
    notes: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true }
);

foodWasteSchema.index({ schoolId: 1, date: -1, mealType: 1 });

export const FoodWaste = mongoose.model('FoodWaste', foodWasteSchema);
export default FoodWaste;
