import { Router } from 'express';
import {
  generateInsights,
  sendNewsletter,
  getLatestInsights,
} from '../controllers/insightsController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/generate', authenticate, requireRole(['owner', 'manager']), generateInsights);
router.post('/send', authenticate, requireRole(['owner']), sendNewsletter);
router.get('/latest', authenticate, requireRole(['owner', 'manager']), getLatestInsights);

export default router;

