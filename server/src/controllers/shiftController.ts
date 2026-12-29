import { Request, Response } from 'express';
import { ShiftRegister } from '../models/ShiftRegister.js';
import { SaleTransaction } from '../models/SaleTransaction.js';
import { AuditLog } from '../models/AuditLog.js';
import { AuthRequest } from '../middleware/auth.js';

export const openShift = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { openingFloat = 2000, terminalId = 'POS-01', notes } = req.body;
    const cashier = req.user || { customId: 'u-1', name: 'Vikram Malhotra', role: 'owner' };

    // Check if an open shift already exists for this terminal
    const existing = await ShiftRegister.findOne({ terminalId, status: 'open' });
    if (existing) {
      res.status(400).json({
        success: false,
        message: `Shift #${existing.shiftNumber} is already open on ${terminalId} by ${existing.cashierName}. Please close it first.`,
        data: existing,
      });
      return;
    }

    const count = await ShiftRegister.countDocuments();
    const dateStr = new Date().toISOString().split('T')[0].replace(/-/g, '');
    const shiftNumber = `SHIFT-${dateStr}-${(count + 1).toString().padStart(3, '0')}`;
    const customId = `shift-${Date.now()}`;

    const shift = new ShiftRegister({
      customId,
      shiftNumber,
      terminalId,
      cashierId: cashier.customId,
      cashierName: cashier.name,
      startTime: new Date().toISOString(),
      openingFloat: Number(openingFloat),
      cashDrops: [],
      totalSales: 0,
      cashSales: 0,
      upiSales: 0,
      cardSales: 0,
      refundTotal: 0,
      transactionCount: 0,
      status: 'open',
      notes,
    });

    await shift.save();

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: cashier.customId,
      userName: cashier.name,
      role: cashier.role,
      actionType: 'STOCK_ADJUSTMENT',
      details: `Opened Shift ${shiftNumber} on ${terminalId} with Opening Float of ₹${openingFloat}`,
      ipOrTerminal: terminalId,
    });

    res.status(201).json({
      success: true,
      message: `Shift ${shiftNumber} opened successfully`,
      data: shift,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getCurrentShift = async (req: Request, res: Response): Promise<void> => {
  try {
    const terminalId = (req.query.terminalId as string) || 'POS-01';
    const shift = await ShiftRegister.findOne({ terminalId, status: 'open' });

    if (!shift) {
      res.json({
        success: true,
        hasActiveShift: false,
        data: null,
      });
      return;
    }

    // Live X-Report calculation: aggregate transactions since shift startTime
    const transactions = await SaleTransaction.find({
      date: { $gte: shift.startTime },
      status: { $in: ['completed', 'partially_refunded', 'refunded'] },
    });

    let liveCashSales = 0;
    let liveUpiSales = 0;
    let liveCardSales = 0;
    let liveTotalSales = 0;
    let liveRefundTotal = 0;

    for (const tx of transactions) {
      liveTotalSales += tx.grandTotal || 0;
      liveRefundTotal += tx.refundAmount || 0;

      const p = tx.payment;
      if (p.method === 'cash') liveCashSales += tx.grandTotal;
      else if (p.method === 'upi') liveUpiSales += tx.grandTotal;
      else if (p.method === 'card') liveCardSales += tx.grandTotal;
      else if (p.method === 'split') {
        liveCashSales += p.splitCash || 0;
        liveUpiSales += p.splitUpi || 0;
        liveCardSales += p.splitCard || 0;
      }
    }

    const totalCashDrops = shift.cashDrops.reduce((sum, d) => sum + d.amount, 0);
    const expectedCashInDrawer = shift.openingFloat + liveCashSales - totalCashDrops;

    // X-Report Payload
    const xReport = {
      shiftNumber: shift.shiftNumber,
      terminalId: shift.terminalId,
      cashierName: shift.cashierName,
      startTime: shift.startTime,
      currentTime: new Date().toISOString(),
      openingFloat: shift.openingFloat,
      totalSales: Number(liveTotalSales.toFixed(2)),
      cashSales: Number(liveCashSales.toFixed(2)),
      upiSales: Number(liveUpiSales.toFixed(2)),
      cardSales: Number(liveCardSales.toFixed(2)),
      refundTotal: Number(liveRefundTotal.toFixed(2)),
      transactionCount: transactions.length,
      cashDropsTotal: totalCashDrops,
      cashDrops: shift.cashDrops,
      expectedCashInDrawer: Number(expectedCashInDrawer.toFixed(2)),
    };

    res.json({
      success: true,
      hasActiveShift: true,
      data: shift,
      xReport,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const recordCashDrop = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { amount, reason } = req.body;
    const terminalId = req.body.terminalId || 'POS-01';

    if (!amount || amount <= 0 || !reason) {
      res.status(400).json({ success: false, message: 'Amount and reason are required' });
      return;
    }

    const shift = await ShiftRegister.findOne({ terminalId, status: 'open' });
    if (!shift) {
      res.status(404).json({ success: false, message: 'No active open shift found to record cash drop' });
      return;
    }

    const drop = {
      amount: Number(amount),
      timestamp: new Date().toISOString(),
      reason,
      approvedBy: req.user?.name || 'Manager',
    };

    shift.cashDrops.push(drop);
    await shift.save();

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'u-1',
      userName: req.user?.name || 'Staff',
      role: req.user?.role || 'manager',
      actionType: 'STOCK_ADJUSTMENT',
      details: `Cash Drop: ₹${amount} moved from ${terminalId} to safe. Reason: ${reason}`,
      ipOrTerminal: terminalId,
    });

    res.json({
      success: true,
      message: `Cash drop of ₹${amount} recorded successfully`,
      data: shift,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const closeShift = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { terminalId = 'POS-01', denominations, actualCashCounted, notes } = req.body;

    const shift = await ShiftRegister.findOne({ terminalId, status: 'open' });
    if (!shift) {
      res.status(404).json({ success: false, message: 'No active open shift found to close' });
      return;
    }

    // Aggregate final sales numbers
    const transactions = await SaleTransaction.find({
      date: { $gte: shift.startTime },
      status: { $in: ['completed', 'partially_refunded', 'refunded'] },
    });

    let cashSales = 0;
    let upiSales = 0;
    let cardSales = 0;
    let totalSales = 0;
    let refundTotal = 0;

    for (const tx of transactions) {
      totalSales += tx.grandTotal || 0;
      refundTotal += tx.refundAmount || 0;

      const p = tx.payment;
      if (p.method === 'cash') cashSales += tx.grandTotal;
      else if (p.method === 'upi') upiSales += tx.grandTotal;
      else if (p.method === 'card') cardSales += tx.grandTotal;
      else if (p.method === 'split') {
        cashSales += p.splitCash || 0;
        upiSales += p.splitUpi || 0;
        cardSales += p.splitCard || 0;
      }
    }

    const totalCashDrops = shift.cashDrops.reduce((sum, d) => sum + d.amount, 0);
    const expectedCash = shift.openingFloat + cashSales - totalCashDrops;

    // Calculate actual counted from denominations if provided
    let finalActualCash = Number(actualCashCounted || 0);
    if (denominations) {
      const denomTotal =
        (denominations.n500 || 0) * 500 +
        (denominations.n200 || 0) * 200 +
        (denominations.n100 || 0) * 100 +
        (denominations.n50 || 0) * 50 +
        (denominations.n20 || 0) * 20 +
        (denominations.n10 || 0) * 10 +
        (denominations.coins || 0);
      if (denomTotal > 0) finalActualCash = denomTotal;
      shift.denominations = denominations;
    }

    const variance = finalActualCash - expectedCash;

    shift.endTime = new Date().toISOString();
    shift.status = 'closed';
    shift.totalSales = Number(totalSales.toFixed(2));
    shift.cashSales = Number(cashSales.toFixed(2));
    shift.upiSales = Number(upiSales.toFixed(2));
    shift.cardSales = Number(cardSales.toFixed(2));
    shift.refundTotal = Number(refundTotal.toFixed(2));
    shift.transactionCount = transactions.length;
    shift.actualCashCounted = Number(finalActualCash.toFixed(2));
    shift.expectedCash = Number(expectedCash.toFixed(2));
    shift.cashVariance = Number(variance.toFixed(2));
    if (notes) shift.notes = notes;

    await shift.save();

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || shift.cashierId,
      userName: req.user?.name || shift.cashierName,
      role: req.user?.role || 'cashier',
      actionType: 'STOCK_ADJUSTMENT',
      details: `Closed Shift ${shift.shiftNumber} (Z-Report). Total Sales: ₹${totalSales}, Cash Counted: ₹${finalActualCash}, Expected: ₹${expectedCash}, Variance: ₹${variance}`,
      ipOrTerminal: terminalId,
    });

    // Final Z-Report Payload
    const zReport = {
      reportType: 'Z-REPORT (DAILY CLOSING)',
      shiftNumber: shift.shiftNumber,
      terminalId: shift.terminalId,
      cashierName: shift.cashierName,
      startTime: shift.startTime,
      endTime: shift.endTime,
      openingFloat: shift.openingFloat,
      totalSales: shift.totalSales,
      paymentBreakdown: {
        cash: shift.cashSales,
        upi: shift.upiSales,
        card: shift.cardSales,
      },
      cashDropsTotal: totalCashDrops,
      expectedCash: shift.expectedCash,
      actualCashCounted: shift.actualCashCounted,
      cashVariance: shift.cashVariance,
      varianceStatus: variance === 0 ? 'BALANCED' : variance > 0 ? 'OVERAGE' : 'SHORTAGE',
      transactionCount: shift.transactionCount,
      refundTotal: shift.refundTotal,
    };

    res.json({
      success: true,
      message: `Shift ${shift.shiftNumber} closed. Z-Report generated successfully.`,
      data: shift,
      zReport,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getShiftHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    const shifts = await ShiftRegister.find().sort({ createdAt: -1 }).limit(30);
    res.json({ success: true, count: shifts.length, data: shifts });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
