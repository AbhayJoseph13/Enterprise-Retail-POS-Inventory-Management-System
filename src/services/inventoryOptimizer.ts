import { Product, PurchaseOrder, ReorderRecommendation, StockoutRiskLevel } from '../types';

/**
 * Smart Inventory and Reorder Optimization Engine
 *
 * Implements:
 * 1. Lead-Time Demand = Daily Forecast * Supplier Lead Time (days)
 * 2. Safety Stock = Z (Service Level factor) * stdDev(Demand) * sqrt(Lead Time)
 * 3. Reorder Point (ROP) = Lead-Time Demand + Safety Stock
 * 4. Inventory Position = On-Hand Stock + On-Order (Outstanding POs) - Committed/Backorders
 * 5. Suggested Order = max(0, Target Stock - Inventory Position)
 * 6. Pack-size and Case rounding
 * 7. Stockout Risk Classification & Urgency Score
 */

export class InventoryOptimizer {
  // Z-score for 95% service level is approx 1.645
  private static readonly SERVICE_LEVEL_Z = 1.645;

  public static calculateReorderRecommendation(
    product: Product,
    dailyForecast: number,
    demandStdDev: number = 2.5,
    openOrders: PurchaseOrder[] = []
  ): ReorderRecommendation {
    const leadTimeDays = Math.max(1, product.leadTimeDays || 3);
    const currentStock = Math.max(0, product.currentStock);

    // Sum open quantities ordered for this product that have not arrived yet
    const onOrderStock = openOrders
      .filter((po) => po.status === 'ordered' || po.status === 'partially_received')
      .reduce((sum, po) => {
        const item = po.items.find((i) => i.productId === product.id);
        if (!item) return sum;
        const pending = item.quantity - (item.receivedQuantity || 0);
        return sum + Math.max(0, pending);
      }, 0);

    // 1. Inventory Position
    const inventoryPosition = currentStock + onOrderStock;

    // 2. Lead-Time Demand (LTD)
    const leadTimeDemand = Math.round(dailyForecast * leadTimeDays * 10) / 10;

    // 3. Safety Stock (SS)
    // Formula: Z * sqrt(LeadTime * variance_demand)
    const effectiveStdDev = Math.max(1.0, demandStdDev > 0 ? demandStdDev : dailyForecast * 0.35);
    const safetyStockCalculated = Math.round(this.SERVICE_LEVEL_Z * Math.sqrt(leadTimeDays) * effectiveStdDev);
    const safetyStock = Math.max(product.minStockLevel || 5, safetyStockCalculated);

    // 4. Reorder Point (ROP)
    const reorderPoint = Math.round(leadTimeDemand + safetyStock);

    // 5. Target Stock Level
    const targetStock = product.targetStockLevel > 0
      ? product.targetStockLevel
      : Math.round(reorderPoint + (dailyForecast * 7)); // Target 7 days buffer beyond ROP

    // 6. Raw Suggested Order
    const rawSuggestedOrder = Math.max(0, targetStock - inventoryPosition);

    // 7. Case Pack & Minimum Order Quantity (MOQ) Rounding
    const packSize = Math.max(1, product.packSize || 1);
    let recommendedPacks = 0;
    let recommendedUnitsRounded = 0;

    if (rawSuggestedOrder > 0) {
      recommendedPacks = Math.ceil(rawSuggestedOrder / packSize);
      recommendedUnitsRounded = recommendedPacks * packSize;
    }

    // 8. Stockout Risk Classification
    let stockoutRisk: StockoutRiskLevel = 'HEALTHY';
    let urgencyScore = 0;

    // Days until complete stock depletion at forecast burn rate
    const estimatedStockoutDays =
      dailyForecast > 0
        ? Math.round((currentStock / dailyForecast) * 10) / 10
        : currentStock > 0 ? 99 : 0;

    if (currentStock === 0) {
      stockoutRisk = 'CRITICAL';
      urgencyScore = 100;
    } else if (inventoryPosition <= leadTimeDemand) {
      stockoutRisk = 'CRITICAL';
      urgencyScore = 90;
    } else if (inventoryPosition <= reorderPoint) {
      stockoutRisk = 'WARNING';
      urgencyScore = Math.min(85, Math.round(70 + ((reorderPoint - inventoryPosition) / Math.max(1, reorderPoint)) * 20));
    } else if (inventoryPosition > targetStock * 1.5) {
      stockoutRisk = 'OVERSTOCKED';
      urgencyScore = 10;
    } else {
      stockoutRisk = 'HEALTHY';
      urgencyScore = 20;
    }

    const estimatedOrderCost = recommendedUnitsRounded * product.purchasePrice;

    return {
      productId: product.id,
      product,
      currentStock,
      onOrderStock,
      inventoryPosition,
      dailyForecast,
      leadTimeDays,
      leadTimeDemand,
      safetyStock,
      reorderPoint,
      suggestedOrderQuantity: rawSuggestedOrder,
      packSize,
      recommendedPacks,
      recommendedUnitsRounded,
      stockoutRisk,
      estimatedStockoutDays,
      urgencyScore,
      estimatedOrderCost,
    };
  }

  /**
   * Batch process all products to generate prioritized reorder recommendations
   */
  public static generateAllRecommendations(
    products: Product[],
    forecastMap: Map<string, number>,
    openOrders: PurchaseOrder[] = []
  ): ReorderRecommendation[] {
    const list = products.map((prod) => {
      const dailyForecast = forecastMap.get(prod.id) ?? Math.max(2, Math.round(prod.targetStockLevel / 14));
      return this.calculateReorderRecommendation(prod, dailyForecast, dailyForecast * 0.3, openOrders);
    });

    // Sort by urgency score descending (CRITICAL -> WARNING -> HEALTHY -> OVERSTOCKED)
    return list.sort((a, b) => b.urgencyScore - a.urgencyScore);
  }
}
