import { Request, Response } from 'express';
import { AuditLog } from '../models/AuditLog.js';
import { AuthRequest } from '../middleware/auth.js';

export const getAuditLogs = async (req: Request, res: Response): Promise<void> => {
  try {
    const { actionType, limit = 100 } = req.query;
    const filter: Record<string, any> = {};

    if (actionType) filter.actionType = actionType;

    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(Number(limit));

    const formatted = logs.map((l) => ({
      id: l.customId,
      timestamp: l.timestamp,
      userId: l.userId,
      userName: l.userName,
      role: l.role,
      actionType: l.actionType,
      details: l.details,
      ipOrTerminal: l.ipOrTerminal,
    }));

    res.json({ success: true, count: formatted.length, data: formatted });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createAuditLog = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { actionType, details } = req.body;

    const log = new AuditLog({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'u-1',
      userName: req.user?.name || 'Staff',
      role: req.user?.role || 'cashier',
      actionType,
      details,
      ipOrTerminal: req.ip || 'Terminal-1',
    });

    await log.save();
    res.status(201).json({ success: true, data: log });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
