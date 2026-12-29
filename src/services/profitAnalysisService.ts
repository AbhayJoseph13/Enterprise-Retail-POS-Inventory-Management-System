import { Product, Batch, SaleTransaction } from '../types';

export interface ProductProfitMetrics {
  productId: string;
  name: string;
  category: string;
  unitsSold: number;
  grossRevenue: number;
  cogs: number;
  onPaperProfit: number;
  onPaperMarginPct: number;
  spoilageUnits: number;
  spoilageCost: number;
  pgFees: number;
  discountsGiven: number;
  realProfit: number;
  realMarginPct: number;
  isIllusionProduct: boolean;
  verdict: 'HEALTHY' | 'HIGH_REAL_PROFIT' | 'ILLUSION_PROFIT' | 'CRITICAL_LEAKAGE';
  recommendation: string;
}

export interface RealProfitSummary {
  totalRevenue: number;
  totalCOGS: number;
  totalOnPaperProfit: number;
  onPaperMarginPct: number;
  totalSpoilageLoss: number;
  totalPGFees: number;
  totalDiscounts: number;
  totalRealProfit: number;
  realMarginPct: number;
  leakageGap: number; // Difference between on-paper and true cash in hand
  illusionProducts: ProductProfitMetrics[];
  allProducts: ProductProfitMetrics[];
}

export class ProfitAnalysisService {
  /**
   * Computes true realized net profit across products, factoring in:
   * 1. Cost of goods sold (COGS)
   * 2. Transaction payment gateway / card fees (~1.8% on digital transactions)
   * 3. Promotional discounts given at POS
   * 4. Physical batch spoilage / expired inventory (from FEFO batches)
   */
  public static calculateRealProfit(
    products: Product[] = [],
    transactions: SaleTransaction[] = [],
    batches: Batch[] = []
  ): RealProfitSummary {
    const safeProducts = Array.isArray(products) ? products.filter(Boolean) : [];
    const safeTransactions = Array.isArray(transactions) ? transactions.filter(Boolean) : [];
    const safeBatches = Array.isArray(batches) ? batches.filter(Boolean) : [];

    const productStats = new Map<
      string,
      {
        unitsSold: number;
        revenue: number;
        cogs: number;
        discounts: number;
        digitalRevenue: number;
      }
    >();

    // 1. Aggregate sales from transactions
    for (const txn of safeTransactions) {
      if (!txn || txn.status === 'refunded') continue;
      const isDigital = txn.payment?.method === 'upi' || txn.payment?.method === 'card';

      for (const item of (txn.items || [])) {
        if (!item) continue;
        const pid = item.product?.id || (item as any).productId || (item as any).id;
        if (!pid) continue;

        const matchedProduct = item.product || safeProducts.find((p) => p && p.id === pid);
        const qty = item.quantity || 1;
        const sellingPrice =
          matchedProduct?.sellingPrice ??
          item.unitPrice ??
          (item.totalAmount ? item.totalAmount / qty : 0);
        const lineTotal = sellingPrice * qty;
        const disc = ((item.discountPercent || 0) * lineTotal) / 100;
        const cost =
          (matchedProduct?.purchasePrice ?? (sellingPrice * 0.75)) * qty;

        const cur = productStats.get(pid) || {
          unitsSold: 0,
          revenue: 0,
          cogs: 0,
          discounts: 0,
          digitalRevenue: 0,
        };

        cur.unitsSold += qty;
        cur.revenue += lineTotal - disc;
        cur.cogs += cost;
        cur.discounts += disc;
        if (isDigital) {
          cur.digitalRevenue += lineTotal - disc;
        }

        productStats.set(pid, cur);
      }
    }

    // 2. Aggregate spoilage / expired batches
    const spoilageByProduct = new Map<string, { units: number; cost: number }>();
    for (const batch of safeBatches) {
      if (!batch) continue;
      if (batch.status === 'expired') {
        const pId = batch.productId;
        if (!pId) continue;
        const cur = spoilageByProduct.get(pId) || { units: 0, cost: 0 };
        cur.units += batch.quantity || 0;
        cur.cost += (batch.quantity || 0) * (batch.purchaseCost || 0);
        spoilageByProduct.set(pId, cur);
      }
    }

    // 3. Compute metrics per product
    const allMetrics: ProductProfitMetrics[] = [];
    const illusionProducts: ProductProfitMetrics[] = [];

    let totalRevenue = 0;
    let totalCOGS = 0;
    let totalOnPaperProfit = 0;
    let totalRealProfit = 0;
    let totalSpoilageLoss = 0;
    let totalPGFees = 0;
    let totalDiscounts = 0;

    for (const prod of safeProducts) {
      if (!prod || !prod.id) continue;
      const stats = productStats.get(prod.id) || {
        unitsSold: 0,
        revenue: 0,
        cogs: 0,
        discounts: 0,
        digitalRevenue: 0,
      };

      const spoilage = spoilageByProduct.get(prod.id) || { units: 0, cost: 0 };
      const pgFees = stats.digitalRevenue * 0.015; // standard 1.5% blended MDR
      const onPaperProfit = stats.revenue - stats.cogs;
      const onPaperMarginPct = stats.revenue > 0 ? (onPaperProfit / stats.revenue) * 100 : 0;

      // Real Profit formula: Revenue - COGS - PG Fees - Discounts - Spoilage
      const realProfit = onPaperProfit - (pgFees + stats.discounts + spoilage.cost);
      const realMarginPct = stats.revenue > 0 ? (realProfit / stats.revenue) * 100 : 0;

      // Detect 'Illusion Products': High markup on paper (>18%) but near zero or negative real margin!
      const isIllusion =
        (onPaperMarginPct >= 18.0 && realMarginPct <= 4.0) ||
        (realProfit < 0 && onPaperProfit > 0);

      let verdict: ProductProfitMetrics['verdict'] = 'HEALTHY';
      let recommendation = 'Performance aligns with store expectations.';

      if (realProfit < 0) {
        verdict = 'CRITICAL_LEAKAGE';
        recommendation = 'Losing money overall! Cut reorder quantities or negotiate return-to-vendor terms.';
      } else if (isIllusion) {
        verdict = 'ILLUSION_PROFIT';
        recommendation = 'Looks profitable on paper (+30% markup) but spoilage/fees wipe out the gains.';
      } else if (realMarginPct >= 20.0) {
        verdict = 'HIGH_REAL_PROFIT';
        recommendation = 'Top cash generator. Maintain high shelf availability.';
      }

      const metric: ProductProfitMetrics = {
        productId: prod.id,
        name: prod.name,
        category: prod.category,
        unitsSold: stats.unitsSold,
        grossRevenue: Number(stats.revenue.toFixed(2)),
        cogs: Number(stats.cogs.toFixed(2)),
        onPaperProfit: Number(onPaperProfit.toFixed(2)),
        onPaperMarginPct: Number(onPaperMarginPct.toFixed(1)),
        spoilageUnits: spoilage.units,
        spoilageCost: Number(spoilage.cost.toFixed(2)),
        pgFees: Number(pgFees.toFixed(2)),
        discountsGiven: Number(stats.discounts.toFixed(2)),
        realProfit: Number(realProfit.toFixed(2)),
        realMarginPct: Number(realMarginPct.toFixed(1)),
        isIllusionProduct: isIllusion,
        verdict,
        recommendation,
      };

      allMetrics.push(metric);
      if (isIllusion) {
        illusionProducts.push(metric);
      }

      totalRevenue += stats.revenue;
      totalCOGS += stats.cogs;
      totalOnPaperProfit += onPaperProfit;
      totalRealProfit += realProfit;
      totalSpoilageLoss += spoilage.cost;
      totalPGFees += pgFees;
      totalDiscounts += stats.discounts;
    }

    allMetrics.sort((a, b) => b.realProfit - a.realProfit);
    illusionProducts.sort((a, b) => b.spoilageCost - a.spoilageCost);

    const realMarginPct = totalRevenue > 0 ? (totalRealProfit / totalRevenue) * 100 : 0;
    const onPaperMarginPct = totalRevenue > 0 ? (totalOnPaperProfit / totalRevenue) * 100 : 0;

    return {
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalCOGS: Number(totalCOGS.toFixed(2)),
      totalOnPaperProfit: Number(totalOnPaperProfit.toFixed(2)),
      onPaperMarginPct: Number(onPaperMarginPct.toFixed(1)),
      totalSpoilageLoss: Number(totalSpoilageLoss.toFixed(2)),
      totalPGFees: Number(totalPGFees.toFixed(2)),
      totalDiscounts: Number(totalDiscounts.toFixed(2)),
      totalRealProfit: Number(totalRealProfit.toFixed(2)),
      realMarginPct: Number(realMarginPct.toFixed(1)),
      leakageGap: Number((totalOnPaperProfit - totalRealProfit).toFixed(2)),
      illusionProducts,
      allProducts: allMetrics,
    };
  }
}
