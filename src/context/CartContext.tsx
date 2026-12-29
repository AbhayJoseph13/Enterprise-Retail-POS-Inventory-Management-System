import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { CartItem, Product, Batch, PaymentDetails, SaleTransaction, ParkedOrder } from '../types';
import { audio } from '../services/audioService';
import { networkManager } from '../services/networkManager';
import { offlineStorage } from '../services/offlineStorageService';
import { api } from '../services/api';
import { useAuth } from './AuthContext';
import { useUI } from './UIContext';
import { useInventory } from './InventoryContext';

export interface CartContextType {
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number, batch?: Batch) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  updateCartDiscount: (productId: string, discountPercent: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  cartTotals: {
    itemCount: number;
    subtotal: number;
    discountTotal: number;
    taxableSubtotal: number;
    cgstTotal: number;
    sgstTotal: number;
    igstTotal: number;
    roundOff: number;
    grandTotal: number;
  };
  completeCheckout: (payment: PaymentDetails, customerInfo?: { name: string; phone: string }) => Promise<SaleTransaction | null> | (SaleTransaction | null);
  parkedOrders: ParkedOrder[];
  parkCurrentCart: (notes?: string) => boolean;
  recallParkedOrder: (orderId: string) => void;
  deleteParkedOrder: (orderId: string) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { ownerProfile } = useAuth();
  const { logAudit } = useUI();
  const { batches, setAllProducts, setAllBatches } = useInventory();

  const [cart, setCart] = useState<CartItem[]>([]);

  // Parked Orders (Multi-Cart Layaway)
  const [parkedOrders, setParkedOrders] = useState<ParkedOrder[]>(() => {
    const saved = localStorage.getItem('ledger_parked_orders');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('ledger_parked_orders', JSON.stringify(parkedOrders));
  }, [parkedOrders]);

  // Cart Calculations with GST Breakdown
  const cartTotals = useMemo(() => {
    let itemCount = 0;
    let subtotal = 0;
    let discountTotal = 0;
    let taxableSubtotal = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let igstTotal = 0;

    cart.forEach((item) => {
      itemCount += item.quantity;
      const itemGross = item.unitPrice * item.quantity;
      subtotal += itemGross;

      const discountAmt = itemGross * (item.discountPercent / 100);
      discountTotal += discountAmt;

      const netAmount = itemGross - discountAmt;
      const taxFactor = 1 + item.taxRate / 100;
      const taxable = netAmount / taxFactor;
      const taxAmt = netAmount - taxable;

      taxableSubtotal += taxable;

      if (item.taxRate > 0) {
        cgstTotal += taxAmt / 2;
        sgstTotal += taxAmt / 2;
      }
    });

    const calculatedGrand = subtotal - discountTotal;
    const roundedGrand = Math.round(calculatedGrand);
    const roundOff = Math.round((roundedGrand - calculatedGrand) * 100) / 100;

    return {
      itemCount: Math.round(itemCount * 100) / 100,
      subtotal: Math.round(subtotal * 100) / 100,
      discountTotal: Math.round(discountTotal * 100) / 100,
      taxableSubtotal: Math.round(taxableSubtotal * 100) / 100,
      cgstTotal: Math.round(cgstTotal * 100) / 100,
      sgstTotal: Math.round(sgstTotal * 100) / 100,
      igstTotal: Math.round(igstTotal * 100) / 100,
      roundOff,
      grandTotal: roundedGrand,
    };
  }, [cart]);

  // Add to Cart
  const addToCart = useCallback(
    (product: Product, quantity: number = 1, batch?: Batch) => {
      audio.playBeep();

      setCart((prev) => {
        const existingIndex = prev.findIndex((item) => item.product.id === product.id);

        const effectiveBatch =
          batch ||
          batches
            .filter((b) => b.productId === product.id && b.quantity > 0)
            .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime())[0];

        const discount = product.activeDiscountPercent || 0;
        const unitPrice = product.sellingPrice;
        const taxRate = product.taxRate;

        if (existingIndex > -1) {
          const updated = [...prev];
          const newQty = updated[existingIndex].quantity + quantity;
          const netTotal = unitPrice * newQty * (1 - discount / 100);
          const taxable = netTotal / (1 + taxRate / 100);
          const taxVal = netTotal - taxable;

          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: newQty,
            discountPercent: discount,
            taxableAmount: Math.round(taxable * 100) / 100,
            cgstAmount: Math.round((taxVal / 2) * 100) / 100,
            sgstAmount: Math.round((taxVal / 2) * 100) / 100,
            igstAmount: 0,
            totalAmount: Math.round(netTotal * 100) / 100,
          };
          return updated;
        } else {
          const netTotal = unitPrice * quantity * (1 - discount / 100);
          const taxable = netTotal / (1 + taxRate / 100);
          const taxVal = netTotal - taxable;

          const newItem: CartItem = {
            product,
            selectedBatch: effectiveBatch,
            quantity,
            unitPrice,
            discountPercent: discount,
            taxRate,
            finalUnitPrice: unitPrice * (1 - discount / 100),
            taxableAmount: Math.round(taxable * 100) / 100,
            cgstAmount: Math.round((taxVal / 2) * 100) / 100,
            sgstAmount: Math.round((taxVal / 2) * 100) / 100,
            igstAmount: 0,
            totalAmount: Math.round(netTotal * 100) / 100,
          };
          return [...prev, newItem];
        }
      });
    },
    [batches]
  );

  const updateCartQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        const netTotal = item.unitPrice * quantity * (1 - item.discountPercent / 100);
        const taxable = netTotal / (1 + item.taxRate / 100);
        const taxVal = netTotal - taxable;
        return {
          ...item,
          quantity,
          taxableAmount: Math.round(taxable * 100) / 100,
          cgstAmount: Math.round((taxVal / 2) * 100) / 100,
          sgstAmount: Math.round((taxVal / 2) * 100) / 100,
          totalAmount: Math.round(netTotal * 100) / 100,
        };
      })
    );
  }, []);

  // Accept 0–99% directly, no ceiling, no manager override
  const updateCartDiscount = useCallback((productId: string, discountPercent: number) => {
    const validDiscount = Math.min(99, Math.max(0, discountPercent));
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        const netTotal = item.unitPrice * item.quantity * (1 - validDiscount / 100);
        const taxable = netTotal / (1 + item.taxRate / 100);
        const taxVal = netTotal - taxable;
        return {
          ...item,
          discountPercent: validDiscount,
          finalUnitPrice: item.unitPrice * (1 - validDiscount / 100),
          taxableAmount: Math.round(taxable * 100) / 100,
          cgstAmount: Math.round((taxVal / 2) * 100) / 100,
          sgstAmount: Math.round((taxVal / 2) * 100) / 100,
          totalAmount: Math.round(netTotal * 100) / 100,
        };
      })
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const parkCurrentCart = useCallback(
    (notes?: string): boolean => {
      if (cart.length === 0) return false;
      const newParked: ParkedOrder = {
        id: `park-${Date.now()}`,
        orderNumber: `HOLD-${Math.floor(100 + Math.random() * 900)}`,
        timestamp: new Date().toISOString(),
        items: [...cart],
        subtotal: cartTotals.subtotal,
        grandTotal: cartTotals.grandTotal,
        itemCount: cartTotals.itemCount,
        notes,
      };
      setParkedOrders((prev) => [newParked, ...prev]);
      clearCart();
      audio.playSuccess();
      logAudit(
        'SALE',
        `Parked Order ${newParked.orderNumber} with ${newParked.itemCount} items (₹${newParked.grandTotal.toFixed(2)}).`
      );
      return true;
    },
    [cart, cartTotals, clearCart, logAudit]
  );

  const recallParkedOrder = useCallback(
    (orderId: string) => {
      const target = parkedOrders.find((p) => p.id === orderId);
      if (target) {
        setCart(target.items);
        setParkedOrders((prev) => prev.filter((p) => p.id !== orderId));
        audio.playBeep();
        logAudit('SALE', `Recalled Parked Order ${target.orderNumber} back to active register cart.`);
      }
    },
    [parkedOrders, logAudit]
  );

  const deleteParkedOrder = useCallback((orderId: string) => {
    setParkedOrders((prev) => prev.filter((p) => p.id !== orderId));
  }, []);

  // Complete Checkout & Generate GST Invoice
  const completeCheckout = useCallback(
    (
      payment: PaymentDetails,
      customerInfo?: { name: string; phone: string }
    ): SaleTransaction | null => {
      if (cart.length === 0) return null;

      const sequence = Math.floor(1000 + Math.random() * 9000);
      const invoiceNum = `INV-${new Date().getFullYear()}-${sequence}`;

      const transaction: SaleTransaction = {
        id: `tx-${Date.now()}`,
        invoiceNumber: invoiceNum,
        date: new Date().toISOString(),
        processedBy: 'owner',
        customerName: customerInfo?.name || 'Walk-in Customer',
        customerPhone: customerInfo?.phone || '+91 98000 00000',
        items: [...cart],
        subtotal: cartTotals.subtotal,
        discountTotal: cartTotals.discountTotal,
        taxableSubtotal: cartTotals.taxableSubtotal,
        cgstTotal: cartTotals.cgstTotal,
        sgstTotal: cartTotals.sgstTotal,
        igstTotal: cartTotals.igstTotal,
        roundOff: cartTotals.roundOff,
        grandTotal: cartTotals.grandTotal,
        payment,
        status: 'completed',
      };

      // Decrement stock for products & batches (FEFO) in master catalog
      setAllProducts((prev) =>
        prev.map((p) => {
          const cartItem = cart.find((c) => c.product.id === p.id);
          if (!cartItem) return p;
          return {
            ...p,
            currentStock: Math.max(0, p.currentStock - cartItem.quantity),
          };
        })
      );

      setAllBatches((prev) => {
        const updatedBatches = [...prev];
        cart.forEach((cartItem) => {
          let remainingToDeduct = cartItem.quantity;
          const itemBatches = updatedBatches
            .filter((b) => b.productId === cartItem.product.id && b.quantity > 0)
            .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());

          for (const batch of itemBatches) {
            if (remainingToDeduct <= 0) break;
            const deduct = Math.min(batch.quantity, remainingToDeduct);
            batch.quantity -= deduct;
            remainingToDeduct -= deduct;
            if (batch.quantity === 0) {
              batch.status = 'depleted';
            }
          }
        });
        return updatedBatches;
      });

      // Check cloud network connectivity
      const isOnline = networkManager.isEffectiveOnline();

      if (!isOnline) {
        offlineStorage
          .savePendingTransaction(transaction)
          .then(() => {
            networkManager.updatePendingCount();
          })
          .catch((err) => {
            console.warn('Failed to buffer offline transaction to IndexedDB:', err);
          });

        logAudit(
          'SALE',
          `[OFFLINE QUEUE] Completed Sale ${invoiceNum} (₹${cartTotals.grandTotal}). Buffered in IndexedDB.`
        );
      } else {
        // Send to backend API
        api
          .post('/transactions/checkout', {
            customerInfo: {
              name: transaction.customerName,
              phone: transaction.customerPhone,
            },
            totals: {
              subtotal: cartTotals.subtotal,
              grandTotal: cartTotals.grandTotal,
              taxableSubtotal: cartTotals.taxableSubtotal,
              cgstTotal: cartTotals.cgstTotal,
              sgstTotal: cartTotals.sgstTotal,
              igstTotal: cartTotals.igstTotal,
              discountTotal: cartTotals.discountTotal,
              roundOff: cartTotals.roundOff,
            },
            items: cart.map((it) => ({
              productId: it.product.id,
              productName: it.product.name,
              sku: it.product.sku,
              barcode: it.product.barcode,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              discountPercent: it.discountPercent,
              taxRate: it.taxRate,
              taxableAmount: it.taxableAmount,
              cgstAmount: it.cgstAmount,
              sgstAmount: it.sgstAmount,
              igstAmount: it.igstAmount,
              totalAmount: it.totalAmount,
            })),
            payment,
          })
          .then((res) => {
            if (res.success && res.data?.transaction?.invoiceNumber) {
              transaction.invoiceNumber = res.data.transaction.invoiceNumber;
            }
          })
          .catch((err) => {
            console.warn('Backend checkout call failed, transaction retained locally:', err.message);
          });

        // Fire-and-forget blockchain custody record for sold batches
        cart.forEach((it) => {
          const batchNum = it.selectedBatch?.batchNumber;
          if (batchNum) {
            api.post('/blockchain/record-handoff', {
              batchNumber: batchNum,
              eventType: 'SOLD',
              productSKU: it.product.sku || it.product.id,
              fromParty: ownerProfile.shopName,
              toParty: customerInfo?.name || 'Walk-in Customer',
              notes: `Checkout Sale ${invoiceNum}`,
            }).catch((e) => console.warn('Blockchain custody handoff auto-record warning:', e?.message));
          }
        });

        logAudit(
          'SALE',
          `Completed Sale ${invoiceNum} • Total: ₹${cartTotals.grandTotal.toFixed(2)} (${cartTotals.itemCount} items) via ${payment.method.toUpperCase()}`
        );
      }

      audio.playSuccess();
      clearCart();
      return transaction;
    },
    [
      cart,
      cartTotals,
      ownerProfile.shopName,
      clearCart,
      logAudit,
      setAllProducts,
      setAllBatches,
    ]
  );

  const value = useMemo(
    () => ({
      cart,
      addToCart,
      updateCartQuantity,
      updateCartDiscount,
      removeFromCart,
      clearCart,
      cartTotals,
      completeCheckout,
      parkedOrders,
      parkCurrentCart,
      recallParkedOrder,
      deleteParkedOrder,
    }),
    [
      cart,
      addToCart,
      updateCartQuantity,
      updateCartDiscount,
      removeFromCart,
      clearCart,
      cartTotals,
      completeCheckout,
      parkedOrders,
      parkCurrentCart,
      recallParkedOrder,
      deleteParkedOrder,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
