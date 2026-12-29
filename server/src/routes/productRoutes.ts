import { Router } from 'express';
import {
  adjustStock,
  applyMarkdown,
  createProduct,
  getProductByBarcode,
  getProducts,
  lookupBarcodeOpenFoodFacts,
  updateProduct,
} from '../controllers/productController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', getProducts);
router.get('/barcode/:barcode', getProductByBarcode);
router.get('/lookup-barcode/:barcode', lookupBarcodeOpenFoodFacts);

router.post('/', authenticate, requireRole(['manager', 'owner']), createProduct);
router.put('/:id', authenticate, requireRole(['manager', 'owner']), updateProduct);
router.patch('/:id/markdown', authenticate, requireRole(['manager', 'owner']), applyMarkdown);
router.post('/:id/adjust-stock', authenticate, requireRole(['manager', 'owner']), adjustStock);
router.patch('/adjust', authenticate, requireRole(['manager', 'owner']), adjustStock);

export default router;
