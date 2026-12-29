import mongoose, { Schema, Document } from 'mongoose';

export type LoyaltyTxType = 'earn' | 'redeem' | 'expire' | 'bonus';

export interface ILoyaltyTransaction extends Document {
  customerId: string;
  customerPhone: string;
  type: LoyaltyTxType;
  points: number;
  balanceBefore: number;
  balanceAfter: number;
  relatedSaleId?: string;
  description: string;
  storeId?: string;
  createdAt: Date;
}

const LoyaltyTransactionSchema = new Schema<ILoyaltyTransaction>(
  {
    customerId: { type: String, required: true, index: true },
    customerPhone: { type: String, required: true, index: true },
    type: { type: String, enum: ['earn', 'redeem', 'expire', 'bonus'], required: true },
    points: { type: Number, required: true },
    balanceBefore: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    relatedSaleId: { type: String },
    description: { type: String, required: true },
    storeId: { type: String, default: 'br-1' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const LoyaltyTransaction = mongoose.model<ILoyaltyTransaction>(
  'LoyaltyTransaction',
  LoyaltyTransactionSchema
);

