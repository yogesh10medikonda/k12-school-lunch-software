import mongoose from 'mongoose';

const recommendationSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      default: null,
    },
    ingredientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ingredient',
      required: true,
    },
    ingredientName: {
      type: String,
      required: true,
      trim: true,
    },
    actionType: {
      type: String,
      enum: ['EXTRA_DISH', 'INGREDIENT_REPLACEMENT', 'PAUSE_PURCHASE', 'USE_IN_MENU'],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    suggestedAction: {
      type: String,
      required: true,
    },
    reason: {
      type: String,
      required: true,
    },
    quantityAtRisk: {
      type: Number,
      default: 0,
    },
    unit: {
      type: String,
      default: '',
    },
    daysLeft: {
      type: Number,
      default: 0,
    },
    estimatedSavingsINR: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Dismissed'],
      default: 'Pending',
      index: true,
    },
  },
  { timestamps: true }
);

recommendationSchema.index({ schoolId: 1, status: 1, createdAt: -1 });

export const Recommendation = mongoose.model('Recommendation', recommendationSchema);
export default Recommendation;
