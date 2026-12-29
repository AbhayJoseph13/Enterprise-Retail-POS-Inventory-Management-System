import mongoose, { Document, Schema } from 'mongoose';

export type BatchStatus = 'active' | 'near_expiry' | 'expired' | 'depleted';

export interface IBatch extends Document {
  customId: string;
  productId: string;
  batchNumber: string;
  mfgDate: string;
  expiryDate: string;
  quantity: number;
  initialQuantity: number;
  purchaseCost: number;
  receivedDate: string;
  status: BatchStatus;
}

const batchSchema = new Schema<IBatch>(
  {
    customId: { type: String, required: true, unique: true, index: true },
    productId: { type: String, required: true, index: true },
    batchNumber: { type: String, required: true, trim: true, index: true },
    mfgDate: { type: String, required: true },
    expiryDate: { type: String, required: true, index: true },
    quantity: { type: Number, required: true, min: 0 },
    initialQuantity: { type: Number, required: true, min: 0 },
    purchaseCost: { type: Number, required: true, min: 0 },
    receivedDate: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ['active', 'near_expiry', 'expired', 'depleted'],
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for FEFO (First-Expired, First-Out) lookups
batchSchema.index({ productId: 1, status: 1, expiryDate: 1 });

export const Batch = mongoose.model<IBatch>('Batch', batchSchema);
