import mongoose, { Schema, Document } from 'mongoose';

export type LoyaltyTier = 'silver' | 'gold' | 'platinum';

export interface ICustomer extends Document {
  phone: string;
  name: string;
  email?: string;
  dateOfBirth?: string;
  anniversary?: string;
  loyaltyPoints: number;
  lifetimePoints: number;
  tier: LoyaltyTier;
  tierUpdatedAt: Date;
  totalSpend: number;
  visitCount: number;
  lastVisitDate?: Date;
  preferences: {
    categories: string[];
    avgBasketSize: number;
  };
  storeId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<ICustomer>(
  {
    phone: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true },
    dateOfBirth: { type: String },
    anniversary: { type: String },
    loyaltyPoints: { type: Number, default: 0, min: 0 },
    lifetimePoints: { type: Number, default: 0, min: 0 },
    tier: { type: String, enum: ['silver', 'gold', 'platinum'], default: 'silver' },
    tierUpdatedAt: { type: Date, default: Date.now },
    totalSpend: { type: Number, default: 0, min: 0 },
    visitCount: { type: Number, default: 0, min: 0 },
    lastVisitDate: { type: Date },
    preferences: {
      categories: [{ type: String }],
      avgBasketSize: { type: Number, default: 0 },
    },
    storeId: { type: String, default: 'br-1' },
  },
  { timestamps: true }
);

export const Customer = mongoose.model<ICustomer>('Customer', CustomerSchema);

