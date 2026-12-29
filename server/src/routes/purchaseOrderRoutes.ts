import { Router } from 'express';
import {
  approvePurchaseOrder,
  createPurchaseOrder,
  getPurchaseOrders,
  receiveGoods,
} from '../controllers/purchaseOrderController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, getPurchaseOrders);
router.post('/', authenticate, createPurchaseOrder);
router.patch('/:id/approve', authenticate, requireRole(['manager', 'owner']), approvePurchaseOrder);
router.post('/:id/approve', authenticate, requireRole(['manager', 'owner']), approvePurchaseOrder);
router.post('/:id/receive', authenticate, receiveGoods);

export default router;
