export * from './owner';

export type TaxRate = 0 | 5 | 12 | 18 | 28;

export type ProductUnit = 'pcs' | 'kg' | 'pack' | 'liter' | 'g' | 'bottle' | 'bar' | 'carton' | 'tube' | 'box' | 'pouch' | 'cup';

export interface Batch {
  id: string;
  productId: string;
  batchNumber: string;
  mfgDate: string;
  expiryDate: string;
  quantity: number;
  initialQuantity: number;
  purchaseCost: number;
  receivedDate: string;
  status: 'active' | 'near_expiry' | 'expired' | 'depleted';
}

export interface Product {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  brand: string;
  category: string;
  unit: ProductUnit;
  hsnCode: string;
  purchasePrice: number;
  sellingPrice: number;
  mrp: number;
  taxRate: TaxRate;
  minStockLevel: number; // Safety threshold
  targetStockLevel: number;
  currentStock: number;
  supplierId: string;
  leadTimeDays: number;
  packSize: number; // e.g. 12 units per case
  activeDiscountPercent?: number;
  imageUrl?: string;
  description?: string;
  soldByWeight?: boolean;
  pricePerKg?: number;
  pluCode?: string;
}

export interface CartItem {
  product: Product;
  selectedBatch?: Batch;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxRate: TaxRate;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
  finalUnitPrice?: number;
}

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'split' | 'cashfree';

export interface PaymentDetails {
  method: PaymentMethod;
  cashTendered?: number;
  changeReturned?: number;
  upiRef?: string;
  cardLast4?: string;
  splitCash?: number;
  splitUpi?: number;
  splitCard?: number;
  cashfreeOrderId?: string;
  cfPaymentId?: string;
  paymentSessionId?: string;
  cashfreeStatus?: 'PAID' | 'FAILED' | 'PENDING' | 'USER_DROPPED';
}

export interface SaleTransaction {
  id: string;
  invoiceNumber: string;
  date: string; // ISO
  processedBy: 'owner';
  customerName?: string;
  customerPhone?: string;
  items: CartItem[];
  subtotal: number;
  discountTotal: number;
  taxableSubtotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  roundOff: number;
  grandTotal: number;
  payment: PaymentDetails;
  status: 'completed' | 'refunded' | 'partially_refunded';
  refundAmount?: number;
}

export interface ParkedOrder {
  id: string;
  orderNumber: string;
  timestamp: string;
  customerName?: string;
  customerPhone?: string;
  items: CartItem[];
  subtotal: number;
  grandTotal: number;
  itemCount: number;
  notes?: string;
}

export interface RefundItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  refundAmount: number;
  reason: string;
  restocked: boolean;
}

export interface RefundRecord {
  id: string;
  originalInvoiceNumber: string;
  transactionId: string;
  date: string;
  items: RefundItem[];
  totalRefund: number;
  processedBy: string;
  reason: string;
}

export interface HistoricalSalePoint {
  date: string; // YYYY-MM-DD
  unitsSold: number;
  revenue: number;
  price: number;
  isPromo: boolean;
  isStockout: boolean;
  dayOfWeek: number; // 0=Sunday, 6=Saturday
}

export type ForecastModelType = 'moving_average' | 'exponential_smoothing' | 'holt_winters' | 'feature_ml';

export interface ForecastDay {
  date: string; // YYYY-MM-DD
  dayName: string;
  forecastDemand: number;
  lowerBound: number;
  upperBound: number;
  isWeekend: boolean;
}

export interface ForecastMetrics {
  mae: number; // Mean Absolute Error
  wape: number; // Weighted Absolute Percentage Error (%)
  baselineMae: number;
  accuracyScore: number; // 0-100%
  improvementOverBaselinePct: number;
}

export interface ForecastResult {
  productId: string;
  productName: string;
  modelUsed: ForecastModelType;
  historyData: { date: string; actual: number }[];
  forecastDays: ForecastDay[];
  metrics: ForecastMetrics;
  dataPointsCount: number;
  isDataSufficient: boolean;
  trendDirection: 'up' | 'down' | 'stable';
  avgDailyDemand: number;
  peakDay: string;
}

export type StockoutRiskLevel = 'CRITICAL' | 'WARNING' | 'HEALTHY' | 'OVERSTOCKED';

// --- Season-Based & Festival-Based AI Demand Prediction Types ---
export type SeasonType = 'summer' | 'monsoon' | 'autumn' | 'winter';

export interface SeasonInfo {
  id: SeasonType;
  name: string;
  months: string;
  icon: string;
  description: string;
  peakCategories: string[];
  decliningCategories: string[];
  keyProducts: string[];
}

export type FestivalId =
  | 'diwali'
  | 'holi'
  | 'eid'
  | 'navratri'
  | 'raksha_bandhan'
  | 'ganesh_chaturthi'
  | 'pongal_sankranti'
  | 'christmas_newyear';

export type FestivalPhase = 'upcoming' | 'peak' | 'post_festival_slump';

export interface FestivalEvent {
  id: FestivalId;
  name: string;
  regionalName?: string;
  month: string;
  typicalWindow: string;
  approxDaysRemaining: number;
  phase: FestivalPhase;
  keyImpactedCategories: string[];
  highDemandKeywords: string[];
  postFestivalSlumpKeywords: string[];
  expectedSurgeMultiplier: number;
  description: string;
  festiveGifting: boolean;
}

export interface SeasonalProductPrediction {
  product: Product;
  currentStock: number;
  baselineDailySales: number;
  predictedDemandMultiplier: number;
  predictedFestivalDailyDemand: number;
  recommendedStockLevel: number;
  stockDeficit: number;
  reorderQuantity: number;
  suggestedPacksToOrder: number;
  stockoutRisk: StockoutRiskLevel;
  daysUntilStockout: number;
  isHighSurge: boolean;
  isSlumpRisk: boolean;
  relevanceLevel?: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'IRRELEVANT';
  isRelevant?: boolean;
  recommendedMarkdownPercent?: number;
  estimatedExpiryDays?: number;
  actionRequired: 'order_now' | 'stock_ready' | 'apply_markdown' | 'monitor';
  rationale: string;
}

export interface FestivalForecastOverview {
  activeSeason: SeasonInfo;
  upcomingFestivals: FestivalEvent[];
  selectedFestival: FestivalEvent;
  totalSurgeProductsCount: number;
  totalEstimatedDeficitUnits: number;
  totalEstimatedReorderCost: number;
  postFestivalClearanceCount: number;
  salvageableValue: number;
  predictions: SeasonalProductPrediction[];
}

export interface ReorderRecommendation {
  productId: string;
  product: Product;
  currentStock: number;
  onOrderStock: number;
  inventoryPosition: number;
  dailyForecast: number;
  leadTimeDays: number;
  leadTimeDemand: number;
  safetyStock: number;
  reorderPoint: number;
  suggestedOrderQuantity: number;
  packSize: number;
  recommendedPacks: number;
  recommendedUnitsRounded: number;
  stockoutRisk: StockoutRiskLevel;
  estimatedStockoutDays: number;
  urgencyScore: number; // 0 to 100
  estimatedOrderCost: number;
}

export interface SlowMovingItem {
  productId: string;
  product: Product;
  currentStock: number;
  stockValuation: number;
  avgDailySales: number;
  daysOfInventory: number;
  velocityStatus: 'critical_dead' | 'slow' | 'moderate' | 'fast';
  batches: Batch[];
  nearestExpiryDays: number;
  expiringStockQuantity: number;
  unsoldRiskValue: number;
  suggestedMarkdownPercent: number;
  projectedMarginAfterDiscount: number;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  gstin: string;
  address: string;
  paymentTerms: string;
  averageLeadTimeDays: number;
  categoriesSupplied: string[];
  rating: number;
}

export interface PurchaseOrderItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  receivedQuantity?: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  orderDate: string;
  expectedDeliveryDate: string;
  status: 'draft' | 'ordered' | 'partially_received' | 'completed' | 'cancelled';
  items: PurchaseOrderItem[];
  totalAmount: number;
  paymentStatus?: 'pending' | 'paid' | 'partial' | string;
  notes?: string;
}

export type UserRole = 'owner';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  avatar?: string;
  pin?: string;
}

export interface InventoryAdjustmentRequest {
  id: string;
  requestNumber: string;
  productId: string;
  productName: string;
  sku: string;
  batchNumber?: string;
  systemStock: number;
  physicalCount: number;
  discrepancy: number; // e.g. -4
  reason: 'damaged' | 'expired' | 'counting_error' | 'theft_missing' | 'supplier_shortage' | 'other';
  notes?: string;
  adjustedAt: string;
}

export interface ReturnRefundRequest {
  id: string;
  requestNumber: string;
  originalInvoiceNumber: string;
  customerName?: string;
  customerPhone?: string;
  items: {
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    totalAmount: number;
    reason: string;
    condition: 'unopened' | 'opened_defective' | 'damaged';
  }[];
  totalRefundAmount: number;
  refundMethod: 'cash' | 'upi' | 'store_credit';
  reasonCategory: 'defective' | 'expired' | 'wrong_item' | 'customer_remorse' | 'other';
  processedAt: string;
  creditNoteNumber?: string;
}

export type AuditActionType =
  | 'SALE'
  | 'REFUND'
  | 'STOCK_ADJUSTMENT'
  | 'PRICE_OVERRIDE'
  | 'PO_CREATE'
  | 'PO_APPROVE'
  | 'GOODS_RECEIVE'
  | 'DISCOUNT_APPLY'
  | 'MARKDOWN_APPLY'
  | 'RETURN_REQUEST'
  | 'RETURN_APPROVE'
  | 'RETURN_REJECT'
  | 'DISCREPANCY_REQUEST'
  | 'DISCREPANCY_APPROVE'
  | 'DISCREPANCY_REJECT'
  | 'USER_LOGIN'
  | 'USER_LOGOUT';

export interface AuditLog {
  id: string;
  timestamp: string;
  actionType: AuditActionType;
  details: string;
  ipOrTerminal: string;
  processedBy?: string;
}

// Clean, high-contrast SVG silhouette fallback for owners
export const DEFAULT_AVATAR_SILHOUETTE = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="%23f1f5f9"/><circle cx="50" cy="38" r="22" fill="%2364748b"/><path d="M16 90c0-18 15-32 34-32s34 14 34 32z" fill="%2364748b"/><circle cx="50" cy="50" r="48" fill="none" stroke="%23cbd5e1" stroke-width="3"/></svg>`;

export const getUserAvatar = (avatar?: string): string => {
  if (avatar && avatar.trim().length > 0) {
    return avatar;
  }
  return DEFAULT_AVATAR_SILHOUETTE;
};

// Clean SVG default product silhouette (package box with barcode)
export const DEFAULT_PRODUCT_SILHOUETTE = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="%23f8fafc"/><rect x="22" y="24" width="56" height="58" rx="6" fill="%23e2e8f0" stroke="%2364748b" stroke-width="2.5"/><path d="M22 40 L78 40" stroke="%2364748b" stroke-width="2" stroke-dasharray="3 2"/><rect x="36" y="14" width="28" height="10" rx="3" fill="%23cbd5e1" stroke="%2364748b" stroke-width="2"/><line x1="30" y1="52" x2="30" y2="70" stroke="%23475569" stroke-width="2"/><line x1="36" y1="52" x2="36" y2="70" stroke="%23475569" stroke-width="3"/><line x1="42" y1="52" x2="42" y2="70" stroke="%23475569" stroke-width="1.5"/><line x1="48" y1="52" x2="48" y2="70" stroke="%23475569" stroke-width="3"/><line x1="54" y1="52" x2="54" y2="70" stroke="%23475569" stroke-width="2"/><line x1="60" y1="52" x2="60" y2="70" stroke="%23475569" stroke-width="2.5"/><line x1="66" y1="52" x2="66" y2="70" stroke="%23475569" stroke-width="1.5"/><line x1="70" y1="52" x2="70" y2="70" stroke="%23475569" stroke-width="1"/></svg>`;

export const getProductImage = (imageUrl?: string): string => {
  if (imageUrl && imageUrl.trim().length > 0) {
    return imageUrl;
  }
  return DEFAULT_PRODUCT_SILHOUETTE;
};
