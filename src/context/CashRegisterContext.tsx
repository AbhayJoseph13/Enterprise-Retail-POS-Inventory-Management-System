import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  CashMovement,
  CashRegisterSession,
  DenominationCounts,
  DenominationValue,
  INDIAN_CURRENCY_DENOMINATIONS,
  OptimalChangeResult,
} from '../types/cashRegister';

const STORAGE_SESSION_KEY = 'ledger_cash_register_session';
const STORAGE_HISTORY_KEY = 'ledger_cash_register_history';

// Default standard opening float for a local grocery store: ₹2,000 balanced drawer
export const DEFAULT_OPENING_FLOAT_DENOMINATIONS: DenominationCounts = {
  2000: 0,
  500: 2,   // ₹1,000
  200: 2,   // ₹400
  100: 3,   // ₹300
  50: 2,    // ₹100
  20: 5,    // ₹100
  10: 6,    // ₹60
  5: 4,     // ₹20
  2: 5,     // ₹10
  1: 10,    // ₹10
}; // Total: ₹2,000

export const computeDenominationsTotal = (counts: Partial<DenominationCounts>): number => {
  return INDIAN_CURRENCY_DENOMINATIONS.reduce((sum, denom) => {
    const qty = counts[denom] || 0;
    return sum + denom * qty;
  }, 0);
};

interface CashRegisterContextType {
  session: CashRegisterSession;
  history: CashRegisterSession[];
  isRegisterOpen: boolean;
  currentDrawerBalance: number;
  drawerDenominations: DenominationCounts;
  calculateOptimalChange: (changeAmount: number) => OptimalChangeResult;
  recordCashSale: (
    saleAmount: number,
    cashTendered: number,
    receivedDenominations?: Partial<DenominationCounts>,
    changeDenominations?: Partial<DenominationCounts>,
    invoiceNumber?: string
  ) => void;
  recordPayIn: (
    amount: number,
    denominations: Partial<DenominationCounts>,
    reason: string
  ) => void;
  recordPayOut: (
    amount: number,
    denominations: Partial<DenominationCounts>,
    reason: string
  ) => void;
  recordCashRefund: (
    amount: number,
    denominations?: Partial<DenominationCounts>,
    refundId?: string,
    reason?: string
  ) => void;
  closeRegister: (
    physicalCounts: DenominationCounts,
    varianceReason?: string
  ) => CashRegisterSession;
  openRegister: (
    floatDenominations?: Partial<DenominationCounts>
  ) => CashRegisterSession;
  resetToDefaultSession: () => void;
}

const CashRegisterContext = createContext<CashRegisterContextType | undefined>(undefined);

export const CashRegisterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [history, setHistory] = useState<CashRegisterSession[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_HISTORY_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const createFreshSession = (): CashRegisterSession => {
    const openingFloat = computeDenominationsTotal(DEFAULT_OPENING_FLOAT_DENOMINATIONS);
    const initialMovement: CashMovement = {
      id: `mov_init_${Date.now()}`,
      timestamp: new Date().toISOString(),
      type: 'opening_float',
      amount: openingFloat,
      denominations: { ...DEFAULT_OPENING_FLOAT_DENOMINATIONS },
      reason: 'Standard Day-Start Opening Float',
      balanceAfter: openingFloat,
    };

    return {
      id: `reg_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}_${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString().slice(0, 10),
      openedAt: new Date().toISOString(),
      status: 'open',
      openingFloat,
      openingDenominations: { ...DEFAULT_OPENING_FLOAT_DENOMINATIONS },
      currentDrawerDenominations: { ...DEFAULT_OPENING_FLOAT_DENOMINATIONS },
      totalCashSales: 0,
      totalCashReceived: 0,
      totalChangeReturned: 0,
      totalPayIns: 0,
      totalPayOuts: 0,
      totalCashRefunds: 0,
      expectedDrawerBalance: openingFloat,
      movements: [initialMovement],
    };
  };

  const [session, setSession] = useState<CashRegisterSession>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SESSION_KEY);
      if (saved && saved !== 'undefined' && saved !== 'null') {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && parsed.id && Array.isArray(parsed.movements)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh session below
    }
    return createFreshSession();
  });

  // Save session to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));
    } catch (e) {
      console.warn('Failed to save cash register session to localStorage', e);
    }
  }, [session]);

  // Save history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history));
    } catch (e) {
      console.warn('Failed to save cash register history to localStorage', e);
    }
  }, [history]);

  // Current balance computed dynamically
  const currentDrawerBalance = useMemo(() => {
    return computeDenominationsTotal(session.currentDrawerDenominations);
  }, [session.currentDrawerDenominations]);

  const isRegisterOpen = session.status === 'open';

  /**
   * Greedy algorithm to calculate optimal change denominations based on available drawer stock
   */
  const calculateOptimalChange = useCallback(
    (changeAmount: number): OptimalChangeResult => {
      const cleanChange = Math.round(changeAmount * 100) / 100;
      if (cleanChange <= 0) {
        return { changeAmount: 0, denominations: {}, breakdown: [], isExact: true };
      }

      let remaining = Math.round(cleanChange);
      const chosenDenoms: Partial<DenominationCounts> = {};
      const breakdown: { value: DenominationValue; count: number; total: number }[] = [];

      for (const denom of INDIAN_CURRENCY_DENOMINATIONS) {
        if (denom <= remaining) {
          const needed = Math.floor(remaining / denom);
          const available = session.currentDrawerDenominations[denom] ?? 999;
          const count = Math.min(needed, available > 0 ? available : needed);

          if (count > 0) {
            chosenDenoms[denom] = count;
            const subtotal = count * denom;
            breakdown.push({ value: denom, count, total: subtotal });
            remaining -= subtotal;
          }
        }
      }

      return {
        changeAmount: cleanChange,
        denominations: chosenDenoms,
        breakdown,
        isExact: remaining === 0,
        shortage: remaining > 0 ? remaining : undefined,
      };
    },
    [session.currentDrawerDenominations]
  );

  /**
   * Record a cash sale transaction with cash received and change returned
   */
  const recordCashSale = useCallback(
    (
      saleAmount: number,
      cashTendered: number,
      receivedDenominations?: Partial<DenominationCounts>,
      changeDenominations?: Partial<DenominationCounts>,
      invoiceNumber?: string
    ) => {
      setSession((prev) => {
        const cleanSale = Math.round(saleAmount * 100) / 100;
        const cleanTendered = Math.round(cashTendered * 100) / 100;
        const cleanChange = Math.max(0, Math.round((cleanTendered - cleanSale) * 100) / 100);

        // Update drawer denominations
        const updatedDrawer: DenominationCounts = { ...prev.currentDrawerDenominations };

        // Add received denominations
        if (receivedDenominations) {
          for (const denom of INDIAN_CURRENCY_DENOMINATIONS) {
            const added = receivedDenominations[denom] || 0;
            updatedDrawer[denom] = (updatedDrawer[denom] || 0) + added;
          }
        }

        // Deduct returned change denominations
        if (changeDenominations) {
          for (const denom of INDIAN_CURRENCY_DENOMINATIONS) {
            const deducted = changeDenominations[denom] || 0;
            updatedDrawer[denom] = Math.max(0, (updatedDrawer[denom] || 0) - deducted);
          }
        }

        const newBalance = computeDenominationsTotal(updatedDrawer);

        // Create movements
        const newMovements: CashMovement[] = [...prev.movements];

        newMovements.push({
          id: `mov_sale_${Date.now()}_1`,
          timestamp: new Date().toISOString(),
          type: 'sale',
          amount: cleanSale,
          denominations: receivedDenominations,
          reason: `Cash Sale Received (Tendered ₹${cleanTendered})`,
          referenceId: invoiceNumber,
          balanceAfter: prev.expectedDrawerBalance + cleanSale,
        });

        if (cleanChange > 0) {
          newMovements.push({
            id: `mov_chg_${Date.now()}_2`,
            timestamp: new Date().toISOString(),
            type: 'change_returned',
            amount: cleanChange,
            denominations: changeDenominations,
            reason: `Change Returned to Customer`,
            referenceId: invoiceNumber,
            balanceAfter: prev.expectedDrawerBalance + cleanSale,
          });
        }

        return {
          ...prev,
          currentDrawerDenominations: updatedDrawer,
          totalCashSales: Math.round((prev.totalCashSales + cleanSale) * 100) / 100,
          totalCashReceived: Math.round((prev.totalCashReceived + cleanTendered) * 100) / 100,
          totalChangeReturned: Math.round((prev.totalChangeReturned + cleanChange) * 100) / 100,
          expectedDrawerBalance: Math.round((prev.expectedDrawerBalance + cleanSale) * 100) / 100,
          movements: newMovements,
        };
      });
    },
    []
  );

  /**
   * Record a Pay In (cash added to drawer, e.g. change float addition)
   */
  const recordPayIn = useCallback(
    (amount: number, denominations: Partial<DenominationCounts>, reason: string) => {
      setSession((prev) => {
        const cleanAmount = Math.round(amount * 100) / 100;
        const updatedDrawer: DenominationCounts = { ...prev.currentDrawerDenominations };

        for (const denom of INDIAN_CURRENCY_DENOMINATIONS) {
          const add = denominations[denom] || 0;
          updatedDrawer[denom] = (updatedDrawer[denom] || 0) + add;
        }

        const newExpected = Math.round((prev.expectedDrawerBalance + cleanAmount) * 100) / 100;

        const movement: CashMovement = {
          id: `mov_in_${Date.now()}`,
          timestamp: new Date().toISOString(),
          type: 'pay_in',
          amount: cleanAmount,
          denominations,
          reason: reason || 'Cash Added to Drawer',
          balanceAfter: newExpected,
        };

        return {
          ...prev,
          currentDrawerDenominations: updatedDrawer,
          totalPayIns: Math.round((prev.totalPayIns + cleanAmount) * 100) / 100,
          expectedDrawerBalance: newExpected,
          movements: [...prev.movements, movement],
        };
      });
    },
    []
  );

  /**
   * Record a Pay Out (petty cash expense, vendor cash delivery)
   */
  const recordPayOut = useCallback(
    (amount: number, denominations: Partial<DenominationCounts>, reason: string) => {
      setSession((prev) => {
        const cleanAmount = Math.round(amount * 100) / 100;
        const updatedDrawer: DenominationCounts = { ...prev.currentDrawerDenominations };

        for (const denom of INDIAN_CURRENCY_DENOMINATIONS) {
          const deduct = denominations[denom] || 0;
          updatedDrawer[denom] = Math.max(0, (updatedDrawer[denom] || 0) - deduct);
        }

        const newExpected = Math.round((prev.expectedDrawerBalance - cleanAmount) * 100) / 100;

        const movement: CashMovement = {
          id: `mov_out_${Date.now()}`,
          timestamp: new Date().toISOString(),
          type: 'pay_out',
          amount: cleanAmount,
          denominations,
          reason: reason || 'Petty Cash Expense',
          balanceAfter: newExpected,
        };

        return {
          ...prev,
          currentDrawerDenominations: updatedDrawer,
          totalPayOuts: Math.round((prev.totalPayOuts + cleanAmount) * 100) / 100,
          expectedDrawerBalance: newExpected,
          movements: [...prev.movements, movement],
        };
      });
    },
    []
  );

  /**
   * Record a Cash Refund (sales return paid in cash)
   */
  const recordCashRefund = useCallback(
    (amount: number, denominations?: Partial<DenominationCounts>, refundId?: string, reason?: string) => {
      setSession((prev) => {
        const cleanAmount = Math.round(amount * 100) / 100;
        const updatedDrawer: DenominationCounts = { ...prev.currentDrawerDenominations };

        if (denominations) {
          for (const denom of INDIAN_CURRENCY_DENOMINATIONS) {
            const deduct = denominations[denom] || 0;
            updatedDrawer[denom] = Math.max(0, (updatedDrawer[denom] || 0) - deduct);
          }
        }

        const newExpected = Math.round((prev.expectedDrawerBalance - cleanAmount) * 100) / 100;

        const movement: CashMovement = {
          id: `mov_ref_${Date.now()}`,
          timestamp: new Date().toISOString(),
          type: 'refund',
          amount: cleanAmount,
          denominations,
          reason: reason || `Cash Refund (${refundId || 'Customer Return'})`,
          referenceId: refundId,
          balanceAfter: newExpected,
        };

        return {
          ...prev,
          currentDrawerDenominations: updatedDrawer,
          totalCashRefunds: Math.round((prev.totalCashRefunds + cleanAmount) * 100) / 100,
          expectedDrawerBalance: newExpected,
          movements: [...prev.movements, movement],
        };
      });
    },
    []
  );

  /**
   * Close and reconcile the register at day-end
   */
  const closeRegister = useCallback(
    (physicalCounts: DenominationCounts, varianceReason?: string): CashRegisterSession => {
      const physicalTotal = computeDenominationsTotal(physicalCounts);
      const variance = Math.round((physicalTotal - session.expectedDrawerBalance) * 100) / 100;

      const closedSession: CashRegisterSession = {
        ...session,
        closedAt: new Date().toISOString(),
        status: 'closed',
        closingCount: { ...physicalCounts },
        closingBalance: physicalTotal,
        variance,
        varianceReason: varianceReason || (Math.abs(variance) < 1 ? 'Balanced' : variance > 0 ? 'Cash Overage' : 'Cash Shortage'),
        movements: [
          ...session.movements,
          {
            id: `mov_close_${Date.now()}`,
            timestamp: new Date().toISOString(),
            type: 'day_close',
            amount: physicalTotal,
            denominations: physicalCounts,
            reason: `Day End Register Close (Variance: ₹${variance})`,
            balanceAfter: physicalTotal,
          },
        ],
      };

      setSession(closedSession);
      setHistory((prev) => [closedSession, ...prev]);
      return closedSession;
    },
    [session]
  );

  /**
   * Open a new register session with a specified or default float
   */
  const openRegister = useCallback(
    (floatDenominations?: Partial<DenominationCounts>): CashRegisterSession => {
      const initialCounts: DenominationCounts = {
        ...DEFAULT_OPENING_FLOAT_DENOMINATIONS,
        ...(floatDenominations || {}),
      };

      const openingFloat = computeDenominationsTotal(initialCounts);
      const newSession: CashRegisterSession = {
        id: `reg_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}_${Date.now().toString().slice(-4)}`,
        date: new Date().toISOString().slice(0, 10),
        openedAt: new Date().toISOString(),
        status: 'open',
        openingFloat,
        openingDenominations: { ...initialCounts },
        currentDrawerDenominations: { ...initialCounts },
        totalCashSales: 0,
        totalCashReceived: 0,
        totalChangeReturned: 0,
        totalPayIns: 0,
        totalPayOuts: 0,
        totalCashRefunds: 0,
        expectedDrawerBalance: openingFloat,
        movements: [
          {
            id: `mov_open_${Date.now()}`,
            timestamp: new Date().toISOString(),
            type: 'opening_float',
            amount: openingFloat,
            denominations: { ...initialCounts },
            reason: 'Day-Start Opening Float',
            balanceAfter: openingFloat,
          },
        ],
      };

      setSession(newSession);
      return newSession;
    },
    []
  );

  const resetToDefaultSession = useCallback(() => {
    openRegister(DEFAULT_OPENING_FLOAT_DENOMINATIONS);
  }, [openRegister]);

  return (
    <CashRegisterContext.Provider
      value={{
        session,
        history,
        isRegisterOpen,
        currentDrawerBalance,
        drawerDenominations: session.currentDrawerDenominations,
        calculateOptimalChange,
        recordCashSale,
        recordPayIn,
        recordPayOut,
        recordCashRefund,
        closeRegister,
        openRegister,
        resetToDefaultSession,
      }}
    >
      {children}
    </CashRegisterContext.Provider>
  );
};

export const useCashRegister = (): CashRegisterContextType => {
  const context = useContext(CashRegisterContext);
  if (!context) {
    throw new Error('useCashRegister must be used within a CashRegisterProvider');
  }
  return context;
};

