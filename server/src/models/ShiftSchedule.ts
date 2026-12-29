import mongoose, { Document, Schema } from 'mongoose';

export type ShiftStatus = 'scheduled' | 'confirmed' | 'completed' | 'absent' | 'late';

export interface IShiftSchedule extends Document {
  employeeId: string;
  employeeName: string;
  storeId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm (e.g. '09:00')
  endTime: string; // HH:mm (e.g. '17:00')
  role: string;
  status: ShiftStatus;
  actualClockIn?: Date;
  actualClockOut?: Date;
  breakDuration?: number; // minutes
  totalHours?: number;
  overtimeHours?: number;
  overtimeApprovedBy?: string;
  hourlyRate?: number;
  notes?: string;
  createdBy?: string;
}

const shiftScheduleSchema = new Schema<IShiftSchedule>(
  {
    employeeId: { type: String, required: true, index: true },
    employeeName: { type: String, required: true },
    storeId: { type: String, required: true, index: true },
    date: { type: String, required: true, index: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    role: { type: String, required: true },
    status: {
      type: String,
      enum: ['scheduled', 'confirmed', 'completed', 'absent', 'late'],
      default: 'scheduled',
      index: true,
    },
    actualClockIn: { type: Date },
    actualClockOut: { type: Date },
    breakDuration: { type: Number, default: 45 },
    totalHours: { type: Number, default: 8 },
    overtimeHours: { type: Number, default: 0 },
    overtimeApprovedBy: { type: String },
    hourlyRate: { type: Number, default: 180 },
    notes: { type: String, default: '' },
    createdBy: { type: String },
  },
  {
    timestamps: true,
  }
);

// Prevent accidental exact duplicate schedule slots
shiftScheduleSchema.index({ employeeId: 1, date: 1, startTime: 1 });

export const ShiftSchedule = mongoose.model<IShiftSchedule>('ShiftSchedule', shiftScheduleSchema);
export default ShiftSchedule;

