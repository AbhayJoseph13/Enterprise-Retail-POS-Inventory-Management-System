import { Router } from 'express';
import {
  getProductForecast,
  getReorderRecommendations,
  autoGeneratePurchaseOrders,
  getExpiryMarkdownAnalysis,
  applyMarkdown,
} from '../controllers/forecastController.js';

const router = Router();

router.get('/reorder/recommendations', getReorderRecommendations);
router.post('/reorder/auto-generate-pos', autoGeneratePurchaseOrders);
router.get('/expiry/markdowns', getExpiryMarkdownAnalysis);
router.post('/expiry/apply-markdown', applyMarkdown);
router.get('/product/:productId', getProductForecast);
router.get('/:productId', getProductForecast);

export default router;
