import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  SaleTransaction,
  RefundRecord,
  RefundItem,
  ReturnRefundRequest,
  InventoryAdjustmentRequest,
} from '../types';
import {
  INITIAL_TRANSACTIONS,
  INITIAL_RETURN_REQUESTS,
  INITIAL_INVENTORY_ADJUSTMENTS,
} from '../data/mockData';
import { audio } from '../services/audioService';
import { useUI } from './UIContext';
import { useInventory } from './InventoryContext';

export interface TransactionContextType {
  allTransactions: SaleTransaction[];
  setAllTransactions: React.Dispatch<React.SetStateAction<SaleTransaction[]>>;
  transactions: SaleTransaction[];
  activeInvoice: SaleTransaction | null;
  setActiveInvoice: (tx: SaleTransaction | null) => void;
  refunds: RefundRecord[];
  processRefund: (originalInvoiceNumber: string, itemsToRefund: RefundItem[], reason: string) => void;
  returnRequests: ReturnRefundRequest[];
  processReturn: (
    originalInvoiceNumber: string,
    items: {
      productId: string;
      productName: string;
      quantity: number;
      unitPrice: number;
      totalAmount: number;
      reason: string;
      condition: 'unopened' | 'opened_defective' | 'damaged';
    }[],
    refundMethod: 'cash' | 'upi' | 'store_credit',
    customerInfo?: { name?: string; phone?: string; reasonCategory?: 'defective' | 'expired' | 'wrong_item' | 'customer_remorse' | 'other' }
  ) => ReturnRefundRequest;
  submitReturnRequest: (data: {
    originalInvoiceNumber: string;
    customerName?: string;
    customerPhone?: string;
    items: {
      productId: string;
      productName: string;
      quantity: number;
      unitPrice: number;
      totalAmount: number;
      reason: string;
      condition: 'unopened' | 'opened_defective' | 'damaged';
    }[];
    totalRefundAmount: number;
    refundMethod: 'cash' | 'upi' | 'store_credit';
    reasonCategory: 'defective' | 'expired' | 'wrong_item' | 'customer_remorse' | 'other';
  }) => ReturnRefundRequest;
  inventoryDiscrepancyRequests: InventoryAdjustmentRequest[];
}

const TransactionContext = createContext<TransactionContextType | undefined>(undefined);

export const TransactionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { logAudit } = useUI();
  const { adjustStock } = useInventory();

  const [allTransactions, setAllTransactions] = useState<SaleTransaction[]>(() => {
    const saved = localStorage.getItem('ledger_transactions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        console.error('[Ledger] Failed to parse localStorage key:', 'ledger_transactions', e);
      }
    }
    return INITIAL_TRANSACTIONS;
  });

  useEffect(() => {
    localStorage.setItem('ledger_transactions', JSON.stringify(allTransactions));
  }, [allTransactions]);

  // Single-Store: Direct access without store-level filtering
  const transactions = allTransactions;

  const [activeInvoice, setActiveInvoice] = useState<SaleTransaction | null>(null);
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);

  // Return Records
  const [returnRequests, setReturnRequests] = useState<ReturnRefundRequest[]>(() => {
    const saved = localStorage.getItem('ledger_return_requests');
    return saved ? JSON.parse(saved) : INITIAL_RETURN_REQUESTS;
  });

  useEffect(() => {
    localStorage.setItem('ledger_return_requests', JSON.stringify(returnRequests));
  }, [returnRequests]);

  // Inventory Discrepancy Adjustments
  const [inventoryDiscrepancyRequests, setInventoryDiscrepancyRequests] = useState<InventoryAdjustmentRequest[]>(() => {
    const saved = localStorage.getItem('ledger_discrepancy_requests');
    return saved ? JSON.parse(saved) : INITIAL_INVENTORY_ADJUSTMENTS;
  });

  useEffect(() => {
    localStorage.setItem('ledger_discrepancy_requests', JSON.stringify(inventoryDiscrepancyRequests));
  }, [inventoryDiscrepancyRequests]);

  // Process Refund directly
  const processRefund = useCallback(
    (originalInvoiceNumber: string, itemsToRefund: RefundItem[], reason: string) => {
      const originalTx = allTransactions.find((tx) => tx.invoiceNumber === originalInvoiceNumber);
      const totalRefund = itemsToRefund.reduce((sum, it) => sum + it.refundAmount, 0);

      const refundRecord: RefundRecord = {
        id: `ref-${Date.now()}`,
        originalInvoiceNumber,
        transactionId: originalTx?.id || `tx-${Date.now()}`,
        date: new Date().toISOString(),
        items: itemsToRefund,
        totalRefund,
        processedBy: 'Owner',
        reason,
      };

      // Restock items marked as restocked
      itemsToRefund.forEach((item) => {
        if (item.restocked) {
          adjustStock(item.productId, item.quantity, `Return Restock (${originalInvoiceNumber})`);
        }
      });

      // Update original transaction status
      if (originalTx) {
        setAllTransactions((prev) =>
          prev.map((t) => {
            if (t.invoiceNumber !== originalInvoiceNumber) return t;
            const newRefundTotal = (t.refundAmount || 0) + totalRefund;
            return {
              ...t,
              status: newRefundTotal >= t.grandTotal ? 'refunded' : 'partially_refunded',
              refundAmount: newRefundTotal,
            };
          })
        );
      }

      setRefunds((prev) => [refundRecord, ...prev]);
      logAudit(
        'REFUND',
        `Processed refund of ₹${totalRefund.toFixed(2)} for invoice ${originalInvoiceNumber}. Reason: ${reason}`
      );
      audio.playSuccess();
    },
    [allTransactions, adjustStock, logAudit]
  );

  // Direct Return Processing (Immediate Execution, No Approval Workflow)
  const processReturn = useCallback(
    (
      originalInvoiceNumber: string,
      items: {
        productId: string;
        productName: string;
        quantity: number;
        unitPrice: number;
        totalAmount: number;
        reason: string;
        condition: 'unopened' | 'opened_defective' | 'damaged';
      }[],
      refundMethod: 'cash' | 'upi' | 'store_credit',
      customerInfo?: { name?: string; phone?: string; reasonCategory?: 'defective' | 'expired' | 'wrong_item' | 'customer_remorse' | 'other' }
    ): ReturnRefundRequest => {
      const totalRefundAmount = items.reduce((sum, it) => sum + it.totalAmount, 0);
      const requestNumber = `RET-${new Date().getFullYear()}-${String(returnRequests.length + 1).padStart(4, '0')}`;
      const creditNoteNumber = `CN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      const newReturn: ReturnRefundRequest = {
        id: `ret-${Date.now()}`,
        requestNumber,
        originalInvoiceNumber,
        customerName: customerInfo?.name || 'Walk-in Customer',
        customerPhone: customerInfo?.phone,
        items,
        totalRefundAmount,
        refundMethod,
        reasonCategory: customerInfo?.reasonCategory || 'other',
        processedAt: new Date().toISOString(),
        creditNoteNumber,
      };

      // Restock unopened items
      items.forEach((it) => {
        if (it.condition === 'unopened') {
          adjustStock(it.productId, it.quantity, `Customer Return Restock (${originalInvoiceNumber})`);
        }
      });

      // Update original transaction
      setAllTransactions((prev) =>
        prev.map((t) => {
          if (t.invoiceNumber !== originalInvoiceNumber) return t;
          const newRefundTotal = (t.refundAmount || 0) + totalRefundAmount;
          return {
            ...t,
            status: newRefundTotal >= t.grandTotal ? 'refunded' : 'partially_refunded',
            refundAmount: newRefundTotal,
          };
        })
      );

      // Create refund record
      const refundRecord: RefundRecord = {
        id: `ref-${Date.now()}`,
        originalInvoiceNumber,
        transactionId: originalInvoiceNumber,
        date: new Date().toISOString(),
        items: items.map((it) => ({
          productId: it.productId,
          productName: it.productName,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          refundAmount: it.totalAmount,
          reason: it.reason,
          restocked: it.condition === 'unopened',
        })),
        totalRefund: totalRefundAmount,
        processedBy: 'Owner',
        reason: items.map((i) => i.reason).join('; '),
      };

      setRefunds((prev) => [refundRecord, ...prev]);
      setReturnRequests((prev) => [newReturn, ...prev]);

      logAudit(
        'REFUND',
        `Direct return executed: ${requestNumber} for ${originalInvoiceNumber} (₹${totalRefundAmount.toFixed(2)}) via ${refundMethod.toUpperCase()}`
      );
      audio.playSuccess();

      return newReturn;
    },
    [returnRequests.length, adjustStock, logAudit]
  );

  const submitReturnRequest = useCallback(
    (data: {
      originalInvoiceNumber: string;
      customerName?: string;
      customerPhone?: string;
      items: {
        productId: string;
        productName: string;
        quantity: number;
        unitPrice: number;
        totalAmount: number;
        reason: string;
        condition: 'unopened' | 'opened_defective' | 'damaged';
      }[];
      totalRefundAmount: number;
      refundMethod: 'cash' | 'upi' | 'store_credit';
      reasonCategory: 'defective' | 'expired' | 'wrong_item' | 'customer_remorse' | 'other';
    }): ReturnRefundRequest => {
      return processReturn(
        data.originalInvoiceNumber,
        data.items,
        data.refundMethod,
        {
          name: data.customerName,
          phone: data.customerPhone,
          reasonCategory: data.reasonCategory,
        }
      );
    },
    [processReturn]
  );

  const value = useMemo(
    () => ({
      allTransactions,
      setAllTransactions,
      transactions,
      activeInvoice,
      setActiveInvoice,
      refunds,
      processRefund,
      returnRequests,
      processReturn,
      submitReturnRequest,
      inventoryDiscrepancyRequests,
    }),
    [
      allTransactions,
      transactions,
      activeInvoice,
      refunds,
      processRefund,
      returnRequests,
      processReturn,
      submitReturnRequest,
      inventoryDiscrepancyRequests,
    ]
  );

  return <TransactionContext.Provider value={value}>{children}</TransactionContext.Provider>;
};

export const useTransaction = (): TransactionContextType => {
  const context = useContext(TransactionContext);
  if (!context) {
    throw new Error('useTransaction must be used within a TransactionProvider');
  }
  return context;
};
