import mongoose, { Document, Schema } from 'mongoose';

export interface IKhataAccount extends Document {
  customId: string;
  customerName: string;
  phone: string;
  address?: string;
  creditLimit: number;
  balance: number; // Positive = customer owes store (Udhaar)
  totalUdhaarGiven: number;
  totalCollected: number;
  dueDate?: string;
  notes?: string;
  isActive: boolean;
  lastTransactionAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const KhataAccountSchema = new Schema<IKhataAccount>(
  {
    customId: { type: String, required: true, unique: true, index: true },
    customerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    address: { type: String, trim: true },
    creditLimit: { type: Number, default: 5000, min: 0 },
    balance: { type: Number, default: 0 },
    totalUdhaarGiven: { type: Number, default: 0, min: 0 },
    totalCollected: { type: Number, default: 0, min: 0 },
    dueDate: { type: String },
    notes: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    lastTransactionAt: { type: Date },
  },
  { timestamps: true }
);

export const KhataAccount =
  mongoose.models.KhataAccount || mongoose.model<IKhataAccount>('KhataAccount', KhataAccountSchema);
