/**
 * LEDGER Enterprise - Offline Storage Service (IndexedDB)
 * High-durability client-side transactional store for zero-downtime offline billing.
 */

import { SaleTransaction } from '../types';

const DB_NAME = 'LEDGER_Enterprise_Offline_DB';
const DB_VERSION = 1;

class OfflineStorageService {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<IDBDatabase> | null = null;

  private async getDB(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Pending transactions queue
        if (!db.objectStoreNames.contains('pendingTransactions')) {
          const store = db.createObjectStore('pendingTransactions', { keyPath: 'id' });
          store.createIndex('invoiceNumber', 'invoiceNumber', { unique: true });
          store.createIndex('date', 'date', { unique: false });
        }

        // Sync audit history
        if (!db.objectStoreNames.contains('syncHistory')) {
          db.createObjectStore('syncHistory', { keyPath: 'id' });
        }
      };

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        resolve(this.db);
      };

      request.onerror = (event) => {
        console.error('Failed to open IndexedDB:', (event.target as IDBOpenDBRequest).error);
        reject((event.target as IDBOpenDBRequest).error);
      };
    });

    return this.initPromise;
  }

  /**
   * Save a transaction to the offline pending queue
   */
  async savePendingTransaction(tx: SaleTransaction): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['pendingTransactions'], 'readwrite');
      const store = transaction.objectStore('pendingTransactions');
      const request = store.put({
        ...tx,
        isOfflineQueued: true,
        queuedAt: new Date().toISOString(),
      });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Retrieve all pending offline transactions
   */
  async getPendingTransactions(): Promise<SaleTransaction[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['pendingTransactions'], 'readonly');
      const store = transaction.objectStore('pendingTransactions');
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Delete a synced transaction from the queue
   */
  async removePendingTransaction(id: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['pendingTransactions'], 'readwrite');
      const store = transaction.objectStore('pendingTransactions');
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Clear all pending transactions after successful bulk sync
   */
  async clearPendingTransactions(): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['pendingTransactions'], 'readwrite');
      const store = transaction.objectStore('pendingTransactions');
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Log a synchronization event
   */
  async logSyncEvent(event: {
    type: 'auto' | 'manual';
    status: 'success' | 'failed';
    count: number;
    details: string;
  }): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['syncHistory'], 'readwrite');
      const store = transaction.objectStore('syncHistory');
      const request = store.put({
        id: `sync-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: new Date().toISOString(),
        ...event,
      });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Get sync logs
   */
  async getSyncHistory(): Promise<any[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['syncHistory'], 'readonly');
      const store = transaction.objectStore('syncHistory');
      const request = store.getAll();

      request.onsuccess = () => {
        const sorted = (request.result || []).sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
        resolve(sorted);
      };
      request.onerror = () => reject(request.error);
    });
  }
}

export const offlineStorage = new OfflineStorageService();
