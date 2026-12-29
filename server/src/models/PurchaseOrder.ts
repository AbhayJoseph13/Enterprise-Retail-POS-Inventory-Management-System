import mongoose, { Document, Schema } from 'mongoose';

export type POStatus =
  | 'draft'
  | 'pending_approval'
  | 'ordered'
  | 'partially_received'
  | 'completed'
  | 'cancelled';

export interface IPOItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  receivedQuantity?: number;
}

export interface IPurchaseOrder extends Document {
  customId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  orderDate: string;
  expectedDeliveryDate: string;
  status: POStatus;
  items: IPOItem[];
  totalAmount: number;
  approvedBy?: string;
  notes?: string;
}

const poItemSchema = new Schema<IPOItem>(
  {
    productId: { type: String, required: true },
    productName: { type: String, required: true },
    sku: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, required: true, min: 0 },
    totalCost: { type: Number, required: true, min: 0 },
    receivedQuantity: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const purchaseOrderSchema = new Schema<IPurchaseOrder>(
  {
    customId: { type: String, required: true, unique: true, index: true },
    poNumber: { type: String, required: true, unique: true, index: true },
    supplierId: { type: String, required: true, index: true },
    supplierName: { type: String, required: true },
    orderDate: { type: String, required: true, index: true },
    expectedDeliveryDate: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ['draft', 'pending_approval', 'ordered', 'partially_received', 'completed', 'cancelled'],
      default: 'draft',
      index: true,
    },
    items: [poItemSchema],
    totalAmount: { type: Number, required: true, min: 0 },
    approvedBy: { type: String },
    notes: { type: String },
  },
  {
    timestamps: true,
  }
);

export const PurchaseOrder = mongoose.model<IPurchaseOrder>('PurchaseOrder', purchaseOrderSchema);
