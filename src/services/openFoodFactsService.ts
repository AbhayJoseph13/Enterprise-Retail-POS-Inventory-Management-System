/**
 * Open Food Facts Barcode Lookup Service
 * Connects to Open Food Facts API (via backend proxy or direct client fallback)
 * Retrieves product name, brand, image URL, category, and packaging details
 */

export interface OpenFoodFactsProduct {
  barcode: string;
  name: string;
  brand: string;
  category: string;
  imageUrl?: string;
  quantityStr?: string;
  purchasePrice?: number;
  sellingPrice?: number;
  mrp?: number;
  taxRate?: number;
  unit?: string;
  hsnCode?: string;
}

export interface BarcodeLookupResult {
  success: boolean;
  source: 'local' | 'open_food_facts' | 'none';
  data?: OpenFoodFactsProduct;
  message?: string;
}

const API_BASE = typeof window !== 'undefined' ? '/api' : 'http://localhost:5000/api';

export const openFoodFactsService = {
  /**
   * Lookup product details by barcode
   */
  async lookupBarcode(barcode: string): Promise<BarcodeLookupResult> {
    const cleanBarcode = barcode.trim();
    if (!cleanBarcode) {
      return { success: false, source: 'none', message: 'No barcode provided' };
    }

    // 1. Try via backend endpoint first
    try {
      const res = await fetch(`${API_BASE}/products/lookup-barcode/${encodeURIComponent(cleanBarcode)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          return {
            success: true,
            source: json.source || 'open_food_facts',
            data: json.data,
            message: json.source === 'local' ? 'Found in local store catalog' : 'Retrieved from Open Food Facts API',
          };
        }
      }
    } catch (backendErr) {
      console.warn('[Open Food Facts Service] Backend proxy lookup failed, attempting direct fetch:', backendErr);
    }

    // 2. Direct browser fallback to Open Food Facts REST API v2
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const offUrl = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanBarcode)}.json`;
      const offRes = await fetch(offUrl, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (offRes.ok) {
        const offData = await offRes.json();
        if (offData && (offData.status === 1 || offData.status_verbose === 'product found') && offData.product) {
          const p = offData.product;
          const name = p.product_name_en || p.product_name || p.generic_name || 'Retail Product';
          const brand = p.brands ? p.brands.split(',')[0].trim() : (p.brand_owner || 'Packaged Goods');
          let category = 'Packaged Foods';
          if (p.categories) {
            category = p.categories.split(',')[0].trim();
          } else if (p.categories_tags && p.categories_tags.length > 0) {
            category = p.categories_tags[0].replace(/^[a-z]{2}:/, '').replace(/-/g, ' ');
          }

          return {
            success: true,
            source: 'open_food_facts',
            data: {
              barcode: cleanBarcode,
              name,
              brand,
              category,
              imageUrl: p.image_front_url || p.image_url || '',
              quantityStr: p.quantity || '1 unit',
              purchasePrice: 60,
              sellingPrice: 85,
              mrp: 85,
              taxRate: 5,
              unit: 'pack',
              hsnCode: '2106',
            },
            message: 'Retrieved directly from Open Food Facts API',
          };
        }
      }
    } catch (directErr: any) {
      console.warn('[Open Food Facts Service] Direct lookup failed:', directErr?.message);
    }

    return {
      success: false,
      source: 'none',
      message: `Barcode ${cleanBarcode} was not found in catalog or Open Food Facts.`,
    };
  },
};
