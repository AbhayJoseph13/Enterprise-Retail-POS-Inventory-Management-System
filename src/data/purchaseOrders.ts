import { PurchaseOrder } from '../types';
import { getRelativeDateStr } from './batches';

/**
 * LEDGER - Local Grocery Store Purchase Orders
 */
export const INITIAL_PURCHASE_ORDERS: PurchaseOrder[] = [
  {
    id: 'po-101',
    poNumber: 'PO-2026-0042',
    supplierId: 'sup-3',
    supplierName: 'Adani Wilmar Logistics',
    orderDate: getRelativeDateStr(-2),
    expectedDeliveryDate: getRelativeDateStr(2),
    status: 'ordered',
    items: [
      {
        productId: 'prod-mum-3',
        productName: 'Fortune Sunlite Refined Sunflower Oil 1L Pouch',
        sku: 'OIL-FORT-1L',
        quantity: 24,
        unitCost: 128.0,
        totalCost: 3072.0,
      },
    ],
    totalAmount: 3072.0,
    paymentStatus: 'pending',
    notes: 'Urgent restocking for store.',
  },
  {
    id: 'po-102',
    poNumber: 'PO-2026-0043',
    supplierId: 'sup-2',
    supplierName: 'Tata Consumer Products Ltd',
    orderDate: getRelativeDateStr(-4),
    expectedDeliveryDate: getRelativeDateStr(1),
    status: 'ordered',
    items: [
      {
        productId: 'prod-del-4',
        productName: 'Daawat Rozana Super Basmati Rice 5kg',
        sku: 'STA-DAAW-5KG',
        quantity: 16,
        unitCost: 340.0,
        totalCost: 5440.0,
      },
    ],
    totalAmount: 5440.0,
    paymentStatus: 'pending',
    notes: 'Pre-weekend bulk supply order.',
  },
  {
    id: 'po-103',
    poNumber: 'PO-2026-0044',
    supplierId: 'sup-2',
    supplierName: 'Tata Consumer Products Ltd',
    orderDate: getRelativeDateStr(-1),
    expectedDeliveryDate: getRelativeDateStr(2),
    status: 'draft',
    items: [
      {
        productId: 'prod-blr-5',
        productName: 'Narasus Udhayam Strong South Indian Filter Coffee 500g',
        sku: 'BEV-NAR-500G',
        quantity: 24,
        unitCost: 195.0,
        totalCost: 4680.0,
      },
    ],
    totalAmount: 4680.0,
    paymentStatus: 'pending',
    notes: 'Weekly coffee powder restock.',
  },
];
