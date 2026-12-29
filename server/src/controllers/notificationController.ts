import { Request, Response } from 'express';
import { User, UserRole } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';

interface InAppAlert {
  id: string;
  title: string;
  body: string;
  type: 'LOW_STOCK' | 'NEAR_EXPIRY' | 'PO_APPROVAL' | 'INVENTORY_DISCREPANCY' | 'STOCK_TRANSFER';
  targetRoles: UserRole[];
  targetStoreId?: string;
  timestamp: string;
  data?: Record<string, any>;
  read: boolean;
}

// In-memory active notification store
const activeNotifications: InAppAlert[] = [
  {
    id: 'notif-seed-1',
    title: '⚠️ Critical Low Stock: Amul Butter 500g',
    body: 'Current stock (4 packs) has fallen below Reorder Point (20). Replenishment order recommended.',
    type: 'LOW_STOCK',
    targetRoles: ['inventory_staff', 'manager', 'owner'],
    targetStoreId: 'br-1',
    timestamp: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    read: false,
  },
  {
    id: 'notif-seed-2',
    title: '⏰ Near-Expiry FEFO Alert: Fresh Paneer 200g',
    body: 'Batch #BAT-2026-092 expires in 3 days. Recommend 25% clearance markdown.',
    type: 'NEAR_EXPIRY',
    targetRoles: ['manager', 'inventory_staff', 'owner'],
    targetStoreId: 'br-1',
    timestamp: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    read: false,
  },
  {
    id: 'notif-seed-3',
    title: '📝 Purchase Order Approval Required',
    body: 'PO-2026-104 (₹148,500) exceeds threshold. Awaiting Store Manager authorization.',
    type: 'PO_APPROVAL',
    targetRoles: ['manager', 'owner'],
    targetStoreId: 'br-1',
    timestamp: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    read: false,
  },
];

/**
 * POST /api/notifications/register-token
 * Registers client device FCM token for push notifications
 */
export const registerDeviceToken = async (req: Request, res: Response): Promise<void> => {
  try {
    const { token, userId, role, storeId } = req.body;

    if (!token) {
      res.status(400).json({ success: false, message: 'FCM Token is required' });
      return;
    }

    if (userId) {
      const user = await User.findOne({ customId: userId });
      if (user) {
        if (!user.fcmTokens) user.fcmTokens = [];
        if (!user.fcmTokens.includes(token)) {
          user.fcmTokens.push(token);
          await user.save();
        }
      }
    }

    console.log(`[FCM Notification] Registered push token for role '${role || 'general'}' in store '${storeId || 'all'}'`);
    res.json({
      success: true,
      message: 'FCM token registered successfully',
      role: role || 'general',
      storeId: storeId || 'all',
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/notifications/send
 * Dispatches role-targeted notifications via FCM and internal alert queue
 */
export const sendNotification = async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, body, type, targetRoles, targetStoreId, data } = req.body;

    if (!title || !body || !type) {
      res.status(400).json({ success: false, message: 'title, body, and type are required' });
      return;
    }

    const assignedRoles: UserRole[] = Array.isArray(targetRoles) && targetRoles.length > 0
      ? targetRoles
      : ['manager', 'owner'];

    const newAlert: InAppAlert = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title,
      body,
      type,
      targetRoles: assignedRoles,
      targetStoreId: targetStoreId || 'all',
      timestamp: new Date().toISOString(),
      data: data || {},
      read: false,
    };

    activeNotifications.unshift(newAlert);
    if (activeNotifications.length > 100) {
      activeNotifications.pop();
    }

    // If FCM_SERVER_KEY is configured, dispatch HTTP POST to FCM
    const fcmServerKey = process.env.FCM_SERVER_KEY;
    let fcmDispatched = false;

    if (fcmServerKey && !fcmServerKey.startsWith('mock_')) {
      try {
        const users = await User.find({
          role: { $in: assignedRoles },
          fcmTokens: { $exists: true, $ne: [] },
        });

        const tokens = users.flatMap((u) => u.fcmTokens || []);

        if (tokens.length > 0) {
          const fcmResponse = await fetch('https://fcm.googleapis.com/fcm/send', {
            method: 'POST',
            headers: {
              'Authorization': `key=${fcmServerKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              registration_ids: tokens,
              notification: { title, body },
              data: { type, ...data },
            }),
          });
          fcmDispatched = fcmResponse.ok;
        }
      } catch (fcmErr) {
        console.warn('[FCM Gateway] FCM dispatch warning:', fcmErr);
      }
    }

    // Log to Audit Log for sensitive events
    if (type === 'PO_APPROVAL' || type === 'INVENTORY_DISCREPANCY') {
      await AuditLog.create({
        customId: `audit-notif-${Date.now()}`,
        timestamp: new Date().toISOString(),
        userId: 'fcm-system',
        userName: 'FCM Notification Engine',
        role: 'system',
        actionType: 'PO_CREATE',
        details: `Dispatched ${type} push notification to [${assignedRoles.join(', ')}]: "${title}"`,
        ipOrTerminal: 'FCM-Gateway',
      });
    }

    res.json({
      success: true,
      notification: newAlert,
      fcmDispatched,
      message: `Notification dispatched to roles: [${assignedRoles.join(', ')}]`,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/notifications/history
 * Returns notifications filtered by user role and store
 */
export const getNotificationHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    const role = (req.query.role as UserRole) || 'manager';
    const storeId = (req.query.storeId as string) || 'all';

    const filtered = activeNotifications.filter((n) => {
      const roleMatch = n.targetRoles.includes(role) || role === 'owner';
      const storeMatch = n.targetStoreId === 'all' || storeId === 'all' || n.targetStoreId === storeId;
      return roleMatch && storeMatch;
    });

    res.json({
      success: true,
      count: filtered.length,
      data: filtered,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
