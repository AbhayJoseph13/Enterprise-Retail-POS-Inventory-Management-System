import mongoose, { Document, Schema } from 'mongoose';

export type TaxRate = 0 | 5 | 12 | 18 | 28;
export type ProductUnit = 'pcs' | 'kg' | 'pack' | 'liter' | 'g' | 'bottle';

export interface IProduct extends Document {
  customId: string;
  sku: string;
  barcode: string;
  name: string;
  brand: string;
  category: string;
  unit: ProductUnit;
  hsnCode: string;
  purchasePrice: number;
  sellingPrice: number;
  mrp: number;
  taxRate: TaxRate;
  minStockLevel: number;
  targetStockLevel: number;
  currentStock: number;
  supplierId: string;
  leadTimeDays: number;
  packSize: number;
  activeDiscountPercent?: number;
  imageUrl?: string;
  description?: string;
  isActive: boolean;
}

const productSchema = new Schema<IProduct>(
  {
    customId: { type: String, required: true, unique: true, index: true },
    sku: { type: String, required: true, unique: true, index: true, uppercase: true, trim: true },
    barcode: { type: String, required: true, unique: true, index: true, trim: true },
    name: { type: String, required: true, trim: true, index: true },
    brand: { type: String, required: true, trim: true, index: true },
    category: { type: String, required: true, trim: true, index: true },
    description: { type: String, default: '', trim: true },
    unit: {
      type: String,
      required: true,
      enum: ['pcs', 'kg', 'pack', 'liter', 'g', 'bottle'],
      default: 'pack',
    },
    hsnCode: { type: String, required: true, trim: true },
    purchasePrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    mrp: { type: Number, required: true, min: 0 },
    taxRate: {
      type: Number,
      required: true,
      enum: [0, 5, 12, 18, 28],
      default: 0,
    },
    minStockLevel: { type: Number, required: true, default: 10, min: 0 },
    targetStockLevel: { type: Number, required: true, default: 50, min: 0 },
    currentStock: { type: Number, required: true, default: 0, min: 0 },
    supplierId: { type: String, required: true, index: true },
    leadTimeDays: { type: Number, required: true, default: 2, min: 0 },
    packSize: { type: Number, required: true, default: 1, min: 1 },
    activeDiscountPercent: { type: Number, default: 0, min: 0, max: 100 },
    imageUrl: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
  }
);

productSchema.index({ name: 'text', brand: 'text', category: 'text' });

export const Product = mongoose.model<IProduct>('Product', productSchema);
