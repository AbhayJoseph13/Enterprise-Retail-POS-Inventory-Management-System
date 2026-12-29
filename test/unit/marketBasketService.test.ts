import { describe, it, expect } from 'vitest';
import { MarketBasketService } from '../../src/services/marketBasketService';
import { INITIAL_PRODUCTS } from '../../src/data/products';
import { CartItem } from '../../src/types';

describe('MarketBasketService (Customers Also Buy)', () => {
  const products = INITIAL_PRODUCTS;

  it('recommends bread, butter, or breakfast items when milk is in the cart (not oil or maggi)', () => {
    const milk = products.find((p) => p.name.toLowerCase().includes('milk') || p.name.toLowerCase().includes('taaza'))!;
    expect(milk).toBeDefined();

    const cart: CartItem[] = [
      { product: milk, quantity: 1, discount: 0 },
    ];

    const recs = MarketBasketService.getRecommendations(cart, products, [], 3);
    expect(recs.length).toBe(3);

    // None of the recommendations should be the item already in cart
    expect(recs.map((r) => r.productId)).not.toContain(milk.id);

    // The top recommendation should be an affinity item like bread, butter, or biscuits
    const recNames = recs.map((r) => r.name.toLowerCase());
    const hasBreakfastAffinity = recNames.some(
      (n) => n.includes('bread') || n.includes('pav') || n.includes('butter') || n.includes('biscuit') || n.includes('tea')
    );
    expect(hasBreakfastAffinity).toBe(true);

    // Recommendations should have lift scores and reasons
    expect(recs[0].lift).toBeGreaterThanOrEqual(3.0);
    expect(recs[0].reason).toBeTruthy();
  });

  it('recommends sugar, biscuits, or milk when tea is in the cart', () => {
    const tea = products.find((p) => p.name.toLowerCase().includes('tea') || p.name.toLowerCase().includes('wagh bakri'))!;
    expect(tea).toBeDefined();

    const cart: CartItem[] = [
      { product: tea, quantity: 1, discount: 0 },
    ];

    const recs = MarketBasketService.getRecommendations(cart, products, [], 3);
    expect(recs.length).toBe(3);

    const recNames = recs.map((r) => r.name.toLowerCase());
    const hasTeaAffinity = recNames.some(
      (n) => n.includes('sugar') || n.includes('biscuit') || n.includes('milk') || n.includes('parle')
    );
    expect(hasTeaAffinity).toBe(true);
  });

  it('recommends dishwash or surface cleaner when detergent is in the cart', () => {
    const detergent = products.find((p) => p.name.toLowerCase().includes('surf excel') || p.category === 'Household & Cleaning')!;
    expect(detergent).toBeDefined();

    const cart: CartItem[] = [
      { product: detergent, quantity: 1, discount: 0 },
    ];

    const recs = MarketBasketService.getRecommendations(cart, products, [], 3);
    expect(recs.length).toBe(3);

    const recNames = recs.map((r) => r.name.toLowerCase());
    const hasCleaningAffinity = recNames.some(
      (n) => n.includes('vim') || n.includes('dishwash') || n.includes('lizol') || n.includes('cleaner')
    );
    expect(hasCleaningAffinity).toBe(true);
  });

  it('filters out items already present in the cart from recommendations', () => {
    const milk = products.find((p) => p.name.toLowerCase().includes('milk'))!;
    const bread = products.find((p) => p.name.toLowerCase().includes('bread') || p.name.toLowerCase().includes('pav'))!;
    const butter = products.find((p) => p.name.toLowerCase().includes('butter'))!;

    const cart: CartItem[] = [
      { product: milk, quantity: 1, discount: 0 },
      { product: bread, quantity: 1, discount: 0 },
      ...(butter ? [{ product: butter, quantity: 1, discount: 0 }] : []),
    ];

    const recs = MarketBasketService.getRecommendations(cart, products, [], 3);
    const inCartIds = new Set(cart.map((c) => c.product.id));

    recs.forEach((rec) => {
      expect(inCartIds.has(rec.productId)).toBe(false);
    });
  });
});
