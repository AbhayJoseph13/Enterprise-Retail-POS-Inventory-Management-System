import { Request, Response } from 'express';
import { KhataAccount } from '../models/KhataAccount.js';
import { KhataTransaction } from '../models/KhataTransaction.js';
import { AuthRequest } from '../middleware/auth.js';

export const getKhataAccounts = async (_req: Request, res: Response): Promise<void> => {
  try {
    const accounts = await KhataAccount.find({ isActive: true }).sort({ balance: -1, updatedAt: -1 });
    res.json({ success: true, count: accounts.length, data: accounts });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getKhataSummary = async (_req: Request, res: Response): Promise<void> => {
  try {
    const accounts = await KhataAccount.find({ isActive: true });
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const todayPayments = await KhataTransaction.find({
      type: 'payment',
      createdAt: { $gte: startOfDay },
    });

    const totalPendingUdhaar = accounts.reduce((sum, a) => sum + Math.max(0, a.balance || 0), 0);
    const collectedToday = todayPayments.reduce((sum, t) => sum + (t.amount || 0), 0);
    const todayStr = new Date().toISOString().slice(0, 10);
    const overdueCount = accounts.filter(
      (a) => a.balance > 0 && a.dueDate && a.dueDate < todayStr
    ).length;

    res.json({
      success: true,
      data: {
        totalPendingUdhaar: Number(totalPendingUdhaar.toFixed(2)),
        collectedToday: Number(collectedToday.toFixed(2)),
        activeCustomers: accounts.length,
        customersWithBalance: accounts.filter((a) => a.balance > 0).length,
        overdueCount,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createKhataAccount = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { customerName, phone, address, creditLimit = 5000, openingBalance = 0, dueDate, notes } = req.body;

    if (!customerName || !String(customerName).trim()) {
      res.status(400).json({ success: false, message: 'Customer name is required.' });
      return;
    }

    const cleanPhone = String(phone || '').trim();
    if (!cleanPhone) {
      res.status(400).json({ success: false, message: 'Customer phone number is required.' });
      return;
    }

    const customId = `khata-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const initialBal = Math.max(0, Number(openingBalance) || 0);

    const account = await KhataAccount.create({
      customId,
      customerName: String(customerName).trim(),
      phone: cleanPhone,
      address: address ? String(address).trim() : undefined,
      creditLimit: Math.max(0, Number(creditLimit) || 5000),
      balance: initialBal,
      totalUdhaarGiven: initialBal,
      totalCollected: 0,
      dueDate: dueDate || undefined,
      notes: notes ? String(notes).trim() : undefined,
      lastTransactionAt: initialBal > 0 ? new Date() : undefined,
    });

    if (initialBal > 0) {
      await KhataTransaction.create({
        customId: `ktxn-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        accountId: customId,
        type: 'udhaar',
        amount: initialBal,
        balanceBefore: 0,
        balanceAfter: initialBal,
        paymentMode: 'credit',
        notes: 'Opening Udhaar balance',
        recordedBy: req.user?.name || 'owner',
      });
    }

    res.status(201).json({ success: true, data: account });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateKhataAccount = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id || '');
    const account = await KhataAccount.findOne({ customId: id, isActive: true });
    if (!account) {
      res.status(404).json({ success: false, message: 'Khata account not found.' });
      return;
    }

    const { customerName, phone, address, creditLimit, dueDate, notes } = req.body;
    if (customerName !== undefined) account.customerName = String(customerName).trim();
    if (phone !== undefined) account.phone = String(phone).trim();
    if (address !== undefined) account.address = String(address).trim();
    if (creditLimit !== undefined) account.creditLimit = Math.max(0, Number(creditLimit) || 0);
    if (dueDate !== undefined) account.dueDate = dueDate || undefined;
    if (notes !== undefined) account.notes = String(notes).trim();

    await account.save();
    res.json({ success: true, data: account });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getKhataTransactions = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id || '');
    const transactions = await KhataTransaction.find({ accountId: id }).sort({ createdAt: -1 }).limit(200);
    res.json({ success: true, count: transactions.length, data: transactions });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const addKhataTransaction = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id || '');
    const { type, amount, paymentMode, invoiceNumber, notes, dueDate } = req.body;

    if (type !== 'udhaar' && type !== 'payment') {
      res.status(400).json({ success: false, message: 'Transaction type must be "udhaar" or "payment".' });
      return;
    }

    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      res.status(400).json({ success: false, message: 'Amount must be greater than 0.' });
      return;
    }

    const account = await KhataAccount.findOne({ customId: id, isActive: true });
    if (!account) {
      res.status(404).json({ success: false, message: 'Khata account not found.' });
      return;
    }

    const balanceBefore = account.balance || 0;
    const balanceAfter =
      type === 'udhaar'
        ? Number((balanceBefore + numericAmount).toFixed(2))
        : Number(Math.max(0, balanceBefore - numericAmount).toFixed(2));

    account.balance = balanceAfter;
    if (type === 'udhaar') {
      account.totalUdhaarGiven = Number(((account.totalUdhaarGiven || 0) + numericAmount).toFixed(2));
      if (dueDate) account.dueDate = dueDate;
    } else {
      account.totalCollected = Number(((account.totalCollected || 0) + numericAmount).toFixed(2));
      if (balanceAfter === 0) account.dueDate = undefined;
    }
    account.lastTransactionAt = new Date();
    await account.save();

    const txn = await KhataTransaction.create({
      customId: `ktxn-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      accountId: id,
      type,
      amount: numericAmount,
      balanceBefore,
      balanceAfter,
      paymentMode: paymentMode || (type === 'udhaar' ? 'credit' : 'cash'),
      invoiceNumber: invoiceNumber ? String(invoiceNumber).trim() : undefined,
      notes: notes ? String(notes).trim() : undefined,
      recordedBy: req.user?.name || 'owner',
    });

    res.status(201).json({ success: true, data: { account, transaction: txn } });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteKhataAccount = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id || '');
    const account = await KhataAccount.findOne({ customId: id });
    if (!account) {
      res.status(404).json({ success: false, message: 'Khata account not found.' });
      return;
    }
    account.isActive = false;
    await account.save();
    res.json({ success: true, message: 'Khata account archived.' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
