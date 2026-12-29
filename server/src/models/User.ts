import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';

export type UserRole = 'owner' | 'manager' | 'cashier' | 'inventory_staff';

export interface IUser extends Document {
  customId: string;
  name: string;
  email?: string;
  role: UserRole;
  avatar: string;
  pin?: string;
  passwordHash?: string;
  mustChangePassword?: boolean;
  firebaseUid?: string;
  assignedStoreId?: string;
  assignedStoreName?: string;
  fcmTokens?: string[];
  isActive: boolean;
  comparePin(candidatePin: string): Promise<boolean>;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    customId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, index: true },
    role: {
      type: String,
      required: true,
      enum: ['owner', 'manager', 'cashier', 'inventory_staff'],
      default: 'cashier',
    },
    avatar: { type: String, default: '' },
    pin: { type: String, default: '1234' },
    passwordHash: { type: String },
    mustChangePassword: { type: Boolean, default: false },
    firebaseUid: { type: String, index: true },
    assignedStoreId: { type: String, default: 'all' },
    assignedStoreName: { type: String, default: 'Chain-Wide Headquarters' },
    fcmTokens: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        delete (ret as Record<string, unknown>).pin;
        delete (ret as Record<string, unknown>).passwordHash;
        return ret;
      },
    },
  }
);

userSchema.pre('save', async function (next) {
  if (this.pin && this.isModified('pin') && !this.pin.startsWith('$2a$') && !this.pin.startsWith('$2b$')) {
    try {
      const salt = await bcrypt.genSalt(10);
      this.pin = await bcrypt.hash(this.pin, salt);
    } catch (err: unknown) {
      return next(err as Error);
    }
  }

  if (this.passwordHash && this.isModified('passwordHash') && !this.passwordHash.startsWith('$2a$') && !this.passwordHash.startsWith('$2b$')) {
    try {
      const salt = await bcrypt.genSalt(10);
      this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
    } catch (err: unknown) {
      return next(err as Error);
    }
  }
  next();
});

userSchema.methods.comparePin = async function (candidatePin: string): Promise<boolean> {
  if (!this.pin) return false;
  if (this.pin.startsWith('$2a$') || this.pin.startsWith('$2b$')) {
    return bcrypt.compare(candidatePin, this.pin);
  }
  return this.pin === candidatePin;
};

userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  const hashToCompare = this.passwordHash || this.pin;
  if (!hashToCompare) return false;
  if (hashToCompare.startsWith('$2a$') || hashToCompare.startsWith('$2b$')) {
    return bcrypt.compare(candidatePassword, hashToCompare);
  }
  return hashToCompare === candidatePassword;
};

export const User = mongoose.model<IUser>('User', userSchema);
