import { describe, it, expect } from 'vitest';
import { CheckoutPayloadSchema, CartItemSchema } from '../../src/schemas/checkoutSchema';

describe('Cart Totals & GST Calculations', () => {
  it('calculates single item tax, taxable amount, and GST split accurately', () => {
    // E.g. MRP ₹112 with 12% GST included
    const unitPrice = 112;
    const quantity = 1;
    const taxRate = 12; // 12% GST
    const discount = 0;

    const netTotal = unitPrice * quantity * (1 - discount / 100);
    const taxable = netTotal / (1 + taxRate / 100);
    const taxVal = netTotal - taxable;
    const cgst = Math.round((taxVal / 2) * 100) / 100;
    const sgst = Math.round((taxVal / 2) * 100) / 100;

    expect(Math.round(taxable * 100) / 100).toBe(100.00);
    expect(cgst).toBe(6.00);
    expect(sgst).toBe(6.00);
    expect(cgst + sgst).toBe(12.00);
    expect(taxable + cgst + sgst).toBeCloseTo(112.00, 2);
  });

  it('calculates item discount and adjusts taxable base proportionally', () => {
    const unitPrice = 200;
    const quantity = 2;
    const discountPct = 10; // 10% discount
    const taxRate = 18; // 18% GST

    const gross = unitPrice * quantity; // 400
    const netTotal = gross * (1 - discountPct / 100); // 360
    const taxable = netTotal / (1 + taxRate / 100); // 360 / 1.18 = 305.0847...
    const taxVal = netTotal - taxable;
    const cgst = Math.round((taxVal / 2) * 100) / 100;
    const sgst = Math.round((taxVal / 2) * 100) / 100;

    expect(netTotal).toBe(360);
    expect(Math.round(taxable * 100) / 100).toBe(305.08);
    expect(cgst + sgst).toBeCloseTo(54.92, 1);
  });

  it('correctly rounds off total to nearest integer or 2 decimals', () => {
    const rawTotal = 345.67;
    const roundOff = Math.round((Math.round(rawTotal) - rawTotal) * 100) / 100;
    const grandTotal = Math.round(rawTotal);

    expect(grandTotal).toBe(346);
    expect(roundOff).toBe(0.33);
    expect(rawTotal + roundOff).toBe(346);
  });

  it('validates cart item schema using Zod', () => {
    const validItem = {
      product: {
        id: 'p-amul-butter',
        name: 'Amul Butter 500g',
        sellingPrice: 285,
        taxRate: 12,
        barcode: '8901262010053',
        sku: 'AMUL-BUT-500',
      },
      quantity: 2,
      unitPrice: 285,
      discountPercent: 5,
      taxRate: 12,
      totalAmount: 541.5,
    };

    const parsed = CartItemSchema.safeParse(validItem);
    expect(parsed.success).toBe(true);
  });

  it('rejects invalid cart with negative quantity or price', () => {
    const invalidItem = {
      product: {
        id: 'p-1',
        name: 'Test',
        sellingPrice: -10,
      },
      quantity: -1,
      unitPrice: -10,
      totalAmount: -10,
    };

    const parsed = CartItemSchema.safeParse(invalidItem);
    expect(parsed.success).toBe(false);
  });

  it('validates checkout payload schema with split payment', () => {
    const payload = {
      storeId: 'BR1',
      items: [
        {
          product: {
            id: 'p-1',
            name: 'Tata Salt 1kg',
            sellingPrice: 28,
            taxRate: 0,
          },
          quantity: 1,
          unitPrice: 28,
          discountPercent: 0,
          taxRate: 0,
          totalAmount: 28,
        },
      ],
      payment: {
        method: 'split',
        split: {
          cash: 20,
          upi: 8,
          card: 0,
        },
      },
      totals: {
        subtotal: 28,
        discountTotal: 0,
        taxableSubtotal: 28,
        cgstTotal: 0,
        sgstTotal: 0,
        igstTotal: 0,
        roundOff: 0,
        grandTotal: 28,
        itemCount: 1,
      },
    };

    const res = CheckoutPayloadSchema.safeParse(payload);
    expect(res.success).toBe(true);
  });
});
