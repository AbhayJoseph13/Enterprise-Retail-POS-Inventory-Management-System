import { Request, Response } from 'express';
import { Supplier } from '../models/Supplier.js';
import { AuthRequest } from '../middleware/auth.js';

export const getSuppliers = async (_req: Request, res: Response): Promise<void> => {
  try {
    const suppliers = await Supplier.find({ isActive: true }).sort({ name: 1 });
    const formatted = suppliers.map((s) => ({
      id: s.customId,
      name: s.name,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      gstin: s.gstin,
      address: s.address,
      paymentTerms: s.paymentTerms,
      averageLeadTimeDays: s.averageLeadTimeDays,
      categoriesSupplied: s.categoriesSupplied,
      rating: s.rating,
    }));

    res.json({ success: true, count: formatted.length, data: formatted });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createSupplier = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = req.body;
    const count = await Supplier.countDocuments();
    const customId = body.id || `sup-${count + 1}`;

    const supplier = new Supplier({
      ...body,
      customId,
    });

    await supplier.save();
    res.status(201).json({ success: true, data: supplier });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateSupplier = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const supplier = await Supplier.findOne({ customId: id });
    if (!supplier) {
      res.status(404).json({ success: false, message: 'Supplier not found' });
      return;
    }

    Object.assign(supplier, updates);
    await supplier.save();

    res.json({ success: true, data: supplier });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
