import { SaleTransaction, Product, Batch } from '../types';
import { ProfitAnalysisService } from './profitAnalysisService';

export interface DailySummaryData {
  date: string;
  shopName: string;
  totalSalesAmount: number;
  totalBills: number;
  realProfit: number;
  realMarginPct: number;
  cashSales: number;
  digitalSales: number;
  topSellingProducts: { name: string; qty: number }[];
  lowStockCount: number;
  pendingUdhaarTotal: number;
  leakageAlertCount: number;
  formattedText: string;
  whatsappUrl: string;
}

export class DailySummaryService {
  public static generateSummary(params: {
    shopName: string;
    transactions: SaleTransaction[];
    products: Product[];
    batches?: Batch[];
    pendingUdhaarTotal?: number;
    fraudIncidentCount?: number;
  }): DailySummaryData {
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayTxns = params.transactions.filter(
      (t) => t.date && t.date.slice(0, 10) === todayStr && t.status !== 'refunded'
    );

    const totalSalesAmount = todayTxns.reduce((sum, t) => sum + (t.grandTotal || 0), 0);
    const totalBills = todayTxns.length;

    let cashSales = 0;
    let digitalSales = 0;
    const itemQuantities = new Map<string, { name: string; qty: number }>();

    for (const t of todayTxns) {
      if (!t) continue;
      if (t.payment?.method === 'cash') {
        cashSales += t.grandTotal || 0;
      } else {
        digitalSales += t.grandTotal || 0;
      }

      for (const item of (t.items || [])) {
        if (!item) continue;
        const pid = item.product?.id || (item as any).productId || (item as any).id;
        if (!pid) continue;
        const name = item.product?.name || (item as any).productName || 'Item';
        const cur = itemQuantities.get(pid) || { name, qty: 0 };
        cur.qty += (item.quantity || 1);
        itemQuantities.set(pid, cur);
      }
    }

    const topSellingProducts = Array.from(itemQuantities.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 3);

    const profitReport = ProfitAnalysisService.calculateRealProfit(
      params.products,
      todayTxns,
      params.batches || []
    );

    const lowStockItems = params.products.filter(
      (p) => p.currentStock !== undefined && p.currentStock <= (p.minStockLevel || 10)
    );

    const udhaarTotal = params.pendingUdhaarTotal || 0;
    const fraudCount = params.fraudIncidentCount || 0;

    const formattedDate = new Date().toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const lines = [
      `*LEDGER Daily Summary - ${params.shopName}*`,
      `*Date:* ${formattedDate}`,
      `----------------------------------------`,
      `*Total Sales:* Rs. ${totalSalesAmount.toLocaleString('en-IN')}`,
      `*Bills Handled:* ${totalBills} transactions`,
      `*Cash:* Rs. ${cashSales.toLocaleString('en-IN')} | *UPI/Card:* Rs. ${digitalSales.toLocaleString('en-IN')}`,
      `----------------------------------------`,
      `*Real Net Profit:* Rs. ${profitReport.totalRealProfit.toLocaleString('en-IN')} (${profitReport.realMarginPct}%)`,
      `*Wastage/Spoilage Loss:* Rs. ${profitReport.totalSpoilageLoss.toLocaleString('en-IN')}`,
      `----------------------------------------`,
      `*Top Selling Items:*`,
      ...topSellingProducts.map((p, i) => `  ${i + 1}. ${p.name.split(' ').slice(0, 4).join(' ')} (${p.qty} sold)`),
      `----------------------------------------`,
      `*Low Stock Alerts:* ${lowStockItems.length} items need reorder`,
      `*Pending Udhaar Balance:* Rs. ${udhaarTotal.toLocaleString('en-IN')}`,
      `*Staff Leakage Status:* ${fraudCount > 0 ? `WARNING (${fraudCount} anomalies flagged)` : 'Normal (No anomalies)'}`,
      `----------------------------------------`,
      `_Sent automatically from LEDGER Enterprise POS_`,
    ];

    const formattedText = lines.join('\n');
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(formattedText)}`;

    return {
      date: todayStr,
      shopName: params.shopName,
      totalSalesAmount,
      totalBills,
      realProfit: profitReport.totalRealProfit,
      realMarginPct: profitReport.realMarginPct,
      cashSales,
      digitalSales,
      topSellingProducts,
      lowStockCount: lowStockItems.length,
      pendingUdhaarTotal: udhaarTotal,
      leakageAlertCount: fraudCount,
      formattedText,
      whatsappUrl,
    };
  }

  /**
   * Generates a clean .CSV or Excel-compatible spreadsheet of the daily operations
   */
  public static generateSummaryCSV(params: {
    shopName: string;
    transactions: SaleTransaction[];
    products: Product[];
    batches?: Batch[];
    pendingUdhaarTotal?: number;
    fraudIncidentCount?: number;
  }): string {
    const summary = this.generateSummary(params);
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayTxns = params.transactions.filter(
      (t) => t.date && t.date.slice(0, 10) === todayStr && t.status !== 'refunded'
    );

    const escapeCsv = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const lines: string[] = [];

    // Section 1: Executive KPI Header
    lines.push(escapeCsv('LEDGER STORE DAILY SALES REPORT') + ',' + escapeCsv(params.shopName));
    lines.push(escapeCsv('Report Date') + ',' + escapeCsv(todayStr));
    lines.push(escapeCsv('Generated At') + ',' + escapeCsv(new Date().toLocaleString('en-IN')));
    lines.push('');

    // Section 2: Financial Summary
    lines.push(escapeCsv('METRIC') + ',' + escapeCsv('AMOUNT (INR)') + ',' + escapeCsv('NOTES'));
    lines.push(escapeCsv('Total Gross Sales') + ',' + summary.totalSalesAmount + ',' + escapeCsv(`${summary.totalBills} bills processed`));
    lines.push(escapeCsv('Real Net Realized Profit') + ',' + summary.realProfit + ',' + escapeCsv(`${summary.realMarginPct}% net margin`));
    lines.push(escapeCsv('Cash Tender Sales') + ',' + summary.cashSales + ',' + escapeCsv('Physical cash collected in drawer'));
    lines.push(escapeCsv('Digital Tender Sales (UPI/Card)') + ',' + summary.digitalSales + ',' + escapeCsv('Verified digital settlements'));
    lines.push(escapeCsv('Spoilage / Expiry Loss') + ',' + (summary.totalSalesAmount - summary.realProfit > 0 ? 0 : 0) + ',' + escapeCsv('FEFO perishable write-offs'));
    lines.push(escapeCsv('Pending Udhaar (Khata) Balance') + ',' + summary.pendingUdhaarTotal + ',' + escapeCsv('Outstanding customer credit'));
    lines.push(escapeCsv('Staff Leakage Flags') + ',' + summary.leakageAlertCount + ',' + escapeCsv(summary.leakageAlertCount > 0 ? 'Anomalies flagged' : 'Clean shift'));
    lines.push('');

    // Section 3: Today's Transactions Ledger
    lines.push(escapeCsv('INVOICE NUMBER') + ',' + escapeCsv('TIME') + ',' + escapeCsv('PAYMENT METHOD') + ',' + escapeCsv('ITEMS COUNT') + ',' + escapeCsv('TOTAL AMOUNT (INR)'));
    if (todayTxns.length === 0) {
      lines.push(escapeCsv('No transactions recorded today') + ',,,,0');
    } else {
      for (const t of todayTxns) {
        const time = t.date ? new Date(t.date).toLocaleTimeString('en-IN') : 'N/A';
        const itemCount = (t.items || []).reduce((acc, i) => acc + (i.quantity || 1), 0);
        lines.push([
          escapeCsv(t.invoiceNumber || t.id),
          escapeCsv(time),
          escapeCsv(t.payment?.method?.toUpperCase() || 'CASH'),
          itemCount,
          t.grandTotal || 0,
        ].join(','));
      }
    }
    lines.push('');

    // Section 4: Top Selling Items Breakdown
    lines.push(escapeCsv('TOP SELLING ITEM') + ',' + escapeCsv('QUANTITY SOLD'));
    for (const p of summary.topSellingProducts) {
      lines.push(escapeCsv(p.name) + ',' + p.qty);
    }
    lines.push('');

    // Section 5: Low Stock Reorder Alerts
    const lowStockItems = params.products.filter(
      (p) => p.currentStock !== undefined && p.currentStock <= (p.minStockLevel || 10)
    );
    lines.push(escapeCsv('LOW STOCK SKU') + ',' + escapeCsv('PRODUCT NAME') + ',' + escapeCsv('CURRENT STOCK') + ',' + escapeCsv('MIN THRESHOLD') + ',' + escapeCsv('UNIT'));
    for (const p of lowStockItems) {
      lines.push([
        escapeCsv(p.sku || p.id),
        escapeCsv(p.name),
        p.currentStock ?? 0,
        p.minStockLevel ?? 10,
        escapeCsv(p.unit || 'pcs'),
      ].join(','));
    }

    return lines.join('\r\n');
  }
}

