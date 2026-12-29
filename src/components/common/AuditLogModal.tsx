import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { AuditActionType } from '../../types';
import { Download, Filter, Search, ShieldCheck, X } from 'lucide-react';

interface AuditLogModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuditLogModal: React.FC<AuditLogModalProps> = ({ isOpen, onClose }) => {
  const { auditLogs } = useApp();
  const [filterAction, setFilterAction] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  if (!isOpen) return null;

  const filteredLogs = auditLogs.filter((log) => {
    const matchesAction = filterAction === 'ALL' || log.actionType === filterAction;
    const matchesSearch =
      log.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.actionType.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesAction && matchesSearch;
  });

  const getActionBadge = (type: AuditActionType) => {
    switch (type) {
      case 'SALE':
        return <span className="badge badge-emerald">SALE</span>;
      case 'REFUND':
        return <span className="badge badge-rose">REFUND</span>;
      case 'STOCK_ADJUSTMENT':
        return <span className="badge badge-amber">STOCK ADJUST</span>;
      case 'PO_APPROVE':
        return <span className="badge badge-purple">PO PLACED</span>;
      case 'PO_CREATE':
        return <span className="badge badge-cyan">PO CREATED</span>;
      case 'GOODS_RECEIVE':
        return <span className="badge badge-emerald">GOODS RECEIVED</span>;
      case 'PRICE_OVERRIDE':
        return <span className="badge badge-amber">PRICE OVERRIDE</span>;
      case 'MARKDOWN_APPLY':
        return <span className="badge badge-purple">AI MARKDOWN</span>;
      default:
        return <span className="badge badge-cyan">{type}</span>;
    }
  };

  const handleExportCSV = () => {
    const headers = ['Timestamp', 'Action', 'Terminal', 'Details', 'ProcessedBy'];
    const rows = filteredLogs.map((l) => [
      `"${l.timestamp}"`,
      `"${l.actionType}"`,
      `"${l.ipOrTerminal}"`,
      `"${l.details.replace(/"/g, '""')}"`,
      `"${l.processedBy || 'Owner'}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `ledger_audit_log_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '800px', backgroundColor: 'var(--paper-elevated)', borderRadius: '16px' }}>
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
                borderRadius: 'var(--radius-md)',
                background: 'rgba(15, 15, 14, 0.06)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--ink)',
                border: '1px solid var(--nav-line)',
              }}
            >
              <ShieldCheck size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, fontFamily: 'var(--display)', textTransform: 'uppercase', color: 'var(--ink)' }}>
                Activity & Audit History
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', margin: '2px 0 0' }}>
                Immutable compliance ledger for transactions, stock changes, and supplier actions
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button onClick={handleExportCSV} className="btn btn-secondary btn-sm">
              <Download size={14} /> Export CSV
            </button>
            <button onClick={onClose} className="btn btn-secondary btn-sm" style={{ padding: '6px 10px' }}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Filters & Search */}
        <div
          style={{
            padding: '14px 24px',
            display: 'flex',
            gap: '12px',
            alignItems: 'center',
            background: '#f7f6f2',
            borderBottom: '1px solid var(--nav-line)',
          }}
        >
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={15} style={{ position: 'absolute', left: '12px', top: '11px', color: 'var(--ink-muted)' }} />
            <input
              type="text"
              placeholder="Search activity details, invoice, SKU..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input-field"
              style={{ paddingLeft: '34px', fontSize: '0.85rem' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Filter size={14} color="var(--ink-muted)" />
            <select
              value={filterAction}
              onChange={(e) => setFilterAction(e.target.value)}
              className="input-field select-field"
              style={{ padding: '8px 30px 8px 12px', fontSize: '0.825rem', width: 'auto' }}
            >
              <option value="ALL">All Actions</option>
              <option value="SALE">Sales</option>
              <option value="REFUND">Refunds</option>
              <option value="STOCK_ADJUSTMENT">Stock Adjustments</option>
              <option value="PO_APPROVE">Orders Placed</option>
              <option value="GOODS_RECEIVE">Goods Received</option>
              <option value="PRICE_OVERRIDE">Price Overrides</option>
              <option value="MARKDOWN_APPLY">AI Markdowns</option>
            </select>
          </div>
        </div>

        {/* Log items list */}
        <div style={{ padding: '20px 24px', maxHeight: '60vh', overflowY: 'auto' }}>
          {filteredLogs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px', color: 'var(--ink-muted)' }}>
              No activity records matching your filter.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {filteredLogs.map((log) => (
                <div
                  key={log.id}
                  style={{
                    padding: '12px 16px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--paper-elevated)',
                    border: '1px solid var(--nav-line)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '12px',
                    boxShadow: 'var(--shadow-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {getActionBadge(log.actionType)}
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                        Processed by: Owner
                      </span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--ink-secondary)', background: 'rgba(15, 15, 14, 0.06)', padding: '1px 6px', borderRadius: '4px' }}>
                        {log.ipOrTerminal}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.825rem', color: 'var(--ink-secondary)' }}>
                      {log.details}
                    </div>
                  </div>

                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', whiteSpace: 'nowrap' }} className="font-mono">
                    {new Date(log.timestamp).toLocaleDateString()} {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
