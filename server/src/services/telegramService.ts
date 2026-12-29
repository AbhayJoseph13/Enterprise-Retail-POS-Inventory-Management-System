/**
 * Telegram Bot API Service (100% free, unlimited messages)
 * Requires TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in server/.env
 */
export interface TelegramSendResult {
  success: boolean;
  messageId?: number;
  configured: boolean;
  error?: string;
}

class TelegramService {
  private getCredentials() {
    const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
    const configured = Boolean(token && chatId && !token.startsWith('your_'));
    return { token, chatId, configured };
  }

  public isConfigured(): boolean {
    return this.getCredentials().configured;
  }

  public async sendMessage(text: string, chatIdOverride?: string): Promise<TelegramSendResult> {
    const { token, chatId, configured } = this.getCredentials();
    const targetChatId = (chatIdOverride || chatId).trim();

    if (!configured || !targetChatId) {
      return {
        success: false,
        configured: false,
        error: 'Telegram Bot API is not configured (set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in server/.env).',
      };
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: targetChatId,
          text,
          parse_mode: 'Markdown',
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const data: any = await response.json().catch(() => ({}));

      if (!response.ok || !data?.ok) {
        return {
          success: false,
          configured: true,
          error: data?.description || `Telegram API returned HTTP ${response.status}`,
        };
      }

      return {
        success: true,
        configured: true,
        messageId: data?.result?.message_id,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, configured: true, error: msg };
    }
  }

  public async sendLowStockAlert(productName: string, quantity: number, storeName = 'LEDGER Store'): Promise<TelegramSendResult> {
    const text = `📦 *LEDGER Low Stock Alert*\nStore: ${storeName}\nProduct: *${productName}*\nRemaining / Required: *${quantity} units*`;
    return this.sendMessage(text);
  }

  public async sendReceiptSummary(invoiceNumber: string, grandTotal: number, paymentMethod: string): Promise<TelegramSendResult> {
    const text = `🧾 *LEDGER Sale Receipt*\nInvoice: *${invoiceNumber}*\nTotal: *₹${grandTotal.toLocaleString('en-IN')}*\nMethod: *${paymentMethod.toUpperCase()}*`;
    return this.sendMessage(text);
  }
}

export const telegramService = new TelegramService();
export default telegramService;
