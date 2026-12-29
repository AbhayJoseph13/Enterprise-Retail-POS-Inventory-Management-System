import { Request, Response } from 'express';
import { blockchainService, SupplyChainStage } from '../blockchain/blockchainService.js';
import { AuthRequest } from '../middleware/auth.js';

export const advanceStage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { batchNumber, nextStage, location, handlerName, tempCelsius } = req.body;

    if (!batchNumber || !nextStage || !location) {
      res.status(400).json({ success: false, message: 'batchNumber, nextStage, and location are required' });
      return;
    }

    const handler = handlerName || req.user?.name || 'Supply Chain Operator';
    const record = await blockchainService.advanceStage(
      String(batchNumber),
      String(nextStage).toUpperCase() as SupplyChainStage,
      String(location),
      String(handler),
      tempCelsius ? String(tempCelsius) : 'Ambient'
    );

    res.json({
      success: true,
      message: `Batch advanced to ${record.stage} stage`,
      data: record,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const recordHandoff = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { batchNumber, location, handlerName, action, tempCelsius } = req.body;

    if (!batchNumber || !location || !action) {
      res.status(400).json({ success: false, message: 'batchNumber, location, and action are required' });
      return;
    }

    const handler = handlerName || req.user?.name || 'Supply Chain Auditor';
    const record = await blockchainService.recordHandoff(
      batchNumber,
      location,
      handler,
      action,
      tempCelsius
    );

    res.json({
      success: true,
      message: 'Custody handoff immutably recorded on ledger',
      data: record,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getBatchHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    const batchNumber = String(req.params.batchNumber);
    const history = blockchainService.getBatchHistory(batchNumber);
    res.json({
      success: true,
      batchNumber,
      data: history,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const verifyBatch = async (req: Request, res: Response): Promise<void> => {
  try {
    const batchNumber = String(req.params.batchNumber);
    const result = blockchainService.verifyBatch(batchNumber);
    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const triggerRecall = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { batchNumber, reason } = req.body;

    if (!batchNumber || !reason) {
      res.status(400).json({ success: false, message: 'batchNumber and reason are required' });
      return;
    }

    const initiator = req.user?.name || 'Quality Assurance Executive';
    const result = blockchainService.triggerRecall(batchNumber, reason, initiator);

    res.json({
      success: result.success,
      message: result.message,
      data: result.recallRecord,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getStats = async (_req: Request, res: Response): Promise<void> => {
  try {
    const status = blockchainService.getStatus();
    res.json({
      success: true,
      data: status,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAllBatches = async (_req: Request, res: Response): Promise<void> => {
  try {
    const batches = blockchainService.getAllBatches();
    res.json({
      success: true,
      data: batches,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
