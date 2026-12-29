import { Router } from 'express';
import { getRules, getRecommendations, recompute } from '../controllers/basketController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/rules', getRules);
router.get('/recommend', getRecommendations);
router.post('/recompute', authenticate, requireRole(['manager', 'owner']), recompute);

export default router;

