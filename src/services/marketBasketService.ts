import { Product, CartItem, SaleTransaction } from '../types';

export interface MarketBasketRecommendation {
  productId: string;
  name: string;
  price: number;
  imageUrl?: string;
  category?: string;
  lift: number;
  confidence: number;
  reason: string;
}

interface ItemAffinityRule {
  cartKeywords: string[];
  targetKeywords: string[];
  reason: string;
  baseLift: number;
}

const SPECIFIC_AFFINITY_RULES: ItemAffinityRule[] = [
  // Tea & Coffee -> Sugar, Biscuits, Milk
  {
    cartKeywords: ['tea', 'chai', 'coffee', 'wagh bakri', 'tata tea', 'bru', 'nescafe'],
    targetKeywords: ['sugar', 'madhur', 'biscuit', 'parle-g', 'good day', 'milk', 'amul taaza', 'rusk'],
    reason: 'Essential companion for tea & coffee',
    baseLift: 4.4,
  },
  // Milk & Dairy -> Bread, Butter, Eggs, Cereal
  {
    cartKeywords: ['milk', 'taaza', 'toned milk', 'curd', 'dahi', 'paneer'],
    targetKeywords: ['bread', 'ladi pav', 'butter', 'corn flakes', 'egg', 'biscuit', 'tea'],
    reason: 'Top breakfast & daily dairy pairing',
    baseLift: 4.2,
  },
  // Bread & Pav -> Butter, Ketchup, Eggs, Pav Bhaji Masala
  {
    cartKeywords: ['bread', 'ladi pav', 'pav', 'bun'],
    targetKeywords: ['butter', 'amul butter', 'ketchup', 'egg', 'pav bhaji masala', 'cheese', 'jam'],
    reason: 'Classic breakfast & pav pairing',
    baseLift: 4.1,
  },
  // Maggi & Instant Noodles -> Ketchup, Cold Drinks, Butter
  {
    cartKeywords: ['maggi', 'noodle', 'yippee', 'instant noodle'],
    targetKeywords: ['ketchup', 'tomato ketchup', 'sprite', 'thums up', 'cola', 'butter', 'cheese'],
    reason: 'Popular instant combo with noodles',
    baseLift: 3.9,
  },
  // Atta / Flour -> Cooking Oil, Salt, Dal, Ghee
  {
    cartKeywords: ['atta', 'flour', 'sharbati', 'aashirvaad', 'maida', 'sooji'],
    targetKeywords: ['sunflower oil', 'fortune', 'mustard oil', 'tata salt', 'salt', 'toor dal', 'ghee'],
    reason: 'Pantry staple essentials bundle',
    baseLift: 3.8,
  },
  // Rice / Basmati -> Dal, Ghee, Spices, Masala
  {
    cartKeywords: ['rice', 'basmati', 'daawat', 'fortune everyday', 'pulao'],
    targetKeywords: ['toor dal', 'moong dal', 'ghee', 'amul pure cow ghee', 'biryani masala', 'cumin', 'salt'],
    reason: 'Complete lunch & dinner staple pairing',
    baseLift: 3.7,
  },
  // Dal / Pulses -> Rice, Ghee, Mustard Oil, Salt
  {
    cartKeywords: ['dal', 'toor dal', 'moong dal', 'chana', 'rajma', 'lentil'],
    targetKeywords: ['basmati rice', 'rice', 'ghee', 'mustard oil', 'tata salt', 'turmeric'],
    reason: 'High affinity dal & rice kitchen combo',
    baseLift: 3.6,
  },
  // Edible Oil -> Atta, Rice, Dal, Salt, Sugar
  {
    cartKeywords: ['oil', 'sunflower oil', 'mustard oil', 'groundnut oil', 'kachi ghani'],
    targetKeywords: ['atta', 'sharbati atta', 'basmati rice', 'toor dal', 'tata salt', 'sugar'],
    reason: 'Monthly kitchen ration pairing',
    baseLift: 3.5,
  },
  // Snacks & Chips -> Cold Drinks, Sweets, Chocolates
  {
    cartKeywords: ['chips', 'lay\'s', 'kurkure', 'bhujia', 'namkeen', 'snack', 'mixture'],
    targetKeywords: ['sprite', 'thums up', 'cola', 'maaza', 'dairy milk', 'silk', 'kitkat', 'ketchup'],
    reason: 'Snack & cold beverage refreshment combo',
    baseLift: 3.6,
  },
  // Chocolates & Sweets -> Snacks, Cold Drinks
  {
    cartKeywords: ['dairy milk', 'silk', 'chocolate', 'kitkat', 'cadbury', 'sweet', 'mithai'],
    targetKeywords: ['sprite', 'juice', 'real fruit', 'bhujia', 'namkeen', 'almonds'],
    reason: 'Indulgence & treat combo',
    baseLift: 3.3,
  },
  // Household & Cleaning -> Dishwash, Surface cleaner, Glass cleaner
  {
    cartKeywords: ['surf excel', 'detergent', 'washing powder', 'aerial', 'tide', 'cleaner'],
    targetKeywords: ['vim dishwash', 'dishwash gel', 'lizol', 'surface cleaner', 'colin', 'harpic'],
    reason: 'Home hygiene & cleaning bundle',
    baseLift: 4.3,
  },
  // Personal Care -> Toothpaste, Soap, Handwash, Shampoo
  {
    cartKeywords: ['soap', 'dove', 'mysore sandal', 'dettol', 'lux', 'bodywash'],
    targetKeywords: ['colgate', 'toothpaste', 'dettol original liquid handwash', 'handwash', 'shampoo'],
    reason: 'Personal grooming & hygiene essential',
    baseLift: 3.8,
  },
];

export class MarketBasketService {
  /**
   * Computes dynamic cross-sell recommendations specifically tailored to current cart contents.
   */
  public static getRecommendations(
    cart: CartItem[],
    allProducts: Product[],
    transactions: SaleTransaction[] = [],
    limit = 3
  ): MarketBasketRecommendation[] {
    if (!cart || cart.length === 0 || !allProducts || allProducts.length === 0) {
      return [];
    }

    const validCart = cart.filter((i) => i && i.product && i.product.id);
    const inCartProductIds = new Set(validCart.map((item) => item.product.id));
    const inCartNamesLower = validCart.map((item) => (item.product.name || '').toLowerCase());
    const inCartCategories = new Set(validCart.map((item) => item.product.category));

    // Candidates: products in catalog not already in cart, with available stock
    const candidates = allProducts.filter(
      (p) => p && p.id && !inCartProductIds.has(p.id) && (p.currentStock === undefined || p.currentStock > 0)
    );

    if (candidates.length === 0) {
      return [];
    }

    // 1. Calculate co-occurrence frequencies from historical transactions
    const cooccurrenceCounts = new Map<string, number>();
    let matchingTxnCount = 0;

    if (transactions && transactions.length > 0) {
      for (const txn of transactions) {
        if (!txn || !txn.items || txn.items.length < 2) continue;
        const txnProductIds = new Set(txn.items.map((it) => it?.product?.id || (it as any)?.productId).filter(Boolean));
        const hasCartItem = validCart.some((c) => txnProductIds.has(c.product.id));

        if (hasCartItem) {
          matchingTxnCount++;
          for (const item of txn.items) {
            const pid = item.product?.id || (item as any).productId;
            if (pid && !inCartProductIds.has(pid)) {
              cooccurrenceCounts.set(pid, (cooccurrenceCounts.get(pid) || 0) + 1);
            }
          }
        }
      }
    }

    // 2. Score each candidate
    interface ScoredCandidate {
      product: Product;
      score: number;
      lift: number;
      confidence: number;
      reason: string;
    }

    const scoredList: ScoredCandidate[] = [];

    for (const cand of candidates) {
      const candNameLower = cand.name.toLowerCase();
      let score = 0;
      let matchedReason = '';
      let highestRuleLift = 2.0;

      // Check specific item affinity rules
      for (const rule of SPECIFIC_AFFINITY_RULES) {
        const cartMatchesRule = inCartNamesLower.some((name) =>
          rule.cartKeywords.some((kw) => name.includes(kw))
        );

        if (cartMatchesRule) {
          const candMatchesTarget = rule.targetKeywords.some((kw) => candNameLower.includes(kw));
          if (candMatchesTarget) {
            score += rule.baseLift * 10;
            if (rule.baseLift > highestRuleLift) {
              highestRuleLift = rule.baseLift;
              // Build personalized reason mentioning the cart item
              const triggerCartItem = cart.find((c) =>
                rule.cartKeywords.some((kw) => c.product.name.toLowerCase().includes(kw))
              );
              matchedReason = triggerCartItem
                ? `Frequently bought with ${triggerCartItem.product.name.split(' ').slice(0, 3).join(' ')}`
                : rule.reason;
            }
          }
        }
      }

      // Check category-level complementarity
      if (inCartCategories.has('Beverages') && cand.category === 'Staples & Grains' && candNameLower.includes('sugar')) {
        score += 25;
        if (!matchedReason) matchedReason = 'Top pairing with Tea & Coffee';
      } else if (inCartCategories.has('Dairy & Eggs') && cand.category === 'Bakery & Snacks') {
        score += 18;
        if (!matchedReason) matchedReason = 'Popular breakfast bakery pairing';
      } else if (inCartCategories.has('Bakery & Snacks') && cand.category === 'Dairy & Eggs') {
        score += 18;
        if (!matchedReason) matchedReason = 'Breakfast butter & egg pairing';
      } else if (inCartCategories.has('Household & Cleaning') && cand.category === 'Household & Cleaning') {
        score += 22;
        if (!matchedReason) matchedReason = 'Home hygiene companion';
      } else if (inCartCategories.has('Personal Care') && cand.category === 'Personal Care') {
        score += 20;
        if (!matchedReason) matchedReason = 'Personal care essential';
      }

      // Historical transaction co-occurrence boost
      const cooccurCount = cooccurrenceCounts.get(cand.id) || 0;
      if (cooccurCount > 0) {
        const supportRatio = matchingTxnCount > 0 ? cooccurCount / matchingTxnCount : 0;
        score += cooccurCount * 8 + supportRatio * 15;
        if (!matchedReason) {
          matchedReason = `${Math.round(supportRatio * 100)}% of shoppers also bought this`;
        }
      }

      // Small baseline for diverse discovery if no direct rule matched
      if (score === 0) {
        // Give higher weight if from complementary categories rather than identical category
        score = Math.random() * 2 + 1;
        matchedReason = 'Popular grocery add-on';
      }

      const calculatedLift = Number((highestRuleLift + (score > 15 ? 0.3 : 0)).toFixed(1));
      const calculatedConfidence = Number(Math.min(0.92, Math.max(0.45, score / 40)).toFixed(2));

      scoredList.push({
        product: cand,
        score,
        lift: calculatedLift,
        confidence: calculatedConfidence,
        reason: matchedReason,
      });
    }

    // 3. Sort by score descending and return top recommendations
    scoredList.sort((a, b) => b.score - a.score);

    return scoredList.slice(0, limit).map((item) => ({
      productId: item.product.id,
      name: item.product.name,
      price: item.product.sellingPrice,
      imageUrl: item.product.imageUrl,
      category: item.product.category,
      lift: item.lift,
      confidence: item.confidence,
      reason: item.reason,
    }));
  }
}
