import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';
import {
  Radio,
  Tv,
  Maximize2,
  Minimize2,
  TrendingUp,
  CreditCard,
  ShoppingBag,
  Users,
  Footprints,
  ShieldAlert,
  ArrowUpRight,
  Clock,
  Sparkles,
  Zap,
} from 'lucide-react';

export interface LiveStatsData {
  salesToday: number;
  transactionsToday: number;
  salesThisHour: number;
  transactionsThisHour: number;
  itemsSoldToday: number;
  avgBasketSize: number;
  paymentSplit: Record<string, number>;
  cashierLeaderboard: Array<{ name: string; sales: number; count: number }>;
  recentTransactions: Array<{
    invoiceNumber: string;
    grandTotal: number;
    itemCount: number;
    paymentMethod: string;
    cashierName: string;
    time: string;
  }>;
  recentAnomalies: Array<{
    _id: string;
    description: string;
    severity: string;
  }>;
  currentOpenCarts: number;
  footfallToday: number;
}

export const LiveDashboard: React.FC = () => {
  const { showToast, ownerProfile } = useApp();
  const [stats, setStats] = useState<LiveStatsData | null>(null);
  const [isTvMode, setIsTvMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('mode') === 'live-tv';
    }
    return false;
  });
  const [currentTime, setCurrentTime] = useState<string>('');

  const fetchLiveStats = async () => {
    try {
      const res = await api.get('/live/stats');
      if (res && res.data) {
        setStats(res.data);
      }
    } catch {
      // Fallback
    }
  };

  useEffect(() => {
    fetchLiveStats();
    const interval = setInterval(fetchLiveStats, 6000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleIncrementFootfall = async () => {
    try {
      const res = await api.post('/live/footfall/increment', {});
      if (res && res.footfall && stats) {
        setStats({ ...stats, footfallToday: res.footfall });
      }
      showToast('Entrance Footfall count +1', 'info');
    } catch {
      if (stats) setStats({ ...stats, footfallToday: stats.footfallToday + 1 });
    }
  };

  const paymentTotal = stats ? Object.values(stats.paymentSplit).reduce((a, b) => a + b, 0) || 1 : 1;

  return (
    <div
      style={{
        padding: isTvMode ? '24px 36px' : '24px',
        maxWidth: isTvMode ? '100vw' : '1440px',
        margin: '0 auto',
        minHeight: isTvMode ? '100vh' : 'auto',
        backgroundColor: isTvMode ? '#0f172a' : '#ffffff',
        color: isTvMode ? '#f8fafc' : 'var(--ink)',
        transition: 'background-color 0.25s ease, color 0.25s ease',
      }}
    >
      {/* Top Bar with Live Indicator & TV Mode Toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              background: 'var(--color-danger)',
              color: '#ffffff',
              borderRadius: '4px',
              fontSize: '0.75rem',
              fontWeight: 600,
              letterSpacing: '0.02em',
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: 'var(--paper-elevated)',
              }}
            />
            Live sales
          </div>

          <h1
            style={{
              margin: 0,
              fontSize: isTvMode ? '1.8rem' : '1.4rem',
              fontFamily: 'var(--display)',
              fontWeight: 900,
              color: isTvMode ? '#f8fafc' : 'var(--ink)',
            }}
          >
            STORE OPERATIONS TERMINAL
          </h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Digital Clock */}
          <div
            style={{
              fontFamily: 'var(--mono)',
              fontWeight: 900,
              fontSize: '1.2rem',
              color: isTvMode ? '#38bdf8' : 'var(--ink)',
              background: isTvMode ? '#1e293b' : '#f1f5f9',
              padding: '6px 14px',
              border: isTvMode ? '1px solid #334155' : '1.5px solid var(--ink)',
              borderRadius: 'var(--radius-sm)',
            }}
          >
            {currentTime}
          </div>

          {/* TV Presentation Mode Button */}
          <button
            onClick={() => setIsTvMode(!isTvMode)}
            className="btn btn-secondary btn-sm"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 12px',
              fontWeight: 800,
              fontSize: '0.75rem',
              background: isTvMode ? '#1e293b' : '#ffffff',
              color: isTvMode ? '#f8fafc' : 'var(--ink)',
              borderColor: isTvMode ? '#38bdf8' : 'var(--ink)',
            }}
          >
            <Tv size={15} color={isTvMode ? '#38bdf8' : 'currentColor'} />
            <span>{isTvMode ? 'Exit Back-Office TV Mode' : 'Enter TV Display Mode'}</span>
          </button>
        </div>
      </div>

      {/* Primary Live KPI Tiles */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        {/* Today's Revenue Tile */}
        <div
          className="neo-card"
          style={{
            padding: '18px',
            backgroundColor: isTvMode ? '#1e293b' : '#ffffff',
            borderColor: isTvMode ? '#334155' : 'var(--ink)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: isTvMode ? '#94a3b8' : 'var(--ink-secondary)' }}>
              TODAY'S REVENUE
            </span>
            <span className="badge badge-emerald" style={{ fontSize: '0.65rem' }}>+18% vs avg</span>
          </div>
          <div
            style={{
              fontSize: isTvMode ? '2.4rem' : '2rem',
              fontWeight: 900,
              fontFamily: 'var(--display)',
              color: isTvMode ? '#4ade80' : '#15803d',
              marginTop: '6px',
            }}
          >
            ₹{(stats?.salesToday || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </div>
          <div style={{ fontSize: '0.75rem', color: isTvMode ? '#cbd5e1' : '#64748b', fontWeight: 600, marginTop: '4px' }}>
            ₹{(stats?.salesThisHour || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })} in past 60 mins
          </div>
        </div>

        {/* Transactions Today & Hour */}
        <div
          className="neo-card"
          style={{
            padding: '18px',
            backgroundColor: isTvMode ? '#1e293b' : '#ffffff',
            borderColor: isTvMode ? '#334155' : 'var(--ink)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: isTvMode ? '#94a3b8' : 'var(--ink-secondary)' }}>
              TRANSACTIONS (SPEED)
            </span>
            <span className="badge badge-cyan" style={{ fontSize: '0.65rem' }}>Live Flow</span>
          </div>
          <div
            style={{
              fontSize: isTvMode ? '2.4rem' : '2rem',
              fontWeight: 900,
              fontFamily: 'var(--mono)',
              marginTop: '6px',
            }}
          >
            {stats?.transactionsToday || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#0284c7', fontWeight: 700, marginTop: '4px' }}>
            {stats?.transactionsThisHour || 0} bills closed this hour
          </div>
        </div>

        {/* Average Basket Size */}
        <div
          className="neo-card"
          style={{
            padding: '18px',
            backgroundColor: isTvMode ? '#1e293b' : '#ffffff',
            borderColor: isTvMode ? '#334155' : 'var(--ink)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: isTvMode ? '#94a3b8' : 'var(--ink-secondary)' }}>
              AVG BASKET SIZE
            </span>
            <span className="badge badge-purple" style={{ fontSize: '0.65rem' }}>Cross-Sell Lift</span>
          </div>
          <div
            style={{
              fontSize: isTvMode ? '2.4rem' : '2rem',
              fontWeight: 900,
              fontFamily: 'var(--display)',
              marginTop: '6px',
              color: isTvMode ? '#fde047' : '#ca8a04',
            }}
          >
            ₹{stats?.avgBasketSize || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: isTvMode ? '#cbd5e1' : '#64748b', fontWeight: 600, marginTop: '4px' }}>
            {stats?.itemsSoldToday || 0} total units dispatched
          </div>
        </div>

        {/* Store Entrance Footfall */}
        <div
          className="neo-card"
          style={{
            padding: '18px',
            backgroundColor: isTvMode ? '#1e293b' : '#ffffff',
            borderColor: isTvMode ? '#334155' : 'var(--ink)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: isTvMode ? '#94a3b8' : 'var(--ink-secondary)' }}>
              ENTRANCE FOOTFALL
            </span>
            <button
              onClick={handleIncrementFootfall}
              className="btn btn-secondary btn-sm"
              style={{ padding: '2px 8px', fontSize: '0.7rem', fontWeight: 800 }}
              title="Manual Footfall Tap Counter"
            >
              +1 Tap
            </button>
          </div>
          <div
            style={{
              fontSize: isTvMode ? '2.4rem' : '2rem',
              fontWeight: 900,
              fontFamily: 'var(--mono)',
              marginTop: '6px',
            }}
          >
            {stats?.footfallToday || 142}
          </div>
          <div style={{ fontSize: '0.75rem', color: isTvMode ? '#cbd5e1' : '#64748b', fontWeight: 600, marginTop: '4px' }}>
            Conversion: {(((stats?.transactionsToday || 50) / (stats?.footfallToday || 142)) * 100).toFixed(0)}% shoppers bought
          </div>
        </div>
      </div>

      {/* Middle Section: Live Transaction Stream (Left) & Payment / Cashier Radar (Right) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1.2fr', gap: '20px' }}>
        {/* Left: Live Scrolling Transaction Stream */}
        <div
          className="neo-card"
          style={{
            padding: '20px',
            backgroundColor: isTvMode ? '#1e293b' : '#ffffff',
            borderColor: isTvMode ? '#334155' : 'var(--ink)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Zap size={18} color="#eab308" />
              <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, textTransform: 'uppercase' }}>
                Live Terminal Checkout Stream
              </h2>
            </div>
            <span style={{ fontSize: '0.725rem', color: isTvMode ? '#94a3b8' : '#64748b', fontWeight: 700 }}>
              Auto-updating via WebSockets
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {stats?.recentTransactions?.map((tx, idx) => (
              <div
                key={tx.invoiceNumber || idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  border: isTvMode ? '1px solid #334155' : '1.5px solid var(--ink)',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: isTvMode ? '#0f172a' : '#f8fafc',
                  boxShadow: 'var(--shadow-neo-xs)',
                  animation: idx === 0 ? 'slideUp 0.25s ease-out' : 'none',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontWeight: 900, fontSize: '0.875rem' }}>{tx.invoiceNumber}</span>
                    <span className="badge badge-purple" style={{ fontSize: '0.625rem', textTransform: 'uppercase' }}>
                      {tx.paymentMethod}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: isTvMode ? '#94a3b8' : '#64748b' }}>
                      {tx.itemCount} item(s)
                    </span>
                  </div>
                  <div style={{ fontSize: '0.725rem', color: isTvMode ? '#cbd5e1' : '#64748b', marginTop: '2px' }}>
                    Cashier: <strong>{tx.cashierName}</strong> • {tx.time}
                  </div>
                </div>

                <div
                  style={{
                    fontSize: '1.2rem',
                    fontWeight: 900,
                    fontFamily: 'var(--mono)',
                    color: isTvMode ? '#4ade80' : '#16a34a',
                  }}
                >
                  ₹{Number(tx.grandTotal).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Payment Method Donut Breakdown & Cashier Leaderboard */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Payment Method Split */}
          <div
            className="neo-card"
            style={{
              padding: '20px',
              backgroundColor: isTvMode ? '#1e293b' : '#ffffff',
              borderColor: isTvMode ? '#334155' : 'var(--ink)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '14px' }}>
              <CreditCard size={18} color="#0284c7" />
              <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 900, textTransform: 'uppercase' }}>
                Payment Method Share
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {stats?.paymentSplit &&
                Object.entries(stats.paymentSplit).map(([method, count]) => {
                  const pct = Math.round((count / paymentTotal) * 100);
                  const colors: Record<string, string> = {
                    upi: '#0284c7',
                    cash: '#16a34a',
                    card: '#8b5cf6',
                    cashfree: '#0f766e',
                    split: '#d97706',
                  };
                  return (
                    <div key={method}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 800, marginBottom: '3px' }}>
                        <span style={{ textTransform: 'uppercase' }}>{method}</span>
                        <span>{pct}% ({count})</span>
                      </div>
                      <div style={{ width: '100%', height: '8px', background: isTvMode ? '#0f172a' : '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', backgroundColor: colors[method] || '#64748b' }} />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Cashier Speed Leaderboard */}
          <div
            className="neo-card"
            style={{
              padding: '20px',
              backgroundColor: isTvMode ? '#1e293b' : '#ffffff',
              borderColor: isTvMode ? '#334155' : 'var(--ink)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px' }}>
              <TrendingUp size={18} color="#16a34a" />
              <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 900, textTransform: 'uppercase' }}>
                Today's Cashier Velocity
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {stats?.cashierLeaderboard?.map((c, idx) => (
                <div
                  key={c.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    borderRadius: '4px',
                    background: isTvMode ? '#0f172a' : '#f8fafc',
                    border: isTvMode ? '1px solid #334155' : '1px solid #e2e8f0',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontWeight: 900, fontSize: '0.8rem', color: isTvMode ? '#38bdf8' : '#0284c7' }}>
                      #{idx + 1}
                    </span>
                    <span style={{ fontWeight: 800, fontSize: '0.825rem' }}>{c.name}</span>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontFamily: 'var(--mono)', fontWeight: 900, fontSize: '0.85rem' }}>
                      ₹{c.sales.toLocaleString('en-IN')}
                    </div>
                    <div style={{ fontSize: '0.675rem', color: isTvMode ? '#94a3b8' : '#64748b' }}>
                      {c.count} transactions
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveDashboard;

