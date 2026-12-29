/**
 * LEDGER Enterprise - Network Connectivity & Auto-Sync Engine
 * Monitors cloud connection health, manages simulated offline states,
 * and orchestrates automatic background synchronization of offline sales into MongoDB.
 */

import { offlineStorage } from './offlineStorageService';

type ConnectivityListener = (state: {
  isOnline: boolean;
  isSimulatedOffline: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  isSyncing: boolean;
}) => void;

class NetworkManager {
  private isOnline: boolean = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private isSimulatedOffline: boolean = false;
  private pendingCount: number = 0;
  private lastSyncedAt: string | null = null;
  private listeners: Set<ConnectivityListener> = new Set();
  private isSyncing: boolean = false;
  private heartbeatTimer: any = null;

  constructor() {
    this.isSimulatedOffline = localStorage.getItem('ledger_simulated_offline') === 'true';

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.handleNetworkChange(true));
      window.addEventListener('offline', () => this.handleNetworkChange(false));

      // Periodic health check and auto-sync worker every 15 seconds
      this.heartbeatTimer = setInterval(() => {
        this.checkCloudHealth();
      }, 15000);

      // Initial check
      setTimeout(() => {
        this.updatePendingCount();
        this.checkCloudHealth();
      }, 1000);
    }
  }

  private async checkCloudHealth() {
    if (this.isSimulatedOffline) {
      this.isOnline = false;
      this.notify();
      return;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const apiBase = typeof window !== 'undefined' ? '/api' : 'http://localhost:5000/api';
      const res = await fetch(`${apiBase}/health`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const reachable = res.ok;
      if (reachable !== this.isOnline) {
        this.isOnline = reachable;
        if (reachable) {
          // Reconnected! Auto-sync pending queue
          this.syncPendingTransactions();
        }
      }
    } catch {
      this.isOnline = false;
    }

    await this.updatePendingCount();
    this.notify();
  }

  private handleNetworkChange(online: boolean) {
    if (this.isSimulatedOffline) return;
    this.isOnline = online;
    if (online) {
      this.syncPendingTransactions();
    }
    this.notify();
  }

  public async updatePendingCount(): Promise<number> {
    try {
      const items = await offlineStorage.getPendingTransactions();
      this.pendingCount = items.length;
      return this.pendingCount;
    } catch {
      return 0;
    }
  }

  /**
   * Toggle simulated offline mode (for store testing)
   */
  public async setSimulatedOffline(simulated: boolean): Promise<void> {
    this.isSimulatedOffline = simulated;
    localStorage.setItem('ledger_simulated_offline', String(simulated));
    if (simulated) {
      this.isOnline = false;
    } else {
      await this.checkCloudHealth();
    }
    this.notify();
  }

  public getStatus() {
    return {
      isOnline: this.isEffectiveOnline(),
      isSimulatedOffline: this.isSimulatedOffline,
      pendingCount: this.pendingCount,
      lastSyncedAt: this.lastSyncedAt,
      isSyncing: this.isSyncing,
    };
  }

  public isEffectiveOnline(): boolean {
    return this.isOnline && !this.isSimulatedOffline;
  }

  public subscribe(listener: ConnectivityListener): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => this.listeners.delete(listener);
  }

  private notify() {
    const status = this.getStatus();
    this.listeners.forEach((listener) => listener(status));
  }

  /**
   * Flush pending offline transactions into MongoDB backend
   */
  public async syncPendingTransactions(): Promise<{
    success: boolean;
    syncedCount: number;
    message: string;
  }> {
    if (!this.isEffectiveOnline()) {
      return { success: false, syncedCount: 0, message: 'Terminal is currently offline' };
    }

    if (this.isSyncing) {
      return { success: false, syncedCount: 0, message: 'Sync already in progress' };
    }

    this.isSyncing = true;
    this.notify();

    try {
      const pending = await offlineStorage.getPendingTransactions();
      if (pending.length === 0) {
        this.isSyncing = false;
        this.notify();
        return { success: true, syncedCount: 0, message: 'All transactions already synced' };
      }

      const apiBase = typeof window !== 'undefined' ? '/api' : 'http://localhost:5000/api';
      const res = await fetch(`${apiBase}/transactions/sync-bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactions: pending }),
      });

      const json = await res.json();

      if (json.success) {
        // Clear synced items from IndexedDB
        await offlineStorage.clearPendingTransactions();
        this.pendingCount = 0;
        this.lastSyncedAt = new Date().toISOString();

        await offlineStorage.logSyncEvent({
          type: 'auto',
          status: 'success',
          count: json.syncedCount,
          details: `Synchronized ${json.syncedCount} sales records to cloud database.`,
        });

        this.isSyncing = false;
        this.notify();
        return {
          success: true,
          syncedCount: json.syncedCount,
          message: `Successfully synchronized ${json.syncedCount} offline transactions!`,
        };
      } else {
        throw new Error(json.message || 'Sync endpoint returned failure');
      }
    } catch (err: any) {
      console.error('Failed to sync offline transactions:', err);
      await offlineStorage.logSyncEvent({
        type: 'auto',
        status: 'failed',
        count: 0,
        details: err.message || 'Network error during bulk sync',
      });
      this.isSyncing = false;
      this.notify();
      return { success: false, syncedCount: 0, message: err.message };
    }
  }
}

export const networkManager = new NetworkManager();
