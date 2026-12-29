import mongoose, { Document, Schema } from 'mongoose';

export interface ICreditNoteItem {
  productId: string;
  productName: string;
  sku: string;
  hsnCode: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
  reason: string;
}

export interface ICreditNote extends Document {
  customId: string;
  creditNoteNumber: string;
  date: string;
  originalInvoiceNumber: string;
  customerName?: string;
  customerPhone?: string;
  customerGstin?: string;
  items: ICreditNoteItem[];
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
  reason: string;
  issuedBy: string;
}

const creditNoteItemSchema = new Schema<ICreditNoteItem>(
  {
    productId: { type: String, required: true },
    productName: { type: String, required: true },
    sku: { type: String, required: true },
    hsnCode: { type: String, required: true },
    quantity: { type: Number, required: true },
    unitPrice: { type: Number, required: true },
    taxRate: { type: Number, required: true },
    taxableAmount: { type: Number, required: true },
    cgstAmount: { type: Number, required: true },
    sgstAmount: { type: Number, required: true },
    igstAmount: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    reason: { type: String, required: true },
  },
  { _id: false }
);

const creditNoteSchema = new Schema<ICreditNote>(
  {
    customId: { type: String, required: true, unique: true, index: true },
    creditNoteNumber: { type: String, required: true, unique: true, index: true },
    date: { type: String, required: true, index: true },
    originalInvoiceNumber: { type: String, required: true, index: true },
    customerName: { type: String },
    customerPhone: { type: String },
    customerGstin: { type: String },
    items: [creditNoteItemSchema],
    taxableAmount: { type: Number, required: true },
    cgstAmount: { type: Number, required: true },
    sgstAmount: { type: Number, required: true },
    igstAmount: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    reason: { type: String, required: true },
    issuedBy: { type: String, required: true },
  },
  {
    timestamps: true,
  }
);

export const CreditNote = mongoose.model<ICreditNote>('CreditNote', creditNoteSchema);
