import { z } from 'zod';

export const ServerCartItemSchema = z.object({
  productId: z.string().optional(),
  productName: z.string().optional(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  product: z.object({
    id: z.string().min(1, 'Product ID is required'),
    name: z.string().optional(),
    sellingPrice: z.number().optional(),
    taxRate: z.number().optional(),
    barcode: z.string().optional(),
    sku: z.string().optional(),
  }).passthrough().optional(),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unitPrice: z.number().nonnegative().optional(),
  discountPercent: z.number().min(0).max(100).default(0),
  taxRate: z.number().min(0).max(100).default(0),
  finalUnitPrice: z.number().optional(),
  taxableAmount: z.number().optional(),
  cgstAmount: z.number().optional(),
  sgstAmount: z.number().optional(),
  igstAmount: z.number().optional().default(0),
  totalAmount: z.number().nonnegative().optional(),
  selectedBatch: z.object({
    id: z.string().optional(),
    batchNumber: z.string().optional(),
    expiryDate: z.string().optional(),
  }).passthrough().optional(),
  batchId: z.string().optional(),
  batchNumber: z.string().optional(),
}).passthrough().refine((data) => data.productId || (data.product && data.product.id), {
  message: 'Either productId or product.id must be specified',
});

export const ServerPaymentSchema = z.object({
  method: z.enum(['cash', 'card', 'upi', 'cashfree', 'split']),
  cashTendered: z.number().nonnegative().optional(),
  changeDue: z.number().nonnegative().optional(),
  changeReturned: z.number().nonnegative().optional(),
  split: z.object({
    cash: z.number().nonnegative().optional(),
    upi: z.number().nonnegative().optional(),
    card: z.number().nonnegative().optional(),
  }).passthrough().optional(),
  upiRef: z.string().optional(),
  cashfreeOrderId: z.string().optional(),
  cashfreePaymentId: z.string().optional(),
  cfPaymentId: z.string().optional(),
  cashfreeStatus: z.string().optional(),
  cardLast4: z.string().optional(),
  cardNetwork: z.string().optional(),
}).passthrough();

export const ServerCustomerInfoSchema = z.object({
  name: z.string().optional().default('Walk-in Customer'),
  phone: z.string().optional().default('+91 98000 00000'),
  gstin: z.string().optional(),
}).passthrough();

export const ServerTotalsSchema = z.object({
  subtotal: z.number().nonnegative().default(0),
  grandTotal: z.number().nonnegative().default(0),
  taxableSubtotal: z.number().default(0),
  cgstTotal: z.number().default(0),
  sgstTotal: z.number().default(0),
  igstTotal: z.number().default(0),
  discountTotal: z.number().default(0),
  roundOff: z.number().default(0),
  itemCount: z.number().optional(),
}).passthrough();

export const ServerCheckoutPayloadSchema = z.object({
  storeId: z.string().optional().default('BR1'),
  items: z.array(ServerCartItemSchema).min(1, 'Cart items cannot be empty'),
  payment: ServerPaymentSchema,
  customerInfo: ServerCustomerInfoSchema.optional().default({ name: 'Walk-in Customer', phone: '+91 98000 00000' }),
  totals: ServerTotalsSchema.optional().default({ subtotal: 0, grandTotal: 0, taxableSubtotal: 0, cgstTotal: 0, sgstTotal: 0, igstTotal: 0, discountTotal: 0, roundOff: 0 }),
}).passthrough();

export type ServerCheckoutPayload = z.infer<typeof ServerCheckoutPayloadSchema>;
