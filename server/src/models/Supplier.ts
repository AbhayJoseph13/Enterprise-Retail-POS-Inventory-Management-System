import mongoose, { Document, Schema } from 'mongoose';

export interface ISupplier extends Document {
  customId: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  gstin: string;
  address: string;
  paymentTerms: string;
  averageLeadTimeDays: number;
  categoriesSupplied: string[];
  rating: number;
  isActive: boolean;
}

const supplierSchema = new Schema<ISupplier>(
  {
    customId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    contactPerson: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    gstin: { type: String, required: true, trim: true },
    address: { type: String, required: true },
    paymentTerms: { type: String, default: 'Net 30 Days' },
    averageLeadTimeDays: { type: Number, default: 3, min: 0 },
    categoriesSupplied: [{ type: String }],
    rating: { type: Number, default: 4.5, min: 1, max: 5 },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
  }
);

export const Supplier = mongoose.model<ISupplier>('Supplier', supplierSchema);
