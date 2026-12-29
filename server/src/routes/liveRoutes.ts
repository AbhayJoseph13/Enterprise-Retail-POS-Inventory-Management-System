import { Router } from 'express';
import { getLiveStats, incrementFootfall } from '../controllers/liveController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/stats', authenticate, getLiveStats);
router.post('/footfall/increment', authenticate, incrementFootfall);

export default router;

