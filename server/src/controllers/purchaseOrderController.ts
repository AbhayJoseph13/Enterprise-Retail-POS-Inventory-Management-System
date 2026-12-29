import { Request, Response } from 'express';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { Batch } from '../models/Batch.js';
import { Product } from '../models/Product.js';
import { AuditLog } from '../models/AuditLog.js';
import { AuthRequest } from '../middleware/auth.js';

export const getPurchaseOrders = async (_req: Request, res: Response): Promise<void> => {
  try {
    const orders = await PurchaseOrder.find().sort({ createdAt: -1 });
    const formatted = orders.map((po) => ({
      id: po.customId,
      poNumber: po.poNumber,
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      orderDate: po.orderDate,
      expectedDeliveryDate: po.expectedDeliveryDate,
      status: po.status,
      items: po.items,
      totalAmount: po.totalAmount,
      approvedBy: po.approvedBy,
      notes: po.notes,
    }));

    res.json({ success: true, count: formatted.length, data: formatted });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createPurchaseOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { supplierId, supplierName, items, notes } = req.body;

    if (!supplierId || !items || !items.length) {
      res.status(400).json({ success: false, message: 'Supplier and items are required' });
      return;
    }

    const count = await PurchaseOrder.countDocuments();
    const poNumber = `PO-${new Date().getFullYear()}-${(count + 101).toString()}`;
    const customId = `po-${Date.now()}`;

    const totalAmount = items.reduce(
      (sum: number, it: any) => sum + Number(it.quantity) * Number(it.unitCost),
      0
    );

    const po = new PurchaseOrder({
      customId,
      poNumber,
      supplierId,
      supplierName,
      orderDate: new Date().toISOString(),
      expectedDeliveryDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'pending_approval',
      items,
      totalAmount,
      notes,
    });

    await po.save();

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'u-1',
      userName: req.user?.name || 'Staff',
      role: req.user?.role || 'manager',
      actionType: 'PO_CREATE',
      details: `Generated Purchase Order ${poNumber} for supplier ${supplierName} (Total: ₹${totalAmount.toFixed(2)})`,
      ipOrTerminal: req.ip || 'Terminal-1',
    });

    res.status(201).json({ success: true, data: po });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const approvePurchaseOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const po = await PurchaseOrder.findOne({ customId: id });

    if (!po) {
      res.status(404).json({ success: false, message: 'Purchase Order not found' });
      return;
    }

    po.status = 'ordered';
    po.approvedBy = req.user?.name || 'Owner';
    await po.save();

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'u-1',
      userName: req.user?.name || 'Owner',
      role: req.user?.role || 'owner',
      actionType: 'PO_APPROVE',
      details: `Approved Purchase Order ${po.poNumber} for ₹${po.totalAmount.toFixed(2)}`,
      ipOrTerminal: req.ip || 'Terminal-1',
    });

    res.json({ success: true, data: po, message: 'Purchase Order approved successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const receiveGoods = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { receivedItems } = req.body; // array of { productId, receivedQty, batchNumber, expiryDate }

    const po = await PurchaseOrder.findOne({ customId: id });
    if (!po) {
      res.status(404).json({ success: false, message: 'Purchase Order not found' });
      return;
    }

    for (const item of receivedItems) {
      const { productId, receivedQty, batchNumber, expiryDate } = item;
      const qty = Number(receivedQty);

      if (qty <= 0) continue;

      // Update PO item
      const poItem = po.items.find((it) => it.productId === productId);
      if (poItem) {
        poItem.receivedQuantity = (poItem.receivedQuantity || 0) + qty;
      }

      // Create new Batch in MongoDB
      const batchCount = await Batch.countDocuments();
      await Batch.create({
        customId: `batch-${batchCount + 1}-${Date.now().toString().slice(-4)}`,
        productId,
        batchNumber: batchNumber || `BATCH-${Date.now().toString().slice(-6)}`,
        mfgDate: new Date().toISOString().split('T')[0],
        expiryDate: expiryDate || new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        quantity: qty,
        initialQuantity: qty,
        purchaseCost: poItem?.unitCost || 0,
        receivedDate: new Date().toISOString().split('T')[0],
        status: 'active',
      });

      // Increment product stock
      await Product.findOneAndUpdate(
        { customId: productId },
        { $inc: { currentStock: qty } }
      );
    }

    // Check if fully received
    const allReceived = po.items.every(
      (it) => (it.receivedQuantity || 0) >= it.quantity
    );
    po.status = allReceived ? 'completed' : 'partially_received';
    await po.save();

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'u-1',
      userName: req.user?.name || 'Staff',
      role: req.user?.role || 'inventory_staff',
      actionType: 'GOODS_RECEIVE',
      details: `Received goods for PO ${po.poNumber} (${receivedItems.length} lines received, new status: ${po.status})`,
      ipOrTerminal: req.ip || 'Terminal-1',
    });

    res.json({
      success: true,
      data: po,
      message: 'Goods received, inventory updated, and new batches created successfully',
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
