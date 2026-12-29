import { Router } from 'express';
import {
  closeShift,
  getCurrentShift,
  getShiftHistory,
  openShift,
  recordCashDrop,
} from '../controllers/shiftController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/open', authenticate, openShift);
router.get('/current', authenticate, getCurrentShift);
router.post('/cash-drop', authenticate, recordCashDrop);
router.post('/close', authenticate, closeShift);
router.get('/history', authenticate, requireRole(['manager', 'owner']), getShiftHistory);

export default router;
