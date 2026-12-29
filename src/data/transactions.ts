import { SaleTransaction } from '../types';
import { BENGALURU_PRODUCTS, DELHI_PRODUCTS, MUMBAI_PRODUCTS } from './products';

/**
 * LEDGER - Enterprise Sales & Billing Transaction Records
 * Completely isolated sales data per supermarket branch
 */

// 1. Apna Corner Grocery Store (br-1) Sales Transactions
export const MUMBAI_TRANSACTIONS: SaleTransaction[] = [
  {
    id: 'tx-mum-1001',
    invoiceNumber: 'INV-MUM-2026-1001',    date: new Date(Date.now() - 7200000).toISOString(),    processedBy: 'owner',
    customerName: 'Yash Vardhan',
    customerPhone: '+91 98765 00112',
    items: [
      {
        product: MUMBAI_PRODUCTS[0], // Amul milk
        quantity: 3,
        unitPrice: 27.0,
        discountPercent: 0,
        taxRate: 0,
        taxableAmount: 81.0,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        totalAmount: 81.0,
      },
      {
        product: MUMBAI_PRODUCTS[3], // Maggi
        quantity: 4,
        unitPrice: 14.0,
        discountPercent: 0,
        taxRate: 12,
        taxableAmount: 50.0,
        cgstAmount: 3.0,
        sgstAmount: 3.0,
        igstAmount: 0,
        totalAmount: 56.0,
      },
    ],
    subtotal: 137.0,
    discountTotal: 0,
    taxableSubtotal: 131.0,
    cgstTotal: 3.0,
    sgstTotal: 3.0,
    igstTotal: 0,
    roundOff: 0,
    grandTotal: 137.0,
    payment: {
      method: 'cash',
      cashTendered: 200,
      changeReturned: 63,
    },
    status: 'completed',
  },
  {
    id: 'tx-mum-1002',
    invoiceNumber: 'INV-MUM-2026-1002',    date: new Date(Date.now() - 3600000 * 2).toISOString(),    processedBy: 'owner',
    customerName: 'Priya Iyer',
    customerPhone: '+91 98220 99887',
    items: [
      {
        product: MUMBAI_PRODUCTS[2], // Fortune sunflower oil
        quantity: 2,
        unitPrice: 149.0,
        discountPercent: 0,
        taxRate: 5,
        taxableAmount: 283.8,
        cgstAmount: 7.1,
        sgstAmount: 7.1,
        igstAmount: 0,
        totalAmount: 298.0,
      },
      {
        product: MUMBAI_PRODUCTS[4], // Aashirvaad atta
        quantity: 1,
        unitPrice: 260.0,
        discountPercent: 5,
        taxRate: 5,
        taxableAmount: 235.24,
        cgstAmount: 5.88,
        sgstAmount: 5.88,
        igstAmount: 0,
        totalAmount: 247.0,
      },
    ],
    subtotal: 558.0,
    discountTotal: 13.0,
    taxableSubtotal: 519.04,
    cgstTotal: 12.98,
    sgstTotal: 12.98,
    igstTotal: 0,
    roundOff: 0,
    grandTotal: 545.0,
    payment: {
      method: 'upi',
      upiRef: 'UPI/20261016/9822099887@okaxis',
    },
    status: 'completed',
  },
];

// 2. Apna Corner Grocery Store (br-2) Sales Transactions
export const DELHI_TRANSACTIONS: SaleTransaction[] = [
  {
    id: 'tx-del-2001',
    invoiceNumber: 'INV-DEL-2026-2001',    date: new Date(Date.now() - 5400000).toISOString(),    processedBy: 'owner',
    customerName: 'Rajeev Gupta',
    customerPhone: '+91 98111 22334',
    items: [
      {
        product: DELHI_PRODUCTS[0], // Mother Dairy Milk
        quantity: 2,
        unitPrice: 66.0,
        discountPercent: 0,
        taxRate: 0,
        taxableAmount: 132.0,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        totalAmount: 132.0,
      },
      {
        product: DELHI_PRODUCTS[3], // Daawat Basmati Rice
        quantity: 1,
        unitPrice: 390.0,
        discountPercent: 0,
        taxRate: 5,
        taxableAmount: 371.4,
        cgstAmount: 9.3,
        sgstAmount: 9.3,
        igstAmount: 0,
        totalAmount: 390.0,
      },
    ],
    subtotal: 522.0,
    discountTotal: 0,
    taxableSubtotal: 503.4,
    cgstTotal: 9.3,
    sgstTotal: 9.3,
    igstTotal: 0,
    roundOff: 0,
    grandTotal: 522.0,
    payment: {
      method: 'upi',
      upiRef: 'UPI/20261016/9811122334@paytm',
    },
    status: 'completed',
  },
  {
    id: 'tx-del-2002',
    invoiceNumber: 'INV-DEL-2026-2002',    date: new Date(Date.now() - 2700000).toISOString(),    processedBy: 'owner',
    customerName: 'Sunita Verma',
    customerPhone: '+91 99100 44556',
    items: [
      {
        product: DELHI_PRODUCTS[1], // Fortune Mustard Oil
        quantity: 2,
        unitPrice: 165.0,
        discountPercent: 0,
        taxRate: 5,
        taxableAmount: 314.3,
        cgstAmount: 7.85,
        sgstAmount: 7.85,
        igstAmount: 0,
        totalAmount: 330.0,
      },
      {
        product: DELHI_PRODUCTS[6], // Bikanervala Besan Laddu
        quantity: 1,
        unitPrice: 180.0,
        discountPercent: 0,
        taxRate: 5,
        taxableAmount: 171.4,
        cgstAmount: 4.3,
        sgstAmount: 4.3,
        igstAmount: 0,
        totalAmount: 180.0,
      },
    ],
    subtotal: 510.0,
    discountTotal: 0,
    taxableSubtotal: 485.7,
    cgstTotal: 12.15,
    sgstTotal: 12.15,
    igstTotal: 0,
    roundOff: 0,
    grandTotal: 510.0,
    payment: {
      method: 'card',
      cardLast4: '4489',
    },
    status: 'completed',
  },
];

// 3. Apna Corner Grocery Store (br-3) Sales Transactions
export const BENGALURU_TRANSACTIONS: SaleTransaction[] = [
  {
    id: 'tx-blr-3001',
    invoiceNumber: 'INV-BLR-2026-3001',    date: new Date(Date.now() - 4200000).toISOString(),    processedBy: 'owner',
    customerName: 'Arvind Swamy',
    customerPhone: '+91 98450 11223',
    items: [
      {
        product: BENGALURU_PRODUCTS[0], // Nandini Milk
        quantity: 2,
        unitPrice: 24.0,
        discountPercent: 0,
        taxRate: 0,
        taxableAmount: 48.0,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        totalAmount: 48.0,
      },
      {
        product: BENGALURU_PRODUCTS[2], // ID Batter
        quantity: 1,
        unitPrice: 90.0,
        discountPercent: 0,
        taxRate: 5,
        taxableAmount: 85.7,
        cgstAmount: 2.15,
        sgstAmount: 2.15,
        igstAmount: 0,
        totalAmount: 90.0,
      },
      {
        product: BENGALURU_PRODUCTS[3], // MTR Sambar Powder
        quantity: 1,
        unitPrice: 88.0,
        discountPercent: 0,
        taxRate: 5,
        taxableAmount: 83.8,
        cgstAmount: 2.1,
        sgstAmount: 2.1,
        igstAmount: 0,
        totalAmount: 88.0,
      },
    ],
    subtotal: 226.0,
    discountTotal: 0,
    taxableSubtotal: 217.5,
    cgstTotal: 4.25,
    sgstTotal: 4.25,
    igstTotal: 0,
    roundOff: 0,
    grandTotal: 226.0,
    payment: {
      method: 'upi',
      upiRef: 'UPI/20261016/9845011223@oksbi',
    },
    status: 'completed',
  },
  {
    id: 'tx-blr-3002',
    invoiceNumber: 'INV-BLR-2026-3002',    date: new Date(Date.now() - 1800000).toISOString(),    processedBy: 'owner',
    customerName: 'Sneha Reddy',
    customerPhone: '+91 99800 66778',
    items: [
      {
        product: BENGALURU_PRODUCTS[4], // Narasu's Coffee
        quantity: 2,
        unitPrice: 230.0,
        discountPercent: 0,
        taxRate: 5,
        taxableAmount: 438.1,
        cgstAmount: 10.95,
        sgstAmount: 10.95,
        igstAmount: 0,
        totalAmount: 460.0,
      },
      {
        product: BENGALURU_PRODUCTS[3], // Mysore Sandal Soap
        quantity: 2,
        unitPrice: 105.0,
        discountPercent: 0,
        taxRate: 18,
        taxableAmount: 177.96,
        cgstAmount: 16.02,
        sgstAmount: 16.02,
        igstAmount: 0,
        totalAmount: 210.0,
      },
    ],
    subtotal: 670.0,
    discountTotal: 0,
    taxableSubtotal: 616.06,
    cgstTotal: 26.97,
    sgstTotal: 26.97,
    igstTotal: 0,
    roundOff: 0,
    grandTotal: 670.0,
    payment: {
      method: 'card',
      cardLast4: '8821',
    },
    status: 'completed',
  },
];

// Master Consolidated Sales Transactions
export const INITIAL_TRANSACTIONS: SaleTransaction[] = [
  ...MUMBAI_TRANSACTIONS,
  ...DELHI_TRANSACTIONS,
  ...BENGALURU_TRANSACTIONS,
];
