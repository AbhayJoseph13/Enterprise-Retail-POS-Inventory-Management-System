import { Router } from 'express';
import {
  checkout,
  getTransactionByInvoice,
  getTransactions,
  overrideDiscount,
} from '../controllers/transactionController.js';
import { syncOfflineTransactionsBulk } from '../controllers/branchController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/checkout', authenticate, requireRole(['cashier', 'manager', 'owner']), checkout);
router.post('/', authenticate, requireRole(['cashier', 'manager', 'owner']), checkout);
router.post('/sync-bulk', authenticate, syncOfflineTransactionsBulk);
router.post('/discounts/override', authenticate, requireRole(['manager', 'owner']), overrideDiscount);
router.get('/', authenticate, getTransactions);
router.get('/:invoiceNumber', authenticate, getTransactionByInvoice);

export default router;
