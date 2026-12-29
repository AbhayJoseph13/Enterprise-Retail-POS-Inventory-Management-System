import { Router } from 'express';
import { createBatch, getBatches } from '../controllers/batchController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, getBatches);
router.post('/', authenticate, requireRole(['manager', 'owner', 'inventory_staff']), createBatch);

export default router;
