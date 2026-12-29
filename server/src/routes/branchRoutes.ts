import { Router } from 'express';
import {
  createBranch,
  createStockTransfer,
  dispatchStockTransfer,
  getBranchDistance,
  getBranches,
  getConsolidatedAnalytics,
  getStockTransfers,
  receiveStockTransfer,
  syncOfflineTransactionsBulk,
} from '../controllers/branchController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

// Store Branches
router.get('/branches/distance', authenticate, getBranchDistance);
router.get('/branches/consolidated-analytics', authenticate, requireRole(['manager', 'owner']), getConsolidatedAnalytics);
router.get('/branches', authenticate, getBranches);
router.post('/branches', authenticate, requireRole(['owner']), createBranch);

// Inter-Store Stock Transfers (STN)
router.get('/transfers', authenticate, getStockTransfers);
router.post('/transfers', authenticate, requireRole(['manager', 'owner']), createStockTransfer);
router.patch('/transfers/:id/dispatch', authenticate, requireRole(['manager', 'owner']), dispatchStockTransfer);
router.patch('/transfers/:id/receive', authenticate, requireRole(['manager', 'owner']), receiveStockTransfer);

// Offline-First Sync Endpoint
router.post('/transactions/sync-bulk', authenticate, requireRole(['cashier', 'manager', 'owner']), syncOfflineTransactionsBulk);

export default router;
