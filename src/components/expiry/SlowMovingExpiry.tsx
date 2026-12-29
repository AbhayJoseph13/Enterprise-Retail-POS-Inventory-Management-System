import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SlowMovingItem } from '../../types';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Percent,
  ShieldAlert,
  Sparkles,
  Tag,
  TrendingDown,
} from 'lucide-react';

export const SlowMovingExpiry: React.FC = () => {
  const {
    slowMovingItems,
    applyMarkdownDiscount,
    batches,
  } = useApp();
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Totals for top cards
  const totalValuationAtRisk = slowMovingItems.reduce((s, i) => s + i.unsoldRiskValue, 0);
  const criticalBatchesCount = slowMovingItems.filter((i) => i.nearestExpiryDays > 0 && i.nearestExpiryDays <= 7).length;
  const deadStockItemsCount = slowMovingItems.filter((i) => i.velocityStatus === 'critical_dead').length;

  const handleApplyDiscount = (item: SlowMovingItem) => {
    applyMarkdownDiscount(item.productId, item.suggestedMarkdownPercent);
    setSuccessBanner(`Applied ${item.suggestedMarkdownPercent}% clearance markdown discount to ${item.product.name}!`);
    setTimeout(() => setSuccessBanner(null), 3500);
  };

  const handleApplyAllMarkdowns = () => {
    const candidates = slowMovingItems.filter((i) => i.suggestedMarkdownPercent > 0);
    if (candidates.length === 0) {
      setSuccessBanner('All inventory pricing is optimal. No markdowns needed.');
      setTimeout(() => setSuccessBanner(null), 3000);
      return;
    }

    candidates.forEach((c) => {
      applyMarkdownDiscount(c.productId, c.suggestedMarkdownPercent);
    });
    setSuccessBanner(`Deployed dynamic clearance markdowns across ${candidates.length} products!`);
    setTimeout(() => setSuccessBanner(null), 4000);
  };

  const getVelocityBadge = (v: SlowMovingItem['velocityStatus']) => {
    switch (v) {
      case 'critical_dead':
        return <span className="badge badge-rose">Dead Stock (&gt;90d)</span>;
      case 'slow':
        return <span className="badge badge-amber">Slow Mover (&gt;45d)</span>;
      case 'moderate':
        return <span className="badge badge-cyan">Moderate Run Rate</span>;
      case 'fast':
        return <span className="badge badge-emerald">Fast Mover (&lt;15d)</span>;
    }
  };

  return (
    <div style={{ padding: '0 24px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Title & Overview */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(239, 93, 68, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--red)',
                border: '1px solid rgba(239, 93, 68, 0.2)',
              }}
            >
              <AlertTriangle size={20} />
            </div>
            <div>
              <h2 style={{ fontFamily: 'var(--display)', fontSize: '1.4rem', fontWeight: 900, margin: 0, color: 'var(--ink)', textTransform: 'uppercase', letterSpacing: '-0.02em' }}>
                Slow-Moving & Expiry Risk Intelligence
              </h2>
              <p style={{ fontSize: '0.825rem', color: 'var(--ink-secondary)', margin: '2px 0 0' }}>
                Detects sluggish velocity, computes capital exposed to expiry spoilage, and suggests margin-positive markdown discounts
              </p>
            </div>
          </div>
        </div>

        <div>
          <button
            id="btn-auto-deploy-markdowns"
            onClick={handleApplyAllMarkdowns}
            className="btn btn-primary"
            style={{
              background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
              color: '#ffffff',
              fontWeight: 800,
              boxShadow: '0 2px 10px rgba(220, 38, 38, 0.3)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
            }}
          >
            <Flame size={16} />
            Auto-Deploy Clearance Markdowns
          </button>
        </div>
      </div>

      {successBanner && (
        <div
          style={{
            padding: '12px 18px',
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            borderRadius: 'var(--radius-md)',
            color: '#047857',
            fontSize: '0.875rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <CheckCircle2 size={18} /> {successBanner}
        </div>
      )}

      {/* KPI Cards Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
        <div className="glass-panel" style={{ padding: '20px', background: 'var(--paper-elevated)' }}>
          <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>
            Capital at Expiry Risk
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px' }}>
            <span className="font-mono" style={{ fontFamily: 'var(--display)', fontSize: '2rem', fontWeight: 900, color: 'var(--red)' }}>
              ₹{totalValuationAtRisk.toLocaleString('en-IN')}
            </span>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
            Projected unsold value before nearest batch expiry
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px', background: 'var(--paper-elevated)' }}>
          <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>
            Critical Expiry Batches (&lt;7 Days)
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px' }}>
            <span className="font-mono" style={{ fontFamily: 'var(--display)', fontSize: '2rem', fontWeight: 900, color: '#b45309' }}>
              {criticalBatchesCount} SKUs
            </span>
          </div>
          <div style={{ fontSize: '0.75rem', color: '#b45309', marginTop: '4px', fontWeight: 600 }}>
            Immediate FEFO clearance recommended
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px', background: 'var(--paper-elevated)' }}>
          <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>
            Dead / Sluggish Inventory
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px' }}>
            <span className="font-mono" style={{ fontFamily: 'var(--display)', fontSize: '2rem', fontWeight: 900, color: 'var(--purple)' }}>
              {deadStockItemsCount} Products
            </span>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
            Holding period exceeds 90 days of sales
          </div>
        </div>
      </div>

      {/* Expiry Risk Radar & Markdown Optimizer Table */}
      <div className="glass-panel" style={{ overflow: 'hidden', background: 'var(--paper-elevated)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ background: '#f7f6f2', borderBottom: '1px solid var(--nav-line)', textAlign: 'left', color: 'var(--ink-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              <th style={{ padding: '14px 18px', fontWeight: 700 }}>Product & Category</th>
              <th style={{ padding: '14px 18px', textAlign: 'center', fontWeight: 700 }}>Daily Velocity</th>
              <th style={{ padding: '14px 18px', textAlign: 'center', fontWeight: 700 }}>Days of Inventory (DIR)</th>
              <th style={{ padding: '14px 18px', textAlign: 'center', fontWeight: 700 }}>Nearest Expiry</th>
              <th style={{ padding: '14px 18px', textAlign: 'center', fontWeight: 700 }}>Velocity Status</th>
              <th style={{ padding: '14px 18px', textAlign: 'right', fontWeight: 700 }}>Unsold Risk Value</th>
              <th style={{ padding: '14px 18px', textAlign: 'center', fontWeight: 700 }}>AI Markdown Suggestion</th>
              <th style={{ padding: '14px 18px', textAlign: 'right', fontWeight: 700 }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {slowMovingItems.map((item) => {
              const isUrgentExpiry = item.nearestExpiryDays > 0 && item.nearestExpiryDays <= 7;
              const hasActiveDiscount = (item.product.activeDiscountPercent || 0) > 0;

              return (
                <tr
                  key={item.productId}
                  style={{
                    borderBottom: '1px solid var(--nav-line)',
                    background: isUrgentExpiry ? 'rgba(239, 93, 68, 0.04)' : undefined,
                  }}
                >
                  <td style={{ padding: '14px 18px' }}>
                    <div style={{ fontWeight: 700, color: 'var(--ink)' }}>{item.product.name}</div>
                    <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)' }}>
                      SKU: {item.product.sku} • Stock: {item.currentStock} {item.product.unit}s
                    </div>
                  </td>

                  <td style={{ padding: '14px 18px', textAlign: 'center' }} className="font-mono">
                    <span style={{ fontWeight: 600 }}>{item.avgDailySales}</span> /day
                  </td>

                  <td style={{ padding: '14px 18px', textAlign: 'center' }}>
                    <span className="font-mono" style={{ fontWeight: 800, color: item.daysOfInventory > 60 ? 'var(--red)' : 'var(--ink)' }}>
                      {item.daysOfInventory} days
                    </span>
                  </td>

                  <td style={{ padding: '14px 18px', textAlign: 'center' }}>
                    {item.nearestExpiryDays > 0 ? (
                      <div>
                        <span
                          className="font-mono"
                          style={{
                            fontWeight: 800,
                            color: isUrgentExpiry ? 'var(--red)' : item.nearestExpiryDays <= 30 ? '#b45309' : '#047857',
                          }}
                        >
                          {item.nearestExpiryDays} days
                        </span>
                        {item.batches[0] && (
                          <div style={{ fontSize: '0.675rem', color: 'var(--ink-secondary)' }}>
                            ({item.batches[0].batchNumber})
                          </div>
                        )}
                      </div>
                    ) : (
                      <span style={{ color: 'var(--ink-muted)', fontSize: '0.75rem' }}>No near expiry</span>
                    )}
                  </td>

                  <td style={{ padding: '14px 18px', textAlign: 'center' }}>
                    {getVelocityBadge(item.velocityStatus)}
                  </td>

                  <td style={{ padding: '14px 18px', textAlign: 'right' }} className="font-mono">
                    {item.unsoldRiskValue > 0 ? (
                      <div style={{ fontWeight: 800, color: 'var(--red)' }}>
                        ₹{item.unsoldRiskValue.toLocaleString('en-IN')}
                      </div>
                    ) : (
                      <span style={{ color: '#047857', fontWeight: 600 }}>₹0 Risk</span>
                    )}
                  </td>

                  <td style={{ padding: '14px 18px', textAlign: 'center' }}>
                    {item.suggestedMarkdownPercent > 0 ? (
                      <div>
                        <span className="badge badge-purple font-mono" style={{ fontSize: '0.775rem' }}>
                          <Tag size={12} /> {item.suggestedMarkdownPercent}% OFF
                        </span>
                        <div style={{ fontSize: '0.675rem', color: '#047857', marginTop: '2px', fontWeight: 600 }}>
                          Margin kept at +{item.projectedMarginAfterDiscount}%
                        </div>
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Standard Price</span>
                    )}
                  </td>

                  <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                    {item.suggestedMarkdownPercent > 0 ? (
                      <button
                        onClick={() => handleApplyDiscount(item)}
                        className={`btn btn-sm ${hasActiveDiscount ? 'btn-secondary' : 'btn-primary'}`}
                        title="Deploy recommended discount directly to POS cart"
                      >
                        <Flame size={13} />
                        {hasActiveDiscount ? 'Update Discount' : 'Apply Markdown'}
                      </button>
                    ) : (
                      <button className="btn btn-secondary btn-sm" disabled style={{ opacity: 0.5 }}>
                        Optimal
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
