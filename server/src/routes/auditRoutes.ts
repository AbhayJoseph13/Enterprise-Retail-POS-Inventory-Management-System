import { Router } from 'express';
import { createAuditLog, getAuditLogs } from '../controllers/auditController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, requireRole(['manager', 'owner']), getAuditLogs);
router.post('/', authenticate, createAuditLog);

export default router;
