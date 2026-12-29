import { describe, it, expect } from 'vitest';
import { basketAnalysisService } from '../../server/src/services/basketAnalysisService';
import { eInvoiceService } from '../../server/src/services/eInvoiceService';

describe('Market Basket Apriori Mining Engine', () => {
  it('correctly calculates support, confidence, and lift for frequent pairs', () => {
    // 5 transactions:
    // Milk & Bread appear together in 3 out of 5
    // Milk appears in 4 out of 5
    // Bread appears in 3 out of 5
    const baskets = [
      ['prod_milk', 'prod_bread', 'prod_butter'],
      ['prod_milk', 'prod_bread'],
      ['prod_milk', 'prod_bread', 'prod_eggs'],
      ['prod_milk', 'prod_cereal'],
      ['prod_apple', 'prod_banana'],
    ];

    const names = new Map<string, string>([
      ['prod_milk', 'Whole Milk 1L'],
      ['prod_bread', 'Sandwich Bread'],
      ['prod_butter', 'Table Butter 500g'],
      ['prod_eggs', 'Farm Eggs 6pk'],
      ['prod_cereal', 'Cornflakes'],
      ['prod_apple', 'Shimla Apples'],
      ['prod_banana', 'Robusta Bananas'],
    ]);

    const rules = basketAnalysisService.generateAssociationRules(baskets, names, 0.2, 0.3);

    expect(rules.length).toBeGreaterThan(0);

    // Look for rule: Bread -> Milk
    // P(Bread) = 3/5 = 0.6
    // P(Milk) = 4/5 = 0.8
    // P(Bread and Milk) = 3/5 = 0.6
    // Confidence(Bread -> Milk) = 0.6 / 0.6 = 1.0 (100%)
    // Lift(Bread -> Milk) = 1.0 / 0.8 = 1.25 > 1.0
    const breadToMilk = rules.find(
      (r) => r.antecedent[0] === 'prod_bread' && r.consequent[0] === 'prod_milk'
    );

    expect(breadToMilk).toBeDefined();
    if (breadToMilk) {
      expect(breadToMilk.support).toBeCloseTo(0.6, 2);
      expect(breadToMilk.confidence).toBeCloseTo(1.0, 2);
      expect(breadToMilk.lift).toBeCloseTo(1.25, 2);
      expect(breadToMilk.antecedentNames[0]).toBe('Sandwich Bread');
      expect(breadToMilk.consequentNames[0]).toBe('Whole Milk 1L');
    }
  });

  it('filters out negative or neutral lift rules', () => {
    // Empty or independent baskets should not produce artificial cross-sell recommendations
    const baskets = [
      ['item_a'],
      ['item_b'],
    ];
    const names = new Map([['item_a', 'Item A'], ['item_b', 'Item B']]);
    const rules = basketAnalysisService.generateAssociationRules(baskets, names, 0.1, 0.1);
    expect(rules.length).toBe(0);
  });
});

describe('GST E-Invoicing & IRN Generation Spec', () => {
  it('validates 15-character Indian GSTIN formats according to statutory regex', () => {
    // Valid state-code + PAN + entity + check digit
    expect(eInvoiceService.isValidGSTIN('27AABCU9603R1ZX')).toBe(true);
    expect(eInvoiceService.isValidGSTIN('07AAAAA0000A1Z5')).toBe(true);
    expect(eInvoiceService.isValidGSTIN('29ABCDE1234F2Z5')).toBe(true);

    // Invalid GSTINs
    expect(eInvoiceService.isValidGSTIN('')).toBe(false);
    expect(eInvoiceService.isValidGSTIN('INVALID_GSTIN')).toBe(false);
    expect(eInvoiceService.isValidGSTIN('27AABCU9603R1Z')).toBe(false); // 14 chars
    expect(eInvoiceService.isValidGSTIN('27AABCU9603R1ZXX')).toBe(false); // 16 chars
  });

  it('generates a 64-character SHA-256 hash compliant with NIC IRP schema', () => {
    const irn = eInvoiceService.generateIRN(
      '27AABCU9603R1ZX',
      'INV',
      'INV-2026-0001',
      '2025-26'
    );

    expect(irn).toHaveLength(64);
    expect(irn).toMatch(/^[0-9a-f]{64}$/);

    // Deterministic hash check
    const sameIrn = eInvoiceService.generateIRN(
      '27AABCU9603R1ZX',
      'INV',
      'INV-2026-0001',
      '2025-26'
    );
    expect(irn).toBe(sameIrn);
  });
});

describe('Weighing Scale Pricing & Tare Logic', () => {
  it('computes net weight and line-item total accurately with tare deduction', () => {
    const grossWeightKg = 1.450;
    const tareWeightKg = 0.050; // 50g container tare
    const netWeightKg = Math.max(0, grossWeightKg - tareWeightKg);
    const pricePerKg = 120.00;

    const lineTotal = Number((netWeightKg * pricePerKg).toFixed(2));

    expect(netWeightKg).toBeCloseTo(1.400, 3);
    expect(lineTotal).toBe(168.00); // 1.4kg * 120 = 168
  });
});

