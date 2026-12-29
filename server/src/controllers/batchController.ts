import { Request, Response } from 'express';
import { Batch } from '../models/Batch.js';
import { Product } from '../models/Product.js';
import { AuthRequest } from '../middleware/auth.js';

export const getBatches = async (req: Request, res: Response): Promise<void> => {
  try {
    const { productId, status } = req.query;
    const filter: Record<string, any> = {};

    if (productId) filter.productId = productId;
    if (status) filter.status = status;

    const batches = await Batch.find(filter).sort({ expiryDate: 1 });
    const formatted = batches.map((b) => ({
      id: b.customId,
      productId: b.productId,
      batchNumber: b.batchNumber,
      mfgDate: b.mfgDate,
      expiryDate: b.expiryDate,
      quantity: b.quantity,
      initialQuantity: b.initialQuantity,
      purchaseCost: b.purchaseCost,
      receivedDate: b.receivedDate,
      status: b.status,
    }));

    res.json({ success: true, count: formatted.length, data: formatted });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createBatch = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = req.body;
    const count = await Batch.countDocuments();
    const customId = body.id || `batch-${count + 1}-${Date.now().toString().slice(-4)}`;

    const batch = new Batch({
      ...body,
      customId,
      initialQuantity: body.initialQuantity || body.quantity,
      status: body.quantity > 0 ? (body.status || 'active') : 'depleted',
    });

    await batch.save();

    // Increment corresponding product currentStock
    if (batch.productId && batch.quantity > 0) {
      await Product.findOneAndUpdate(
        { customId: batch.productId },
        { $inc: { currentStock: batch.quantity } }
      );
    }

    res.status(201).json({ success: true, data: batch });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
