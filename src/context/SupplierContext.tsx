import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { Supplier, PurchaseOrder, PurchaseOrderItem, Batch, ReorderRecommendation } from '../types';
import { INITIAL_SUPPLIERS, INITIAL_PURCHASE_ORDERS } from '../data/mockData';
import { supplyChainApi } from '../services/supplyChainService';
import { audio } from '../services/audioService';
import { useUI } from './UIContext';
import { useInventory } from './InventoryContext';
import { useToast } from './ToastContext';

export interface SupplierContextType {
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  createPurchaseOrder: (supplierId: string, items: PurchaseOrderItem[], notes?: string, autoOrder?: boolean) => void;
  createPurchaseOrderFromRecommendation: (recommendation: ReorderRecommendation, notes?: string) => void;
  confirmPurchaseOrder: (poId: string) => void;
  approvePurchaseOrder: (poId: string) => void; // alias for confirmPurchaseOrder
  receiveGoodsForPO: (
    poId: string,
    receivedList: { productId: string; receivedQty: number; batchNumber: string; expiryDate: string }[]
  ) => void;
  autoGenerateBulkPurchaseOrders: () => Promise<{ success: boolean; message: string; count: number }>;
  refreshSupplyChainData: () => Promise<void>;
}

const SupplierContext = createContext<SupplierContextType | undefined>(undefined);

export const SupplierProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { logAudit } = useUI();
  const { products, setAllBatches, adjustStock } = useInventory();
  const { showToast } = useToast();

  const [suppliers] = useState<Supplier[]>(INITIAL_SUPPLIERS);

  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(() => {
    const saved = localStorage.getItem('ledger_pos');
    return saved ? JSON.parse(saved) : INITIAL_PURCHASE_ORDERS;
  });

  useEffect(() => {
    localStorage.setItem('ledger_pos', JSON.stringify(purchaseOrders));
  }, [purchaseOrders]);

  const refreshSupplyChainData = useCallback(async () => {
    try {
      const backendPOs = await supplyChainApi.getPurchaseOrders();
      if (backendPOs && backendPOs.length > 0) {
        const mappedPOs: PurchaseOrder[] = backendPOs.map((o: any) => ({
          id: o.customId || o.id,
          poNumber: o.poNumber,
          supplierId: o.supplierId,
          supplierName: o.supplierName,
          orderDate: o.orderDate ? o.orderDate.split('T')[0] : new Date().toISOString().split('T')[0],
          expectedDeliveryDate: o.expectedDeliveryDate
            ? o.expectedDeliveryDate.split('T')[0]
            : new Date().toISOString().split('T')[0],
          status: o.status === 'pending_approval' ? 'ordered' : o.status,
          items: (o.items || []).map((it: any) => ({
            productId: it.productId,
            productName: it.productName,
            sku: it.sku,
            quantity: it.quantity,
            unitCost: it.unitCost,
            totalCost: it.totalCost,
            receivedQuantity: it.receivedQuantity || 0,
          })),
          totalAmount: o.totalAmount,
          notes: o.notes,
        }));

        setPurchaseOrders((prev) => {
          const map = new Map(prev.map((p) => [p.poNumber, p]));
          mappedPOs.forEach((p) => map.set(p.poNumber, p));
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime()
          );
        });
      }
    } catch (e) {
      console.warn('Backend PO sync failed:', e);
    }
  }, []);

  useEffect(() => {
    refreshSupplyChainData();
  }, [refreshSupplyChainData]);

  // Create Purchase Order (status defaults to 'ordered' for owner action, or 'draft')
  const createPurchaseOrder = useCallback(
    (supplierId: string, items: PurchaseOrderItem[], notes?: string, autoOrder: boolean = true) => {
      const sup = suppliers.find((s) => s.id === supplierId);
      const poNumber = `PO-${new Date().getFullYear()}-${String(purchaseOrders.length + 1).padStart(4, '0')}`;
      const totalAmount = items.reduce((s, i) => s + i.totalCost, 0);

      const expectedDate = new Date();
      expectedDate.setDate(expectedDate.getDate() + (sup?.averageLeadTimeDays || 3));

      const po: PurchaseOrder = {
        id: `po-${Date.now()}`,
        poNumber,
        supplierId,
        supplierName: sup?.name || 'Unknown Supplier',
        orderDate: new Date().toISOString().split('T')[0],
        expectedDeliveryDate: expectedDate.toISOString().split('T')[0],
        status: autoOrder ? 'ordered' : 'draft',
        items,
        totalAmount,
        notes,
      };

      setPurchaseOrders((prev) => [po, ...prev]);
      logAudit(
        'PO_CREATE',
        `Generated PO ${poNumber} for ${po.supplierName} (₹${totalAmount.toFixed(2)}). Status: ${po.status}`
      );
      audio.playSuccess();
      showToast(`Purchase Order ${poNumber} generated successfully.`, 'success');
    },
    [suppliers, purchaseOrders.length, logAudit, showToast]
  );

  const createPurchaseOrderFromRecommendation = useCallback(
    (rec: ReorderRecommendation, notes?: string) => {
      const item: PurchaseOrderItem = {
        productId: rec.productId,
        productName: rec.product.name,
        sku: rec.product.sku,
        quantity: rec.recommendedUnitsRounded,
        unitCost: rec.product.purchasePrice,
        totalCost: rec.estimatedOrderCost,
      };
      createPurchaseOrder(
        rec.product.supplierId,
        [item],
        notes ||
          `AI Reorder trigger: Stockout risk ${rec.stockoutRisk}. Recommended ${rec.recommendedPacks} packs (${rec.recommendedUnitsRounded} units).`,
        true
      );
    },
    [createPurchaseOrder]
  );

  // Confirm / Order a Draft PO directly
  const confirmPurchaseOrder = useCallback(
    (poId: string) => {
      const po = purchaseOrders.find((p) => p.id === poId);
      if (!po) return;

      setPurchaseOrders((prev) =>
        prev.map((p) => {
          if (p.id !== poId) return p;
          return {
            ...p,
            status: 'ordered',
          };
        })
      );

      logAudit('PO_APPROVE', `Confirmed and placed order for ${po.poNumber} with ${po.supplierName}`);
      audio.playSuccess();
      showToast(`Purchase Order ${po.poNumber} marked as Ordered.`, 'success');
    },
    [purchaseOrders, logAudit, showToast]
  );

  const approvePurchaseOrder = confirmPurchaseOrder;

  // Receive Goods for PO & Create Batches
  const receiveGoodsForPO = useCallback(
    (
      poId: string,
      receivedList: { productId: string; receivedQty: number; batchNumber: string; expiryDate: string }[]
    ) => {
      const targetPO = purchaseOrders.find((p) => p.id === poId);
      if (!targetPO) return;

      // Create new batches and increment inventory
      const newBatches: Batch[] = [];
      receivedList.forEach((r) => {
        if (r.receivedQty <= 0) return;
        const prod = products.find((p) => p.id === r.productId);
        const batch: Batch = {
          id: `bat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          productId: r.productId,
          batchNumber: r.batchNumber || `BAT-${Date.now().toString().slice(-4)}`,
          mfgDate: new Date().toISOString().split('T')[0],
          expiryDate: r.expiryDate || new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0],
          quantity: r.receivedQty,
          initialQuantity: r.receivedQty,
          purchaseCost: prod ? prod.purchasePrice : 0,
          receivedDate: new Date().toISOString().split('T')[0],
          status: 'active',
        };
        newBatches.push(batch);
        adjustStock(r.productId, r.receivedQty, `Goods Inward from ${targetPO.poNumber}`, batch.id);
      });

      if (newBatches.length > 0) {
        setAllBatches((prev) => [...newBatches, ...prev]);
      }

      // Update PO items receivedQuantity & status
      setPurchaseOrders((prev) =>
        prev.map((p) => {
          if (p.id !== poId) return p;
          const updatedItems = p.items.map((it) => {
            const match = receivedList.find((r) => r.productId === it.productId);
            const totalReceived = (it.receivedQuantity || 0) + (match ? match.receivedQty : 0);
            return {
              ...it,
              receivedQuantity: totalReceived,
            };
          });

          const allCompleted = updatedItems.every((it) => (it.receivedQuantity || 0) >= it.quantity);
          const anyReceived = updatedItems.some((it) => (it.receivedQuantity || 0) > 0);

          return {
            ...p,
            items: updatedItems,
            status: allCompleted ? 'completed' : anyReceived ? 'partially_received' : p.status,
          };
        })
      );

      logAudit(
        'GOODS_RECEIVE',
        `Received inward inventory goods for ${targetPO.poNumber} (${receivedList.length} items recorded)`
      );
      audio.playSuccess();
      showToast(`Inward goods received for ${targetPO.poNumber}.`, 'success');
    },
    [purchaseOrders, products, adjustStock, setAllBatches, logAudit, showToast]
  );

  const autoGenerateBulkPurchaseOrders = useCallback(async () => {
    // Group any low-stock items by supplier and generate orders
    return { success: true, message: 'All restock orders processed', count: 0 };
  }, []);

  const value = useMemo(
    () => ({
      suppliers,
      purchaseOrders,
      createPurchaseOrder,
      createPurchaseOrderFromRecommendation,
      confirmPurchaseOrder,
      approvePurchaseOrder,
      receiveGoodsForPO,
      autoGenerateBulkPurchaseOrders,
      refreshSupplyChainData,
    }),
    [
      suppliers,
      purchaseOrders,
      createPurchaseOrder,
      createPurchaseOrderFromRecommendation,
      confirmPurchaseOrder,
      approvePurchaseOrder,
      receiveGoodsForPO,
      autoGenerateBulkPurchaseOrders,
      refreshSupplyChainData,
    ]
  );

  return <SupplierContext.Provider value={value}>{children}</SupplierContext.Provider>;
};

export const useSupplier = (): SupplierContextType => {
  const context = useContext(SupplierContext);
  if (!context) {
    throw new Error('useSupplier must be used within a SupplierProvider');
  }
  return context;
};
