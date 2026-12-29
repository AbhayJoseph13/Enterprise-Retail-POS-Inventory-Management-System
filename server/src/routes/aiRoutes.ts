import { Router } from 'express';
import { askCopilot } from '../controllers/aiCopilotController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

const aiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: 'AI Copilot rate limit reached. Please wait a minute.',
});

router.post('/copilot', aiLimiter, authenticate, requireRole(['cashier', 'manager', 'owner']), askCopilot);

export default router;

