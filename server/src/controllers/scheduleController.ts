import { Request, Response } from 'express';
import { ShiftSchedule, IShiftSchedule } from '../models/ShiftSchedule.js';
import { User } from '../models/User.js';

export const getSchedules = async (req: Request, res: Response): Promise<void> => {
  try {
    const { storeId = 'br-1', weekStart } = req.query;
    const filter: Record<string, any> = {};
    if (storeId !== 'all') filter.storeId = storeId;

    if (weekStart) {
      // Find shifts within 7 days from weekStart
      const start = new Date(weekStart as string);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      filter.date = {
        $gte: start.toISOString().slice(0, 10),
        $lte: end.toISOString().slice(0, 10),
      };
    }

    let schedules = await ShiftSchedule.find(filter).sort({ date: 1, startTime: 1 }).lean();

    // If empty, generate seed shifts for current week so schedule calendar is interactive
    if (schedules.length === 0) {
      const today = new Date();
      const currentDayOfWeek = today.getDay(); // 0 is Sunday
      const monday = new Date(today);
      monday.setDate(today.getDate() - ((currentDayOfWeek + 6) % 7));

      const staffList = [
        { id: 'usr-cashier-1', name: 'Vikram Malhotra', role: 'cashier', rate: 180 },
        { id: 'usr-cashier-2', name: 'Neha Sharma', role: 'cashier', rate: 180 },
        { id: 'usr-cashier-3', name: 'Rohan Gupta', role: 'cashier', rate: 175 },
        { id: 'usr-inv-1', name: 'Suresh Patel', role: 'inventory_staff', rate: 190 },
        { id: 'usr-mgr-1', name: 'Rajesh Kumar', role: 'manager', rate: 320 },
      ];

      const seedSchedules: any[] = [];
      for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + dayOffset);
        const dateStr = d.toISOString().slice(0, 10);

        // Morning Shift (08:00 - 16:00)
        seedSchedules.push({
          employeeId: staffList[0].id,
          employeeName: staffList[0].name,
          storeId: storeId === 'all' ? 'br-1' : (storeId as string),
          date: dateStr,
          startTime: '08:00',
          endTime: '16:00',
          role: staffList[0].role,
          status: dayOffset < currentDayOfWeek ? 'completed' : 'scheduled',
          hourlyRate: staffList[0].rate,
          totalHours: 8,
          overtimeHours: dayOffset === 5 ? 1.5 : 0,
        });

        // Evening Shift (14:00 - 22:00)
        seedSchedules.push({
          employeeId: staffList[1].id,
          employeeName: staffList[1].name,
          storeId: storeId === 'all' ? 'br-1' : (storeId as string),
          date: dateStr,
          startTime: '14:00',
          endTime: '22:00',
          role: staffList[1].role,
          status: dayOffset < currentDayOfWeek ? 'completed' : 'scheduled',
          hourlyRate: staffList[1].rate,
          totalHours: 8,
          overtimeHours: dayOffset === 6 ? 2.0 : 0,
        });

        // Inventory Stocking Shift (06:00 - 14:00)
        if (dayOffset % 2 === 0) {
          seedSchedules.push({
            employeeId: staffList[3].id,
            employeeName: staffList[3].name,
            storeId: storeId === 'all' ? 'br-1' : (storeId as string),
            date: dateStr,
            startTime: '06:00',
            endTime: '14:00',
            role: staffList[3].role,
            status: 'completed',
            hourlyRate: staffList[3].rate,
            totalHours: 8,
            overtimeHours: 0,
          });
        }
      }

      try {
        await ShiftSchedule.insertMany(seedSchedules);
        schedules = await ShiftSchedule.find(filter).sort({ date: 1, startTime: 1 }).lean();
      } catch {
        schedules = seedSchedules as any;
      }
    }

    res.json({ success: true, data: schedules });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createShift = async (req: Request, res: Response): Promise<void> => {
  try {
    const { employeeId, employeeName, storeId, date, startTime, endTime, role, hourlyRate = 180, notes } = req.body;

    // Validate conflict (double-booking)
    const existing = await ShiftSchedule.findOne({
      employeeId,
      date,
      $or: [
        { startTime: { $lte: startTime }, endTime: { $gt: startTime } },
        { startTime: { $lt: endTime }, endTime: { $gte: endTime } },
      ],
    });

    if (existing) {
      res.status(409).json({
        success: false,
        message: `Scheduling Conflict: ${employeeName} already has an overlapping shift on ${date} (${existing.startTime} - ${existing.endTime})`,
      });
      return;
    }

    const newShift = new ShiftSchedule({
      employeeId,
      employeeName,
      storeId: storeId || 'br-1',
      date,
      startTime,
      endTime,
      role: role || 'cashier',
      hourlyRate,
      status: 'scheduled',
      totalHours: 8,
      notes,
      createdBy: (req as any).user?.name || 'Manager',
    });

    await newShift.save();
    res.status(201).json({ success: true, message: 'Shift scheduled successfully', data: newShift });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateShift = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const updated = await ShiftSchedule.findByIdAndUpdate(id, req.body, { new: true });
    res.json({ success: true, message: 'Shift updated', data: updated });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteShift = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    await ShiftSchedule.findByIdAndDelete(id);
    res.json({ success: true, message: 'Shift removed' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const clockIn = async (req: Request, res: Response): Promise<void> => {
  try {
    const { employeeId, pin } = req.body;
    const todayStr = new Date().toISOString().slice(0, 10);

    const shift = await ShiftSchedule.findOne({
      employeeId,
      date: todayStr,
      status: { $in: ['scheduled', 'confirmed'] },
    });

    if (!shift) {
      res.status(404).json({ success: false, message: 'No scheduled shift found for today to clock in.' });
      return;
    }

    shift.actualClockIn = new Date();
    shift.status = 'confirmed';
    await shift.save();

    res.json({ success: true, message: `Clocked in successfully at ${shift.actualClockIn.toLocaleTimeString()}`, data: shift });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const clockOut = async (req: Request, res: Response): Promise<void> => {
  try {
    const { shiftId } = req.body;
    const shift = await ShiftSchedule.findById(shiftId);

    if (!shift) {
      res.status(404).json({ success: false, message: 'Shift not found' });
      return;
    }

    shift.actualClockOut = new Date();
    shift.status = 'completed';

    if (shift.actualClockIn) {
      const diffMs = shift.actualClockOut.getTime() - shift.actualClockIn.getTime();
      const diffHours = Number((diffMs / (1000 * 60 * 60)).toFixed(2));
      shift.totalHours = diffHours;
      shift.overtimeHours = Math.max(0, Number((diffHours - 8).toFixed(2)));
    }

    await shift.save();
    res.json({ success: true, message: 'Clocked out successfully', data: shift });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getPayrollExport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { month, storeId = 'all' } = req.query;
    const filter: Record<string, any> = { status: 'completed' };
    if (storeId !== 'all') filter.storeId = storeId;

    const completedShifts = await ShiftSchedule.find(filter).lean();

    // Group by employee
    const summary = new Map<string, { name: string; regularHours: number; otHours: number; grossPay: number }>();

    for (const s of completedShifts) {
      const current = summary.get(s.employeeId) || {
        name: s.employeeName,
        regularHours: 0,
        otHours: 0,
        grossPay: 0,
      };

      const reg = Math.min(8, s.totalHours || 8);
      const ot = s.overtimeHours || 0;
      const rate = s.hourlyRate || 180;

      current.regularHours += reg;
      current.otHours += ot;
      current.grossPay += reg * rate + ot * rate * 1.5;
      summary.set(s.employeeId, current);
    }

    // Build CSV string
    let csv = 'Employee ID,Employee Name,Regular Hours,Overtime Hours,Gross Pay (INR)\n';
    for (const [id, data] of summary.entries()) {
      csv += `"${id}","${data.name}",${data.regularHours.toFixed(1)},${data.otHours.toFixed(1)},₹${data.grossPay.toFixed(2)}\n`;
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="ledger_payroll_export.csv"');
    res.send(csv);
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const aiSuggestCoverage = async (_req: Request, res: Response): Promise<void> => {
  try {
    const suggestions = [
      { day: 'Friday', time: '17:00 - 22:00', neededRoles: ['cashier', 'cashier'], reason: 'Weekend grocery rush: expected 140% traffic spike' },
      { day: 'Saturday', time: '10:00 - 15:00', neededRoles: ['cashier', 'inventory_staff'], reason: 'Peak weekend footfall & fresh dairy replenishment' },
      { day: 'Sunday', time: '16:00 - 21:00', neededRoles: ['cashier', 'cashier'], reason: 'Weekly household restock rush' },
    ];

    res.json({ success: true, data: suggestions });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

