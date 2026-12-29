import mongoose, { Document, Schema } from 'mongoose';

export interface ISaleItem {
  productId: string;
  productName: string;
  sku: string;
  barcode: string;
  batchId?: string;
  batchNumber?: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxRate: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
}

export interface IPaymentDetails {
  method: 'cash' | 'upi' | 'card' | 'split' | 'cashfree';
  cashTendered?: number;
  changeReturned?: number;
  upiRef?: string;
  cardLast4?: string;
  splitCash?: number;
  splitUpi?: number;
  splitCard?: number;
  cashfreeOrderId?: string;
  cfPaymentId?: string;
  paymentSessionId?: string;
  cashfreeStatus?: 'PAID' | 'FAILED' | 'PENDING' | 'USER_DROPPED';
}

export interface ISaleTransaction extends Document {
  customId: string;
  invoiceNumber: string;
  date: string;
  cashierId: string;
  cashierName: string;
  cashierRole: string;
  customerName?: string;
  customerPhone?: string;
  items: ISaleItem[];
  subtotal: number;
  discountTotal: number;
  taxableSubtotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  roundOff: number;
  grandTotal: number;
  payment: IPaymentDetails;
  status: 'completed' | 'refunded' | 'partially_refunded';
  refundAmount?: number;
  isBusiness?: boolean;
  buyerGSTIN?: string;
  buyerLegalName?: string;
  irn?: string;
  ackNo?: string;
  ackDate?: string;
  signedQRCode?: string;
  eInvoiceStatus?: 'pending' | 'registered' | 'cancelled' | 'not_applicable';
  createdAt?: Date;
  updatedAt?: Date;
}

const saleItemSchema = new Schema<ISaleItem>(
  {
    productId: { type: String, required: true },
    productName: { type: String, required: true },
    sku: { type: String, required: true },
    barcode: { type: String, required: true },
    batchId: { type: String },
    batchNumber: { type: String },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    taxRate: { type: Number, required: true },
    taxableAmount: { type: Number, required: true },
    cgstAmount: { type: Number, required: true },
    sgstAmount: { type: Number, required: true },
    igstAmount: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
  },
  { _id: false }
);

const paymentSchema = new Schema<IPaymentDetails>(
  {
    method: { type: String, required: true, enum: ['cash', 'upi', 'card', 'split', 'cashfree'] },
    cashTendered: { type: Number },
    changeReturned: { type: Number },
    upiRef: { type: String },
    cardLast4: { type: String },
    splitCash: { type: Number },
    splitUpi: { type: Number },
    splitCard: { type: Number },
    cashfreeOrderId: { type: String },
    cfPaymentId: { type: String },
    paymentSessionId: { type: String },
    cashfreeStatus: { type: String, enum: ['PAID', 'FAILED', 'PENDING', 'USER_DROPPED'] },
  },
  { _id: false }
);

const saleTransactionSchema = new Schema<ISaleTransaction>(
  {
    customId: { type: String, required: true, unique: true, index: true },
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    date: { type: String, required: true, index: true },
    cashierId: { type: String, required: true, index: true },
    cashierName: { type: String, required: true },
    cashierRole: { type: String, required: true },
    customerName: { type: String, trim: true },
    customerPhone: { type: String, trim: true },
    items: [saleItemSchema],
    subtotal: { type: Number, required: true },
    discountTotal: { type: Number, required: true, default: 0 },
    taxableSubtotal: { type: Number, required: true },
    cgstTotal: { type: Number, required: true },
    sgstTotal: { type: Number, required: true },
    igstTotal: { type: Number, required: true },
    roundOff: { type: Number, required: true, default: 0 },
    grandTotal: { type: Number, required: true },
    payment: { type: paymentSchema, required: true },
    status: {
      type: String,
      required: true,
      enum: ['completed', 'refunded', 'partially_refunded'],
      default: 'completed',
      index: true,
    },
    refundAmount: { type: Number, default: 0 },
    isBusiness: { type: Boolean, default: false },
    buyerGSTIN: { type: String, trim: true },
    buyerLegalName: { type: String, trim: true },
    irn: { type: String, index: true },
    ackNo: { type: String },
    ackDate: { type: String },
    signedQRCode: { type: String },
    eInvoiceStatus: {
      type: String,
      enum: ['pending', 'registered', 'cancelled', 'not_applicable'],
      default: 'not_applicable',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

export const SaleTransaction = mongoose.model<ISaleTransaction>('SaleTransaction', saleTransactionSchema);
