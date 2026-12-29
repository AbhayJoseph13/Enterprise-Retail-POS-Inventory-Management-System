export type KhataTxnType = 'udhaar' | 'payment';
export type KhataPaymentMode = 'credit' | 'cash' | 'upi' | 'card';

export interface KhataAccount {
  id: string;
  customerName: string;
  phone: string;
  address?: string;
  creditLimit: number;
  balance: number; // Positive = customer owes store (Udhaar)
  totalUdhaarGiven: number;
  totalCollected: number;
  dueDate?: string;
  notes?: string;
  lastTransactionAt?: string;
  createdAt: string;
}

export interface KhataTransaction {
  id: string;
  accountId: string;
  type: KhataTxnType;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  paymentMode: KhataPaymentMode;
  invoiceNumber?: string;
  notes?: string;
  recordedBy?: string;
  createdAt: string;
}

export interface KhataSummary {
  totalPendingUdhaar: number;
  collectedToday: number;
  activeCustomers: number;
  customersWithBalance: number;
  overdueCount: number;
}
