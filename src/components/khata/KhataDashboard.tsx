import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { khataService } from '../../services/khataService';
import {
  KhataAccount,
  KhataPaymentMode,
  KhataTransaction,
  KhataTxnType,
} from '../../types/khata';

type FilterMode = 'all' | 'pending' | 'overdue' | 'settled';

export const KhataDashboard: React.FC = () => {
  const { ownerProfile } = useAuth();
  const toast = useToast();

  const [accounts, setAccounts] = useState<KhataAccount[]>(() => khataService.getAccountsLocal());
  const [allTxns, setAllTxns] = useState<KhataTransaction[]>(() => khataService.getTransactionsLocal());
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const local = khataService.getAccountsLocal();
    return local[0]?.id || null;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  // Add Customer Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newCreditLimit, setNewCreditLimit] = useState('5000');
  const [newOpeningBalance, setNewOpeningBalance] = useState('0');
  const [newDueDate, setNewDueDate] = useState('');
  const [newNotes, setNewNotes] = useState('');

  // Record Transaction Modal
  const [txnModalType, setTxnModalType] = useState<KhataTxnType | null>(null);
  const [txnAmount, setTxnAmount] = useState('');
  const [txnPaymentMode, setTxnPaymentMode] = useState<KhataPaymentMode>('cash');
  const [txnInvoice, setTxnInvoice] = useState('');
  const [txnDueDate, setTxnDueDate] = useState('');
  const [txnNotes, setTxnNotes] = useState('');

  // Inline Delete Confirm (no native confirm())
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    khataService.fetchAccounts().then((loaded) => {
      if (!active) return;
      setAccounts(loaded);
      if (loaded.length > 0 && !selectedId) {
        setSelectedId(loaded[0].id);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    khataService.fetchTransactions(selectedId).then((txns) => {
      if (!active) return;
      setAllTxns((prev) => {
        const others = prev.filter((t) => t.accountId !== selectedId);
        return [...txns, ...others];
      });
    });
    return () => {
      active = false;
    };
  }, [selectedId]);

  const todayStr = new Date().toISOString().slice(0, 10);

  const summary = useMemo(
    () => khataService.computeSummary(accounts, allTxns),
    [accounts, allTxns]
  );

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts
      .filter((a) => {
        if (filterMode === 'pending' && a.balance <= 0) return false;
        if (filterMode === 'settled' && a.balance > 0) return false;
        if (filterMode === 'overdue' && !(a.balance > 0 && a.dueDate && a.dueDate < todayStr)) return false;
        if (!q) return true;
        return (
          a.customerName.toLowerCase().includes(q) ||
          a.phone.toLowerCase().includes(q) ||
          (a.address || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.balance - a.balance);
  }, [accounts, searchQuery, filterMode, todayStr]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedId) || null,
    [accounts, selectedId]
  );

  const selectedTxns = useMemo(
    () =>
      allTxns
        .filter((t) => t.accountId === selectedId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [allTxns, selectedId]
  );

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) {
      toast.warning('Please enter customer name and phone number.');
      return;
    }

    try {
      const created = await khataService.createAccount({
        customerName: newName,
        phone: newPhone,
        address: newAddress,
        creditLimit: Number(newCreditLimit) || 5000,
        openingBalance: Number(newOpeningBalance) || 0,
        dueDate: newDueDate || undefined,
        notes: newNotes || undefined,
      });

      setAccounts((prev) => [created, ...prev]);
      setAllTxns(khataService.getTransactionsLocal());
      setSelectedId(created.id);
      setIsAddModalOpen(false);
      setNewName('');
      setNewPhone('');
      setNewAddress('');
      setNewCreditLimit('5000');
      setNewOpeningBalance('0');
      setNewDueDate('');
      setNewNotes('');
      toast.success(`Khata created for ${created.customerName}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create Khata account');
    }
  };

  const openTxnModal = (type: KhataTxnType) => {
    setTxnModalType(type);
    setTxnAmount('');
    setTxnPaymentMode(type === 'udhaar' ? 'credit' : 'cash');
    setTxnInvoice('');
    setTxnDueDate(selectedAccount?.dueDate || '');
    setTxnNotes('');
  };

  const handleRecordTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount || !txnModalType) return;

    const amount = Number(txnAmount);
    if (!amount || amount <= 0) {
      toast.warning('Enter a valid amount greater than ₹0.');
      return;
    }

    try {
      const { account, transaction } = await khataService.recordTransaction(selectedAccount.id, {
        type: txnModalType,
        amount,
        paymentMode: txnPaymentMode,
        invoiceNumber: txnInvoice || undefined,
        notes: txnNotes || undefined,
        dueDate: txnModalType === 'udhaar' && txnDueDate ? txnDueDate : undefined,
      });

      setAccounts((prev) => prev.map((a) => (a.id === account.id ? account : a)));
      setAllTxns((prev) => [transaction, ...prev]);
      setTxnModalType(null);
      toast.success(
        txnModalType === 'udhaar'
          ? `Recorded ₹${amount.toLocaleString('en-IN')} Udhaar for ${account.customerName}`
          : `Collected ₹${amount.toLocaleString('en-IN')} from ${account.customerName}`
      );
    } catch (err: any) {
      toast.error(err?.message || 'Failed to record Khata entry');
    }
  };

  const handleDeleteAccount = async (id: string) => {
    await khataService.deleteAccount(id);
    const next = accounts.filter((a) => a.id !== id);
    setAccounts(next);
    setConfirmDeleteId(null);
    if (selectedId === id) {
      setSelectedId(next[0]?.id || null);
    }
    toast.success('Khata account archived');
  };

  const handleExportPassbook = () => {
    if (!selectedAccount) return;
    const header = ['Date', 'Type', 'Amount (INR)', 'Mode', 'Invoice', 'Balance After', 'Notes'];
    const rows = selectedTxns.map((t) => [
      new Date(t.createdAt).toLocaleString('en-IN'),
      t.type === 'udhaar' ? 'YOU GAVE (UDHAAR)' : 'YOU GOT (PAYMENT)',
      t.amount.toFixed(2),
      t.paymentMode.toUpperCase(),
      t.invoiceNumber || '',
      t.balanceAfter.toFixed(2),
      (t.notes || '').replace(/,/g, ' '),
    ]);
    const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Khata_${selectedAccount.customerName.replace(/\s+/g, '_')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Passbook exported as CSV');
  };

  const isOverdue = (a: KhataAccount) => Boolean(a.balance > 0 && a.dueDate && a.dueDate < todayStr);
  const creditUtilization = (a: KhataAccount) =>
    a.creditLimit > 0 ? Math.min(100, Math.round((Math.max(0, a.balance) / a.creditLimit) * 100)) : 0;

  return (
    <div style={{ padding: '24px', maxWidth: '1440px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1
            style={{
              margin: 0,
              fontFamily: 'var(--display)',
              fontSize: '1.65rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              color: 'var(--ink)',
            }}
          >
            <BookOpen size={24} /> Khata & Udhaar Management
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.875rem', color: 'var(--ink-muted)' }}>
            Track customer credit accounts, record Udhaar & repayments, and send payment reminders.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setIsAddModalOpen(true)}
          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <Plus size={16} /> Add Customer Khata
        </button>
      </div>

      {/* KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
        <div className="card" style={{ padding: '16px', background: 'var(--paper)', border: '1.5px solid var(--ink-border)' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ArrowUpRight size={14} color="#dc2626" /> TOTAL PENDING UDHAAR
          </div>
          <div className="font-mono" style={{ fontSize: '1.65rem', fontWeight: 800, color: '#dc2626', marginTop: '6px' }}>
            ₹{summary.totalPendingUdhaar.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '4px' }}>
            Across {summary.customersWithBalance} customer(s)
          </div>
        </div>

        <div className="card" style={{ padding: '16px', background: 'var(--paper)', border: '1.5px solid var(--ink-border)' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ArrowDownLeft size={14} color="#059669" /> COLLECTED TODAY
          </div>
          <div className="font-mono" style={{ fontSize: '1.65rem', fontWeight: 800, color: '#059669', marginTop: '6px' }}>
            ₹{summary.collectedToday.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '4px' }}>
            Cash, UPI & card repayments
          </div>
        </div>

        <div className="card" style={{ padding: '16px', background: 'var(--paper)', border: '1.5px solid var(--ink-border)' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Users size={14} /> ACTIVE KHATA ACCOUNTS
          </div>
          <div className="font-mono" style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--ink)', marginTop: '6px' }}>
            {summary.activeCustomers}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '4px' }}>
            {summary.activeCustomers - summary.customersWithBalance} fully settled
          </div>
        </div>

        <div className="card" style={{ padding: '16px', background: 'var(--paper)', border: '1.5px solid var(--ink-border)' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertCircle size={14} color="#d97706" /> OVERDUE ACCOUNTS
          </div>
          <div className="font-mono" style={{ fontSize: '1.65rem', fontWeight: 800, color: summary.overdueCount > 0 ? '#d97706' : 'var(--ink)', marginTop: '6px' }}>
            {summary.overdueCount}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '4px' }}>
            Past promised due date
          </div>
        </div>
      </div>

      {/* Main Split Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 380px) 1fr', gap: '20px', alignItems: 'start' }}>
        {/* Left: Customer List */}
        <div className="card" style={{ padding: '16px', background: 'var(--paper)', border: '1.5px solid var(--ink-border)' }}>
          <div style={{ position: 'relative', marginBottom: '12px' }}>
            <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }} />
            <input
              type="text"
              className="input-field"
              placeholder="Search name or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '32px', width: '100%' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
            {(['all', 'pending', 'overdue', 'settled'] as FilterMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`btn btn-sm ${filterMode === mode ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFilterMode(mode)}
                style={{ fontSize: '0.75rem', textTransform: 'capitalize' }}
              >
                {mode}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '520px', overflowY: 'auto' }}>
            {filteredAccounts.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.85rem' }}>
                No Khata accounts match this filter.
              </div>
            ) : (
              filteredAccounts.map((acc) => {
                const active = acc.id === selectedId;
                const overdue = isOverdue(acc);
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setSelectedId(acc.id)}
                    style={{
                      textAlign: 'left',
                      width: '100%',
                      padding: '12px',
                      borderRadius: '10px',
                      border: `1.5px solid ${active ? 'var(--ink)' : 'var(--hairline)'}`,
                      background: active ? 'var(--paper-container)' : 'var(--paper)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {acc.customerName}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>{acc.phone}</span>
                        {overdue && (
                          <span style={{ fontSize: '0.65rem', fontWeight: 700, color: '#b45309', background: 'rgba(245, 158, 11, 0.16)', padding: '1px 6px', borderRadius: '4px' }}>
                            OVERDUE
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div
                        className="font-mono"
                        style={{
                          fontWeight: 800,
                          fontSize: '0.95rem',
                          color: acc.balance > 0 ? '#dc2626' : '#059669',
                        }}
                      >
                        ₹{acc.balance.toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>
                        {acc.balance > 0 ? 'Due' : 'Settled'}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Passbook */}
        <div className="card" style={{ padding: '20px', background: 'var(--paper)', border: '1.5px solid var(--ink-border)' }}>
          {!selectedAccount ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--ink-muted)' }}>
              <BookOpen size={36} style={{ opacity: 0.4, marginBottom: '12px' }} />
              <div style={{ fontWeight: 600 }}>Select a customer or add a new Khata account</div>
            </div>
          ) : (
            <>
              {/* Account Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', paddingBottom: '16px', borderBottom: '1px solid var(--hairline)' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--ink)' }}>
                    {selectedAccount.customerName}
                  </h2>
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '4px', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Phone size={13} /> {selectedAccount.phone}
                    </span>
                    {selectedAccount.dueDate && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: isOverdue(selectedAccount) ? '#dc2626' : 'var(--ink-muted)', fontWeight: isOverdue(selectedAccount) ? 700 : 400 }}>
                        <Calendar size={13} /> Due: {selectedAccount.dueDate}
                      </span>
                    )}
                  </div>
                  {selectedAccount.address && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: '4px' }}>
                      {selectedAccount.address}
                    </div>
                  )}
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                    Current Pending Balance
                  </div>
                  <div className="font-mono" style={{ fontSize: '1.9rem', fontWeight: 900, color: selectedAccount.balance > 0 ? '#dc2626' : '#059669' }}>
                    ₹{selectedAccount.balance.toLocaleString('en-IN')}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                    Credit Limit: ₹{selectedAccount.creditLimit.toLocaleString('en-IN')} ({creditUtilization(selectedAccount)}% used)
                  </div>
                </div>
              </div>

              {/* Credit Utilization Bar */}
              <div style={{ margin: '14px 0' }}>
                <div style={{ height: '8px', borderRadius: '999px', background: 'var(--paper-container)', overflow: 'hidden', border: '1px solid var(--hairline)' }}>
                  <div
                    style={{
                      width: `${creditUtilization(selectedAccount)}%`,
                      height: '100%',
                      background: creditUtilization(selectedAccount) >= 80 ? '#dc2626' : creditUtilization(selectedAccount) >= 50 ? '#d97706' : '#059669',
                      transition: 'width 0.25s ease',
                    }}
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => openTxnModal('udhaar')}
                  style={{ backgroundColor: '#dc2626', borderColor: '#dc2626', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <ArrowUpRight size={16} /> Give Udhaar (You Gave)
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => openTxnModal('payment')}
                  style={{ backgroundColor: '#059669', borderColor: '#059669', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <ArrowDownLeft size={16} /> Receive Payment (You Got)
                </button>
                {selectedAccount.balance > 0 && (
                  <a
                    href={khataService.buildWhatsAppReminderUrl(selectedAccount, ownerProfile?.shopName)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary"
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}
                  >
                    <MessageCircle size={15} /> WhatsApp Reminder
                  </a>
                )}
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleExportPassbook}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Download size={15} /> Export CSV
                </button>
                {confirmDeleteId === selectedAccount.id ? (
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => handleDeleteAccount(selectedAccount.id)}
                      style={{ background: '#dc2626', color: '#fff', border: '1px solid #dc2626' }}
                    >
                      Confirm Archive
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setConfirmDeleteId(selectedAccount.id)}
                    style={{ marginLeft: 'auto', color: '#dc2626', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Trash2 size={15} /> Archive
                  </button>
                )}
              </div>

              {/* Passbook Timeline */}
              <h3 style={{ margin: '0 0 10px', fontSize: '0.9rem', fontWeight: 700, color: 'var(--ink)' }}>
                Passbook Entries ({selectedTxns.length})
              </h3>
              {selectedTxns.length === 0 ? (
                <div style={{ padding: '28px', textAlign: 'center', color: 'var(--ink-muted)', background: 'var(--paper-container)', borderRadius: '8px' }}>
                  <CheckCircle2 size={22} style={{ marginBottom: '6px', opacity: 0.6 }} />
                  <div style={{ fontSize: '0.85rem' }}>No Udhaar or payment entries yet.</div>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1.5px solid var(--ink-border)', textAlign: 'left', color: 'var(--ink-muted)', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                        <th style={{ padding: '8px' }}>Date</th>
                        <th style={{ padding: '8px' }}>Details</th>
                        <th style={{ padding: '8px' }}>Mode</th>
                        <th style={{ padding: '8px', textAlign: 'right' }}>You Gave</th>
                        <th style={{ padding: '8px', textAlign: 'right' }}>You Got</th>
                        <th style={{ padding: '8px', textAlign: 'right' }}>Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedTxns.map((t) => (
                        <tr key={t.id} style={{ borderBottom: '1px solid var(--hairline)' }}>
                          <td style={{ padding: '10px 8px', whiteSpace: 'nowrap', color: 'var(--ink-muted)', fontSize: '0.78rem' }}>
                            {new Date(t.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                          </td>
                          <td style={{ padding: '10px 8px', color: 'var(--ink)' }}>
                            <div style={{ fontWeight: 600 }}>{t.notes || (t.type === 'udhaar' ? 'Credit Sale (Udhaar)' : 'Payment Received')}</div>
                            {t.invoiceNumber && (
                              <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                                {t.invoiceNumber}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '10px 8px' }}>
                            <span style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', padding: '2px 6px', borderRadius: '4px', background: 'var(--paper-container)', color: 'var(--ink)' }}>
                              {t.paymentMode}
                            </span>
                          </td>
                          <td className="font-mono" style={{ padding: '10px 8px', textAlign: 'right', color: '#dc2626', fontWeight: 700 }}>
                            {t.type === 'udhaar' ? `₹${t.amount.toLocaleString('en-IN')}` : '—'}
                          </td>
                          <td className="font-mono" style={{ padding: '10px 8px', textAlign: 'right', color: '#059669', fontWeight: 700 }}>
                            {t.type === 'payment' ? `₹${t.amount.toLocaleString('en-IN')}` : '—'}
                          </td>
                          <td className="font-mono" style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 700, color: 'var(--ink)' }}>
                            ₹{t.balanceAfter.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add Customer Modal */}
      {isAddModalOpen && (
        <div className="modal-overlay" onClick={() => setIsAddModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '460px', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wallet size={18} /> Add Customer Khata
              </h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsAddModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateAccount} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>Customer Name *</label>
                <input className="input-field" style={{ width: '100%' }} value={newName} onChange={(e) => setNewName(e.target.value)} required placeholder="e.g. Rajesh Verma" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>Phone Number *</label>
                <input className="input-field font-mono" style={{ width: '100%' }} value={newPhone} onChange={(e) => setNewPhone(e.target.value)} required placeholder="9876543210" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>Credit Limit (₹)</label>
                  <input type="number" min="0" className="input-field font-mono" style={{ width: '100%' }} value={newCreditLimit} onChange={(e) => setNewCreditLimit(e.target.value)} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>Opening Udhaar (₹)</label>
                  <input type="number" min="0" className="input-field font-mono" style={{ width: '100%' }} value={newOpeningBalance} onChange={(e) => setNewOpeningBalance(e.target.value)} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>Promised Due Date</label>
                  <input type="date" className="input-field" style={{ width: '100%' }} value={newDueDate} onChange={(e) => setNewDueDate(e.target.value)} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>Address / Area</label>
                  <input className="input-field" style={{ width: '100%' }} value={newAddress} onChange={(e) => setNewAddress(e.target.value)} placeholder="Optional" />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>Notes</label>
                <input className="input-field" style={{ width: '100%' }} value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="e.g. Monthly grocery account" />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Khata</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Transaction Modal */}
      {txnModalType && selectedAccount && (
        <div className="modal-overlay" onClick={() => setTxnModalType(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, color: txnModalType === 'udhaar' ? '#dc2626' : '#059669' }}>
                {txnModalType === 'udhaar' ? 'Give Udhaar (You Gave)' : 'Receive Payment (You Got)'}
              </h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTxnModalType(null)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginBottom: '12px' }}>
              Customer: <strong>{selectedAccount.customerName}</strong> • Current Due: <strong className="font-mono">₹{selectedAccount.balance.toLocaleString('en-IN')}</strong>
            </div>
            <form onSubmit={handleRecordTransaction} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>Amount (₹) *</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  className="input-field font-mono"
                  style={{ width: '100%', fontSize: '1.1rem', fontWeight: 700 }}
                  value={txnAmount}
                  onChange={(e) => setTxnAmount(e.target.value)}
                  required
                  autoFocus
                  placeholder="0.00"
                />
              </div>
              {txnModalType === 'payment' && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>Payment Mode</label>
                  <select className="select-field" style={{ width: '100%' }} value={txnPaymentMode} onChange={(e) => setTxnPaymentMode(e.target.value as KhataPaymentMode)}>
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                  </select>
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: txnModalType === 'udhaar' ? '1fr 1fr' : '1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>Invoice # (optional)</label>
                  <input className="input-field font-mono" style={{ width: '100%' }} value={txnInvoice} onChange={(e) => setTxnInvoice(e.target.value)} placeholder="INV-1024" />
                </div>
                {txnModalType === 'udhaar' && (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>Due Date</label>
                    <input type="date" className="input-field" style={{ width: '100%' }} value={txnDueDate} onChange={(e) => setTxnDueDate(e.target.value)} />
                  </div>
                )}
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>Notes</label>
                <input className="input-field" style={{ width: '100%' }} value={txnNotes} onChange={(e) => setTxnNotes(e.target.value)} placeholder={txnModalType === 'udhaar' ? 'Items taken on credit' : 'Part / full repayment'} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setTxnModalType(null)}>Cancel</button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ backgroundColor: txnModalType === 'udhaar' ? '#dc2626' : '#059669', borderColor: txnModalType === 'udhaar' ? '#dc2626' : '#059669' }}
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
