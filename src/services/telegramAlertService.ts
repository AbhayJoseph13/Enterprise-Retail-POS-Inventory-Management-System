export interface TelegramAlertConfig {
  botToken: string;
  chatId: string;
  alertsEnabled: boolean;
  lowStockAlerts: boolean;
  fraudAlerts: boolean;
  closingSummaryAlerts: boolean;
}

const STORAGE_KEY = 'ledger_telegram_alert_config';

export class TelegramAlertService {
  public static getConfig(): TelegramAlertConfig {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // Fallback
    }
    return {
      botToken: '',
      chatId: '',
      alertsEnabled: false,
      lowStockAlerts: true,
      fraudAlerts: true,
      closingSummaryAlerts: true,
    };
  }

  public static saveConfig(cfg: TelegramAlertConfig): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  }

  /**
   * Send a rich Telegram notification directly to the owner's phone (clean text, zero emojis)
   */
  public static async sendAlert(
    message: string,
    alertType: 'low_stock' | 'fraud' | 'closing' | 'test' = 'test'
  ): Promise<{ success: boolean; message: string }> {
    const config = this.getConfig();
    if (!config.botToken?.trim() || !config.chatId?.trim()) {
      return {
        success: false,
        message: 'Telegram Bot Token or Chat ID is not configured. Please enter your credentials below.',
      };
    }

    try {
      const url = `https://api.telegram.org/bot${config.botToken.trim()}/sendMessage`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: config.chatId.trim(),
          text: message,
          parse_mode: 'HTML',
        }),
      });

      const data = await res.json();
      if (data.ok) {
        return { success: true, message: 'Summary dispatched to Telegram successfully!' };
      }
      return { success: false, message: data.description || 'Failed to dispatch Telegram message.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error reaching Telegram API.' };
    }
  }

  /**
   * Send a .CSV or Excel spreadsheet file directly to Telegram chat via sendDocument API
   */
  public static async sendDocument(
    fileContent: string,
    fileName: string,
    caption: string = ''
  ): Promise<{ success: boolean; message: string }> {
    const config = this.getConfig();
    if (!config.botToken?.trim() || !config.chatId?.trim()) {
      return {
        success: false,
        message: 'Telegram Bot Token or Chat ID is not configured. Please configure them below.',
      };
    }

    try {
      const url = `https://api.telegram.org/bot${config.botToken.trim()}/sendDocument`;
      const blob = new Blob([fileContent], { type: 'text/csv;charset=utf-8;' });
      const formData = new FormData();
      formData.append('chat_id', config.chatId.trim());
      formData.append('document', blob, fileName);
      if (caption) {
        formData.append('caption', caption);
        formData.append('parse_mode', 'HTML');
      }

      const res = await fetch(url, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (data.ok) {
        return { success: true, message: `Spreadsheet ${fileName} dispatched to Telegram successfully!` };
      }
      return { success: false, message: data.description || 'Failed to dispatch document to Telegram.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error sending file to Telegram.' };
    }
  }

  /**
   * Test Telegram connection with explicit token and chatId
   */
  public static async testConnection(
    botToken: string,
    chatId: string
  ): Promise<{ success: boolean; message: string }> {
    if (!botToken?.trim() || !chatId?.trim()) {
      return { success: false, message: 'Both Bot Token and Chat ID are required.' };
    }

    try {
      const url = `https://api.telegram.org/bot${botToken.trim()}/sendMessage`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId.trim(),
          text: `<b>[LEDGER POS TEST]</b>\n\nTelegram Bot connection verified successfully.\nTime: ${new Date().toLocaleString('en-IN')}\nStore status: Connected and operational.`,
          parse_mode: 'HTML',
        }),
      });

      const data = await res.json();
      if (data.ok) {
        return { success: true, message: 'Connection verified! Test message received on Telegram.' };
      }
      return { success: false, message: data.description || 'Telegram verification failed.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error connecting to Telegram.' };
    }
  }

  /**
   * Helper to format low stock alert (clean plain text without emojis)
   */
  public static async notifyLowStock(productName: string, currentStock: number, minLevel: number): Promise<void> {
    const config = this.getConfig();
    if (!config.alertsEnabled || !config.lowStockAlerts) return;

    const msg = `<b>[LEDGER LOW STOCK ALERT]</b>\n\n<b>Item:</b> ${productName}\n<b>Current Stock:</b> ${currentStock} units\n<b>Threshold:</b> ${minLevel} units\n\n<i>Reorder recommended immediately to avoid stockout.</i>`;
    await this.sendAlert(msg, 'low_stock');
  }

  /**
   * Helper to format fraud / cashier leakage alert (clean plain text without emojis)
   */
  public static async notifyFraudIncident(cashierId: string, score: number, reasons: string[]): Promise<void> {
    const config = this.getConfig();
    if (!config.alertsEnabled || !config.fraudAlerts) return;

    const msg = `<b>[LEDGER LEAKAGE ALERT (ML Anomaly: ${score}/100)]</b>\n\n<b>Cashier:</b> ${cashierId}\n<b>Triggered Flags:</b>\n* ${reasons.join('\n* ')}\n\n<i>Review in Security / Loss Prevention dashboard.</i>`;
    await this.sendAlert(msg, 'fraud');
  }
}

