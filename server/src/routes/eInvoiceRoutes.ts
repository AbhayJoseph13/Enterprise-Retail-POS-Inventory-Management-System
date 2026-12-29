import { Router } from 'express';
import {
  registerEInvoice,
  cancelEInvoice,
  getEInvoiceStatus,
  verifyGSTIN,
} from '../controllers/eInvoiceController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/verify-gstin/:gstin', authenticate, verifyGSTIN);
router.post('/register/:transactionId', authenticate, registerEInvoice);
router.post('/cancel/:irn', authenticate, requireRole(['manager', 'owner']), cancelEInvoice);
router.get('/status/:transactionId', authenticate, getEInvoiceStatus);

export default router;

