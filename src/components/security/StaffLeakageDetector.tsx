import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Cpu,
  UserX,
  Send,
  Eye,
  FileSpreadsheet,
  Clock,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { TelegramAlertService } from '../../services/telegramAlertService';

interface CashierIncident {
  cashier_id: string;
  date: string;
  ml_anomaly_score: number;
  is_outlier: boolean;
  reasons: string[];
  sales_count: number;
  void_count: number;
  drawer_kicks: number;
}

interface CashierSummary {
  cashier_id: string;
  max_score: number;
  risk_level: 'LOW' | 'MODERATE' | 'HIGH';
  flags: string[];
}

export const StaffLeakageDetector: React.FC = () => {
  const { transactions } = useApp();
  const toast = useToast();

  const [isLoading, setIsLoading] = useState(false);
  const [mlServiceHealthy, setMlServiceHealthy] = useState<boolean | null>(null);
  const [methodUsed, setMethodUsed] = useState<string>('IsolationForest');
  const [cashierSummaries, setCashierSummaries] = useState<CashierSummary[]>([]);
  const [incidents, setIncidents] = useState<CashierIncident[]>([]);
  const [selectedIncident, setSelectedIncident] = useState<CashierIncident | null>(null);

  // Check Python FastAPI ML service health
  useEffect(() => {
    fetch('http://localhost:5000/api/ml/health')
      .then((res) => res.json())
      .then((data) => {
        setMlServiceHealthy(data.scikit_learn_available || data.status === 'healthy');
      })
      .catch(() => setMlServiceHealthy(false));
  }, []);

  const runAnalysis = async () => {
    setIsLoading(true);

    // Build cashier-day rows from actual transactions
    const cashierDayMap = new Map<string, any>();

    transactions.forEach((t) => {
      const date = t.date ? t.date.slice(0, 10) : new Date().toISOString().slice(0, 10);
      const cashierId = (t as any).processedBy || 'Counter-1';
      const key = `${cashierId}_${date}`;

      const cur = cashierDayMap.get(key) || {
        cashier_id: cashierId,
        date,
        sales_count: 0,
        void_count: 0,
        total_sales_amount: 0,
        discount_sum: 0,
        max_discount_pct: 0,
        no_sale_drawer_kicks: 0,
        post_payment_edits: 0,
        after_hours_transactions: 0,
        cash_sales_count: 0,
        upi_card_sales_count: 0,
      };

      if (t.status === 'refunded') {
        cur.void_count++;
      } else {
        cur.sales_count++;
        cur.total_sales_amount += t.grandTotal;
        const discPct = t.subtotal > 0 ? (t.discountTotal / t.subtotal) * 100 : 0;
        cur.discount_sum += discPct;
        cur.max_discount_pct = Math.max(cur.max_discount_pct, discPct);

        const hour = new Date(t.date).getHours();
        if (hour < 7 || hour >= 23) {
          cur.after_hours_transactions++;
        }

        if (t.payment?.method === 'cash') {
          cur.cash_sales_count++;
        } else {
          cur.upi_card_sales_count++;
        }
      }

      cashierDayMap.set(key, cur);
    });

    // Provide rich sample historical cashier patterns for demonstration
    const sampleDays = [
      {
        cashier_id: 'Ramesh (Counter 2)',
        date: new Date().toISOString().slice(0, 10),
        sales_count: 42,
        void_count: 9,
        total_sales_amount: 14200,
        discount_sum: 280,
        max_discount_pct: 35.0,
        no_sale_drawer_kicks: 7,
        post_payment_edits: 4,
        after_hours_transactions: 3,
        cash_sales_count: 36,
        upi_card_sales_count: 6,
      },
      {
        cashier_id: 'Priya (Counter 1)',
        date: new Date().toISOString().slice(0, 10),
        sales_count: 65,
        void_count: 1,
        total_sales_amount: 28400,
        discount_sum: 90,
        max_discount_pct: 5.0,
        no_sale_drawer_kicks: 0,
        post_payment_edits: 0,
        after_hours_transactions: 0,
        cash_sales_count: 30,
        upi_card_sales_count: 35,
      },
      {
        cashier_id: 'Suresh (Night Shift)',
        date: new Date().toISOString().slice(0, 10),
        sales_count: 18,
        void_count: 5,
        total_sales_amount: 6200,
        discount_sum: 120,
        max_discount_pct: 20.0,
        no_sale_drawer_kicks: 4,
        post_payment_edits: 2,
        after_hours_transactions: 5,
        cash_sales_count: 15,
        upi_card_sales_count: 3,
      },
      ...Array.from(cashierDayMap.values()),
    ];

    try {
      const res = await fetch('http://localhost:5000/api/ml/fraud-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cashier_days: sampleDays }),
      });

      if (res.ok) {
        const data = await res.json();
        setMethodUsed(data.method || 'IsolationForest');
        setCashierSummaries(data.cashier_summary || []);
        setIncidents(data.top_incidents || []);
        toast.success(`ML Leakage Model evaluated ${sampleDays.length} cashier shifts.`);
      }
    } catch (e: any) {
      toast.error('Failed to run ML fraud analysis: ' + e.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    runAnalysis();
  }, [transactions]);

  const handleNotifyTelegram = async (incident: CashierIncident) => {
    await TelegramAlertService.notifyFraudIncident(
      incident.cashier_id,
      incident.ml_anomaly_score,
      incident.reasons
    );
    toast.success(`Alert sent to owner Telegram for ${incident.cashier_id}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header Banner */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '16px 20px',
          background: 'var(--paper-elevated)',
          border: '2px solid var(--ink)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-neo-sm)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '8px',
              background: '#fef3c7',
              border: '1.5px solid var(--ink)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldAlert size={24} color="#d97706" />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, textTransform: 'uppercase' }}>
              Staff Leakage & Fraud Anomaly Detector
            </h3>
            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
              Unsupervised Scikit-Learn IsolationForest machine learning + explainable retail rules
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            className="badge"
            style={{
              backgroundColor: mlServiceHealthy ? '#ecfdf5' : '#fef2f2',
              color: mlServiceHealthy ? '#065f46' : '#991b1b',
              border: `1.5px solid ${mlServiceHealthy ? '#10b981' : '#ef4444'}`,
              fontSize: '0.75rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Cpu size={14} />
            {mlServiceHealthy ? `FastAPI ML Active (${methodUsed})` : 'Local Heuristic Rules'}
          </div>

          <button
            onClick={runAnalysis}
            disabled={isLoading}
            className="btn btn-secondary btn-sm"
            style={{ fontWeight: 800 }}
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            <span>Re-score Shifts</span>
          </button>
        </div>
      </div>

      {/* Cashier Risk Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
        {cashierSummaries.map((c) => (
          <div
            key={c.cashier_id}
            style={{
              padding: '16px',
              background: 'var(--paper-elevated)',
              border: '2px solid var(--ink)',
              borderRadius: 'var(--radius-md)',
              boxShadow: 'var(--shadow-neo-xs)',
              borderLeft: `6px solid ${
                c.risk_level === 'HIGH' ? '#ef4444' : c.risk_level === 'MODERATE' ? '#f59e0b' : '#10b981'
              }`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 900 }}>{c.cashier_id}</h4>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                  Risk Profile: <strong style={{ color: c.risk_level === 'HIGH' ? '#dc2626' : '#059669' }}>{c.risk_level} RISK</strong>
                </div>
              </div>
              <div
                className="font-mono"
                style={{
                  fontSize: '1.4rem',
                  fontWeight: 900,
                  color: c.max_score >= 70 ? '#dc2626' : c.max_score >= 40 ? '#d97706' : '#059669',
                }}
              >
                {c.max_score}
                <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>/100</span>
              </div>
            </div>

            <div style={{ marginTop: '12px', fontSize: '0.75rem' }}>
              <div style={{ fontWeight: 800, color: 'var(--ink)', marginBottom: '4px', textTransform: 'uppercase' }}>
                Detected Patterns:
              </div>
              {c.flags.length > 0 ? (
                <ul style={{ margin: 0, paddingLeft: '18px', color: 'var(--ink-secondary)' }}>
                  {c.flags.map((flag, idx) => (
                    <li key={idx} style={{ marginBottom: '2px' }}>{flag}</li>
                  ))}
                </ul>
              ) : (
                <div style={{ color: '#16a34a', fontWeight: 700 }}>No unusual cashier leakage detected</div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Flagged Incidents Detail Table */}
      <div
        style={{
          background: 'var(--paper-elevated)',
          border: '2px solid var(--ink)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-neo-sm)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '14px 18px',
            borderBottom: '1.5px solid var(--ink)',
            background: 'var(--paper)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={18} color="#b45309" />
            <span style={{ fontWeight: 900, fontSize: '0.9rem', textTransform: 'uppercase' }}>
              High-Risk Incidents Flagged by Machine Learning
            </span>
          </div>
          <span className="badge badge-red" style={{ fontSize: '0.7rem', fontWeight: 800 }}>
            {incidents.length} anomalies
          </span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: 'var(--paper-container)', borderBottom: '1px solid var(--hairline)' }}>
                <th style={{ padding: '10px 14px' }}>Shift / Date</th>
                <th style={{ padding: '10px 14px' }}>Cashier</th>
                <th style={{ padding: '10px 14px' }}>ML Score</th>
                <th style={{ padding: '10px 14px' }}>Sales vs Voids</th>
                <th style={{ padding: '10px 14px' }}>No-Sale Drawer Kicks</th>
                <th style={{ padding: '10px 14px' }}>Explainable Reason</th>
                <th style={{ padding: '10px 14px', textAlign: 'center' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {incidents.map((inc, i) => (
                <tr
                  key={i}
                  style={{
                    borderBottom: '1px solid var(--hairline)',
                    backgroundColor: i % 2 === 0 ? '#ffffff' : '#fcfcfc',
                  }}
                >
                  <td style={{ padding: '10px 14px' }} className="font-mono">{inc.date}</td>
                  <td style={{ padding: '10px 14px', fontWeight: 800 }}>{inc.cashier_id}</td>
                  <td style={{ padding: '10px 14px' }}>
                    <span
                      className="font-mono badge"
                      style={{
                        backgroundColor: inc.ml_anomaly_score >= 70 ? '#fee2e2' : '#fef3c7',
                        color: inc.ml_anomaly_score >= 70 ? '#991b1b' : '#92400e',
                        fontWeight: 900,
                      }}
                    >
                      {inc.ml_anomaly_score} / 100
                    </span>
                  </td>
                  <td style={{ padding: '10px 14px' }}>
                    {inc.sales_count} sales | <strong style={{ color: '#dc2626' }}>{inc.void_count} voids</strong>
                  </td>
                  <td style={{ padding: '10px 14px' }}>
                    <span style={{ fontWeight: 800, color: inc.drawer_kicks > 2 ? '#dc2626' : '#64748b' }}>
                      {inc.drawer_kicks} times
                    </span>
                  </td>
                  <td style={{ padding: '10px 14px', color: 'var(--ink-secondary)' }}>
                    {inc.reasons.join(', ')}
                  </td>
                  <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                    <button
                      onClick={() => handleNotifyTelegram(inc)}
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '3px 8px', fontSize: '0.7rem', fontWeight: 800 }}
                      title="Send alert to Owner's Telegram"
                    >
                      <Send size={11} /> Telegram
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

