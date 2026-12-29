import React, { useState, useMemo } from 'react';
import {
  Banknote,
  Coins,
  Calculator,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  History,
  Printer,
  X,
  FileSpreadsheet,
  Lock,
  Unlock,
  ShieldCheck,
} from 'lucide-react';
import {
  useCashRegister,
  computeDenominationsTotal,
  DEFAULT_OPENING_FLOAT_DENOMINATIONS,
} from '../../context/CashRegisterContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  DenominationCounts,
  DenominationValue,
  INDIAN_CURRENCY_DENOMINATIONS,
} from '../../types/cashRegister';

interface CashRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CashRegisterModal: React.FC<CashRegisterModalProps> = ({ isOpen, onClose }) => {
  const {
    session,
    history,
    isRegisterOpen,
    currentDrawerBalance,
    drawerDenominations,
    recordPayIn,
    recordPayOut,
    closeRegister,
    openRegister,
  } = useCashRegister();

  const { ownerProfile } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<'drawer' | 'in_out' | 'movements' | 'reconciliation'>('drawer');

  // Pay In / Pay Out state
  const [movementType, setMovementType] = useState<'pay_in' | 'pay_out'>('pay_out');
  const [movementAmount, setMovementAmount] = useState<string>('');
  const [movementReason, setMovementReason] = useState<string>('Petty Cash Expense');
  const [movementDenoms, setMovementDenoms] = useState<Partial<DenominationCounts>>({});

  // Day-end physical reconciliation state
  const [physicalCounts, setPhysicalCounts] = useState<DenominationCounts>(() => ({ ...(drawerDenominations || DEFAULT_OPENING_FLOAT_DENOMINATIONS) }));
  const [varianceReason, setVarianceReason] = useState<string>('Exact Reconciliation');
  const [isClosureDone, setIsClosureDone] = useState<boolean>(false);

  // Sync physical counts with drawer counts when modal opens
  React.useEffect(() => {
    if (isOpen) {
      setPhysicalCounts({ ...(drawerDenominations || DEFAULT_OPENING_FLOAT_DENOMINATIONS) });
      setIsClosureDone(session?.status === 'closed');
    }
  }, [isOpen, drawerDenominations, session?.status]);

  // Physical count total
  const physicalTotal = useMemo(() => {
    return computeDenominationsTotal(physicalCounts);
  }, [physicalCounts]);

  const variance = useMemo(() => {
    const expected = session?.expectedDrawerBalance ?? currentDrawerBalance ?? 0;
    return Math.round((physicalTotal - expected) * 100) / 100;
  }, [physicalTotal, session?.expectedDrawerBalance, currentDrawerBalance]);

  if (!isOpen) return null;

  if (!isOpen) return null;

  const handlePhysicalCountChange = (denom: DenominationValue, val: string) => {
    const num = Math.max(0, parseInt(val, 10) || 0);
    setPhysicalCounts((prev) => ({ ...prev, [denom]: num }));
  };

  const handleQuickAddPhysical = (denom: DenominationValue, delta: number) => {
    setPhysicalCounts((prev) => ({
      ...prev,
      [denom]: Math.max(0, (prev[denom] || 0) + delta),
    }));
  };

  const handlePayInOutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const enteredAmt = parseFloat(movementAmount);
    const denomsTotal = computeDenominationsTotal(movementDenoms);
    const finalAmount = denomsTotal > 0 ? denomsTotal : enteredAmt;

    if (!finalAmount || finalAmount <= 0) {
      toast.showToast('Please enter a valid amount or select denominations', 'error');
      return;
    }

    if (movementType === 'pay_out' && finalAmount > currentDrawerBalance) {
      toast.showToast(`Cannot pay out ₹${finalAmount}. Drawer balance is only ₹${currentDrawerBalance}`, 'error');
      return;
    }

    if (movementType === 'pay_in') {
      recordPayIn(finalAmount, movementDenoms, movementReason || 'Cash Addition');
      toast.showToast(`Successfully added ₹${finalAmount.toLocaleString('en-IN')} to drawer`, 'success');
    } else {
      recordPayOut(finalAmount, movementDenoms, movementReason || 'Petty Cash Payout');
      toast.showToast(`Successfully paid out ₹${finalAmount.toLocaleString('en-IN')} from drawer`, 'success');
    }

    setMovementAmount('');
    setMovementReason('');
    setMovementDenoms({});
    setActiveTab('drawer');
  };

  const handleFinalizeClosure = () => {
    const closed = closeRegister(physicalCounts, varianceReason);
    setIsClosureDone(true);
    toast.showToast(
      `Register closed successfully! Physical: ₹${closed.closingBalance?.toLocaleString('en-IN')} (Variance: ₹${closed.variance?.toLocaleString('en-IN')})`,
      'success'
    );
  };

  const handleReopenRegister = () => {
    openRegister();
    setIsClosureDone(false);
    toast.showToast('New Day Register opened with standard float (₹2,000)', 'success');
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1400,
        padding: '16px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="neo-card"
        style={{
          backgroundColor: 'var(--paper-elevated)',
          padding: '24px',
          maxWidth: '850px',
          width: '100%',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: 'var(--shadow-neo-lg)',
          border: '2px solid var(--ink-border)',
          borderRadius: '12px',
        }}
      >
        {/* Top Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '2px solid var(--ink-border)', paddingBottom: '14px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                backgroundColor: '#10b981',
                border: '1.5px solid var(--ink-border)',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '2px 2px 0px #0f172a',
              }}
            >
              <Banknote size={20} color="#ffffff" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 900, margin: 0, fontFamily: 'var(--display)', textTransform: 'uppercase', color: 'var(--ink)' }}>
                  Cash Register Management
                </h2>
                <span
                  style={{
                    backgroundColor: isRegisterOpen ? '#dcfce7' : '#fee2e2',
                    color: isRegisterOpen ? '#15803d' : '#b91c1c',
                    border: '1px solid var(--ink-border)',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    fontSize: '0.675rem',
                    fontWeight: 900,
                    textTransform: 'uppercase',
                  }}
                >
                  {isRegisterOpen ? 'DRAWER OPEN' : 'DRAWER CLOSED'}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                {ownerProfile?.shopName || 'LEDGER Store'} • Session ID: <span className="font-mono">{session?.id || 'Active'}</span>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              className="font-mono"
              style={{
                backgroundColor: 'var(--paper-container)',
                border: '1.5px solid var(--ink-border)',
                borderRadius: '8px',
                padding: '6px 12px',
                textAlign: 'right',
              }}
            >
              <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                Current Drawer Cash
              </div>
              <div style={{ fontSize: '1.2rem', fontWeight: 900, color: '#065f46' }}>
                ₹{currentDrawerBalance.toLocaleString('en-IN')}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              style={{
                width: '32px',
                height: '32px',
                backgroundColor: 'var(--paper-elevated)',
                border: '1.5px solid var(--ink-border)',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '1.5px 1.5px 0px #0f172a',
              }}
            >
              <X size={18} color="#0f172a" />
            </button>
          </div>
        </div>

        {/* Real-time Financial Metrics Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px', marginBottom: '16px' }}>
          <div style={{ backgroundColor: 'var(--paper-container)', border: '1.5px solid var(--ink-border)', borderRadius: '8px', padding: '10px', boxShadow: '2px 2px 0px #0f172a' }}>
            <span style={{ fontSize: '0.675rem', color: 'var(--ink-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Opening Float</span>
            <div className="font-mono" style={{ fontSize: '1rem', fontWeight: 900, color: 'var(--ink)', marginTop: '2px' }}>
              ₹{(session?.openingFloat ?? 0).toLocaleString('en-IN')}
            </div>
          </div>
          <div style={{ backgroundColor: '#ecfdf5', border: '1.5px solid var(--ink-border)', borderRadius: '8px', padding: '10px', boxShadow: '2px 2px 0px #0f172a' }}>
            <span style={{ fontSize: '0.675rem', color: '#047857', fontWeight: 700, textTransform: 'uppercase' }}>Cash Sales</span>
            <div className="font-mono" style={{ fontSize: '1rem', fontWeight: 900, color: '#047857', marginTop: '2px' }}>
              +₹{(session?.totalCashSales ?? 0).toLocaleString('en-IN')}
            </div>
          </div>
          <div style={{ backgroundColor: '#fef3c7', border: '1.5px solid var(--ink-border)', borderRadius: '8px', padding: '10px', boxShadow: '2px 2px 0px #0f172a' }}>
            <span style={{ fontSize: '0.675rem', color: '#b45309', fontWeight: 700, textTransform: 'uppercase' }}>Change Returned</span>
            <div className="font-mono" style={{ fontSize: '1rem', fontWeight: 900, color: '#b45309', marginTop: '2px' }}>
              -₹{(session?.totalChangeReturned ?? 0).toLocaleString('en-IN')}
            </div>
          </div>
          <div style={{ backgroundColor: '#eff6ff', border: '1.5px solid var(--ink-border)', borderRadius: '8px', padding: '10px', boxShadow: '2px 2px 0px #0f172a' }}>
            <span style={{ fontSize: '0.675rem', color: '#1d4ed8', fontWeight: 700, textTransform: 'uppercase' }}>Pay In / Out</span>
            <div className="font-mono" style={{ fontSize: '1rem', fontWeight: 900, color: '#1d4ed8', marginTop: '2px' }}>
              ₹{((session?.totalPayIns ?? 0) - (session?.totalPayOuts ?? 0)).toLocaleString('en-IN')}
            </div>
          </div>
          <div style={{ backgroundColor: '#fdf2f8', border: '1.5px solid var(--ink-border)', borderRadius: '8px', padding: '10px', boxShadow: '2px 2px 0px #0f172a' }}>
            <span style={{ fontSize: '0.675rem', color: '#be185d', fontWeight: 700, textTransform: 'uppercase' }}>Expected Cash</span>
            <div className="font-mono" style={{ fontSize: '1rem', fontWeight: 900, color: '#be185d', marginTop: '2px' }}>
              ₹{(session?.expectedDrawerBalance ?? currentDrawerBalance ?? 0).toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Sub-Tabs Navigation */}
        <div style={{ display: 'flex', gap: '8px', borderBottom: '1.5px solid var(--hairline)', paddingBottom: '10px', marginBottom: '16px' }}>
          {[
            { id: 'drawer', label: 'Cash Drawer Breakdown', icon: Banknote },
            { id: 'in_out', label: 'Petty Cash / Pay In & Out', icon: ArrowUpRight },
            { id: 'movements', label: `Movements Log (${session?.movements?.length ?? 0})`, icon: History },
            { id: 'reconciliation', label: 'Day-End Reconciliation', icon: Calculator },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: isActive ? '1.5px solid #0f172a' : '1.5px solid transparent',
                  backgroundColor: isActive ? '#0f172a' : '#f1f5f9',
                  color: isActive ? '#ffffff' : '#0f172a',
                  fontSize: '0.775rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  boxShadow: isActive ? '2px 2px 0px #0f172a' : 'none',
                }}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content Body (Scrollable) */}
        <div style={{ flex: 1, overflowY: 'auto', paddingRight: '4px' }}>
          {/* TAB 1: CASH DRAWER BREAKDOWN */}
          {activeTab === 'drawer' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink)', textTransform: 'uppercase' }}>
                  Drawer Note & Coin Denomination Inventory
                </span>
                <span style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                  Quantities update automatically with every sale and change return
                </span>
              </div>

              <div style={{ border: '1.5px solid var(--ink-border)', borderRadius: '8px', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8rem' }}>
                  <thead style={{ backgroundColor: 'var(--paper-container)', borderBottom: '1.5px solid var(--ink-border)' }}>
                    <tr>
                      <th style={{ padding: '8px 12px', fontWeight: 800 }}>Denomination</th>
                      <th style={{ padding: '8px 12px', fontWeight: 800 }}>Type</th>
                      <th style={{ padding: '8px 12px', fontWeight: 800, textAlign: 'right' }}>Face Value</th>
                      <th style={{ padding: '8px 12px', fontWeight: 800, textAlign: 'center' }}>Drawer Count</th>
                      <th style={{ padding: '8px 12px', fontWeight: 800, textAlign: 'right' }}>Subtotal (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {INDIAN_CURRENCY_DENOMINATIONS.map((val) => {
                      const count = drawerDenominations[val] || 0;
                      const subtotal = count * val;
                      const isNote = val >= 10;

                      return (
                        <tr
                          key={val}
                          style={{
                            borderBottom: '1px solid var(--hairline)',
                            backgroundColor: count > 0 ? '#ffffff' : '#fafafa',
                          }}
                        >
                          <td style={{ padding: '8px 12px', fontWeight: 800 }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '2px 8px',
                                borderRadius: '4px',
                                backgroundColor: isNote ? '#dbeafe' : '#fef3c7',
                                color: isNote ? '#1e40af' : '#92400e',
                                border: '1px solid var(--ink-border)',
                                fontWeight: 900,
                              }}
                            >
                              {isNote ? <Banknote size={12} /> : <Coins size={12} />}
                              ₹{val}
                            </span>
                          </td>
                          <td style={{ padding: '8px 12px', color: 'var(--ink-muted)', fontWeight: 600 }}>
                            {isNote ? 'Paper Currency Note' : 'Metallic Coin'}
                          </td>
                          <td className="font-mono" style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700 }}>
                            ₹{val.toFixed(2)}
                          </td>
                          <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                            <span
                              className="font-mono"
                              style={{
                                display: 'inline-block',
                                minWidth: '36px',
                                padding: '2px 8px',
                                backgroundColor: count > 0 ? '#ecfdf5' : '#f1f5f9',
                                color: count > 0 ? '#065f46' : '#94a3b8',
                                border: '1px solid var(--ink-border)',
                                borderRadius: '4px',
                                fontWeight: 900,
                              }}
                            >
                              {count}
                            </span>
                          </td>
                          <td className="font-mono" style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 900, color: 'var(--ink)' }}>
                            ₹{subtotal.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot style={{ backgroundColor: 'var(--paper-container)', borderTop: '2px solid var(--ink-border)' }}>
                    <tr>
                      <td colSpan={3} style={{ padding: '10px 12px', fontWeight: 900, textTransform: 'uppercase' }}>
                        Total Verified Cash in Drawer:
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 900 }}>
                        {Object.values(drawerDenominations).reduce((a, b) => a + b, 0)} units
                      </td>
                      <td className="font-mono" style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 900, fontSize: '1.1rem', color: '#065f46' }}>
                        ₹{currentDrawerBalance.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setMovementType('pay_in');
                    setActiveTab('in_out');
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <ArrowDownLeft size={14} color="#16a34a" /> Add Cash to Drawer (Pay In)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMovementType('pay_out');
                    setActiveTab('in_out');
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <ArrowUpRight size={14} color="#b91c1c" /> Petty Cash Outflow (Pay Out)
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: PAY IN / PAY OUT */}
          {activeTab === 'in_out' && (
            <form onSubmit={handlePayInOutSubmit} style={{ maxWidth: '600px', margin: '0 auto' }}>
              <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
                <button
                  type="button"
                  onClick={() => setMovementType('pay_out')}
                  style={{
                    flex: 1,
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1.5px solid var(--ink-border)',
                    backgroundColor: movementType === 'pay_out' ? '#fee2e2' : '#ffffff',
                    color: movementType === 'pay_out' ? '#991b1b' : '#0f172a',
                    fontWeight: 900,
                    cursor: 'pointer',
                    boxShadow: movementType === 'pay_out' ? '2px 2px 0px #0f172a' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                  }}
                >
                  <ArrowUpRight size={16} /> Pay Out (Petty Cash / Expense)
                </button>

                <button
                  type="button"
                  onClick={() => setMovementType('pay_in')}
                  style={{
                    flex: 1,
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1.5px solid var(--ink-border)',
                    backgroundColor: movementType === 'pay_in' ? '#dcfce7' : '#ffffff',
                    color: movementType === 'pay_in' ? '#166534' : '#0f172a',
                    fontWeight: 900,
                    cursor: 'pointer',
                    boxShadow: movementType === 'pay_in' ? '2px 2px 0px #0f172a' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                  }}
                >
                  <ArrowDownLeft size={16} /> Pay In (Cash Addition / Bank Float)
                </button>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '4px' }}>
                  Total Amount (₹):
                </label>
                <input
                  type="number"
                  step="1"
                  placeholder="e.g. 500"
                  value={movementAmount}
                  onChange={(e) => setMovementAmount(e.target.value)}
                  className="input-field font-mono"
                  style={{ fontSize: '1.1rem', fontWeight: 800 }}
                  required
                />
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '4px' }}>
                  Reason / Description:
                </label>
                <input
                  type="text"
                  placeholder={movementType === 'pay_out' ? 'e.g. Milk & bread delivery, cleaning supplies, tea' : 'e.g. Got change coins from bank'}
                  value={movementReason}
                  onChange={(e) => setMovementReason(e.target.value)}
                  className="input-field"
                  required
                />
              </div>

              {/* Quick Preset Reasons */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '18px' }}>
                {(movementType === 'pay_out'
                  ? ['Milk Vendor Cash', 'Tea & Snacks', 'Shop Cleaning', 'Electricity / Utility', 'Stationery']
                  : ['Change Float from Bank', 'Owner Cash Deposit', 'Customer Advance Settled']
                ).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMovementReason(preset)}
                    style={{
                      padding: '4px 8px',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      backgroundColor: 'var(--paper-container)',
                      border: '1px solid var(--ink-border)',
                      borderRadius: '4px',
                      cursor: 'pointer',
                    }}
                  >
                    + {preset}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{
                  width: '100%',
                  padding: '12px',
                  fontWeight: 900,
                  fontSize: '0.95rem',
                  backgroundColor: movementType === 'pay_out' ? '#dc2626' : '#16a34a',
                }}
              >
                {movementType === 'pay_out' ? 'Record Pay Out Expense' : 'Record Pay In Cash'}
              </button>
            </form>
          )}

          {/* TAB 3: MOVEMENTS LOG */}
          {activeTab === 'movements' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink)', textTransform: 'uppercase' }}>
                  Today's Cash Audit Trail ({session?.movements?.length ?? 0} Transactions)
                </span>
                <span style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                  Immutable chronological register ledger
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {(session?.movements || []).slice().reverse().map((m) => {
                  const isPositive = m.type === 'sale' || m.type === 'pay_in' || m.type === 'opening_float';
                  return (
                    <div
                      key={m.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        backgroundColor: 'var(--paper-elevated)',
                        border: '1.5px solid var(--ink-border)',
                        borderRadius: '6px',
                        boxShadow: '1.5px 1.5px 0px #0f172a',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '6px',
                            backgroundColor: isPositive ? '#dcfce7' : '#fee2e2',
                            color: isPositive ? '#166534' : '#991b1b',
                            border: '1px solid var(--ink-border)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 900,
                          }}
                        >
                          {isPositive ? '+' : '-'}
                        </div>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--ink)' }}>
                            {m.reason || m.type.toUpperCase()}
                            {m.referenceId && (
                              <span className="font-mono" style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', marginLeft: '6px' }}>
                                [{m.referenceId}]
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.675rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                            {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} • Type: {m.type}
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div
                          className="font-mono"
                          style={{
                            fontWeight: 900,
                            fontSize: '0.95rem',
                            color: isPositive ? '#166534' : '#b91c1c',
                          }}
                        >
                          {isPositive ? '+' : '-'}₹{m.amount.toLocaleString('en-IN')}
                        </div>
                        <div className="font-mono" style={{ fontSize: '0.675rem', color: 'var(--ink-muted)' }}>
                          Bal: ₹{m.balanceAfter.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: DAY-END RECONCILIATION */}
          {activeTab === 'reconciliation' && (
            <div>
              <div style={{ backgroundColor: 'var(--paper-container)', border: '1.5px solid var(--ink-border)', borderRadius: '8px', padding: '14px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 900, color: 'var(--ink)' }}>
                      End of Day Cash Count & Variance Reconciliation
                    </h3>
                    <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                      Count physical notes and coins in the cash drawer at shop closing
                    </p>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                      System Expected Cash
                    </div>
                    <div className="font-mono" style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--ink)' }}>
                      ₹{(session?.expectedDrawerBalance ?? currentDrawerBalance ?? 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Physical Count Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', marginBottom: '16px' }}>
                {INDIAN_CURRENCY_DENOMINATIONS.map((val) => {
                  const count = physicalCounts[val] || 0;
                  const isNote = val >= 10;
                  return (
                    <div
                      key={val}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        backgroundColor: 'var(--paper-elevated)',
                        border: '1.5px solid var(--ink-border)',
                        borderRadius: '6px',
                        boxShadow: '1.5px 1.5px 0px #0f172a',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            fontWeight: 900,
                            fontSize: '0.85rem',
                            backgroundColor: isNote ? '#dbeafe' : '#fef3c7',
                            color: isNote ? '#1e40af' : '#92400e',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            border: '1px solid var(--ink-border)',
                          }}
                        >
                          ₹{val}
                        </span>
                        <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                          = ₹{(count * val).toLocaleString('en-IN')}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <button
                          type="button"
                          onClick={() => handleQuickAddPhysical(val, -1)}
                          style={{ width: '24px', height: '24px', border: '1px solid var(--ink-border)', borderRadius: '4px', backgroundColor: 'var(--paper-container)', cursor: 'pointer', fontWeight: 900 }}
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="0"
                          value={count}
                          onChange={(e) => handlePhysicalCountChange(val, e.target.value)}
                          className="input-field font-mono"
                          style={{ width: '55px', textAlign: 'center', padding: '3px 4px', fontSize: '0.85rem', fontWeight: 800 }}
                        />
                        <button
                          type="button"
                          onClick={() => handleQuickAddPhysical(val, 1)}
                          style={{ width: '24px', height: '24px', border: '1px solid var(--ink-border)', borderRadius: '4px', backgroundColor: 'var(--paper-container)', cursor: 'pointer', fontWeight: 900 }}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Variance Analysis Box */}
              <div
                style={{
                  backgroundColor: Math.abs(variance) < 1 ? '#f0fdf4' : variance > 0 ? '#fefce8' : '#fef2f2',
                  border: `2px solid ${Math.abs(variance) < 1 ? '#16a34a' : variance > 0 ? '#ca8a04' : '#dc2626'}`,
                  borderRadius: '8px',
                  padding: '14px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {Math.abs(variance) < 1 ? (
                    <CheckCircle2 size={24} color="#16a34a" />
                  ) : (
                    <AlertTriangle size={24} color={variance > 0 ? '#ca8a04' : '#dc2626'} />
                  )}
                  <div>
                    <div style={{ fontWeight: 900, fontSize: '0.9rem', color: 'var(--ink)' }}>
                      {Math.abs(variance) < 1
                        ? 'Cash Drawer Perfectly Balanced (₹0.00 Difference)'
                        : variance > 0
                        ? `Cash Overage: +₹${variance.toFixed(2)} extra in drawer`
                        : `Cash Shortage: -₹${Math.abs(variance).toFixed(2)} missing from drawer`}
                    </div>
                    <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)' }}>
                      Physical Count: ₹{physicalTotal.toLocaleString('en-IN')} vs Expected: ₹{(session?.expectedDrawerBalance ?? currentDrawerBalance ?? 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <div className="font-mono" style={{ fontSize: '1.4rem', fontWeight: 900, color: Math.abs(variance) < 1 ? '#16a34a' : variance > 0 ? '#ca8a04' : '#dc2626' }}>
                  {variance > 0 ? `+₹${variance.toFixed(2)}` : `₹${variance.toFixed(2)}`}
                </div>
              </div>

              {/* Closure Controls */}
              {(session?.status ?? 'open') === 'open' ? (
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={handleFinalizeClosure}
                    className="btn btn-primary"
                    style={{ flex: 1, padding: '12px', fontWeight: 900, fontSize: '0.95rem' }}
                  >
                    <Lock size={16} /> Finalize & Close Today's Register
                  </button>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '12px', backgroundColor: 'var(--paper-container)', border: '1.5px solid var(--ink-border)', borderRadius: '8px' }}>
                  <div style={{ fontWeight: 800, color: 'var(--ink)', marginBottom: '8px' }}>
                    Register is currently closed for this date.
                  </div>
                  <button
                    type="button"
                    onClick={handleReopenRegister}
                    className="btn btn-primary btn-sm"
                    style={{ fontWeight: 800 }}
                  >
                    <Unlock size={14} /> Open Fresh Day Register (Set New Float)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

