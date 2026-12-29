import React, { useEffect, useState } from 'react';
import { networkManager } from '../../services/networkManager';
import { offlineStorage } from '../../services/offlineStorageService';
import { SaleTransaction } from '../../types';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  History,
  RefreshCw,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';

interface OfflineSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OfflineSyncModal: React.FC<OfflineSyncModalProps> = ({ isOpen, onClose }) => {
  const [networkStatus, setNetworkStatus] = useState(networkManager.getStatus());
  const [pendingTxs, setPendingTxs] = useState<SaleTransaction[]>([]);
  const [syncHistory, setSyncHistory] = useState<any[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncBanner, setSyncBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const unsubscribe = networkManager.subscribe((status) => {
      setNetworkStatus(status);
    });

    loadData();

    return () => unsubscribe();
  }, [isOpen]);

  const loadData = async () => {
    try {
      const [txs, logs] = await Promise.all([
        offlineStorage.getPendingTransactions(),
        offlineStorage.getSyncHistory(),
      ]);
      setPendingTxs(txs);
      setSyncHistory(logs);
    } catch (err) {
      console.warn('Failed to load offline modal data:', err);
    }
  };

  const handleToggleSimulatedOffline = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.checked;
    await networkManager.setSimulatedOffline(val);
    setNetworkStatus(networkManager.getStatus());
    if (val) {
      setSyncBanner('Offline Simulation Active: POS will queue transactions locally in IndexedDB.');
    } else {
      setSyncBanner('Back Online: Reconnected to cloud backend.');
      handleManualSync();
    }
    setTimeout(() => setSyncBanner(null), 4000);
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      const res = await networkManager.syncPendingTransactions();
      if (res.success) {
        setSyncBanner(`Success: ${res.message}`);
        await loadData();
      } else {
        setSyncBanner(`Warning: ${res.message}`);
      }
    } catch (err: any) {
      setSyncBanner(`Sync error: ${err.message}`);
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncBanner(null), 4000);
    }
  };

  if (!isOpen) return null;

  const totalOfflineValue = pendingTxs.reduce((sum, tx) => sum + (tx.grandTotal || 0), 0);

  return (
    <div className="modal-overlay" style={{ zIndex: 1100 }}>
      <div
        className="modal-content"
        style={{
          maxWidth: '680px',
          background: 'var(--paper-elevated)',
          borderRadius: 'var(--radius-lg)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '18px 24px',
            borderBottom: '1px solid var(--nav-line)',
            background: 'var(--paper-container)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: networkStatus.isOnline ? '#047857' : '#b45309',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
              }}
            >
              {networkStatus.isOnline ? <Cloud size={20} /> : <CloudOff size={20} />}
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--display)', textTransform: 'uppercase' }}>
                Offline Resilience & Sync Center
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                IndexedDB Local Storage Queue & Cloud Reconnection Engine
              </p>
            </div>
          </div>
          <button id="btn-close-offline-modal" onClick={onClose} className="btn btn-secondary btn-sm" style={{ padding: '6px 10px' }}>
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {syncBanner && (
            <div
              style={{
                padding: '10px 16px',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.85rem',
                fontWeight: 600,
                background: syncBanner.startsWith('Success:') || syncBanner.includes('Back Online') ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 93, 68, 0.12)',
                color: syncBanner.startsWith('Success:') || syncBanner.includes('Back Online') ? '#047857' : '#c52a12',
                border: '1px solid var(--nav-line)',
              }}
            >
              {syncBanner}
            </div>
          )}

          {/* Network Status & Offline Simulator Toggle */}
          <div
            className="glass-panel"
            style={{
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: networkStatus.isOnline ? 'rgba(16, 185, 129, 0.05)' : 'rgba(245, 158, 11, 0.08)',
              border: `1px solid ${networkStatus.isOnline ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.4)'}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {networkStatus.isOnline ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#047857', fontWeight: 700 }}>
                  <Wifi size={20} />
                  <div>
                    <div>ONLINE — Cloud MongoDB Active</div>
                    <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', fontWeight: 400 }}>
                      Heartbeat healthy (http://localhost:5000/api)
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#b45309', fontWeight: 700 }}>
                  <WifiOff size={20} />
                  <div>
                    <div>OFFLINE MODE — Local Queue Active</div>
                    <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', fontWeight: 400 }}>
                      Sales safely buffered in browser IndexedDB
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Offline Simulation Switch */}
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: 'var(--ink)',
                userSelect: 'none',
              }}
            >
              <input
                id="toggle-simulate-offline"
                type="checkbox"
                checked={networkStatus.isSimulatedOffline}
                onChange={handleToggleSimulatedOffline}
                style={{ cursor: 'pointer', width: '16px', height: '16px' }}
              />
              Simulate Network Cut
            </label>
          </div>

          {/* Queue Statistics Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div className="glass-panel" style={{ padding: '16px', background: 'var(--paper-elevated)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                Pending Offline Sales
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 900, fontFamily: 'var(--display)', color: pendingTxs.length > 0 ? '#b45309' : '#047857', marginTop: '4px' }}>
                {pendingTxs.length} Transactions
              </div>
              <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', marginTop: '2px' }}>
                Awaiting cloud upload
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '16px', background: 'var(--paper-elevated)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                Total Offline Revenue
              </div>
              <div className="font-mono" style={{ fontSize: '1.8rem', fontWeight: 900, fontFamily: 'var(--display)', color: 'var(--ink)', marginTop: '4px' }}>
                ₹{totalOfflineValue.toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', marginTop: '2px' }}>
                To reconcile upon reconnect
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
              Last Cloud Sync:{' '}
              <strong style={{ color: 'var(--ink)' }}>
                {networkStatus.lastSyncedAt ? new Date(networkStatus.lastSyncedAt).toLocaleTimeString() : 'Just now'}
              </strong>
            </span>

            <button
              id="btn-force-sync"
              onClick={handleManualSync}
              disabled={isSyncing || !networkStatus.isOnline || pendingTxs.length === 0}
              className="btn btn-primary btn-sm"
              style={{
                background: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
                color: '#fff',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
              {isSyncing ? 'Synchronizing...' : 'Sync Queue to Cloud'}
            </button>
          </div>

          {/* Pending Transactions List */}
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink)', marginBottom: '8px', textTransform: 'uppercase' }}>
              Buffered Transactions in IndexedDB ({pendingTxs.length}):
            </div>
            {pendingTxs.length === 0 ? (
              <div
                style={{
                  padding: '24px',
                  textAlign: 'center',
                  background: '#fcfbf8',
                  borderRadius: 'var(--radius-md)',
                  border: '1px dashed var(--nav-line)',
                  color: 'var(--ink-muted)',
                  fontSize: '0.85rem',
                }}
              >
                <CheckCircle2 size={24} color="#047857" style={{ marginBottom: '6px' }} />
                <div>All sales are synchronized. No pending items in offline queue.</div>
              </div>
            ) : (
              <div style={{ maxHeight: '180px', overflowY: 'auto', border: '1px solid var(--nav-line)', borderRadius: 'var(--radius-md)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                  <thead>
                    <tr style={{ background: '#f7f6f2', borderBottom: '1px solid var(--nav-line)', textAlign: 'left' }}>
                      <th style={{ padding: '8px 12px' }}>Invoice</th>
                      <th style={{ padding: '8px 12px' }}>Customer</th>
                      <th style={{ padding: '8px 12px' }}>Payment</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right' }}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingTxs.map((tx) => (
                      <tr key={tx.id} style={{ borderBottom: '1px solid var(--nav-line)' }}>
                        <td style={{ padding: '8px 12px', fontWeight: 700 }} className="font-mono">{tx.invoiceNumber}</td>
                        <td style={{ padding: '8px 12px' }}>{tx.customerName || 'Walk-in'}</td>
                        <td style={{ padding: '8px 12px' }}>
                          <span className="badge badge-secondary" style={{ fontSize: '0.675rem' }}>
                            {tx.payment?.method?.toUpperCase() || 'CASH'}
                          </span>
                        </td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 800 }} className="font-mono">
                          ₹{tx.grandTotal}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Sync History Logs */}
          {syncHistory.length > 0 && (
            <div style={{ borderTop: '1px solid var(--nav-line)', paddingTop: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: '8px' }}>
                <History size={14} /> Recent Sync Audit Log:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '100px', overflowY: 'auto' }}>
                {syncHistory.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    style={{
                      fontSize: '0.75rem',
                      padding: '6px 10px',
                      background: '#f7f6f2',
                      borderRadius: 'var(--radius-sm)',
                      display: 'flex',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span>{log.details}</span>
                    <span style={{ color: 'var(--ink-muted)' }}>{new Date(log.timestamp).toLocaleTimeString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
