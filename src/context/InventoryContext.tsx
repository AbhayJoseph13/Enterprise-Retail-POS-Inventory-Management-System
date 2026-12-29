import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  Product,
  Batch,
  ForecastModelType,
  ForecastResult,
  HistoricalSalePoint,
  ReorderRecommendation,
  SlowMovingItem,
  getProductImage,
} from '../types';
import {
  INITIAL_PRODUCTS,
  INITIAL_BATCHES,
  generate60DaysSalesHistory,
} from '../data/mockData';
import { ForecastingEngine } from '../services/forecastingEngine';
import { InventoryOptimizer } from '../services/inventoryOptimizer';
import { ExpiryOptimizer } from '../services/expiryOptimizer';
import { supplyChainApi } from '../services/supplyChainService';
import { audio } from '../services/audioService';
import { useUI } from './UIContext';

export interface InventoryContextType {
  allProducts: Product[];
  setAllProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  allBatches: Batch[];
  setAllBatches: React.Dispatch<React.SetStateAction<Batch[]>>;
  products: Product[];
  batches: Batch[];
  addProduct: (product: Omit<Product, 'id'>) => void;
  updateProduct: (product: Product) => void;
  updateProductImage: (productId: string, imageUrl: string) => void;
  adjustStock: (productId: string, quantityDelta: number, reason: string, batchId?: string) => void;
  adjustStockDirectly: (productId: string, batchId: string | undefined, newQuantity: number, reason: string) => void;
  applyMarkdownDiscount: (productId: string, discountPercent: number) => void;
  applyMarkdownDirectly: (productId: string, discountPercent: number) => void;
  historicalSalesMap: Map<string, HistoricalSalePoint[]>;
  selectedForecastModel: ForecastModelType;
  setSelectedForecastModel: (model: ForecastModelType) => void;
  getForecastForProduct: (productId: string, horizon?: number, festivalMultiplier?: number) => ForecastResult | null;
  forecastMap: Map<string, number>;
  reorderRecommendations: ReorderRecommendation[];
  slowMovingItems: SlowMovingItem[];
  refreshInventoryData: () => Promise<void>;
}

const InventoryContext = createContext<InventoryContextType | undefined>(undefined);

export const InventoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { logAudit } = useUI();

  // Master Collections
  const [allProducts, setAllProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('ledger_products');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((p: Product) => ({
            ...p,
            imageUrl: getProductImage(p.imageUrl),
          }));
        }
      } catch (e) {
        console.error('[Ledger] Failed to parse localStorage key:', 'ledger_products', e);
      }
    }
    return INITIAL_PRODUCTS;
  });

  const [allBatches, setAllBatches] = useState<Batch[]>(() => {
    const saved = localStorage.getItem('ledger_batches');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        console.error('[Ledger] Failed to parse localStorage key:', 'ledger_batches', e);
      }
    }
    return INITIAL_BATCHES;
  });

  // Save to localStorage
  useEffect(() => {
    localStorage.setItem('ledger_products', JSON.stringify(allProducts));
  }, [allProducts]);

  useEffect(() => {
    localStorage.setItem('ledger_batches', JSON.stringify(allBatches));
  }, [allBatches]);

  // Single-Store: All products & batches belong to the owner's shop directly
  const products = allProducts;
  const batches = allBatches;

  // 60-day historical sales map for forecasting
  const [historicalSalesMap] = useState<Map<string, HistoricalSalePoint[]>>(() => {
    return generate60DaysSalesHistory(INITIAL_PRODUCTS);
  });

  const [selectedForecastModel, setSelectedForecastModel] = useState<ForecastModelType>('feature_ml');

  // Daily Forecast Map
  const forecastMap = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => {
      const history = historicalSalesMap.get(p.id) || [];
      const forecast = ForecastingEngine.generateForecast(p.id, p.name, history, selectedForecastModel, 7);
      map.set(p.id, forecast.avgDailyDemand);
    });
    return map;
  }, [products, historicalSalesMap, selectedForecastModel]);

  // Reorder Recommendations
  const reorderRecommendations = useMemo(() => {
    return InventoryOptimizer.generateAllRecommendations(products, forecastMap, []);
  }, [products, forecastMap]);

  // Slow-Moving & Expiry Analysis
  const slowMovingItems = useMemo(() => {
    return ExpiryOptimizer.analyzeSlowMovingAndExpiry(products, batches, forecastMap);
  }, [products, batches, forecastMap]);

  // Single Product Forecast
  const getForecastForProduct = useCallback(
    (productId: string, horizon: number = 7, festivalMultiplier: number = 1.0): ForecastResult | null => {
      const prod = products.find((p) => p.id === productId);
      if (!prod) return null;
      const history = historicalSalesMap.get(productId) || [];
      return ForecastingEngine.generateForecast(
        productId,
        prod.name,
        history,
        selectedForecastModel,
        horizon,
        new Date(),
        festivalMultiplier
      );
    },
    [products, historicalSalesMap, selectedForecastModel]
  );

  const adjustStock = useCallback(
    (productId: string, quantityDelta: number, reason: string, batchId?: string) => {
      setAllProducts((prev) =>
        prev.map((p) => {
          if (p.id !== productId) return p;
          return {
            ...p,
            currentStock: Math.max(0, p.currentStock + quantityDelta),
          };
        })
      );

      if (batchId) {
        setAllBatches((prev) =>
          prev.map((b) => {
            if (b.id !== batchId) return b;
            const newQty = Math.max(0, b.quantity + quantityDelta);
            return {
              ...b,
              quantity: newQty,
              status: newQty === 0 ? 'depleted' : b.status,
            };
          })
        );
      }

      const prod = allProducts.find((p) => p.id === productId);
      logAudit(
        'STOCK_ADJUSTMENT',
        `Stock adjustment for ${prod?.name || productId}: ${quantityDelta > 0 ? '+' : ''}${quantityDelta} units. Reason: ${reason}`
      );
    },
    [allProducts, logAudit]
  );

  const adjustStockDirectly = useCallback(
    (productId: string, batchId: string | undefined, newQuantity: number, reason: string) => {
      const prod = allProducts.find((p) => p.id === productId);
      const oldQty = prod ? prod.currentStock : 0;
      const delta = newQuantity - oldQty;

      setAllProducts((prev) =>
        prev.map((p) => {
          if (p.id !== productId) return p;
          return {
            ...p,
            currentStock: Math.max(0, newQuantity),
          };
        })
      );

      if (batchId) {
        setAllBatches((prev) =>
          prev.map((b) => {
            if (b.id !== batchId) return b;
            const newBatchQty = Math.max(0, b.quantity + delta);
            return {
              ...b,
              quantity: newBatchQty,
              status: newBatchQty === 0 ? 'depleted' : b.status,
            };
          })
        );
      }

      logAudit(
        'STOCK_ADJUSTMENT',
        `Direct stock adjustment for ${prod?.name || productId}: count changed from ${oldQty} to ${newQuantity} (${delta > 0 ? '+' : ''}${delta}). Reason: ${reason}`
      );
      audio.playSuccess();
    },
    [allProducts, logAudit]
  );

  const applyMarkdownDiscount = useCallback(
    (productId: string, discountPercent: number) => {
      setAllProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, activeDiscountPercent: discountPercent } : p))
      );

      supplyChainApi.applyClearanceMarkdown(productId, discountPercent).catch((err) => {
        console.warn('Backend markdown sync error:', err);
      });

      const prod = allProducts.find((p) => p.id === productId);
      logAudit(
        'MARKDOWN_APPLY',
        `Applied ${discountPercent}% clearance markdown discount to ${prod?.name || productId}`
      );
      audio.playBeep();
    },
    [allProducts, logAudit]
  );

  const applyMarkdownDirectly = applyMarkdownDiscount;

  const addProduct = useCallback(
    (newProd: Omit<Product, 'id'>) => {
      const id = `prod-${Date.now()}`;
      const product: Product = {
        ...newProd,
        id,
        imageUrl: getProductImage(newProd.imageUrl),
      };

      setAllProducts((prev) => [product, ...prev]);
      logAudit('STOCK_ADJUSTMENT', `Created new product SKU: ${product.name} (${product.sku})`);
      audio.playSuccess();
    },
    [logAudit]
  );

  const updateProduct = useCallback(
    (product: Product) => {
      setAllProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...product, imageUrl: getProductImage(product.imageUrl) } : p))
      );
      logAudit('STOCK_ADJUSTMENT', `Updated SKU specifications for ${product.name} (${product.sku})`);
    },
    [logAudit]
  );

  const updateProductImage = useCallback((productId: string, imageUrl: string) => {
    setAllProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, imageUrl } : p))
    );
  }, []);

  const refreshInventoryData = useCallback(async () => {
    try {
      const backendProducts = await supplyChainApi.getProducts();
      if (backendProducts && backendProducts.length > 0) {
        setAllProducts((prev) =>
          prev.map((p) => {
            const bp = backendProducts.find((b: any) => b.customId === p.id || b.id === p.id);
            if (!bp) return p;
            return {
              ...p,
              currentStock: bp.currentStock !== undefined ? bp.currentStock : p.currentStock,
              activeDiscountPercent:
                bp.activeDiscountPercent !== undefined ? bp.activeDiscountPercent : p.activeDiscountPercent,
            };
          })
        );
      }
    } catch (e) {
      console.warn('Backend inventory refresh failed:', e);
    }
  }, []);

  useEffect(() => {
    refreshInventoryData();
  }, [refreshInventoryData]);

  const value = useMemo(
    () => ({
      allProducts,
      setAllProducts,
      allBatches,
      setAllBatches,
      products,
      batches,
      addProduct,
      updateProduct,
      updateProductImage,
      adjustStock,
      adjustStockDirectly,
      applyMarkdownDiscount,
      applyMarkdownDirectly,
      historicalSalesMap,
      selectedForecastModel,
      setSelectedForecastModel,
      getForecastForProduct,
      forecastMap,
      reorderRecommendations,
      slowMovingItems,
      refreshInventoryData,
    }),
    [
      allProducts,
      allBatches,
      products,
      batches,
      addProduct,
      updateProduct,
      updateProductImage,
      adjustStock,
      adjustStockDirectly,
      applyMarkdownDiscount,
      applyMarkdownDirectly,
      historicalSalesMap,
      selectedForecastModel,
      getForecastForProduct,
      forecastMap,
      reorderRecommendations,
      slowMovingItems,
      refreshInventoryData,
    ]
  );

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>;
};

export const useInventory = (): InventoryContextType => {
  const context = useContext(InventoryContext);
  if (!context) {
    throw new Error('useInventory must be used within an InventoryProvider');
  }
  return context;
};
