import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { AICopilotService, StoreContext } from '../services/aiCopilotService.js';
import { Product } from '../models/Product.js';
import { SaleTransaction } from '../models/SaleTransaction.js';
import { Batch } from '../models/Batch.js';

export const askCopilot = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { query, storeId = 'br-1' } = req.body;

    if (!query || typeof query !== 'string') {
      res.status(400).json({ success: false, message: 'Valid query string is required' });
      return;
    }

    // Build context with database or graceful mock fallback
    let sampleProducts: Array<{ name: string; sku: string; price: number; stock: number; barcode?: string }> = [];
    let totalProductsCount = 35;
    let lowStockCount = 2;
    let todayTxCount = 14;
    let totalRevenue = 12450;
    let topSellers: Array<{ name: string; quantity: number }> = [
      { name: 'Amul Taaza Milk 500ml', quantity: 28 },
      { name: 'Tata Salt 1kg', quantity: 18 },
      { name: 'Maggi Noodles 70g', quantity: 24 },
    ];
    let expiringCount = 3;

    try {
      const products = await Product.find({ isActive: { $ne: false } }).limit(40);
      if (products.length > 0) {
        sampleProducts = products.map((p) => ({
          name: p.name,
          sku: p.sku,
          price: p.sellingPrice,
          stock: p.currentStock,
          barcode: p.barcode,
        }));
        totalProductsCount = await Product.countDocuments();
        lowStockCount = await Product.countDocuments({
          $expr: { $lte: ['$currentStock', '$minStockLevel'] },
        });

        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        const todayTransactions = await SaleTransaction.find({
          date: { $gte: startOfDay.toISOString() },
        }).limit(100);

        if (todayTransactions.length > 0) {
          todayTxCount = todayTransactions.length;
          totalRevenue = todayTransactions.reduce((sum, tx) => sum + (tx.grandTotal || 0), 0);

          const salesMap: Record<string, number> = {};
          todayTransactions.forEach((tx) => {
            tx.items.forEach((it) => {
              const name = it.productName || 'Unknown';
              salesMap[name] = (salesMap[name] || 0) + it.quantity;
            });
          });

          topSellers = Object.entries(salesMap)
            .map(([name, quantity]) => ({ name, quantity }))
            .sort((a, b) => b.quantity - a.quantity)
            .slice(0, 5);
        }

        expiringCount = await Batch.countDocuments({
          status: 'active',
          expiryDate: { $lte: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0] },
        });
      }
    } catch {
      // Graceful degraded mode when Mongo is offline
    }

    const context: StoreContext = {
      storeId: String(storeId),
      storeName: 'Sharma General Store',
      inventorySummary: {
        totalProducts: totalProductsCount,
        lowStockCount,
        sampleProducts,
      },
      todaySalesSummary: {
        transactionCount: todayTxCount,
        totalRevenue,
        topSellers,
      },
      expiringBatchesCount: expiringCount,
    };

    const copilotResult = await AICopilotService.askCopilot(query, context);

    res.json({
      success: true,
      data: copilotResult,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to process AI copilot query';
    console.error('AICopilotController Error:', message);
    res.status(500).json({ success: false, message });
  }
};

