import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_PRODUCT_SILHOUETTE, getProductImage, Product, TaxRate } from '../../types';
import { ProductImageModal } from '../common/ProductImageModal';
import { openFoodFactsService } from '../../services/openFoodFactsService';
import { InventorySupplierBentoGrid } from './InventorySupplierBentoGrid';
import {
  AlertTriangle,
  Camera,
  Filter,
  Globe,
  Layers,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';

export const InventoryManagement: React.FC = () => {
  const {
    products,
    batches,
    addProduct,
    adjustStock,
    showToast,
  } = useApp();

  const [selectedProductForImage, setSelectedProductForImage] = useState<Product | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedProductForBatches, setSelectedProductForBatches] = useState<Product | null>(null);

  // Adjustment modal state
  const [adjustModalProduct, setAdjustModalProduct] = useState<Product | null>(null);
  const [adjustQty, setAdjustQty] = useState<number>(0);
  const [adjustReason, setAdjustReason] = useState<string>('Damage / Spoilage');
  const [adjustBatchId, setAdjustBatchId] = useState<string>('');

  // Add Product modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdBrand, setNewProdBrand] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('Staples & Grains');
  const [newProdSku, setNewProdSku] = useState('');
  const [newProdBarcode, setNewProdBarcode] = useState('');
  const [newProdPurchasePrice, setNewProdPurchasePrice] = useState(100);
  const [newProdSellingPrice, setNewProdSellingPrice] = useState(130);
  const [newProdTaxRate, setNewProdTaxRate] = useState<TaxRate>(5);
  const [newProdInitialStock, setNewProdInitialStock] = useState(25);
  const [newProdMinStock, setNewProdMinStock] = useState(15);
  const [newProdTargetStock, setNewProdTargetStock] = useState(60);
  const [newProdImageUrl, setNewProdImageUrl] = useState('');
  const [isFetchingOFF, setIsFetchingOFF] = useState(false);
  const [offFetchBanner, setOffFetchBanner] = useState<string | null>(null);

  const handleFetchFromOpenFoodFacts = async () => {
    if (!newProdBarcode.trim()) {
      setOffFetchBanner('Please enter a Barcode (EAN-13/UPC) first.');
      return;
    }
    setIsFetchingOFF(true);
    setOffFetchBanner(null);
    try {
      const res = await openFoodFactsService.lookupBarcode(newProdBarcode);
      if (res.success && res.data) {
        setNewProdName(res.data.name);
        if (res.data.brand) setNewProdBrand(res.data.brand);
        if (res.data.category) setNewProdCategory(res.data.category);
        if (res.data.sellingPrice) setNewProdSellingPrice(res.data.sellingPrice);
        if (res.data.purchasePrice) setNewProdPurchasePrice(res.data.purchasePrice);
        if (res.data.imageUrl) setNewProdImageUrl(res.data.imageUrl);
        setOffFetchBanner(`Retrieved metadata for "${res.data.name}" from Open Food Facts!`);
      } else {
        setOffFetchBanner(res.message || 'Product not found in Open Food Facts');
      }
    } catch (err: any) {
      setOffFetchBanner(`Fetch failed: ${err.message}`);
    } finally {
      setIsFetchingOFF(false);
    }
  };

  const categories = ['ALL', ...Array.from(new Set(products.map((p) => p.category)))];

  const filteredProducts = products.filter((p) => {
    const matchesCat = selectedCategory === 'ALL' || p.category === selectedCategory;
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.barcode.includes(searchTerm);
    return matchesCat && matchesSearch;
  });

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModalProduct || adjustQty === 0) return;

    adjustStock(adjustModalProduct.id, adjustQty, adjustReason, adjustBatchId || undefined);
    showToast(
      `Stock updated for ${adjustModalProduct.name} (${adjustQty > 0 ? '+' : ''}${adjustQty} units)`,
      'success'
    );

    setAdjustModalProduct(null);
    setAdjustQty(0);
  };


  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdName) return;

    addProduct({
      sku: newProdSku || `SKU-${Date.now().toString().slice(-6)}`,
      barcode: newProdBarcode || `890${Math.floor(1000000000 + Math.random() * 9000000000)}`,
      name: newProdName,
      brand: newProdBrand || 'Generic',
      category: newProdCategory,
      unit: 'pack',
      hsnCode: '2106',
      purchasePrice: newProdPurchasePrice,
      sellingPrice: newProdSellingPrice,
      mrp: newProdSellingPrice,
      taxRate: newProdTaxRate,
      minStockLevel: newProdMinStock,
      targetStockLevel: newProdTargetStock,
      currentStock: newProdInitialStock,
      supplierId: 'sup-1',
      leadTimeDays: 3,
      packSize: 12,
      imageUrl: newProdImageUrl || undefined,
    });

    setIsAddModalOpen(false);
    setNewProdName('');
    setNewProdImageUrl('');
    setOffFetchBanner(null);
  };

  return (
    <div style={{ padding: '0 24px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Title & Top Action Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontFamily: 'var(--display)', fontSize: '1.4rem', fontWeight: 900, margin: 0, color: 'var(--ink)', textTransform: 'uppercase' }}>
            Product Catalogue & FEFO Batch Inventory
          </h2>
          <p style={{ fontSize: '0.825rem', color: 'var(--nav-muted)', margin: '2px 0 0' }}>
            Track SKUs, multi-tier GST rates, physical counts, stock reconciliations, and batch expiry
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button onClick={() => setIsAddModalOpen(true)} className="btn btn-primary">
            <Plus size={16} /> Add New SKU
          </button>
        </div>
      </div>

      {/* Modular Bento Grid: Restock & Supplier Pipeline Overview */}
      <InventorySupplierBentoGrid />

      {/* Filters & Search Bar */}
      <div className="glass-panel" style={{ padding: '14px 18px', display: 'flex', gap: '16px', alignItems: 'center', background: 'var(--paper-elevated)' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '11px', color: 'var(--nav-muted)' }} />
          <input
            type="text"
            placeholder="Search by product name, SKU or barcode..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field"
            style={{ paddingLeft: '36px', background: '#fcfbf8' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Filter size={15} color="var(--nav-muted)" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="input-field select-field"
            style={{ width: '180px', background: '#fcfbf8' }}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="glass-panel" style={{ overflow: 'hidden', background: 'var(--paper-elevated)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ background: '#f7f6f2', borderBottom: '1px solid var(--nav-line)', textAlign: 'left', color: 'var(--ink)' }}>
              <th style={{ padding: '12px 16px', fontWeight: 700 }}>Product & Brand</th>
              <th style={{ padding: '12px 16px', fontWeight: 700 }}>SKU / Barcode</th>
              <th style={{ padding: '12px 16px', fontWeight: 700 }}>Category</th>
              <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700 }}>Cost Price</th>
              <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700 }}>Selling Price</th>
              <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700 }}>GST Slab</th>
              <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700 }}>Current Stock</th>
              <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700 }}>FEFO Batches</th>
              <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.map((p) => {
              const productBatches = batches.filter((b) => b.productId === p.id && b.quantity > 0);
              const isLowStock = p.currentStock <= p.minStockLevel;

              return (
                <tr
                  key={p.id}
                  style={{
                    borderBottom: '1px solid var(--nav-line)',
                    transition: 'background 0.15s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#fcfbf8')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div
                        onClick={() => setSelectedProductForImage(p)}
                        style={{
                          position: 'relative',
                          width: '40px',
                          height: '40px',
                          borderRadius: '6px',
                          border: '1.5px solid var(--ink)',
                          background: 'var(--paper-container)',
                          cursor: 'pointer',
                          flexShrink: 0,
                          overflow: 'hidden',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        title="Click to upload/change product photo"
                      >
                        <img
                          src={getProductImage(p.imageUrl)}
                          alt={p.name}
                          style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '3px' }}
                        />
                        <div
                          style={{
                            position: 'absolute',
                            bottom: 0,
                            right: 0,
                            background: 'var(--ink)',
                            color: '#fff',
                            borderRadius: '4px 0 0 0',
                            padding: '2px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Camera size={9} />
                        </div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--ink)' }}>{p.name}</div>
                        <div style={{ fontSize: '0.725rem', color: 'var(--nav-muted)' }}>
                          Brand: {p.brand} | HSN: {p.hsnCode}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px' }} className="font-mono">
                    <div style={{ fontSize: '0.8rem', color: '#0284c7', fontWeight: 600 }}>{p.sku}</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--nav-muted)' }}>{p.barcode}</div>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span className="badge badge-cyan" style={{ fontSize: '0.7rem' }}>
                      {p.category}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }} className="font-mono">
                    ₹{p.purchasePrice.toFixed(2)}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }} className="font-mono">
                    <div style={{ fontWeight: 800, color: 'var(--ink)' }}>₹{p.sellingPrice.toFixed(2)}</div>
                    {p.mrp > p.sellingPrice && (
                      <div style={{ fontSize: '0.7rem', color: 'var(--nav-muted)', textDecoration: 'line-through' }}>
                        MRP ₹{p.mrp.toFixed(2)}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    <span className="badge badge-purple font-mono">{p.taxRate}%</span>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.95rem', color: isLowStock ? '#c52a12' : '#047857' }} className="font-mono">
                      {p.currentStock} {p.unit}
                    </div>
                    {isLowStock && (
                      <div style={{ fontSize: '0.675rem', color: '#c52a12', fontWeight: 700 }}>
                        Below Safety ({p.minStockLevel})
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                      <button
                        onClick={() => setSelectedProductForBatches(p)}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.75rem', padding: '3px 8px' }}
                      >
                        <Layers size={13} /> {productBatches.length} Batches
                      </button>
                      <span
                        style={{
                          fontSize: '0.65rem',
                          fontWeight: 800,
                          background: '#f3e8ff',
                          color: '#7e22ce',
                          border: '1px solid #c084fc',
                          padding: '2px 5px',
                          borderRadius: '4px',
                        }}
                        title="Anchored on Chain of Custody ledger"
                      >
                        On-Chain
                      </span>
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                      <button
                        onClick={() => setSelectedProductForImage(p)}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.75rem', padding: '3px 8px', borderColor: '#0284c7', color: '#0369a1' }}
                        title="Upload or update product catalog image"
                      >
                        <Camera size={13} color="#0284c7" /> Photo
                      </button>
                      <button
                        onClick={() => {
                          setAdjustModalProduct(p);
                          setAdjustQty(0);
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '0.75rem', padding: '3px 8px' }}
                        title="Adjust physical stock balance"
                      >
                        <SlidersHorizontal size={13} /> Adjust Stock
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* FEFO BATCHES MODAL */}
      {selectedProductForBatches && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '640px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--nav-line)',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, fontFamily: 'var(--display)', textTransform: 'uppercase' }}>
                  Active Batches (FEFO Priority)
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--nav-muted)' }}>
                  {selectedProductForBatches.name} (SKU: {selectedProductForBatches.sku})
                </p>
              </div>
              <button onClick={() => setSelectedProductForBatches(null)} className="btn btn-secondary btn-sm" style={{ padding: '6px' }}>
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '20px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {batches
                  .filter((b) => b.productId === selectedProductForBatches.id)
                  .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime())
                  .map((b, idx) => {
                    const daysToExpiry = Math.ceil((new Date(b.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                    const isExpiringSoon = daysToExpiry <= 7;

                    return (
                      <div
                        key={b.id}
                        style={{
                          padding: '12px 16px',
                          borderRadius: 'var(--radius-md)',
                          background: '#fcfbf8',
                          border: isExpiringSoon ? '1px solid rgba(239, 93, 68, 0.4)' : '1px solid var(--nav-line)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="badge badge-cyan font-mono">FEFO #{idx + 1}</span>
                            <span style={{ fontWeight: 700, color: 'var(--ink)' }} className="font-mono">
                              Batch: {b.batchNumber}
                            </span>
                            <span
                              style={{
                                fontSize: '0.675rem',
                                fontWeight: 800,
                                background: '#f3e8ff',
                                color: '#7e22ce',
                                border: '1px solid #c084fc',
                                padding: '2px 6px',
                                borderRadius: '4px',
                              }}
                              title="Immutable custody recorded on Ethereum EVM ledger"
                            >
                              On-Chain
                            </span>
                            {isExpiringSoon && (
                              <span className="badge badge-rose">
                                <AlertTriangle size={11} /> Expiring in {daysToExpiry} days!
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--nav-muted)', marginTop: '4px' }}>
                            Mfg: {b.mfgDate} • Expiry: <strong>{b.expiryDate}</strong> • Cost: ₹{b.purchaseCost}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 800, fontSize: '1.1rem', color: b.quantity > 0 ? '#0284c7' : 'var(--nav-muted)' }} className="font-mono">
                            {b.quantity} / {b.initialQuantity}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--nav-muted)' }}>
                            {b.status.toUpperCase()}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STOCK ADJUSTMENT MODAL */}
      {adjustModalProduct && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--nav-line)',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, fontFamily: 'var(--display)', textTransform: 'uppercase' }}>
                  Adjust Physical Stock
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--nav-muted)' }}>
                  {adjustModalProduct.name} (Current Stock: {adjustModalProduct.currentStock} {adjustModalProduct.unit})
                </p>
              </div>
              <button onClick={() => setAdjustModalProduct(null)} className="btn btn-secondary btn-sm" style={{ padding: '6px' }}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} style={{ padding: '20px' }}>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--ink)', fontWeight: 600, marginBottom: '6px' }}>
                  Quantity Delta (+ to add, - for damage/theft):
                </label>
                <input
                  type="number"
                  placeholder="e.g. -2 or +10"
                  value={adjustQty || ''}
                  onChange={(e) => setAdjustQty(parseInt(e.target.value) || 0)}
                  className="input-field font-mono"
                  autoFocus
                  required
                />
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--ink)', fontWeight: 600, marginBottom: '6px' }}>
                  Adjustment Reason:
                </label>
                <select
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="input-field select-field"
                >
                  <option value="Damage / Spoilage">Damage / Spoilage Write-Off</option>
                  <option value="Physical Count Reconciliation">Physical Count Reconciliation</option>
                  <option value="Theft / Unaccounted Shrinkage">Theft / Unaccounted Shrinkage</option>
                  <option value="Supplier Bonus / Promo Freebie">Supplier Bonus / Promo Freebie</option>
                  <option value="Customer Return Restock">Customer Return Restock</option>
                </select>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-lg"
                style={{
                  width: '100%',
                  marginTop: '8px',
                  background: '#10b981',
                  borderColor: 'var(--ink)',
                }}
              >
                Apply Stock Adjustment
              </button>
            </form>

          </div>
        </div>
      )}

      {/* ADD NEW PRODUCT MODAL */}
      {isAddModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '560px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--nav-line)',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, fontFamily: 'var(--display)', textTransform: 'uppercase' }}>
                Add New Product SKU
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="btn btn-secondary btn-sm" style={{ padding: '6px' }}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Open Food Facts Auto-Fill Bar */}
              <div
                style={{
                  padding: '12px 14px',
                  backgroundColor: '#f0fdf4',
                  border: '1.5px dashed #16a34a',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#15803d', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Globe size={15} /> Open Food Facts Auto-Fill
                  </span>
                  <span style={{ fontSize: '0.7rem', color: '#166534', fontWeight: 600 }}>EAN / UPC Global DB</span>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    placeholder="Enter/Scan Barcode (e.g. 8901030000000)..."
                    value={newProdBarcode}
                    onChange={(e) => setNewProdBarcode(e.target.value)}
                    className="input-field font-mono"
                    style={{ flex: 1, fontSize: '0.825rem', backgroundColor: 'var(--paper-elevated)' }}
                  />
                  <button
                    type="button"
                    onClick={handleFetchFromOpenFoodFacts}
                    disabled={isFetchingOFF}
                    className="btn btn-primary btn-sm"
                    style={{ backgroundColor: '#16a34a', borderColor: '#15803d', fontSize: '0.78rem', whiteSpace: 'nowrap' }}
                  >
                    {isFetchingOFF ? <RefreshCw size={13} className="spin" /> : <Sparkles size={13} />}
                    {isFetchingOFF ? 'Fetching...' : 'Fetch Info'}
                  </button>
                </div>
                {offFetchBanner && (
                  <div
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: offFetchBanner.includes('Retrieved') ? '#15803d' : '#b91c1c',
                    }}
                  >
                    {offFetchBanner}
                  </div>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--ink)', fontWeight: 600, marginBottom: '4px' }}>
                  Product Name:
                </label>
                <input
                  type="text"
                  placeholder="e.g. Britannia Bourbon Chocolate Cream Biscuits 120g"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  className="input-field"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--ink)', fontWeight: 600, marginBottom: '4px' }}>
                    Brand:
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Britannia"
                    value={newProdBrand}
                    onChange={(e) => setNewProdBrand(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--ink)', fontWeight: 600, marginBottom: '4px' }}>
                    Category:
                  </label>
                  <select
                    value={newProdCategory}
                    onChange={(e) => setNewProdCategory(e.target.value)}
                    className="input-field select-field"
                  >
                    <option value="Dairy & Eggs">Dairy & Eggs</option>
                    <option value="Staples & Grains">Staples & Grains</option>
                    <option value="Edible Oils">Edible Oils</option>
                    <option value="Snacks & Biscuits">Snacks & Biscuits</option>
                    <option value="Beverages">Beverages</option>
                    <option value="Packaged Foods">Packaged Foods</option>
                    <option value="Personal Care">Personal Care</option>
                    <option value="Household & Cleaning">Household & Cleaning</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--ink)', fontWeight: 600, marginBottom: '4px' }}>
                    Cost Price (₹):
                  </label>
                  <input
                    type="number"
                    value={newProdPurchasePrice}
                    onChange={(e) => setNewProdPurchasePrice(parseFloat(e.target.value) || 0)}
                    className="input-field font-mono"
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--ink)', fontWeight: 600, marginBottom: '4px' }}>
                    Selling Price / MRP (₹):
                  </label>
                  <input
                    type="number"
                    value={newProdSellingPrice}
                    onChange={(e) => setNewProdSellingPrice(parseFloat(e.target.value) || 0)}
                    className="input-field font-mono"
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--ink)', fontWeight: 600, marginBottom: '4px' }}>
                    GST Slab:
                  </label>
                  <select
                    value={newProdTaxRate}
                    onChange={(e) => setNewProdTaxRate(parseInt(e.target.value) as TaxRate)}
                    className="input-field select-field"
                  >
                    <option value="0">0% (Nil)</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                    <option value="28">28%</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--ink)', fontWeight: 600, marginBottom: '4px' }}>
                    Initial Stock:
                  </label>
                  <input
                    type="number"
                    value={newProdInitialStock}
                    onChange={(e) => setNewProdInitialStock(parseInt(e.target.value) || 0)}
                    className="input-field font-mono"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--ink)', fontWeight: 600, marginBottom: '4px' }}>
                    Safety Min Stock:
                  </label>
                  <input
                    type="number"
                    value={newProdMinStock}
                    onChange={(e) => setNewProdMinStock(parseInt(e.target.value) || 0)}
                    className="input-field font-mono"
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-lg" style={{ marginTop: '10px' }}>
                Save Product to Catalogue
              </button>
            </form>
          </div>
        </div>
      )}
      {/* MANAGER PRODUCT PHOTO UPLOAD MODAL */}
      <ProductImageModal
        product={selectedProductForImage}
        isOpen={!!selectedProductForImage}
        onClose={() => setSelectedProductForImage(null)}
      />
    </div>
  );
};
