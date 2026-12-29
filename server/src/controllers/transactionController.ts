import { Request, Response } from 'express';
import { Product } from '../models/Product.js';
import { Batch } from '../models/Batch.js';
import { SaleTransaction } from '../models/SaleTransaction.js';
import { AuditLog } from '../models/AuditLog.js';
import { Counter } from '../models/Counter.js';
import { AuthRequest } from '../middleware/auth.js';
import { blockchainService } from '../blockchain/blockchainService.js';
import { ServerCheckoutPayloadSchema } from '../schemas/checkoutSchema.js';
import { Customer } from '../models/Customer.js';
import { LoyaltyTransaction } from '../models/LoyaltyTransaction.js';
import { TIER_CONFIG, calculateTier } from './loyaltyController.js';
import { anomalyDetectionService } from '../services/anomalyDetectionService.js';

export const checkout = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const validationResult = ServerCheckoutPayloadSchema.safeParse(req.body);
    if (!validationResult.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid checkout request data',
        errors: validationResult.error.flatten(),
      });
      return;
    }

    const { items, payment, customerInfo, totals, storeId = 'BR1' } = validationResult.data;

    // Atomic Sequential Invoice Numbering: INV-{STOREID}-{YYYY}-{SEQUENCE}
    const currentYear = new Date().getFullYear();
    const cleanStoreId = (storeId || 'BR1').toString().toUpperCase().replace(/[^A-Z0-9]/g, '');

    const counter = await Counter.findOneAndUpdate(
      { storeId: cleanStoreId, year: currentYear },
      { $inc: { sequence: 1 } },
      { new: true, upsert: true }
    );

    const sequenceFormatted = counter.sequence.toString().padStart(5, '0');
    const invoiceNumber = `INV-${cleanStoreId}-${currentYear}-${sequenceFormatted}`;
    const customId = `tx-${Date.now()}`;

    // Prepare items and perform atomic stock deduction
    const processedItems = [];

    for (const item of items) {
      const prodId = item.product?.id || item.productId;
      const qty = Number(item.quantity);

      // Atomic stock check and decrement on Product document
      const product = await Product.findOneAndUpdate(
        { customId: prodId, currentStock: { $gte: qty } },
        { $inc: { currentStock: -qty } },
        { new: true }
      );

      if (!product) {
        // Find existing to report informative reason
        const existing = await Product.findOne({ customId: prodId });
        if (!existing) {
          res.status(404).json({ success: false, message: `Product ${prodId} not found in catalog.` });
          return;
        }
        res.status(400).json({
          success: false,
          message: `Insufficient stock for '${existing.name}'. Available: ${existing.currentStock}, Requested: ${qty}`,
        });
        return;
      }

      // FEFO Batch deduction server-side (sort by expiryDate ascending)
      let batchId = item.selectedBatch?.id || item.batchId;
      let batchNumber = item.selectedBatch?.batchNumber || item.batchNumber;

      if (batchId) {
        const batch = await Batch.findOne({ customId: batchId });
        if (batch) {
          batch.quantity = Math.max(0, batch.quantity - qty);
          if (batch.quantity === 0) batch.status = 'depleted';
          await batch.save();
          batchNumber = batch.batchNumber;
        }
      } else {
        const activeBatches = await Batch.find({
          productId: prodId,
          status: { $in: ['active', 'near_expiry'] },
          quantity: { $gt: 0 },
        }).sort({ expiryDate: 1 });

        let remainingToDeduct = qty;
        for (const b of activeBatches) {
          if (remainingToDeduct <= 0) break;
          const deductFromThis = Math.min(b.quantity, remainingToDeduct);
          b.quantity -= deductFromThis;
          if (b.quantity === 0) b.status = 'depleted';
          await b.save();
          remainingToDeduct -= deductFromThis;
          if (!batchNumber) {
            batchNumber = b.batchNumber;
            batchId = b.customId;
          }
        }
      }

      processedItems.push({
        productId: prodId,
        productName: item.product?.name || item.productName || product.name,
        sku: item.product?.sku || item.sku || product.sku,
        barcode: item.product?.barcode || item.barcode || product.barcode,
        batchId: batchId || undefined,
        batchNumber: batchNumber || undefined,
        quantity: qty,
        unitPrice: item.unitPrice ?? product.sellingPrice,
        discountPercent: item.discountPercent ?? 0,
        taxRate: item.taxRate ?? product.taxRate,
        taxableAmount: item.taxableAmount ?? 0,
        cgstAmount: item.cgstAmount ?? 0,
        sgstAmount: item.sgstAmount ?? 0,
        igstAmount: item.igstAmount ?? 0,
        totalAmount: item.totalAmount ?? 0,
      });
    }

    const cashier = req.user || {
      customId: 'u-1',
      name: 'Vikram Malhotra',
      role: 'owner',
    };

    const newTransaction = new SaleTransaction({
      customId,
      invoiceNumber,
      date: new Date().toISOString(),
      cashierId: cashier.customId,
      cashierName: cashier.name,
      cashierRole: cashier.role,
      customerName: customerInfo?.name?.trim() || undefined,
      customerPhone: customerInfo?.phone?.trim() || undefined,
      customerGstin: customerInfo?.gstin?.trim() || undefined,
      items: processedItems,
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      taxableSubtotal: totals.taxableSubtotal,
      cgstTotal: totals.cgstTotal,
      sgstTotal: totals.sgstTotal,
      igstTotal: totals.igstTotal,
      roundOff: totals.roundOff,
      grandTotal: totals.grandTotal,
      paymentMethod: payment.method,
      paymentDetails: {
        method: payment.method,
        cashTendered: payment.cashTendered,
        changeReturned: payment.changeReturned,
        upiRef: payment.upiRef,
        cardLast4: payment.cardLast4,
        cashfreeOrderId: payment.cashfreeOrderId,
        cfPaymentId: payment.cfPaymentId,
        cashfreeStatus: payment.cashfreeStatus,
      },
      status: 'completed',
      isOfflineBuffered: false,
    });

    await newTransaction.save();

    // Audit Log Entry
    const audit = new AuditLog({
      customId: `aud-${Date.now()}`,
      action: 'SALE_COMPLETED',
      performedBy: cashier.name,
      role: cashier.role,
      targetEntity: invoiceNumber,
      ipOrTerminal: req.ip || 'Terminal-POS',
      details: `Completed checkout for ₹${totals.grandTotal.toFixed(2)} with method ${payment.method} (${processedItems.length} items)`,
      timestamp: new Date().toISOString(),
    });
    await audit.save();

    // Fire-and-forget blockchain custody handoff
    processedItems.forEach((it) => {
      if (it.batchNumber) {
        blockchainService.recordHandoff(
          it.batchNumber,
          `POS Terminal Checkout (${cleanStoreId})`,
          cashier.name,
          'RETAIL_SALE_DISPATCH',
          'Ambient'
        ).catch(() => {});
      }
    });

    // Fire-and-forget Loyalty points earning if customer phone is provided
    const phone = newTransaction.customerPhone?.replace(/[^0-9+]/g, '');
    if (phone && phone.length >= 10 && !phone.includes('00000')) {
      Customer.findOne({ phone }).then(async (existingCust) => {
        let cust = existingCust;
        if (!cust) {
          cust = new Customer({
            phone,
            name: newTransaction.customerName || 'Walk-in Customer',
            storeId: cleanStoreId,
            loyaltyPoints: 0,
            lifetimePoints: 0,
            tier: 'silver',
            totalSpend: 0,
            visitCount: 0,
            preferences: { categories: [], avgBasketSize: 0 },
          });
        }
        const currentTier = cust.tier;
        const rate = TIER_CONFIG[currentTier]?.pointsPer10Rupees ?? 1.0;
        const earned = Math.floor((totals.grandTotal / 10) * rate);
        const before = cust.loyaltyPoints;
        cust.loyaltyPoints += earned;
        cust.lifetimePoints += earned;
        cust.totalSpend += totals.grandTotal;
        cust.visitCount += 1;
        cust.lastVisitDate = new Date();
        cust.tier = calculateTier(cust.lifetimePoints);
        await cust.save();

        const ltx = new LoyaltyTransaction({
          customerId: cust._id.toString(),
          customerPhone: phone,
          type: 'earn',
          points: earned,
          balanceBefore: before,
          balanceAfter: cust.loyaltyPoints,
          relatedSaleId: newTransaction.customId,
          description: `Earned ${earned} points from Sale ${invoiceNumber}`,
          storeId: cleanStoreId,
        });
        await ltx.save();
      }).catch((e: any) => console.warn('Loyalty earn background note:', e?.message));
    }

    // Fire-and-forget Real-time ML Loss Prevention & Anomaly Detection
    anomalyDetectionService.analyzeTransaction(newTransaction).catch((e: any) => {
      console.warn('Anomaly detection background note:', e?.message);
    });

    res.status(201).json({
      success: true,
      message: 'Checkout completed successfully',
      transaction: newTransaction,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/transactions/discounts/override
 * Requires Manager | Owner authorization.
 */
export const overrideDiscount = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { sku, requestedDiscount, reason } = req.body;
    const authorizer = req.user;

    if (!authorizer || !['manager', 'owner'].includes(authorizer.role)) {
      res.status(403).json({ success: false, message: 'Forbidden: Manager or Owner authorization required.' });
      return;
    }

    if (requestedDiscount === undefined || requestedDiscount < 0 || requestedDiscount > 100) {
      res.status(400).json({ success: false, message: 'Invalid discount percentage (0-100).' });
      return;
    }

    const audit = new AuditLog({
      customId: `aud-${Date.now()}`,
      action: 'DISCOUNT_OVERRIDE_APPROVED',
      performedBy: authorizer.name,
      role: authorizer.role,
      targetEntity: sku || 'ITEM_DISCOUNT',
      ipOrTerminal: req.ip || 'Terminal-POS',
      details: `Approved custom discount of ${requestedDiscount}% for SKU '${sku}'. Reason: ${reason || 'Customer goodwill'}`,
      timestamp: new Date().toISOString(),
    });
    await audit.save();

    res.json({
      success: true,
      authorized: true,
      discountPercent: requestedDiscount,
      approvedBy: {
        id: authorizer.customId,
        name: authorizer.name,
        role: authorizer.role,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getTransactions = async (req: Request, res: Response): Promise<void> => {
  try {
    const { limit = 50, date, cashierId } = req.query;
    const filter: any = {};

    if (date) {
      const startOfDay = new Date(`${date}T00:00:00.000Z`).toISOString();
      const endOfDay = new Date(`${date}T23:59:59.999Z`).toISOString();
      filter.date = { $gte: startOfDay, $lte: endOfDay };
    }

    if (cashierId) {
      filter.cashierId = cashierId;
    }

    const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 200);
    const transactions = await SaleTransaction.find(filter)
      .sort({ createdAt: -1 })
      .limit(safeLimit);

    res.json({ success: true, count: transactions.length, data: transactions });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getTransactionByInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const { invoiceNumber } = req.params;
    const transaction = await SaleTransaction.findOne({ invoiceNumber });

    if (!transaction) {
      res.status(404).json({ success: false, message: 'Transaction not found' });
      return;
    }

    res.json({ success: true, data: transaction });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
