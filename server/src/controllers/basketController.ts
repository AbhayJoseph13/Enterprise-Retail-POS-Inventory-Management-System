import { Request, Response } from 'express';
import cron from 'node-cron';
import { basketAnalysisService } from '../services/basketAnalysisService.js';

export const getRules = async (req: Request, res: Response): Promise<void> => {
  try {
    const storeId = (req.query.storeId as string) || 'all';
    const limit = parseInt(req.query.limit as string, 10) || 50;

    const rules = await basketAnalysisService.getTopRules(storeId, limit);
    res.json({
      success: true,
      data: rules,
      count: rules.length,
    });
  } catch (error: any) {
    console.error('[BasketController] getRules error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch association rules', error: error.message });
  }
};

export const getRecommendations = async (req: Request, res: Response): Promise<void> => {
  try {
    const productIdsParam = (req.query.productIds as string) || '';
    const storeId = (req.query.storeId as string) || 'all';
    const limit = parseInt(req.query.limit as string, 10) || 5;

    const productIds = productIdsParam
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    const recommendations = await basketAnalysisService.getRecommendations(productIds, storeId, limit);

    res.json({
      success: true,
      data: recommendations,
      count: recommendations.length,
    });
  } catch (error: any) {
    console.error('[BasketController] getRecommendations error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch recommendations', error: error.message });
  }
};

export const recompute = async (req: Request, res: Response): Promise<void> => {
  try {
    const storeId = (req.body.storeId as string) || 'all';
    const rules = await basketAnalysisService.recomputeRules(storeId);

    res.json({
      success: true,
      message: 'Market Basket association rules recomputed successfully',
      count: rules.length,
      data: rules.slice(0, 50),
    });
  } catch (error: any) {
    console.error('[BasketController] recompute error:', error);
    res.status(500).json({ success: false, message: 'Failed to recompute rules', error: error.message });
  }
};

// Auto-recompute daily at 2:00 AM using node-cron
cron.schedule('0 2 * * *', async () => {
  try {
    console.log('[Cron] Running scheduled daily 2 AM Market Basket Analysis recompute...');
    await basketAnalysisService.recomputeRules('all');
  } catch (err) {
    console.error('[Cron] Market basket nightly recompute failed:', err);
  }
});

