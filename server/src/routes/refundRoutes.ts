import { Router } from 'express';
import { getRefunds, processRefund } from '../controllers/refundController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/', authenticate, requireRole(['manager', 'owner']), processRefund);
router.get('/', authenticate, getRefunds);

export default router;
