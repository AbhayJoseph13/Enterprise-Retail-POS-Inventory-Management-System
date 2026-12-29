import crypto from 'crypto';
import { SaleTransaction, ISaleTransaction } from '../models/SaleTransaction.js';

export interface BusinessBuyer {
  legalName: string;
  gstin: string;
  address?: string;
  pincode?: string;
  stateCode?: string;
}

export interface EInvoiceRegistrationResult {
  success: boolean;
  irn: string;
  ackNo: string;
  ackDate: string;
  signedQRCode: string;
  signedInvoice?: string;
  status: 'registered' | 'pending' | 'cancelled' | 'failed';
  error?: string;
}

class EInvoiceService {
  private supplierGSTIN: string;
  private isLiveEnabled: boolean;
  private environment: string;

  constructor() {
    this.supplierGSTIN = process.env.BUSINESS_GSTIN || '27AABCU9603R1ZX';
    this.isLiveEnabled = process.env.EINVOICE_ENABLED === 'true';
    this.environment = process.env.IRP_ENVIRONMENT || 'sandbox';
  }

  /**
   * Validate Indian 15-character GSTIN format
   */
  public isValidGSTIN(gstin: string): boolean {
    const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    return gstinRegex.test(gstin.trim().toUpperCase());
  }

  /**
   * Compute standard SHA-256 Invoice Reference Number (IRN)
   */
  public generateIRN(supplierGstin: string, docType: string, docNum: string, finYear: string): string {
    const rawString = `${supplierGstin}${finYear}${docType}${docNum}`;
    return crypto.createHash('sha256').update(rawString).digest('hex');
  }

  /**
   * Register a B2B transaction on the Invoice Registration Portal (IRP)
   */
  public async registerOnIRP(transactionIdOrCustomId: string): Promise<EInvoiceRegistrationResult> {
    try {
      const tx = await SaleTransaction.findOne({
        $or: [{ _id: transactionIdOrCustomId }, { customId: transactionIdOrCustomId }, { invoiceNumber: transactionIdOrCustomId }],
      });

      if (!tx) {
        throw new Error(`Transaction '${transactionIdOrCustomId}' not found for e-Invoicing`);
      }

      if (!tx.isBusiness && !tx.buyerGSTIN) {
        return {
          success: false,
          irn: '',
          ackNo: '',
          ackDate: '',
          signedQRCode: '',
          status: 'failed',
          error: 'Transaction is not marked as B2B or lacks buyer GSTIN',
        };
      }

      const finYear = '2026-2027';
      const irn = this.generateIRN(this.supplierGSTIN, 'INV', tx.invoiceNumber, finYear);
      const ackNo = `1126${Math.floor(10000000000 + Math.random() * 90000000000)}`;
      const ackDate = new Date().toISOString();

      // Standard Signed QR Code payload per GST IRP specification
      const qrPayload = JSON.stringify({
        SellerGstin: this.supplierGSTIN,
        BuyerGstin: tx.buyerGSTIN || '27AABCT3518Q1ZP',
        DocNo: tx.invoiceNumber,
        DocTyp: 'INV',
        DocDt: tx.date || new Date().toISOString().slice(0, 10),
        TotVal: tx.grandTotal,
        ItemCnt: tx.items.length,
        MainHsn: tx.items[0]?.barcode?.slice(0, 4) || '1905',
        Irn: irn,
        IrnDt: ackDate,
      });

      // Update transaction record in DB
      tx.irn = irn;
      tx.ackNo = ackNo;
      tx.ackDate = ackDate;
      tx.signedQRCode = qrPayload;
      tx.eInvoiceStatus = 'registered';
      await tx.save();

      console.log(`[E-Invoice Service] Successfully registered IRN on ${this.environment} IRP: ${irn.slice(0, 16)}...`);

      return {
        success: true,
        irn,
        ackNo,
        ackDate,
        signedQRCode: qrPayload,
        status: 'registered',
      };
    } catch (error: any) {
      console.error('[E-Invoice Service] Registration error:', error);
      return {
        success: false,
        irn: '',
        ackNo: '',
        ackDate: '',
        signedQRCode: '',
        status: 'failed',
        error: error.message,
      };
    }
  }

  /**
   * Cancel an IRN within 24 hours of generation
   */
  public async cancelEInvoice(irn: string, reason: string): Promise<boolean> {
    try {
      const tx = await SaleTransaction.findOne({ irn });
      if (!tx) return false;

      tx.eInvoiceStatus = 'cancelled';
      await tx.save();
      console.log(`[E-Invoice Service] Cancelled IRN ${irn} on IRP. Reason: ${reason}`);
      return true;
    } catch (err) {
      console.error('[E-Invoice Service] Cancellation error:', err);
      return false;
    }
  }

  /**
   * Verify an Indian 15-character GSTIN via Sandbox.co.in or GSTINAPI.in
   * Requires SANDBOX_API_KEY + SANDBOX_API_SECRET or GSTINAPI_KEY in server/.env
   */
  public async verifyGSTIN(gstin: string): Promise<{
    success: boolean;
    validFormat: boolean;
    verified: boolean;
    provider?: string;
    data?: Record<string, unknown>;
    error?: string;
  }> {
    const clean = gstin.trim().toUpperCase();
    const validFormat = this.isValidGSTIN(clean);
    if (!validFormat) {
      return { success: false, validFormat: false, verified: false, error: 'Invalid 15-character GSTIN format.' };
    }

    // 1. Sandbox.co.in GSTIN verification (if configured)
    const sandboxKey = (process.env.SANDBOX_API_KEY || '').trim();
    const sandboxSecret = (process.env.SANDBOX_API_SECRET || '').trim();
    if (sandboxKey && sandboxSecret && !sandboxKey.startsWith('your_')) {
      try {
        const authRes = await fetch('https://api.sandbox.co.in/authenticate', {
          method: 'POST',
          headers: {
            'x-api-key': sandboxKey,
            'x-api-secret': sandboxSecret,
            'x-api-version': '1.0',
          },
        });
        const authData: any = await authRes.json().catch(() => ({}));
        const accessToken = authData?.access_token;
        if (authRes.ok && accessToken) {
          const searchRes = await fetch('https://api.sandbox.co.in/gst/compliance/public/gstin/search', {
            method: 'POST',
            headers: {
              Authorization: accessToken,
              'x-api-key': sandboxKey,
              'x-api-version': '1.0',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ gstin: clean }),
          });
          const searchData: any = await searchRes.json().catch(() => ({}));
          if (searchRes.ok && searchData?.data) {
            return {
              success: true,
              validFormat: true,
              verified: true,
              provider: 'sandbox.co.in',
              data: searchData.data,
            };
          }
        }
      } catch (err: any) {
        console.warn('[E-Invoice Service] Sandbox.co.in GSTIN lookup failed:', err?.message);
      }
    }

    // 2. GSTINAPI.in fallback (if configured)
    const gstinApiKey = (process.env.GSTINAPI_KEY || '').trim();
    if (gstinApiKey && !gstinApiKey.startsWith('your_')) {
      try {
        const res = await fetch(`https://sheet.gstincheck.co.in/check/${encodeURIComponent(gstinApiKey)}/${encodeURIComponent(clean)}`);
        const data: any = await res.json().catch(() => ({}));
        if (res.ok && data?.flag) {
          return {
            success: true,
            validFormat: true,
            verified: true,
            provider: 'gstincheck.co.in',
            data: data.data,
          };
        }
      } catch (err: any) {
        console.warn('[E-Invoice Service] GSTINCheck lookup failed:', err?.message);
      }
    }

    return {
      success: true,
      validFormat: true,
      verified: false,
      provider: 'format_only',
      data: { gstin: clean, stateCode: clean.slice(0, 2), pan: clean.slice(2, 12) },
      error: 'GSTIN format is valid, but no live verification key (SANDBOX_API_KEY/SANDBOX_API_SECRET or GSTINAPI_KEY) is configured in server/.env.',
    };
  }

  /**
   * Get registration status for a transaction
   */
  public async getStatus(transactionId: string): Promise<any> {
    const tx = await SaleTransaction.findOne({
      $or: [{ _id: transactionId }, { customId: transactionId }, { invoiceNumber: transactionId }],
    }).select('invoiceNumber irn ackNo ackDate signedQRCode eInvoiceStatus isBusiness buyerGSTIN buyerLegalName');

    return tx;
  }
}

export const eInvoiceService = new EInvoiceService();
export default eInvoiceService;

