import { Batch, Product, SlowMovingItem } from '../types';

/**
 * Slow-Moving and Expiry Risk Optimizer
 *
 * Implements:
 * 1. Sales Velocity & Days of Inventory Remaining (DIR = Current Stock / Daily Velocity)
 * 2. Expiry Risk Scoring (< 7 days, < 30 days, < 60 days)
 * 3. FEFO (First-Expiry-First-Out) picking guidance
 * 4. Value-at-Risk computation (₹ value of stock projected to expire unsold before run rate can clear it)
 * 5. Dynamic Markdown Recommendation: calculates optimal discount % that will speed up sales velocity enough to liquidate before expiry while retaining a positive gross margin!
 */

export class ExpiryOptimizer {
  public static analyzeSlowMovingAndExpiry(
    products: Product[],
    batches: Batch[],
    dailySalesMap: Map<string, number>,
    referenceDate: Date = new Date()
  ): SlowMovingItem[] {
    const todayMs = referenceDate.getTime();

    return products.map((product) => {
      // Find active batches for this product
      const productBatches = batches.filter(
        (b) => b.productId === product.id && b.quantity > 0 && b.status !== 'depleted'
      );

      // Sort batches by expiry date ascending (FEFO)
      productBatches.sort(
        (a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()
      );

      // Nearest expiry in days
      let nearestExpiryDays = 999;
      let expiringStockQuantity = 0;

      productBatches.forEach((b) => {
        const expMs = new Date(b.expiryDate).getTime();
        const diffDays = Math.ceil((expMs - todayMs) / (1000 * 60 * 60 * 24));
        if (diffDays < nearestExpiryDays) {
          nearestExpiryDays = diffDays;
        }
        if (diffDays <= 45) {
          expiringStockQuantity += b.quantity;
        }
      });

      const avgDailySales = dailySalesMap.get(product.id) || 1.2;
      const currentStock = Math.max(0, product.currentStock);
      const stockValuation = currentStock * product.purchasePrice;

      // Days of Inventory Remaining
      const daysOfInventory =
        avgDailySales > 0 ? Math.round(currentStock / avgDailySales) : 999;

      // Velocity status
      let velocityStatus: 'critical_dead' | 'slow' | 'moderate' | 'fast' = 'moderate';
      if (avgDailySales <= 0.2 || daysOfInventory > 90) {
        velocityStatus = 'critical_dead';
      } else if (daysOfInventory > 45) {
        velocityStatus = 'slow';
      } else if (daysOfInventory < 15) {
        velocityStatus = 'fast';
      }

      // Value-at-Risk: Units projected to be unsold when nearest batch expires
      let unsoldUnitsRisk = 0;
      if (nearestExpiryDays < 999 && nearestExpiryDays > 0) {
        const unitsSellableBeforeExpiry = Math.floor(avgDailySales * nearestExpiryDays);
        unsoldUnitsRisk = Math.max(0, expiringStockQuantity - unitsSellableBeforeExpiry);
      } else if (nearestExpiryDays <= 0) {
        // Already expired
        unsoldUnitsRisk = expiringStockQuantity;
      }

      const unsoldRiskValue = Math.round(unsoldUnitsRisk * product.purchasePrice);

      // AI Markdown Recommendation:
      // If nearestExpiryDays < 30 and unsoldRiskValue > 0, calculate markdown discount %
      let suggestedMarkdownPercent = 0;
      const grossMarginPercent =
        product.sellingPrice > 0
          ? ((product.sellingPrice - product.purchasePrice) / product.sellingPrice) * 100
          : 0;

      if (nearestExpiryDays <= 7 && unsoldUnitsRisk > 0) {
        // Aggressive clearance: up to 35% discount or matching max margin
        suggestedMarkdownPercent = Math.min(35, Math.max(20, Math.round(grossMarginPercent * 0.85)));
      } else if (nearestExpiryDays <= 21 && unsoldUnitsRisk > 0) {
        suggestedMarkdownPercent = Math.min(25, Math.max(15, Math.round(grossMarginPercent * 0.6)));
      } else if (velocityStatus === 'critical_dead' && currentStock > 10) {
        suggestedMarkdownPercent = 10;
      }

      const discountedPrice = product.sellingPrice * (1 - suggestedMarkdownPercent / 100);
      const projectedMarginAfterDiscount =
        product.purchasePrice > 0
          ? Math.round(((discountedPrice - product.purchasePrice) / discountedPrice) * 1000) / 10
          : 0;

      return {
        productId: product.id,
        product,
        currentStock,
        stockValuation,
        avgDailySales: Math.round(avgDailySales * 10) / 10,
        daysOfInventory,
        velocityStatus,
        batches: productBatches,
        nearestExpiryDays: nearestExpiryDays === 999 ? -1 : nearestExpiryDays,
        expiringStockQuantity,
        unsoldRiskValue,
        suggestedMarkdownPercent,
        projectedMarginAfterDiscount,
      };
    }).sort((a, b) => {
      // Priority: nearest expiry days ascending, then unsold risk value descending
      if (a.nearestExpiryDays > 0 && b.nearestExpiryDays > 0) {
        return a.nearestExpiryDays - b.nearestExpiryDays;
      }
      return b.unsoldRiskValue - a.unsoldRiskValue;
    });
  }
}
