import { describe, it, expect } from 'vitest';
import { CopilotService, CopilotContext } from '../../src/services/copilotService';
import { Product } from '../../src/types';

describe('AI Cashier Copilot Local Reasoning Service', () => {
  const sampleProducts: Product[] = [
    {
      id: 'prod-1',
      sku: 'DAI-AMUL-500',
      barcode: '8901262010051',
      name: 'Amul Taaza Fresh Toned Milk 500ml',
      brand: 'Amul',
      category: 'Dairy & Eggs',
      unit: 'pack',
      hsnCode: '0401',
      purchasePrice: 24,
      sellingPrice: 27,
      mrp: 27,
      taxRate: 0,
      minStockLevel: 20,
      targetStockLevel: 80,
      currentStock: 12, // Below minStockLevel -> Low stock!
      supplierId: 'sup-1',
      leadTimeDays: 1,
      packSize: 24,
    },
    {
      id: 'prod-2',
      sku: 'STA-TATA-1KG',
      barcode: '8901030777123',
      name: 'Tata Salt Vacuum Evaporated Iodized Salt 1kg',
      brand: 'Tata',
      category: 'Staples & Grains',
      unit: 'pack',
      hsnCode: '2501',
      purchasePrice: 22,
      sellingPrice: 28,
      mrp: 28,
      taxRate: 0,
      minStockLevel: 25,
      targetStockLevel: 100,
      currentStock: 60,
      supplierId: 'sup-2',
      leadTimeDays: 3,
      packSize: 25,
    },
    {
      id: 'prod-3',
      sku: 'SNK-MAGG-70G',
      barcode: '8901058852410',
      name: 'Maggi 2-Minute Masala Instant Noodles 70g',
      brand: 'Nestle',
      category: 'Packaged Foods',
      unit: 'pack',
      hsnCode: '1902',
      purchasePrice: 11,
      sellingPrice: 14,
      mrp: 14,
      taxRate: 12,
      minStockLevel: 30,
      targetStockLevel: 120,
      currentStock: 75,
      supplierId: 'sup-1',
      leadTimeDays: 2,
      packSize: 48,
    },
  ];

  const context: CopilotContext = {
    products: sampleProducts,
    cart: [
      { product: sampleProducts[0], quantity: 2 },
    ],
    ownerProfile: {
      shopName: 'Sharma General Store',
      ownerName: 'Rajesh Sharma',
      pin: '$2a$10$xyz',
      shopGSTIN: '27AABCU9603R1ZX',
      shopAddress: 'Shop 4, MG Road, Mumbai',
      shopPhone: '9820098200',
      businessType: 'grocery',
      currency: 'INR',
      taxRegistered: true,
    },
  };

  it('greets the cashier and displays store capabilities', () => {
    const res = CopilotService.processQuery('Hello! Who are you?', context);
    expect(res.answer).toContain('Sharma General Store');
    expect(res.answer).toContain('Maggi');
  });

  it('accurately resolves product price and offers Add to Cart action', () => {
    const res = CopilotService.processQuery('How much is Tata Salt?', context);
    expect(res.answer).toContain('₹28');
    expect(res.action).toBeDefined();
    expect(res.action?.type).toBe('ADD_TO_CART');
    expect(res.action?.payload.productName).toContain('Tata Salt');
  });

  it('handles "Add 3 Maggi" natural language command', () => {
    const res = CopilotService.processQuery('Add 3 Maggi to cart', context);
    expect(res.answer).toContain('Maggi');
    expect(res.answer).toContain('₹42'); // 3 * 14
    expect(res.action?.type).toBe('ADD_TO_CART');
    expect(res.action?.payload.quantity).toBe(3);
  });

  it('handles discount requests with 1-click action', () => {
    const res = CopilotService.processQuery('Apply 10% discount', context);
    expect(res.answer).toContain('10%');
    expect(res.action?.type).toBe('APPLY_DISCOUNT');
    expect(res.action?.payload.percent).toBe(10);
  });

  it('identifies low stock items and recommends reordering', () => {
    const res = CopilotService.processQuery('What is low on stock?', context);
    expect(res.answer).toContain('Amul Taaza');
    expect(res.action?.type).toBe('NAVIGATE');
    expect(res.action?.payload.tab).toBe('reorder');
  });

  it('handles tab navigation requests', () => {
    const res = CopilotService.processQuery('Open inventory please', context);
    expect(res.action?.type).toBe('NAVIGATE');
    expect(res.action?.payload.tab).toBe('inventory');
  });

  it('accurately reports current register cart status', () => {
    const res = CopilotService.processQuery("What's in my cart?", context);
    expect(res.answer).toContain('Amul Taaza');
    expect(res.answer).toContain('₹54'); // 2 * 27
  });
});

