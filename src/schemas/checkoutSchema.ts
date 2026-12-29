import { z } from 'zod';

export const CartItemSchema = z.object({
  product: z.object({
    id: z.string().min(1, 'Product ID is required'),
    name: z.string().min(1, 'Product name is required'),
    sellingPrice: z.number().nonnegative('Selling price must be non-negative'),
    taxRate: z.number().min(0).max(100).default(0),
    barcode: z.string().optional(),
    sku: z.string().optional(),
  }).passthrough(),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unitPrice: z.number().nonnegative('Unit price must be non-negative'),
  discountPercent: z.number().min(0).max(100).default(0),
  taxRate: z.number().min(0).max(100).default(0),
  finalUnitPrice: z.number().nonnegative().optional(),
  taxableAmount: z.number().nonnegative().optional(),
  cgstAmount: z.number().nonnegative().optional(),
  sgstAmount: z.number().nonnegative().optional(),
  igstAmount: z.number().nonnegative().optional().default(0),
  totalAmount: z.number().nonnegative('Total amount must be non-negative'),
  selectedBatch: z.object({
    id: z.string().optional(),
    batchNumber: z.string().optional(),
    expiryDate: z.string().optional(),
  }).optional(),
});

export const SplitPaymentSchema = z.object({
  cash: z.number().nonnegative().optional().default(0),
  upi: z.number().nonnegative().optional().default(0),
  card: z.number().nonnegative().optional().default(0),
});

export const PaymentDetailsSchema = z.object({
  method: z.enum(['cash', 'card', 'upi', 'cashfree', 'split']),
  cashTendered: z.number().nonnegative().optional(),
  changeDue: z.number().nonnegative().optional(),
  split: SplitPaymentSchema.optional(),
  upiRef: z.string().optional(),
  cashfreeOrderId: z.string().optional(),
  cashfreePaymentId: z.string().optional(),
  cardLast4: z.string().optional(),
  cardNetwork: z.string().optional(),
});

export const CustomerInfoSchema = z.object({
  name: z.string().min(1).default('Walk-in Customer'),
  phone: z.string().optional().default('+91 98000 00000'),
});

export const CartTotalsSchema = z.object({
  subtotal: z.number().nonnegative(),
  discountTotal: z.number().nonnegative().default(0),
  taxableSubtotal: z.number().nonnegative(),
  cgstTotal: z.number().nonnegative().default(0),
  sgstTotal: z.number().nonnegative().default(0),
  igstTotal: z.number().nonnegative().default(0),
  roundOff: z.number().default(0),
  grandTotal: z.number().positive('Grand total must be greater than 0'),
  itemCount: z.number().int().nonnegative(),
});

export const CheckoutPayloadSchema = z.object({
  storeId: z.string().optional().default('BR1'),
  items: z.array(CartItemSchema).min(1, 'Cart cannot be empty'),
  payment: PaymentDetailsSchema,
  customerInfo: CustomerInfoSchema.optional(),
  totals: CartTotalsSchema.optional(),
});

export type CheckoutPayload = z.infer<typeof CheckoutPayloadSchema>;
export type ValidatedCartItem = z.infer<typeof CartItemSchema>;
export type ValidatedPaymentDetails = z.infer<typeof PaymentDetailsSchema>;

