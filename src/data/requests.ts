import { InventoryAdjustmentRequest, ReturnRefundRequest } from '../types';

/**
 * LEDGER - Inventory Discrepancy & Return-Refund Records
 */

export const INITIAL_INVENTORY_ADJUSTMENTS: InventoryAdjustmentRequest[] = [
  {
    id: 'adj-req-101',
    requestNumber: 'DISC-2026-0012',
    productId: 'prod-mum-4',
    productName: 'Maggi 2-Minute Masala Instant Noodles 70g',
    sku: 'PAC-MAGGI-70G',
    batchNumber: 'MUM-MAG-B01',
    systemStock: 95,
    physicalCount: 91,
    discrepancy: -4,
    reason: 'damaged',
    notes: '4 packets damaged during shelf stacking (crushed packaging).',
    adjustedAt: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
  {
    id: 'adj-req-102',
    requestNumber: 'DISC-2026-0013',
    productId: 'prod-del-1',
    productName: 'Mother Dairy Full Cream Fresh Milk 1L',
    sku: 'DAI-MD-1L',
    batchNumber: 'DEL-MD-B01',
    systemStock: 50,
    physicalCount: 48,
    discrepancy: -2,
    reason: 'damaged',
    notes: '2 pouches leaked in refrigerated dairy chiller crate.',
    adjustedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
];

export const INITIAL_RETURN_REQUESTS: ReturnRefundRequest[] = [
  {
    id: 'ret-req-201',
    requestNumber: 'RET-2026-0008',
    originalInvoiceNumber: 'INV-MUM-2026-1001',
    customerName: 'Yash Vardhan',
    customerPhone: '+91 98765 00112',
    items: [
      {
        productId: 'prod-mum-4',
        productName: 'Maggi 2-Minute Masala Instant Noodles 70g',
        quantity: 1,
        unitPrice: 14.0,
        totalAmount: 14.0,
        reason: 'Broken inner seasoning sachet upon opening.',
        condition: 'opened_defective',
      },
    ],
    totalRefundAmount: 14.0,
    refundMethod: 'cash',
    reasonCategory: 'defective',
    processedAt: new Date(Date.now() - 3600000 * 1.5).toISOString(),
  },
];
