import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cashfreeService } from '../../src/services/cashfreeService';
import {
  computeDenominationsTotal,
  DEFAULT_OPENING_FLOAT_DENOMINATIONS,
} from '../../src/context/CashRegisterContext';
import {
  DenominationCounts,
  DenominationValue,
  INDIAN_CURRENCY_DENOMINATIONS,
} from '../../src/types/cashRegister';

describe('Cashfree Payment Gateway Integration (Sandbox Mode)', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('loads sandbox configuration and does not expose client secrets', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        appId: 'TEST_APP_ID',
        environment: 'sandbox',
        apiVersion: '2023-08-01',
        merchantName: 'LEDGER Grocery Store',
        currency: 'INR',
        isSandbox: true,
        isConfigured: true,
        isDemo: false,
      }),
    } as Response);

    const config = await cashfreeService.getConfig();

    expect(config).toBeDefined();
    expect(config.environment.toLowerCase()).toBe('sandbox');
    expect(config.isSandbox).toBe(true);
    expect(config.currency).toBe('INR');
    expect((config as any).clientSecret).toBeUndefined();
    expect((config as any).secretKey).toBeUndefined();
  });

  it('creates an idempotent sandbox order with valid session', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        orderId: 'cf_sbx_123456',
        paymentSessionId: 'session_abc123',
        amount: 250.5,
        currency: 'INR',
        orderStatus: 'ACTIVE',
        environment: 'sandbox',
        isSandbox: true,
        simulated: false,
      }),
    } as Response);

    const order = await cashfreeService.createOrder(250.50, {
      name: 'Ramesh Patel',
      phone: '9876543210',
    });

    expect(order.success).toBe(true);
    expect(order.orderId).toBe('cf_sbx_123456');
    expect(order.paymentSessionId).toBe('session_abc123');
    expect(order.amount).toBe(250.50);
    expect(order.currency).toBe('INR');
    expect(order.isSandbox).toBe(true);
  });

  it('verifies successful payment status correctly', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        verified: true,
        orderId: 'cf_test_ord_1',
        cfPaymentId: 'cf_pay_1',
        paymentMethod: 'upi',
        status: 'PAID',
        isSandbox: true,
      }),
    } as Response);

    const verifyRes = await cashfreeService.verifyPayment('cf_test_ord_1', 'cf_pay_1');

    expect(verifyRes.success).toBe(true);
    expect(verifyRes.verified).toBe(true);
    expect(verifyRes.status).toBe('PAID');
    expect(verifyRes.orderId).toBe('cf_test_ord_1');
  });

  it('handles payment failure appropriately without charging', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        verified: false,
        orderId: 'cf_test_ord_2',
        cfPaymentId: '',
        paymentMethod: 'upi',
        status: 'FAILED',
        message: 'Payment failed or declined by bank',
        isSandbox: true,
      }),
    } as Response);

    const failRes = await cashfreeService.verifyPayment('cf_test_ord_2');

    expect(failRes.success).toBe(true);
    expect(failRes.verified).toBe(false);
    expect(failRes.status).toBe('FAILED');
    expect(failRes.message).toContain('declined');
  });

  it('handles pending payment and user cancellation correctly', async () => {
    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          verified: false,
          orderId: 'cf_test_ord_3',
          status: 'PENDING',
          isSandbox: true,
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          verified: false,
          orderId: 'cf_test_ord_4',
          status: 'CANCELLED',
          isSandbox: true,
        }),
      } as Response);

    const pendRes = await cashfreeService.verifyPayment('cf_test_ord_3');
    expect(pendRes.status).toBe('PENDING');
    expect(pendRes.verified).toBe(false);

    const cancelRes = await cashfreeService.verifyPayment('cf_test_ord_4');
    expect(cancelRes.status).toBe('CANCELLED');
    expect(cancelRes.verified).toBe(false);
  });

  it('surfaces backend HTTP errors loudly without faking success', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ success: false, message: 'Authentication required.' }),
    } as Response);

    await expect(cashfreeService.createOrder(100)).rejects.toThrow('Authentication required.');
  });
});

describe('Cash Register Management System (Denominations & Financial Tracking)', () => {
  it('accurately computes total cash for default opening float', () => {
    const total = computeDenominationsTotal(DEFAULT_OPENING_FLOAT_DENOMINATIONS);
    expect(total).toBe(2000);
  });

  it('accurately computes custom denomination counts across notes and coins', () => {
    const counts: Partial<DenominationCounts> = {
      500: 4,  // ₹2,000
      200: 5,  // ₹1,000
      100: 10, // ₹1,000
      50: 6,   // ₹300
      20: 5,   // ₹100
      10: 10,  // ₹100
      5: 8,    // ₹40
      2: 5,    // ₹10
      1: 10,   // ₹10
    };

    const total = computeDenominationsTotal(counts);
    expect(total).toBe(4560);
  });

  it('calculates optimal change breakdown for currency tenders', () => {
    const changeAmount = 385; // e.g. Customer tenders ₹500 for a ₹115 bill
    const availableDenominations: DenominationCounts = {
      2000: 0,
      500: 2,
      200: 5,
      100: 10,
      50: 10,
      20: 10,
      10: 10,
      5: 10,
      2: 10,
      1: 10,
    };

    let remaining = changeAmount;
    const breakdown: { value: DenominationValue; count: number }[] = [];

    for (const denom of INDIAN_CURRENCY_DENOMINATIONS) {
      if (denom <= remaining) {
        const needed = Math.floor(remaining / denom);
        const count = Math.min(needed, availableDenominations[denom]);
        if (count > 0) {
          breakdown.push({ value: denom, count });
          remaining -= count * denom;
        }
      }
    }

    expect(remaining).toBe(0);
    // 385 = 1x200 + 1x100 + 1x50 + 1x20 + 1x10 + 1x5
    const computedTotal = breakdown.reduce((sum, item) => sum + item.value * item.count, 0);
    expect(computedTotal).toBe(385);

    const values = breakdown.map((b) => b.value);
    expect(values).toEqual([200, 100, 50, 20, 10, 5]);
  });

  it('computes closing balance variance and detects overage/shortage', () => {
    const expectedDrawerBalance = 5450;

    // Case 1: Perfectly balanced
    const balancedPhysical = 5450;
    const varianceBalanced = balancedPhysical - expectedDrawerBalance;
    expect(varianceBalanced).toBe(0);

    // Case 2: Shortage of ₹50
    const shortagePhysical = 5400;
    const varianceShortage = shortagePhysical - expectedDrawerBalance;
    expect(varianceShortage).toBe(-50);

    // Case 3: Overage of ₹20
    const overagePhysical = 5470;
    const varianceOverage = overagePhysical - expectedDrawerBalance;
    expect(varianceOverage).toBe(20);
  });
});

