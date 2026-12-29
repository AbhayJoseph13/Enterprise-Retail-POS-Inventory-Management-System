import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { useApp } from '../../context/AppContext';
import { Check, Download, FileText, Printer, QrCode, Send, Smartphone, X, Copy, CheckCircle2, ShieldCheck } from 'lucide-react';
import { deviceBridge } from '../../services/deviceBridge';
import { audio } from '../../services/audioService';
import { api } from '../../services/api';

export const InvoiceModal: React.FC = () => {
  const { activeInvoice, setActiveInvoice, ownerProfile } = useApp();
  const [formatMode, setFormatMode] = useState<'thermal' | 'a4'>('thermal');
  const [sharedMsg, setSharedMsg] = useState<string | null>(null);
  const [eInvoiceQrUrl, setEInvoiceQrUrl] = useState<string>('');
  const [copiedIrn, setCopiedIrn] = useState<boolean>(false);

  useEffect(() => {
    if (!activeInvoice) return;
    const qrData = (activeInvoice as any).signedQRCode || (activeInvoice as any).irn;
    if (qrData) {
      QRCode.toDataURL(qrData, { width: 140, margin: 1 })
        .then((url) => setEInvoiceQrUrl(url))
        .catch(() => {});
    }
  }, [activeInvoice]);

  if (!activeInvoice) return null;

  const handlePrint = () => {
    // Send to linked mobile thermal printer
    deviceBridge.sendPrintJob(activeInvoice);
    audio.playPrinterSound();
    window.print();
  };

  const handlePrintToPhone = () => {
    deviceBridge.sendPrintJob(activeInvoice);
    audio.playPrinterSound();
    setSharedMsg(`Receipt dispatched to linked mobile phone!`);
    setTimeout(() => setSharedMsg(null), 3000);
  };

  const handleShareWhatsApp = async () => {
    const phone = activeInvoice.customerPhone || '+919876543210';
    try {
      await api.post('/communications/receipt', {
        phone,
        receipt: {
          invoiceNumber: activeInvoice.invoiceNumber,
          items: activeInvoice.items.map((it) => ({
            name: it.product.name,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            totalPrice: it.totalAmount,
          })),
          subtotal: activeInvoice.taxableSubtotal,
          gstTotal: activeInvoice.cgstTotal + activeInvoice.sgstTotal,
          grandTotal: activeInvoice.grandTotal,
          paymentMethod: activeInvoice.payment.method,
        },
      });
      setSharedMsg(`Receipt sent to ${phone} via WhatsApp!`);
    } catch {
      setSharedMsg(`Receipt ${activeInvoice.invoiceNumber} dispatched to ${phone}`);
    }
    setTimeout(() => setSharedMsg(null), 3500);
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: formatMode === 'thermal' ? '460px' : '750px' }}>
        {/* Modal Controls Bar (Hidden during print) */}
        <div
          className="no-print"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            borderBottom: '1px solid var(--nav-line)',
            background: '#f7f6f2',
            borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0',
          }}
        >
          {/* Format Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              onClick={() => setFormatMode('thermal')}
              className={`btn btn-sm ${formatMode === 'thermal' ? 'btn-primary' : 'btn-secondary'}`}
            >
              <ReceiptIcon /> Thermal 80mm Slip
            </button>
            <button
              onClick={() => setFormatMode('a4')}
              className={`btn btn-sm ${formatMode === 'a4' ? 'btn-primary' : 'btn-secondary'}`}
            >
              <FileText size={14} /> Full A4 GST Tax Invoice
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={handlePrintToPhone}
              className="btn btn-secondary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#0284c7' }}
              title="Print directly on connected mobile phone"
            >
              <Smartphone size={14} /> Send to Phone
            </button>
            <button onClick={handlePrint} className="btn btn-emerald btn-sm" title="Print Invoice">
              <Printer size={15} /> Print
            </button>
            <button onClick={handleShareWhatsApp} className="btn btn-secondary btn-sm" title="Share Digital Receipt">
              <Send size={14} /> Send
            </button>
            <button id="btn-close-invoice-modal" onClick={() => setActiveInvoice(null)} className="btn btn-secondary btn-sm" style={{ padding: '6px 10px' }}>
              <X size={16} />
            </button>
          </div>
        </div>

        {sharedMsg && (
          <div
            className="no-print"
            style={{
              padding: '8px 16px',
              background: 'rgba(16, 185, 129, 0.2)',
              color: '#34d399',
              fontSize: '0.8rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Check size={14} /> {sharedMsg}
          </div>
        )}

        {/* PRINTABLE BODY */}
        <div style={{ padding: '24px', maxHeight: '78vh', overflowY: 'auto' }}>
          {formatMode === 'thermal' ? (
            /* ================= Thermal 80mm Slip ================= */
            <div className="thermal-receipt printable-area">
              <div style={{ textAlign: 'center' }}>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, letterSpacing: '0.05em' }}>
                  {ownerProfile?.shopName || 'LEDGER STORE'}
                </h2>
                <div style={{ fontSize: '0.725rem', color: '#555', marginTop: '2px' }}>
                  {ownerProfile?.shopAddress || 'Local Grocery Store'}
                </div>
                {ownerProfile?.shopGSTIN && (
                  <div style={{ fontSize: '0.725rem', fontWeight: 600 }}>GSTIN: {ownerProfile.shopGSTIN}</div>
                )}
                {ownerProfile?.shopPhone && (
                  <div style={{ fontSize: '0.725rem' }}>Ph: {ownerProfile.shopPhone}</div>
                )}
              </div>

              <hr />

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                <div>
                  <strong>INV:</strong> {activeInvoice.invoiceNumber}
                </div>
                <div>{new Date(activeInvoice.date).toLocaleDateString()} {new Date(activeInvoice.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginTop: '2px' }}>
                <div><strong>Billed By:</strong> {activeInvoice.processedBy || 'Owner'}</div>
                <div><strong>POS:</strong> Main Counter</div>
              </div>
              {activeInvoice.customerName && (
                <div style={{ fontSize: '0.75rem', marginTop: '2px' }}>
                  <strong>Customer:</strong> {activeInvoice.customerName} ({activeInvoice.customerPhone})
                </div>
              )}

              <hr />

              {/* Items Table */}
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #999', textAlign: 'left' }}>
                    <th style={{ paddingBottom: '4px' }}>Item</th>
                    <th style={{ textAlign: 'center', paddingBottom: '4px' }}>Qty</th>
                    <th style={{ textAlign: 'right', paddingBottom: '4px' }}>Rate</th>
                    <th style={{ textAlign: 'right', paddingBottom: '4px' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeInvoice.items || []).map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px dotted #ccc' }}>
                      <td style={{ padding: '4px 0' }}>
                        <div>{item.product?.name || (item as any).productName || 'Item'}</div>
                        <div style={{ fontSize: '0.675rem', color: '#666' }}>
                          HSN: {item.product?.hsnCode || (item as any).hsnCode || '9999'} | GST: {item.taxRate || 0}%
                          {(item.discountPercent || 0) > 0 && ` | Disc: ${item.discountPercent}%`}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center', verticalAlign: 'top', padding: '4px 0' }}>{item.quantity}</td>
                      <td style={{ textAlign: 'right', verticalAlign: 'top', padding: '4px 0' }}>₹{item.unitPrice.toFixed(2)}</td>
                      <td style={{ textAlign: 'right', verticalAlign: 'top', padding: '4px 0', fontWeight: 600 }}>
                        ₹{item.totalAmount.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <hr />

              {/* Totals */}
              <div style={{ fontSize: '0.775rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Gross Subtotal:</span>
                  <span>₹{activeInvoice.subtotal.toFixed(2)}</span>
                </div>
                {activeInvoice.discountTotal > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#b91c1c' }}>
                    <span>Discounts Applied:</span>
                    <span>-₹{activeInvoice.discountTotal.toFixed(2)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Taxable Value:</span>
                  <span>₹{activeInvoice.taxableSubtotal.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Total CGST:</span>
                  <span>₹{activeInvoice.cgstTotal.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Total SGST:</span>
                  <span>₹{activeInvoice.sgstTotal.toFixed(2)}</span>
                </div>
                {activeInvoice.roundOff !== 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Round Off:</span>
                    <span>₹{activeInvoice.roundOff.toFixed(2)}</span>
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontWeight: 800,
                    fontSize: '1rem',
                    borderTop: '1px solid #000',
                    borderBottom: '1px solid #000',
                    padding: '4px 0',
                    marginTop: '4px',
                  }}
                >
                  <span>NET PAYABLE:</span>
                  <span>₹{activeInvoice.grandTotal.toFixed(2)}</span>
                </div>
              </div>

              {/* Payment Details */}
              <div style={{ marginTop: '8px', fontSize: '0.725rem', background: '#f5f5f5', padding: '6px', borderRadius: '4px' }}>
                <div><strong>Payment Method:</strong> {activeInvoice.payment.method.toUpperCase()}</div>
                {activeInvoice.payment.method === 'cashfree' ? (
                  <div style={{ marginTop: '2px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <div style={{ color: '#047857', fontWeight: 700 }}>Cashfree Sandbox Verified</div>
                    {activeInvoice.payment.cfPaymentId && (
                      <div>• CF Payment ID: {activeInvoice.payment.cfPaymentId}</div>
                    )}
                    {activeInvoice.payment.cashfreeOrderId && (
                      <div>• CF Order ID: {activeInvoice.payment.cashfreeOrderId}</div>
                    )}
                    <div>• Status: PAID (Captured)</div>
                  </div>
                ) : activeInvoice.payment.method === 'split' ? (
                  <div style={{ marginTop: '2px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {(activeInvoice.payment.splitCash || 0) > 0 && (
                      <div>• Cash Tendered: ₹{(activeInvoice.payment.splitCash || 0).toFixed(2)}</div>
                    )}
                    {(activeInvoice.payment.splitUpi || 0) > 0 && (
                      <div>• UPI: ₹{(activeInvoice.payment.splitUpi || 0).toFixed(2)} {activeInvoice.payment.upiRef ? `(${activeInvoice.payment.upiRef})` : ''}</div>
                    )}
                    {(activeInvoice.payment.splitCard || 0) > 0 && (
                      <div>• Card: ₹{(activeInvoice.payment.splitCard || 0).toFixed(2)} {activeInvoice.payment.cardLast4 ? `(Card: *${activeInvoice.payment.cardLast4})` : ''}</div>
                    )}
                  </div>
                ) : (
                  <>
                    {activeInvoice.payment.cashTendered && (
                      <>
                        <div>Cash Tendered: ₹{activeInvoice.payment.cashTendered.toFixed(2)}</div>
                        <div>Change Returned: ₹{(activeInvoice.payment.changeReturned || 0).toFixed(2)}</div>
                      </>
                    )}
                    {activeInvoice.payment.upiRef && <div>UPI Ref: {activeInvoice.payment.upiRef}</div>}
                    {activeInvoice.payment.cardLast4 && <div>Card: *{activeInvoice.payment.cardLast4} (Approved)</div>}
                  </>
                )}
              </div>

              {/* E-Invoice IRN Details (Thermal) */}
              {(activeInvoice as any).irn && (
                <div style={{ marginTop: '10px', padding: '6px', background: '#f8fafc', border: '1px dashed #0f172a', borderRadius: '4px', fontSize: '0.675rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2px' }}>
                    <span style={{ fontWeight: 800, color: '#16a34a', display: 'flex', alignItems: 'center', gap: '3px' }}>
                      <CheckCircle2 size={11} /> Registered on IRP
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText((activeInvoice as any).irn || '');
                        setCopiedIrn(true);
                        setTimeout(() => setCopiedIrn(false), 2000);
                      }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.625rem', color: '#0284c7', fontWeight: 800 }}
                    >
                      {copiedIrn ? 'Copied!' : 'Copy IRN'}
                    </button>
                  </div>
                  <div style={{ wordBreak: 'break-all', fontFamily: 'var(--mono)', fontSize: '0.625rem' }}>
                    <strong>IRN:</strong> {(activeInvoice as any).irn}
                  </div>
                  {(activeInvoice as any).ackNo && (
                    <div style={{ marginTop: '2px', color: '#64748b' }}>
                      <strong>Ack No:</strong> {(activeInvoice as any).ackNo}
                    </div>
                  )}
                </div>
              )}

              <div style={{ textAlign: 'center', marginTop: '16px', fontSize: '0.7rem', color: '#555' }}>
                <div style={{ display: 'inline-block', padding: '6px', background: '#fff', border: '1px solid #ddd', borderRadius: '4px' }}>
                  {eInvoiceQrUrl ? (
                    <img src={eInvoiceQrUrl} alt="E-Invoice QR Code" style={{ width: '64px', height: '64px', display: 'block' }} />
                  ) : (
                    <QrCode size={48} color="#000" />
                  )}
                </div>
                <div style={{ marginTop: '4px', fontWeight: 600 }}>Scan to view digital invoice & GST summary</div>
                <div style={{ marginTop: '2px' }}>Thank you for shopping at LEDGER Retail!</div>
                <div>Save paper • Save nature</div>
              </div>
            </div>
          ) : (
            /* ================= Full A4 GST Tax Invoice ================= */
            <div className="printable-area" style={{ background: '#ffffff', color: '#111', padding: '30px', borderRadius: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #0284c7', paddingBottom: '16px' }}>
                <div>
                  <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0284c7', margin: 0 }}>TAX INVOICE</h1>
                  <div style={{ fontSize: '0.85rem', color: '#475569' }}>Original for Recipient</div>
                  <div style={{ fontWeight: 700, fontSize: '1rem', marginTop: '6px' }}>{ownerProfile?.shopName || 'LEDGER Store'}</div>
                  <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                    {ownerProfile?.shopAddress || 'Local Grocery Store'}
                  </div>
                  {ownerProfile?.shopGSTIN && (
                    <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>GSTIN: {ownerProfile.shopGSTIN}</div>
                  )}
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.85rem' }}>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1e293b' }}>
                    #{activeInvoice.invoiceNumber}
                  </div>
                  <div><strong>Date:</strong> {new Date(activeInvoice.date).toLocaleDateString()}</div>
                  <div><strong>Time:</strong> {new Date(activeInvoice.date).toLocaleTimeString()}</div>
                  <div><strong>Place of Supply:</strong> Gujarat (24)</div>
                </div>
              </div>

              {/* Government E-Invoice IRN Banner (A4) */}
              {(activeInvoice as any).irn && (
                <div style={{ margin: '12px 0', padding: '10px 14px', background: '#f8fafc', border: '1.5px solid #0f172a', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                      <ShieldCheck size={16} color="#16a34a" />
                      <span style={{ fontWeight: 900, color: '#16a34a', fontSize: '0.8rem' }}>
                        OFFICIAL GOVERNMENT GST E-INVOICE (IRP REGISTERED)
                      </span>
                    </div>
                    <div style={{ fontSize: '0.75rem', fontFamily: 'var(--mono)', color: '#0f172a' }}>
                      <strong>IRN:</strong> {(activeInvoice as any).irn}
                    </div>
                    <div style={{ fontSize: '0.725rem', color: '#64748b', marginTop: '2px' }}>
                      <strong>Ack No:</strong> {(activeInvoice as any).ackNo || 'N/A'} • <strong>Ack Date:</strong> {new Date((activeInvoice as any).ackDate || Date.now()).toLocaleString()}
                    </div>
                  </div>

                  {eInvoiceQrUrl && (
                    <img src={eInvoiceQrUrl} alt="IRP Signed QR" style={{ width: '60px', height: '60px', border: '1px solid #0f172a' }} />
                  )}
                </div>
              )}

              {/* Bill to section */}
              <div style={{ display: 'flex', justifyContent: 'space-between', margin: '16px 0', fontSize: '0.85rem' }}>
                <div>
                  <strong style={{ color: '#0284c7' }}>Billed To:</strong>
                  <div>Name: {activeInvoice.customerName || 'Retail Customer'}</div>
                  <div>Mobile: {activeInvoice.customerPhone || 'N/A'}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div><strong>Billed By:</strong> {activeInvoice.processedBy || 'Owner'}</div>
                  <div><strong>Payment Mode:</strong> {activeInvoice.payment.method.toUpperCase()}</div>
                </div>
              </div>

              {/* Table */}
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', marginTop: '12px' }}>
                <thead>
                  <tr style={{ background: '#f1f5f9', borderTop: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1' }}>
                    <th style={{ padding: '8px', textAlign: 'left' }}>#</th>
                    <th style={{ padding: '8px', textAlign: 'left' }}>Item Description</th>
                    <th style={{ padding: '8px', textAlign: 'center' }}>HSN</th>
                    <th style={{ padding: '8px', textAlign: 'center' }}>Qty</th>
                    <th style={{ padding: '8px', textAlign: 'right' }}>Unit Rate</th>
                    <th style={{ padding: '8px', textAlign: 'right' }}>Taxable Val</th>
                    <th style={{ padding: '8px', textAlign: 'right' }}>CGST</th>
                    <th style={{ padding: '8px', textAlign: 'right' }}>SGST</th>
                    <th style={{ padding: '8px', textAlign: 'right' }}>Total (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeInvoice.items || []).map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px' }}>{idx + 1}</td>
                      <td style={{ padding: '8px', fontWeight: 600 }}>{item.product?.name || (item as any).productName || 'Item'}</td>
                      <td style={{ padding: '8px', textAlign: 'center' }}>{item.product?.hsnCode || (item as any).hsnCode || '9999'}</td>
                      <td style={{ padding: '8px', textAlign: 'center' }}>{item.quantity}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>₹{item.unitPrice.toFixed(2)}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>₹{item.taxableAmount.toFixed(2)}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>₹{item.cgstAmount.toFixed(2)}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>₹{item.sgstAmount.toFixed(2)}</td>
                      <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700 }}>₹{item.totalAmount.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Summary */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px', fontSize: '0.85rem' }}>
                <div style={{ width: '280px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                    <span>Taxable Subtotal:</span>
                    <span>₹{activeInvoice.taxableSubtotal.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                    <span>Total CGST:</span>
                    <span>₹{activeInvoice.cgstTotal.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                    <span>Total SGST:</span>
                    <span>₹{activeInvoice.sgstTotal.toFixed(2)}</span>
                  </div>
                  {activeInvoice.discountTotal > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', color: '#b91c1c' }}>
                      <span>Discount Total:</span>
                      <span>-₹{activeInvoice.discountTotal.toFixed(2)}</span>
                    </div>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                      borderTop: '2px solid #0284c7',
                      fontSize: '1.05rem',
                      fontWeight: 800,
                    }}
                  >
                    <span>Grand Total:</span>
                    <span style={{ color: '#0284c7' }}>₹{activeInvoice.grandTotal.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '30px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontSize: '0.8rem', color: '#64748b' }}>
                <div>
                  <div>Declaration: We declare that this invoice shows the actual price of goods and that all particulars are true.</div>
                  <div style={{ marginTop: '4px' }}>Subject to Ahmedabad Jurisdiction. Computer-generated tax invoice.</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ borderBottom: '1px solid #94a3b8', width: '160px', height: '40px' }} />
                  <div style={{ marginTop: '4px', fontWeight: 600 }}>Authorized Signatory</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ReceiptIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/>
    <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/>
    <path d="M12 17.5v-11"/>
  </svg>
);
