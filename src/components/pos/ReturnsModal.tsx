import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { RefundItem } from '../../types';
import { AlertCircle, CheckCircle2, RotateCcw, Search, X } from 'lucide-react';

interface ReturnsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReturnsModal: React.FC<ReturnsModalProps> = ({ isOpen, onClose }) => {
  const { transactions, processRefund, showToast } = useApp();
  const [searchInv, setSearchInv] = useState('');
  const [selectedTx, setSelectedTx] = useState<(typeof transactions)[0] | null>(null);
  const [returnItems, setReturnItems] = useState<{ [productId: string]: { qty: number; reason: string; restock: boolean } }>({});
  const [refundMethod, setRefundMethod] = useState<'cash' | 'upi' | 'store_credit'>('cash');
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const found = transactions.find(
      (t) => t.invoiceNumber.toLowerCase() === searchInv.trim().toLowerCase()
    );
    if (found) {
      setSelectedTx(found);
      setRefundMethod(found.payment.method === 'upi' ? 'upi' : 'cash');
      const initial: typeof returnItems = {};
      found.items.forEach((item) => {
        initial[item.product.id] = { qty: 0, reason: 'Customer changed mind', restock: true };
      });
      setReturnItems(initial);
    } else {
      showToast(`Invoice "${searchInv}" not found in transaction history.`, 'warning');
    }
  };

  const handleQtyChange = (productId: string, val: number, maxQty: number) => {
    const clamped = Math.max(0, Math.min(maxQty, val));
    setReturnItems((prev) => ({
      ...prev,
      [productId]: { ...prev[productId], qty: clamped },
    }));
  };

  const handleReasonChange = (productId: string, reason: string) => {
    setReturnItems((prev) => ({
      ...prev,
      [productId]: { ...prev[productId], reason },
    }));
  };

  const handleRestockToggle = (productId: string, restock: boolean) => {
    setReturnItems((prev) => ({
      ...prev,
      [productId]: { ...prev[productId], restock },
    }));
  };

  // Calculate refund sum
  let totalRefundCalculated = 0;
  if (selectedTx) {
    selectedTx.items.forEach((item) => {
      const state = returnItems[item.product.id];
      if (state && state.qty > 0) {
        totalRefundCalculated += (item.totalAmount / item.quantity) * state.qty;
      }
    });
  }

  const handleExecuteRefund = () => {
    if (!selectedTx) return;

    const itemsToRefund: RefundItem[] = [];
    selectedTx.items.forEach((item) => {
      const state = returnItems[item.product.id];
      if (state && state.qty > 0) {
        itemsToRefund.push({
          productId: item.product.id,
          productName: item.product.name,
          quantity: state.qty,
          unitPrice: item.unitPrice,
          refundAmount: (item.totalAmount / item.quantity) * state.qty,
          reason: state.reason,
          restocked: state.restock,
        });
      }
    });

    if (itemsToRefund.length === 0) {
      showToast('Please specify at least 1 item quantity to refund.', 'warning');
      return;
    }

    // Direct Execution: Process refund immediately
    processRefund(selectedTx.invoiceNumber, itemsToRefund, `Customer return processed (${refundMethod.toUpperCase()})`);
    setSuccessNotice(`Refund of ₹${totalRefundCalculated.toFixed(2)} processed immediately via ${refundMethod.toUpperCase()}!`);
    showToast(`Refund of ₹${totalRefundCalculated.toFixed(2)} completed`, 'success');
    setTimeout(() => {
      setSuccessNotice(null);
      onClose();
    }, 2000);
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '680px', background: 'var(--paper-elevated)', borderRadius: 'var(--radius-lg)' }}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '18px 24px',
            borderBottom: '1px solid var(--nav-line)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: 'var(--ink)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
              }}
            >
              <RotateCcw size={18} color="#fde047" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, fontFamily: 'var(--display)' }}>
                Direct Returns & Customer Refunds
              </h2>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--nav-muted)' }}>
                Instant item return, automatic FEFO restocking, and customer refund disbursement
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn btn-secondary btn-sm" style={{ padding: '6px' }}>
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '20px 24px' }}>
          {successNotice ? (
            <div
              style={{
                padding: '24px',
                textAlign: 'center',
                background: 'var(--emerald-light)',
                border: '1.5px solid var(--emerald-dark)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--emerald-dark)',
              }}
            >
              <CheckCircle2 size={36} style={{ margin: '0 auto 8px auto', display: 'block' }} />
              <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>Return Processed Successfully</div>
              <p style={{ margin: '6px 0 0', fontSize: '0.85rem' }}>{successNotice}</p>
            </div>
          ) : (
            <>
              {/* Invoice Search Bar */}
              <form onSubmit={handleSearch} style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--nav-muted)' }} />
                  <input
                    type="text"
                    placeholder="Search Original Invoice Number (e.g. INV-2026-1001)..."
                    value={searchInv}
                    onChange={(e) => setSearchInv(e.target.value)}
                    className="input-field font-mono"
                    style={{ paddingLeft: '36px', width: '100%' }}
                    autoFocus
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Search size={15} /> Find Invoice
                </button>
              </form>

              {/* Selected Transaction Details */}
              {selectedTx && (
                <div
                  style={{
                    backgroundColor: 'var(--paper-container)',
                    border: '1.5px solid var(--ink)',
                    borderRadius: 'var(--radius-md)',
                    padding: '16px',
                    boxShadow: 'var(--shadow-neo-xs)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--nav-line)', paddingBottom: '12px', marginBottom: '14px' }}>
                    <div>
                      <div style={{ fontWeight: 800, color: 'var(--ink)' }}>{selectedTx.invoiceNumber}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                        Date: {new Date(selectedTx.date).toLocaleDateString()} | Customer: {selectedTx.customerName || 'Walk-in'}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="badge badge-emerald">{selectedTx.status.toUpperCase()}</div>
                      <div style={{ fontSize: '0.875rem', fontWeight: 800, color: 'var(--ink)', marginTop: '2px' }}>
                        Paid: ₹{selectedTx.grandTotal.toFixed(2)} ({selectedTx.payment.method.toUpperCase()})
                      </div>
                    </div>
                  </div>

                  {/* Return items selection table */}
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                    <thead>
                      <tr style={{ color: 'var(--ink-muted)', borderBottom: '1px solid var(--nav-line)', textAlign: 'left', fontSize: '0.725rem', textTransform: 'uppercase' }}>
                        <th style={{ padding: '8px 4px' }}>Item</th>
                        <th style={{ padding: '8px 4px', textAlign: 'center' }}>Billed Qty</th>
                        <th style={{ padding: '8px 4px', textAlign: 'center' }}>Return Qty</th>
                        <th style={{ padding: '8px 4px' }}>Reason</th>
                        <th style={{ padding: '8px 4px', textAlign: 'center' }}>Restock?</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedTx.items.map((item) => {
                        const currentItemState = returnItems[item.product.id] || { qty: 0, reason: '', restock: true };
                        return (
                          <tr key={item.product.id} style={{ borderBottom: '1px solid var(--nav-line)' }}>
                            <td style={{ padding: '10px 4px' }}>
                              <div style={{ fontWeight: 700, color: 'var(--ink)' }}>{item.product.name}</div>
                              <div style={{ fontSize: '0.7rem', color: 'var(--ink-secondary)' }}>Rate: ₹{item.unitPrice}</div>
                            </td>
                            <td style={{ padding: '10px 4px', textAlign: 'center', fontWeight: 600 }}>{item.quantity}</td>
                            <td style={{ padding: '10px 4px', textAlign: 'center' }}>
                              <input
                                type="number"
                                min="0"
                                max={item.quantity}
                                value={currentItemState.qty}
                                onChange={(e) => handleQtyChange(item.product.id, parseInt(e.target.value) || 0, item.quantity)}
                                className="input-field font-mono"
                                style={{ width: '55px', textAlign: 'center', padding: '4px' }}
                              />
                            </td>
                            <td style={{ padding: '10px 4px' }}>
                              <select
                                value={currentItemState.reason}
                                onChange={(e) => handleReasonChange(item.product.id, e.target.value)}
                                className="input-field select-field"
                                style={{ fontSize: '0.75rem', padding: '6px 24px 6px 8px' }}
                              >
                                <option value="Customer changed mind">Customer changed mind</option>
                                <option value="Damaged packaging">Damaged packaging</option>
                                <option value="Expired item">Expired item</option>
                                <option value="Wrong item billed">Wrong item billed</option>
                              </select>
                            </td>
                            <td style={{ padding: '10px 4px', textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                checked={currentItemState.restock}
                                onChange={(e) => handleRestockToggle(item.product.id, e.target.checked)}
                                style={{ cursor: 'pointer', accentColor: 'var(--ink)' }}
                                title="Add quantity back to store inventory"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* Refund Method & Action */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: '16px',
                      paddingTop: '14px',
                      borderTop: '1px solid var(--nav-line)',
                      flexWrap: 'wrap',
                      gap: '12px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Calculated Refund:</div>
                      <div style={{ fontSize: '1.3rem', fontWeight: 900, color: 'var(--red)', fontFamily: 'var(--display)' }}>
                        ₹{totalRefundCalculated.toFixed(2)}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink)' }}>Refund via:</span>
                      <select
                        value={refundMethod}
                        onChange={(e) => setRefundMethod(e.target.value as 'cash' | 'upi' | 'store_credit')}
                        className="input-field select-field"
                        style={{ fontSize: '0.8rem', padding: '6px 12px' }}
                      >
                        <option value="cash">Cash Out</option>
                        <option value="upi">UPI Refund</option>
                        <option value="store_credit">Store Credit</option>
                      </select>

                      <button
                        onClick={handleExecuteRefund}
                        disabled={totalRefundCalculated <= 0}
                        className="btn btn-primary btn-lg"
                        style={{
                          opacity: totalRefundCalculated <= 0 ? 0.5 : 1,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          background: '#10b981',
                          borderColor: 'var(--ink)',
                        }}
                      >
                        <RotateCcw size={16} />
                        Process Return Now
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
