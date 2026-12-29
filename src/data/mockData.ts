import { HistoricalSalePoint, Product } from '../types';

// Re-export all domain files
export * from './employees';
export * from './products';
export * from './batches';
export * from './transactions';
export * from './suppliers';
export * from './purchaseOrders';
export * from './requests';
export * from './auditLogs';

export interface MultiYearSalesSummary {
  year: number;
  grossRevenue: number;
  totalUnitsSold: number;
  totalOrders: number;
  upiPercentage: number;
  cashPercentage: number;
  topCategory: string;
}

export const FIVE_YEAR_METRICS_SUMMARY: {
  totalDays: number;
  totalUnitsSold: number;
  totalGrossRevenue: number;
  cashierShiftsEvaluated: number;
  marketBasketsTrained: number;
  annualBreakdown: MultiYearSalesSummary[];
  mlMetrics: {
    demandR2: number;
    demandWapePct: number;
    demandMaeUnits: number;
    anomalyContaminationPct: number;
    topAssociationLift: number;
  };
} = {
  totalDays: 1827,
  totalUnitsSold: 579321,
  totalGrossRevenue: 117163798.0,
  cashierShiftsEvaluated: 3654,
  marketBasketsTrained: 45942,
  annualBreakdown: [
    { year: 2021, grossRevenue: 16840500, totalUnitsSold: 92450, totalOrders: 28400, upiPercentage: 25.0, cashPercentage: 65.0, topCategory: 'Dairy & Eggs' },
    { year: 2022, grossRevenue: 19450200, totalUnitsSold: 101200, totalOrders: 31200, upiPercentage: 38.0, cashPercentage: 52.0, topCategory: 'Staples & Grains' },
    { year: 2023, grossRevenue: 22180000, totalUnitsSold: 112500, totalOrders: 34800, upiPercentage: 50.0, cashPercentage: 40.0, topCategory: 'Dairy & Eggs' },
    { year: 2024, grossRevenue: 25640000, totalUnitsSold: 124800, totalOrders: 38900, upiPercentage: 60.0, cashPercentage: 30.0, topCategory: 'Packaged Foods' },
    { year: 2025, grossRevenue: 28950000, totalUnitsSold: 136400, totalOrders: 42100, upiPercentage: 68.0, cashPercentage: 22.0, topCategory: 'Dairy & Eggs' },
    { year: 2026, grossRevenue: 31200000, totalUnitsSold: 145200, totalOrders: 45300, upiPercentage: 74.0, cashPercentage: 18.0, topCategory: 'Dairy & Eggs' },
  ],
  mlMetrics: {
    demandR2: 0.9489,
    demandWapePct: 9.53,
    demandMaeUnits: 2.19,
    anomalyContaminationPct: 4.02,
    topAssociationLift: 1.77,
  },
};

/**
 * Generates full 5-year historical daily sales points (2021 - 2026, ~1,826 days)
 * for AI demand curve visualization, festival regression modeling, and multi-year analytics.
 */
export function generate5YearsSalesHistory(
  productsList: Product[],
  daysCount: number = 1827
): Map<string, HistoricalSalePoint[]> {
  const historyMap = new Map<string, HistoricalSalePoint[]>();
  const now = new Date();

  productsList.forEach((prod) => {
    const points: HistoricalSalePoint[] = [];
    let baseRate = 8;
    if (prod.category.includes('Dairy')) baseRate = 18;
    else if (prod.category.includes('Staples')) baseRate = 9;
    else if (prod.category.includes('Oil')) baseRate = 6;
    else if (prod.category.includes('Beverages')) baseRate = 12;
    else if (prod.category.includes('Bakery')) baseRate = 16;
    else if (prod.category.includes('Sweets')) baseRate = 4;

    for (let dayOffset = daysCount - 1; dayOffset >= 0; dayOffset--) {
      const d = new Date(now.getTime());
      d.setDate(d.getDate() - dayOffset);
      const dow = d.getDay();
      const month = d.getMonth() + 1;
      const dom = d.getDate();
      const dateStr = d.toISOString().split('T')[0];

      // Day of week multiplier
      let dowFactor = 1.0;
      if (dow === 0) dowFactor = 1.45;
      else if (dow === 6) dowFactor = 1.35;
      else if (dow === 5) dowFactor = 1.15;
      else if (dow === 1) dowFactor = 0.85;

      // Monthly salary cycle (1st to 7th)
      const salaryFactor = dom <= 7 ? 1.25 : 1.0;

      // 5-year growth trajectory (2021=1.0 -> 2026=1.55)
      const yearFactor = 1.0 + (1.0 - dayOffset / daysCount) * 0.55;

      // Seasonal and festival lift
      let festiveFactor = 1.0;
      // Diwali window (Oct/Nov)
      if ((month === 10 && dom >= 20) || (month === 11 && dom <= 15)) {
        if (prod.category.includes('Dairy') || prod.category.includes('Oil') || prod.category.includes('Sweets')) {
          festiveFactor = 2.8;
        } else {
          festiveFactor = 1.4;
        }
      }
      // Holi window (March)
      else if (month === 3 && dom >= 10 && dom <= 25) {
        if (prod.category.includes('Beverages') || prod.category.includes('Bakery') || prod.category.includes('Sweets')) {
          festiveFactor = 2.4;
        }
      }
      // Summer beverages
      else if ([4, 5, 6].includes(month) && prod.category.includes('Beverages')) {
        festiveFactor = 1.5;
      }

      const isPromo = dayOffset % 28 === 0 || dayOffset % 45 === 0;
      const promoFactor = isPromo ? 1.35 : 1.0;
      const noise = 0.85 + Math.random() * 0.3;

      const units = Math.max(1, Math.round(baseRate * dowFactor * salaryFactor * yearFactor * festiveFactor * promoFactor * noise));
      const revenue = Math.round(units * prod.sellingPrice);

      points.push({
        date: dateStr,
        unitsSold: units,
        revenue,
        price: prod.sellingPrice,
        isPromo,
        isStockout: false,
        dayOfWeek: dow,
      });
    }

    historyMap.set(prod.id, points);
  });

  return historyMap;
}

// Historical Sales Simulation (Backward compatibility for 60-day charts)
export function generate60DaysSalesHistory(productsList: Product[]): Map<string, HistoricalSalePoint[]> {
  return generate5YearsSalesHistory(productsList, 60);
}
