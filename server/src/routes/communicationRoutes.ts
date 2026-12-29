import { Router } from 'express';
import {
  sendReceipt,
  sendLowStockAlert,
  sendTelegramAlert,
  sendEmailAlert,
  testConnection,
  getStats,
} from '../controllers/communicationController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

const commLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Messaging rate limit exceeded. Please try again shortly.',
});

router.post('/receipt', commLimiter, authenticate, requireRole(['cashier', 'manager', 'owner']), sendReceipt);
router.post('/low-stock-alert', commLimiter, authenticate, requireRole(['manager', 'owner']), sendLowStockAlert);
router.post('/telegram', commLimiter, authenticate, requireRole(['cashier', 'manager', 'owner']), sendTelegramAlert);
router.post('/email', commLimiter, authenticate, requireRole(['manager', 'owner']), sendEmailAlert);
router.post('/test', commLimiter, authenticate, requireRole(['manager', 'owner']), testConnection);
router.get('/stats', authenticate, requireRole(['manager', 'owner']), getStats);

export default router;

