import mongoose, { Document, Schema } from 'mongoose';

export interface IAssociationRule extends Document {
  antecedent: string[];
  consequent: string[];
  antecedentNames?: string[];
  consequentNames?: string[];
  support: number;
  confidence: number;
  lift: number;
  storeId?: string;
  computedAt: Date;
}

const associationRuleSchema = new Schema<IAssociationRule>(
  {
    antecedent: { type: [String], required: true, index: true },
    consequent: { type: [String], required: true, index: true },
    antecedentNames: { type: [String], default: [] },
    consequentNames: { type: [String], default: [] },
    support: { type: Number, required: true },
    confidence: { type: Number, required: true },
    lift: { type: Number, required: true, index: true },
    storeId: { type: String, default: 'all', index: true },
    computedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  }
);

// TTL index to automatically purge cached rules after 24 hours (86400 seconds)
associationRuleSchema.index({ computedAt: 1 }, { expireAfterSeconds: 86400 });

export const AssociationRule = mongoose.model<IAssociationRule>('AssociationRule', associationRuleSchema);
export default AssociationRule;

