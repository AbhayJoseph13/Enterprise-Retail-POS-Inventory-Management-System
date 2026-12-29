import mongoose, { Document, Schema } from 'mongoose';

export type KhataTxnType = 'udhaar' | 'payment';
export type KhataPaymentMode = 'credit' | 'cash' | 'upi' | 'card';

export interface IKhataTransaction extends Document {
  customId: string;
  accountId: string;
  type: KhataTxnType;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  paymentMode: KhataPaymentMode;
  invoiceNumber?: string;
  notes?: string;
  recordedBy?: string;
  createdAt: Date;
}

const KhataTransactionSchema = new Schema<IKhataTransaction>(
  {
    customId: { type: String, required: true, unique: true, index: true },
    accountId: { type: String, required: true, index: true },
    type: { type: String, enum: ['udhaar', 'payment'], required: true },
    amount: { type: Number, required: true, min: 0.01 },
    balanceBefore: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    paymentMode: { type: String, enum: ['credit', 'cash', 'upi', 'card'], default: 'credit' },
    invoiceNumber: { type: String, trim: true },
    notes: { type: String, trim: true },
    recordedBy: { type: String, default: 'owner' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

KhataTransactionSchema.index({ accountId: 1, createdAt: -1 });

export const KhataTransaction =
  mongoose.models.KhataTransaction ||
  mongoose.model<IKhataTransaction>('KhataTransaction', KhataTransactionSchema);
