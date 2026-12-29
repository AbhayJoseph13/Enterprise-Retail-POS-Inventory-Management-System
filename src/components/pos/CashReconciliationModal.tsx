import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Calculator,
  Lock,
  Printer,
  CheckCircle,
  AlertTriangle,
  X,
  FileText,
  DollarSign,
  ShieldCheck,
} from 'lucide-react';

interface CashReconciliationModalProps {
  isOpen: boolean;
  onClose: () => void;
  openingFloat?: number;
  cashSales?: number;
  cashRefunds?: number;
  pettyCashOutflow?: number;
  onReconciliationComplete?: (report: any) => void;
}

export const CashReconciliationModal: React.FC<CashReconciliationModalProps> = ({
  isOpen,
  onClose,
  openingFloat = 2000,
  cashSales = 18450,
  cashRefunds = 450,
  pettyCashOutflow = 200,
  onReconciliationComplete,
}) => {
  const { showToast, currentUser } = useApp();

  const [counts, setCounts] = useState<Record<number, number>>({
    2000: 0,
    500: 28,
    200: 15,
    100: 22,
    50: 12,
    20: 8,
    10: 15,
    5: 10,
    2: 12,
    1: 16,
  });

  const [varianceReason, setVarianceReason] = useState<string>('Counting Error');
  const [managerPin, setManagerPin] = useState<string>('');
  const [isClosureFinalized, setIsClosureFinalized] = useState<boolean>(false);

  // Expected Cash calculation
  const expectedCash = useMemo(() => {
    return openingFloat + cashSales - cashRefunds - pettyCashOutflow;
  }, [openingFloat, cashSales, cashRefunds, pettyCashOutflow]);

  // Actual Physical Count
  const physicalTotal = useMemo(() => {
    return Object.entries(counts).reduce((sum, [denom, count]) => {
      return sum + Number(denom) * (Number(count) || 0);
    }, 0);
  }, [counts]);

  const variance = physicalTotal - expectedCash;

  if (!isOpen) return null;

  const handleCountChange = (denom: number, val: string) => {
    const num = Math.max(0, parseInt(val, 10) || 0);
    setCounts((prev) => ({ ...prev, [denom]: num }));
  };

  const handleFinalize = () => {
    if (Math.abs(variance) > 10 && !managerPin) {
      showToast('Manager authorization PIN required to approve cash variance', 'error');
      return;
    }

    const report = {
      closedAt: new Date().toISOString(),
      cashier: currentUser.name,
      openingFloat,
      cashSales,
      cashRefunds,
      pettyCashOutflow,
      expectedCash,
      physicalTotal,
      variance,
      varianceReason: Math.abs(variance) > 10 ? varianceReason : 'Balanced',
      counts,
    };

    setIsClosureFinalized(true);
    showToast('Shift cash drawer reconciled & verified!', 'success');
    if (onReconciliationComplete) onReconciliationComplete(report);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1500,
        padding: '16px',
      }}
    >
      <div
        className="neo-card"
        style={{
          backgroundColor: 'var(--paper-elevated)',
          padding: '24px',
          maxWidth: '680px',
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: 'var(--shadow-neo-lg)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                backgroundColor: '#16a34a',
                border: '1.5px solid var(--ink)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Calculator size={18} color="#ffffff" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 900, textTransform: 'uppercase' }}>
                End-of-Shift Cash Drawer Reconciliation
              </h3>
              <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)' }}>
                Physical denomination count with variance audit & manager authorization
              </div>
            </div>
          </div>
          <button onClick={onClose} className="btn btn-secondary btn-sm" style={{ padding: '4px' }}>
            <X size={16} />
          </button>
        </div>

        {/* Expected vs Physical Summary Banner */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: '12px',
            padding: '14px',
            backgroundColor: 'var(--paper-container)',
            border: '1.5px solid var(--ink)',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '18px',
          }}
        >
          <div>
            <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 800 }}>
              Expected In Drawer
            </div>
            <div style={{ fontSize: '1.3rem', fontWeight: 900, fontFamily: 'var(--mono)' }}>
              ₹{expectedCash.toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.675rem', color: 'var(--ink-muted)' }}>
              Float + Sales - Returns
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 800 }}>
              Physical Denomination Total
            </div>
            <div style={{ fontSize: '1.3rem', fontWeight: 900, fontFamily: 'var(--mono)', color: '#0284c7' }}>
              ₹{physicalTotal.toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.675rem', color: 'var(--ink-muted)' }}>
              Counted by {currentUser.name}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 800 }}>
              Audit Variance
            </div>
            <div
              style={{
                fontSize: '1.3rem',
                fontWeight: 900,
                fontFamily: 'var(--mono)',
                color: variance === 0 ? '#16a34a' : variance > 0 ? '#16a34a' : '#dc2626',
              }}
            >
              {variance === 0 ? '₹0.00 (Balanced)' : variance > 0 ? `+₹${variance.toLocaleString('en-IN')} (Over)` : `-₹${Math.abs(variance).toLocaleString('en-IN')} (Short)`}
            </div>
            <div style={{ fontSize: '0.675rem', color: Math.abs(variance) > 10 ? '#dc2626' : '#16a34a', fontWeight: 700 }}>
              {Math.abs(variance) <= 10 ? 'Balanced within threshold' : 'Requires Manager Sign-off'}
            </div>
          </div>
        </div>

        {/* Denominations Grid */}
        <div style={{ marginBottom: '18px' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', marginBottom: '8px' }}>
            Indian Currency Denominations (Physical Count)
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' }}>
            {[2000, 500, 200, 100, 50, 20, 10, 5, 2, 1].map((denom) => (
              <div
                key={denom}
                style={{
                  padding: '8px',
                  background: 'var(--paper-elevated)',
                  border: '1.5px solid var(--ink)',
                  borderRadius: 'var(--radius-sm)',
                  boxShadow: 'var(--shadow-neo-xs)',
                }}
              >
                <div style={{ fontSize: '0.75rem', fontWeight: 900, color: 'var(--ink)' }}>
                  ₹{denom}
                </div>
                <input
                  type="number"
                  min="0"
                  value={counts[denom] || ''}
                  onChange={(e) => handleCountChange(denom, e.target.value)}
                  placeholder="0"
                  style={{
                    width: '100%',
                    padding: '4px 6px',
                    border: '1px solid var(--hairline)',
                    borderRadius: '2px',
                    fontFamily: 'var(--mono)',
                    fontWeight: 800,
                    fontSize: '0.85rem',
                    marginTop: '4px',
                  }}
                />
                <div style={{ fontSize: '0.65rem', color: 'var(--ink-muted)', marginTop: '2px', fontFamily: 'var(--mono)' }}>
                  = ₹{(denom * (counts[denom] || 0)).toLocaleString('en-IN')}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Variance Investigation Section */}
        {Math.abs(variance) > 10 && (
          <div
            style={{
              padding: '12px 14px',
              background: '#fef2f2',
              border: '1.5px solid #dc2626',
              borderRadius: 'var(--radius-sm)',
              marginBottom: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#b91c1c', fontWeight: 800, fontSize: '0.8rem', marginBottom: '8px' }}>
              <AlertTriangle size={15} />
              <span>Variance Discrepancy Protocol Active (₹{Math.abs(variance).toFixed(2)})</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 800, color: '#991b1b', textTransform: 'uppercase', marginBottom: '2px' }}>
                  Variance Reason:
                </label>
                <select
                  value={varianceReason}
                  onChange={(e) => setVarianceReason(e.target.value)}
                  style={{ width: '100%', padding: '6px 8px', border: '1px solid #dc2626', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}
                >
                  <option value="Counting Error">Counting / Float Miscount</option>
                  <option value="Accepted Counterfeit">Suspected Counterfeit Note</option>
                  <option value="Petty Cash Missing Voucher">Petty Cash Outflow Missing Voucher</option>
                  <option value="Drawer Float Mismatch">Shift Opening Float Discrepancy</option>
                  <option value="Unresolved Loss">Unresolved POS Variance</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 800, color: '#991b1b', textTransform: 'uppercase', marginBottom: '2px' }}>
                  Manager Countersign PIN:
                </label>
                <input
                  type="password"
                  placeholder="Enter 4-digit Manager PIN"
                  value={managerPin}
                  onChange={(e) => setManagerPin(e.target.value)}
                  style={{ width: '100%', padding: '6px 8px', border: '1px solid #dc2626', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Final Actions */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button onClick={onClose} className="btn btn-secondary" style={{ padding: '8px 16px', fontWeight: 800 }}>
            Cancel
          </button>
          <button
            onClick={handleFinalize}
            className="btn btn-primary"
            style={{ padding: '8px 20px', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <CheckCircle size={15} />
            <span>Finalize Shift Closure & Generate Z-Report</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default CashReconciliationModal;

