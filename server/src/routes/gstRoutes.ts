import { Router } from 'express';
import { exportGSTR1Json, getGSTR1, getGSTR3B } from '../controllers/gstController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/gstr1', authenticate, requireRole(['manager', 'owner']), getGSTR1);
router.get('/gstr3b', authenticate, requireRole(['manager', 'owner']), getGSTR3B);
router.get('/gstr1/export-json', authenticate, requireRole(['manager', 'owner']), exportGSTR1Json);

export default router;
