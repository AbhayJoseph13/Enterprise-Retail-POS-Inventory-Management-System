import { Router } from 'express';
import {
  getTransfers,
  createTransfer,
  approveTransfer,
  shipTransfer,
  receiveTransfer,
  aiSuggestTransfers,
} from '../controllers/transferController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, getTransfers);
router.post('/', authenticate, requireRole(['manager', 'owner']), createTransfer);
router.put('/:id/approve', authenticate, requireRole(['manager', 'owner']), approveTransfer);
router.put('/:id/ship', authenticate, requireRole(['manager', 'owner']), shipTransfer);
router.put('/:id/receive', authenticate, requireRole(['manager', 'owner']), receiveTransfer);
router.get('/ai-suggest', authenticate, aiSuggestTransfers);

export default router;

