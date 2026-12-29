import { Router } from 'express';
import {
  changePassword,
  getMe,
  getUsers,
  login,
  loginWithFirebase,
  loginWithPin,
  logout,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts. Please try again in 15 minutes.',
});

router.post('/login', authLimiter, login);
router.post('/login-pin', authLimiter, loginWithPin);
router.post('/firebase-login', authLimiter, loginWithFirebase);
router.post('/change-password', authenticate, changePassword);
router.post('/logout', logout);
router.get('/users', authenticate, getUsers);
router.get('/me', authenticate, getMe);

export default router;
