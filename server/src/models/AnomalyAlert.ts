import mongoose, { Document, Schema } from 'mongoose';

export type AnomalySeverity = 'low' | 'medium' | 'high' | 'critical';
export type AnomalyStatus = 'unresolved' | 'investigating' | 'resolved' | 'false_positive';

export interface IAnomalyAlert extends Document {
  type: string;
  severity: AnomalySeverity;
  description: string;
  relatedEntityId?: string;
  relatedEntityType?: 'transaction' | 'refund' | 'product' | 'batch' | 'inventory';
  cashierId?: string;
  cashierName?: string;
  storeId: string;
  estimatedLoss?: number;
  status: AnomalyStatus;
  detectedAt: Date;
  resolvedAt?: Date;
  resolvedBy?: string;
  resolution?: string;
}

const anomalyAlertSchema = new Schema<IAnomalyAlert>(
  {
    type: { type: String, required: true, index: true },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      required: true,
      index: true,
    },
    description: { type: String, required: true },
    relatedEntityId: { type: String, index: true },
    relatedEntityType: {
      type: String,
      enum: ['transaction', 'refund', 'product', 'batch', 'inventory'],
      default: 'transaction',
    },
    cashierId: { type: String, index: true },
    cashierName: { type: String },
    storeId: { type: String, default: 'all', index: true },
    estimatedLoss: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['unresolved', 'investigating', 'resolved', 'false_positive'],
      default: 'unresolved',
      index: true,
    },
    detectedAt: { type: Date, default: Date.now, index: true },
    resolvedAt: { type: Date },
    resolvedBy: { type: String },
    resolution: { type: String },
  },
  {
    timestamps: true,
  }
);

export const AnomalyAlert = mongoose.model<IAnomalyAlert>('AnomalyAlert', anomalyAlertSchema);
export default AnomalyAlert;

