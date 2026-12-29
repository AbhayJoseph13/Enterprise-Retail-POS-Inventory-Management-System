import { Router } from 'express';
import {
  createOrder,
  getCashfreeConfig,
  getOrderStatus,
  handleWebhook,
  verifyPayment,
} from '../controllers/cashfreeController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/cashfree/config', getCashfreeConfig);
router.post('/cashfree/create-order', authenticate, createOrder);
router.post('/cashfree/verify', authenticate, verifyPayment);
router.get('/cashfree/order-status/:orderId', authenticate, getOrderStatus);
router.post('/cashfree/webhook', handleWebhook);

export default router;
