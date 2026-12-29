import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ReorderRecommendation } from '../../types';
import {
  Building2,
  CheckCircle2,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';

export const SmartReorder: React.FC = () => {
  const {
    reorderRecommendations,
    createPurchaseOrderFromRecommendation,
    autoGenerateBulkPurchaseOrders,
    refreshSupplyChainData,
    ownerProfile,
  } = useApp();
  const [selectedRec, setSelectedRec] = useState<ReorderRecommendation | null>(null);
  const [customPacks, setCustomPacks] = useState<number>(0);
  const [poNotes, setPoNotes] = useState<string>('');
  const [filterRisk, setFilterRisk] = useState<string>('ALL');
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [isGeneratingBulk, setIsGeneratingBulk] = useState<boolean>(false);

  const filteredRecs = reorderRecommendations.filter((r) => {
    if (filterRisk === 'ALL') return true;
    return r.stockoutRisk === filterRisk;
  });

  const handleLaunchPOModal = (rec: ReorderRecommendation) => {
    setSelectedRec(rec);
    setCustomPacks(rec.recommendedPacks);
    setPoNotes(`Automated replenishment: Lead time ${rec.leadTimeDays}d, ROP ${rec.reorderPoint} units.`);
  };

  const handleConfirmPO = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRec) return;

    createPurchaseOrderFromRecommendation(
      {
        ...selectedRec,
        recommendedPacks: customPacks,
        recommendedUnitsRounded: customPacks * selectedRec.packSize,
        estimatedOrderCost: customPacks * selectedRec.packSize * selectedRec.product.purchasePrice,
      },
      poNotes
    );

    setSuccessBanner(`Purchase Order created for ${selectedRec.product.name} (${customPacks * selectedRec.packSize} units)!`);
    setSelectedRec(null);
    setTimeout(() => setSuccessBanner(null), 3000);
  };

  const handleAutonomousBulkPO = async () => {
    setIsGeneratingBulk(true);
    try {
      const res = await autoGenerateBulkPurchaseOrders();
      if (res.success && res.count > 0) {
        setSuccessBanner(`Autonomous AI generated ${res.count} Purchase Orders across suppliers in MongoDB! Items below ROP replenished.`);
      } else {
        setSuccessBanner(res.message || 'All inventory levels optimal. No reorders needed.');
      }
    } catch (err: any) {
      setSuccessBanner(`Error: ${err.message || 'Failed to generate bulk POs'}`);
    } finally {
      setIsGeneratingBulk(false);
      setTimeout(() => setSuccessBanner(null), 5000);
    }
  };

  const getRiskBadge = (risk: ReorderRecommendation['stockoutRisk']) => {
    switch (risk) {
      case 'CRITICAL':
        return <span className="badge badge-rose">CRITICAL STOCKOUT</span>;
      case 'WARNING':
        return <span className="badge badge-amber">REORDER TRIGGERED</span>;
      case 'HEALTHY':
        return <span className="badge badge-emerald">OPTIMAL</span>;
      case 'OVERSTOCKED':
        return <span className="badge badge-purple">OVERSTOCKED</span>;
    }
  };

  return (
    <div style={{ padding: '0 24px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Title & Mathematical Manifesto */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'var(--ink)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
              }}
            >
              <Sparkles size={18} />
            </div>
            <h2 style={{ fontFamily: 'var(--display)', fontSize: '1.4rem', fontWeight: 900, margin: 0, color: 'var(--ink)', textTransform: 'uppercase' }}>
              Autonomous Inventory & Reorder Intelligence
            </h2>
          </div>
          <p style={{ fontSize: '0.825rem', color: 'var(--nav-muted)', margin: '4px 0 0' }}>
            Calculates dynamic Reorder Points (ROP) using lead-time demand, statistical safety stock, and carton pack sizes
          </p>
        </div>

        {/* Formula Cheat Sheet Banner */}
        <div
          className="glass-panel"
          style={{
            padding: '10px 18px',
            fontSize: '0.775rem',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            background: 'var(--paper-elevated)',
            border: '1px solid var(--nav-line)',
          }}
        >
          <div>
            <span style={{ color: 'var(--nav-muted)' }}>Inventory Position: </span>
            <strong style={{ color: 'var(--ink)' }}>On-Hand + On-Order</strong>
          </div>
          <div style={{ width: '1px', height: '18px', background: 'var(--nav-line)' }} />
          <div>
            <span style={{ color: 'var(--nav-muted)' }}>ROP: </span>
            <strong className="font-mono" style={{ color: '#0284c7' }}>LTD + Safety Stock</strong>
          </div>
          <div style={{ width: '1px', height: '18px', background: 'var(--nav-line)' }} />
          <div>
            <span style={{ color: 'var(--nav-muted)' }}>Suggested Order: </span>
            <strong className="font-mono" style={{ color: '#047857' }}>Target - Position</strong>
          </div>
        </div>
      </div>

      {successBanner && (
        <div
          style={{
            padding: '12px 16px',
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            borderRadius: 'var(--radius-md)',
            color: '#047857',
            fontSize: '0.85rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <CheckCircle2 size={18} /> {successBanner}
        </div>
      )}

      {/* Filter Tabs and Autonomous Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Store Info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Building2 size={15} color="var(--ink-secondary)" />
            <span style={{ fontWeight: 800, color: 'var(--ink)', fontSize: '0.85rem' }}>{ownerProfile.shopName}</span>
          </div>

          <div style={{ width: '1px', height: '20px', background: 'var(--nav-line)' }} />

          {['ALL', 'CRITICAL', 'WARNING', 'HEALTHY', 'OVERSTOCKED'].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilterRisk(tab)}
              className={`btn btn-sm ${filterRisk === tab ? 'btn-primary' : 'btn-secondary'}`}
              style={{ borderRadius: 'var(--radius-full)' }}
            >
              {tab === 'ALL' ? 'All Inventory' : tab}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <button
            onClick={() => refreshSupplyChainData()}
            className="btn btn-secondary btn-sm"
            title="Refresh inventory & PO status from MongoDB"
          >
            <RefreshCw size={14} /> Refresh Data
          </button>

          <button
            id="btn-autonomous-bulk-po"
            onClick={handleAutonomousBulkPO}
            disabled={isGeneratingBulk}
            className="btn btn-primary btn-sm"
            style={{
              background: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
              color: '#ffffff',
              fontWeight: 800,
              boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Zap size={14} fill="#fff" />
            {isGeneratingBulk ? 'Compiling AI Orders...' : 'Autonomous Bulk PO Generation'}
            {reorderRecommendations.filter((r) => r.stockoutRisk === 'CRITICAL' || r.stockoutRisk === 'WARNING').length > 0 && (
              <span
                style={{
                  background: 'rgba(255, 255, 255, 0.25)',
                  padding: '1px 6px',
                  borderRadius: '10px',
                  fontSize: '0.7rem',
                  fontWeight: 900,
                }}
              >
                {reorderRecommendations.filter((r) => r.stockoutRisk === 'CRITICAL' || r.stockoutRisk === 'WARNING').length} Items
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Recommendations Table */}
      <div className="glass-panel" style={{ overflow: 'hidden', background: 'var(--paper-elevated)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ background: '#f7f6f2', borderBottom: '1px solid var(--nav-line)', textAlign: 'left', color: 'var(--ink)' }}>
              <th style={{ padding: '12px 16px', fontWeight: 700 }}>Product & Supplier</th>
              <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700 }}>Stock Position</th>
              <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700 }}>Daily Forecast</th>
              <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700 }}>Lead Time</th>
              <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700 }}>Safety Stock</th>
              <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700 }}>Reorder Point</th>
              <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700 }}>Risk Status</th>
              <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700 }}>Suggested Order</th>
              <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700 }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredRecs.map((rec) => {
              const isUrgent = rec.stockoutRisk === 'CRITICAL' || rec.stockoutRisk === 'WARNING';

              return (
                <tr
                  key={rec.productId}
                  style={{
                    borderBottom: '1px solid var(--nav-line)',
                    background: rec.stockoutRisk === 'CRITICAL' ? 'rgba(239, 93, 68, 0.04)' : undefined,
                  }}
                >
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 700, color: 'var(--ink)' }}>{rec.product.name}</div>
                    <div style={{ fontSize: '0.725rem', color: 'var(--nav-muted)' }}>
                      SKU: {rec.product.sku} | Pack Size: {rec.packSize} units/case
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    <div style={{ fontWeight: 800, color: rec.currentStock <= rec.reorderPoint ? '#c52a12' : 'var(--ink)' }} className="font-mono">
                      {rec.currentStock} on-hand
                    </div>
                    {rec.onOrderStock > 0 && (
                      <div style={{ fontSize: '0.7rem', color: '#0284c7', fontWeight: 600 }} className="font-mono">
                        +{rec.onOrderStock} on-order
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }} className="font-mono">
                    {rec.dailyForecast} /day
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }} className="font-mono">
                    {rec.leadTimeDays} days
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }} className="font-mono">
                    {rec.safetyStock} units
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    <span className="font-mono" style={{ fontWeight: 800, color: '#b45309' }}>
                      {rec.reorderPoint}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    {getRiskBadge(rec.stockoutRisk)}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    {rec.recommendedUnitsRounded > 0 ? (
                      <div>
                        <div style={{ fontWeight: 900, color: '#047857', fontSize: '1rem', fontFamily: 'var(--display)' }} className="font-mono">
                          {rec.recommendedUnitsRounded} units
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--nav-muted)' }}>
                          ({rec.recommendedPacks} cases • ₹{rec.estimatedOrderCost.toFixed(0)})
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--nav-muted)', fontSize: '0.8rem' }}>Stock Adequate</span>
                    )}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <button
                      onClick={() => handleLaunchPOModal(rec)}
                      className={`btn btn-sm ${isUrgent ? 'btn-primary' : 'btn-secondary'}`}
                    >
                      <ShoppingCart size={13} /> Create PO
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* CREATE PURCHASE ORDER MODAL */}
      {selectedRec && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '520px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--nav-line)',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, fontFamily: 'var(--display)', textTransform: 'uppercase' }}>
                  Review & Approve Purchase Order
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--nav-muted)' }}>
                  Advisory AI recommendation — Owner or Manager approval required
                </p>
              </div>
              <button onClick={() => setSelectedRec(null)} className="btn btn-secondary btn-sm" style={{ padding: '6px' }}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmPO} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ background: '#fcfbf8', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--nav-line)' }}>
                <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--ink)' }}>{selectedRec.product.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--nav-muted)' }}>
                  SKU: {selectedRec.product.sku} | Unit Cost: ₹{selectedRec.product.purchasePrice.toFixed(2)}
                </div>
                <div style={{ display: 'flex', gap: '12px', marginTop: '8px', fontSize: '0.775rem' }}>
                  <span>Current Stock: <strong>{selectedRec.currentStock}</strong></span>
                  <span>ROP: <strong>{selectedRec.reorderPoint}</strong></span>
                  <span>Safety Stock: <strong>{selectedRec.safetyStock}</strong></span>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--ink)', fontWeight: 600, marginBottom: '4px' }}>
                  Cases to Order ({selectedRec.packSize} units/case):
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <input
                    type="number"
                    min="1"
                    value={customPacks}
                    onChange={(e) => setCustomPacks(parseInt(e.target.value) || 1)}
                    className="input-field font-mono"
                    style={{ fontSize: '1.1rem', fontWeight: 700, width: '120px' }}
                  />
                  <div style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
                    = <strong>{customPacks * selectedRec.packSize}</strong> total units
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: '#f5f4ef', borderRadius: 'var(--radius-md)', border: '1px solid var(--nav-line)' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--nav-muted)', fontWeight: 600 }}>Total Order Valuation:</span>
                <span className="font-mono" style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--ink)' }}>
                  ₹{(customPacks * selectedRec.packSize * selectedRec.product.purchasePrice).toFixed(2)}
                </span>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--ink)', fontWeight: 600, marginBottom: '4px' }}>
                  Order Notes / Justification:
                </label>
                <textarea
                  value={poNotes}
                  onChange={(e) => setPoNotes(e.target.value)}
                  className="input-field"
                  rows={2}
                  style={{ resize: 'none' }}
                />
              </div>

              <button type="submit" className="btn btn-primary btn-lg" style={{ marginTop: '8px' }}>
                <CheckCircle2 size={18} /> Confirm & Dispatch Purchase Order
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
