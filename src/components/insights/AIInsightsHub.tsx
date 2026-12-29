import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { AIDemandForecasting } from '../forecasting/AIDemandForecasting';
import { SmartReorder } from '../reorder/SmartReorder';
import { SlowMovingExpiry } from '../expiry/SlowMovingExpiry';
import { SeasonalFestivalForecast } from './SeasonalFestivalForecast';
import { RealProfitDashboard } from '../analytics/RealProfitDashboard';
import { StaffLeakageDetector } from '../security/StaffLeakageDetector';
import { ExecutiveBentoGrid } from '../analytics/ExecutiveBentoGrid';
import {
  BrainCircuit,
  ListTodo,
  TrendingUp,
  Sparkles,
  AlertTriangle,
  AlertCircle,
  Clock,
  CheckCircle2,
  ShoppingCart,
  Percent,
  Tag,
  ArrowRight,
  Package,
  DollarSign,
  ShieldAlert,
} from 'lucide-react';

type InsightsTab = 'bento' | 'actions' | 'festivals' | 'forecast' | 'real-profit' | 'leakage-ml' | 'reorder' | 'expiry';

export const AIInsightsHub: React.FC = () => {
  const {
    reorderRecommendations,
    slowMovingItems,
    products,
    createPurchaseOrderFromRecommendation,
    applyMarkdownDiscount,
    showToast,
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<InsightsTab>('bento');

  // Action Items Prioritization
  const criticalReorders = useMemo(
    () => reorderRecommendations.filter((r) => r.stockoutRisk === 'CRITICAL'),
    [reorderRecommendations]
  );
  const warningReorders = useMemo(
    () => reorderRecommendations.filter((r) => r.stockoutRisk === 'WARNING'),
    [reorderRecommendations]
  );
  const criticalExpiry = useMemo(
    () => slowMovingItems.filter((i) => i.nearestExpiryDays > 0 && i.nearestExpiryDays <= 3),
    [slowMovingItems]
  );
  const warningExpiry = useMemo(
    () => slowMovingItems.filter((i) => i.nearestExpiryDays > 3 && i.nearestExpiryDays <= 7),
    [slowMovingItems]
  );

  const healthyCategoriesCount = useMemo(() => {
    const cats = new Set(products.map((p) => p.category));
    return cats.size;
  }, [products]);

  const totalUrgentCount = criticalReorders.length + criticalExpiry.length;

  return (
    <div style={{ padding: '24px', maxWidth: '1440px', margin: '0 auto' }}>
      {/* Header with Navigation Pills */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '24px',
          paddingBottom: '16px',
          borderBottom: '2px solid var(--ink-border)',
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
                backgroundColor: '#fef08a',
                border: '1.5px solid var(--ink-border)',
                boxShadow: '2px 2px 0px #0f172a',
              }}
            >
              <BrainCircuit size={18} color="#0f172a" />
            </span>
            <h1
              style={{
                margin: 0,
                fontSize: '1.5rem',
                fontWeight: 900,
                color: 'var(--ink)',
                letterSpacing: '-0.02em',
              }}
            >
              AI Insights Hub
            </h1>
          </div>
          <p style={{ margin: '4px 0 0 40px', fontSize: '0.825rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
            Unified intelligence engine: Action items, demand forecasting, smart reordering, and FEFO expiry management.
          </p>
        </div>

        {/* Subtab Selector */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            backgroundColor: 'var(--paper-elevated)',
            padding: '4px',
            borderRadius: '12px',
            border: '1.5px solid var(--ink-border)',
            boxShadow: '3px 3px 0px #0f172a',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveSubTab('bento')}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: activeSubTab === 'bento' ? '1.5px solid #0f172a' : '1.5px solid transparent',
              backgroundColor: activeSubTab === 'bento' ? '#fef08a' : 'transparent',
              color: '#0f172a',
              fontWeight: 800,
              fontSize: '0.825rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: activeSubTab === 'bento' ? 'var(--shadow-neo-xs)' : 'none',
              transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
            }}
          >
            <Sparkles size={16} strokeWidth={1.5} />
            <span>Executive overview</span>
            <span
              style={{
                backgroundColor: 'var(--ink)',
                color: 'var(--paper)',
                fontSize: '0.6875rem',
                fontWeight: 500,
                borderRadius: '4px',
                padding: '1px 6px',
              }}
            >
              Grid
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('actions')}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: activeSubTab === 'actions' ? '1.5px solid var(--ink)' : '1.5px solid transparent',
              backgroundColor: activeSubTab === 'actions' ? 'var(--ink)' : 'transparent',
              color: activeSubTab === 'actions' ? 'var(--paper)' : 'var(--ink-secondary)',
              fontWeight: 500,
              fontSize: '0.8125rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: activeSubTab === 'actions' ? 'var(--shadow-neo-xs)' : 'none',
              transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
            }}
          >
            <ListTodo size={15} />
            <span>Action Items</span>
            {totalUrgentCount > 0 && (
              <span
                style={{
                  backgroundColor: '#ef4444',
                  color: '#ffffff',
                  fontSize: '0.675rem',
                  fontWeight: 900,
                  borderRadius: '999px',
                  padding: '1px 6px',
                  border: '1px solid var(--ink-border)',
                }}
              >
                {totalUrgentCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('festivals')}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: activeSubTab === 'festivals' ? '1.5px solid #0f172a' : '1.5px solid transparent',
              backgroundColor: activeSubTab === 'festivals' ? '#fde68a' : 'transparent',
              color: '#0f172a',
              fontWeight: 800,
              fontSize: '0.825rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: activeSubTab === 'festivals' ? '1.5px 1.5px 0px #0f172a' : 'none',
            }}
          >
            <Sparkles size={14} />
            <span>Festivals & Seasons</span>
            <span
              style={{
                backgroundColor: '#ca8a04',
                color: '#ffffff',
                fontSize: '0.65rem',
                fontWeight: 900,
                borderRadius: '999px',
                padding: '1px 6px',
              }}
            >
              AI
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('forecast')}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: activeSubTab === 'forecast' ? '1.5px solid #0f172a' : '1.5px solid transparent',
              backgroundColor: activeSubTab === 'forecast' ? '#e0f2fe' : 'transparent',
              color: '#0f172a',
              fontWeight: 800,
              fontSize: '0.825rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: activeSubTab === 'forecast' ? '1.5px 1.5px 0px #0f172a' : 'none',
            }}
          >
            <TrendingUp size={15} />
            <span>Demand Forecast</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('real-profit')}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: activeSubTab === 'real-profit' ? '1.5px solid #0f172a' : '1.5px solid transparent',
              backgroundColor: activeSubTab === 'real-profit' ? '#ecfdf5' : 'transparent',
              color: '#0f172a',
              fontWeight: 800,
              fontSize: '0.825rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: activeSubTab === 'real-profit' ? '1.5px 1.5px 0px #0f172a' : 'none',
            }}
          >
            <DollarSign size={15} />
            <span>Real Profit</span>
            <span
              style={{
                backgroundColor: '#059669',
                color: '#ffffff',
                fontSize: '0.65rem',
                fontWeight: 900,
                borderRadius: '999px',
                padding: '1px 6px',
              }}
            >
              Net
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('leakage-ml')}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: activeSubTab === 'leakage-ml' ? '1.5px solid #0f172a' : '1.5px solid transparent',
              backgroundColor: activeSubTab === 'leakage-ml' ? '#fef2f2' : 'transparent',
              color: '#0f172a',
              fontWeight: 800,
              fontSize: '0.825rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: activeSubTab === 'leakage-ml' ? '1.5px 1.5px 0px #0f172a' : 'none',
            }}
          >
            <ShieldAlert size={15} />
            <span>Staff Leakage</span>
            <span
              style={{
                backgroundColor: '#dc2626',
                color: '#ffffff',
                fontSize: '0.65rem',
                fontWeight: 900,
                borderRadius: '999px',
                padding: '1px 6px',
              }}
            >
              ML
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('reorder')}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: activeSubTab === 'reorder' ? '1.5px solid #0f172a' : '1.5px solid transparent',
              backgroundColor: activeSubTab === 'reorder' ? '#dcfce7' : 'transparent',
              color: 'var(--ink)',
              fontWeight: 800,
              fontSize: '0.825rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: activeSubTab === 'reorder' ? '1.5px 1.5px 0px #0f172a' : 'none',
            }}
          >
            <Sparkles size={15} />
            <span>Reorder</span>
            {criticalReorders.length > 0 && (
              <span
                style={{
                  backgroundColor: '#ef4444',
                  color: '#ffffff',
                  fontSize: '0.675rem',
                  fontWeight: 900,
                  borderRadius: '999px',
                  padding: '1px 6px',
                }}
              >
                {criticalReorders.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('expiry')}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: activeSubTab === 'expiry' ? '1.5px solid #0f172a' : '1.5px solid transparent',
              backgroundColor: activeSubTab === 'expiry' ? '#fee2e2' : 'transparent',
              color: '#0f172a',
              fontWeight: 800,
              fontSize: '0.825rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: activeSubTab === 'expiry' ? '1.5px 1.5px 0px #0f172a' : 'none',
            }}
          >
            <AlertTriangle size={15} />
            <span>Expiry & Slow</span>
            {criticalExpiry.length > 0 && (
              <span
                style={{
                  backgroundColor: '#ef4444',
                  color: '#ffffff',
                  fontSize: '0.675rem',
                  fontWeight: 900,
                  borderRadius: '999px',
                  padding: '1px 6px',
                }}
              >
                {criticalExpiry.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* SUBTAB 0: EXECUTIVE MODULAR BENTO GRID (DON'T MAKE ME THINK) */}
      {activeSubTab === 'bento' && (
        <ExecutiveBentoGrid onNavigateToTab={(tab) => setActiveSubTab(tab as any)} />
      )}

      {/* SUBTAB 1: ACTION ITEMS (NEW - Daily prioritized to-do list) */}
      {activeSubTab === 'actions' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Summary KPIs */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '16px',
            }}
          >
            <div
              style={{
                backgroundColor: 'var(--paper-elevated)',
                border: '1.5px solid var(--ink-border)',
                borderRadius: '12px',
                padding: '16px',
                boxShadow: '3px 3px 0px #0f172a',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#dc2626', marginBottom: '6px' }}>
                <AlertCircle size={16} />
                <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Critical Orders
                </span>
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--ink)' }}>
                {criticalReorders.length}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>Stockout imminent today</div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--paper-elevated)',
                border: '1.5px solid var(--ink-border)',
                borderRadius: '12px',
                padding: '16px',
                boxShadow: '3px 3px 0px #0f172a',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#b45309', marginBottom: '6px' }}>
                <Clock size={16} />
                <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Warning Reorders
                </span>
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--ink)' }}>
                {warningReorders.length}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>Order within 7 days</div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--paper-elevated)',
                border: '1.5px solid var(--ink-border)',
                borderRadius: '12px',
                padding: '16px',
                boxShadow: '3px 3px 0px #0f172a',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#e11d48', marginBottom: '6px' }}>
                <Percent size={16} />
                <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Urgent Markdowns
                </span>
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--ink)' }}>
                {criticalExpiry.length}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>Expiring in ≤ 3 days</div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--paper-elevated)',
                border: '1.5px solid var(--ink-border)',
                borderRadius: '12px',
                padding: '16px',
                boxShadow: '3px 3px 0px #0f172a',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#16a34a', marginBottom: '6px' }}>
                <CheckCircle2 size={16} />
                <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Healthy Categories
                </span>
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--ink)' }}>
                {healthyCategoriesCount}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>Fully stocked lines</div>
            </div>
          </div>

          {/* SECTION 1: ORDER TODAY */}
          <div
            style={{
              backgroundColor: 'var(--paper-elevated)',
              border: '2px solid var(--ink-border)',
              borderRadius: '14px',
              padding: '20px',
              boxShadow: '4px 4px 0px #0f172a',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span
                  style={{
                    backgroundColor: '#fee2e2',
                    color: '#b91c1c',
                    border: '1.5px solid #b91c1c',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    fontWeight: 900,
                  }}
                >
                  ORDER TODAY
                </span>
                <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--ink)' }}>
                  Critical Stockout Risk (&lt; 1 day stock remaining)
                </span>
              </div>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink-muted)' }}>
                {criticalReorders.length} items
              </span>
            </div>

            {criticalReorders.length === 0 ? (
              <div style={{ padding: '16px', backgroundColor: 'var(--paper-container)', borderRadius: '8px', fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
                No critical stockouts today. All essential items have sufficient safety stock.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {criticalReorders.map((rec) => (
                  <div
                    key={rec.productId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 16px',
                      backgroundColor: '#fef2f2',
                      border: '1.5px solid #f87171',
                      borderRadius: '8px',
                      gap: '16px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <Package size={22} color="#dc2626" />
                      <div>
                        <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--ink)' }}>
                          {rec.product.name}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                          Current Stock: <strong style={{ color: '#dc2626' }}>{rec.currentStock} {rec.product.unit}</strong> • Daily Demand: {rec.dailyForecast} units • ROP: {rec.reorderPoint}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 900, color: 'var(--ink)' }}>
                          Order {rec.recommendedPacks} packs ({rec.recommendedUnitsRounded} {rec.product.unit})
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                          Est. Cost: ₹{rec.estimatedOrderCost.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          createPurchaseOrderFromRecommendation(rec);
                        }}
                        style={{
                          backgroundColor: '#0f172a',
                          color: '#ffffff',
                          border: '1.5px solid var(--ink-border)',
                          borderRadius: '6px',
                          padding: '8px 14px',
                          fontSize: '0.8rem',
                          fontWeight: 800,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          cursor: 'pointer',
                          boxShadow: '2px 2px 0px #b91c1c',
                        }}
                      >
                        <ShoppingCart size={14} />
                        <span>Place PO</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* SECTION 2: ORDER THIS WEEK */}
          <div
            style={{
              backgroundColor: 'var(--paper-elevated)',
              border: '2px solid var(--ink-border)',
              borderRadius: '14px',
              padding: '20px',
              boxShadow: '4px 4px 0px #0f172a',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span
                  style={{
                    backgroundColor: '#fef3c7',
                    color: '#b45309',
                    border: '1.5px solid #b45309',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    fontWeight: 900,
                  }}
                >
                  ORDER THIS WEEK
                </span>
                <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--ink)' }}>
                  Warning Stockout Risk (&lt; 7 days stock remaining)
                </span>
              </div>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink-muted)' }}>
                {warningReorders.length} items
              </span>
            </div>

            {warningReorders.length === 0 ? (
              <div style={{ padding: '16px', backgroundColor: 'var(--paper-container)', borderRadius: '8px', fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
                No warning reorders. Weekly stock levels are healthy.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {warningReorders.map((rec) => (
                  <div
                    key={rec.productId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 16px',
                      backgroundColor: '#fffbeb',
                      border: '1.5px solid #fcd34d',
                      borderRadius: '8px',
                      gap: '16px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--ink)' }}>
                        {rec.product.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                        Current: {rec.currentStock} {rec.product.unit} • Est. Stockout: {rec.estimatedStockoutDays} days • Pack Size: {rec.packSize}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 900, color: 'var(--ink)' }}>
                          Order {rec.recommendedPacks} packs ({rec.recommendedUnitsRounded} units)
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                          Est. Cost: ₹{rec.estimatedOrderCost.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          createPurchaseOrderFromRecommendation(rec);
                        }}
                        style={{
                          backgroundColor: 'var(--paper-elevated)',
                          color: 'var(--ink)',
                          border: '1.5px solid var(--ink-border)',
                          borderRadius: '6px',
                          padding: '8px 14px',
                          fontSize: '0.8rem',
                          fontWeight: 800,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          cursor: 'pointer',
                          boxShadow: '2px 2px 0px #0f172a',
                        }}
                      >
                        <ShoppingCart size={14} />
                        <span>Place PO</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* SECTION 3: DISCOUNT SOON */}
          <div
            style={{
              backgroundColor: 'var(--paper-elevated)',
              border: '2px solid var(--ink-border)',
              borderRadius: '14px',
              padding: '20px',
              boxShadow: '4px 4px 0px #0f172a',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span
                  style={{
                    backgroundColor: '#fee2e2',
                    color: '#dc2626',
                    border: '1.5px solid #dc2626',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    fontWeight: 900,
                  }}
                >
                  DISCOUNT SOON
                </span>
                <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--ink)' }}>
                  Expiring in ≤ 3 days (Apply Clearance Markdown)
                </span>
              </div>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink-muted)' }}>
                {criticalExpiry.length} items
              </span>
            </div>

            {criticalExpiry.length === 0 ? (
              <div style={{ padding: '16px', backgroundColor: 'var(--paper-container)', borderRadius: '8px', fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
                No batches expiring in the next 3 days.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {criticalExpiry.map((item) => (
                  <div
                    key={item.productId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 16px',
                      backgroundColor: '#fef2f2',
                      border: '1.5px solid #fca5a5',
                      borderRadius: '8px',
                      gap: '16px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--ink)' }}>
                        {item.product.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                        Expires in: <strong style={{ color: '#dc2626' }}>{item.nearestExpiryDays} days</strong> • Expiring Qty: {item.expiringStockQuantity} units • Risk Value: ₹{item.unsoldRiskValue.toLocaleString('en-IN')}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span
                        style={{
                          backgroundColor: '#fee2e2',
                          color: '#dc2626',
                          fontSize: '0.8rem',
                          fontWeight: 900,
                          padding: '4px 8px',
                          borderRadius: '6px',
                          border: '1px solid #f87171',
                        }}
                      >
                        Suggested: {item.suggestedMarkdownPercent}% OFF
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          applyMarkdownDiscount(item.productId, item.suggestedMarkdownPercent);
                          showToast(
                            `Applied ${item.suggestedMarkdownPercent}% discount to ${item.product.name}`,
                            'success'
                          );
                        }}
                        style={{
                          backgroundColor: '#dc2626',
                          color: '#ffffff',
                          border: '1.5px solid var(--ink-border)',
                          borderRadius: '6px',
                          padding: '8px 14px',
                          fontSize: '0.8rem',
                          fontWeight: 800,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          cursor: 'pointer',
                          boxShadow: '2px 2px 0px #0f172a',
                        }}
                      >
                        <Tag size={14} />
                        <span>Apply Discount</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* SECTION 4: WATCH (Expiring in 4-7 days) */}
          <div
            style={{
              backgroundColor: 'var(--paper-elevated)',
              border: '2px solid var(--ink-border)',
              borderRadius: '14px',
              padding: '20px',
              boxShadow: '4px 4px 0px #0f172a',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span
                  style={{
                    backgroundColor: '#fef9c3',
                    color: '#ca8a04',
                    border: '1.5px solid #ca8a04',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    fontWeight: 900,
                  }}
                >
                  WATCH
                </span>
                <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--ink)' }}>
                  Items Expiring in 4–7 Days (Monitor Velocity)
                </span>
              </div>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink-muted)' }}>
                {warningExpiry.length} items
              </span>
            </div>

            {warningExpiry.length === 0 ? (
              <div style={{ padding: '16px', backgroundColor: 'var(--paper-container)', borderRadius: '8px', fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
                No inventory expiring within 4–7 days.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {warningExpiry.map((item) => (
                  <div
                    key={item.productId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 16px',
                      backgroundColor: '#fefce8',
                      border: '1.5px solid #fde047',
                      borderRadius: '8px',
                      gap: '16px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--ink)' }}>
                        {item.product.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                        Expires in: {item.nearestExpiryDays} days • Stock: {item.currentStock} {item.product.unit} • Daily Sales: {item.avgDailySales}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveSubTab('expiry');
                      }}
                      style={{
                        backgroundColor: 'var(--paper-elevated)',
                        color: 'var(--ink)',
                        border: '1.5px solid var(--ink-border)',
                        borderRadius: '6px',
                        padding: '6px 12px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        cursor: 'pointer',
                        boxShadow: '1.5px 1.5px 0px #0f172a',
                      }}
                    >
                      <span>View in Expiry Hub</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: FESTIVALS & SEASONS */}
      {activeSubTab === 'festivals' && <SeasonalFestivalForecast />}

      {/* SUBTAB 3: DEMAND FORECAST */}
      {activeSubTab === 'forecast' && <AIDemandForecasting />}

      {/* SUBTAB 4: SMART REORDER */}
      {activeSubTab === 'reorder' && <SmartReorder />}

      {/* SUBTAB 5: EXPIRY & SLOW-MOVING */}
      {activeSubTab === 'expiry' && <SlowMovingExpiry />}

      {/* SUBTAB 6: REAL PROFIT ACCOUNTING (SAATHPOS) */}
      {activeSubTab === 'real-profit' && <RealProfitDashboard />}

      {/* SUBTAB 7: STAFF LEAKAGE DETECTOR (SCIKIT-LEARN ISOLATION FOREST ML) */}
      {activeSubTab === 'leakage-ml' && <StaffLeakageDetector />}
    </div>
  );
};

