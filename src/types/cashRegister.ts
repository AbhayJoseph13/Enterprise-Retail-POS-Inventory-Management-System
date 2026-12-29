// Cash Register Management System Types & Denominations (INR)

export type DenominationValue = 2000 | 500 | 200 | 100 | 50 | 20 | 10 | 5 | 2 | 1;

export const INDIAN_CURRENCY_DENOMINATIONS: readonly DenominationValue[] = [
  2000, 500, 200, 100, 50, 20, 10, 5, 2, 1,
] as const;

export type DenominationCounts = Record<DenominationValue, number>;

export interface DenominationDetail {
  value: DenominationValue;
  type: 'note' | 'coin';
  label: string;
  count: number;
  total: number;
}

export type CashMovementType =
  | 'opening_float'
  | 'sale'
  | 'change_returned'
  | 'pay_in'
  | 'pay_out'
  | 'refund'
  | 'reconciliation_adjustment'
  | 'day_close';

export interface CashMovement {
  id: string;
  timestamp: string; // ISO format
  type: CashMovementType;
  amount: number;
  denominations?: Partial<DenominationCounts>;
  reason?: string;
  referenceId?: string; // e.g. invoiceNumber, refundId, or voucherId
  balanceAfter: number;
}

export interface CashRegisterSession {
  id: string;
  date: string; // YYYY-MM-DD
  openedAt: string;
  closedAt?: string;
  status: 'open' | 'closed';
  openingFloat: number;
  openingDenominations: DenominationCounts;
  currentDrawerDenominations: DenominationCounts;
  totalCashSales: number;
  totalCashReceived: number;
  totalChangeReturned: number;
  totalPayIns: number;
  totalPayOuts: number;
  totalCashRefunds: number;
  expectedDrawerBalance: number;
  closingCount?: DenominationCounts;
  closingBalance?: number;
  variance?: number; // closingBalance - expectedDrawerBalance
  varianceReason?: string;
  movements: CashMovement[];
}

export interface OptimalChangeResult {
  changeAmount: number;
  denominations: Partial<DenominationCounts>;
  breakdown: { value: DenominationValue; count: number; total: number }[];
  isExact: boolean;
  shortage?: number;
}

