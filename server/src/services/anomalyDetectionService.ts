import { AnomalyAlert, IAnomalyAlert, AnomalySeverity } from '../models/AnomalyAlert.js';
import { SaleTransaction, ISaleTransaction } from '../models/SaleTransaction.js';
import { RefundRecord } from '../models/RefundRecord.js';
import { Product } from '../models/Product.js';
import { Batch } from '../models/Batch.js';

class AnomalyDetectionService {
  /**
   * Check a completed transaction in real-time for suspicious patterns
   */
  public async analyzeTransaction(tx: ISaleTransaction): Promise<IAnomalyAlert[]> {
    const alerts: IAnomalyAlert[] = [];

    try {
      // 1. Discount > 20% without manager/owner role
      const discountPercentage = tx.subtotal > 0 ? (tx.discountTotal / tx.subtotal) * 100 : 0;
      if (discountPercentage > 20 && tx.cashierRole !== 'manager' && tx.cashierRole !== 'owner') {
        alerts.push(
          await this.createAlert({
            type: 'EXCESSIVE_DISCOUNT',
            severity: discountPercentage > 35 ? 'critical' : 'high',
            description: `Unauthorized discount of ${discountPercentage.toFixed(1)}% (₹${tx.discountTotal.toFixed(2)}) applied by Cashier ${tx.cashierName} without supervisor authorization.`,
            relatedEntityId: tx.customId || tx.invoiceNumber,
            relatedEntityType: 'transaction',
            cashierId: tx.cashierId,
            cashierName: tx.cashierName,
            estimatedLoss: tx.discountTotal,
          })
        );
      }

      // 2. Round-number cash transaction > ₹10,000 (AML flag)
      if (
        tx.payment?.method === 'cash' &&
        tx.grandTotal >= 10000 &&
        tx.grandTotal % 1000 === 0
      ) {
        alerts.push(
          await this.createAlert({
            type: 'ROUND_NUMBER_CASH_SPIKE',
            severity: 'medium',
            description: `Suspicious high-value round cash transaction of ₹${tx.grandTotal.toLocaleString('en-IN')} processed. Requires KYC verification.`,
            relatedEntityId: tx.customId || tx.invoiceNumber,
            relatedEntityType: 'transaction',
            cashierId: tx.cashierId,
            cashierName: tx.cashierName,
            estimatedLoss: 0,
          })
        );
      }

      // 3. Sale amount 3x higher than cashier's historical average
      const cashierHistory = await SaleTransaction.find({
        cashierId: tx.cashierId,
        _id: { $ne: tx._id },
      })
        .limit(20)
        .select('grandTotal')
        .lean();

      if (cashierHistory.length >= 5) {
        const avg = cashierHistory.reduce((sum, item) => sum + item.grandTotal, 0) / cashierHistory.length;
        if (tx.grandTotal > avg * 3.5 && tx.grandTotal > 8000) {
          alerts.push(
            await this.createAlert({
              type: 'HIGH_VALUE_OUTLIER',
              severity: 'medium',
              description: `Transaction value ₹${tx.grandTotal.toFixed(2)} is 3.5x higher than Cashier ${tx.cashierName}'s average ticket size of ₹${avg.toFixed(2)}.`,
              relatedEntityId: tx.customId || tx.invoiceNumber,
              relatedEntityType: 'transaction',
              cashierId: tx.cashierId,
              cashierName: tx.cashierName,
              estimatedLoss: 0,
            })
          );
        }
      }

      // 4. Void/return within 10 minutes of a cash sale (same cashier check)
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
      const recentRefund = await RefundRecord.findOne({
        cashierId: tx.cashierId,
        createdAt: { $gte: tenMinutesAgo },
      }).lean();

      if (recentRefund && tx.payment?.method === 'cash') {
        alerts.push(
          await this.createAlert({
            type: 'RAPID_CASH_VOID_CYCLE',
            severity: 'high',
            description: `Cash transaction ₹${tx.grandTotal} followed a refund of ₹${recentRefund.totalRefund} within 10 minutes by the same cashier (${tx.cashierName}).`,
            relatedEntityId: tx.customId || tx.invoiceNumber,
            relatedEntityType: 'transaction',
            cashierId: tx.cashierId,
            cashierName: tx.cashierName,
            estimatedLoss: recentRefund.totalRefund || 0,
          })
        );
      }
    } catch (err) {
      console.error('[AnomalyDetectionService] analyzeTransaction error:', err);
    }

    return alerts;
  }

  /**
   * Run nightly inventory shrinkage & ghost stock detection
   */
  public async runInventoryAudits(): Promise<IAnomalyAlert[]> {
    const alerts: IAnomalyAlert[] = [];

    try {
      console.log('[AnomalyDetection] Running nightly inventory shrinkage detection...');
      const products = await Product.find({ isActive: true }).lean();

      for (const prod of products) {
        // Flag negative stock or unexplained critical stock deficit
        if (prod.currentStock < 0) {
          alerts.push(
            await this.createAlert({
              type: 'NEGATIVE_INVENTORY_SHRINKAGE',
              severity: 'critical',
              description: `Critical inventory anomaly: Product "${prod.name}" (SKU: ${prod.sku}) has negative stock (${prod.currentStock} units). Possible unrecorded pilferage or barcode scan leak.`,
              relatedEntityId: prod.customId,
              relatedEntityType: 'product',
              estimatedLoss: Math.abs(prod.currentStock) * prod.sellingPrice,
            })
          );
        }
      }
    } catch (err) {
      console.error('[AnomalyDetectionService] runInventoryAudits error:', err);
    }

    return alerts;
  }

  /**
   * Helper to create and persist alert document
   */
  public async createAlert(params: {
    type: string;
    severity: AnomalySeverity;
    description: string;
    relatedEntityId?: string;
    relatedEntityType?: 'transaction' | 'refund' | 'product' | 'batch' | 'inventory';
    cashierId?: string;
    cashierName?: string;
    storeId?: string;
    estimatedLoss?: number;
  }): Promise<IAnomalyAlert> {
    const doc = new AnomalyAlert({
      ...params,
      storeId: params.storeId || 'all',
      status: 'unresolved',
      detectedAt: new Date(),
    });
    return await doc.save();
  }
}

export const anomalyDetectionService = new AnomalyDetectionService();
export default anomalyDetectionService;

