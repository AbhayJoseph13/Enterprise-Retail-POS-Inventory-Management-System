import { Request, Response } from 'express';
import { SaleTransaction } from '../models/SaleTransaction.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { CreditNote } from '../models/CreditNote.js';
import { Product } from '../models/Product.js';

export const getGSTR1 = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, month, year } = req.query;

    let dateFilter: Record<string, any> = { status: { $in: ['completed', 'partially_refunded'] } };

    if (month && year) {
      const monthPadded = String(month).padStart(2, '0');
      dateFilter.date = { $regex: new RegExp(`^${year}-${monthPadded}`) };
    } else if (startDate && endDate) {
      dateFilter.date = { $gte: String(startDate), $lte: String(endDate) };
    }

    const transactions = await SaleTransaction.find(dateFilter);
    const creditNotes = await CreditNote.find();

    // Map of Product SKU to HSN
    const products = await Product.find().select('sku hsnCode name unit');
    const productHsnMap = new Map<string, { hsn: string; name: string; unit: string }>();
    products.forEach((p) => {
      productHsnMap.set(p.sku, { hsn: p.hsnCode, name: p.name, unit: p.unit });
    });

    // 1. Table 12: HSN-wise Summary
    const hsnSummaryMap = new Map<
      string,
      {
        hsnCode: string;
        description: string;
        uqc: string;
        totalQuantity: number;
        totalValue: number;
        taxableValue: number;
        taxRate: number;
        cgstAmount: number;
        sgstAmount: number;
        igstAmount: number;
      }
    >();

    // 2. Tax Slab Summary (0%, 5%, 12%, 18%, 28%)
    const slabSummary: Record<
      number,
      { taxableAmount: number; cgst: number; sgst: number; igst: number; totalTax: number }
    > = {
      0: { taxableAmount: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0 },
      5: { taxableAmount: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0 },
      12: { taxableAmount: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0 },
      18: { taxableAmount: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0 },
      28: { taxableAmount: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0 },
    };

    let grandTaxable = 0;
    let grandCgst = 0;
    let grandSgst = 0;
    let grandIgst = 0;
    let grandInvoiceTotal = 0;

    for (const tx of transactions) {
      grandInvoiceTotal += tx.grandTotal;

      for (const item of tx.items) {
        const prodInfo = productHsnMap.get(item.sku) || {
          hsn: '9999',
          name: item.productName,
          unit: 'PCS',
        };
        const hsn = prodInfo.hsn;

        const rate = item.taxRate || 0;
        const key = `${hsn}-${rate}`;

        if (!hsnSummaryMap.has(key)) {
          hsnSummaryMap.set(key, {
            hsnCode: hsn,
            description: prodInfo.name,
            uqc: prodInfo.unit.toUpperCase(),
            totalQuantity: 0,
            totalValue: 0,
            taxableValue: 0,
            taxRate: rate,
            cgstAmount: 0,
            sgstAmount: 0,
            igstAmount: 0,
          });
        }

        const hsnRecord = hsnSummaryMap.get(key)!;
        hsnRecord.totalQuantity += item.quantity;
        hsnRecord.totalValue += item.totalAmount;
        hsnRecord.taxableValue += item.taxableAmount;
        hsnRecord.cgstAmount += item.cgstAmount;
        hsnRecord.sgstAmount += item.sgstAmount;
        hsnRecord.igstAmount += item.igstAmount;

        // Add to Slab
        if (slabSummary[rate]) {
          slabSummary[rate].taxableAmount += item.taxableAmount;
          slabSummary[rate].cgst += item.cgstAmount;
          slabSummary[rate].sgst += item.sgstAmount;
          slabSummary[rate].igst += item.igstAmount;
          slabSummary[rate].totalTax += item.cgstAmount + item.sgstAmount + item.igstAmount;
        }

        grandTaxable += item.taxableAmount;
        grandCgst += item.cgstAmount;
        grandSgst += item.sgstAmount;
        grandIgst += item.igstAmount;
      }
    }

    const hsnTable = Array.from(hsnSummaryMap.values()).map((h) => ({
      ...h,
      totalValue: Number(h.totalValue.toFixed(2)),
      taxableValue: Number(h.taxableValue.toFixed(2)),
      cgstAmount: Number(h.cgstAmount.toFixed(2)),
      sgstAmount: Number(h.sgstAmount.toFixed(2)),
      igstAmount: Number(h.igstAmount.toFixed(2)),
    }));

    // B2C Small Summary (Intra-state retail sales)
    const b2csSummary = {
      sply_ty: 'INTRA',
      pos: '07-DELHI',
      taxableValue: Number(grandTaxable.toFixed(2)),
      cgst: Number(grandCgst.toFixed(2)),
      sgst: Number(grandSgst.toFixed(2)),
      totalTax: Number((grandCgst + grandSgst + grandIgst).toFixed(2)),
    };

    // Document Issued Summary
    const docSummary = {
      invoicesIssued: transactions.length,
      creditNotesIssued: creditNotes.length,
      netValue: Number(grandInvoiceTotal.toFixed(2)),
    };

    res.json({
      success: true,
      data: {
        period: {
          year: year || new Date().getFullYear(),
          month: month || new Date().getMonth() + 1,
        },
        totals: {
          invoiceCount: transactions.length,
          grandTotal: Number(grandInvoiceTotal.toFixed(2)),
          taxableAmount: Number(grandTaxable.toFixed(2)),
          cgst: Number(grandCgst.toFixed(2)),
          sgst: Number(grandSgst.toFixed(2)),
          igst: Number(grandIgst.toFixed(2)),
          totalTax: Number((grandCgst + grandSgst + grandIgst).toFixed(2)),
        },
        slabSummary,
        hsnTable,
        b2csSummary,
        docSummary,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getGSTR3B = async (req: Request, res: Response): Promise<void> => {
  try {
    const { month, year } = req.query;
    let dateFilter: Record<string, any> = { status: { $in: ['completed', 'partially_refunded'] } };

    if (month && year) {
      const monthPadded = String(month).padStart(2, '0');
      dateFilter.date = { $regex: new RegExp(`^${year}-${monthPadded}`) };
    }

    // Outward Supplies (Sales)
    const transactions = await SaleTransaction.find(dateFilter);
    let outwardTaxable = 0;
    let outwardCgst = 0;
    let outwardSgst = 0;
    let outwardIgst = 0;

    for (const tx of transactions) {
      outwardTaxable += tx.taxableSubtotal || 0;
      outwardCgst += tx.cgstTotal || 0;
      outwardSgst += tx.sgstTotal || 0;
      outwardIgst += tx.igstTotal || 0;
    }

    // Inward Supplies & Eligible ITC (From completed Purchase Orders)
    const pos = await PurchaseOrder.find({ status: 'completed' });
    let eligibleItcTaxable = 0;
    let eligibleItcCgst = 0;
    let eligibleItcSgst = 0;

    for (const po of pos) {
      const poTotal = po.totalAmount || 0;
      // Standard estimated supplier ITC tax rate (~12% average)
      const estimatedTaxable = poTotal / 1.12;
      const estimatedGst = poTotal - estimatedTaxable;
      eligibleItcTaxable += estimatedTaxable;
      eligibleItcCgst += estimatedGst / 2;
      eligibleItcSgst += estimatedGst / 2;
    }

    // Net GST Payable after ITC offset
    const netCgstPayable = Math.max(0, outwardCgst - eligibleItcCgst);
    const netSgstPayable = Math.max(0, outwardSgst - eligibleItcSgst);
    const netTotalPayable = netCgstPayable + netSgstPayable + outwardIgst;

    res.json({
      success: true,
      data: {
        period: {
          year: year || new Date().getFullYear(),
          month: month || new Date().getMonth() + 1,
        },
        // 3.1 Details of Outward Supplies and inward supplies liable to reverse charge
        table3_1: {
          outwardTaxableSupplies: {
            taxableValue: Number(outwardTaxable.toFixed(2)),
            igst: Number(outwardIgst.toFixed(2)),
            cgst: Number(outwardCgst.toFixed(2)),
            sgst: Number(outwardSgst.toFixed(2)),
          },
        },
        // 4. Eligible ITC
        table4_itc: {
          allOtherItc: {
            taxableValue: Number(eligibleItcTaxable.toFixed(2)),
            igst: 0,
            cgst: Number(eligibleItcCgst.toFixed(2)),
            sgst: Number(eligibleItcSgst.toFixed(2)),
          },
        },
        // Net Tax Payable
        netPayable: {
          cgst: Number(netCgstPayable.toFixed(2)),
          sgst: Number(netSgstPayable.toFixed(2)),
          igst: Number(outwardIgst.toFixed(2)),
          totalPayable: Number(netTotalPayable.toFixed(2)),
        },
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const exportGSTR1Json = async (req: Request, res: Response): Promise<void> => {
  try {
    const transactions = await SaleTransaction.find({ status: 'completed' });
    const gstin = '07AAACS1234D1Z8';
    const fp = `${(new Date().getMonth() + 1).toString().padStart(2, '0')}${new Date().getFullYear()}`;

    // Format for Government GST Portal Offline Tool
    const portalData = {
      gstin,
      fp,
      b2cs: [
        {
          sply_ty: 'INTRA',
          pos: '07',
          txval: Number(transactions.reduce((s, t) => s + t.taxableSubtotal, 0).toFixed(2)),
          camt: Number(transactions.reduce((s, t) => s + t.cgstTotal, 0).toFixed(2)),
          samt: Number(transactions.reduce((s, t) => s + t.sgstTotal, 0).toFixed(2)),
          csamt: 0,
        },
      ],
      doc_issue: {
        doc_det: [
          {
            doc_num: 1,
            doc_typ: 'Invoices for outward supply',
            from: transactions[transactions.length - 1]?.invoiceNumber || 'INV-001',
            to: transactions[0]?.invoiceNumber || 'INV-001',
            totnum: transactions.length,
            canc: 0,
            net_issue: transactions.length,
          },
        ],
      },
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=GSTR1_${gstin}_${fp}.json`);
    res.send(JSON.stringify(portalData, null, 2));
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
