import mongoose, { Schema, Document } from 'mongoose';

export type CouponType = 'percent_off' | 'flat_off' | 'bogo';

export interface ICoupon extends Document {
  code: string;
  type: CouponType;
  value: number;
  minCartValue: number;
  applicableCategories: string[];
  applicableSKUs: string[];
  customerId?: string;
  usedCount: number;
  maxUses: number;
  expiresAt: Date;
  isActive: boolean;
  createdAt: Date;
}

const CouponSchema = new Schema<ICoupon>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ['percent_off', 'flat_off', 'bogo'], required: true },
    value: { type: Number, required: true, min: 0 },
    minCartValue: { type: Number, default: 0, min: 0 },
    applicableCategories: [{ type: String }],
    applicableSKUs: [{ type: String }],
    customerId: { type: String },
    usedCount: { type: Number, default: 0 },
    maxUses: { type: Number, default: 1000 },
    expiresAt: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Coupon = mongoose.model<ICoupon>('Coupon', CouponSchema);

