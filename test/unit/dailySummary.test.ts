import { describe, it, expect } from 'vitest';
import { DailySummaryService } from '../../src/services/dailySummaryService';
import { INITIAL_PRODUCTS } from '../../src/data/products';
import { SaleTransaction } from '../../src/types';

describe('DailySummaryService (1-Tap WhatsApp Summary Engine)', () => {
  const products = INITIAL_PRODUCTS;

  it('generates a clean WhatsApp-ready summary message', () => {
    const milk = products.find((p) => p.name.toLowerCase().includes('milk'))!;
    const txns: SaleTransaction[] = [
      {
        id: 'txn-sum-1',
        invoiceNumber: 'INV-001',
        date: new Date().toISOString(),
        processedBy: 'owner',
        items: [{ product: milk, quantity: 2, discount: 0 }],
        subtotal: milk.sellingPrice * 2,
        discountTotal: 0,
        taxableSubtotal: milk.sellingPrice * 2,
        cgstTotal: 0,
        sgstTotal: 0,
        igstTotal: 0,
        roundOff: 0,
        grandTotal: milk.sellingPrice * 2,
        payment: { method: 'upi', amount: milk.sellingPrice * 2, status: 'completed' },
        status: 'completed',
      },
    ];

    const summary = DailySummaryService.generateSummary({
      shopName: 'LEDGER Supermarket',
      transactions: txns,
      products,
      batches: [],
      pendingUdhaarTotal: 4500,
      fraudIncidentCount: 0,
    });

    expect(summary.totalSalesAmount).toBe(milk.sellingPrice * 2);
    expect(summary.totalBills).toBe(1);
    expect(summary.formattedText).toContain('LEDGER Daily Summary');
    expect(summary.formattedText).toContain('Real Net Profit');
    expect(summary.formattedText).toContain('Pending Udhaar Balance');
    expect(summary.whatsappUrl).toContain('https://wa.me/?text=');

    // Verify zero emojis
    const emojiRegex = /[\uD83C-\uDBFF\uDC00-\uDFFF\u2600-\u27BF]/;
    expect(emojiRegex.test(summary.formattedText)).toBe(false);

    // Verify CSV generation
    const csv = DailySummaryService.generateSummaryCSV({
      shopName: 'LEDGER Supermarket',
      transactions: txns,
      products,
      batches: [],
      pendingUdhaarTotal: 4500,
      fraudIncidentCount: 0,
    });
    expect(csv).toContain('LEDGER STORE DAILY SALES REPORT');
    expect(csv).toContain('Total Gross Sales');
    expect(csv).toContain('Real Net Realized Profit');
    expect(emojiRegex.test(csv)).toBe(false);
  });
});

