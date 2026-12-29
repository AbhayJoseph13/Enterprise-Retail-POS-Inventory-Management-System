/**
 * Firebase Cloud Messaging (FCM) & Role-Based Notification Service
 * Dispatches and listens for push alerts regarding:
 * - Low stock warnings
 * - Near-expiry batch risks
 * - Purchase Order approval requests
 * - Physical count discrepancy submissions
 * - Inter-Store Stock Transfer dispatches
 */

import { UserRole } from '../types';

export interface PushNotificationItem {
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

type NotificationListener = (notifications: PushNotificationItem[]) => void;

const API_BASE = typeof window !== 'undefined' ? '/api' : 'http://localhost:5000/api';

class FCMNotificationService {
  private notifications: PushNotificationItem[] = [];
  private listeners: Set<NotificationListener> = new Set();
  private currentRole: UserRole = 'owner';
  private currentStoreId: string = 'all';

  constructor() {
    this.initDefaultNotifications();
  }

  private initDefaultNotifications() {
    this.notifications = [
      {
        id: 'notif-1',
        title: 'Low Stock Alert: Amul Taaza Milk 1L',
        body: 'Current stock (12 packs) has hit the Reorder Point. Automatic purchase order draft generated.',
        type: 'LOW_STOCK',
        targetRoles: ['owner'],
        targetStoreId: 'all',
        timestamp: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
        read: false,
      },
      {
        id: 'notif-2',
        title: 'Expiry Risk Warning: Mother Dairy Dahi 400g',
        body: 'Batch #BAT-2026-088 expires in 4 days. 25% dynamic markdown discount recommended.',
        type: 'NEAR_EXPIRY',
        targetRoles: ['owner'],
        targetStoreId: 'all',
        timestamp: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
        read: false,
      },
      {
        id: 'notif-3',
        title: 'Low Stock Reorder Draft Ready',
        body: 'PO-2026-102 (₹84,200) drafted for Hindustan Unilever. Review and confirm order.',
        type: 'PO_APPROVAL',
        targetRoles: ['owner'],
        targetStoreId: 'all',
        timestamp: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
        read: false,
      },
      {
        id: 'notif-4',
        title: 'New Stock Batch Registered',
        body: 'Batch BAT-2026-101 (50 units) received and stocked in store.',
        type: 'STOCK_TRANSFER',
        targetRoles: ['owner'],
        targetStoreId: 'all',
        timestamp: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
        read: false,
      },
    ];
  }

  public setUserContext(role: UserRole, storeId: string = 'all') {
    this.currentRole = role;
    this.currentStoreId = storeId;
    this.fetchRemoteNotifications();
  }

  public async fetchRemoteNotifications(): Promise<PushNotificationItem[]> {
    try {
      const res = await fetch(
        `${API_BASE}/notifications/history?role=${encodeURIComponent(this.currentRole)}&storeId=${encodeURIComponent(this.currentStoreId)}`
      );
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.data) && json.data.length > 0) {
          this.notifications = json.data;
          this.notify();
          return json.data;
        }
      }
    } catch {
      // Offline or backend unavailable, use memory queue
    }
    this.notify();
    return this.getFilteredNotifications();
  }

  public getFilteredNotifications(): PushNotificationItem[] {
    return this.notifications.filter((n) => {
      const roleMatch = n.targetRoles.includes(this.currentRole) || this.currentRole === 'owner';
      const storeMatch = n.targetStoreId === 'all' || this.currentStoreId === 'all' || n.targetStoreId === this.currentStoreId;
      return roleMatch && storeMatch;
    });
  }

  public getUnreadCount(): number {
    return this.getFilteredNotifications().filter((n) => !n.read).length;
  }

  public markAsRead(id: string) {
    this.notifications = this.notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
    this.notify();
  }

  public markAllAsRead() {
    this.notifications = this.notifications.map((n) => ({ ...n, read: true }));
    this.notify();
  }

  public subscribe(listener: NotificationListener): () => void {
    this.listeners.add(listener);
    listener(this.getFilteredNotifications());
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const list = this.getFilteredNotifications();
    this.listeners.forEach((fn) => fn(list));
  }

  /**
   * Dispatch a notification to server and FCM
   */
  public async dispatchNotification(item: Omit<PushNotificationItem, 'id' | 'timestamp' | 'read'>): Promise<void> {
    const newAlert: PushNotificationItem = {
      id: `notif-${Date.now()}`,
      timestamp: new Date().toISOString(),
      read: false,
      ...item,
    };

    this.notifications.unshift(newAlert);
    this.notify();

    try {
      await fetch(`${API_BASE}/notifications/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
    } catch {
      // Handled in memory
    }
  }

  // Quick helper dispatches
  public notifyLowStock(productName: string, currentStock: number, reorderPoint: number, storeId?: string) {
    return this.dispatchNotification({
      title: `Low Stock Warning: ${productName}`,
      body: `Stock balance is ${currentStock} units (Reorder Point: ${reorderPoint}). Replenishment order recommended.`,
      type: 'LOW_STOCK',
      targetRoles: ['owner'],
      targetStoreId: storeId || 'all',
    });
  }

  public notifyNearExpiry(productName: string, batchNumber: string, daysToExpiry: number, storeId?: string) {
    return this.dispatchNotification({
      title: `Near Expiry Risk: ${productName}`,
      body: `Batch ${batchNumber} expires in ${daysToExpiry} day(s). Recommended for dynamic clearance markdown.`,
      type: 'NEAR_EXPIRY',
      targetRoles: ['owner'],
      targetStoreId: storeId || 'all',
    });
  }

  public notifyPOApproval(poNumber: string, amount: number, supplierName: string, storeId?: string) {
    return this.dispatchNotification({
      title: `Purchase Order Ready`,
      body: `${poNumber} for ₹${amount.toLocaleString('en-IN')} (${supplierName}) created and ready to send.`,
      type: 'PO_APPROVAL',
      targetRoles: ['owner'],
      targetStoreId: storeId || 'all',
    });
  }

  public notifyDiscrepancy(productName: string, sku: string, delta: number, storeId?: string) {
    return this.dispatchNotification({
      title: `Inventory Adjusted: ${productName}`,
      body: `Physical count variance (${delta > 0 ? '+' : ''}${delta} units) directly reconciled in inventory.`,
      type: 'INVENTORY_DISCREPANCY',
      targetRoles: ['owner'],
      targetStoreId: storeId || 'all',
    });
  }
}

export const fcmService = new FCMNotificationService();
