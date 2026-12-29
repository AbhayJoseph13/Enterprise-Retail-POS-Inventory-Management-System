import { GoogleGenerativeAI } from '@google/generative-ai';

export interface StoreContext {
  storeId?: string;
  storeName?: string;
  inventorySummary: {
    totalProducts: number;
    lowStockCount: number;
    sampleProducts: Array<{ name: string; sku: string; price: number; stock: number; barcode?: string }>;
  };
  todaySalesSummary: {
    transactionCount: number;
    totalRevenue: number;
    topSellers: Array<{ name: string; quantity: number }>;
  };
  expiringBatchesCount?: number;
}

export interface CopilotAction {
  type: 'ADD_TO_CART' | 'APPLY_DISCOUNT' | 'NAVIGATE';
  payload: Record<string, unknown>;
}

export interface CopilotResponse {
  answer: string;
  action?: CopilotAction;
}

// In-memory query cache with 2-minute TTL
interface CacheEntry {
  response: CopilotResponse;
  expiresAt: number;
}
const queryCache = new Map<string, CacheEntry>();
const MAX_CACHE_ENTRIES = 200;

function setCacheEntry(key: string, response: CopilotResponse, expiresAt: number): void {
  if (queryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = queryCache.keys().next().value;
    if (oldestKey !== undefined) queryCache.delete(oldestKey);
  }
  queryCache.set(key, { response, expiresAt });
}

export class AICopilotService {
  private static genAI: GoogleGenerativeAI | null = null;

  private static getClient(): GoogleGenerativeAI | null {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key.startsWith('mock_') || key === 'your_gemini_api_key') {
      return null;
    }
    if (!this.genAI) {
      this.genAI = new GoogleGenerativeAI(key);
    }
    return this.genAI;
  }

  public static async askCopilot(query: string, context: StoreContext): Promise<CopilotResponse> {
    const cleanQuery = query.trim().toLowerCase();
    const cacheKey = `${context.storeId || 'all'}:${cleanQuery}`;
    const now = Date.now();

    // Check cache (2-minute TTL)
    const cached = queryCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.response;
    }

    const systemPrompt = `You are the LEDGER AI Cashier Copilot for an Indian retail supermarket POS terminal.
You have real-time access to the store's current inventory, sales, and product status.
Be concise, helpful, and direct (1-3 sentences max).

Current Store Context:
- Store: ${context.storeName || 'Mumbai Central Supermarket'} (${context.storeId || 'br-1'})
- Total SKUs: ${context.inventorySummary.totalProducts} | Low Stock items: ${context.inventorySummary.lowStockCount}
- Today's Revenue: ₹${context.todaySalesSummary.totalRevenue.toLocaleString('en-IN')} across ${context.todaySalesSummary.transactionCount} sales
- Top Selling Products Today: ${context.todaySalesSummary.topSellers.map((s) => `${s.name} (${s.quantity})`).join(', ') || 'N/A'}
- Sample Catalog & Stock: ${JSON.stringify(context.inventorySummary.sampleProducts.slice(0, 15))}
- Expiring Batches Risk: ${context.expiringBatchesCount ?? 0}

If the user query asks to add a specific item to cart, suggest an action in this exact JSON format at the end of your response:
ACTION: {"type": "ADD_TO_CART", "payload": {"productName": "...", "sku": "...", "quantity": 1}}
If they ask for a discount:
ACTION: {"type": "APPLY_DISCOUNT", "payload": {"percent": 10}}
If they ask to see a specific screen/tab (inventory, forecasting, expiry, reports):
ACTION: {"type": "NAVIGATE", "payload": {"tab": "..."}}`;

    // 1. Try Gemini API if configured
    const client = this.getClient();
    if (client) {
      try {
        const model = client.getGenerativeModel({ model: 'gemini-1.5-flash' });
        const prompt = `${systemPrompt}\n\nCashier Query: "${query}"`;
        const result = await model.generateContent(prompt);
        const text = result.response.text();

        const parsed = this.parseActionFromResponse(text);
        setCacheEntry(cacheKey, parsed, now + 120_000);
        return parsed;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('⛓ [Gemini Copilot] Live API error, trying Groq fallback:', msg);
      }
    }

    // 2. Try Groq API (fast free tier) if GROQ_API_KEY is configured
    const groqKey = (process.env.GROQ_API_KEY || '').trim();
    if (groqKey && !groqKey.startsWith('your_') && !groqKey.startsWith('mock_')) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);
        const groqModel = (process.env.GROQ_MODEL || 'llama-3.1-8b-instant').trim();

        const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${groqKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: groqModel,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: query },
            ],
            temperature: 0.3,
            max_tokens: 300,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (groqRes.ok) {
          const groqData: any = await groqRes.json();
          const text: string = groqData?.choices?.[0]?.message?.content || '';
          if (text.trim()) {
            const parsed = this.parseActionFromResponse(text);
            setCacheEntry(cacheKey, parsed, now + 120_000);
            return parsed;
          }
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('[Groq Copilot] Live API error, using local fallback:', msg);
      }
    }

    // Intelligent local fallback rule engine for instant responses in dev / sandbox
    const fallback = this.generateLocalFallback(query, context);
    setCacheEntry(cacheKey, fallback, now + 120_000);
    return fallback;
  }

  private static parseActionFromResponse(rawText: string): CopilotResponse {
    const actionIndex = rawText.indexOf('ACTION:');
    if (actionIndex === -1) {
      return { answer: rawText.trim() };
    }

    const answer = rawText.slice(0, actionIndex).trim();
    const actionJsonStr = rawText.slice(actionIndex + 7).trim();

    try {
      const action = JSON.parse(actionJsonStr) as CopilotAction;
      return { answer, action };
    } catch {
      return { answer: rawText.trim() };
    }
  }

  private static generateLocalFallback(query: string, context: StoreContext): CopilotResponse {
    const q = query.toLowerCase();

    // 1. Price or stock query
    const match = context.inventorySummary.sampleProducts.find(
      (p) => q.includes(p.name.toLowerCase()) || (p.sku && q.includes(p.sku.toLowerCase()))
    );

    if (match) {
      if (q.includes('price') || q.includes('how much') || q.includes('cost')) {
        return {
          answer: `${match.name} is priced at ₹${match.price.toLocaleString('en-IN')}. Current shelf stock is ${match.stock} units.`,
          action: {
            type: 'ADD_TO_CART',
            payload: { productName: match.name, sku: match.sku, quantity: 1 },
          },
        };
      }
      return {
        answer: `We currently have ${match.stock} units of ${match.name} (SKU: ${match.sku}) in stock at ₹${match.price.toLocaleString('en-IN')}.`,
        action: {
          type: 'ADD_TO_CART',
          payload: { productName: match.name, sku: match.sku, quantity: 1 },
        },
      };
    }

    // 2. Add to cart command
    if (q.startsWith('add ') || q.includes('put in cart')) {
      const words = q.replace('add ', '').replace('to cart', '').replace('put in cart', '').trim();
      const prod = context.inventorySummary.sampleProducts.find((p) => p.name.toLowerCase().includes(words));
      if (prod) {
        return {
          answer: `Ready to add 1x ${prod.name} (₹${prod.price.toLocaleString('en-IN')}) to the active register cart.`,
          action: {
            type: 'ADD_TO_CART',
            payload: { productName: prod.name, sku: prod.sku, quantity: 1 },
          },
        };
      }
    }

    // 3. Top sellers today
    if (q.includes('top seller') || q.includes('best seller') || q.includes('selling today')) {
      const topList = context.todaySalesSummary.topSellers.map((s) => `${s.name} (${s.quantity} units)`).join(', ');
      return {
        answer: `Today's top selling products are: ${topList || 'Amul Butter 500g, Tata Salt, Maggi 70g'}. Total revenue so far is ₹${context.todaySalesSummary.totalRevenue.toLocaleString('en-IN')}.`,
      };
    }

    // 4. Low stock / expiring
    if (q.includes('low stock') || q.includes('out of stock')) {
      return {
        answer: `There are ${context.inventorySummary.lowStockCount} items currently running below their minimum reorder point.`,
        action: {
          type: 'NAVIGATE',
          payload: { tab: 'inventory' },
        },
      };
    }

    if (q.includes('expir') || q.includes('fefo')) {
      return {
        answer: `There are ${context.expiringBatchesCount ?? 4} batches nearing expiry within the next 30 days. Recommend applying clearance markdowns.`,
        action: {
          type: 'NAVIGATE',
          payload: { tab: 'expiry' },
        },
      };
    }

    // Default general assistance
    return {
      answer: `I am your LEDGER Cashier Copilot. Total catalog size is ${context.inventorySummary.totalProducts} items, and today's sales total ₹${context.todaySalesSummary.totalRevenue.toLocaleString('en-IN')}. Ask me about product prices, stock, or top sellers!`,
    };
  }
}

