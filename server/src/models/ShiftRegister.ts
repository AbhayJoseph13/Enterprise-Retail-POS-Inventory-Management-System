import mongoose, { Document, Schema } from 'mongoose';

export interface ICashDrop {
  amount: number;
  timestamp: string;
  reason: string;
  approvedBy?: string;
}

export interface IDenominations {
  n500?: number;
  n200?: number;
  n100?: number;
  n50?: number;
  n20?: number;
  n10?: number;
  coins?: number;
}

export interface IShiftRegister extends Document {
  customId: string;
  shiftNumber: string;
  terminalId: string;
  cashierId: string;
  cashierName: string;
  startTime: string;
  endTime?: string;
  openingFloat: number;
  cashDrops: ICashDrop[];
  denominations?: IDenominations;
  actualCashCounted?: number;
  expectedCash?: number;
  cashVariance?: number;
  totalSales: number;
  cashSales: number;
  upiSales: number;
  cardSales: number;
  refundTotal: number;
  transactionCount: number;
  status: 'open' | 'closed';
  notes?: string;
}

const cashDropSchema = new Schema<ICashDrop>(
  {
    amount: { type: Number, required: true },
    timestamp: { type: String, required: true },
    reason: { type: String, required: true },
    approvedBy: { type: String },
  },
  { _id: false }
);

const shiftRegisterSchema = new Schema<IShiftRegister>(
  {
    customId: { type: String, required: true, unique: true, index: true },
    shiftNumber: { type: String, required: true, unique: true, index: true },
    terminalId: { type: String, default: 'POS-01' },
    cashierId: { type: String, required: true, index: true },
    cashierName: { type: String, required: true },
    startTime: { type: String, required: true, index: true },
    endTime: { type: String },
    openingFloat: { type: Number, required: true, default: 0 },
    cashDrops: [cashDropSchema],
    denominations: {
      n500: { type: Number, default: 0 },
      n200: { type: Number, default: 0 },
      n100: { type: Number, default: 0 },
      n50: { type: Number, default: 0 },
      n20: { type: Number, default: 0 },
      n10: { type: Number, default: 0 },
      coins: { type: Number, default: 0 },
    },
    actualCashCounted: { type: Number },
    expectedCash: { type: Number },
    cashVariance: { type: Number },
    totalSales: { type: Number, default: 0 },
    cashSales: { type: Number, default: 0 },
    upiSales: { type: Number, default: 0 },
    cardSales: { type: Number, default: 0 },
    refundTotal: { type: Number, default: 0 },
    transactionCount: { type: Number, default: 0 },
    status: { type: String, enum: ['open', 'closed'], default: 'open', index: true },
    notes: { type: String },
  },
  {
    timestamps: true,
  }
);

export const ShiftRegister = mongoose.model<IShiftRegister>('ShiftRegister', shiftRegisterSchema);
