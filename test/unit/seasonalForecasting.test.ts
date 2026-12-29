import { describe, it, expect } from 'vitest';
import { SeasonalFestivalService } from '../../src/services/seasonalFestivalService';
import { Product } from '../../src/types';

describe('Season-Based and Festival-Based AI Demand Prediction Engine', () => {
  const mockGhee: Product = {
    id: 'prod-fest-1',
    sku: 'DAI-AMUL-GHEE-1L',
    barcode: '8901262020012',
    name: 'Amul Pure Cow Ghee 1L Tin',
    brand: 'Amul',
    category: 'Dairy & Eggs',
    unit: 'bottle',
    hsnCode: '0405',
    purchasePrice: 560.0,
    sellingPrice: 650.0,
    mrp: 680.0,
    taxRate: 5,
    minStockLevel: 15,
    targetStockLevel: 75,
    currentStock: 18,
    supplierId: 'sup-1',
    leadTimeDays: 2,
    packSize: 12,
  };

  const mockAlmonds: Product = {
    id: 'prod-fest-2',
    sku: 'STA-HAP-ALM-500G',
    barcode: '8906105820015',
    name: 'Happilo Premium California Almonds 500g',
    brand: 'Happilo',
    category: 'Staples & Grains',
    unit: 'pack',
    hsnCode: '0802',
    purchasePrice: 380.0,
    sellingPrice: 475.0,
    mrp: 525.0,
    taxRate: 5,
    minStockLevel: 12,
    targetStockLevel: 60,
    currentStock: 14,
    supplierId: 'sup-2',
    leadTimeDays: 3,
    packSize: 10,
  };

  const mockJuice: Product = {
    id: 'prod-fest-4',
    sku: 'BEV-REAL-MANGO-1L',
    barcode: '8901207010018',
    name: 'Real Fruit Power Alphonso Mango Juice 1L',
    brand: 'Dabur Real',
    category: 'Beverages',
    unit: 'bottle',
    hsnCode: '2202',
    purchasePrice: 92.0,
    sellingPrice: 120.0,
    mrp: 130.0,
    taxRate: 12,
    minStockLevel: 24,
    targetStockLevel: 96,
    currentStock: 32,
    supplierId: 'sup-4',
    leadTimeDays: 2,
    packSize: 12,
  };

  const mockUmbrella: Product = {
    id: 'prod-fest-5',
    sku: 'HOU-UMB-AUTO-BLK',
    barcode: '8909876543210',
    name: 'All-Weather Windproof Folding Umbrella Black',
    brand: 'Sun & Rain',
    category: 'Household & Cleaning',
    unit: 'pcs',
    hsnCode: '6601',
    purchasePrice: 195.0,
    sellingPrice: 299.0,
    mrp: 349.0,
    taxRate: 12,
    minStockLevel: 10,
    targetStockLevel: 50,
    currentStock: 8,
    supplierId: 'sup-5',
    leadTimeDays: 3,
    packSize: 10,
  };

  const mockHamper: Product = {
    id: 'prod-fest-7',
    sku: 'PAC-DIW-HAMP-ROYAL',
    barcode: '8904004499001',
    name: 'Diwali Celebration Royal Dry Fruits & Sweet Gift Hamper Box',
    brand: 'Festive Treats',
    category: 'Packaged Foods',
    unit: 'pack',
    hsnCode: '2106',
    purchasePrice: 650.0,
    sellingPrice: 899.0,
    mrp: 999.0,
    taxRate: 18,
    minStockLevel: 6,
    targetStockLevel: 35,
    currentStock: 15,
    supplierId: 'sup-4',
    leadTimeDays: 3,
    packSize: 6,
  };

  it('correctly maps Indian calendar dates to retail seasons', () => {
    const summerDate = new Date(2026, 4, 15); // May
    const monsoonDate = new Date(2026, 7, 10); // August
    const autumnDate = new Date(2026, 9, 25); // October
    const winterDate = new Date(2026, 0, 15); // January

    expect(SeasonalFestivalService.getCurrentSeason(summerDate).id).toBe('summer');
    expect(SeasonalFestivalService.getCurrentSeason(monsoonDate).id).toBe('monsoon');
    expect(SeasonalFestivalService.getCurrentSeason(autumnDate).id).toBe('autumn');
    expect(SeasonalFestivalService.getCurrentSeason(winterDate).id).toBe('winter');
  });

  it('predicts substantial surge for pure cow ghee and dry fruits during Diwali', () => {
    const diwali = SeasonalFestivalService.FESTIVALS.find((f) => f.id === 'diwali')!;
    const autumn = SeasonalFestivalService.SEASONS.find((s) => s.id === 'autumn')!;

    const gheeMultiplier = SeasonalFestivalService.calculateProductFestivalMultiplier(
      mockGhee,
      diwali,
      autumn,
      'upcoming'
    );
    const almondMultiplier = SeasonalFestivalService.calculateProductFestivalMultiplier(
      mockAlmonds,
      diwali,
      autumn,
      'upcoming'
    );

    // Ghee and Almonds should see massive festive surge (> 3.0x multiplier)
    expect(gheeMultiplier.multiplier).toBeGreaterThanOrEqual(3.0);
    expect(gheeMultiplier.isHighSurge).toBe(true);
    expect(almondMultiplier.multiplier).toBeGreaterThanOrEqual(3.0);
    expect(almondMultiplier.isHighSurge).toBe(true);
  });

  it('identifies post-festival slump for seasonal gift hampers and recommends clearance markdown', () => {
    const diwali = SeasonalFestivalService.FESTIVALS.find((f) => f.id === 'diwali')!;
    const autumn = SeasonalFestivalService.SEASONS.find((s) => s.id === 'autumn')!;

    const postFestiveHamper = SeasonalFestivalService.calculateProductFestivalMultiplier(
      mockHamper,
      diwali,
      autumn,
      'post_festival_slump'
    );

    expect(postFestiveHamper.isSlump).toBe(true);
    expect(postFestiveHamper.multiplier).toBeLessThan(0.6); // Sharp demand drop
    expect(postFestiveHamper.recommendedMarkdown).toBeGreaterThanOrEqual(25); // Minimum 25% discount recommended
  });

  it('generates accurate reorder quantities and stock deficits for festive planning', () => {
    const predictions = SeasonalFestivalService.predictSeasonalDemand(
      [mockGhee, mockAlmonds, mockHamper],
      'diwali',
      'autumn',
      'upcoming'
    );

    const gheePred = predictions.find((p) => p.product.id === mockGhee.id);
    expect(gheePred).toBeDefined();
    if (gheePred) {
      expect(gheePred.stockDeficit).toBeGreaterThan(0);
      expect(gheePred.actionRequired).toBe('order_now');
      expect(gheePred.reorderQuantity).toBeGreaterThan(0);
      // Reorder quantity should be an exact multiple of the supplier pack size (12)
      expect(gheePred.reorderQuantity % mockGhee.packSize).toBe(0);
    }
  });

  it('converts deficit items to ready-to-order Purchase Order items', () => {
    const predictions = SeasonalFestivalService.predictSeasonalDemand(
      [mockGhee, mockAlmonds],
      'diwali',
      'autumn',
      'upcoming'
    );

    const poItems = SeasonalFestivalService.generateFestivalPOItems(predictions);
    expect(poItems.length).toBeGreaterThan(0);
    poItems.forEach((item) => {
      expect(item.quantity).toBeGreaterThan(0);
      expect(item.totalCost).toBe(item.quantity * item.unitCost);
    });
  });

  it('simulates a 21-day timeline showing pre-festival build-up and post-event drop', () => {
    const diwali = SeasonalFestivalService.FESTIVALS.find((f) => f.id === 'diwali')!;
    const curve = SeasonalFestivalService.generateFestivalSalesCurve(20, diwali, 21);

    expect(curve.length).toBe(21);
    // Peak day (day 12) should have the highest predicted demand
    const peakDay = curve[11];
    expect(peakDay.predictedDemand).toBeGreaterThanOrEqual(20 * diwali.expectedSurgeMultiplier);

    // Days immediately following peak should show slump
    const postDay = curve[13];
    expect(postDay.predictedDemand).toBeLessThan(peakDay.predictedDemand);
  });
});

