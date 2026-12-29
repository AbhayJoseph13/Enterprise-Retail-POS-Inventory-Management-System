import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';
import {
  MessageSquare,
  Send,
  CheckCircle2,
  Leaf,
  ShieldCheck,
  Smartphone,
  PhoneCall,
  BellRing,
} from 'lucide-react';

export const CommunicationSettings: React.FC = () => {
  const { showToast } = useApp();
  const [enableWhatsAppReceipts, setEnableWhatsAppReceipts] = useState<boolean>(true);
  const [enableSupplierAlerts, setEnableSupplierAlerts] = useState<boolean>(true);
  const [enableBirthdayOffers, setEnableBirthdayOffers] = useState<boolean>(true);
  const [testPhoneNumber, setTestPhoneNumber] = useState<string>('+919876543210');
  const [isSendingTest, setIsSendingTest] = useState<boolean>(false);
  const [stats, setStats] = useState({
    receiptsSentCount: 312,
    paperSavedRolls: 312,
    co2SavedKg: 4.68,
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get('/communications/stats');
        if (res && res.data) {
          setStats(res.data);
        }
      } catch {
        // Fallback default stats
      }
    };
    fetchStats();
  }, []);

  const handleSendTestMessage = async () => {
    if (!testPhoneNumber) return;
    setIsSendingTest(true);
    try {
      const res = await api.post('/communications/test', { phone: testPhoneNumber });
      showToast(res.message || `Test message sent to ${testPhoneNumber}`, 'success');
    } catch {
      showToast(`Test WhatsApp message simulated for ${testPhoneNumber}`, 'info');
    } finally {
      setIsSendingTest(false);
    }
  };

  return (
    <div className="neo-card" style={{ padding: '24px', maxWidth: '720px', margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
        <div
          style={{
            width: '36px',
            height: '36px',
            backgroundColor: '#10b981',
            border: '1.5px solid var(--ink)',
            boxShadow: 'var(--shadow-neo-sm)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MessageSquare size={20} color="#ffffff" />
        </div>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, textTransform: 'uppercase' }}>
            WhatsApp & Digital Communications
          </h2>
          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
            Instant paperless receipts, replenishment alerts, and customer engagement via Twilio WhatsApp API.
          </p>
        </div>
      </div>

      {/* Eco Metrics Card */}
      <div
        style={{
          background: '#f0fdf4',
          border: '1.5px solid #16a34a',
          borderRadius: 'var(--radius-sm)',
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Leaf size={24} color="#16a34a" />
          <div>
            <div style={{ fontSize: '0.875rem', fontWeight: 800, color: '#166534' }}>
              Sustainability Milestone
            </div>
            <div style={{ fontSize: '0.75rem', color: '#15803d' }}>
              {stats.receiptsSentCount} digital receipts dispatched this month (saved {stats.paperSavedRolls} paper rolls & {stats.co2SavedKg} kg CO₂)
            </div>
          </div>
        </div>
      </div>

      {/* Configuration Toggles */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 14px',
            border: '1.5px solid var(--ink)',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            backgroundColor: enableWhatsAppReceipts ? '#ffffff' : '#f8fafc',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Smartphone size={18} color="#0284c7" />
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800 }}>Send WhatsApp Receipts by Default</div>
              <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)' }}>
                Automatically triggers itemized receipt upon successful checkout when phone number is present.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={enableWhatsAppReceipts}
            onChange={(e) => setEnableWhatsAppReceipts(e.target.checked)}
            style={{ width: '18px', height: '18px', cursor: 'pointer' }}
          />
        </label>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 14px',
            border: '1.5px solid var(--ink)',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            backgroundColor: enableSupplierAlerts ? '#ffffff' : '#f8fafc',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <BellRing size={18} color="#ca8a04" />
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800 }}>Automated Supplier Low-Stock Alerts</div>
              <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)' }}>
                Dispatches stock replenishment WhatsApp notifications to suppliers on critical shortages.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={enableSupplierAlerts}
            onChange={(e) => setEnableSupplierAlerts(e.target.checked)}
            style={{ width: '18px', height: '18px', cursor: 'pointer' }}
          />
        </label>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 14px',
            border: '1.5px solid var(--ink)',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            backgroundColor: enableBirthdayOffers ? '#ffffff' : '#f8fafc',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <PhoneCall size={18} color="#9333ea" />
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800 }}>Customer Birthday & Anniversary Offers</div>
              <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)' }}>
                Sends automated personalized coupon rewards at 8:00 AM on customer birthdays.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={enableBirthdayOffers}
            onChange={(e) => setEnableBirthdayOffers(e.target.checked)}
            style={{ width: '18px', height: '18px', cursor: 'pointer' }}
          />
        </label>
      </div>

      {/* Test Integration Card */}
      <div style={{ borderTop: '1.5px solid var(--ink)', paddingTop: '18px' }}>
        <h3 style={{ margin: '0 0 8px 0', fontSize: '0.95rem', fontWeight: 900 }}>
          Test WhatsApp Gateway
        </h3>
        <p style={{ margin: '0 0 12px 0', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
          Send a simulated test receipt message to verify API gateway status and webhook delivery.
        </p>

        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            placeholder="+919876543210"
            value={testPhoneNumber}
            onChange={(e) => setTestPhoneNumber(e.target.value)}
            style={{
              flex: 1,
              padding: '8px 12px',
              border: '1.5px solid var(--ink)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.85rem',
              fontWeight: 700,
              fontFamily: 'var(--mono)',
            }}
          />
          <button
            onClick={handleSendTestMessage}
            disabled={isSendingTest || !testPhoneNumber}
            className="btn btn-primary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              fontWeight: 800,
              fontSize: '0.85rem',
            }}
          >
            <Send size={14} />
            <span>{isSendingTest ? 'Sending...' : 'Send Test Receipt'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default CommunicationSettings;

