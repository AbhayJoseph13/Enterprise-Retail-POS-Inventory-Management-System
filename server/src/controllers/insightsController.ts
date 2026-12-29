import { Request, Response } from 'express';
import { insightsNewsletterService } from '../services/insightsNewsletterService.js';

export const generateInsights = async (req: Request, res: Response): Promise<void> => {
  try {
    const { storeId = 'all' } = req.body;
    const result = await insightsNewsletterService.generateWeeklyInsights(storeId);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const sendNewsletter = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone, email } = req.body;
    await insightsNewsletterService.sendWeeklyNewsletter(phone, email);
    res.json({ success: true, message: 'Executive summary dispatched via WhatsApp & Email' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getLatestInsights = async (_req: Request, res: Response): Promise<void> => {
  try {
    const data = insightsNewsletterService.getLatest();
    res.json({ success: true, data });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

