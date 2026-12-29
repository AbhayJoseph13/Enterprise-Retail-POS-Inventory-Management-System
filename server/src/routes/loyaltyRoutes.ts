import { Router } from 'express';
import {
  findOrCreateCustomer,
  getCustomerProfile,
  earnPoints,
  redeemPoints,
  getCustomerHistory,
  getLeaderboard,
  createCoupon,
  validateCoupon,
  updateCustomerTier,
} from '../controllers/loyaltyController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

// Customer Profile & Lookup (Accessible to POS cashier and staff)
router.post('/customers', authenticate, findOrCreateCustomer);
router.get('/customers/:phone', authenticate, getCustomerProfile);
router.get('/customers/:phone/history', authenticate, getCustomerHistory);
router.put('/customers/:phone/tier', authenticate, updateCustomerTier);

// Points Operations (manual adjustments restricted to manager/owner; sales auto-earn happens server-side)
router.post('/earn', authenticate, requireRole(['manager', 'owner']), earnPoints);
router.post('/redeem', authenticate, requireRole(['manager', 'owner']), redeemPoints);

// Leaderboard & Analytics (Owner / Manager)
router.get('/leaderboard', authenticate, requireRole(['manager', 'owner']), getLeaderboard);

// Coupons
router.post('/coupons', authenticate, requireRole(['manager', 'owner']), createCoupon);
router.post('/coupons/validate', authenticate, validateCoupon);

export default router;

