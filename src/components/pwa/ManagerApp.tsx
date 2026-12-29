import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';
import {
  Home,
  CheckSquare,
  AlertTriangle,
  Zap,
  BarChart3,
  Building2,
  TrendingUp,
  ShieldCheck,
  CheckCircle,
  XCircle,
  Clock,
  ArrowUpRight,
  Bell,
  RefreshCw,
} from 'lucide-react';

export const ManagerApp: React.FC = () => {
  const { showToast, purchaseOrders, confirmPurchaseOrder, ownerProfile } = useApp();
  const [activeTab, setActiveTab] = useState<'home' | 'approvals' | 'alerts' | 'live' | 'reports'>('home');
  const [liveStats, setLiveStats] = useState<any>(null);
  const [anomalies, setAnomalies] = useState<any[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);

  const fetchMobileData = async () => {
    try {
      const statsRes = await api.get('/live/stats');
      if (statsRes && statsRes.data) setLiveStats(statsRes.data);

      const anomRes = await api.get('/anomalies?limit=10&status=unresolved');
      if (anomRes && anomRes.data) setAnomalies(anomRes.data);

      const trfRes = await api.get('/transfers?status=draft');
      if (trfRes && trfRes.data) setTransfers(trfRes.data);
    } catch {
      // Offline fallback
    }
  };

  useEffect(() => {
    fetchMobileData();
    const interval = setInterval(fetchMobileData, 10000);
    return () => clearInterval(interval);
  }, []);

  const pendingPOs = purchaseOrders.filter((po) => po.status === 'draft');
  const pendingApprovalsCount = pendingPOs.length + transfers.length;

  return (
    <div
      style={{
        maxWidth: '480px',
        margin: '0 auto',
        minHeight: '100vh',
        backgroundColor: 'var(--paper-elevated)',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 0 25px rgba(0, 0, 0, 0.1)',
        paddingBottom: '70px',
      }}
    >
      {/* Top Mobile App Header */}
      <div
        style={{
          padding: '16px 20px',
          background: '#0f172a',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          position: 'sticky',
          top: 0,
          zIndex: 100,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontFamily: 'var(--display)', fontWeight: 900, fontSize: '1.2rem', letterSpacing: '-0.02em' }}>
              LEDGER
            </span>
            <span className="badge badge-cyan" style={{ fontSize: '0.625rem' }}>
              MANAGER PWA
            </span>
          </div>
          <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
            {ownerProfile.ownerName} (Owner) • {ownerProfile.shopName}
          </div>
        </div>

        <button
          onClick={fetchMobileData}
          style={{ background: 'transparent', border: 'none', color: '#38bdf8', cursor: 'pointer' }}
          aria-label="Refresh Mobile Data"
        >
          <RefreshCw size={18} />
        </button>
      </div>

      {/* SCREEN 1: HOME */}
      {activeTab === 'home' && (
        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Revenue KPI Card */}
          <div
            className="neo-card"
            style={{
              padding: '18px',
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              color: '#ffffff',
            }}
          >
            <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', opacity: 0.9 }}>
              TODAY'S STORE REVENUE
            </div>
            <div style={{ fontSize: '2.2rem', fontWeight: 900, fontFamily: 'var(--display)', marginTop: '4px' }}>
              ₹{(liveStats?.salesToday || 84250).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
            <div style={{ fontSize: '0.75rem', opacity: 0.9, marginTop: '4px' }}>
              {liveStats?.transactionsToday || 142} sales closed today • Avg Basket: ₹{liveStats?.avgBasketSize || 593}
            </div>
          </div>

          {/* Quick Metrics Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="neo-card" style={{ padding: '14px' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                Pending Approvals
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 900, fontFamily: 'var(--mono)', color: pendingApprovalsCount > 0 ? '#dc2626' : '#16a34a' }}>
                {pendingApprovalsCount}
              </div>
            </div>

            <div className="neo-card" style={{ padding: '14px' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                Active Anomalies
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 900, fontFamily: 'var(--mono)', color: anomalies.length > 0 ? '#b45309' : '#16a34a' }}>
                {anomalies.length}
              </div>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
              Quick Store Actions
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <button
                onClick={() => setActiveTab('approvals')}
                className="btn btn-secondary"
                style={{ padding: '12px', fontSize: '0.8rem', fontWeight: 800, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '4px' }}
              >
                <CheckSquare size={18} color="#0284c7" />
                <span>Review Approvals</span>
              </button>

              <button
                onClick={() => setActiveTab('alerts')}
                className="btn btn-secondary"
                style={{ padding: '12px', fontSize: '0.8rem', fontWeight: 800, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '4px' }}
              >
                <AlertTriangle size={18} color="#ef4444" />
                <span>Loss Prevention</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 2: APPROVALS */}
      {activeTab === 'approvals' && (
        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h2 style={{ margin: '0 0 4px 0', fontSize: '1.1rem', fontWeight: 900 }}>
            Pending Authorization Desk ({pendingApprovalsCount})
          </h2>

          {pendingPOs.length === 0 && transfers.length === 0 ? (
            <div className="neo-card" style={{ padding: '30px', textAlign: 'center', color: 'var(--ink-muted)' }}>
              <CheckCircle size={32} color="#16a34a" style={{ margin: '0 auto 8px', display: 'block' }} />
              <div style={{ fontWeight: 800 }}>No pending authorizations</div>
            </div>
          ) : (
            <>
              {pendingPOs.map((po) => (
                <div key={po.id} className="neo-card" style={{ padding: '14px', backgroundColor: 'var(--paper-elevated)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.85rem' }}>
                    <span>PO #{po.poNumber}</span>
                    <span style={{ color: '#0284c7', fontFamily: 'var(--mono)' }}>₹{po.totalAmount.toLocaleString('en-IN')}</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                    Supplier: {po.supplierName} • {po.items.length} items
                  </div>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                    <button
                      onClick={() => {
                        confirmPurchaseOrder(po.id);
                        showToast(`PO #${po.poNumber} confirmed!`, 'success');
                      }}
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1, padding: '6px' }}
                    >
                      Confirm PO
                    </button>
                  </div>
                </div>
              ))}

              {transfers.map((trf) => (
                <div key={trf._id} className="neo-card" style={{ padding: '14px', backgroundColor: 'var(--paper-elevated)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.85rem' }}>
                    <span>Transfer #{trf.transferNumber}</span>
                    <span className="badge badge-purple" style={{ fontSize: '0.65rem' }}>{trf.totalQuantity} units</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                    {trf.sourceBranchName} → {trf.destinationBranchName}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {/* SCREEN 3: ALERTS */}
      {activeTab === 'alerts' && (
        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h2 style={{ margin: '0 0 4px 0', fontSize: '1.1rem', fontWeight: 900 }}>
            Loss Prevention & Anomaly Alerts
          </h2>

          {anomalies.map((a) => (
            <div
              key={a._id}
              className="neo-card"
              style={{
                padding: '14px',
                borderLeft: `4px solid ${a.severity === 'critical' ? '#ef4444' : '#f59e0b'}`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <span className="badge badge-rose" style={{ fontSize: '0.65rem' }}>{a.severity.toUpperCase()}</span>
                <span style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
                  {new Date(a.detectedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <p style={{ margin: '4px 0', fontSize: '0.8rem', fontWeight: 700, lineHeight: 1.3 }}>
                {a.description}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* SCREEN 4: LIVE FEED */}
      {activeTab === 'live' && (
        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h2 style={{ margin: '0 0 4px 0', fontSize: '1.1rem', fontWeight: 900 }}>
            Live POS Transaction Stream
          </h2>

          {liveStats?.recentTransactions?.map((tx: any, idx: number) => (
            <div
              key={tx.invoiceNumber || idx}
              className="neo-card"
              style={{ padding: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.85rem' }}>{tx.invoiceNumber}</div>
                <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)' }}>
                  {tx.cashierName} • {tx.paymentMethod.toUpperCase()} • {tx.time}
                </div>
              </div>
              <div style={{ fontFamily: 'var(--mono)', fontWeight: 900, color: '#16a34a', fontSize: '1.1rem' }}>
                ₹{Number(tx.grandTotal).toFixed(2)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SCREEN 5: REPORTS */}
      {activeTab === 'reports' && (
        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h2 style={{ margin: '0 0 4px 0', fontSize: '1.1rem', fontWeight: 900 }}>
            Store Performance Pulse
          </h2>

          <div className="neo-card" style={{ padding: '16px' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink-muted)' }}>PERIOD COMPARISON</div>
            <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.8rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Today (So Far)</span>
                <strong className="font-mono">₹{(liveStats?.salesToday || 84250).toLocaleString('en-IN')}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-muted)' }}>
                <span>Yesterday Same Time</span>
                <span className="font-mono">₹74,120</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16a34a', fontWeight: 800 }}>
                <span>Growth Lift</span>
                <span>+13.6%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sticky Navigation Dock */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          maxWidth: '480px',
          margin: '0 auto',
          background: 'var(--paper-elevated)',
          borderTop: '2px solid var(--ink)',
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          padding: '8px 4px',
          zIndex: 200,
        }}
      >
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'approvals', label: 'Approvals', icon: CheckSquare, badge: pendingApprovalsCount },
          { id: 'alerts', label: 'Alerts', icon: AlertTriangle, badge: anomalies.length },
          { id: 'live', label: 'Live', icon: Zap },
          { id: 'reports', label: 'Reports', icon: BarChart3 },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
                color: isActive ? '#0284c7' : '#64748b',
                position: 'relative',
              }}
            >
              <Icon size={18} strokeWidth={isActive ? 2.5 : 1.75} />
              <span style={{ fontSize: '0.625rem', fontWeight: isActive ? 900 : 600 }}>{tab.label}</span>
              {tab.badge && tab.badge > 0 ? (
                <span
                  style={{
                    position: 'absolute',
                    top: '-2px',
                    right: '18px',
                    background: '#ef4444',
                    color: '#ffffff',
                    fontSize: '0.55rem',
                    fontWeight: 900,
                    width: '14px',
                    height: '14px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default ManagerApp;
