import mongoose, { Document, Schema } from 'mongoose';

export interface ITransferItem {
  productId: string;
  productName: string;
  sku: string;
  batchNumber?: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
}

export interface IStockTransfer extends Document {
  customId: string;
  transferNumber: string;
  sourceBranchId: string;
  sourceBranchName: string;
  destinationBranchId: string;
  destinationBranchName: string;
  items: ITransferItem[];
  totalQuantity: number;
  totalValuation: number;
  status: 'draft' | 'dispatched' | 'in_transit' | 'received' | 'cancelled';
  dispatchDate?: string;
  expectedDeliveryDate?: string;
  receivedDate?: string;
  dispatchedBy?: string;
  receivedBy?: string;
  vehicleNumber?: string;
  eWayBillNumber?: string;
  notes?: string;
  createdAt: Date;
}

const TransferItemSchema = new Schema(
  {
    productId: { type: String, required: true },
    productName: { type: String, required: true },
    sku: { type: String, required: true },
    batchNumber: { type: String },
    quantity: { type: Number, required: true },
    unitCost: { type: Number, required: true },
    totalCost: { type: Number, required: true },
  },
  { _id: false }
);

const StockTransferSchema: Schema = new Schema(
  {
    customId: { type: String, required: true, unique: true },
    transferNumber: { type: String, required: true, unique: true },
    sourceBranchId: { type: String, required: true },
    sourceBranchName: { type: String, required: true },
    destinationBranchId: { type: String, required: true },
    destinationBranchName: { type: String, required: true },
    items: [TransferItemSchema],
    totalQuantity: { type: Number, required: true },
    totalValuation: { type: Number, required: true },
    status: {
      type: String,
      enum: ['draft', 'dispatched', 'in_transit', 'received', 'cancelled'],
      default: 'draft',
    },
    dispatchDate: { type: String },
    expectedDeliveryDate: { type: String },
    receivedDate: { type: String },
    dispatchedBy: { type: String },
    receivedBy: { type: String },
    vehicleNumber: { type: String },
    eWayBillNumber: { type: String },
    notes: { type: String },
  },
  { timestamps: true }
);

export const StockTransfer = mongoose.model<IStockTransfer>('StockTransfer', StockTransferSchema);
