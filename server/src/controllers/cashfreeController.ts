import crypto from 'crypto';
import { Request, Response } from 'express';

// In-memory order status cache for fast idempotency checks (backed by Cashfree Sandbox PG API as source of truth)
const processedOrders = new Map<string, {
  orderId: string;
  status: 'ACTIVE' | 'PAID' | 'FAILED' | 'PENDING' | 'CANCELLED';
  amount: number;
  paymentSessionId: string;
  createdAt: number;
  cfPaymentId?: string;
  paymentMethod?: string;
}>();

// Clean up stale cached orders older than 24 hours
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [id, data] of processedOrders.entries()) {
    if (now - data.createdAt > 24 * 60 * 60 * 1000) {
      processedOrders.delete(id);
    }
  }
}, 60 * 60 * 1000);
cleanupTimer.unref?.();

/**
 * Resolve Cashfree Gateway Configuration strictly from environment variables.
 */
const getCashfreeCredentials = () => {
  const appId = (process.env.CASHFREE_CLIENT_ID || process.env.CASHFREE_APP_ID || '').trim();
  const secretKey = (process.env.CASHFREE_CLIENT_SECRET || process.env.CASHFREE_SECRET_KEY || '').trim();
  const apiVersion = (process.env.CASHFREE_API_VERSION || '2023-08-01').trim();

  const rawEnv = (process.env.CASHFREE_ENV || process.env.CASHFREE_ENVIRONMENT || 'SANDBOX').toUpperCase();
  const isProduction = rawEnv === 'PRODUCTION';
  const environment = isProduction ? 'production' : 'sandbox';
  const merchantName = process.env.CASHFREE_MERCHANT_NAME || 'LEDGER Grocery Store';
  const isConfigured = Boolean(appId && secretKey && !appId.startsWith('TEST_CF_DEMO'));

  const baseUrl = isProduction
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg';

  return { appId, secretKey, apiVersion, environment, isProduction, merchantName, isConfigured, baseUrl };
};

/**
 * GET /api/payment/cashfree/config
 * Returns public configuration for Cashfree JS SDK initialization.
 * NEVER leaks secretKey or sensitive merchant secrets to the client.
 */
export const getCashfreeConfig = async (_req: Request, res: Response): Promise<void> => {
  const { appId, environment, apiVersion, merchantName, isConfigured, isProduction } = getCashfreeCredentials();

  res.json({
    success: true,
    appId,
    environment,
    apiVersion,
    merchantName,
    currency: 'INR',
    isSandbox: !isProduction,
    isConfigured,
    isDemo: false,
  });
};

/**
 * POST /api/payment/cashfree/create-order
 * Always calls the real Cashfree PG Orders API. Fails loudly on missing credentials or API errors.
 */
export const createOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const { amount, customerPhone, customerName, customerEmail, orderNote, existingOrderId } = req.body;

    if (!amount || typeof amount !== 'number' || amount <= 0) {
      res.status(400).json({ success: false, error: 'Valid numeric amount greater than 0 is required' });
      return;
    }

    const { appId, secretKey, apiVersion, isConfigured, baseUrl, environment, isProduction } = getCashfreeCredentials();
    if (!isConfigured) {
      res.status(503).json({
        success: false,
        error: 'Cashfree API credentials are not configured on the server (set CASHFREE_CLIENT_ID and CASHFREE_CLIENT_SECRET in server/.env).',
      });
      return;
    }

    // Resume an existing active/paid order to prevent duplicates
    if (existingOrderId && processedOrders.has(existingOrderId)) {
      const existing = processedOrders.get(existingOrderId)!;
      if (existing.status === 'ACTIVE' || existing.status === 'PAID') {
        res.json({
          success: true,
          orderId: existing.orderId,
          paymentSessionId: existing.paymentSessionId,
          amount: existing.amount,
          currency: 'INR',
          orderStatus: existing.status,
          environment,
          isSandbox: !isProduction,
          simulated: false,
          resumed: true,
        });
        return;
      }
    }

    const orderId = `cf_${isProduction ? 'prd' : 'sbx'}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const sanitizedPhone = String(customerPhone || '9876543210').replace(/\D/g, '').slice(-10) || '9876543210';
    const clientCustomerId = `cust_${Date.now().toString().slice(-6)}`;
    const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
    const requestOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    const frontendOrigin = allowedOrigins.includes(requestOrigin) ? requestOrigin : allowedOrigins[0] || 'http://localhost:5173';

    const cfResponse = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: {
        'x-client-id': appId,
        'x-client-secret': secretKey,
        'x-api-version': apiVersion,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        order_id: orderId,
        order_amount: Number(amount.toFixed(2)),
        order_currency: 'INR',
        customer_details: {
          customer_id: clientCustomerId,
          customer_name: customerName || 'Walk-in Customer',
          customer_email: customerEmail || 'customer@ledgerpos.com',
          customer_phone: sanitizedPhone,
        },
        order_meta: {
          return_url: `${frontendOrigin}/?order_id=${orderId}`,
        },
        order_note: orderNote || 'LEDGER Retail Checkout',
      }),
    });

    const data: any = await cfResponse.json().catch(() => ({}));
    if (!cfResponse.ok) {
      console.error('[Cashfree API] Order creation failed:', cfResponse.status, data);
      res.status(502).json({
        success: false,
        error: data?.message || `Cashfree API returned HTTP ${cfResponse.status}`,
        code: data?.code,
        details: data,
      });
      return;
    }

    processedOrders.set(data.order_id, {
      orderId: data.order_id,
      status: 'ACTIVE',
      amount: data.order_amount,
      paymentSessionId: data.payment_session_id,
      createdAt: Date.now(),
    });

    res.json({
      success: true,
      orderId: data.order_id,
      paymentSessionId: data.payment_session_id,
      amount: data.order_amount,
      currency: data.order_currency,
      orderStatus: data.order_status,
      environment,
      isSandbox: !isProduction,
      simulated: false,
    });
  } catch (error: any) {
    console.error('[Cashfree API] Network/server error during createOrder:', error);
    res.status(502).json({
      success: false,
      error: 'Unable to reach Cashfree API',
      details: error?.message,
    });
  }
};

/**
 * GET /api/payment/cashfree/order-status/:orderId
 * Fetches real-time status of an order directly from Cashfree PG API.
 */
export const getOrderStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const orderId = String(req.params.orderId || '');
    if (!orderId) {
      res.status(400).json({ success: false, error: 'Order ID is required' });
      return;
    }

    const { appId, secretKey, apiVersion, isConfigured, baseUrl, isProduction } = getCashfreeCredentials();
    if (!isConfigured) {
      res.status(503).json({ success: false, error: 'Cashfree API credentials are not configured on the server.' });
      return;
    }

    const cfResponse = await fetch(`${baseUrl}/orders/${encodeURIComponent(orderId)}`, {
      method: 'GET',
      headers: {
        'x-client-id': appId,
        'x-client-secret': secretKey,
        'x-api-version': apiVersion,
        'Content-Type': 'application/json',
      },
    });

    const data: any = await cfResponse.json().catch(() => ({}));
    if (!cfResponse.ok) {
      res.status(cfResponse.status === 404 ? 404 : 502).json({
        success: false,
        error: data?.message || `Cashfree API returned HTTP ${cfResponse.status}`,
        details: data,
      });
      return;
    }

    res.json({
      success: true,
      orderId: data.order_id,
      orderStatus: data.order_status,
      orderAmount: data.order_amount,
      orderCurrency: data.order_currency,
      customerDetails: data.customer_details,
      isSandbox: !isProduction,
      simulated: false,
    });
  } catch (error: any) {
    res.status(502).json({ success: false, error: 'Failed to retrieve order status from Cashfree', details: error?.message });
  }
};

/**
 * POST /api/payment/cashfree/verify
 * Strictly verifies payment status against the real Cashfree PG API.
 * NEVER returns a simulated PAID response.
 */
export const verifyPayment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { order_id } = req.body;

    if (!order_id) {
      res.status(400).json({ success: false, error: 'Order ID is required' });
      return;
    }

    const existing = processedOrders.get(order_id);
    if (existing && existing.status === 'PAID') {
      const { isProduction: isProd } = getCashfreeCredentials();
      res.json({
        success: true,
        verified: true,
        orderId: order_id,
        cfPaymentId: existing.cfPaymentId || '',
        paymentMethod: existing.paymentMethod || 'UPI',
        status: 'PAID',
        isSandbox: !isProd,
        alreadyProcessed: true,
        message: 'Order was already verified and fulfilled',
      });
      return;
    }

    const { appId, secretKey, apiVersion, isConfigured, baseUrl, isProduction } = getCashfreeCredentials();
    if (!isConfigured) {
      res.status(503).json({ success: false, error: 'Cashfree API credentials are not configured on the server.' });
      return;
    }

    const cfResponse = await fetch(`${baseUrl}/orders/${encodeURIComponent(order_id)}/payments`, {
      method: 'GET',
      headers: {
        'x-client-id': appId,
        'x-client-secret': secretKey,
        'x-api-version': apiVersion,
        'Content-Type': 'application/json',
      },
    });

    const payments: any = await cfResponse.json().catch(() => []);
    if (!cfResponse.ok) {
      res.status(cfResponse.status === 404 ? 404 : 502).json({
        success: false,
        verified: false,
        orderId: order_id,
        status: 'FAILED',
        error: payments?.message || `Cashfree API returned HTTP ${cfResponse.status}`,
      });
      return;
    }

    if (Array.isArray(payments) && payments.length > 0) {
      const successfulPayment = payments.find((p: any) => p.payment_status === 'SUCCESS');
      if (successfulPayment) {
        if (existing) {
          existing.status = 'PAID';
          existing.cfPaymentId = String(successfulPayment.cf_payment_id);
          existing.paymentMethod = successfulPayment.payment_group || 'UPI';
        }
        res.json({
          success: true,
          verified: true,
          orderId: order_id,
          cfPaymentId: String(successfulPayment.cf_payment_id),
          paymentMethod: successfulPayment.payment_group || 'UPI',
          status: 'PAID',
          isSandbox: !isProduction,
          raw: successfulPayment,
        });
        return;
      }

      const failedPayment = payments.find((p: any) => p.payment_status === 'FAILED');
      if (failedPayment) {
        if (existing) existing.status = 'FAILED';
        res.json({
          success: true,
          verified: false,
          orderId: order_id,
          cfPaymentId: String(failedPayment.cf_payment_id || ''),
          paymentMethod: failedPayment.payment_group || 'UPI',
          status: 'FAILED',
          message: failedPayment.payment_message || 'Payment failed or declined by bank',
          isSandbox: !isProduction,
        });
        return;
      }

      const cancelledPayment = payments.find((p: any) => p.payment_status === 'USER_DROPPED' || p.payment_status === 'CANCELLED');
      if (cancelledPayment) {
        if (existing) existing.status = 'CANCELLED';
        res.json({
          success: true,
          verified: false,
          orderId: order_id,
          cfPaymentId: String(cancelledPayment.cf_payment_id || ''),
          paymentMethod: cancelledPayment.payment_group || 'UPI',
          status: 'CANCELLED',
          message: 'Payment was cancelled by customer',
          isSandbox: !isProduction,
        });
        return;
      }
    }

    res.json({
      success: true,
      verified: false,
      orderId: order_id,
      cfPaymentId: '',
      paymentMethod: '',
      status: 'PENDING',
      isSandbox: !isProduction,
      message: 'Awaiting payment confirmation from Cashfree',
    });
  } catch (error: any) {
    console.error('[Cashfree API] Network/server error during verifyPayment:', error);
    res.status(502).json({
      success: false,
      verified: false,
      error: 'Unable to verify payment with Cashfree API',
      details: error?.message,
    });
  }
};

/**
 * POST /api/payment/cashfree/webhook
 * Handles asynchronous payment gateway webhooks from Cashfree with HMAC-SHA256 verification.
 */
export const handleWebhook = async (req: Request, res: Response): Promise<void> => {
  try {
    const { secretKey, isConfigured } = getCashfreeCredentials();
    const signature = req.headers['x-webhook-signature'] as string | undefined;
    const timestamp = req.headers['x-webhook-timestamp'] as string | undefined;

    if (isConfigured && secretKey) {
      if (!signature || !timestamp) {
        res.status(401).json({ success: false, message: 'Missing webhook signature headers.' });
        return;
      }
      const signedPayload = `${timestamp}${JSON.stringify(req.body)}`;
      const expectedSignature = crypto
        .createHmac('sha256', secretKey)
        .update(signedPayload)
        .digest('base64');

      const sigBuf = Buffer.from(signature);
      const expBuf = Buffer.from(expectedSignature);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        res.status(401).json({ success: false, message: 'Invalid webhook signature.' });
        return;
      }
    }

    const payload = req.body;
    const orderId = payload?.data?.order?.order_id;
    const paymentStatus = payload?.data?.payment?.payment_status;

    if (orderId && processedOrders.has(orderId)) {
      const order = processedOrders.get(orderId)!;
      if (paymentStatus === 'SUCCESS') {
        order.status = 'PAID';
        order.cfPaymentId = String(payload?.data?.payment?.cf_payment_id || '');
      } else if (paymentStatus === 'FAILED') {
        order.status = 'FAILED';
      } else if (paymentStatus === 'USER_DROPPED') {
        order.status = 'CANCELLED';
      }
    }

    console.log('[Cashfree Webhook] Verified webhook processed:', { orderId, paymentStatus });
    res.json({ success: true, received: true, timestamp: new Date().toISOString() });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error?.message });
  }
};
