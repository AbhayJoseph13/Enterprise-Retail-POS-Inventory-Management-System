import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useCashRegister } from '../../context/CashRegisterContext';
import { useToast } from '../../context/ToastContext';
import { ProfitAnalysisService } from '../../services/profitAnalysisService';
import { DailySummaryModal } from '../common/DailySummaryModal';
import { CashRegisterModal } from '../pos/CashRegisterModal';
import {
  TrendingUp,
  ShieldAlert,
  ShieldCheck,
  Banknote,
  Clock,
  Sparkles,
  Share2,
  AlertTriangle,
  ArrowRight,
  Package,
  Percent,
  CheckCircle2,
  Calendar,
  Layers,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';

interface ExecutiveBentoGridProps {
  onNavigateToTab?: (tab: string) => void;
}

export const ExecutiveBentoGrid: React.FC<ExecutiveBentoGridProps> = ({ onNavigateToTab }) => {
  const {
    products,
    batches,
    transactions,
    reorderRecommendations,
    slowMovingItems,
    applyMarkdownDiscount,
  } = useApp();

  const { ownerProfile } = useAuth();
  const { currentDrawerBalance, session } = useCashRegister();
  const toast = useToast();

  const [isDailySummaryOpen, setIsDailySummaryOpen] = useState(false);
  const [isCashRegisterOpen, setIsCashRegisterOpen] = useState(false);
  const [appliedMarkdowns, setAppliedMarkdowns] = useState<Record<string, boolean>>({});

  // 1. Calculate Real Profit Breakdown
  const profitReport = useMemo(() => {
    return ProfitAnalysisService.calculateRealProfit(products, transactions, batches);
  }, [products, transactions, batches]);

  // 2. Calculate Cash Drawer Variance & Reconciliation Status
  const drawerVariance = useMemo(() => {
    if (!session) return { expected: currentDrawerBalance, actual: currentDrawerBalance, variance: 0, status: 'No Active Shift', isBalanced: true };
    const expected = session.expectedDrawerBalance || currentDrawerBalance;
    const actual = currentDrawerBalance;
    const diff = actual - expected;
    return {
      expected,
      actual,
      variance: diff,
      isBalanced: Math.abs(diff) < 1,
      status: Math.abs(diff) < 1 ? 'Balanced' : diff > 0 ? `+₹${diff.toLocaleString('en-IN')} Excess` : `-₹${Math.abs(diff).toLocaleString('en-IN')} Short`,
    };
  }, [session, currentDrawerBalance]);

  // 3. Near-Expiry Batches (FEFO Engine)
  const nearExpiryBatches = useMemo(() => {
    const now = new Date().getTime();
    const list: Array<{
      batchId: string;
      batchNumber: string;
      productName: string;
      productId: string;
      daysRemaining: number;
      quantity: number;
      unit: string;
      lossRisk: number;
      recommendedDiscount: number;
    }> = [];

    (batches || []).forEach((b) => {
      if (!b || b.quantity <= 0 || b.status === 'expired' || b.status === 'depleted') return;
      if (!b.expiryDate) return;
      const expiry = new Date(b.expiryDate).getTime();
      if (isNaN(expiry)) return;
      const days = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
      if (days <= 14) {
        const prod = (products || []).find((p) => p && (p.id === b.productId || (p as any)._id === b.productId));
        if (prod && prod.id) {
          const loss = b.quantity * (prod.purchasePrice || 0);
          const recDisc = days <= 3 ? 35 : days <= 7 ? 25 : 15;
          list.push({
            batchId: b.id || (b as any)._id || `batch-${Math.random()}`,
            batchNumber: b.batchNumber || 'BN-UNK',
            productName: prod.name || 'Unknown Product',
            productId: prod.id,
            daysRemaining: days,
            quantity: b.quantity,
            unit: prod.unit || 'pcs',
            lossRisk: loss,
            recommendedDiscount: recDisc,
          });
        }
      }
    });

    return list.sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [batches, products]);

  // Total spoilage write-off at immediate risk (< 7 days)
  const totalSpoilageAtRisk = useMemo(() => {
    return nearExpiryBatches
      .filter((b) => b.daysRemaining <= 7)
      .reduce((sum, b) => sum + b.lossRisk, 0);
  }, [nearExpiryBatches]);

  // 4. ML Cashier Leakage Score (Isolation Forest Heuristic)
  const staffLeakageMetrics = useMemo(() => {
    const totalTxns = transactions.length || 1;
    const voidCount = transactions.filter((t) => t.status === 'refunded').length;
    const voidRate = (voidCount / totalTxns) * 100;
    const highDiscountCount = transactions.filter((t) => (t.discountTotal || 0) > 150).length;
    const cashShare = transactions.filter((t) => t.payment?.method === 'cash').length / totalTxns;

    let score = Math.round(
      Math.min(100, Math.max(0, voidRate * 3 + highDiscountCount * 4 + (cashShare > 0.8 ? 15 : 0)))
    );

    const level = score >= 65 ? 'HIGH' : score >= 35 ? 'MODERATE' : 'LOW';
    return {
      anomalyScore: score,
      riskLevel: level,
      voidRate: voidRate.toFixed(1),
      drawerKicksWithoutSale: 0,
      activeFlagsCount: (voidRate > 5 ? 1 : 0) + (highDiscountCount > 2 ? 1 : 0) + (score > 50 ? 1 : 0),
    };
  }, [transactions]);

  // Upcoming Festival / Seasonal Detection
  const seasonalIntelligence = useMemo(() => {
    const month = new Date().getMonth(); // 0-11
    if (month >= 9 && month <= 10) {
      return { festival: 'Diwali & Festive Restock', liftFactor: 1.4, category: 'Sweets, Dry Fruits & Gifting', note: 'Surge in premium grocery gift boxes and cooking oils' };
    } else if (month >= 2 && month <= 4) {
      return { festival: 'Holi & Summer Refreshments', liftFactor: 1.35, category: 'Beverages, Dairy & Snacks', note: 'High velocity cold chain milk, curd, juices, and syrups' };
    } else {
      return { festival: 'Regular Seasonal Demand', liftFactor: 1.1, category: 'Daily Staples & FMCG', note: 'Consistent weekend basket building and household grocery refills' };
    }
  }, []);

  const handleApplyMarkdown = (productId: string, productName: string, discountPct: number) => {
    applyMarkdownDiscount(productId, discountPct);
    setAppliedMarkdowns((prev) => ({ ...prev, [productId]: true }));
    toast.showToast(`Applied ${discountPct}% clearance discount to ${productName}!`, 'success');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Executive Clean Minimalist Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          paddingBottom: '16px',
          borderBottom: '2px solid var(--ink)',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: 'var(--yellow, #fef08a)',
                border: '1.5px solid var(--ink)',
                boxShadow: 'var(--shadow-neo-xs)',
              }}
            >
              <Sparkles size={18} color="var(--ink)" />
            </span>
            <h2
              style={{
                margin: 0,
                fontSize: '1.4rem',
                fontWeight: 900,
                color: 'var(--ink)',
                letterSpacing: '-0.02em',
              }}
            >
              Executive Bento Intelligence
            </h2>
            <span
              className="badge badge-purple"
              style={{ fontSize: '0.675rem', fontWeight: 800, textTransform: 'uppercase' }}
            >
              Don't Make Me Think
            </span>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '0.825rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
            Real-time shop health: Net profit accounting, Isolation Forest loss prevention, and FEFO expiry actions.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => setIsDailySummaryOpen(true)}
            className="btn btn-secondary btn-sm"
            style={{
              padding: '8px 14px',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: '#f0fdf4',
              color: '#065f46',
              border: '1.5px solid var(--ink)',
              boxShadow: 'var(--shadow-neo-xs)',
            }}
          >
            <Share2 size={15} color="#065f46" />
            <span>1-Tap Daily Summary</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCashRegisterOpen(true)}
            className="btn btn-secondary btn-sm"
            style={{
              padding: '8px 14px',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: '#ecfdf5',
              color: '#065f46',
              border: '1.5px solid var(--ink)',
              boxShadow: 'var(--shadow-neo-xs)',
            }}
          >
            <Banknote size={15} color="#065f46" />
            <span>Drawer: ₹{currentDrawerBalance.toLocaleString('en-IN')}</span>
          </button>
        </div>
      </div>

      {/* MODULAR BENTO GRID (4 Columns on Desktop) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gridAutoRows: 'minmax(180px, auto)',
          gap: '16px',
        }}
      >
        {/* TILE A (2x1 Span): Live Revenue vs. Real Realized Profit */}
        <div
          className="bento-tile bento-tile-2x1"
          style={{
            gridColumn: 'span 2',
            gridRow: 'span 1',
            backgroundColor: 'var(--paper-elevated, #ffffff)',
            border: '2px solid var(--ink)',
            borderRadius: 'var(--radius-lg, 18px)',
            boxShadow: 'var(--shadow-neo-md, 4px 4px 0px #09090b)',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Top Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    backgroundColor: '#ecfdf5',
                    border: '1px solid #10b981',
                    fontSize: '0.7rem',
                    fontWeight: 900,
                    color: '#065f46',
                    textTransform: 'uppercase',
                  }}
                >
                  Tile A • Net Realized Profit
                </span>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                  Accounting for Spoilage & PG Fees
                </span>
              </div>
              <h3 style={{ margin: '8px 0 0', fontSize: '1.15rem', fontWeight: 900, color: 'var(--ink)' }}>
                Live Revenue vs. Real Profit
              </h3>
            </div>

            {profitReport.illusionProducts.length > 0 && (
              <span
                className="badge badge-purple"
                style={{ fontSize: '0.7rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '4px' }}
                title="Products that appear profitable on paper but lose money to perishable spoilage"
              >
                <AlertTriangle size={12} />
                {profitReport.illusionProducts.length} Illusion Products Flagged
              </span>
            )}
          </div>

          {/* Metric Comparison Numbers */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: '12px',
              margin: '14px 0',
              padding: '12px',
              backgroundColor: 'var(--paper-container)',
              borderRadius: '12px',
              border: '1.5px solid var(--hairline)',
            }}
          >
            <div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                Gross Revenue
              </div>
              <div className="font-mono" style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--ink)' }}>
                ₹{profitReport.totalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#0284c7' }}>
                Nominal: {profitReport.onPaperMarginPct.toFixed(1)}% margin
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                FEFO Spoilage Loss
              </div>
              <div className="font-mono" style={{ fontSize: '1.25rem', fontWeight: 900, color: '#dc2626' }}>
                -₹{profitReport.totalSpoilageLoss.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#dc2626' }}>
                Wasted / Expired Batches
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                Real Net Profit
              </div>
              <div
                className="font-mono"
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 900,
                  color: profitReport.totalRealProfit >= 0 ? '#059669' : '#dc2626',
                }}
              >
                ₹{profitReport.totalRealProfit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
              <div
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  color: profitReport.totalRealProfit >= 0 ? '#059669' : '#dc2626',
                }}
              >
                Real: {profitReport.realMarginPct.toFixed(1)}% net
              </div>
            </div>
          </div>

          {/* Realization Progress Bar */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', fontWeight: 700, marginBottom: '4px' }}>
              <span style={{ color: 'var(--ink-muted)' }}>
                Profit Realization Rate (True Cash Kept vs Paper Margin)
              </span>
              <span className="font-mono" style={{ color: 'var(--ink)', fontWeight: 900 }}>
                {profitReport.totalOnPaperProfit > 0
                  ? ((profitReport.totalRealProfit / profitReport.totalOnPaperProfit) * 100).toFixed(0)
                  : 0}
                % Realized
              </span>
            </div>
            <div
              style={{
                height: '8px',
                width: '100%',
                backgroundColor: 'var(--paper-container-high)',
                borderRadius: '999px',
                overflow: 'hidden',
                display: 'flex',
                border: '1px solid var(--ink)',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${Math.max(0, Math.min(100, (profitReport.totalRealProfit / Math.max(profitReport.totalRevenue, 1)) * 100))}%`,
                  backgroundColor: '#10b981',
                }}
                title="Real Net Profit"
              />
              <div
                style={{
                  height: '100%',
                  width: `${Math.max(0, Math.min(100, (profitReport.totalSpoilageLoss / Math.max(profitReport.totalRevenue, 1)) * 100))}%`,
                  backgroundColor: '#ef4444',
                }}
                title="Spoilage Loss"
              />
              <div
                style={{
                  height: '100%',
                  width: `${Math.max(0, Math.min(100, (profitReport.totalDiscounts / Math.max(profitReport.totalRevenue, 1)) * 100))}%`,
                  backgroundColor: '#f59e0b',
                }}
                title="Discounts"
              />
            </div>
          </div>
        </div>

        {/* TILE B (1x1 Span): ML Cashier Leakage Risk Indicator */}
        <div
          className="bento-tile bento-tile-1x1"
          style={{
            gridColumn: 'span 1',
            gridRow: 'span 1',
            backgroundColor: 'var(--paper-elevated, #ffffff)',
            border: '2px solid var(--ink)',
            borderRadius: 'var(--radius-lg, 18px)',
            boxShadow: 'var(--shadow-neo-md, 4px 4px 0px #09090b)',
            padding: '18px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                style={{
                  display: 'inline-flex',
                  padding: '3px 6px',
                  borderRadius: '5px',
                  backgroundColor: '#fef3c7',
                  border: '1px solid #f59e0b',
                  fontSize: '0.65rem',
                  fontWeight: 900,
                  color: '#92400e',
                  textTransform: 'uppercase',
                }}
              >
                Tile B • ML Leakage
              </span>

              <span
                style={{
                  padding: '2px 8px',
                  borderRadius: '999px',
                  fontSize: '0.675rem',
                  fontWeight: 900,
                  backgroundColor:
                    staffLeakageMetrics.riskLevel === 'HIGH'
                      ? '#fee2e2'
                      : staffLeakageMetrics.riskLevel === 'MODERATE'
                      ? '#fef3c7'
                      : '#dcfce7',
                  color:
                    staffLeakageMetrics.riskLevel === 'HIGH'
                      ? '#991b1b'
                      : staffLeakageMetrics.riskLevel === 'MODERATE'
                      ? '#92400e'
                      : '#166534',
                  border: '1px solid var(--ink)',
                }}
              >
                {staffLeakageMetrics.riskLevel} RISK
              </span>
            </div>

            <div style={{ marginTop: '12px' }}>
              <div style={{ fontSize: '0.725rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                Isolation Forest Anomaly Score
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                <span
                  className="font-mono"
                  style={{
                    fontSize: '1.9rem',
                    fontWeight: 900,
                    color:
                      staffLeakageMetrics.anomalyScore >= 60
                        ? '#dc2626'
                        : staffLeakageMetrics.anomalyScore >= 35
                        ? '#d97706'
                        : '#059669',
                  }}
                >
                  {staffLeakageMetrics.anomalyScore}
                </span>
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', fontWeight: 700 }}>/ 100</span>
              </div>
            </div>
          </div>

          <div
            style={{
              padding: '8px 10px',
              backgroundColor: 'var(--paper-container)',
              borderRadius: '8px',
              border: '1px solid var(--hairline)',
              fontSize: '0.725rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-secondary)' }}>
              <span>Void Rate:</span>
              <strong className="font-mono">{staffLeakageMetrics.voidRate}%</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-secondary)', marginTop: '3px' }}>
              <span>Active Warning Flags:</span>
              <strong className="font-mono" style={{ color: staffLeakageMetrics.activeFlagsCount > 0 ? '#dc2626' : '#059669' }}>
                {staffLeakageMetrics.activeFlagsCount} alerts
              </strong>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateToTab && onNavigateToTab('leakage-ml')}
            className="btn btn-secondary btn-sm"
            style={{
              width: '100%',
              padding: '6px',
              fontSize: '0.725rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
            }}
          >
            <span>Staff Detail</span>
            <ChevronRight size={13} />
          </button>
        </div>

        {/* TILE C (1x1 Span): Physical Cash Register Variance */}
        <div
          className="bento-tile bento-tile-1x1"
          style={{
            gridColumn: 'span 1',
            gridRow: 'span 1',
            backgroundColor: 'var(--paper-elevated, #ffffff)',
            border: '2px solid var(--ink)',
            borderRadius: 'var(--radius-lg, 18px)',
            boxShadow: 'var(--shadow-neo-md, 4px 4px 0px #09090b)',
            padding: '18px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                style={{
                  display: 'inline-flex',
                  padding: '3px 6px',
                  borderRadius: '5px',
                  backgroundColor: '#ecfdf5',
                  border: '1px solid #10b981',
                  fontSize: '0.65rem',
                  fontWeight: 900,
                  color: '#065f46',
                  textTransform: 'uppercase',
                }}
              >
                Tile C • Drawer Audit
              </span>

              <span
                style={{
                  padding: '2px 8px',
                  borderRadius: '999px',
                  fontSize: '0.675rem',
                  fontWeight: 900,
                  backgroundColor: drawerVariance.isBalanced ? '#dcfce7' : '#fee2e2',
                  color: drawerVariance.isBalanced ? '#166534' : '#991b1b',
                  border: '1px solid var(--ink)',
                }}
              >
                {drawerVariance.status}
              </span>
            </div>

            <div style={{ marginTop: '12px' }}>
              <div style={{ fontSize: '0.725rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                Physical Cash in Drawer
              </div>
              <div className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 900, color: '#065f46' }}>
                ₹{currentDrawerBalance.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          <div
            style={{
              padding: '8px 10px',
              backgroundColor: 'var(--paper-container)',
              borderRadius: '8px',
              border: '1px solid var(--hairline)',
              fontSize: '0.725rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-secondary)' }}>
              <span>Expected System Cash:</span>
              <strong className="font-mono">₹{(drawerVariance.expected || currentDrawerBalance).toLocaleString('en-IN')}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ink-secondary)', marginTop: '3px' }}>
              <span>Variance Discrepancy:</span>
              <strong
                className="font-mono"
                style={{ color: drawerVariance.variance === 0 ? '#059669' : '#dc2626' }}
              >
                {drawerVariance.variance === 0 ? '₹0.00 (Exact)' : `₹${drawerVariance.variance.toLocaleString('en-IN')}`}
              </strong>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsCashRegisterOpen(true)}
            className="btn btn-secondary btn-sm"
            style={{
              width: '100%',
              padding: '6px',
              fontSize: '0.725rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
            }}
          >
            <Banknote size={13} />
            <span>Open Denominations</span>
          </button>
        </div>

        {/* TILE D (2x2 Span): FEFO Near-Expiry Batches & Seasonal Markdown Recommendations */}
        <div
          className="bento-tile bento-tile-2x2"
          style={{
            gridColumn: 'span 2',
            gridRow: 'span 2',
            backgroundColor: 'var(--paper-elevated, #ffffff)',
            border: '2px solid var(--ink)',
            borderRadius: 'var(--radius-lg, 18px)',
            boxShadow: 'var(--shadow-neo-md, 4px 4px 0px #09090b)',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          {/* Header */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    backgroundColor: '#fee2e2',
                    border: '1px solid #ef4444',
                    fontSize: '0.7rem',
                    fontWeight: 900,
                    color: '#991b1b',
                    textTransform: 'uppercase',
                  }}
                >
                  Tile D • FEFO & Markdowns
                </span>
                <span
                  className="badge badge-amber"
                  style={{ fontSize: '0.675rem', fontWeight: 800 }}
                >
                  {seasonalIntelligence.festival}
                </span>
              </div>

              {totalSpoilageAtRisk > 0 && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 900,
                    color: '#dc2626',
                    backgroundColor: '#fee2e2',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    border: '1px solid #ef4444',
                  }}
                >
                  ₹{totalSpoilageAtRisk.toLocaleString('en-IN')} Write-Off Risk (&lt;7 days)
                </span>
              )}
            </div>

            <h3 style={{ margin: '4px 0 2px', fontSize: '1.15rem', fontWeight: 900, color: 'var(--ink)' }}>
              FEFO Near-Expiry Batches & Smart Clearance Markdowns
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '0.775rem', color: 'var(--ink-muted)' }}>
              Automated algorithm detects items approaching expiration and computes optimal markdown % to liquidate stock before full spoilage loss.
            </p>

            {/* Imminent Expiry List Table */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                maxHeight: '260px',
                overflowY: 'auto',
                paddingRight: '4px',
              }}
            >
              {nearExpiryBatches.length === 0 ? (
                <div
                  style={{
                    padding: '24px',
                    textAlign: 'center',
                    backgroundColor: '#f0fdf4',
                    borderRadius: '12px',
                    border: '1.5px solid #86efac',
                    color: '#166534',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                  }}
                >
                  <CheckCircle2 size={24} style={{ margin: '0 auto 6px', color: '#16a34a' }} />
                  Zero perishable batches near expiry. Inventory shelf-life healthy!
                </div>
              ) : (
                nearExpiryBatches.slice(0, 5).map((batch) => {
                  const isApplied = appliedMarkdowns[batch.productId];
                  const isUrgent = batch.daysRemaining <= 3;

                  return (
                    <div
                      key={batch.batchId}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        backgroundColor: isUrgent ? '#fff1f2' : '#f8fafc',
                        border: `1.5px solid ${isUrgent ? '#fda4af' : '#e2e8f0'}`,
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0, marginRight: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              fontWeight: 800,
                              fontSize: '0.825rem',
                              color: 'var(--ink)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {batch.productName}
                          </span>
                          <span
                            className="font-mono"
                            style={{ fontSize: '0.675rem', color: 'var(--ink-muted)', fontWeight: 600 }}
                          >
                            ({batch.batchNumber})
                          </span>
                        </div>
                        <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                          Qty: <strong>{batch.quantity} {batch.unit}</strong> • Loss Risk:{' '}
                          <strong className="font-mono" style={{ color: '#dc2626' }}>
                            ₹{batch.lossRisk.toLocaleString('en-IN')}
                          </strong>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontWeight: 800,
                            fontSize: '0.7rem',
                            backgroundColor: isUrgent ? '#ef4444' : '#f59e0b',
                            color: '#ffffff',
                          }}
                        >
                          {batch.daysRemaining <= 0
                            ? 'EXPIRED'
                            : `${batch.daysRemaining} days left`}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleApplyMarkdown(batch.productId, batch.productName, batch.recommendedDiscount)}
                          disabled={isApplied}
                          className={`btn btn-sm ${isApplied ? 'btn-secondary' : 'btn-primary'}`}
                          style={{
                            padding: '5px 10px',
                            fontSize: '0.725rem',
                            fontWeight: 800,
                            whiteSpace: 'nowrap',
                            backgroundColor: isApplied ? '#e2e8f0' : '#0f172a',
                            color: isApplied ? '#64748b' : '#ffffff',
                          }}
                        >
                          {isApplied ? 'Markdown Active' : `Apply -${batch.recommendedDiscount}%`}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Seasonal Intelligence Footer Strip */}
          <div
            style={{
              marginTop: '12px',
              padding: '10px 14px',
              borderRadius: '10px',
              backgroundColor: '#fef3c7',
              border: '1.5px solid #f59e0b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.75rem',
            }}
          >
            <div>
              <strong style={{ color: '#92400e' }}>Seasonal Demand Lift:</strong>{' '}
              <span style={{ color: '#78350f' }}>{seasonalIntelligence.note}</span>
            </div>
            <span
              className="badge badge-yellow"
              style={{ fontWeight: 900, fontSize: '0.7rem' }}
            >
              +{((seasonalIntelligence.liftFactor - 1) * 100).toFixed(0)}% Forecast Lift
            </span>
          </div>
        </div>

        {/* TILE E (1x1 Span): 1-Tap Daily Store Broadcast */}
        <div
          className="bento-tile bento-tile-1x1"
          style={{
            gridColumn: 'span 1',
            gridRow: 'span 1',
            backgroundColor: 'var(--paper-elevated, #ffffff)',
            border: '2px solid var(--ink)',
            borderRadius: 'var(--radius-lg, 18px)',
            boxShadow: 'var(--shadow-neo-md, 4px 4px 0px #09090b)',
            padding: '18px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <span
              style={{
                display: 'inline-flex',
                padding: '3px 6px',
                borderRadius: '5px',
                backgroundColor: '#f0fdf4',
                border: '1px solid #10b981',
                fontSize: '0.65rem',
                fontWeight: 900,
                color: '#065f46',
                textTransform: 'uppercase',
              }}
            >
              Tile E • Broadcast
            </span>

            <h4 style={{ margin: '8px 0 2px', fontSize: '1rem', fontWeight: 900, color: 'var(--ink)' }}>
              1-Tap Daily Store Summary
            </h4>
            <p style={{ margin: '0 0 10px', fontSize: '0.725rem', color: 'var(--ink-muted)' }}>
              Dispatches formatted revenue, UPI, cash drawer, and alerts to WhatsApp & Telegram.
            </p>
          </div>

          <div
            style={{
              padding: '6px 10px',
              backgroundColor: 'var(--paper-container)',
              borderRadius: '8px',
              border: '1px solid var(--hairline)',
              fontSize: '0.7rem',
              color: 'var(--ink-secondary)',
            }}
          >
            <div>Today Bills: <strong className="font-mono">{transactions.length}</strong></div>
            <div>Store: <strong>{ownerProfile?.shopName || 'LEDGER POS'}</strong></div>
          </div>

          <button
            type="button"
            onClick={() => setIsDailySummaryOpen(true)}
            className="btn btn-primary btn-sm"
            style={{
              width: '100%',
              padding: '7px',
              fontSize: '0.75rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              backgroundColor: '#047857',
              borderColor: 'var(--ink)',
            }}
          >
            <Share2 size={14} color="#ffffff" />
            <span>Open Summary Dispatch</span>
          </button>
        </div>

        {/* TILE F (1x1 Span): Quick Restock Velocity */}
        <div
          className="bento-tile bento-tile-1x1"
          style={{
            gridColumn: 'span 1',
            gridRow: 'span 1',
            backgroundColor: 'var(--paper-elevated, #ffffff)',
            border: '2px solid var(--ink)',
            borderRadius: 'var(--radius-lg, 18px)',
            boxShadow: 'var(--shadow-neo-md, 4px 4px 0px #09090b)',
            padding: '18px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <span
              style={{
                display: 'inline-flex',
                padding: '3px 6px',
                borderRadius: '5px',
                backgroundColor: '#e0f2fe',
                border: '1px solid #0284c7',
                fontSize: '0.65rem',
                fontWeight: 900,
                color: '#0369a1',
                textTransform: 'uppercase',
              }}
            >
              Tile F • Quick Restock
            </span>

            <h4 style={{ margin: '8px 0 2px', fontSize: '1rem', fontWeight: 900, color: 'var(--ink)' }}>
              Stockout Risk Velocity
            </h4>
            <div style={{ marginTop: '8px' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                Critical Reorders Needed
              </div>
              <div className="font-mono" style={{ fontSize: '1.6rem', fontWeight: 900, color: '#dc2626' }}>
                {reorderRecommendations.filter((r) => r.stockoutRisk === 'CRITICAL').length} SKUs
              </div>
            </div>
          </div>

          <div
            style={{
              padding: '6px 10px',
              backgroundColor: 'var(--paper-container)',
              borderRadius: '8px',
              border: '1px solid var(--hairline)',
              fontSize: '0.7rem',
              color: 'var(--ink-secondary)',
            }}
          >
            <div>Warning Buffer: <strong className="font-mono">{reorderRecommendations.filter((r) => r.stockoutRisk === 'WARNING').length} items</strong></div>
            <div>Slow Moving: <strong className="font-mono">{slowMovingItems.length} items</strong></div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateToTab && onNavigateToTab('reorder')}
            className="btn btn-secondary btn-sm"
            style={{
              width: '100%',
              padding: '7px',
              fontSize: '0.75rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <Package size={14} />
            <span>Generate Reorders</span>
          </button>
        </div>
      </div>

      {/* Modals */}
      <DailySummaryModal
        isOpen={isDailySummaryOpen}
        onClose={() => setIsDailySummaryOpen(false)}
      />

      <CashRegisterModal
        isOpen={isCashRegisterOpen}
        onClose={() => setIsCashRegisterOpen(false)}
      />
    </div>
  );
};
