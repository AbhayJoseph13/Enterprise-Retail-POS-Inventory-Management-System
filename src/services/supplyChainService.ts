/**
 * LEDGER AI - Supply Chain & Demand Forecasting API Service
 * Connects frontend components to the MongoDB backend AI engines:
 * - Autonomous PO Generation & ROP optimization
 * - FEFO Expiry markdown clearance
 * - Receiving Dock Stock Replenishment
 * - Multi-model Demand Forecasting (Feature ML, Holt-Winters, Moving Average)
 */

export interface BackendReorderItem {
  productId: string;
  productName: string;
  category: string;
  currentStock: number;
  dailyVelocity: number;
  leadTimeDays: number;
  safetyStock: number;
  reorderPoint: number;
  targetStockLevel: number;
  stockoutRisk: 'CRITICAL' | 'WARNING' | 'OPTIMAL' | 'OVERSTOCKED';
  daysUntilStockout: number;
  recommendedOrderQty: number;
  supplierId: string;
  supplierName: string;
  packSize: number;
  unitCost: number;
  totalCost: number;
}

export interface BackendExpiryItem {
  batchId: string;
  batchNumber: string;
  productId: string;
  productName: string;
  category: string;
  currentQuantity: number;
  purchaseCost: number;
  expiryDate: string;
  daysToExpiry: number;
  daysOfSupply: number;
  riskCategory: 'EXPIRED' | 'CRITICAL' | 'WARNING' | 'HEALTHY';
  currentDiscount: number;
  recommendedDiscount: number;
  actionRecommendation: string;
  potentialLossAmount: number;
}

export interface BackendForecastResponse {
  success: boolean;
  productId: string;
  productName: string;
  model: string;
  horizon: number;
  historyData: { date: string; actual: number }[];
  forecastDays: {
    date: string;
    dayName: string;
    forecastDemand: number;
    lowerBound: number;
    upperBound: number;
    isWeekend: boolean;
  }[];
  totalForecast: number;
  avgDailyForecast: number;
  metrics: {
    mae: number;
    wape: number;
    baselineMae: number;
    accuracyScore: number;
    improvementOverBaselinePct: number;
  };
}

const API_BASE = typeof window !== 'undefined' ? '/api' : 'http://localhost:5000/api';

export const supplyChainApi = {
  /**
   * Fetch live AI multi-model demand forecast from backend
   */
  async getProductForecast(
    productId: string,
    horizon: number = 7,
    model: string = 'feature_ml',
    promo: boolean = false,
    discount: number = 0
  ): Promise<BackendForecastResponse | null> {
    try {
      const url = `${API_BASE}/forecast/product/${encodeURIComponent(productId)}?horizon=${horizon}&model=${model}&promo=${promo}&discount=${discount}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const data = await res.json();
      return data;
    } catch (err) {
      console.warn('Live forecast API unavailable, using client engine fallback:', err);
      return null;
    }
  },

  /**
   * Fetch statistical reorder recommendations from backend
   */
  async getReorderRecommendations(): Promise<BackendReorderItem[]> {
    try {
      const res = await fetch(`${API_BASE}/forecast/reorder/recommendations`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const json = await res.json();
      return json.data || [];
    } catch (err) {
      console.warn('Reorder API unavailable:', err);
      return [];
    }
  },

  /**
   * Trigger Autonomous Bulk PO generation for all items at/below ROP
   */
  async autoGenerateBulkPOs(): Promise<{
    success: boolean;
    message: string;
    createdOrders: any[];
  }> {
    try {
      const res = await fetch(`${API_BASE}/forecast/reorder/auto-generate-pos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      console.error('Failed to auto-generate POs:', err);
      return {
        success: false,
        message: err.message || 'Network error triggering bulk PO generation',
        createdOrders: [],
      };
    }
  },

  /**
   * Fetch FEFO expiry & slow-moving batch analysis
   */
  async getExpiryMarkdowns(): Promise<{
    totalBatchesAnalyzed: number;
    criticalCount: number;
    totalRiskValue: number;
    data: BackendExpiryItem[];
  }> {
    try {
      const res = await fetch(`${API_BASE}/forecast/expiry/markdowns`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const json = await res.json();
      return {
        totalBatchesAnalyzed: json.totalBatchesAnalyzed || 0,
        criticalCount: json.criticalCount || 0,
        totalRiskValue: json.totalRiskValue || 0,
        data: json.data || [],
      };
    } catch (err) {
      console.warn('Expiry markdowns API unavailable:', err);
      return { totalBatchesAnalyzed: 0, criticalCount: 0, totalRiskValue: 0, data: [] };
    }
  },

  /**
   * Apply dynamic clearance markdown discount to MongoDB product
   */
  async applyClearanceMarkdown(
    productId: string,
    discountPercent: number
  ): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`${API_BASE}/forecast/expiry/apply-markdown`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, discountPercent }),
      });
      return await res.json();
    } catch (err: any) {
      console.error('Failed to apply markdown:', err);
      return { success: false, message: err.message };
    }
  },

  /**
   * Receive goods and restock shelves for a Purchase Order in MongoDB
   */
  async receivePurchaseOrderGoods(
    poId: string,
    receivedItems: { productId: string; receivedQty: number; batchNumber: string; expiryDate: string }[]
  ): Promise<{ success: boolean; message: string; data?: any }> {
    try {
      const res = await fetch(`${API_BASE}/purchase-orders/${encodeURIComponent(poId)}/receive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receivedItems }),
      });
      return await res.json();
    } catch (err: any) {
      console.error('Failed to receive goods on backend:', err);
      return { success: false, message: err.message };
    }
  },

  /**
   * Approve a Purchase Order in MongoDB
   */
  async approvePurchaseOrder(poId: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`${API_BASE}/purchase-orders/${encodeURIComponent(poId)}/approve`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
      });
      return await res.json();
    } catch (err: any) {
      console.error('Failed to approve PO on backend:', err);
      return { success: false, message: err.message };
    }
  },

  /**
   * Fetch all Purchase Orders from MongoDB
   */
  async getPurchaseOrders(): Promise<any[]> {
    try {
      const res = await fetch(`${API_BASE}/purchase-orders`);
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || [];
    } catch (err) {
      console.warn('Failed to fetch POs:', err);
      return [];
    }
  },

  /**
   * Fetch all Products from MongoDB
   */
  async getProducts(): Promise<any[]> {
    try {
      const res = await fetch(`${API_BASE}/products`);
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || [];
    } catch (err) {
      console.warn('Failed to fetch products:', err);
      return [];
    }
  },
};
