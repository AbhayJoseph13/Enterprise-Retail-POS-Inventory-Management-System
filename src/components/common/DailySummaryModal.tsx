import React, { useMemo, useState, useEffect } from 'react';
import {
  X,
  Share2,
  Send,
  Copy,
  Calendar,
  FileSpreadsheet,
  Download,
  Settings,
  Check,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DailySummaryService } from '../../services/dailySummaryService';
import { TelegramAlertService, TelegramAlertConfig } from '../../services/telegramAlertService';
import { khataService } from '../../services/khataService';

interface DailySummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DailySummaryModal: React.FC<DailySummaryModalProps> = ({ isOpen, onClose }) => {
  const { transactions, products, batches } = useApp();
  const { ownerProfile } = useAuth();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const [isSendingTelegram, setIsSendingTelegram] = useState(false);
  const [isSendingCsvTelegram, setIsSendingCsvTelegram] = useState(false);
  const [showTelegramSettings, setShowTelegramSettings] = useState(false);

  // Telegram Config State
  const [telegramConfig, setTelegramConfig] = useState<TelegramAlertConfig>(() =>
    TelegramAlertService.getConfig()
  );
  const [botTokenInput, setBotTokenInput] = useState('');
  const [chatIdInput, setChatIdInput] = useState('');
  const [isTestingTelegram, setIsTestingTelegram] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const cfg = TelegramAlertService.getConfig();
      setTelegramConfig(cfg);
      setBotTokenInput(cfg.botToken || '');
      setChatIdInput(cfg.chatId || '');
      // If not configured, auto-expand settings
      if (!cfg.botToken?.trim() || !cfg.chatId?.trim()) {
        setShowTelegramSettings(true);
      }
    }
  }, [isOpen]);

  const pendingUdhaar = useMemo(() => (isOpen ? khataService.getTotalPendingUdhaar() : 0), [isOpen]);

  const summary = useMemo(() => {
    return DailySummaryService.generateSummary({
      shopName: ownerProfile?.shopName || 'LEDGER Store',
      transactions,
      products,
      batches,
      pendingUdhaarTotal: pendingUdhaar,
      fraudIncidentCount: 0,
    });
  }, [ownerProfile, transactions, products, batches, pendingUdhaar]);

  const csvContent = useMemo(() => {
    return DailySummaryService.generateSummaryCSV({
      shopName: ownerProfile?.shopName || 'LEDGER Store',
      transactions,
      products,
      batches,
      pendingUdhaarTotal: pendingUdhaar,
      fraudIncidentCount: 0,
    });
  }, [ownerProfile, transactions, products, batches, pendingUdhaar]);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(summary.formattedText);
    setCopied(true);
    toast.showToast('Daily summary copied to clipboard!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleWhatsApp = () => {
    window.open(summary.whatsappUrl, '_blank');
  };

  const handleDownloadCsv = () => {
    try {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `LEDGER_Daily_Summary_${summary.date}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.showToast(`Downloaded LEDGER_Daily_Summary_${summary.date}.csv`, 'success');
    } catch (e: any) {
      toast.showToast('Failed to download CSV: ' + (e?.message || 'Unknown error'), 'error');
    }
  };

  const isConfigured = Boolean(telegramConfig.botToken?.trim() && telegramConfig.chatId?.trim());

  const handleSaveTelegramSettings = async () => {
    if (!botTokenInput.trim() || !chatIdInput.trim()) {
      toast.showToast('Please enter both Telegram Bot Token and Chat ID', 'error');
      return;
    }

    setIsTestingTelegram(true);
    const testRes = await TelegramAlertService.testConnection(botTokenInput, chatIdInput);
    setIsTestingTelegram(false);

    if (testRes.success) {
      const updated: TelegramAlertConfig = {
        ...telegramConfig,
        botToken: botTokenInput.trim(),
        chatId: chatIdInput.trim(),
        alertsEnabled: true,
      };
      TelegramAlertService.saveConfig(updated);
      setTelegramConfig(updated);
      setShowTelegramSettings(false);
      toast.showToast(testRes.message, 'success');
    } else {
      toast.showToast(testRes.message, 'error');
    }
  };

  const handleSendTelegramSummary = async () => {
    if (!isConfigured) {
      setShowTelegramSettings(true);
      toast.showToast('Please configure your Telegram Bot Token and Chat ID below', 'warning');
      return;
    }

    setIsSendingTelegram(true);
    const cleanHtmlMessage =
      `<b>[LEDGER DAILY STORE SUMMARY - ${summary.shopName.toUpperCase()}]</b>\n` +
      `<b>Date:</b> ${summary.date}\n` +
      `----------------------------------------\n` +
      `<b>Total Sales:</b> Rs. ${summary.totalSalesAmount.toLocaleString('en-IN')}\n` +
      `<b>Real Profit:</b> Rs. ${summary.realProfit.toLocaleString('en-IN')} (${summary.realMarginPct}%)\n` +
      `<b>Bills Handled:</b> ${summary.totalBills} transactions\n` +
      `<b>Cash:</b> Rs. ${summary.cashSales.toLocaleString('en-IN')} | <b>UPI/Card:</b> Rs. ${summary.digitalSales.toLocaleString('en-IN')}\n` +
      `----------------------------------------\n` +
      `<b>Top Selling:</b>\n` +
      summary.topSellingProducts.map((p, i) => `  ${i + 1}. ${p.name.split(' ').slice(0, 4).join(' ')} (${p.qty} sold)`).join('\n') + '\n' +
      `----------------------------------------\n` +
      `<b>Low Stock SKUs:</b> ${summary.lowStockCount}\n` +
      `<b>Pending Udhaar:</b> Rs. ${summary.pendingUdhaarTotal.toLocaleString('en-IN')}\n` +
      `<b>Staff Leakage:</b> ${summary.leakageAlertCount > 0 ? `WARNING (${summary.leakageAlertCount} anomalies flagged)` : 'Normal (No anomalies)'}`;

    const res = await TelegramAlertService.sendAlert(cleanHtmlMessage, 'closing');
    setIsSendingTelegram(false);

    if (res.success) {
      toast.showToast(res.message, 'success');
    } else {
      toast.showToast(res.message, 'error');
      if (!isConfigured) setShowTelegramSettings(true);
    }
  };

  const handleSendCsvTelegram = async () => {
    if (!isConfigured) {
      setShowTelegramSettings(true);
      toast.showToast('Please configure your Telegram Bot Token and Chat ID below', 'warning');
      return;
    }

    setIsSendingCsvTelegram(true);
    const fileName = `LEDGER_Daily_Summary_${summary.date}.csv`;
    const caption = `<b>[DAILY SALES SPREADSHEET]</b>\n${summary.shopName} — ${summary.date}\nTotal Sales: Rs. ${summary.totalSalesAmount.toLocaleString('en-IN')}`;

    const res = await TelegramAlertService.sendDocument(csvContent, fileName, caption);
    setIsSendingCsvTelegram(false);

    if (res.success) {
      toast.showToast(res.message, 'success');
    } else {
      toast.showToast(res.message, 'error');
      if (!isConfigured) setShowTelegramSettings(true);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '620px', width: '100%' }}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '2px solid var(--ink)',
            background: 'var(--paper)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calendar size={18} color="var(--ink)" />
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, textTransform: 'uppercase' }}>
              Daily Store Summary & Broadcast
            </h3>
          </div>
          <button onClick={onClose} className="btn btn-secondary btn-sm" style={{ padding: '6px' }}>
            <X size={16} />
          </button>
        </div>

        {/* Content Body */}
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '82vh', overflowY: 'auto' }}>
          {/* Key Metric Highlights */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            <div style={{ padding: '12px', background: 'var(--paper-container)', border: '1.5px solid var(--ink)', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>Today's Total Sales</div>
              <div className="font-mono" style={{ fontSize: '1.4rem', fontWeight: 900, color: 'var(--ink)', marginTop: '2px' }}>
                ₹{summary.totalSalesAmount.toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>{summary.totalBills} bills handled</div>
            </div>

            <div style={{ padding: '12px', background: '#ecfdf5', border: '1.5px solid #059669', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#047857', textTransform: 'uppercase' }}>Real Net Profit</div>
              <div className="font-mono" style={{ fontSize: '1.4rem', fontWeight: 900, color: '#065f46', marginTop: '2px' }}>
                ₹{summary.realProfit.toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '0.7rem', color: '#047857', fontWeight: 700 }}>Real Margin: {summary.realMarginPct}%</div>
            </div>
          </div>

          {/* Formatted Message Preview (Zero Emojis) */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', textTransform: 'uppercase' }}>
                WhatsApp & Telegram Ready Message Preview:
              </label>
              <button
                type="button"
                onClick={handleCopy}
                className="btn btn-secondary btn-sm"
                style={{ padding: '3px 8px', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                {copied ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
                <span>{copied ? 'Copied' : 'Copy Text'}</span>
              </button>
            </div>
            <textarea
              readOnly
              value={summary.formattedText}
              rows={8}
              className="font-mono"
              style={{
                width: '100%',
                padding: '10px',
                fontSize: '0.75rem',
                border: '1.5px solid var(--ink)',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--paper-elevated)',
                resize: 'none',
                color: 'var(--ink-secondary)',
                lineHeight: 1.4,
              }}
            />
          </div>

          {/* Primary Action Buttons Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            {/* Download CSV / Excel */}
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="btn btn-primary"
              style={{
                backgroundColor: '#0f766e',
                borderColor: 'var(--ink)',
                color: '#ffffff',
                fontSize: '0.8rem',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '10px',
              }}
            >
              <FileSpreadsheet size={16} />
              <span>Download .CSV / Excel</span>
            </button>

            {/* Share to WhatsApp */}
            <button
              type="button"
              onClick={handleWhatsApp}
              className="btn btn-primary"
              style={{
                backgroundColor: '#16a34a',
                borderColor: 'var(--ink)',
                color: '#ffffff',
                fontSize: '0.8rem',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '10px',
              }}
            >
              <Share2 size={16} />
              <span>Share to WhatsApp</span>
            </button>
          </div>

          {/* Telegram Dispatch & Status Strip */}
          <div
            style={{
              padding: '14px',
              backgroundColor: isConfigured ? '#f0f9ff' : '#fffbeb',
              border: `1.5px solid ${isConfigured ? '#0284c7' : '#f59e0b'}`,
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Send size={16} color={isConfigured ? '#0284c7' : '#d97706'} />
                <span style={{ fontSize: '0.8rem', fontWeight: 900, color: 'var(--ink)', textTransform: 'uppercase' }}>
                  Telegram Dispatch Center
                </span>
                <span
                  style={{
                    fontSize: '0.65rem',
                    fontWeight: 900,
                    padding: '2px 6px',
                    borderRadius: '4px',
                    backgroundColor: isConfigured ? '#dcfce7' : '#fee2e2',
                    color: isConfigured ? '#166534' : '#991b1b',
                    border: '1px solid currentColor',
                  }}
                >
                  {isConfigured ? `CONFIGURED (Chat: ${telegramConfig.chatId})` : 'NOT CONFIGURED'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowTelegramSettings(!showTelegramSettings)}
                className="btn btn-secondary btn-sm"
                style={{ padding: '4px 8px', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                <Settings size={13} />
                <span>{showTelegramSettings ? 'Hide Config' : 'Configure Bot'}</span>
              </button>
            </div>

            {/* Telegram Action Buttons */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
              <button
                type="button"
                onClick={handleSendCsvTelegram}
                disabled={isSendingCsvTelegram}
                className="btn btn-secondary"
                style={{
                  backgroundColor: 'var(--paper-elevated)',
                  borderColor: 'var(--ink)',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px',
                }}
              >
                <FileSpreadsheet size={14} color="#0284c7" />
                <span>{isSendingCsvTelegram ? 'Sending .CSV...' : 'Send .CSV to Telegram'}</span>
              </button>

              <button
                type="button"
                onClick={handleSendTelegramSummary}
                disabled={isSendingTelegram}
                className="btn btn-secondary"
                style={{
                  backgroundColor: 'var(--paper-elevated)',
                  borderColor: 'var(--ink)',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px',
                }}
              >
                <Send size={14} color="#0284c7" />
                <span>{isSendingTelegram ? 'Sending Text...' : 'Send Text to Telegram'}</span>
              </button>
            </div>

            {/* Inline Telegram Configuration Panel */}
            {showTelegramSettings && (
              <div
                style={{
                  backgroundColor: 'var(--paper-elevated)',
                  padding: '12px',
                  borderRadius: '6px',
                  border: '1.5px solid var(--ink)',
                  marginTop: '4px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '0.75rem', fontWeight: 900, color: 'var(--ink)' }}>
                  Telegram Bot Credentials Setup
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                  Enter your Telegram Bot Token and Chat ID to enable automated dispatch of daily reports and .csv spreadsheets directly to your mobile phone.
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--ink)' }}>
                    Bot Token (from @BotFather):
                  </label>
                  <input
                    type="password"
                    value={botTokenInput}
                    onChange={(e) => setBotTokenInput(e.target.value)}
                    placeholder="e.g. 123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
                    className="input-field font-mono"
                    style={{ fontSize: '0.75rem', padding: '6px 8px' }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--ink)' }}>
                    Chat ID (from @userinfobot or channel username):
                  </label>
                  <input
                    type="text"
                    value={chatIdInput}
                    onChange={(e) => setChatIdInput(e.target.value)}
                    placeholder="e.g. 987654321 or -1001234567890"
                    className="input-field font-mono"
                    style={{ fontSize: '0.75rem', padding: '6px 8px' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                  <button
                    type="button"
                    onClick={handleSaveTelegramSettings}
                    disabled={isTestingTelegram}
                    className="btn btn-primary btn-sm"
                    style={{
                      padding: '6px 14px',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      backgroundColor: '#0284c7',
                      borderColor: 'var(--ink)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    {isTestingTelegram ? (
                      <span>Verifying...</span>
                    ) : (
                      <>
                        <ShieldCheck size={14} />
                        <span>Save & Verify Connection</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
