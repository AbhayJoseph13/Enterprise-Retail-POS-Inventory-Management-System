import { Router } from 'express';
import { getAnomalies, getUnresolvedCount, resolveAnomaly } from '../controllers/anomalyController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, requireRole(['manager', 'owner']), getAnomalies);
router.get('/unresolved/count', authenticate, getUnresolvedCount);
router.put('/:id/resolve', authenticate, requireRole(['manager', 'owner']), resolveAnomaly);

export default router;

