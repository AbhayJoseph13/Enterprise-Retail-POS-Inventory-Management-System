import { Product, Batch, SaleTransaction, ReorderRecommendation, SlowMovingItem, OwnerProfile } from '../types';

export interface CopilotContext {
  products: Product[];
  cart?: Array<{ product: Product; quantity: number }>;
  batches?: Batch[];
  recentTransactions?: SaleTransaction[];
  reorderRecommendations?: ReorderRecommendation[];
  slowMovingItems?: SlowMovingItem[];
  ownerProfile?: OwnerProfile;
}

export interface CopilotAction {
  type: 'ADD_TO_CART' | 'APPLY_DISCOUNT' | 'NAVIGATE';
  payload: Record<string, unknown>;
}

export interface CopilotResult {
  answer: string;
  action?: CopilotAction;
}

/**
 * Intelligent Retail Grocery Copilot Engine for LEDGER
 * Operates client-side with real-time local catalog, stock, cart, and sales data.
 * Zero-dependency, offline-first, instant response.
 */
export class CopilotService {
  public static processQuery(rawQuery: string, context: CopilotContext): CopilotResult {
    const query = rawQuery.trim();
    const q = query.toLowerCase();
    const shopName = context.ownerProfile?.shopName || 'LEDGER Store';

    // 1. GREETINGS & CAPABILITIES
    if (/^(hi|hello|hey|namaste|greetings|help|who are you|what can you do)/i.test(q)) {
      return {
        answer: `Namaste! I am your AI Cashier Copilot for ${shopName}. You can ask me for product prices (e.g. "How much is Maggi?"), check shelf stock ("How many Amul Milk left?"), add items to the cart ("Add 2 Tata Salt"), check sales today, or review expiry alerts.`,
      };
    }

    // 2. APPLY DISCOUNT COMMAND (Must explicitly mention discount or %)
    const discountMatch =
      q.match(/(?:apply|give|set|take off)\s+(\d{1,2})\s*(?:%|percent)?\s*(?:discount|off)/i) ||
      q.match(/(\d{1,2})\s*(?:%|percent)\s*(?:discount|off)?/i) ||
      q.match(/discount\s+(?:of\s+)?(\d{1,2})%?/i);
    if (discountMatch) {
      const pct = parseInt(discountMatch[1], 10);
      if (pct > 0 && pct <= 99) {
        return {
          answer: `I have prepared a ${pct}% store discount for this bill. Click Confirm Action to apply it across current cart items.`,
          action: {
            type: 'APPLY_DISCOUNT',
            payload: { percent: pct },
          },
        };
      }
    }

    // 3. ADD TO CART COMMAND (e.g., "Add 2 Amul Milk", "Put 1 Tata Salt in cart", "Add Fortune Oil")
    if (q.startsWith('add ') || q.startsWith('put ') || q.includes('in cart') || q.includes('to cart')) {
      const cleaned = q
        .replace(/^add\s+/i, '')
        .replace(/^put\s+/i, '')
        .replace(/\s+(?:in|to|into)\s+(?:the\s+)?cart/gi, '')
        .trim();

      // Check for quantity in input
      const qtyMatch = cleaned.match(/^(\d+)\s*(?:x|packs?|units?|bottles?|pcs?)?\s+(.+)/i);
      let qty = 1;
      let targetName = cleaned;

      if (qtyMatch) {
        qty = Math.max(1, parseInt(qtyMatch[1], 10));
        targetName = qtyMatch[2].trim();
      }

      const found = this.findBestProductMatch(targetName, context.products);
      if (found) {
        const lineTotal = (found.sellingPrice * qty).toLocaleString('en-IN');
        return {
          answer: `Found ${found.name} at ₹${found.sellingPrice} each. Ready to add ${qty} ${found.unit || 'pack'}(s) for ₹${lineTotal}.`,
          action: {
            type: 'ADD_TO_CART',
            payload: {
              productName: found.name,
              sku: found.sku,
              quantity: qty,
            },
          },
        };
      }
    }

    // 4. NAVIGATION REQUESTS
    if (q.includes('inventory') || q.includes('stock list') || q.includes('catalogue')) {
      return {
        answer: `Opening the Inventory Management tab. You have ${context.products.length} registered SKUs.`,
        action: { type: 'NAVIGATE', payload: { tab: 'inventory' } },
      };
    }
    if (q.includes('supplier') || q.includes('purchase order') || q.includes('vendor')) {
      return {
        answer: 'Opening Suppliers & Purchase Orders tab to manage vendor replenishment.',
        action: { type: 'NAVIGATE', payload: { tab: 'suppliers' } },
      };
    }
    if (q.includes('forecast') || q.includes('ai demand') || q.includes('festival') || q.includes('season')) {
      return {
        answer: 'Navigating to AI Demand Forecasting and Festive Predictions.',
        action: { type: 'NAVIGATE', payload: { tab: 'insights' } },
      };
    }
    if (q.includes('reorder') || q.includes('procure') || q.includes('safety stock')) {
      return {
        answer: 'Navigating to Smart Reorder recommendations.',
        action: { type: 'NAVIGATE', payload: { tab: 'reorder' } },
      };
    }
    if (q.includes('analytic') || q.includes('report') || q.includes('turnover') || q.includes('revenue')) {
      return {
        answer: 'Opening Business Analytics & Performance Dashboard.',
        action: { type: 'NAVIGATE', payload: { tab: 'analytics' } },
      };
    }
    if (q.includes('gst') || q.includes('compliance') || q.includes('tax') || q.includes('hsn')) {
      return {
        answer: 'Opening GST Compliance and HSN summary dashboard.',
        action: { type: 'NAVIGATE', payload: { tab: 'compliance' } },
      };
    }
    if (q.includes('loyalty') || q.includes('customer points') || q.includes('reward')) {
      return {
        answer: 'Opening Loyalty & Customer Rewards dashboard.',
        action: { type: 'NAVIGATE', payload: { tab: 'loyalty' } },
      };
    }
    if (q.includes('pos') || q.includes('billing') || q.includes('register') || q.includes('checkout')) {
      return {
        answer: 'Returning to Register POS Billing.',
        action: { type: 'NAVIGATE', payload: { tab: 'pos' } },
      };
    }

    // 5. TODAY'S SALES & REVENUE SUMMARY
    if (q.includes('sales today') || q.includes('today sales') || q.includes("today's revenue") || q.includes('how much sold') || q.includes('today\'s top')) {
      const txs = context.recentTransactions || [];
      const totalRev = txs.reduce((sum, tx) => sum + (tx.grandTotal || 0), 0);
      const itemCount = txs.reduce((sum, tx) => sum + (tx.items?.length || 0), 0);

      // Top items
      const salesMap: Record<string, number> = {};
      txs.forEach((tx) => {
        (tx.items || []).forEach((item) => {
          const name = (item as any).productName || item.product?.name || 'Item';
          salesMap[name] = (salesMap[name] || 0) + item.quantity;
        });
      });

      const topList = Object.entries(salesMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([name, qty]) => `${name} (${qty})`)
        .join(', ');

      if (txs.length === 0) {
        return {
          answer: `No transactions completed yet today. Register cart is ready to ring up customers! Current inventory holds ${context.products.length} active products.`,
        };
      }

      return {
        answer: `Today's gross revenue stands at ₹${totalRev.toLocaleString('en-IN')} across ${txs.length} bills (${itemCount} items sold). ${topList ? `Top movers: ${topList}.` : ''}`,
      };
    }

    // 6. LOW STOCK & OUT OF STOCK QUERIES
    if (q.includes('low stock') || q.includes('out of stock') || q.includes('running low') || q.includes('need to order') || q.includes('what is low')) {
      const lowStock = context.products.filter((p) => p.currentStock <= p.minStockLevel);
      if (lowStock.length === 0) {
        return {
          answer: `All inventory is healthy! None of your ${context.products.length} products are currently below their reorder safety thresholds.`,
        };
      }

      const sample = lowStock
        .slice(0, 4)
        .map((p) => `${p.name} (${p.currentStock} left, ROP: ${p.minStockLevel})`)
        .join('; ');

      return {
        answer: `There are ${lowStock.length} products currently below their reorder points: ${sample}. Recommend generating a purchase order.`,
        action: {
          type: 'NAVIGATE',
          payload: { tab: 'reorder' },
        },
      };
    }

    // 7. EXPIRY & FEFO QUERIES
    if (q.includes('expir') || q.includes('fefo') || q.includes('spoiled') || q.includes('markdown')) {
      const slow = context.slowMovingItems || [];
      const nearExpiry = slow.filter((s) => s.nearestExpiryDays <= 14);

      if (nearExpiry.length > 0) {
        const list = nearExpiry
          .slice(0, 3)
          .map((s) => `${s.product.name} (${s.nearestExpiryDays} days left, suggested markdown: ${s.suggestedMarkdownPercent}%)`)
          .join('; ');
        return {
          answer: `Alert: ${nearExpiry.length} batch(es) nearing expiry within 14 days: ${list}. Recommend applying clearance markdowns.`,
          action: { type: 'NAVIGATE', payload: { tab: 'expiry' } },
        };
      }

      const batches = context.batches || [];
      const now = Date.now();
      const next30DaysBatches = batches.filter((b) => {
        const diff = (new Date(b.expiryDate).getTime() - now) / (1000 * 60 * 60 * 24);
        return diff > 0 && diff <= 30;
      });

      if (next30DaysBatches.length > 0) {
        return {
          answer: `You have ${next30DaysBatches.length} batches expiring within the next 30 days under FEFO tracking. All items are safe for immediate shelf sale.`,
          action: { type: 'NAVIGATE', payload: { tab: 'expiry' } },
        };
      }

      return {
        answer: 'All active batches have healthy shelf life. No critical expiry risks detected for the next 30 days.',
      };
    }

    // 8. CART STATUS QUERIES
    if (q.includes('in my cart') || q.includes('cart total') || q.includes('current bill') || q.includes('cart items')) {
      const cart = context.cart || [];
      if (cart.length === 0) {
        return {
          answer: 'The register cart is currently empty. Click on any product or scan a barcode to begin billing.',
        };
      }
      const total = cart.reduce((sum, item) => sum + item.product.sellingPrice * item.quantity, 0);
      const itemsList = cart.map((i) => `${i.quantity}x ${i.product.name}`).join(', ');
      return {
        answer: `Cart has ${cart.length} SKU(s) (${itemsList}) with estimated subtotal ₹${total.toLocaleString('en-IN')}. Press Space to proceed to payment.`,
      };
    }

    // 9. PRODUCT PRICE / STOCK LOOKUP
    const matchedProduct = this.findBestProductMatch(q, context.products);
    if (matchedProduct) {
      const stockStatus =
        matchedProduct.currentStock <= matchedProduct.minStockLevel
          ? `Low stock warning (${matchedProduct.currentStock} left)`
          : `${matchedProduct.currentStock} ${matchedProduct.unit || 'pack'}s on hand`;

      if (q.includes('price') || q.includes('how much') || q.includes('cost') || q.includes('rate') || q.includes('mrp')) {
        return {
          answer: `${matchedProduct.name} is priced at ₹${matchedProduct.sellingPrice.toLocaleString('en-IN')} (MRP: ₹${matchedProduct.mrp.toLocaleString('en-IN')}, GST: ${matchedProduct.taxRate}%). Stock: ${stockStatus}.`,
          action: {
            type: 'ADD_TO_CART',
            payload: {
              productName: matchedProduct.name,
              sku: matchedProduct.sku,
              quantity: 1,
            },
          },
        };
      }

      return {
        answer: `${matchedProduct.name} (SKU: ${matchedProduct.sku}): Shelf price is ₹${matchedProduct.sellingPrice.toLocaleString('en-IN')} with ${stockStatus}.`,
        action: {
          type: 'ADD_TO_CART',
          payload: {
            productName: matchedProduct.name,
            sku: matchedProduct.sku,
            quantity: 1,
          },
        },
      };
    }

    // 10. GENERAL STORE FALLBACK
    return {
      answer: `I could not find a specific match for "${query}" in the catalog. You can ask for product prices (e.g. "Price of Tata Salt"), check stock ("How many Fortune Oil left?"), or tell me "Add 2 [Product Name]" to ring up items.`,
    };
  }

  /**
   * Fuzzy / keyword matcher for product names, SKUs, and barcodes
   */
  private static findBestProductMatch(searchPhrase: string, products: Product[]): Product | null {
    if (!searchPhrase || products.length === 0) return null;
    const clean = searchPhrase.toLowerCase().trim();

    // 1. Direct SKU or barcode exact match
    const exact = products.find(
      (p) => p.sku?.toLowerCase() === clean || p.barcode === clean || p.name.toLowerCase() === clean
    );
    if (exact) return exact;

    // 2. Name contains full phrase
    const phraseMatch = products.find((p) => p.name.toLowerCase().includes(clean));
    if (phraseMatch) return phraseMatch;

    // 3. Token-based matching (e.g., "tata salt", "amul milk", "fortune oil", "parle g", "atta")
    // Filter out stop words
    const stopWords = new Set([
      'what', 'is', 'the', 'price', 'of', 'how', 'much', 'cost', 'rate', 'many', 'do',
      'we', 'have', 'in', 'stock', 'left', 'any', 'left', 'add', 'put', 'to', 'cart',
      'can', 'you', 'please', 'check', 'show', 'tell', 'me', 'about', 'a', 'an'
    ]);

    const tokens = clean
      .split(/[^a-z0-9]/)
      .filter((t) => t.length > 1 && !stopWords.has(t));

    if (tokens.length === 0) return null;

    let bestProduct: Product | null = null;
    let maxMatchCount = 0;

    for (const p of products) {
      const targetText = `${p.name} ${p.brand || ''} ${p.sku || ''} ${p.category}`.toLowerCase();
      let matchCount = 0;

      for (const token of tokens) {
        if (targetText.includes(token)) {
          matchCount++;
        }
      }

      if (matchCount > maxMatchCount) {
        maxMatchCount = matchCount;
        bestProduct = p;
      }
    }

    // Require at least one solid token match
    return maxMatchCount > 0 ? bestProduct : null;
  }
}
