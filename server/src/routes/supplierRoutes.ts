import { Router } from 'express';
import { createSupplier, getSuppliers, updateSupplier } from '../controllers/supplierController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, getSuppliers);
router.post('/', authenticate, requireRole(['manager', 'owner']), createSupplier);
router.put('/:id', authenticate, requireRole(['manager', 'owner']), updateSupplier);

export default router;
