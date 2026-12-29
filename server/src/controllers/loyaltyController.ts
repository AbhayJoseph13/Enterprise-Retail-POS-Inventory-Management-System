import { Request, Response } from 'express';
import { Customer, LoyaltyTier } from '../models/Customer.js';
import { LoyaltyTransaction } from '../models/LoyaltyTransaction.js';
import { Coupon } from '../models/Coupon.js';

export const TIER_CONFIG = {
  silver: { minLifetimePoints: 0, pointsPer10Rupees: 1.0 },
  gold: { minLifetimePoints: 500, pointsPer10Rupees: 1.5 },
  platinum: { minLifetimePoints: 2000, pointsPer10Rupees: 2.0 },
  pointValueInRupees: 0.10, // 100 points = ₹10
};

export const calculateTier = (lifetimePoints: number): LoyaltyTier => {
  if (lifetimePoints >= TIER_CONFIG.platinum.minLifetimePoints) return 'platinum';
  if (lifetimePoints >= TIER_CONFIG.gold.minLifetimePoints) return 'gold';
  return 'silver';
};

// POST /api/loyalty/customers — find or create customer
export const findOrCreateCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone, name = 'Valued Customer', email, dateOfBirth, anniversary, storeId = 'br-1' } = req.body;

    if (!phone) {
      res.status(400).json({ success: false, message: 'Customer phone number is required' });
      return;
    }

    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    let customer = await Customer.findOne({ phone: cleanPhone });

    if (!customer) {
      customer = new Customer({
        phone: cleanPhone,
        name: name.trim(),
        email: email?.trim(),
        dateOfBirth,
        anniversary,
        storeId,
        loyaltyPoints: 0,
        lifetimePoints: 0,
        tier: 'silver',
        totalSpend: 0,
        visitCount: 0,
        preferences: { categories: [], avgBasketSize: 0 },
      });
      await customer.save();
    }

    res.json({ success: true, data: customer });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create or lookup customer';
    res.status(500).json({ success: false, message: msg });
  }
};

// GET /api/loyalty/customers/:phone — fetch profile + points + tier + recent history
export const getCustomerProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const phone = String(req.params.phone).replace(/[^0-9+]/g, '');
    const customer = await Customer.findOne({ phone });

    if (!customer) {
      res.status(404).json({ success: false, message: 'Customer not found' });
      return;
    }

    const recentHistory = await LoyaltyTransaction.find({ customerPhone: phone })
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      success: true,
      data: {
        customer,
        recentHistory,
        pointValueInRupees: customer.loyaltyPoints * TIER_CONFIG.pointValueInRupees,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error retrieving customer profile';
    res.status(500).json({ success: false, message: msg });
  }
};

// POST /api/loyalty/earn — earn points from transaction
export const earnPoints = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone, amount, saleId, storeId = 'br-1' } = req.body;

    if (!phone || !amount || amount <= 0) {
      res.status(400).json({ success: false, message: 'Valid phone and spend amount are required' });
      return;
    }

    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    let customer = await Customer.findOne({ phone: cleanPhone });

    if (!customer) {
      customer = new Customer({
        phone: cleanPhone,
        name: 'Walk-in Customer',
        storeId,
        loyaltyPoints: 0,
        lifetimePoints: 0,
        tier: 'silver',
        totalSpend: 0,
        visitCount: 0,
        preferences: { categories: [], avgBasketSize: 0 },
      });
    }

    const currentTier = customer.tier;
    const rate = TIER_CONFIG[currentTier]?.pointsPer10Rupees ?? 1.0;
    const earnedPoints = Math.floor((amount / 10) * rate);

    const balanceBefore = customer.loyaltyPoints;
    customer.loyaltyPoints += earnedPoints;
    customer.lifetimePoints += earnedPoints;
    customer.totalSpend += amount;
    customer.visitCount += 1;
    customer.lastVisitDate = new Date();

    // Check tier promotion
    const newTier = calculateTier(customer.lifetimePoints);
    if (newTier !== customer.tier) {
      customer.tier = newTier;
      customer.tierUpdatedAt = new Date();
    }

    await customer.save();

    const tx = new LoyaltyTransaction({
      customerId: customer._id.toString(),
      customerPhone: cleanPhone,
      type: 'earn',
      points: earnedPoints,
      balanceBefore,
      balanceAfter: customer.loyaltyPoints,
      relatedSaleId: saleId,
      description: `Earned ${earnedPoints} points on spend of ₹${amount.toLocaleString('en-IN')}`,
      storeId,
    });
    await tx.save();

    res.json({
      success: true,
      data: {
        customer,
        earnedPoints,
        newBalance: customer.loyaltyPoints,
        tier: customer.tier,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to earn loyalty points';
    res.status(500).json({ success: false, message: msg });
  }
};

// POST /api/loyalty/redeem — redeem points at checkout
export const redeemPoints = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone, pointsToRedeem, saleId, storeId = 'br-1' } = req.body;

    if (!phone || !pointsToRedeem || pointsToRedeem <= 0) {
      res.status(400).json({ success: false, message: 'Valid phone and points amount are required' });
      return;
    }

    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    const customer = await Customer.findOne({ phone: cleanPhone });

    if (!customer) {
      res.status(404).json({ success: false, message: 'Customer not found' });
      return;
    }

    if (customer.loyaltyPoints < pointsToRedeem) {
      res.status(400).json({
        success: false,
        message: `Insufficient points balance. Available: ${customer.loyaltyPoints}, Requested: ${pointsToRedeem}`,
      });
      return;
    }

    const balanceBefore = customer.loyaltyPoints;
    customer.loyaltyPoints -= pointsToRedeem;
    await customer.save();

    const discountAmount = pointsToRedeem * TIER_CONFIG.pointValueInRupees;

    const tx = new LoyaltyTransaction({
      customerId: customer._id.toString(),
      customerPhone: cleanPhone,
      type: 'redeem',
      points: pointsToRedeem,
      balanceBefore,
      balanceAfter: customer.loyaltyPoints,
      relatedSaleId: saleId,
      description: `Redeemed ${pointsToRedeem} points for ₹${discountAmount.toFixed(2)} discount`,
      storeId,
    });
    await tx.save();

    res.json({
      success: true,
      data: {
        customer,
        redeemedPoints: pointsToRedeem,
        discountAmount,
        remainingBalance: customer.loyaltyPoints,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to redeem points';
    res.status(500).json({ success: false, message: msg });
  }
};

// GET /api/loyalty/customers/:phone/history — paginated history
export const getCustomerHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    const phone = String(req.params.phone).replace(/[^0-9+]/g, '');
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.max(1, parseInt(req.query.limit as string) || 20);

    const transactions = await LoyaltyTransaction.find({ customerPhone: phone })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    const total = await LoyaltyTransaction.countDocuments({ customerPhone: phone });

    res.json({
      success: true,
      data: {
        transactions,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to retrieve history';
    res.status(500).json({ success: false, message: msg });
  }
};

// GET /api/loyalty/leaderboard — top 20 customers
export const getLeaderboard = async (_req: Request, res: Response): Promise<void> => {
  try {
    const topCustomers = await Customer.find()
      .sort({ lifetimePoints: -1 })
      .limit(20);

    const tierCounts = {
      silver: await Customer.countDocuments({ tier: 'silver' }),
      gold: await Customer.countDocuments({ tier: 'gold' }),
      platinum: await Customer.countDocuments({ tier: 'platinum' }),
    };

    res.json({
      success: true,
      data: {
        topCustomers,
        tierCounts,
        totalCustomers: await Customer.countDocuments(),
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to retrieve leaderboard';
    res.status(500).json({ success: false, message: msg });
  }
};

// POST /api/loyalty/coupons — create coupon
export const createCoupon = async (req: Request, res: Response): Promise<void> => {
  try {
    const { code, type, value, minCartValue = 0, expiresAt, maxUses = 1000, applicableCategories = [] } = req.body;

    if (!code || !type || value === undefined || !expiresAt) {
      res.status(400).json({ success: false, message: 'Missing required coupon fields' });
      return;
    }

    const cleanCode = code.toUpperCase().trim();
    const existing = await Coupon.findOne({ code: cleanCode });
    if (existing) {
      res.status(400).json({ success: false, message: 'Coupon with this code already exists' });
      return;
    }

    const coupon = new Coupon({
      code: cleanCode,
      type,
      value: Number(value),
      minCartValue: Number(minCartValue),
      applicableCategories,
      applicableSKUs: [],
      maxUses: Number(maxUses),
      expiresAt: new Date(expiresAt),
      isActive: true,
    });
    await coupon.save();

    res.json({ success: true, data: coupon });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create coupon';
    res.status(500).json({ success: false, message: msg });
  }
};

// POST /api/loyalty/coupons/validate — validate coupon code at checkout
export const validateCoupon = async (req: Request, res: Response): Promise<void> => {
  try {
    const { code, cartTotal = 0 } = req.body;

    if (!code) {
      res.status(400).json({ success: false, message: 'Coupon code is required' });
      return;
    }

    const cleanCode = String(code).toUpperCase().trim();
    const coupon = await Coupon.findOne({ code: cleanCode });

    if (!coupon || !coupon.isActive) {
      res.status(404).json({ success: false, message: 'Invalid or inactive coupon code' });
      return;
    }

    if (new Date() > coupon.expiresAt) {
      res.status(400).json({ success: false, message: 'This coupon has expired' });
      return;
    }

    if (coupon.usedCount >= coupon.maxUses) {
      res.status(400).json({ success: false, message: 'Coupon usage limit reached' });
      return;
    }

    if (cartTotal < coupon.minCartValue) {
      res.status(400).json({
        success: false,
        message: `Cart total must be at least ₹${coupon.minCartValue.toLocaleString('en-IN')} to apply this coupon.`,
      });
      return;
    }

    let discountAmount = 0;
    if (coupon.type === 'percent_off') {
      discountAmount = Math.round(((cartTotal * coupon.value) / 100) * 100) / 100;
    } else if (coupon.type === 'flat_off') {
      discountAmount = Math.min(cartTotal, coupon.value);
    } else {
      discountAmount = coupon.value;
    }

    res.json({
      success: true,
      data: {
        code: coupon.code,
        type: coupon.type,
        value: coupon.value,
        discountAmount,
        message: `Coupon applied: ₹${discountAmount.toFixed(2)} OFF`,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Coupon validation failed';
    res.status(500).json({ success: false, message: msg });
  }
};

// PUT /api/loyalty/customers/:phone/tier — recalculate tier
export const updateCustomerTier = async (req: Request, res: Response): Promise<void> => {
  try {
    const phone = String(req.params.phone).replace(/[^0-9+]/g, '');
    const customer = await Customer.findOne({ phone });

    if (!customer) {
      res.status(404).json({ success: false, message: 'Customer not found' });
      return;
    }

    const calculated = calculateTier(customer.lifetimePoints);
    customer.tier = calculated;
    customer.tierUpdatedAt = new Date();
    await customer.save();

    res.json({ success: true, data: customer });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update customer tier';
    res.status(500).json({ success: false, message: msg });
  }
};

