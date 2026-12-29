import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ShieldCheck,
  AlertTriangle,
  QrCode,
  Search,
  ExternalLink,
  Cpu,
  Clock,
  MapPin,
  Thermometer,
  User,
  ArrowRight,
  CheckCircle2,
  AlertOctagon,
  Hash,
  Activity,
  Layers,
  Sparkles,
} from 'lucide-react';
import { api } from '../../services/api';

type SupplyChainStage = 'MANUFACTURER' | 'WHOLESALER' | 'DISTRIBUTOR' | 'RETAILER' | 'CONSUMER';

const STAGE_ORDER: SupplyChainStage[] = [
  'MANUFACTURER',
  'WHOLESALER',
  'DISTRIBUTOR',
  'RETAILER',
  'CONSUMER',
];

const STAGE_LABELS: Record<SupplyChainStage, string> = {
  MANUFACTURER: 'Manufacturer',
  WHOLESALER: 'Wholesaler',
  DISTRIBUTOR: 'Distributor',
  RETAILER: 'Retailer',
  CONSUMER: 'Consumer',
};

interface HandoffItem {
  id: number;
  batchNumber: string;
  stage?: SupplyChainStage;
  location: string;
  handlerName: string;
  action: string;
  tempCelsius: string;
  timestamp: string;
  prevHash?: string;
  recordHash: string;
  txHash: string;
  blockNumber: number;
}

interface BatchSummary {
  batchNumber: string;
  eventCount: number;
  isRecalled: boolean;
  chainIntact?: boolean;
  currentStage?: SupplyChainStage;
  nextStage?: SupplyChainStage | null;
  latestEvent?: HandoffItem;
}

export const ChainOfCustody: React.FC = () => {
  const { batches, showToast, ownerProfile } = useApp();
  const [selectedBatch, setSelectedBatch] = useState<string>('BAT-AMUL-2026-001');
  const [history, setHistory] = useState<HandoffItem[]>([]);
  const [batchList, setBatchList] = useState<BatchSummary[]>([]);
  const [stats, setStats] = useState({
    totalBatches: 4,
    totalHandoffs: 12,
    totalRecalls: 0,
    connectedNode: false,
    contractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [recallReason, setRecallReason] = useState('');
  const [isRecalling, setIsRecalling] = useState(false);
  const [recallSuccess, setRecallSuccess] = useState<string | null>(null);

  // New Handoff Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLocation, setNewLocation] = useState('Central Logistics Cold Store #4');
  const [newAction, setNewAction] = useState('TEMPERATURE_COMPLIANCE_AUDIT');
  const [newTemp, setNewTemp] = useState('3.9°C');

  const fetchStats = async () => {
    try {
      const res = await api.get('/blockchain/stats');
      if (res.success && res.data) {
        setStats(res.data);
      }
    } catch {
      // offline fallback
    }
  };

  const fetchBatches = async () => {
    try {
      const res = await api.get('/blockchain/batches');
      if (res.success && res.data) {
        setBatchList(res.data);
      }
    } catch {
      // fallback
    }
  };

  const fetchBatchHistory = async (batchNumber: string) => {
    setIsLoading(true);
    try {
      const res = await api.get(`/blockchain/batch/${encodeURIComponent(batchNumber)}/history`);
      if (res.success && res.data) {
        setHistory(res.data);
      }
    } catch (e) {
      console.warn('Failed to load batch history from backend');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchBatches();
  }, []);

  useEffect(() => {
    if (selectedBatch) {
      fetchBatchHistory(selectedBatch);
    }
  }, [selectedBatch]);

  const handleTriggerRecall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recallReason.trim()) return;

    setIsRecalling(true);
    try {
      const res = await api.post('/blockchain/recall', {
        batchNumber: selectedBatch,
        reason: recallReason,
      });

      if (res.success) {
        setRecallSuccess(`EMERGENCY RECALL successfully committed on-chain for batch ${selectedBatch}!`);
        setRecallReason('');
        fetchStats();
        fetchBatches();
        fetchBatchHistory(selectedBatch);
      }
    } catch (err: any) {
      showToast(err.message || 'Recall submission failed', 'error');
    } finally {
      setIsRecalling(false);
    }
  };

  const handleAddHandoff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/blockchain/record-handoff', {
        batchNumber: selectedBatch,
        location: newLocation,
        action: newAction,
        tempCelsius: newTemp,
        handlerName: ownerProfile?.ownerName || 'Owner',
      });

      if (res.success) {
        setShowAddModal(false);
        fetchStats();
        fetchBatches();
        fetchBatchHistory(selectedBatch);
      }
    } catch (err: any) {
      showToast(err.message || 'Handoff record failed', 'error');
    }
  };

  const currentBatchMeta = batchList.find((b) => b.batchNumber === selectedBatch);
  const isCurrentBatchRecalled = currentBatchMeta?.isRecalled;
  const currentStage: SupplyChainStage =
    currentBatchMeta?.currentStage || history[history.length - 1]?.stage || 'RETAILER';
  const currentStageIdx = STAGE_ORDER.indexOf(currentStage);
  const nextStage: SupplyChainStage | null =
    currentStageIdx < STAGE_ORDER.length - 1 ? STAGE_ORDER[currentStageIdx + 1] : null;
  const isChainIntact = currentBatchMeta?.chainIntact !== false;

  const [isAdvancingStage, setIsAdvancingStage] = useState(false);

  const handleAdvanceStage = async () => {
    if (!nextStage || isCurrentBatchRecalled) return;
    setIsAdvancingStage(true);
    try {
      const res = await api.post('/blockchain/advance-stage', {
        batchNumber: selectedBatch,
        nextStage,
        location: `${STAGE_LABELS[nextStage]} Node (${ownerProfile?.shopName || 'Ledger Store'})`,
        handlerName: ownerProfile?.ownerName || 'Operator',
        tempCelsius: nextStage === 'CONSUMER' ? 'Ambient' : '4.0°C',
      });
      if (res.success) {
        showToast(`Batch ${selectedBatch} advanced to ${STAGE_LABELS[nextStage]}`, 'success');
        fetchStats();
        fetchBatches();
        fetchBatchHistory(selectedBatch);
      }
    } catch (err: any) {
      showToast(err.message || 'Stage transition failed', 'error');
    } finally {
      setIsAdvancingStage(false);
    }
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1440px', margin: '0 auto', color: 'var(--ink)' }}>
      {/* Header Banner — Unified Flat Ink & Paper Design */}
      <div
        style={{
          background: 'var(--paper-elevated)',
          border: '1.5px solid var(--ink-border)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-neo-sm)',
          padding: '24px 28px',
          color: 'var(--ink)',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div className="badge" style={{ background: 'var(--paper-container)', color: 'var(--ink-secondary)', marginBottom: '10px' }}>
              <Cpu size={14} strokeWidth={1.5} />
              <span>Smart contract provenance · EVM hash-chained ledger</span>
            </div>
            <h1 style={{ fontFamily: 'var(--display)', fontSize: '1.625rem', fontWeight: 600, margin: '0 0 6px', letterSpacing: '-0.02em', color: 'var(--ink)' }}>
              Chain of custody & batch provenance
            </h1>
            <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--ink-muted)', maxWidth: '640px' }}>
              5-stage supply chain tracking from Manufacturer to Consumer with Keccak-256 prevHash linkage, live tamper verification, and emergency batch recall.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                background: 'var(--paper-container)',
                border: '1px solid var(--hairline)',
                borderRadius: 'var(--radius-sm)',
                padding: '10px 16px',
                textAlign: 'right',
              }}
            >
              <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', fontWeight: 500 }}>
                Smart contract
              </div>
              <div className="font-mono" style={{ fontSize: '0.8125rem', color: 'var(--ink)', fontWeight: 600 }}>
                {stats.contractAddress ? `${stats.contractAddress.substring(0, 8)}...${stats.contractAddress.slice(-6)}` : '0x5FbD...0aa3'}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--emerald-dark)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px', marginTop: '2px' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--color-success)' }} />
                <span>{stats.connectedNode ? 'EVM Node Connected' : 'Local Hash-Chained Ledger'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 4 TailAdmin-style KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginTop: '20px' }}>
          <div className="kpi-card">
            <div className="kpi-label">Tracked SKU batches</div>
            <div className="kpi-value">{stats.totalBatches || 4}</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Cryptographic handoffs</div>
            <div className="kpi-value">{stats.totalHandoffs || 12}</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Active recalls</div>
            <div className="kpi-value" style={{ color: stats.totalRecalls > 0 ? 'var(--color-danger)' : 'var(--ink)' }}>
              {stats.totalRecalls}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Hash chain integrity</div>
            <div className="kpi-value" style={{ fontSize: '1.125rem', color: isChainIntact ? 'var(--emerald-dark)' : 'var(--color-danger)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={18} strokeWidth={1.75} />
              <span>{isChainIntact ? 'Intact' : 'Tampered'}</span>
            </div>
          </div>
        </div>

        {/* 5-Stage Supply Chain Pipeline (Manufacturer → Wholesaler → Distributor → Retailer → Consumer) */}
        <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--hairline)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
              5-stage custody lifecycle · {selectedBatch}
            </div>
            {nextStage && !isCurrentBatchRecalled && (
              <button
                type="button"
                onClick={handleAdvanceStage}
                disabled={isAdvancingStage}
                className="btn btn-primary btn-sm"
              >
                <ArrowRight size={14} strokeWidth={1.75} />
                <span>{isAdvancingStage ? 'Committing...' : `Advance to ${STAGE_LABELS[nextStage]}`}</span>
              </button>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '8px' }}>
            {STAGE_ORDER.map((stage, i) => {
              const completed = i < currentStageIdx;
              const active = i === currentStageIdx;
              return (
                <div
                  key={stage}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: active ? '1.5px solid var(--ink)' : '1px solid var(--hairline)',
                    background: active ? 'var(--ink)' : completed ? 'var(--emerald-light)' : 'var(--paper-container)',
                    color: active ? 'var(--paper)' : completed ? 'var(--emerald-dark)' : 'var(--ink-muted)',
                    fontSize: '0.75rem',
                    fontWeight: active || completed ? 600 : 400,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span className="font-mono tabular-nums" style={{ fontSize: '0.7rem', opacity: 0.8 }}>{i + 1}</span>
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {STAGE_LABELS[stage]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Grid: Left Batch Explorer (320px) + Right Visual Provenance (Flex) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 340px) 1fr', gap: '20px', alignItems: 'start' }}>
        {/* Left Column: Batch Selector */}
        <div className="neo-card" style={{ padding: '20px', background: 'var(--paper-elevated)', border: '2px solid var(--ink)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-neo-sm)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0, textTransform: 'uppercase', letterSpacing: '0.02em' }}>
              Batch Manifest
            </h3>
            <span style={{ fontSize: '0.75rem', background: 'var(--paper-container)', padding: '3px 8px', borderRadius: 'var(--radius-full)', fontWeight: 800 }}>
              {batchList.length || 4} Registered
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {(batchList.length > 0 ? batchList : [
              { batchNumber: 'BAT-AMUL-2026-001', eventCount: 3, isRecalled: false },
              { batchNumber: 'BAT-TATA-2026-002', eventCount: 3, isRecalled: false },
              { batchNumber: 'BAT-FORT-2026-003', eventCount: 3, isRecalled: false },
              { batchNumber: 'BAT-MAGG-2026-004', eventCount: 3, isRecalled: false },
            ]).map((b) => (
              <button
                key={b.batchNumber}
                type="button"
                onClick={() => {
                  setSelectedBatch(b.batchNumber);
                  setRecallSuccess(null);
                }}
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: selectedBatch === b.batchNumber ? '1.5px solid var(--ink)' : '1px solid var(--hairline)',
                  background: selectedBatch === b.batchNumber
                    ? (b.isRecalled ? 'var(--red-light)' : 'var(--paper-container-high)')
                    : (b.isRecalled ? 'var(--red-light)' : 'var(--paper-elevated)'),
                  boxShadow: selectedBatch === b.batchNumber ? 'var(--shadow-neo-xs)' : 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                }}
              >
                <div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.825rem', fontWeight: 800, color: 'var(--ink)' }}>
                    {b.batchNumber}
                  </div>
                  <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', marginTop: '3px' }}>
                    {b.eventCount || 3} Custody Handoffs
                  </div>
                </div>

                {b.isRecalled ? (
                  <span style={{ background: '#ef4444', color: '#ffffff', fontSize: '0.65rem', fontWeight: 900, padding: '2px 6px', borderRadius: '4px' }}>
                    RECALLED
                  </span>
                ) : (
                  <span style={{ background: '#dcfce7', color: '#15803d', fontSize: '0.65rem', fontWeight: 900, padding: '2px 6px', borderRadius: '4px' }}>
                    VERIFIED
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Action to log handoff */}
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="btn btn-secondary"
            style={{ width: '100%', marginTop: '18px', padding: '10px', fontSize: '0.825rem', fontWeight: 800 }}
          >
            + Record New Custody Scan
          </button>
        </div>

        {/* Right Column: Visual Provenance Timeline & Audit */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Recall Alert Banner if Recalled */}
          {isCurrentBatchRecalled && (
            <div
              style={{
                background: '#fee2e2',
                border: '2px solid #ef4444',
                borderRadius: 'var(--radius-md)',
                padding: '16px 20px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                boxShadow: 'var(--shadow-neo-sm)',
              }}
            >
              <AlertOctagon size={28} color="#b91c1c" style={{ flexShrink: 0 }} />
              <div>
                <h4 style={{ margin: '0 0 4px', fontSize: '1rem', fontWeight: 900, color: '#991b1b' }}>
                  EMERGENCY RECALL IN EFFECT: BATCH {selectedBatch}
                </h4>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#7f1d1d' }}>
                  This batch has been locked by Quality Assurance. POS terminals will block checkout scanning for items in this lot.
                </p>
              </div>
            </div>
          )}

          {recallSuccess && (
            <div style={{ background: '#dcfce7', border: '1.5px solid #16a34a', padding: '12px 16px', borderRadius: '8px', color: '#166534', fontWeight: 700, fontSize: '0.85rem' }}>
              {recallSuccess}
            </div>
          )}

          {/* Provenance Flow Card */}
          <div className="neo-card" style={{ padding: '24px', background: 'var(--paper-elevated)', border: '2px solid var(--ink)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-neo-sm)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                  Active Batch Provenance
                </div>
                <h2 style={{ fontFamily: 'var(--font-mono)', fontSize: '1.4rem', fontWeight: 900, margin: '2px 0 0' }}>
                  {selectedBatch}
                </h2>
              </div>

              {/* QR Verification Mock Token */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--paper-container)', border: '1px solid var(--ink)', padding: '6px 12px', borderRadius: '8px' }}>
                <QrCode size={20} color="var(--ink)" />
                <div style={{ fontSize: '0.7rem', fontWeight: 800 }}>
                  QR PROVENANCE TOKEN
                  <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink-muted)', fontSize: '0.65rem' }}>
                    ledger.supply/verify/{selectedBatch}
                  </div>
                </div>
              </div>
            </div>

            {/* Timeline View */}
            <div style={{ position: 'relative', paddingLeft: '32px', margin: '24px 0' }}>
              {/* Connecting line */}
              <div
                style={{
                  position: 'absolute',
                  left: '11px',
                  top: '12px',
                  bottom: '12px',
                  width: '3px',
                  background: 'var(--ink)',
                }}
              />

              {history.map((event, idx) => (
                <div
                  key={event.id || idx}
                  style={{
                    position: 'relative',
                    marginBottom: idx === history.length - 1 ? 0 : '24px',
                  }}
                >
                  {/* Timeline dot */}
                  <div
                    style={{
                      position: 'absolute',
                      left: '-32px',
                      top: '4px',
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      background: idx === history.length - 1 ? '#10b981' : '#ffffff',
                      border: '2.5px solid var(--ink)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: 'var(--shadow-neo-xs)',
                    }}
                  >
                    {idx === history.length - 1 ? (
                      <CheckCircle2 size={14} color="#ffffff" />
                    ) : (
                      <span style={{ fontSize: '0.7rem', fontWeight: 900 }}>{idx + 1}</span>
                    )}
                  </div>

                  <div
                    style={{
                      background: 'var(--paper-container)',
                      border: '1.5px solid var(--ink)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '16px',
                      boxShadow: 'var(--shadow-neo-xs)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                      <span
                        style={{
                          background: '#e0f2fe',
                          color: '#0369a1',
                          padding: '3px 8px',
                          borderRadius: '4px',
                          fontSize: '0.75rem',
                          fontWeight: 800,
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        {event.action}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={12} /> {new Date(event.timestamp).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, fontSize: '0.95rem', margin: '4px 0' }}>
                      <MapPin size={16} color="#059669" />
                      <span>{event.location}</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: '6px', flexWrap: 'wrap' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <User size={13} /> {event.handlerName}
                      </span>
                      {event.tempCelsius && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#0284c7', fontWeight: 700 }}>
                          <Thermometer size={13} /> Temp: {event.tempCelsius}
                        </span>
                      )}
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
                        <Hash size={12} /> Block #{event.blockNumber}
                      </span>
                    </div>

                    <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px dashed var(--hairline)', fontSize: '0.675rem', fontFamily: 'var(--font-mono)', color: 'var(--ink-muted)', wordBreak: 'break-all' }}>
                      SHA3 Keccak Hash: {event.recordHash}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Emergency Recall Panel (Owner Safety Control) */}
          <div
            className="neo-card"
            style={{
              padding: '20px',
              background: '#fff1f2',
              border: '2px solid #ef4444',
              borderRadius: 'var(--radius-md)',
              boxShadow: 'var(--shadow-neo-sm)',
            }}
          >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <AlertTriangle size={20} color="#b91c1c" />
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 900, color: '#991b1b' }}>
                  Safety Recall Control (Authorized Role Only)
                </h3>
              </div>
              <p style={{ margin: '0 0 14px', fontSize: '0.825rem', color: '#7f1d1d' }}>
                Triggering a recall publishes an immediate halt event to all retail stores, halting further sales and alerting customers.
              </p>

              <form onSubmit={handleTriggerRecall} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder="Enter formal recall justification (e.g., Cold chain temperature excursion)"
                  value={recallReason}
                  onChange={(e) => setRecallReason(e.target.value)}
                  className="input-field"
                  style={{ flex: 1, minWidth: '240px', padding: '10px 14px', background: 'var(--paper-elevated)', border: '1.5px solid #ef4444' }}
                  required
                />
                <button
                  type="submit"
                  disabled={isRecalling || isCurrentBatchRecalled}
                  className="btn"
                  style={{
                    background: '#dc2626',
                    color: '#ffffff',
                    border: '1.5px solid var(--ink)',
                    padding: '10px 18px',
                    fontWeight: 900,
                  }}
                >
                  {isRecalling ? 'Broadcasting...' : isCurrentBatchRecalled ? 'Already Recalled' : 'Broadcast Recall Event'}
                </button>
              </form>
            </div>
        </div>
      </div>

      {/* Record Custody Scan Modal */}
      {showAddModal && (
        <div className="modal-overlay" style={{ zIndex: 9999 }}>
          <div
            style={{
              background: 'var(--paper-elevated)',
              border: '2px solid var(--ink)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-neo-md)',
              padding: '24px',
              maxWidth: '480px',
              width: '90%',
            }}
          >
            <h3 style={{ fontSize: '1.15rem', fontWeight: 900, margin: '0 0 16px' }}>
              Record Custody Handoff on Ledger
            </h3>

            <form onSubmit={handleAddHandoff}>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, marginBottom: '6px' }}>
                  Batch Number
                </label>
                <input
                  type="text"
                  value={selectedBatch}
                  disabled
                  className="input-field font-mono"
                  style={{ background: 'var(--paper-container)' }}
                />
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, marginBottom: '6px' }}>
                  Physical Location
                </label>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  className="input-field"
                  required
                />
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, marginBottom: '6px' }}>
                  Action / Audit Event
                </label>
                <select
                  value={newAction}
                  onChange={(e) => setNewAction(e.target.value)}
                  className="input-field"
                >
                  <option value="TRANSIT_INSPECTION_VERIFIED">TRANSIT_INSPECTION_VERIFIED</option>
                  <option value="TEMPERATURE_COMPLIANCE_AUDIT">TEMPERATURE_COMPLIANCE_AUDIT</option>
                  <option value="CROSS_DOCK_SORTING">CROSS_DOCK_SORTING</option>
                  <option value="STORE_RECEIVING_VERIFIED">STORE_RECEIVING_VERIFIED</option>
                  <option value="SHELF_REPLENISHMENT">SHELF_REPLENISHMENT</option>
                </select>
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, marginBottom: '6px' }}>
                  Ambient / Cold Storage Temp (°C)
                </label>
                <input
                  type="text"
                  value={newTemp}
                  onChange={(e) => setNewTemp(e.target.value)}
                  className="input-field"
                  placeholder="e.g. 4.1°C"
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Commit to Chain
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

