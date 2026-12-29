import mongoose, { Document, Schema } from 'mongoose';

export interface IBranch extends Document {
  customId: string;
  name: string;
  code: string;
  city: string;
  state: string;
  address: string;
  gstin: string;
  phone: string;
  managerName: string;
  terminalsCount: number;
  isHeadquarters: boolean;
  status: 'active' | 'inactive';
  dailyTargetRevenue: number;
  todayRevenue: number;
  todayTransactions: number;
  createdAt: Date;
}

const BranchSchema: Schema = new Schema(
  {
    customId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    address: { type: String, required: true },
    gstin: { type: String, required: true },
    phone: { type: String, required: true },
    managerName: { type: String, required: true },
    terminalsCount: { type: Number, default: 2 },
    isHeadquarters: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    dailyTargetRevenue: { type: Number, default: 100000 },
    todayRevenue: { type: Number, default: 0 },
    todayTransactions: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Branch = mongoose.model<IBranch>('Branch', BranchSchema);
