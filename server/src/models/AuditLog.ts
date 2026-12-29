import mongoose, { Document, Schema } from 'mongoose';

export type AuditActionType =
  | 'SALE'
  | 'REFUND'
  | 'STOCK_ADJUSTMENT'
  | 'PRICE_OVERRIDE'
  | 'PO_CREATE'
  | 'PO_APPROVE'
  | 'GOODS_RECEIVE'
  | 'DISCOUNT_APPLY'
  | 'MARKDOWN_APPLY';

export interface IAuditLog extends Document {
  customId: string;
  timestamp: string;
  userId: string;
  userName: string;
  role: string;
  actionType: AuditActionType;
  details: string;
  ipOrTerminal: string;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    customId: { type: String, required: true, unique: true, index: true },
    timestamp: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    role: { type: String, required: true },
    actionType: {
      type: String,
      required: true,
      enum: [
        'SALE',
        'REFUND',
        'STOCK_ADJUSTMENT',
        'PRICE_OVERRIDE',
        'PO_CREATE',
        'PO_APPROVE',
        'GOODS_RECEIVE',
        'DISCOUNT_APPLY',
        'MARKDOWN_APPLY',
      ],
      index: true,
    },
    details: { type: String, required: true },
    ipOrTerminal: { type: String, default: 'Terminal-1' },
  },
  {
    timestamps: true,
  }
);

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
