import { Request, Response } from 'express';
import { Product } from '../models/Product.js';
import { AuditLog } from '../models/AuditLog.js';
import { Batch } from '../models/Batch.js';
import { AuthRequest } from '../middleware/auth.js';

export const getProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { category, search, barcode, sku } = req.query;
    const filter: Record<string, any> = { isActive: true };

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (barcode) {
      filter.barcode = barcode;
    }

    if (sku) {
      filter.sku = String(sku).toUpperCase();
    }

    if (search) {
      const regex = new RegExp(String(search), 'i');
      filter.$or = [{ name: regex }, { brand: regex }, { barcode: regex }, { sku: regex }];
    }

    const products = await Product.find(filter).sort({ name: 1 });
    const formatted = products.map((p) => ({
      id: p.customId,
      sku: p.sku,
      barcode: p.barcode,
      name: p.name,
      brand: p.brand,
      category: p.category,
      unit: p.unit,
      hsnCode: p.hsnCode,
      purchasePrice: p.purchasePrice,
      sellingPrice: p.sellingPrice,
      mrp: p.mrp,
      taxRate: p.taxRate,
      minStockLevel: p.minStockLevel,
      targetStockLevel: p.targetStockLevel,
      currentStock: p.currentStock,
      supplierId: p.supplierId,
      leadTimeDays: p.leadTimeDays,
      packSize: p.packSize,
      activeDiscountPercent: p.activeDiscountPercent,
      imageUrl: p.imageUrl,
    }));

    res.json({ success: true, count: formatted.length, data: formatted });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getProductByBarcode = async (req: Request, res: Response): Promise<void> => {
  try {
    const { barcode } = req.params;
    const product = await Product.findOne({ barcode, isActive: true });

    if (!product) {
      res.status(404).json({ success: false, message: `Product with barcode ${barcode} not found` });
      return;
    }

    res.json({
      success: true,
      data: {
        id: product.customId,
        sku: product.sku,
        barcode: product.barcode,
        name: product.name,
        brand: product.brand,
        category: product.category,
        unit: product.unit,
        hsnCode: product.hsnCode,
        purchasePrice: product.purchasePrice,
        sellingPrice: product.sellingPrice,
        mrp: product.mrp,
        taxRate: product.taxRate,
        minStockLevel: product.minStockLevel,
        targetStockLevel: product.targetStockLevel,
        currentStock: product.currentStock,
        supplierId: product.supplierId,
        leadTimeDays: product.leadTimeDays,
        packSize: product.packSize,
        activeDiscountPercent: product.activeDiscountPercent,
        imageUrl: product.imageUrl,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = req.body;
    const count = await Product.countDocuments();
    const customId = body.id || `prod-${count + 1}-${Date.now().toString().slice(-4)}`;

    const existingSku = await Product.findOne({ sku: body.sku.toUpperCase() });
    if (existingSku) {
      res.status(400).json({ success: false, message: `Product with SKU ${body.sku} already exists` });
      return;
    }

    const existingBarcode = await Product.findOne({ barcode: body.barcode });
    if (existingBarcode) {
      res.status(400).json({ success: false, message: `Product with Barcode ${body.barcode} already exists` });
      return;
    }

    const product = new Product({
      ...body,
      customId,
      sku: body.sku.toUpperCase(),
      currentStock: body.currentStock || 0,
    });

    await product.save();

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'system',
      userName: req.user?.name || 'System',
      role: req.user?.role || 'owner',
      actionType: 'STOCK_ADJUSTMENT',
      details: `Created new product: ${product.name} (SKU: ${product.sku}) with initial stock: ${product.currentStock}`,
      ipOrTerminal: req.ip || 'Terminal-1',
    });

    res.status(201).json({ success: true, data: product });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const product = await Product.findOne({ customId: id });
    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    Object.assign(product, updates);
    await product.save();

    res.json({ success: true, data: product });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const applyMarkdown = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { discountPercent } = req.body;

    const product = await Product.findOne({ customId: id });
    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    const prevDiscount = product.activeDiscountPercent || 0;
    product.activeDiscountPercent = discountPercent;
    await product.save();

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'u-1',
      userName: req.user?.name || 'Manager',
      role: req.user?.role || 'manager',
      actionType: 'MARKDOWN_APPLY',
      details: `Applied markdown discount on ${product.name}: ${prevDiscount}% -> ${discountPercent}%`,
      ipOrTerminal: req.ip || 'Terminal-1',
    });

    res.json({ success: true, message: `Discount of ${discountPercent}% applied`, data: product });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const adjustStock = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { quantityDelta, reason, batchId } = req.body;

    if (quantityDelta === undefined || !reason) {
      res.status(400).json({ success: false, message: 'quantityDelta and reason are required' });
      return;
    }

    const product = await Product.findOne({ customId: id });
    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    const newStock = Math.max(0, product.currentStock + Number(quantityDelta));
    product.currentStock = newStock;
    await product.save();

    if (batchId) {
      const batch = await Batch.findOne({ customId: batchId });
      if (batch) {
        batch.quantity = Math.max(0, batch.quantity + Number(quantityDelta));
        if (batch.quantity === 0) batch.status = 'depleted';
        else if (batch.status === 'depleted') batch.status = 'active';
        await batch.save();
      }
    }

    await AuditLog.create({
      customId: `audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: req.user?.customId || 'u-1',
      userName: req.user?.name || 'Staff',
      role: req.user?.role || 'inventory_staff',
      actionType: 'STOCK_ADJUSTMENT',
      details: `Stock adjustment for ${product.name} (${quantityDelta > 0 ? '+' : ''}${quantityDelta}). Reason: ${reason}. New stock: ${newStock}`,
      ipOrTerminal: req.ip || 'Terminal-1',
    });

    res.json({ success: true, currentStock: newStock, message: 'Stock adjusted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/products/lookup-barcode/:barcode
 * Checks local MongoDB catalog first; if absent, looks up metadata via Open Food Facts API
 */
export const lookupBarcodeOpenFoodFacts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { barcode } = req.params;
    const cleanBarcode = String(barcode || '').trim();

    if (!cleanBarcode) {
      res.status(400).json({ success: false, message: 'Barcode parameter is required' });
      return;
    }

    // 1. Check local catalog
    const localProduct = await Product.findOne({ barcode: cleanBarcode, isActive: true });
    if (localProduct) {
      res.json({
        success: true,
        source: 'local',
        data: {
          id: localProduct.customId,
          sku: localProduct.sku,
          barcode: localProduct.barcode,
          name: localProduct.name,
          brand: localProduct.brand,
          category: localProduct.category,
          unit: localProduct.unit,
          hsnCode: localProduct.hsnCode,
          purchasePrice: localProduct.purchasePrice,
          sellingPrice: localProduct.sellingPrice,
          mrp: localProduct.mrp,
          taxRate: localProduct.taxRate,
          currentStock: localProduct.currentStock,
          imageUrl: localProduct.imageUrl,
        },
      });
      return;
    }

    // 2. Fetch from Open Food Facts API (v2 with v3 support + custom User-Agent)
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);

      const offBase = (process.env.OPEN_FOOD_FACTS_API_URL || 'https://world.openfoodfacts.org/api/v2/product').replace(/\/$/, '');
      const offUrl = `${offBase}/${encodeURIComponent(cleanBarcode)}.json`;
      const offResponse = await fetch(offUrl, {
        headers: {
          'User-Agent': 'LEDGER-RetailPOS/1.0 (https://github.com/ledger-pos; contact@ledger-pos.local)',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (offResponse.ok) {
        const offData: any = await offResponse.json();
        const statusOk = offData && (offData.status === 1 || offData.status === 'success' || offData.status_verbose === 'product found');
        if (statusOk && offData.product) {
          const p = offData.product;
          const name = p.product_name_en || p.product_name || p.generic_name || 'Retail Product';
          const brand = p.brands ? p.brands.split(',')[0].trim() : (p.brand_owner || 'Packaged Goods');
          let category = 'Packaged Foods';
          if (p.categories) {
            category = p.categories.split(',')[0].trim();
          } else if (p.categories_tags && p.categories_tags.length > 0) {
            category = p.categories_tags[0].replace(/^[a-z]{2}:/, '').replace(/-/g, ' ');
          }

          const imageUrl = p.image_front_url || p.image_url || p.image_small_url || '';
          const quantityStr = p.quantity || '1 unit';

          res.json({
            success: true,
            source: 'open_food_facts',
            data: {
              barcode: cleanBarcode,
              name,
              brand,
              category,
              imageUrl,
              quantityStr,
              purchasePrice: 60,
              sellingPrice: 85,
              mrp: 85,
              taxRate: 5,
              unit: 'pack',
              hsnCode: '2106',
              suggestedPackSize: 1,
            },
          });
          return;
        }
      }
    } catch (offErr: any) {
      console.warn(`[Open Food Facts] Lookup failed or timed out for barcode ${cleanBarcode}:`, offErr?.message);
    }

    // 3. Fallback: UPCitemdb Explorer API (free 100 req/day, no API key required — great for household/non-food goods)
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);

      const upcBase = (process.env.UPCITEMDB_API_URL || 'https://api.upcitemdb.com/prod/trial/lookup').replace(/\/$/, '');
      const upcResponse = await fetch(`${upcBase}?upc=${encodeURIComponent(cleanBarcode)}`, {
        headers: {
          'User-Agent': 'LEDGER-RetailPOS/1.0',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (upcResponse.ok) {
        const upcData: any = await upcResponse.json();
        const item = Array.isArray(upcData?.items) && upcData.items.length > 0 ? upcData.items[0] : null;
        if (item) {
          res.json({
            success: true,
            source: 'upcitemdb',
            data: {
              barcode: cleanBarcode,
              name: item.title || item.description || 'Retail Product',
              brand: item.brand || 'General Merchandise',
              category: (item.category || 'General').split('>').pop()?.trim() || 'General',
              imageUrl: Array.isArray(item.images) && item.images.length > 0 ? item.images[0] : '',
              quantityStr: item.size || '1 unit',
              purchasePrice: 60,
              sellingPrice: 85,
              mrp: 85,
              taxRate: 12,
              unit: 'pack',
              hsnCode: '3402',
              suggestedPackSize: 1,
            },
          });
          return;
        }
      }
    } catch (upcErr: any) {
      console.warn(`[UPCitemdb] Lookup failed or timed out for barcode ${cleanBarcode}:`, upcErr?.message);
    }

    // 4. Fallback: Not found
    res.status(404).json({
      success: false,
      source: 'none',
      message: `Barcode ${cleanBarcode} was not found in local catalog, Open Food Facts, or UPCitemdb.`,
      barcode: cleanBarcode,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
