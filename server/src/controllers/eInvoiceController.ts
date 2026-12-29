import { Request, Response } from 'express';
import { eInvoiceService } from '../services/eInvoiceService.js';

export const registerEInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const { transactionId } = req.params;
    const result = await eInvoiceService.registerOnIRP(String(transactionId));

    if (result.success) {
      res.json({
        success: true,
        message: 'Invoice successfully registered with Government IRP',
        data: result,
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to generate IRN',
        data: result,
      });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const cancelEInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const { irn } = req.params;
    const { reason = 'Order cancelled / duplicate entry' } = req.body;

    const success = await eInvoiceService.cancelEInvoice(String(irn), reason);
    if (success) {
      res.json({ success: true, message: `IRN ${irn} cancelled on IRP` });
    } else {
      res.status(404).json({ success: false, message: 'IRN not found or could not be cancelled' });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const verifyGSTIN = async (req: Request, res: Response): Promise<void> => {
  try {
    const gstin = String(req.params.gstin || '');
    const result = await eInvoiceService.verifyGSTIN(gstin);
    res.status(result.validFormat ? 200 : 400).json(result);
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getEInvoiceStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { transactionId } = req.params;
    const record = await eInvoiceService.getStatus(String(transactionId));

    if (!record) {
      res.status(404).json({ success: false, message: 'Transaction not found' });
      return;
    }

    res.json({ success: true, data: record });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

