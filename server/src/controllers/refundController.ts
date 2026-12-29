import { Request, Response } from 'express';
import { SaleTransaction } from '../models/SaleTransaction.js';
import { RefundRecord } from '../models/RefundRecord.js';
import { Product } from '../models/Product.js';
import { AuditLog } from '../models/AuditLog.js';
import { AuthRequest } from '../middleware/auth.js';

export const processRefund = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { originalInvoiceNumber, itemsToRefund, reason } = req.body;

    if (!originalInvoiceNumber || !itemsToRefund || !itemsToRefund.length) {
      res.status(400).json({ success: false, message: 'Invalid refund payload' });
      return;
    }

    const tx = await SaleTransaction.findOne({ invoiceNumber: originalInvoiceNumber });
    if (!tx) {
      res.status(404).json({ success: false, message: `Invoice ${originalInvoiceNumber} not found` });
      return;
    }

    let totalRefund = 0;

    for (const item of itemsToRefund) {
      totalRefund += Number(item.refundAmount);

      // If item is returned in good condition, restock product
      if (item.restocked) {
        await Product.findOneAndUpdate(
          { customId: item.productId },
          { $inc: { currentStock: item.quantity } }
        );
      }
    }

    const newRefundAmount = (tx.refundAmount || 0) + totalRefund;
    tx.refundAmount = newRefundAmount;
    tx.status = newRefundAmount >= tx.grandTotal ? 'refunded' : 'partially_refunded';
    await tx.save();

    const refundDoc = new RefundRecord({
      customId: `ref-${Date.now()}`,
      originalInvoiceNumber,
      transactionId: tx.customId,
      date: new Date().toISOString(),
      items: itemsToRefund,
      totalRefund,
      processedBy: req.user?.name || 'Manager',
      reason: reason || 'Customer Return',
    });

    await refundDoc.save();

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'u-1',
      userName: req.user?.name || 'Manager',
      role: req.user?.role || 'manager',
      actionType: 'REFUND',
      details: `Processed refund of ₹${totalRefund.toFixed(2)} for Invoice ${originalInvoiceNumber}. Reason: ${reason}`,
      ipOrTerminal: req.ip || 'Terminal-1',
    });

    res.status(201).json({
      success: true,
      data: refundDoc,
      updatedTransaction: tx,
      message: 'Refund processed successfully',
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getRefunds = async (_req: Request, res: Response): Promise<void> => {
  try {
    const refunds = await RefundRecord.find().sort({ createdAt: -1 });
    res.json({ success: true, count: refunds.length, data: refunds });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
