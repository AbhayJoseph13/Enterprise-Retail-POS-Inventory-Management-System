import { Router } from 'express';
import {
  getSchedules,
  createShift,
  updateShift,
  deleteShift,
  clockIn,
  clockOut,
  getPayrollExport,
  aiSuggestCoverage,
} from '../controllers/scheduleController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, getSchedules);
router.post('/', authenticate, requireRole(['manager', 'owner']), createShift);
router.put('/:id', authenticate, requireRole(['manager', 'owner']), updateShift);
router.delete('/:id', authenticate, requireRole(['manager', 'owner']), deleteShift);
router.post('/clock-in', authenticate, clockIn);
router.post('/clock-out', authenticate, clockOut);
router.get('/payroll-export', authenticate, requireRole(['manager', 'owner']), getPayrollExport);
router.get('/ai-suggest', authenticate, aiSuggestCoverage);

export default router;

