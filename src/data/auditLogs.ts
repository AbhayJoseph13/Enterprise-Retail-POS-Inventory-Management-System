import { AuditLog } from '../types';

/**
 * LEDGER - Local Grocery Store Audit Trail
 */
export const INITIAL_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'log-1',
    timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
    actionType: 'PO_APPROVE',
    details: 'Ordered PO-2026-0042 for Adani Wilmar Logistics (₹3,072.00)',
    ipOrTerminal: 'Store Terminal',
    processedBy: 'owner',
  },
  {
    id: 'log-2',
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    actionType: 'SALE',
    details: 'Completed Sale INV-MUM-2026-1001 (₹137.00) via Cash Tendered',
    ipOrTerminal: 'Store Terminal',
    processedBy: 'owner',
  },
  {
    id: 'log-3',
    timestamp: new Date(Date.now() - 3600000 * 1).toISOString(),
    actionType: 'STOCK_ADJUSTMENT',
    details: 'Applied inventory count reconciliation for Mother Dairy Milk',
    ipOrTerminal: 'Store Terminal',
    processedBy: 'owner',
  },
];
