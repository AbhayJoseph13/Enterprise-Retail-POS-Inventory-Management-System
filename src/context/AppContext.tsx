import React, { createContext, useContext, useMemo } from 'react';
import {
  ReorderRecommendation,
} from '../types';

// Domain Context Providers and Hooks
import { ToastProvider, useToast } from './ToastContext';
import { AuthProvider, useAuth, AuthContextType } from './AuthContext';
import { UIProvider, useUI, UIContextType } from './UIContext';
import { InventoryProvider, useInventory, InventoryContextType } from './InventoryContext';
import { CartProvider, useCart, CartContextType } from './CartContext';
import { SupplierProvider, useSupplier, SupplierContextType } from './SupplierContext';
import { TransactionProvider, useTransaction, TransactionContextType } from './TransactionContext';
import { CashRegisterProvider, useCashRegister } from './CashRegisterContext';

export interface AppContextType
  extends AuthContextType,
    UIContextType,
    Omit<InventoryContextType, 'setAllProducts' | 'setAllBatches'>,
    CartContextType,
    SupplierContextType,
    Omit<TransactionContextType, 'setAllTransactions'> {
  createPurchaseOrderFromRecommendation: (recommendation: ReorderRecommendation, notes?: string) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

const UnifiedAppContext = createContext<AppContextType | undefined>(undefined);

const AppContextComposer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const auth = useAuth();
  const ui = useUI();
  const inventory = useInventory();
  const cart = useCart();
  const supplier = useSupplier();
  const transaction = useTransaction();
  const toast = useToast();

  const value: AppContextType = useMemo(
    () => ({
      ...auth,
      ...ui,
      ...inventory,
      ...cart,
      ...supplier,
      ...transaction,
      createPurchaseOrderFromRecommendation: supplier.createPurchaseOrderFromRecommendation,
      showToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => {
        toast.showToast(message, type);
      },
    }),
    [auth, ui, inventory, cart, supplier, transaction, toast]
  );

  return <UnifiedAppContext.Provider value={value}>{children}</UnifiedAppContext.Provider>;
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <ToastProvider>
      <AuthProvider>
        <UIProvider>
          <InventoryProvider>
            <CartProvider>
              <SupplierProvider>
                <TransactionProvider>
                  <CashRegisterProvider>
                    <AppContextComposer>{children}</AppContextComposer>
                  </CashRegisterProvider>
                </TransactionProvider>
              </SupplierProvider>
            </CartProvider>
          </InventoryProvider>
        </UIProvider>
      </AuthProvider>
    </ToastProvider>
  );
};

export const useApp = (): AppContextType => {
  const context = useContext(UnifiedAppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

// Re-export individual domain hooks
export { useToast } from './ToastContext';
export { useAuth } from './AuthContext';
export { useUI } from './UIContext';
export { useInventory } from './InventoryContext';
export { useCart } from './CartContext';
export { useSupplier } from './SupplierContext';
export { useTransaction } from './TransactionContext';
export { useCashRegister } from './CashRegisterContext';
