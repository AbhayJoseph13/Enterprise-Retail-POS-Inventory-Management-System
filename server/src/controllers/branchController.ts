import { Request, Response } from 'express';
import { Branch } from '../models/Branch.js';
import { StockTransfer } from '../models/StockTransfer.js';
import { Product } from '../models/Product.js';
import { Batch } from '../models/Batch.js';
import { SaleTransaction } from '../models/SaleTransaction.js';
import { AuditLog } from '../models/AuditLog.js';
import { AuthRequest } from '../middleware/auth.js';

// Seed default branches if none exist
const DEFAULT_BRANCHES = [
  {
    customId: 'br-1',
    name: 'Mumbai Flagship Supercenter',
    code: 'MUM-01',
    city: 'Mumbai',
    state: 'Maharashtra',
    address: 'Linking Road, Bandra West, Mumbai - 400050',
    gstin: '27AAAAA0000A1Z5',
    phone: '+91 22 2640 1122',
    managerName: 'Vikram Malhotra',
    terminalsCount: 4,
    isHeadquarters: true,
    dailyTargetRevenue: 250000,
    todayRevenue: 184500,
    todayTransactions: 142,
    status: 'active',
  },
  {
    customId: 'br-2',
    name: 'Delhi Central Mega Store',
    code: 'DEL-02',
    city: 'New Delhi',
    state: 'Delhi',
    address: 'Inner Circle, Connaught Place, New Delhi - 110001',
    gstin: '07AAAAA0000A1Z2',
    phone: '+91 11 2334 5566',
    managerName: 'Pooja Sharma',
    terminalsCount: 3,
    isHeadquarters: false,
    dailyTargetRevenue: 180000,
    todayRevenue: 142000,
    todayTransactions: 98,
    status: 'active',
  },
  {
    customId: 'br-3',
    name: 'Bengaluru Tech Park Express',
    code: 'BLR-03',
    city: 'Bengaluru',
    state: 'Karnataka',
    address: 'ITPB Main Road, Whitefield, Bengaluru - 560066',
    gstin: '29AAAAA0000A1Z8',
    phone: '+91 80 4112 3344',
    managerName: 'Rahul Verma',
    terminalsCount: 2,
    isHeadquarters: false,
    dailyTargetRevenue: 120000,
    todayRevenue: 96400,
    todayTransactions: 76,
    status: 'active',
  },
];

/**
 * GET /api/branches
 * List all store branches in the retail chain
 */
export const getBranches = async (_req: Request, res: Response): Promise<void> => {
  try {
    let branches = await Branch.find().sort({ isHeadquarters: -1, code: 1 });

    if (branches.length === 0) {
      await Branch.insertMany(DEFAULT_BRANCHES);
      branches = await Branch.find().sort({ isHeadquarters: -1, code: 1 });
    }

    res.json({ success: true, count: branches.length, data: branches });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/branches
 * Register a new store branch
 */
export const createBranch = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, code, city, state, address, gstin, phone, managerName, terminalsCount, dailyTargetRevenue } = req.body;

    const count = await Branch.countDocuments();
    const customId = `br-${count + 1}`;

    const branch = await Branch.create({
      customId,
      name,
      code: (code || `BR-${count + 1}`).toUpperCase(),
      city,
      state,
      address,
      gstin,
      phone,
      managerName: managerName || 'Branch Manager',
      terminalsCount: terminalsCount || 2,
      isHeadquarters: false,
      dailyTargetRevenue: dailyTargetRevenue || 100000,
      todayRevenue: 0,
      todayTransactions: 0,
      status: 'active',
    });

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'u-1',
      userName: req.user?.name || 'Owner',
      role: 'owner',
      actionType: 'STOCK_ADJUSTMENT',
      details: `Created new branch location: ${branch.name} (${branch.code}) in ${branch.city}`,
      ipOrTerminal: req.ip || 'Terminal-HQ',
    });

    res.status(201).json({ success: true, data: branch, message: 'Branch registered successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/transfers
 * Get all Inter-Store Stock Transfer Notes (STN)
 */
export const getStockTransfers = async (_req: Request, res: Response): Promise<void> => {
  try {
    let transfers = await StockTransfer.find().sort({ createdAt: -1 });

    // Seed sample transfer if empty
    if (transfers.length === 0) {
      const sample = await StockTransfer.create({
        customId: 'stn-101',
        transferNumber: 'STN-2026-0001',
        sourceBranchId: 'br-1',
        sourceBranchName: 'Mumbai Flagship Supercenter',
        destinationBranchId: 'br-2',
        destinationBranchName: 'Delhi Central Mega Store',
        items: [
          {
            productId: 'prod-1',
            productName: 'Amul Taaza Fresh Toned Milk',
            sku: 'DAI-AMUL-500',
            batchNumber: 'AMUL-26B-02',
            quantity: 30,
            unitCost: 25.5,
            totalCost: 765,
          },
          {
            productId: 'prod-3',
            productName: 'Fortune Sunlite Refined Sunflower Oil',
            sku: 'OIL-FORT-1L',
            batchNumber: 'FSO-AUG-09',
            quantity: 12,
            unitCost: 128,
            totalCost: 1536,
          },
        ],
        totalQuantity: 42,
        totalValuation: 2301,
        status: 'in_transit',
        dispatchDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        expectedDeliveryDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        dispatchedBy: 'Vikram Malhotra',
        vehicleNumber: 'MH-02-EE-4589',
        eWayBillNumber: 'EWB-27-894102941',
        notes: 'Urgent stock balancing transfer to mitigate North region milk deficit.',
      });
      transfers = [sample];
    }

    res.json({ success: true, count: transfers.length, data: transfers });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/transfers
 * Create a new Stock Transfer Note (STN)
 */
export const createStockTransfer = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      sourceBranchId,
      destinationBranchId,
      items,
      vehicleNumber,
      eWayBillNumber,
      notes,
    } = req.body;

    if (!items || !items.length) {
      res.status(400).json({ success: false, message: 'Transfer must contain at least one line item' });
      return;
    }

    const [sourceBranch, destBranch] = await Promise.all([
      Branch.findOne({ customId: sourceBranchId }),
      Branch.findOne({ customId: destinationBranchId }),
    ]);

    const count = await StockTransfer.countDocuments();
    const transferNumber = `STN-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
    const customId = `stn-${Date.now()}`;

    const totalQuantity = items.reduce((sum: number, it: any) => sum + Number(it.quantity), 0);
    const totalValuation = items.reduce((sum: number, it: any) => sum + Number(it.totalCost || it.quantity * it.unitCost), 0);

    const transfer = await StockTransfer.create({
      customId,
      transferNumber,
      sourceBranchId,
      sourceBranchName: sourceBranch?.name || 'Main Warehouse',
      destinationBranchId,
      destinationBranchName: destBranch?.name || 'Destination Store',
      items,
      totalQuantity,
      totalValuation: Number(totalValuation.toFixed(2)),
      status: 'draft',
      expectedDeliveryDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      dispatchedBy: req.user?.name || 'Logistics Coordinator',
      vehicleNumber,
      eWayBillNumber: eWayBillNumber || `EWB-${Math.floor(1000000000 + Math.random() * 9000000000)}`,
      notes,
    });

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'u-1',
      userName: req.user?.name || 'Staff',
      role: 'manager',
      actionType: 'STOCK_ADJUSTMENT',
      details: `Created Stock Transfer Note ${transferNumber} from ${transfer.sourceBranchName} to ${transfer.destinationBranchName} (${totalQuantity} units, ₹${totalValuation.toFixed(2)})`,
      ipOrTerminal: req.ip || 'Terminal-HQ',
    });

    res.status(201).json({ success: true, data: transfer, message: 'Stock Transfer Note created' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PATCH /api/transfers/:id/dispatch
 * Dispatch goods from source branch (deducts stock)
 */
export const dispatchStockTransfer = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { vehicleNumber, eWayBillNumber } = req.body;

    const transfer = await StockTransfer.findOne({ customId: id });
    if (!transfer) {
      res.status(404).json({ success: false, message: 'Stock transfer not found' });
      return;
    }

    if (transfer.status !== 'draft') {
      res.status(400).json({ success: false, message: `Cannot dispatch transfer in '${transfer.status}' status` });
      return;
    }

    // Deduct stock from products at source branch
    for (const it of transfer.items) {
      await Product.findOneAndUpdate(
        { customId: it.productId },
        { $inc: { currentStock: -Number(it.quantity) } }
      );
    }

    transfer.status = 'in_transit';
    transfer.dispatchDate = new Date().toISOString().split('T')[0];
    if (vehicleNumber) transfer.vehicleNumber = vehicleNumber;
    if (eWayBillNumber) transfer.eWayBillNumber = eWayBillNumber;
    transfer.dispatchedBy = req.user?.name || 'Dispatch Supervisor';
    await transfer.save();

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'u-1',
      userName: req.user?.name || 'Staff',
      role: 'manager',
      actionType: 'STOCK_ADJUSTMENT',
      details: `Dispatched STN ${transfer.transferNumber}. Deducted ${transfer.totalQuantity} units from source inventory. In-transit via ${transfer.vehicleNumber || 'Carrier'}.`,
      ipOrTerminal: req.ip || 'Terminal-Dispatch',
    });

    res.json({ success: true, data: transfer, message: 'Stock transfer dispatched and inventory adjusted' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PATCH /api/transfers/:id/receive
 * Receive stock at destination branch (increments stock & creates batch)
 */
export const receiveStockTransfer = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const transfer = await StockTransfer.findOne({ customId: id });
    if (!transfer) {
      res.status(404).json({ success: false, message: 'Stock transfer not found' });
      return;
    }

    if (transfer.status === 'received') {
      res.status(400).json({ success: false, message: 'Stock transfer already received' });
      return;
    }

    // Increment inventory and create Batch records at destination branch
    const nowStr = new Date().toISOString().split('T')[0];
    for (const it of transfer.items) {
      const qty = Number(it.quantity);
      await Product.findOneAndUpdate(
        { customId: it.productId },
        { $inc: { currentStock: qty } }
      );

      const batchCount = await Batch.countDocuments();
      await Batch.create({
        customId: `batch-stn-${batchCount + 1}-${Date.now().toString().slice(-4)}`,
        productId: it.productId,
        batchNumber: it.batchNumber || `STN-${transfer.transferNumber.slice(-4)}-${Date.now().toString().slice(-3)}`,
        mfgDate: nowStr,
        expiryDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        quantity: qty,
        initialQuantity: qty,
        purchaseCost: it.unitCost,
        receivedDate: nowStr,
        status: 'active',
      });
    }

    transfer.status = 'received';
    transfer.receivedDate = nowStr;
    transfer.receivedBy = req.user?.name || 'Receiving Officer';
    await transfer.save();

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'u-1',
      userName: req.user?.name || 'Staff',
      role: 'inventory_staff',
      actionType: 'GOODS_RECEIVE',
      details: `Received STN ${transfer.transferNumber} at ${transfer.destinationBranchName}. Ingested ${transfer.totalQuantity} units into destination stock.`,
      ipOrTerminal: req.ip || 'Terminal-Dock',
    });

    res.json({ success: true, data: transfer, message: 'Goods received and added to store inventory' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/branches/distance?from=br-1&to=br-2
 * Free OpenStreetMap Nominatim geocoding + OSRM road distance calculation (no API key required)
 */
export const getBranchDistance = async (req: Request, res: Response): Promise<void> => {
  try {
    const fromId = String(req.query.from || '');
    const toId = String(req.query.to || '');
    const fromCityQuery = String(req.query.fromCity || '');
    const toCityQuery = String(req.query.toCity || '');

    let fromLabel = fromCityQuery;
    let toLabel = toCityQuery;

    if (fromId && toId) {
      const [fromBranch, toBranch] = await Promise.all([
        Branch.findOne({ customId: fromId }),
        Branch.findOne({ customId: toId }),
      ]);
      if (!fromBranch || !toBranch) {
        res.status(404).json({ success: false, message: 'One or both branches not found.' });
        return;
      }
      fromLabel = `${fromBranch.city}, ${fromBranch.state}, India`;
      toLabel = `${toBranch.city}, ${toBranch.state}, India`;
    }

    if (!fromLabel || !toLabel) {
      res.status(400).json({ success: false, message: 'Provide either (from, to) branch IDs or (fromCity, toCity).' });
      return;
    }

    const geocode = async (query: string) => {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'LEDGER-RetailPOS/1.0 (store-distance-lookup)' },
      });
      if (!response.ok) return null;
      const results: any = await response.json();
      if (!Array.isArray(results) || results.length === 0) return null;
      return {
        lat: Number(results[0].lat),
        lon: Number(results[0].lon),
        displayName: results[0].display_name,
      };
    };

    const fromGeo = await geocode(fromLabel);
    const toGeo = await geocode(toLabel);
    if (!fromGeo || !toGeo) {
      res.status(404).json({ success: false, message: 'Could not geocode one or both locations via OpenStreetMap Nominatim.' });
      return;
    }

    // Try OSRM road route first
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${fromGeo.lon},${fromGeo.lat};${toGeo.lon},${toGeo.lat}?overview=false`;
    let distanceKm: number | null = null;
    let durationHours: number | null = null;
    let source = 'osrm';

    try {
      const routeRes = await fetch(osrmUrl, {
        headers: { 'User-Agent': 'LEDGER-RetailPOS/1.0' },
      });
      if (routeRes.ok) {
        const routeData: any = await routeRes.json();
        const route = routeData?.routes?.[0];
        if (route) {
          distanceKm = Number((route.distance / 1000).toFixed(1));
          durationHours = Number((route.duration / 3600).toFixed(1));
        }
      }
    } catch {
      // Fallback to Haversine below
    }

    if (distanceKm === null) {
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const R = 6371;
      const dLat = toRad(toGeo.lat - fromGeo.lat);
      const dLon = toRad(toGeo.lon - fromGeo.lon);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(fromGeo.lat)) * Math.cos(toRad(toGeo.lat)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
      distanceKm = Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
      durationHours = Number((distanceKm / 50).toFixed(1));
      source = 'haversine';
    }

    res.json({
      success: true,
      source,
      data: {
        from: fromGeo,
        to: toGeo,
        distanceKm,
        estimatedDrivingHours: durationHours,
      },
    });
  } catch (error: any) {
    res.status(502).json({ success: false, message: 'Distance lookup failed', error: error?.message });
  }
};

/**
 * GET /api/branches/consolidated-analytics
 * Fleet analytics across all retail store locations
 */
export const getConsolidatedAnalytics = async (_req: Request, res: Response): Promise<void> => {
  try {
    let branches = await Branch.find();
    if (branches.length === 0) {
      await Branch.insertMany(DEFAULT_BRANCHES);
      branches = await Branch.find();
    }

    const transfers = await StockTransfer.find();
    const transactions = await SaleTransaction.find().limit(500);

    const totalNetworkRevenue = branches.reduce((sum, b) => sum + (b.todayRevenue || 0), 0);
    const totalNetworkTransactions = branches.reduce((sum, b) => sum + (b.todayTransactions || 0), 0);
    const activeTransfersCount = transfers.filter((t) => t.status === 'in_transit' || t.status === 'dispatched').length;

    // Top performing store
    const sorted = [...branches].sort((a, b) => (b.todayRevenue || 0) - (a.todayRevenue || 0));
    const topBranch = sorted[0];

    res.json({
      success: true,
      data: {
        totalStores: branches.length,
        totalNetworkRevenue,
        totalNetworkTransactions,
        activeTransfersCount,
        topBranch: {
          name: topBranch?.name || 'Mumbai Flagship Supercenter',
          revenue: topBranch?.todayRevenue || 0,
          city: topBranch?.city || 'Mumbai',
        },
        branches: branches.map((b) => ({
          id: b.customId,
          name: b.name,
          code: b.code,
          city: b.city,
          revenue: b.todayRevenue,
          targetRevenue: b.dailyTargetRevenue,
          targetAchievementPct: Math.round(((b.todayRevenue || 0) / (b.dailyTargetRevenue || 1)) * 100),
          transactions: b.todayTransactions,
          terminalsCount: b.terminalsCount,
          isHeadquarters: b.isHeadquarters,
        })),
        systemSyncStatus: 'ONLINE_ACTIVE',
        lastHeartbeat: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/transactions/sync-bulk
 * Flushes client offline transaction buffer into MongoDB
 */
export const syncOfflineTransactionsBulk = async (req: Request, res: Response): Promise<void> => {
  try {
    const { transactions } = req.body; // array of offline sale transactions

    if (!Array.isArray(transactions) || transactions.length === 0) {
      res.json({ success: true, syncedCount: 0, message: 'No offline transactions provided' });
      return;
    }

    let syncedCount = 0;
    const syncedInvoices: string[] = [];

    for (const tx of transactions) {
      // Check if invoice already exists
      const existing = await SaleTransaction.findOne({ invoiceNumber: tx.invoiceNumber });
      if (existing) continue;

      const customId = tx.id || `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      const mappedItems = Array.isArray(tx.items)
        ? tx.items.map((it: any) => {
            const unitPrice = it.unitPrice ?? it.product?.sellingPrice ?? 0;
            const qty = Number(it.quantity || 1);
            const discountPercent = it.discountPercent ?? 0;
            const taxRate = it.taxRate ?? it.product?.gstRate ?? 0;
            const taxableAmount = it.taxableAmount ?? (qty * unitPrice * (1 - discountPercent / 100));
            const cgstAmount = it.cgstAmount ?? (taxableAmount * (taxRate / 200));
            const sgstAmount = it.sgstAmount ?? (taxableAmount * (taxRate / 200));
            const igstAmount = it.igstAmount ?? 0;
            const totalAmount = it.totalAmount ?? (taxableAmount + cgstAmount + sgstAmount + igstAmount);

            return {
              productId: it.productId || it.product?.id || 'prod-1',
              productName: it.productName || it.product?.name || 'Item',
              sku: it.sku || it.product?.sku || 'SKU-001',
              barcode: it.barcode || it.product?.barcode || '000000',
              batchId: it.batchId || undefined,
              batchNumber: it.batchNumber || undefined,
              quantity: qty,
              unitPrice,
              discountPercent,
              taxRate,
              taxableAmount: Number(taxableAmount.toFixed(2)),
              cgstAmount: Number(cgstAmount.toFixed(2)),
              sgstAmount: Number(sgstAmount.toFixed(2)),
              igstAmount: Number(igstAmount.toFixed(2)),
              totalAmount: Number(totalAmount.toFixed(2)),
            };
          })
        : [];

      await SaleTransaction.create({
        customId,
        invoiceNumber: tx.invoiceNumber,
        date: tx.date || new Date().toISOString(),
        cashierId: tx.cashierId || 'u-1',
        cashierName: tx.cashierName || 'Cashier',
        cashierRole: tx.cashierRole || 'cashier',
        customerName: tx.customerName || undefined,
        customerPhone: tx.customerPhone || undefined,
        items: mappedItems,
        subtotal: tx.subtotal || 0,
        discountTotal: tx.discountTotal || 0,
        taxableSubtotal: tx.taxableSubtotal || 0,
        cgstTotal: tx.cgstTotal || 0,
        sgstTotal: tx.sgstTotal || 0,
        igstTotal: tx.igstTotal || 0,
        roundOff: tx.roundOff || 0,
        grandTotal: tx.grandTotal || 0,
        payment: {
          method: tx.payment?.method || 'cash',
          cashTendered: tx.payment?.cashTendered,
          changeReturned: tx.payment?.changeReturned,
          upiRef: tx.payment?.upiRef,
          cashfreeOrderId: tx.payment?.cashfreeOrderId,
          cfPaymentId: tx.payment?.cfPaymentId,
          cashfreeStatus: tx.payment?.cashfreeStatus || 'PAID',
        },
        status: 'completed',
      });

      // Atomically decrement stock in MongoDB for this transaction
      for (const item of mappedItems) {
        if (item.productId) {
          await Product.findOneAndUpdate(
            { customId: item.productId },
            { $inc: { currentStock: -item.quantity } }
          );
        }
      }

      syncedCount++;
      syncedInvoices.push(tx.invoiceNumber);
    }

    if (syncedCount > 0) {
      await AuditLog.create({
        customId: `audit-sync-${Date.now()}`,
        timestamp: new Date().toISOString(),
        userId: 'system-sync',
        userName: 'Offline Auto-Sync Worker',
        role: 'system',
        actionType: 'SALE',
        details: `Successfully synchronized ${syncedCount} offline transactions (${syncedInvoices.join(', ')}) into MongoDB.`,
        ipOrTerminal: 'Offline-Buffer-Engine',
      });
    }

    res.json({
      success: true,
      syncedCount,
      syncedInvoices,
      message: `Synchronized ${syncedCount} offline transactions into MongoDB`,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
