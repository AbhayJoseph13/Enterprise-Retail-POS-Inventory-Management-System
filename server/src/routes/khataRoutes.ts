import { Router } from 'express';
import {
  addKhataTransaction,
  createKhataAccount,
  deleteKhataAccount,
  getKhataAccounts,
  getKhataSummary,
  getKhataTransactions,
  updateKhataAccount,
} from '../controllers/khataController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, getKhataAccounts);
router.get('/summary', authenticate, getKhataSummary);
router.post('/', authenticate, requireRole(['cashier', 'manager', 'owner']), createKhataAccount);
router.patch('/:id', authenticate, requireRole(['manager', 'owner']), updateKhataAccount);
router.get('/:id/transactions', authenticate, getKhataTransactions);
router.post('/:id/transactions', authenticate, requireRole(['cashier', 'manager', 'owner']), addKhataTransaction);
router.delete('/:id', authenticate, requireRole(['manager', 'owner']), deleteKhataAccount);

export default router;
