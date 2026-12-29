// Cashfree Payment Gateway Sandbox Service (Real Backend API — no mock fallbacks)

export interface CashfreeConfig {
  appId: string;
  environment: string;
  apiVersion: string;
  merchantName: string;
  currency: string;
  isSandbox: boolean;
  isConfigured: boolean;
  isDemo: boolean;
}

export interface CashfreeOrderResult {
  success: boolean;
  orderId: string;
  paymentSessionId: string;
  amount: number;
  currency: string;
  orderStatus: string;
  environment: string;
  isSandbox: boolean;
  simulated: boolean;
  resumed?: boolean;
}

export interface CashfreeVerifyResult {
  success: boolean;
  verified: boolean;
  orderId: string;
  cfPaymentId: string;
  paymentMethod: string;
  status: 'PAID' | 'FAILED' | 'PENDING' | 'CANCELLED';
  isSandbox: boolean;
  alreadyProcessed?: boolean;
  message?: string;
}

const getApiBase = () => (typeof window !== 'undefined' ? '/api' : 'http://localhost:5000/api');

const getAuthHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (typeof window !== 'undefined') {
    const token = window.localStorage.getItem('ledger_token');
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
};

class CashfreeService {
  private configCache: CashfreeConfig | null = null;
  private cashfreeSdkInstance: any = null;

  /**
   * Fetch Cashfree Sandbox configuration from backend.
   * Client secret is NEVER exposed to the frontend.
   */
  async getConfig(): Promise<CashfreeConfig> {
    if (this.configCache) return this.configCache;

    const res = await fetch(`${getApiBase()}/payment/cashfree/config`, {
      credentials: 'include',
    });

    if (!res.ok) {
      throw new Error(`Failed to load Cashfree configuration (HTTP ${res.status})`);
    }

    const data = (await res.json()) as CashfreeConfig;
    this.configCache = data;
    return data;
  }

  /**
   * Load official Cashfree v3 JS SDK dynamically if not already loaded
   */
  async loadSdk(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    if ((window as any).Cashfree) return true;

    return new Promise((resolve) => {
      const existing = document.querySelector('script[src*="cashfree.js"]');
      if (existing) {
        resolve(true);
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  /**
   * Initialize Cashfree JS SDK instance using server-reported environment mode
   */
  async getSdkInstance(): Promise<any> {
    if (this.cashfreeSdkInstance) return this.cashfreeSdkInstance;

    const loaded = await this.loadSdk();
    if (!loaded || typeof window === 'undefined' || !(window as any).Cashfree) {
      throw new Error('Cashfree JS SDK failed to load. Check your network connection.');
    }

    const config = await this.getConfig();
    const mode = config.environment.toLowerCase() === 'production' ? 'production' : 'sandbox';
    this.cashfreeSdkInstance = (window as any).Cashfree({ mode });
    return this.cashfreeSdkInstance;
  }

  /**
   * Create a real Cashfree Sandbox order via backend API.
   */
  async createOrder(
    amount: number,
    customer?: { name?: string; phone?: string; email?: string },
    existingOrderId?: string
  ): Promise<CashfreeOrderResult> {
    const res = await fetch(`${getApiBase()}/payment/cashfree/create-order`, {
      method: 'POST',
      credentials: 'include',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        amount,
        customerName: customer?.name || 'Walk-in Customer',
        customerPhone: customer?.phone || '9876543210',
        customerEmail: customer?.email || 'customer@ledgerpos.com',
        orderNote: 'LEDGER Retail Checkout',
        existingOrderId,
      }),
    });

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || data?.message || `Cashfree create-order failed (HTTP ${res.status})`);
    }
    return data as CashfreeOrderResult;
  }

  /**
   * Verify Cashfree payment status strictly via backend API against Cashfree PG.
   */
  async verifyPayment(
    orderId: string,
    cfPaymentId?: string,
    _unusedSimulateStatus?: 'PAID' | 'FAILED' | 'PENDING' | 'CANCELLED'
  ): Promise<CashfreeVerifyResult> {
    const res = await fetch(`${getApiBase()}/payment/cashfree/verify`, {
      method: 'POST',
      credentials: 'include',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        order_id: orderId,
        cf_payment_id: cfPaymentId,
      }),
    });

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || data?.message || `Cashfree verify failed (HTTP ${res.status})`);
    }
    return data as CashfreeVerifyResult;
  }

  /**
   * Fetch real-time order status from backend Cashfree endpoint.
   */
  async getOrderStatus(orderId: string): Promise<any> {
    const res = await fetch(`${getApiBase()}/payment/cashfree/order-status/${encodeURIComponent(orderId)}`, {
      credentials: 'include',
      headers: getAuthHeaders(),
    });

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || data?.message || `Cashfree order-status failed (HTTP ${res.status})`);
    }
    return data;
  }
}

export const cashfreeService = new CashfreeService();
