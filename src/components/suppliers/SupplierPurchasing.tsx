import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PurchaseOrder } from '../../types';
import { InventorySupplierBentoGrid } from '../inventory/InventorySupplierBentoGrid';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Mail,
  PackageCheck,
  Phone,
  Plus,
  ShieldCheck,
  Star,
  Truck,
  X,
} from 'lucide-react';

export const SupplierPurchasing: React.FC = () => {
  const {
    suppliers,
    purchaseOrders,
    approvePurchaseOrder,
    receiveGoodsForPO,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'orders' | 'suppliers'>('orders');
  const [selectedPOForReceive, setSelectedPOForReceive] = useState<PurchaseOrder | null>(null);
  const [receiveBatchNumber, setReceiveBatchNumber] = useState<string>('');
  const [receiveExpiryDate, setReceiveExpiryDate] = useState<string>('');
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const handleLaunchReceive = (po: PurchaseOrder) => {
    setSelectedPOForReceive(po);
    const dateStr = new Date();
    dateStr.setMonth(dateStr.getMonth() + 6);
    setReceiveExpiryDate(dateStr.toISOString().split('T')[0]);
    setReceiveBatchNumber(`BAT-${po.poNumber.slice(-4)}-${Date.now().toString().slice(-3)}`);
  };

  const handleConfirmReceive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPOForReceive) return;

    const receivedItems = selectedPOForReceive.items.map((item) => ({
      productId: item.productId,
      receivedQty: item.quantity,
      batchNumber: receiveBatchNumber || `BAT-${Date.now().toString().slice(-4)}`,
      expiryDate: receiveExpiryDate,
    }));

    receiveGoodsForPO(selectedPOForReceive.id, receivedItems);
    setSuccessBanner(`Goods successfully received for ${selectedPOForReceive.poNumber}. Stock & FEFO Batches updated!`);
    setSelectedPOForReceive(null);
    setTimeout(() => setSuccessBanner(null), 3000);
  };

  const getPOStatusBadge = (status: PurchaseOrder['status']) => {
    switch (status) {
      case 'draft':
        return <span className="badge badge-secondary">Draft</span>;
      case 'ordered':
        return <span className="badge badge-cyan">Ordered (In Transit)</span>;
      case 'partially_received':
        return <span className="badge badge-purple">Partial Delivery</span>;
      case 'completed':
        return <span className="badge badge-emerald">Goods Received</span>;
      case 'cancelled':
        return <span className="badge badge-rose">Cancelled</span>;
    }
  };

  return (
    <div style={{ padding: '0 24px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(159, 213, 247, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--ink)',
                border: '1px solid var(--nav-line)',
              }}
            >
              <Truck size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: 'var(--ink)' }}>
                Supplier Purchasing & Restock Orders
              </h2>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                Manage wholesale suppliers, purchase orders, and inward inventory delivery
              </p>
            </div>
          </div>
        </div>

        {/* Tab Toggle */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`btn btn-sm ${activeTab === 'orders' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <FileText size={14} /> Purchase Orders ({purchaseOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('suppliers')}
            className={`btn btn-sm ${activeTab === 'suppliers' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Building2 size={14} /> Suppliers Directory ({suppliers.length})
          </button>
        </div>
      </div>

      {/* Modular Bento Grid: Supplier & Lead Time Intelligence */}
      <InventorySupplierBentoGrid />

      {successBanner && (
        <div
          style={{
            padding: '12px 18px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--emerald-light)',
            color: 'var(--emerald-dark)',
            border: '1.5px solid var(--emerald)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '0.875rem',
            fontWeight: 700,
          }}
        >
          <CheckCircle2 size={18} />
          <span>{successBanner}</span>
        </div>
      )}

      {/* ORDERS VIEW */}
      {activeTab === 'orders' ? (
        <div className="neo-card" style={{ overflow: 'hidden', background: 'var(--paper, #ffffff)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ background: '#f7f6f2', borderBottom: '1px solid var(--nav-line)', textAlign: 'left', color: 'var(--ink-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                <th style={{ padding: '14px 18px', fontWeight: 700 }}>PO Number</th>
                <th style={{ padding: '14px 18px', fontWeight: 700 }}>Supplier</th>
                <th style={{ padding: '14px 18px', fontWeight: 700 }}>Items & Quantity</th>
                <th style={{ padding: '14px 18px', textAlign: 'center', fontWeight: 700 }}>Dates</th>
                <th style={{ padding: '14px 18px', textAlign: 'right', fontWeight: 700 }}>Total Amount</th>
                <th style={{ padding: '14px 18px', textAlign: 'center', fontWeight: 700 }}>Status</th>
                <th style={{ padding: '14px 18px', textAlign: 'right', fontWeight: 700 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {purchaseOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '48px 24px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                      <div
                        style={{
                          width: '56px',
                          height: '56px',
                          borderRadius: '50%',
                          background: 'var(--canvas)',
                          border: '1.5px solid var(--ink)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginBottom: '12px',
                          boxShadow: 'var(--shadow-neo-xs)',
                        }}
                      >
                        <Truck size={26} color="var(--ink-secondary)" />
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--ink)' }}>
                        No Purchase Orders Found
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
                        Create a new purchase order or use AI Insights to replenish stock.
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                purchaseOrders.map((po) => {
                  const isDraft = po.status === 'draft';
                  const isOrdered = po.status === 'ordered' || po.status === 'partially_received';

                  return (
                    <tr key={po.id} style={{ borderBottom: '1px solid var(--nav-line)' }}>
                      <td style={{ padding: '14px 18px' }} className="font-mono">
                        <div style={{ fontWeight: 800, color: 'var(--ink)' }}>{po.poNumber}</div>
                      </td>
                      <td style={{ padding: '14px 18px' }}>
                        <div style={{ fontWeight: 700, color: 'var(--ink)' }}>{po.supplierName}</div>
                        {po.notes && <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)' }}>{po.notes}</div>}
                      </td>
                      <td style={{ padding: '14px 18px' }}>
                        {po.items.map((item, idx) => (
                          <div key={idx} style={{ fontSize: '0.8rem', color: 'var(--ink)' }}>
                            <strong>{item.quantity} units</strong> • {item.productName}
                          </div>
                        ))}
                      </td>
                      <td style={{ padding: '14px 18px', textAlign: 'center', fontSize: '0.75rem' }}>
                        <div style={{ fontWeight: 600 }}>Ordered: {po.orderDate}</div>
                        <div style={{ color: 'var(--ink-secondary)' }}>Due: {po.expectedDeliveryDate}</div>
                      </td>
                      <td style={{ padding: '14px 18px', textAlign: 'right', fontWeight: 800, color: 'var(--ink)' }} className="font-mono">
                        ₹{po.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: '14px 18px', textAlign: 'center' }}>
                        {getPOStatusBadge(po.status)}
                      </td>
                      <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                        {isDraft ? (
                          <button
                            type="button"
                            onClick={() => approvePurchaseOrder(po.id)}
                            className="btn btn-emerald btn-sm"
                            title="Confirm and mark purchase order as placed"
                          >
                            <ShieldCheck size={14} /> Place Order
                          </button>
                        ) : isOrdered ? (
                          <button
                            type="button"
                            onClick={() => handleLaunchReceive(po)}
                            className="btn btn-primary btn-sm"
                            title="Receive delivered goods and record batch"
                          >
                            <PackageCheck size={14} /> Receive Goods
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>Completed</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* SUPPLIERS DIRECTORY VIEW */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
          {suppliers.map((s) => (
            <div key={s.id} className="neo-card" style={{ padding: '20px', background: 'var(--paper, #ffffff)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--ink)', fontFamily: 'var(--display)' }}>
                    {s.name}
                  </h4>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#b45309', fontSize: '0.8rem', fontWeight: 800 }}>
                    <Star size={14} fill="#f59e0b" color="#f59e0b" /> {s.rating}
                  </div>
                </div>

                <div style={{ marginTop: '12px', fontSize: '0.8rem', color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Phone size={14} color="var(--ink)" /> {s.contactPerson} ({s.phone})
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Mail size={14} color="var(--ink)" /> {s.email}
                  </div>
                  <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                    GSTIN: {s.gstin}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '16px', borderTop: '1px solid var(--nav-line)', paddingTop: '12px' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                  <strong>Payment Terms:</strong> {s.paymentTerms} • <strong>Lead Time:</strong> {s.averageLeadTimeDays} days
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* RECEIVE GOODS MODAL */}
      {selectedPOForReceive && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '520px', background: 'var(--paper-elevated)', borderRadius: 'var(--radius-lg)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--nav-line)' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, textTransform: 'uppercase' }}>
                  Receive Goods Inward
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--nav-muted)' }}>
                  {selectedPOForReceive.poNumber} • {selectedPOForReceive.supplierName}
                </p>
              </div>
              <button onClick={() => setSelectedPOForReceive(null)} className="btn btn-secondary btn-sm" style={{ padding: '6px' }}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmReceive} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ backgroundColor: 'var(--paper-container)', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--hairline)' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-muted)', marginBottom: '6px', textTransform: 'uppercase' }}>
                  Items Being Received:
                </div>
                {selectedPOForReceive.items.map((item, idx) => (
                  <div key={idx} style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--ink)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{item.productName}</span>
                    <span>{item.quantity} units</span>
                  </div>
                ))}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink)', marginBottom: '4px' }}>
                  Manufacturer Lot / Batch Number:
                </label>
                <input
                  type="text"
                  value={receiveBatchNumber}
                  onChange={(e) => setReceiveBatchNumber(e.target.value)}
                  placeholder="e.g. BAT-2026-0812"
                  className="input-field font-mono"
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink)', marginBottom: '4px' }}>
                  Expiry Date (FEFO Tracking):
                </label>
                <input
                  type="date"
                  value={receiveExpiryDate}
                  onChange={(e) => setReceiveExpiryDate(e.target.value)}
                  className="input-field font-mono"
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary btn-lg" style={{ marginTop: '8px' }}>
                <PackageCheck size={16} /> Confirm Receipt & Update Inventory
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
