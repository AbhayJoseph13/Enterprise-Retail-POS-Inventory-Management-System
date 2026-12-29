import { describe, it, expect } from 'vitest';
import { ProfitAnalysisService } from '../../src/services/profitAnalysisService';
import { INITIAL_PRODUCTS } from '../../src/data/products';
import { Batch, SaleTransaction } from '../../src/types';

describe('ProfitAnalysisService (SaathPOS Real Profit Engine)', () => {
  const products = INITIAL_PRODUCTS;

  it('calculates real profit deducting COGS, PG fees, discounts, and expired batch spoilage', () => {
    const milk = products.find((p) => p.name.toLowerCase().includes('milk'))!;
    expect(milk).toBeDefined();

    // 1 sale of 10 milk packets
    const txns: SaleTransaction[] = [
      {
        id: 'txn-1',
        invoiceNumber: 'INV-101',
        date: new Date().toISOString(),
        processedBy: 'owner',
        items: [{ product: milk, quantity: 10, discount: 5 }],
        subtotal: milk.sellingPrice * 10,
        discountTotal: (milk.sellingPrice * 10) * 0.05,
        taxableSubtotal: milk.sellingPrice * 10 * 0.95,
        cgstTotal: 0,
        sgstTotal: 0,
        igstTotal: 0,
        roundOff: 0,
        grandTotal: milk.sellingPrice * 10 * 0.95,
        payment: { method: 'upi', amount: milk.sellingPrice * 10 * 0.95, status: 'completed' },
        status: 'completed',
      },
    ];

    // 2 spoiled/expired milk batches
    const batches: Batch[] = [
      {
        id: 'bat-spoil-1',
        productId: milk.id,
        batchNumber: 'BAT-EXP-01',
        mfgDate: '2026-01-01',
        expiryDate: '2026-02-01',
        quantity: 2,
        initialQuantity: 10,
        purchaseCost: milk.purchasePrice,
        receivedDate: '2026-01-02',
        status: 'expired',
      },
    ];

    const result = ProfitAnalysisService.calculateRealProfit(products, txns, batches);

    expect(result.totalRevenue).toBeGreaterThan(0);
    expect(result.totalSpoilageLoss).toBe(2 * milk.purchasePrice);
    expect(result.totalRealProfit).toBeLessThan(result.totalOnPaperProfit);
    expect(result.leakageGap).toBeGreaterThan(0);
  });

  it('flags illusion products that appear profitable on paper but lose money after spoilage', () => {
    const bread = products.find((p) => p.name.toLowerCase().includes('bread') || p.name.toLowerCase().includes('pav'))!;
    expect(bread).toBeDefined();

    const txns: SaleTransaction[] = [
      {
        id: 'txn-2',
        invoiceNumber: 'INV-102',
        date: new Date().toISOString(),
        processedBy: 'owner',
        items: [{ product: bread, quantity: 5, discount: 0 }],
        subtotal: bread.sellingPrice * 5,
        discountTotal: 0,
        taxableSubtotal: bread.sellingPrice * 5,
        cgstTotal: 0,
        sgstTotal: 0,
        igstTotal: 0,
        roundOff: 0,
        grandTotal: bread.sellingPrice * 5,
        payment: { method: 'cash', amount: bread.sellingPrice * 5, status: 'completed' },
        status: 'completed',
      },
    ];

    // Heavy spoilage of 12 units of expired bread
    const batches: Batch[] = [
      {
        id: 'bat-spoil-bread',
        productId: bread.id,
        batchNumber: 'BAT-EXP-BRD',
        mfgDate: '2026-01-01',
        expiryDate: '2026-01-05',
        quantity: 12,
        initialQuantity: 20,
        purchaseCost: bread.purchasePrice,
        receivedDate: '2026-01-01',
        status: 'expired',
      },
    ];

    const result = ProfitAnalysisService.calculateRealProfit(products, txns, batches);
    const breadMetric = result.allProducts.find((p) => p.productId === bread.id);

    expect(breadMetric).toBeDefined();
    expect(breadMetric?.isIllusionProduct || breadMetric?.verdict === 'CRITICAL_LEAKAGE').toBe(true);
  });
});

