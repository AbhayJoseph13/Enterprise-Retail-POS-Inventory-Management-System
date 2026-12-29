import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  Calendar,
  CheckCircle2,
  Clock,
  CloudRain,
  Flame,
  Layers,
  PackageCheck,
  Percent,
  Plus,
  Receipt,
  ShoppingCart,
  Snowflake,
  Sparkles,
  Sun,
  Tag,
  TrendingDown,
  TrendingUp,
  Truck,
  Eye,
  EyeOff,
  Radio,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FestivalId,
  FestivalPhase,
  SeasonalProductPrediction,
  SeasonType,
} from '../../types';
import { SeasonalFestivalService } from '../../services/seasonalFestivalService';

const renderSeasonIcon = (seasonId: string) => {
  switch (seasonId) {
    case 'summer':
      return <Sun size={15} />;
    case 'monsoon':
      return <CloudRain size={15} />;
    case 'autumn':
      return <Sparkles size={15} />;
    case 'winter':
      return <Snowflake size={15} />;
    default:
      return <Calendar size={15} />;
  }
};

export const SeasonalFestivalForecast: React.FC = () => {
  const {
    products,
    batches,
    suppliers,
    applyMarkdownDirectly,
    createPurchaseOrder,
    showToast,
  } = useApp();

  // 1. Automatically detect current season and upcoming festival
  const autoContext = useMemo(() => SeasonalFestivalService.getAutoDetectedContext(), []);

  // Shopkeeper defaults to auto-detected season and primary imminent festival
  const [selectedFestivalId, setSelectedFestivalId] = useState<FestivalId>(
    autoContext?.primaryFestival?.id || 'diwali'
  );
  const [selectedSeasonId, setSelectedSeasonId] = useState<SeasonType>(
    autoContext?.detectedSeason?.id || 'autumn'
  );
  const [phaseOverride, setPhaseOverride] = useState<FestivalPhase>('upcoming');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Default: Filter out irrelevant everyday commodities so only festival/seasonal items are shown
  const [hideIrrelevant, setHideIrrelevant] = useState<boolean>(true);
  const [showManualFestivalPicker, setShowManualFestivalPicker] = useState<boolean>(false);

  // Active festivals & seasons from service
  const seasons = SeasonalFestivalService.SEASONS;
  const festivals = SeasonalFestivalService.getFestivals();
  const activeFestival =
    festivals.find((f) => f.id === selectedFestivalId) ||
    autoContext?.primaryFestival ||
    festivals[0];
  const activeSeason =
    seasons.find((s) => s.id === selectedSeasonId) ||
    autoContext?.detectedSeason ||
    seasons[0];

  // Generate predictions for current selections (with relevance classification)
  const allPredictions = useMemo(() => {
    return SeasonalFestivalService.predictSeasonalDemand(
      products,
      selectedFestivalId,
      selectedSeasonId,
      phaseOverride,
      batches,
      false // generate all, filter in UI for instant count toggle
    );
  }, [products, selectedFestivalId, selectedSeasonId, phaseOverride, batches]);

  // Filtered predictions
  const filteredPredictions = useMemo(() => {
    return allPredictions.filter((p) => {
      // Relevance filter: if hideIrrelevant is true, skip items with no seasonal affinity
      if (hideIrrelevant && !p.isRelevant) {
        return false;
      }

      const matchesCat = categoryFilter === 'ALL' || p.product.category === categoryFilter;
      const matchesSearch =
        p.product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.product.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.product.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [allPredictions, hideIrrelevant, categoryFilter, searchQuery]);

  // Aggregate metrics
  const relevantItems = allPredictions.filter((p) => p.isRelevant);
  const surgeItems = filteredPredictions.filter((p) => p.isHighSurge || p.stockDeficit > 0);
  const totalDeficitUnits = filteredPredictions.reduce((sum, p) => sum + p.stockDeficit, 0);
  const totalReorderCost = filteredPredictions
    .filter((p) => p.actionRequired === 'order_now')
    .reduce((sum, p) => sum + p.reorderQuantity * p.product.purchasePrice, 0);
  const clearanceItems = filteredPredictions.filter((p) => p.actionRequired === 'apply_markdown' || p.isSlumpRisk);
  const salvageableValue = clearanceItems.reduce((sum, p) => sum + p.currentStock * p.product.sellingPrice, 0);

  // Multi-Day Time-Series Chart Data
  const curveData = useMemo(() => {
    return SeasonalFestivalService.generateFestivalSalesCurve(35, activeFestival, 21);
  }, [activeFestival]);

  // 1-Click Single Product PO Reorder
  const handleSingleOrder = (pred: SeasonalProductPrediction) => {
    const supplier = suppliers.find((s) => s.id === pred.product.supplierId) || suppliers[0];
    const orderCost = pred.reorderQuantity * pred.product.purchasePrice;

    createPurchaseOrder(
      supplier.id,
      [
        {
          productId: pred.product.id,
          productName: pred.product.name,
          sku: pred.product.sku,
          quantity: pred.reorderQuantity,
          unitCost: pred.product.purchasePrice,
          totalCost: orderCost,
        },
      ],
      `Auto-generated Festive Reorder for ${activeFestival.name} (${pred.suggestedPacksToOrder} packs of ${pred.product.packSize})`,
      false
    );

    showToast(
      `Draft PO generated for ${pred.product.name}: ${pred.reorderQuantity} units (₹${orderCost.toLocaleString('en-IN')})`,
      'success'
    );
  };

  // 1-Click Bulk PO Generation for All Deficit Items
  const handleBulkReorder = () => {
    const deficitItems = filteredPredictions.filter((p) => p.actionRequired === 'order_now' && p.reorderQuantity > 0);
    if (deficitItems.length === 0) {
      showToast('All festive inventory is already fully stocked. No PO required!', 'info');
      return;
    }

    const items = SeasonalFestivalService.generateFestivalPOItems(deficitItems);
    const totalCost = items.reduce((sum, i) => sum + i.totalCost, 0);
    const primarySupplier = suppliers[0];

    createPurchaseOrder(
      primarySupplier?.id || 'sup-1',
      items,
      `Bulk Seasonal Replenishment for ${activeFestival.name} (${items.length} SKUs, ₹${totalCost.toLocaleString('en-IN')})`,
      false
    );

    showToast(
      `Festive PO created for ${items.length} SKUs totaling ₹${totalCost.toLocaleString('en-IN')}! Review in Suppliers tab.`,
      'success'
    );
  };

  // 1-Click Clearance Markdown
  const handleApplyClearanceMarkdown = (pred: SeasonalProductPrediction) => {
    const discount = pred.recommendedMarkdownPercent || 30;
    applyMarkdownDirectly(pred.product.id, discount);
    showToast(
      `Applied ${discount}% post-festival clearance discount on ${pred.product.name}!`,
      'success'
    );
  };

  // Categories present in predictions
  const categories = useMemo(() => {
    const set = new Set<string>();
    filteredPredictions.forEach((p) => set.add(p.product.category));
    return ['ALL', ...Array.from(set)];
  }, [filteredPredictions]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', color: 'var(--ink)' }}>
      {/* 1. AUTO-DETECTED RADAR BANNER (No manual clicks needed) */}
      <div
        className="neo-card"
        style={{
          padding: '24px',
          background: 'linear-gradient(135deg, #fefce8 0%, #ffffff 50%, #fff7ed 100%)',
          border: '2.5px solid var(--ink)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-neo-md)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ flex: '1 1 500px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 10px',
                  background: '#16a34a',
                  color: '#ffffff',
                  border: '1.5px solid var(--ink)',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.725rem',
                  fontWeight: 900,
                  textTransform: 'uppercase',
                }}
              >
                <Radio size={12} />
                <span>Auto-detected radar active</span>
              </div>

              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 10px',
                  background: '#fef08a',
                  border: '1.5px solid var(--ink)',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.725rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                }}
              >
                <span>{renderSeasonIcon(activeSeason.id)}</span>
                <span>{activeSeason.name} • {activeSeason.months}</span>
              </div>

              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink-secondary)' }}>
                Calendar: {autoContext.formattedDate}
              </span>
            </div>

            <h2 style={{ fontFamily: 'var(--display)', fontSize: '1.6rem', fontWeight: 900, margin: 0, textTransform: 'uppercase', letterSpacing: '-0.02em', color: 'var(--ink)' }}>
              Auto-Detected Event: {activeFestival.name}
            </h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '6px', flexWrap: 'wrap' }}>
              <span className="badge badge-amber font-mono" style={{ fontSize: '0.75rem', fontWeight: 900 }}>
                {autoContext.daysRemaining > 0 ? `${autoContext.daysRemaining} Days Away` : 'Active Festival Window'}
              </span>
              <span className="badge badge-emerald font-mono" style={{ fontSize: '0.75rem', fontWeight: 900 }}>
                +{Math.round((activeFestival.expectedSurgeMultiplier - 1) * 100)}% Surge Multiplier
              </span>
              <span style={{ fontSize: '0.75rem', color: '#166534', fontWeight: 800 }}>
                Auto-loaded for shopkeeper: Zero manual festival selection required.
              </span>
            </div>

            <p style={{ margin: '8px 0 0', fontSize: '0.825rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
              {autoContext.detectionReason}
            </p>
          </div>

          {/* Quick Simulation Mode & Horizon Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setPhaseOverride(phaseOverride === 'upcoming' ? 'post_festival_slump' : 'upcoming')}
                className="btn btn-secondary btn-sm"
                style={{
                  padding: '6px 12px',
                  fontSize: '0.75rem',
                  fontWeight: 900,
                  border: '1.5px solid var(--ink)',
                  background: phaseOverride === 'upcoming' ? '#0f172a' : '#dc2626',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {phaseOverride === 'upcoming' ? (
                  <>
                    <ArrowUpRight size={14} />
                    <span>Mode: Pre-Festive Surge</span>
                  </>
                ) : (
                  <>
                    <ArrowDownRight size={14} />
                    <span>Mode: Post-Festive Slump</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowManualFestivalPicker(!showManualFestivalPicker)}
                className="btn btn-secondary btn-sm"
                style={{
                  padding: '6px 12px',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  border: '1.5px solid var(--ink)',
                  background: showManualFestivalPicker ? '#f1f5f9' : '#ffffff',
                }}
              >
                <Calendar size={14} />
                <span>{showManualFestivalPicker ? 'Hide Calendar' : 'Annual Horizons'}</span>
              </button>
            </div>

            <div style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
              Showing demand requirements for <strong>{activeFestival.name}</strong>
            </div>
          </div>
        </div>

        {/* Collapsible Annual Festive Calendar (Optional override for forward planning) */}
        {showManualFestivalPicker && (
          <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1.5px dashed var(--hairline)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '0.725rem', fontWeight: 900, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
                Annual Indian Festive Calendar (Click to inspect other horizons):
              </span>
              <button
                type="button"
                onClick={() => {
                  if (autoContext?.primaryFestival?.id) setSelectedFestivalId(autoContext.primaryFestival.id);
                  if (autoContext?.detectedSeason?.id) setSelectedSeasonId(autoContext.detectedSeason.id);
                  setShowManualFestivalPicker(false);
                  showToast('Reset to auto-detected festival window!', 'info');
                }}
                style={{ background: 'none', border: 'none', fontSize: '0.7rem', color: '#0284c7', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}
              >
                Reset to Auto-Detected ({autoContext?.primaryFestival?.name || 'Upcoming Festival'})
              </button>
            </div>
            <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '6px' }}>
              {festivals.map((fest) => {
                const isSelected = fest.id === selectedFestivalId;
                const isAuto = fest.id === autoContext?.primaryFestival?.id;
                return (
                  <button
                    key={fest.id}
                    type="button"
                    onClick={() => {
                      setSelectedFestivalId(fest.id);
                    }}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1.5px solid var(--ink)',
                      background: isSelected ? '#ca8a04' : '#ffffff',
                      color: isSelected ? '#ffffff' : '#0f172a',
                      fontWeight: 800,
                      fontSize: '0.75rem',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <span>{fest.name}</span>
                    {isAuto && (
                      <span style={{ fontSize: '0.6rem', padding: '1px 5px', borderRadius: '4px', background: isSelected ? '#ffffff' : '#16a34a', color: isSelected ? '#ca8a04' : '#ffffff', fontWeight: 900 }}>
                        AUTO
                      </span>
                    )}
                    <span style={{ fontSize: '0.65rem', opacity: 0.8 }}>
                      +{Math.round((fest.expectedSurgeMultiplier - 1) * 100)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2. RELEVANCE & INTELLIGENT FILTER BAR */}
      <div
        className="neo-card"
        style={{
          padding: '16px 20px',
          background: 'var(--paper-elevated)',
          border: '2px solid var(--ink)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-neo-xs)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        {/* Left: Hide Irrelevant Commodities Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              background: hideIrrelevant ? '#ecfdf5' : '#f8fafc',
              border: hideIrrelevant ? '2px solid #059669' : '1.5px solid var(--ink)',
              borderRadius: 'var(--radius-sm)',
              cursor: 'pointer',
              fontWeight: 900,
              fontSize: '0.8rem',
              color: hideIrrelevant ? '#065f46' : 'var(--ink)',
              transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
            }}
          >
            <input
              type="checkbox"
              checked={hideIrrelevant}
              onChange={(e) => setHideIrrelevant(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: '#059669', cursor: 'pointer' }}
            />
            <span>
              {hideIrrelevant
                ? `Showing Only ${filteredPredictions.length} Festival & Seasonal Impacted SKUs`
                : `Showing All ${allPredictions.length} SKUs (Including Irrelevant Items)`}
            </span>
          </label>

          <span style={{ fontSize: '0.725rem', color: 'var(--ink-muted)' }}>
            {hideIrrelevant
              ? 'Non-seasonal items (e.g. toilet cleaner, bath soap, everyday staples) are filtered out.'
              : 'Irrelevant everyday items are marked with baseline 1.0x velocity.'}
          </span>
        </div>

        {/* Right: Search and Category filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <input
            type="text"
            placeholder="Search festive products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field"
            style={{ padding: '6px 12px', fontSize: '0.8rem', width: '200px' }}
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input-field"
            style={{ padding: '6px 12px', fontSize: '0.8rem', fontWeight: 800 }}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. KPI CARDS GRID */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        {/* Card 1: Festive Demand Multiplier */}
        <div className="neo-card" style={{ padding: '18px', background: 'var(--paper-elevated)', border: '2px solid var(--ink)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-neo-xs)' }}>
          <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 800 }}>
            Peak Demand Multiplier
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px' }}>
            <span className="font-mono" style={{ fontFamily: 'var(--display)', fontSize: '1.9rem', fontWeight: 900, color: '#ca8a04' }}>
              {activeFestival.expectedSurgeMultiplier}x
            </span>
            <span className="badge badge-amber font-mono" style={{ fontSize: '0.675rem' }}>
              +{Math.round((activeFestival.expectedSurgeMultiplier - 1) * 100)}% Surge
            </span>
          </div>
          <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
            Expected velocity spike across {relevantItems.length} seasonal SKUs
          </div>
        </div>

        {/* Card 2: Stock Deficit / Replenishment Needed */}
        <div className="neo-card" style={{ padding: '18px', background: 'var(--paper-elevated)', border: '2px solid var(--ink)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-neo-xs)' }}>
          <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 800 }}>
            Festive Deficit Buffer
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px' }}>
            <span className="font-mono" style={{ fontFamily: 'var(--display)', fontSize: '1.9rem', fontWeight: 900, color: totalDeficitUnits > 0 ? '#dc2626' : '#16a34a' }}>
              {totalDeficitUnits} Units
            </span>
            <span className={`badge ${totalDeficitUnits > 0 ? 'badge-rose' : 'badge-emerald'} font-mono`} style={{ fontSize: '0.675rem' }}>
              {totalDeficitUnits > 0 ? 'Stock Shortage' : 'Adequate'}
            </span>
          </div>
          <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
            Buffer units required to satisfy {activeFestival.name} rush
          </div>
        </div>

        {/* Card 3: Estimated Reorder Investment */}
        <div className="neo-card" style={{ padding: '18px', background: 'var(--paper-elevated)', border: '2px solid var(--ink)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-neo-xs)' }}>
          <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 800 }}>
            Est. Replenishment Capital
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px' }}>
            <span className="font-mono" style={{ fontFamily: 'var(--display)', fontSize: '1.9rem', fontWeight: 900, color: 'var(--ink)' }}>
              ₹{totalReorderCost.toLocaleString('en-IN')}
            </span>
          </div>
          <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
            Supplier PO cost to prevent festive stockouts
          </div>
        </div>

        {/* Card 4: Post-Festival Clearance Risk */}
        <div className="neo-card" style={{ padding: '18px', background: 'var(--paper-elevated)', border: '2px solid var(--ink)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-neo-xs)' }}>
          <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 800 }}>
            Post-Festive Clearance Exposure
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px' }}>
            <span className="font-mono" style={{ fontFamily: 'var(--display)', fontSize: '1.9rem', fontWeight: 900, color: clearanceItems.length > 0 ? '#ea580c' : '#16a34a' }}>
              ₹{salvageableValue.toLocaleString('en-IN')}
            </span>
            <span className="badge badge-amber font-mono" style={{ fontSize: '0.675rem' }}>
              {clearanceItems.length} SKUs
            </span>
          </div>
          <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
            Immediate FEFO markdown candidate value
          </div>
        </div>
      </div>

      {/* 4. MULTI-DAY TIME-SERIES PROJECTION CHART */}
      <div
        className="neo-card"
        style={{
          background: 'var(--paper-elevated)',
          border: '2px solid var(--ink)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-neo-sm)',
          padding: '24px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <TrendingUp size={18} color="#ca8a04" />
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, textTransform: 'uppercase' }}>
                AI Demand Velocity Curve: {activeFestival.name}
              </h3>
            </div>
            <p style={{ margin: '3px 0 0', fontSize: '0.775rem', color: 'var(--ink-muted)' }}>
              35-day predictive trajectory: -14 days ramp-up, peak festival surge (+{Math.round((activeFestival.expectedSurgeMultiplier - 1) * 100)}%), and post-festival slump
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.75rem', fontWeight: 800 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <div style={{ width: '12px', height: '12px', background: '#ca8a04', borderRadius: '3px' }} />
              <span>AI Projected Festive Velocity</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <div style={{ width: '12px', height: '2px', background: '#94a3b8' }} />
              <span>Baseline Sales Velocity</span>
            </div>
          </div>
        </div>

        <div style={{ width: '100%', height: '260px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={curveData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorFestive" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ca8a04" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#ca8a04" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="dayLabel" tick={{ fontSize: 10, fontWeight: 700 }} />
              <YAxis tick={{ fontSize: 10, fontWeight: 700 }} />
              <Tooltip
                formatter={(value: any, name: any) => [`${value} units / day`, name]}
                contentStyle={{
                  background: '#ffffff',
                  border: '1.5px solid var(--ink)',
                  borderRadius: '8px',
                  fontWeight: 700,
                  boxShadow: 'var(--shadow-neo-xs)',
                }}
              />
              <Area
                type="monotone"
                dataKey="baselineDemand"
                stroke="#94a3b8"
                strokeWidth={2}
                strokeDasharray="4 4"
                fill="transparent"
                name="Baseline Demand"
              />
              <Area
                type="monotone"
                dataKey="predictedDemand"
                stroke="#ca8a04"
                strokeWidth={3}
                fill="url(#colorFestive)"
                name="AI Festive Demand"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 5. MAIN DEMAND PREDICTION TABLE (Trained, Relevant Products Only) */}
      <div
        className="neo-card"
        style={{
          background: 'var(--paper-elevated)',
          border: '2px solid var(--ink)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-neo-sm)',
          padding: '24px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 900, textTransform: 'uppercase' }}>
              {phaseOverride === 'post_festival_slump'
                ? 'Post-Festival Clearance & FEFO Markdowns'
                : `AI Replenishment Plan: ${activeFestival.name}`}
            </h3>
            <p style={{ margin: '3px 0 0', fontSize: '0.775rem', color: 'var(--ink-muted)' }}>
              {phaseOverride === 'post_festival_slump'
                ? 'Liquidate seasonal gift packs and near-expiry items to prevent capital write-offs'
                : `Displaying ${filteredPredictions.length} high-impact SKUs categorized by retail festive relevance.`}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {/* Bulk PO Action if Pre-Festive */}
            {phaseOverride === 'upcoming' && (
              <button
                type="button"
                onClick={handleBulkReorder}
                className="btn btn-primary"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', fontSize: '0.8rem', fontWeight: 900 }}
              >
                <Plus size={16} />
                <span>Bulk Generate Festive PO ({filteredPredictions.filter(p => p.stockDeficit > 0).length} SKUs)</span>
              </button>
            )}
          </div>
        </div>

        {/* Prediction Items Table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ background: 'var(--paper-container)', borderBottom: '2px solid var(--ink)', textTransform: 'uppercase', fontSize: '0.725rem' }}>
                <th style={{ padding: '12px 14px', fontWeight: 900 }}>Product & SKU</th>
                <th style={{ padding: '12px 14px', fontWeight: 900, textAlign: 'center' }}>Relevance</th>
                <th style={{ padding: '12px 14px', fontWeight: 900, textAlign: 'center' }}>Current Stock</th>
                <th style={{ padding: '12px 14px', fontWeight: 900, textAlign: 'center' }}>Daily Velocity</th>
                <th style={{ padding: '12px 14px', fontWeight: 900, textAlign: 'center' }}>Festive Lift</th>
                <th style={{ padding: '12px 14px', fontWeight: 900, textAlign: 'center' }}>
                  {phaseOverride === 'post_festival_slump' ? 'Slump Velocity' : 'Recommended Buffer'}
                </th>
                <th style={{ padding: '12px 14px', fontWeight: 900, textAlign: 'center' }}>Deficit / Risk</th>
                <th style={{ padding: '12px 14px', fontWeight: 900, textAlign: 'right' }}>Recommended Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredPredictions.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: '36px', textAlign: 'center', color: 'var(--ink-muted)', fontWeight: 600 }}>
                    No products matching current filter criteria.
                  </td>
                </tr>
              ) : (
                filteredPredictions.map((pred) => {
                  const isShortage = pred.stockDeficit > 0 && phaseOverride === 'upcoming';
                  const isSlumpClearance = pred.actionRequired === 'apply_markdown';

                  return (
                    <tr key={pred.product.id} style={{ borderBottom: '1px solid var(--hairline)' }}>
                      {/* Product */}
                      <td style={{ padding: '12px 14px', maxWidth: '280px' }}>
                        <div style={{ fontWeight: 800, color: 'var(--ink)' }}>{pred.product.name}</div>
                        <div style={{ fontSize: '0.725rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                          SKU: <span className="font-mono">{pred.product.sku}</span> • {pred.product.category}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#047857', marginTop: '3px', lineHeight: 1.3 }}>
                          {pred.rationale}
                        </div>
                      </td>

                      {/* Relevance Badge */}
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        {pred.relevanceLevel === 'CRITICAL' ? (
                          <span className="badge badge-amber font-mono" style={{ fontSize: '0.65rem', fontWeight: 900 }}>
                            CRITICAL
                          </span>
                        ) : pred.relevanceLevel === 'HIGH' ? (
                          <span className="badge badge-emerald font-mono" style={{ fontSize: '0.65rem', fontWeight: 800 }}>
                            HIGH
                          </span>
                        ) : pred.relevanceLevel === 'MODERATE' ? (
                          <span className="badge badge-cyan font-mono" style={{ fontSize: '0.65rem', fontWeight: 700 }}>
                            MODERATE
                          </span>
                        ) : (
                          <span className="badge badge-secondary font-mono" style={{ fontSize: '0.65rem' }}>
                            STANDARD
                          </span>
                        )}
                      </td>

                      {/* Current Stock */}
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        <span className="font-mono" style={{ fontWeight: 800, fontSize: '0.9rem' }}>
                          {pred.currentStock} {pred.product.unit}
                        </span>
                      </td>

                      {/* Baseline Sales */}
                      <td style={{ padding: '12px 14px', textAlign: 'center', color: 'var(--ink-muted)' }}>
                        <span className="font-mono">{pred.baselineDailySales} / day</span>
                      </td>

                      {/* Festive Multiplier */}
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        <span
                          className={`badge font-mono ${
                            pred.predictedDemandMultiplier > 1.5
                              ? 'badge-amber'
                              : pred.predictedDemandMultiplier < 1
                              ? 'badge-rose'
                              : 'badge-cyan'
                          }`}
                          style={{ fontWeight: 800 }}
                        >
                          {pred.predictedDemandMultiplier > 1 ? '+' : ''}
                          {Math.round((pred.predictedDemandMultiplier - 1) * 100)}%
                        </span>
                      </td>

                      {/* Recommended Buffer or Slump Target */}
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        <div style={{ fontWeight: 800 }} className="font-mono">
                          {phaseOverride === 'post_festival_slump'
                            ? `${pred.predictedFestivalDailyDemand} / day`
                            : `${pred.recommendedStockLevel} ${pred.product.unit}`}
                        </div>
                      </td>

                      {/* Deficit / Risk */}
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        {isShortage ? (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                            <span className="badge badge-rose font-mono" style={{ fontWeight: 800 }}>
                              Short: {pred.stockDeficit} {pred.product.unit}
                            </span>
                            <span style={{ fontSize: '0.68rem', color: '#dc2626', fontWeight: 700 }}>
                              {pred.daysUntilStockout <= 2 ? 'Out in 2 days' : `${pred.daysUntilStockout}d stock`}
                            </span>
                          </div>
                        ) : isSlumpClearance ? (
                          <span className="badge badge-amber font-mono" style={{ fontWeight: 800 }}>
                            Clearance Slump
                          </span>
                        ) : (
                          <span className="badge badge-emerald font-mono" style={{ fontWeight: 800 }}>
                            Fully Stocked
                          </span>
                        )}
                      </td>

                      {/* Action */}
                      <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                        {pred.actionRequired === 'order_now' ? (
                          <button
                            type="button"
                            onClick={() => handleSingleOrder(pred)}
                            className="btn btn-primary btn-sm"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '0.75rem',
                              fontWeight: 900,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <Truck size={14} />
                            <span>Order {pred.reorderQuantity} ({pred.suggestedPacksToOrder}p)</span>
                          </button>
                        ) : pred.actionRequired === 'apply_markdown' ? (
                          <button
                            type="button"
                            onClick={() => handleApplyClearanceMarkdown(pred)}
                            className="btn btn-secondary btn-sm"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              color: '#dc2626',
                              borderColor: '#dc2626',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <Percent size={14} />
                            <span>Apply {pred.recommendedMarkdownPercent || 30}% Off</span>
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--emerald-dark)', fontWeight: 500 }}>
                            In inventory
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
