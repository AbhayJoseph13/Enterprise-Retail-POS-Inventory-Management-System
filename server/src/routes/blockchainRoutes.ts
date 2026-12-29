import { Router } from 'express';
import {
  advanceStage,
  recordHandoff,
  getBatchHistory,
  verifyBatch,
  triggerRecall,
  getStats,
  getAllBatches,
} from '../controllers/blockchainController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/stats', getStats);
router.get('/batches', getAllBatches);
router.get('/verify/:batchNumber', verifyBatch);
router.get('/batch/:batchNumber/verify', verifyBatch);
router.get('/batch/:batchNumber/history', getBatchHistory);

// Protected actions: requires authentication for handoff logging and stage transitions
router.post('/record-handoff', authenticate, recordHandoff);
router.post('/handoff', authenticate, recordHandoff);
router.post('/advance-stage', authenticate, advanceStage);

// Recall action: requires manager or owner
router.post('/recall', authenticate, requireRole(['manager', 'owner']), triggerRecall);
router.post('/batch/:batchNumber/recall', authenticate, requireRole(['manager', 'owner']), triggerRecall);

export default router;
