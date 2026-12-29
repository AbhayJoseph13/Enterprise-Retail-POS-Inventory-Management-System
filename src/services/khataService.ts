import {
  KhataAccount,
  KhataPaymentMode,
  KhataSummary,
  KhataTransaction,
  KhataTxnType,
} from '../types/khata';

const ACCOUNTS_KEY = 'ledger_khata_accounts';
const TXNS_KEY = 'ledger_khata_transactions';

const getAuthHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (typeof window !== 'undefined') {
    const token = window.localStorage.getItem('ledger_token');
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
};

const SEED_ACCOUNTS: KhataAccount[] = [
  {
    id: 'khata-demo-1',
    customerName: 'Ramesh Gupta',
    phone: '9820112233',
    address: 'Flat 204, Sai Krupa Residency',
    creditLimit: 5000,
    balance: 1850,
    totalUdhaarGiven: 4350,
    totalCollected: 2500,
    dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    notes: 'Monthly grocery account',
    lastTransactionAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'khata-demo-2',
    customerName: 'Sunita Deshmukh',
    phone: '9876543219',
    address: 'Shop 7, Market Road',
    creditLimit: 10000,
    balance: 3200,
    totalUdhaarGiven: 8200,
    totalCollected: 5000,
    dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    notes: 'Tiffin service supplies',
    lastTransactionAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'khata-demo-3',
    customerName: 'Arvind Patel',
    phone: '9123456780',
    address: 'Near Station Circle',
    creditLimit: 3000,
    balance: 0,
    totalUdhaarGiven: 2400,
    totalCollected: 2400,
    lastTransactionAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

const SEED_TXNS: KhataTransaction[] = [
  {
    id: 'ktxn-demo-1',
    accountId: 'khata-demo-1',
    type: 'udhaar',
    amount: 4350,
    balanceBefore: 0,
    balanceAfter: 4350,
    paymentMode: 'credit',
    invoiceNumber: 'INV-1012',
    notes: 'Monthly ration & staples',
    recordedBy: 'owner',
    createdAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'ktxn-demo-2',
    accountId: 'khata-demo-1',
    type: 'payment',
    amount: 2500,
    balanceBefore: 4350,
    balanceAfter: 1850,
    paymentMode: 'upi',
    notes: 'Part payment via GPay',
    recordedBy: 'owner',
    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'ktxn-demo-3',
    accountId: 'khata-demo-2',
    type: 'udhaar',
    amount: 3200,
    balanceBefore: 0,
    balanceAfter: 3200,
    paymentMode: 'credit',
    invoiceNumber: 'INV-1044',
    notes: 'Cooking oil, rice & spices',
    recordedBy: 'owner',
    createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      window.localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch (e) {
    console.error('[Ledger] Failed to parse localStorage key:', key, e);
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function mapApiAccount(doc: any): KhataAccount {
  return {
    id: doc.customId || doc.id,
    customerName: doc.customerName,
    phone: doc.phone,
    address: doc.address,
    creditLimit: Number(doc.creditLimit ?? 5000),
    balance: Number(doc.balance ?? 0),
    totalUdhaarGiven: Number(doc.totalUdhaarGiven ?? 0),
    totalCollected: Number(doc.totalCollected ?? 0),
    dueDate: doc.dueDate,
    notes: doc.notes,
    lastTransactionAt: doc.lastTransactionAt,
    createdAt: doc.createdAt || new Date().toISOString(),
  };
}

function mapApiTxn(doc: any): KhataTransaction {
  return {
    id: doc.customId || doc.id,
    accountId: doc.accountId,
    type: doc.type,
    amount: Number(doc.amount ?? 0),
    balanceBefore: Number(doc.balanceBefore ?? 0),
    balanceAfter: Number(doc.balanceAfter ?? 0),
    paymentMode: doc.paymentMode || 'credit',
    invoiceNumber: doc.invoiceNumber,
    notes: doc.notes,
    recordedBy: doc.recordedBy,
    createdAt: doc.createdAt || new Date().toISOString(),
  };
}

export const khataService = {
  getAccountsLocal(): KhataAccount[] {
    return readLocal<KhataAccount[]>(ACCOUNTS_KEY, SEED_ACCOUNTS);
  },

  getTransactionsLocal(accountId?: string): KhataTransaction[] {
    const all = readLocal<KhataTransaction[]>(TXNS_KEY, SEED_TXNS);
    if (!accountId) return all;
    return all
      .filter((t) => t.accountId === accountId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  getTotalPendingUdhaar(): number {
    const accounts = this.getAccountsLocal();
    return Number(accounts.reduce((sum, a) => sum + Math.max(0, a.balance || 0), 0).toFixed(2));
  },

  computeSummary(accounts: KhataAccount[], allTxns: KhataTransaction[]): KhataSummary {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const totalPendingUdhaar = accounts.reduce((sum, a) => sum + Math.max(0, a.balance || 0), 0);
    const collectedToday = allTxns
      .filter((t) => t.type === 'payment' && t.createdAt.slice(0, 10) === todayPrefix)
      .reduce((sum, t) => sum + t.amount, 0);
    const overdueCount = accounts.filter(
      (a) => a.balance > 0 && a.dueDate && a.dueDate < todayPrefix
    ).length;

    return {
      totalPendingUdhaar: Number(totalPendingUdhaar.toFixed(2)),
      collectedToday: Number(collectedToday.toFixed(2)),
      activeCustomers: accounts.length,
      customersWithBalance: accounts.filter((a) => a.balance > 0).length,
      overdueCount,
    };
  },

  async fetchAccounts(): Promise<KhataAccount[]> {
    try {
      const res = await fetch('/api/khata', {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.data) && json.data.length > 0) {
          const mapped = json.data.map(mapApiAccount);
          writeLocal(ACCOUNTS_KEY, mapped);
          return mapped;
        }
      }
    } catch {
      // Offline / unauthenticated fallback
    }
    return this.getAccountsLocal();
  },

  async fetchTransactions(accountId: string): Promise<KhataTransaction[]> {
    try {
      const res = await fetch(`/api/khata/${encodeURIComponent(accountId)}/transactions`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.data)) {
          const mapped = json.data.map(mapApiTxn);
          const others = this.getTransactionsLocal().filter((t) => t.accountId !== accountId);
          writeLocal(TXNS_KEY, [...mapped, ...others]);
          return mapped;
        }
      }
    } catch {
      // Offline fallback
    }
    return this.getTransactionsLocal(accountId);
  },

  async createAccount(input: {
    customerName: string;
    phone: string;
    address?: string;
    creditLimit: number;
    openingBalance?: number;
    dueDate?: string;
    notes?: string;
  }): Promise<KhataAccount> {
    try {
      const res = await fetch('/api/khata', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify(input),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.data) {
          const account = mapApiAccount(json.data);
          const existing = this.getAccountsLocal();
          writeLocal(ACCOUNTS_KEY, [account, ...existing.filter((a) => a.id !== account.id)]);
          if (account.balance > 0) {
            const txns = this.getTransactionsLocal();
            writeLocal(TXNS_KEY, [
              {
                id: `ktxn-${Date.now()}`,
                accountId: account.id,
                type: 'udhaar',
                amount: account.balance,
                balanceBefore: 0,
                balanceAfter: account.balance,
                paymentMode: 'credit',
                notes: 'Opening Udhaar balance',
                recordedBy: 'owner',
                createdAt: new Date().toISOString(),
              },
              ...txns,
            ]);
          }
          return account;
        }
      }
    } catch {
      // Offline local creation below
    }

    const now = new Date().toISOString();
    const opening = Math.max(0, Number(input.openingBalance) || 0);
    const account: KhataAccount = {
      id: `khata-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      customerName: input.customerName.trim(),
      phone: input.phone.trim(),
      address: input.address?.trim() || undefined,
      creditLimit: Math.max(0, Number(input.creditLimit) || 5000),
      balance: opening,
      totalUdhaarGiven: opening,
      totalCollected: 0,
      dueDate: input.dueDate || undefined,
      notes: input.notes?.trim() || undefined,
      lastTransactionAt: opening > 0 ? now : undefined,
      createdAt: now,
    };

    const existing = this.getAccountsLocal();
    writeLocal(ACCOUNTS_KEY, [account, ...existing]);

    if (opening > 0) {
      const txns = this.getTransactionsLocal();
      writeLocal(TXNS_KEY, [
        {
          id: `ktxn-${Date.now()}`,
          accountId: account.id,
          type: 'udhaar',
          amount: opening,
          balanceBefore: 0,
          balanceAfter: opening,
          paymentMode: 'credit',
          notes: 'Opening Udhaar balance',
          recordedBy: 'owner',
          createdAt: now,
        },
        ...txns,
      ]);
    }

    return account;
  },

  async recordTransaction(
    accountId: string,
    input: {
      type: KhataTxnType;
      amount: number;
      paymentMode: KhataPaymentMode;
      invoiceNumber?: string;
      notes?: string;
      dueDate?: string;
    }
  ): Promise<{ account: KhataAccount; transaction: KhataTransaction }> {
    try {
      const res = await fetch(`/api/khata/${encodeURIComponent(accountId)}/transactions`, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        body: JSON.stringify(input),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.data?.account && json?.data?.transaction) {
          const account = mapApiAccount(json.data.account);
          const transaction = mapApiTxn(json.data.transaction);
          const accounts = this.getAccountsLocal().map((a) => (a.id === account.id ? account : a));
          writeLocal(ACCOUNTS_KEY, accounts);
          writeLocal(TXNS_KEY, [transaction, ...this.getTransactionsLocal()]);
          return { account, transaction };
        }
      }
    } catch {
      // Offline local write below
    }

    const accounts = this.getAccountsLocal();
    const target = accounts.find((a) => a.id === accountId);
    if (!target) throw new Error('Khata account not found');

    const now = new Date().toISOString();
    const balanceBefore = target.balance;
    const amount = Number(input.amount);
    const balanceAfter =
      input.type === 'udhaar'
        ? Number((balanceBefore + amount).toFixed(2))
        : Number(Math.max(0, balanceBefore - amount).toFixed(2));

    const updatedAccount: KhataAccount = {
      ...target,
      balance: balanceAfter,
      totalUdhaarGiven:
        input.type === 'udhaar'
          ? Number((target.totalUdhaarGiven + amount).toFixed(2))
          : target.totalUdhaarGiven,
      totalCollected:
        input.type === 'payment'
          ? Number((target.totalCollected + amount).toFixed(2))
          : target.totalCollected,
      dueDate:
        input.type === 'payment' && balanceAfter === 0
          ? undefined
          : input.dueDate || target.dueDate,
      lastTransactionAt: now,
    };

    const transaction: KhataTransaction = {
      id: `ktxn-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      accountId,
      type: input.type,
      amount,
      balanceBefore,
      balanceAfter,
      paymentMode: input.paymentMode,
      invoiceNumber: input.invoiceNumber?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      recordedBy: 'owner',
      createdAt: now,
    };

    writeLocal(
      ACCOUNTS_KEY,
      accounts.map((a) => (a.id === accountId ? updatedAccount : a))
    );
    writeLocal(TXNS_KEY, [transaction, ...this.getTransactionsLocal()]);

    return { account: updatedAccount, transaction };
  },

  async deleteAccount(accountId: string): Promise<void> {
    try {
      await fetch(`/api/khata/${encodeURIComponent(accountId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
    } catch {
      // Offline fallback
    }
    const remaining = this.getAccountsLocal().filter((a) => a.id !== accountId);
    writeLocal(ACCOUNTS_KEY, remaining);
  },

  buildWhatsAppReminderUrl(account: KhataAccount, shopName = 'LEDGER Store'): string {
    const digits = account.phone.replace(/\D/g, '');
    const e164 = digits.length === 10 ? `91${digits}` : digits;
    const dueLine = account.dueDate ? `\nDue Date: ${account.dueDate}` : '';
    const msg = `Namaste ${account.customerName},\nThis is a friendly payment reminder from *${shopName}*.\n\nPending Khata (Udhaar) Balance: *₹${account.balance.toLocaleString('en-IN')}*${dueLine}\n\nPlease settle at your convenience. Thank you!`;
    return `https://wa.me/${e164}?text=${encodeURIComponent(msg)}`;
  },
};
