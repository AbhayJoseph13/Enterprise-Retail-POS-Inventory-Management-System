import mongoose, { Document, Schema } from 'mongoose';

export interface IRefundItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  refundAmount: number;
  reason: string;
  restocked: boolean;
}

export interface IRefundRecord extends Document {
  customId: string;
  originalInvoiceNumber: string;
  transactionId: string;
  date: string;
  items: IRefundItem[];
  totalRefund: number;
  processedBy: string;
  reason: string;
}

const refundItemSchema = new Schema<IRefundItem>(
  {
    productId: { type: String, required: true },
    productName: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true },
    refundAmount: { type: Number, required: true },
    reason: { type: String, required: true },
    restocked: { type: Boolean, default: false },
  },
  { _id: false }
);

const refundRecordSchema = new Schema<IRefundRecord>(
  {
    customId: { type: String, required: true, unique: true, index: true },
    originalInvoiceNumber: { type: String, required: true, index: true },
    transactionId: { type: String, required: true, index: true },
    date: { type: String, required: true, index: true },
    items: [refundItemSchema],
    totalRefund: { type: Number, required: true },
    processedBy: { type: String, required: true },
    reason: { type: String, required: true },
  },
  {
    timestamps: true,
  }
);

export const RefundRecord = mongoose.model<IRefundRecord>('RefundRecord', refundRecordSchema);
