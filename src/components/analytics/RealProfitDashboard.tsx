import React, { useMemo } from 'react';
import {
  TrendingUp,
  AlertOctagon,
  Percent,
  Banknote,
  Sparkles,
  ArrowDownRight,
  ShieldAlert,
  Info,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ProfitAnalysisService, RealProfitSummary } from '../../services/profitAnalysisService';

export const RealProfitDashboard: React.FC = () => {
  const { products, transactions, batches } = useApp();

  const report: RealProfitSummary = useMemo(() => {
    return ProfitAnalysisService.calculateRealProfit(products, transactions, batches);
  }, [products, transactions, batches]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
        {/* On-Paper Profit */}
        <div
          style={{
            padding: '16px',
            background: 'var(--paper-elevated)',
            border: '2px solid var(--ink)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-neo-xs)',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
            Nominal Profit (On-Paper)
          </div>
          <div className="font-mono" style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--ink)', marginTop: '4px' }}>
            ₹{report.totalOnPaperProfit.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
            Markup Margin: <strong>{report.onPaperMarginPct}%</strong>
          </div>
        </div>

        {/* Real Net Realized Profit */}
        <div
          style={{
            padding: '16px',
            background: '#ecfdf5',
            border: '2px solid #059669',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-neo-xs)',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#047857', textTransform: 'uppercase' }}>
            Real Net Profit (In-Hand)
          </div>
          <div className="font-mono" style={{ fontSize: '1.8rem', fontWeight: 900, color: '#065f46', marginTop: '4px' }}>
            ₹{report.totalRealProfit.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#047857', marginTop: '2px' }}>
            Realized Net Margin: <strong>{report.realMarginPct}%</strong>
          </div>
        </div>

        {/* The Leakage Gap */}
        <div
          style={{
            padding: '16px',
            background: '#fff1f2',
            border: '2px solid #e11d48',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-neo-xs)',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#be123c', textTransform: 'uppercase' }}>
            Hidden Leakage Gap
          </div>
          <div className="font-mono" style={{ fontSize: '1.8rem', fontWeight: 900, color: '#9f1239', marginTop: '4px' }}>
            -₹{report.leakageGap.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#be123c', marginTop: '2px' }}>
            Wastage (₹{report.totalSpoilageLoss.toLocaleString('en-IN')}) + Fees + Discounts
          </div>
        </div>

        {/* Spoilage Loss */}
        <div
          style={{
            padding: '16px',
            background: '#fffbeb',
            border: '2px solid #d97706',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-neo-xs)',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#92400e', textTransform: 'uppercase' }}>
            FEFO Spoilage & Expiry Loss
          </div>
          <div className="font-mono" style={{ fontSize: '1.8rem', fontWeight: 900, color: '#b45309', marginTop: '4px' }}>
            ₹{report.totalSpoilageLoss.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#92400e', marginTop: '2px' }}>
            From expired/damaged batches
          </div>
        </div>
      </div>

      {/* Illusion Products Alert Banner */}
      {report.illusionProducts.length > 0 && (
        <div
          style={{
            padding: '16px 20px',
            background: '#fff7ed',
            border: '2px solid #ea580c',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-neo-sm)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <AlertOctagon size={20} color="#ea580c" />
            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 900, color: '#9a3412', textTransform: 'uppercase' }}>
              Warning: {report.illusionProducts.length} "Illusion Products" Detected
            </h4>
          </div>
          <p style={{ margin: '0 0 12px 0', fontSize: '0.8rem', color: '#7c2d12', lineHeight: 1.4 }}>
            These products appear profitable on paper with high markup margins, but their true realized profit is near zero or negative because of expired batch write-offs or high returns.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
            {report.illusionProducts.map((p) => (
              <div
                key={p.productId}
                style={{
                  padding: '10px 14px',
                  background: 'var(--paper-elevated)',
                  border: '1.5px solid #ea580c',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                <div style={{ fontWeight: 800, fontSize: '0.825rem', color: 'var(--ink)' }}>{p.name}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontSize: '0.75rem' }}>
                  <span style={{ color: '#059669', fontWeight: 700 }}>Paper: +{p.onPaperMarginPct}%</span>
                  <span style={{ color: '#dc2626', fontWeight: 800 }}>Real: {p.realMarginPct}%</span>
                </div>
                <div style={{ fontSize: '0.7rem', color: '#b91c1c', marginTop: '2px' }}>
                  Spoilage Cost: <strong>₹{p.spoilageCost.toLocaleString('en-IN')}</strong> ({p.spoilageUnits} units)
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Product-by-Product True Profit Table */}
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
            <TrendingUp size={18} color="var(--ink)" />
            <span style={{ fontWeight: 900, fontSize: '0.9rem', textTransform: 'uppercase' }}>
              Real Profit Audit by Product
            </span>
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
            {report.allProducts.length} items evaluated
          </span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: 'var(--paper-container)', borderBottom: '1px solid var(--hairline)' }}>
                <th style={{ padding: '10px 14px' }}>Product</th>
                <th style={{ padding: '10px 14px' }}>Units Sold</th>
                <th style={{ padding: '10px 14px' }}>Revenue</th>
                <th style={{ padding: '10px 14px' }}>On-Paper Margin</th>
                <th style={{ padding: '10px 14px' }}>Wastage Loss</th>
                <th style={{ padding: '10px 14px' }}>Real Net Profit</th>
                <th style={{ padding: '10px 14px' }}>Real Margin</th>
                <th style={{ padding: '10px 14px' }}>Verdict</th>
              </tr>
            </thead>
            <tbody>
              {report.allProducts.slice(0, 20).map((p, idx) => (
                <tr
                  key={p.productId}
                  style={{
                    borderBottom: '1px solid var(--hairline)',
                    backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fcfcfc',
                  }}
                >
                  <td style={{ padding: '10px 14px', fontWeight: 800 }}>{p.name}</td>
                  <td style={{ padding: '10px 14px' }} className="font-mono">{p.unitsSold}</td>
                  <td style={{ padding: '10px 14px' }} className="font-mono">₹{p.grossRevenue.toLocaleString('en-IN')}</td>
                  <td style={{ padding: '10px 14px', color: '#059669', fontWeight: 700 }}>{p.onPaperMarginPct}%</td>
                  <td style={{ padding: '10px 14px', color: p.spoilageCost > 0 ? '#dc2626' : '#64748b' }} className="font-mono">
                    ₹{p.spoilageCost.toLocaleString('en-IN')}
                  </td>
                  <td style={{ padding: '10px 14px', fontWeight: 900, color: p.realProfit < 0 ? '#dc2626' : '#059669' }} className="font-mono">
                    ₹{p.realProfit.toLocaleString('en-IN')}
                  </td>
                  <td style={{ padding: '10px 14px', fontWeight: 800 }}>{p.realMarginPct}%</td>
                  <td style={{ padding: '10px 14px' }}>
                    <span
                      className="badge"
                      style={{
                        fontSize: '0.675rem',
                        fontWeight: 900,
                        backgroundColor:
                          p.verdict === 'CRITICAL_LEAKAGE'
                            ? '#fee2e2'
                            : p.verdict === 'ILLUSION_PROFIT'
                            ? '#ffedd5'
                            : p.verdict === 'HIGH_REAL_PROFIT'
                            ? '#dcfce7'
                            : '#f1f5f9',
                        color:
                          p.verdict === 'CRITICAL_LEAKAGE'
                            ? '#991b1b'
                            : p.verdict === 'ILLUSION_PROFIT'
                            ? '#c2410c'
                            : p.verdict === 'HIGH_REAL_PROFIT'
                            ? '#166534'
                            : '#475569',
                      }}
                    >
                      {p.verdict}
                    </span>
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

