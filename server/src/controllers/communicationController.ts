import { Request, Response } from 'express';
import { whatsappService } from '../services/whatsappService.js';
import { telegramService } from '../services/telegramService.js';
import { emailService } from '../services/emailService.js';

export const sendReceipt = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone, receipt } = req.body;

    if (!phone || !receipt) {
      res.status(400).json({ success: false, message: 'Phone number and receipt data are required' });
      return;
    }

    const result = await whatsappService.sendReceipt(phone, receipt);
    res.json({
      success: true,
      message: result.simulated
        ? `Digital receipt simulated & delivered to WhatsApp (${phone})`
        : `Digital receipt sent via WhatsApp to ${phone}`,
      data: result,
    });
  } catch (error: any) {
    console.error('[CommunicationController] sendReceipt error:', error);
    res.status(500).json({ success: false, message: 'Failed to send WhatsApp receipt', error: error.message });
  }
};

export const sendLowStockAlert = async (req: Request, res: Response): Promise<void> => {
  try {
    const { supplierPhone, product, quantity } = req.body;
    if (!supplierPhone || !product || !quantity) {
      res.status(400).json({ success: false, message: 'Missing required parameters' });
      return;
    }

    const success = await whatsappService.sendLowStockAlert(supplierPhone, product, quantity);
    res.json({ success, message: 'Supplier replenishment alert dispatched' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const testConnection = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone } = req.body;
    const testPhone = phone || '+919876543210';
    const result = await whatsappService.sendReceipt(testPhone, {
      invoiceNumber: 'INV-TEST-001',
      items: [{ name: 'Test Product', quantity: 1, unitPrice: 100, totalPrice: 100 }],
      subtotal: 100,
      gstTotal: 5,
      grandTotal: 105,
      paymentMethod: 'UPI',
    });

    res.json({ success: true, message: 'Test message triggered successfully', data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const sendTelegramAlert = async (req: Request, res: Response): Promise<void> => {
  try {
    const { message, chatId } = req.body;
    if (!message || typeof message !== 'string') {
      res.status(400).json({ success: false, message: 'Message text is required' });
      return;
    }

    const result = await telegramService.sendMessage(message, chatId);
    res.status(result.success ? 200 : result.configured ? 502 : 503).json(result);
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const sendEmailAlert = async (req: Request, res: Response): Promise<void> => {
  try {
    const { to, subject, text, html } = req.body;
    if (!to || !subject || !text) {
      res.status(400).json({ success: false, message: 'to, subject, and text are required' });
      return;
    }

    const result = await emailService.sendEmail({ to, subject, text, html });
    res.status(result.success ? 200 : result.provider === 'none' ? 503 : 502).json(result);
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getStats = async (_req: Request, res: Response): Promise<void> => {
  try {
    const count = whatsappService.getReceiptsSentCount();
    res.json({
      success: true,
      data: {
        receiptsSentCount: count,
        paperSavedRolls: count,
        co2SavedKg: Number((count * 0.015).toFixed(2)),
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

