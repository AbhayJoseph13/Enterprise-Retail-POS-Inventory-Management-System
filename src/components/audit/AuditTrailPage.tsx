import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { AuditActionType } from '../../types';
import { Download, Filter, Search, ShieldCheck } from 'lucide-react';

export const AuditTrailPage: React.FC = () => {
  const { auditLogs } = useApp();
  const [filterAction, setFilterAction] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const filteredLogs = auditLogs.filter((log) => {
    const matchesAction = filterAction === 'ALL' || log.actionType === filterAction;
    const matchesSearch =
      log.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.actionType.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.ipOrTerminal.toLowerCase().includes(searchTerm.toLowerCase());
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
        return <span className="badge badge-purple">PO CONFIRMED</span>;
      case 'PO_CREATE':
        return <span className="badge badge-cyan">PO CREATED</span>;
      case 'GOODS_RECEIVE':
        return <span className="badge badge-emerald">GOODS RECEIVED</span>;
      case 'PRICE_OVERRIDE':
        return <span className="badge badge-amber">PRICE OVERRIDE</span>;
      case 'MARKDOWN_APPLY':
        return <span className="badge badge-purple">AI MARKDOWN</span>;
      case 'USER_LOGIN':
        return <span className="badge badge-emerald">LOGIN / UNLOCK</span>;
      default:
        return <span className="badge badge-cyan">{type}</span>;
    }
  };

  const handleExportCSV = () => {
    const headers = ['Timestamp', 'Operator', 'Action', 'Terminal', 'Details'];
    const rows = filteredLogs.map((l) => [
      `"${l.timestamp}"`,
      `"Owner"`,
      `"${l.actionType}"`,
      `"${l.ipOrTerminal}"`,
      `"${l.details.replace(/"/g, '""')}"`,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `ledger_audit_log_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1440px', margin: '0 auto', color: 'var(--ink)' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 10px', background: '#d1fae5', color: '#065f46', border: '1px solid var(--ink)', borderRadius: 'var(--radius-full)', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', marginBottom: '8px' }}>
            <ShieldCheck size={14} color="#059669" />
            <span>Store Activity Log</span>
          </div>
          <h1 style={{ fontFamily: 'var(--display)', fontSize: '1.75rem', fontWeight: 900, margin: 0 }}>
            Activity Log & Audit Trail
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
            Immutable chronological record of sales, stock adjustments, supplier receipts, and shop operations.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          className="btn btn-primary"
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', fontWeight: 800 }}
        >
          <Download size={16} />
          <span>Export Activity CSV</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div
        className="neo-card"
        style={{
          padding: '16px 20px',
          background: 'var(--paper-elevated)',
          border: '2px solid var(--ink)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-neo-xs)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '260px' }}>
          <Search size={18} color="var(--ink-secondary)" />
          <input
            type="text"
            placeholder="Search action or details..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field"
            style={{ width: '100%', padding: '8px 12px' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Filter size={16} color="var(--ink-secondary)" />
          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            className="input-field"
            style={{ padding: '8px 12px', fontWeight: 700, fontSize: '0.85rem' }}
          >
            <option value="ALL">All Event Types</option>
            <option value="SALE">Sales</option>
            <option value="REFUND">Refunds</option>
            <option value="STOCK_ADJUSTMENT">Stock Adjustments</option>
            <option value="PRICE_OVERRIDE">Price Overrides</option>
            <option value="PO_CREATE">PO Created</option>
            <option value="PO_APPROVE">PO Confirmed</option>
            <option value="GOODS_RECEIVE">Goods Received</option>
            <option value="USER_LOGIN">Logins / Unlocks</option>
          </select>
        </div>
      </div>

      {/* Logs Table */}
      <div
        className="neo-card"
        style={{
          background: 'var(--paper-elevated)',
          border: '2px solid var(--ink)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-neo-sm)',
          overflow: 'hidden',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ background: 'var(--paper-container)', borderBottom: '2px solid var(--ink)' }}>
              <th style={{ padding: '12px 16px', fontWeight: 900, textTransform: 'uppercase', fontSize: '0.75rem' }}>Timestamp</th>
              <th style={{ padding: '12px 16px', fontWeight: 900, textTransform: 'uppercase', fontSize: '0.75rem' }}>Operator</th>
              <th style={{ padding: '12px 16px', fontWeight: 900, textTransform: 'uppercase', fontSize: '0.75rem' }}>Terminal</th>
              <th style={{ padding: '12px 16px', fontWeight: 900, textTransform: 'uppercase', fontSize: '0.75rem' }}>Action</th>
              <th style={{ padding: '12px 16px', fontWeight: 900, textTransform: 'uppercase', fontSize: '0.75rem' }}>Details</th>
            </tr>
          </thead>
          <tbody>
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '36px', textAlign: 'center', color: 'var(--ink-secondary)', fontWeight: 600 }}>
                  No activity trail records found matching criteria.
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
                <tr key={log.id} style={{ borderBottom: '1px solid var(--hairline)' }}>
                  <td style={{ padding: '12px 16px', fontFamily: 'var(--font-mono)', fontSize: '0.775rem', whiteSpace: 'nowrap' }}>
                    {new Date(log.timestamp).toLocaleString('en-IN')}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 800 }}>Owner</div>
                    <div style={{ fontSize: '0.7rem', color: '#16a34a', textTransform: 'uppercase', fontWeight: 800 }}>
                      Active Owner
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.75rem', fontFamily: 'var(--font-mono)' }}>{log.ipOrTerminal}</div>
                  </td>
                  <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                    {getActionBadge(log.actionType)}
                  </td>
                  <td style={{ padding: '12px 16px', color: 'var(--ink-secondary)', fontWeight: 600, lineHeight: 1.4 }}>
                    {log.details}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
