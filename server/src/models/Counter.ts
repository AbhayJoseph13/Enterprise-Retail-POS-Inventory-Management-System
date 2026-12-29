import mongoose, { Document, Schema } from 'mongoose';

export interface ICounter extends Document {
  storeId: string;
  year: number;
  sequence: number;
}

const counterSchema = new Schema<ICounter>(
  {
    storeId: { type: String, required: true, uppercase: true, trim: true },
    year: { type: Number, required: true },
    sequence: { type: Number, required: true, default: 0 },
  },
  {
    timestamps: true,
  }
);

// Compound unique index for atomicity per store per year
counterSchema.index({ storeId: 1, year: 1 }, { unique: true });

export const Counter = mongoose.model<ICounter>('Counter', counterSchema);

