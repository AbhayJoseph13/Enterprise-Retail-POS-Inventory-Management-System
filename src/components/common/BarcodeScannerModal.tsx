import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Barcode,
  Camera,
  CameraOff,
  Check,
  Edit3,
  Globe,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Sparkles,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { Product, ProductUnit, TaxRate } from '../../types';
import { audio } from '../../services/audioService';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { openFoodFactsService, OpenFoodFactsProduct } from '../../services/openFoodFactsService';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanned: (product: Product) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onScanned,
}) => {
  const { products, addProduct } = useApp();
  const [manualCode, setManualCode] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Open Food Facts state
  const [unrecognizedBarcode, setUnrecognizedBarcode] = useState<string | null>(null);
  const [isLookingUpOFF, setIsLookingUpOFF] = useState<boolean>(false);
  const [offProductDraft, setOffProductDraft] = useState<OpenFoodFactsProduct | null>(null);
  const [offEditName, setOffEditName] = useState<string>('');
  const [offEditBrand, setOffEditBrand] = useState<string>('');
  const [offEditCategory, setOffEditCategory] = useState<string>('');
  const [offEditPrice, setOffEditPrice] = useState<number>(85);
  const [offEditPurchasePrice, setOffEditPurchasePrice] = useState<number>(60);

  // Camera scanner state
  const [cameras, setCameras] = useState<{ id: string; label: string }[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [isCameraRunning, setIsCameraRunning] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(false);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerContainerId = 'pos-live-camera-reader';
  const lastScannedTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    // Discover available camera devices
    Html5Qrcode.getCameras()
      .then((devices) => {
        if (devices && devices.length > 0) {
          const list = devices.map((d) => ({
            id: d.id,
            label: d.label || `Camera ${d.id.slice(0, 5)}`,
          }));
          setCameras(list);
          // Prefer environment / rear or external camera if available
          const preferred =
            list.find((c) => /back|rear|environment|phone|droid|iriun|webcam/i.test(c.label)) || list[0];
          setSelectedCameraId(preferred.id);
        } else {
          setCameraError('No video cameras detected on this device.');
        }
      })
      .catch((err) => {
        console.warn('Error querying camera devices:', err);
        setCameraError('Camera access not granted or not available.');
      });

    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const startCamera = async (cameraId?: string) => {
    const targetId = cameraId || selectedCameraId;
    if (!targetId) {
      setCameraError('Please select a camera device first.');
      return;
    }

    setIsInitializing(true);
    setCameraError(null);

    try {
      if (scannerRef.current) {
        await stopCamera();
      }

      const html5QrCode = new Html5Qrcode(scannerContainerId, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.QR_CODE,
        ],
        verbose: false,
      });

      scannerRef.current = html5QrCode;

      await html5QrCode.start(
        targetId,
        {
          fps: 15,
          qrbox: { width: 300, height: 180 },
          aspectRatio: 1.777778,
        },
        (decodedText) => {
          // Debounce rapid continuous detections
          const now = Date.now();
          if (now - lastScannedTimeRef.current < 2000) return;
          lastScannedTimeRef.current = now;

          handleScanCode(decodedText, 'Live Camera');
        },
        () => {
          // Frame scan error (no barcode in frame) - ignore
        }
      );

      setIsCameraRunning(true);
      setIsInitializing(false);
    } catch (err: any) {
      console.error('Failed to start camera scanner:', err);
      setCameraError(err.message || 'Failed to start camera. Please check permissions.');
      setIsCameraRunning(false);
      setIsInitializing(false);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch (e) {
        console.warn('Error stopping scanner:', e);
      }
      scannerRef.current = null;
    }
    setIsCameraRunning(false);
  };

  const handleScanCode = (code: string, sourceLabel: string = 'Scanner') => {
    const cleanCode = code.trim();
    const found = products.find(
      (p) => p.barcode === cleanCode || p.sku.toLowerCase() === cleanCode.toLowerCase()
    );

    if (found) {
      audio.playBeep();
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(60);
      }
      setFeedbackMsg({
        text: `${sourceLabel}: Added ${found.name} (₹${found.sellingPrice})`,
        type: 'success',
      });
      onScanned(found);
      setTimeout(() => {
        setFeedbackMsg(null);
      }, 2500);
    } else {
      audio.playAlert();
      setUnrecognizedBarcode(cleanCode);
      setOffProductDraft(null);
      setFeedbackMsg({
        text: `Barcode "${cleanCode}" not in local catalog. Ready for Open Food Facts lookup.`,
        type: 'error',
      });
    }
  };

  const triggerOFFLookup = async (code: string) => {
    setIsLookingUpOFF(true);
    setFeedbackMsg(null);
    try {
      const res = await openFoodFactsService.lookupBarcode(code);
      if (res.success && res.data) {
        setOffProductDraft(res.data);
        setOffEditName(res.data.name);
        setOffEditBrand(res.data.brand);
        setOffEditCategory(res.data.category || 'Packaged Foods');
        setOffEditPrice(res.data.sellingPrice || 85);
        setOffEditPurchasePrice(res.data.purchasePrice || 60);
        audio.playSuccess();
      } else {
        setFeedbackMsg({
          text: `Not found in Open Food Facts (${res.message || 'Unknown product'}).`,
          type: 'error',
        });
        audio.playAlert();
      }
    } catch (err: any) {
      setFeedbackMsg({
        text: `Open Food Facts API error: ${err.message}`,
        type: 'error',
      });
    } finally {
      setIsLookingUpOFF(false);
    }
  };

  const handleSaveOFFProduct = () => {
    if (!offProductDraft || !offEditName.trim()) return;

    const validUnit: ProductUnit =
      offProductDraft.unit === 'liter' ||
      offProductDraft.unit === 'kg' ||
      offProductDraft.unit === 'g' ||
      offProductDraft.unit === 'bottle' ||
      offProductDraft.unit === 'bar' ||
      offProductDraft.unit === 'carton' ||
      offProductDraft.unit === 'tube' ||
      offProductDraft.unit === 'pcs'
        ? offProductDraft.unit
        : 'pack';

    const validTaxRate: TaxRate = (
      [0, 5, 12, 18, 28].includes(Number(offProductDraft.taxRate))
        ? Number(offProductDraft.taxRate)
        : 5
    ) as TaxRate;

    const newProd: Omit<Product, 'id'> = {
      sku: `SKU-OFF-${Date.now().toString().slice(-4)}`,
      barcode: offProductDraft.barcode,
      name: offEditName.trim(),
      brand: offEditBrand.trim() || 'Imported Goods',
      category: offEditCategory.trim() || 'Packaged Foods',
      unit: validUnit,
      hsnCode: offProductDraft.hsnCode || '2106',
      purchasePrice: offEditPurchasePrice,
      sellingPrice: offEditPrice,
      mrp: offEditPrice,
      taxRate: validTaxRate,
      minStockLevel: 10,
      targetStockLevel: 50,
      currentStock: 25,
      supplierId: 'sup-1',
      leadTimeDays: 2,
      packSize: 1,
      imageUrl: offProductDraft.imageUrl || '',
    };

    addProduct(newProd);

    // Build the created product object to pass to onScanned
    const fullCreatedProduct: Product = {
      ...newProd,
      id: `prod-${Date.now()}`,
    };

    onScanned(fullCreatedProduct);
    audio.playSuccess();
    setFeedbackMsg({
      text: `Added "${newProd.name}" from Open Food Facts into store catalog and ringing up!`,
      type: 'success',
    });

    setUnrecognizedBarcode(null);
    setOffProductDraft(null);
    setTimeout(() => {
      setFeedbackMsg(null);
      onClose();
    }, 1500);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode) return;
    handleScanCode(manualCode, 'Manual Entry');
    setManualCode('');
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div
        className="modal-content"
        style={{
          maxWidth: '560px',
          backgroundColor: '#0f172a',
          color: '#f8fafc',
          border: '1px solid #334155',
          borderRadius: '16px',
          overflow: 'hidden',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid #334155',
            background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                backgroundColor: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
              }}
            >
              <Barcode size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: '#f8fafc' }}>
                Optical Barcode Scanner
              </h3>
              <p style={{ fontSize: '0.75rem', color: '#94a3b8', margin: 0 }}>
                Scan physical retail packaging using web camera or phone webcam
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '6px',
              borderRadius: '8px',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Camera Selector and Controls */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              backgroundColor: '#1e293b',
              padding: '10px 14px',
              borderRadius: '10px',
              border: '1px solid #334155',
            }}
          >
            <Video size={18} color="#38bdf8" />
            <select
              value={selectedCameraId}
              onChange={(e) => {
                setSelectedCameraId(e.target.value);
                if (isCameraRunning) {
                  startCamera(e.target.value);
                }
              }}
              style={{
                flex: 1,
                backgroundColor: 'transparent',
                border: 'none',
                color: '#f8fafc',
                fontSize: '0.85rem',
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              {cameras.length > 0 ? (
                cameras.map((c) => (
                  <option key={c.id} value={c.id} style={{ backgroundColor: '#1e293b', color: '#fff' }}>
                    {c.label}
                  </option>
                ))
              ) : (
                <option value="">Default Web Camera</option>
              )}
            </select>

            {isCameraRunning ? (
              <button
                onClick={stopCamera}
                style={{
                  backgroundColor: '#ef4444',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <CameraOff size={14} /> Stop
              </button>
            ) : (
              <button
                onClick={() => startCamera()}
                disabled={isInitializing}
                style={{
                  backgroundColor: '#2563eb',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 14px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                {isInitializing ? (
                  <>
                    <RefreshCw size={14} className="spin" /> Opening...
                  </>
                ) : (
                  <>
                    <Camera size={14} /> Start Camera
                  </>
                )}
              </button>
            )}
          </div>

          {/* Live Camera Viewport Container */}
          <div
            style={{
              position: 'relative',
              minHeight: '220px',
              backgroundColor: '#090d16',
              borderRadius: '12px',
              border: isCameraRunning ? '2px solid #22c55e' : '2px dashed #334155',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Target element where html5-qrcode renders video */}
            <div
              id={scannerContainerId}
              style={{
                width: '100%',
                display: isCameraRunning ? 'block' : 'none',
              }}
            />

            {!isCameraRunning && !isInitializing && (
              <div style={{ textAlign: 'center', padding: '24px' }}>
                <Camera size={44} color="#475569" style={{ margin: '0 auto 12px auto' }} />
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#e2e8f0', marginBottom: '4px' }}>
                  Live Optical Camera Scanner
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', maxWidth: '360px', margin: '0 auto 14px auto' }}>
                  Click <strong>"Start Camera"</strong> above to point your webcam or mobile camera at retail barcodes.
                </div>
                <button
                  onClick={() => startCamera()}
                  style={{
                    backgroundColor: '#2563eb',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '8px 18px',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Camera size={16} /> Activate Camera Scanner
                </button>
              </div>
            )}

            {isInitializing && (
              <div style={{ textAlign: 'center', padding: '20px' }}>
                <RefreshCw size={32} color="#38bdf8" className="spin" style={{ margin: '0 auto 10px auto' }} />
                <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Accessing video stream...</div>
              </div>
            )}

            {cameraError && (
              <div
                style={{
                  position: 'absolute',
                  bottom: '10px',
                  left: '10px',
                  right: '10px',
                  padding: '8px 12px',
                  backgroundColor: 'rgba(239, 68, 68, 0.9)',
                  color: '#fff',
                  borderRadius: '6px',
                  fontSize: '0.78rem',
                  textAlign: 'center',
                }}
              >
                {cameraError}
              </div>
            )}
          </div>

          {/* Feedback Banner */}
          {feedbackMsg && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '0.84rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                backgroundColor: feedbackMsg.type === 'success' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                color: feedbackMsg.type === 'success' ? '#4ade80' : '#f87171',
                border: `1px solid ${feedbackMsg.type === 'success' ? '#22c55e' : '#ef4444'}`,
                animation: 'fadeIn 0.2s ease-in-out',
              }}
            >
              {feedbackMsg.type === 'success' ? <Check size={16} /> : <X size={16} />}
              <span>{feedbackMsg.text}</span>
            </div>
          )}

          {/* Manual Entry Form */}
          <form onSubmit={handleManualSubmit} style={{ display: 'flex', gap: '8px' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <input
                type="text"
                placeholder="Or type/paste Barcode (e.g. 8901262010051)..."
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                style={{
                  width: '100%',
                  backgroundColor: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  padding: '10px 14px',
                  color: '#f8fafc',
                  fontSize: '0.85rem',
                  fontFamily: 'monospace',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>
            <button
              type="submit"
              style={{
                backgroundColor: '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                padding: '0 16px',
                fontSize: '0.84rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Search size={16} /> Lookup
            </button>
          </form>

          {/* Open Food Facts Unrecognized Barcode Card */}
          {unrecognizedBarcode && !offProductDraft && (
            <div
              style={{
                padding: '12px 16px',
                backgroundColor: 'rgba(2, 132, 199, 0.12)',
                border: '1px solid #0284c7',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                animation: 'fadeIn 0.2s ease-in-out',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#38bdf8', fontWeight: 700, fontSize: '0.85rem' }}>
                  <Globe size={16} /> Open Food Facts Lookup
                </div>
                <div style={{ fontSize: '0.75rem', color: '#cbd5e1', marginTop: '2px' }}>
                  Barcode <span style={{ fontFamily: 'monospace', color: '#38bdf8' }}>{unrecognizedBarcode}</span> not in store. Query global catalog?
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => triggerOFFLookup(unrecognizedBarcode)}
                  disabled={isLookingUpOFF}
                  style={{
                    backgroundColor: '#0284c7',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  {isLookingUpOFF ? <RefreshCw size={13} className="spin" /> : <Sparkles size={13} />}
                  {isLookingUpOFF ? 'Searching...' : 'Fetch Metadata'}
                </button>
                <button
                  type="button"
                  onClick={() => setUnrecognizedBarcode(null)}
                  style={{
                    backgroundColor: 'transparent',
                    color: '#94a3b8',
                    border: '1px solid #475569',
                    borderRadius: '6px',
                    padding: '6px 10px',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Open Food Facts Verification & Quick Add Drawer */}
          {offProductDraft && (
            <div
              style={{
                padding: '16px',
                backgroundColor: '#1e293b',
                border: '1px solid #22c55e',
                borderRadius: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
                animation: 'slideUp 0.25s ease-out',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ backgroundColor: '#22c55e', color: 'var(--ink)', borderRadius: '4px', padding: '2px 6px', fontSize: '0.7rem', fontWeight: 800 }}>
                    OPEN FOOD FACTS
                  </span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#f8fafc' }}>
                    Verify & Ring Up Product
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOffProductDraft(null)}
                  style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                >
                  <X size={16} />
                </button>
              </div>

              <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                {offProductDraft.imageUrl ? (
                  <img
                    src={offProductDraft.imageUrl}
                    alt={offEditName}
                    style={{ width: '64px', height: '64px', objectFit: 'contain', borderRadius: '8px', backgroundColor: '#0f172a', padding: '4px' }}
                  />
                ) : (
                  <div
                    style={{
                      width: '64px',
                      height: '64px',
                      borderRadius: '8px',
                      backgroundColor: '#0f172a',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    <Barcode size={32} />
                  </div>
                )}
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 600 }}>Product Title</label>
                  <input
                    type="text"
                    value={offEditName}
                    onChange={(e) => setOffEditName(e.target.value)}
                    style={{
                      width: '100%',
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '6px',
                      padding: '6px 10px',
                      color: '#f8fafc',
                      fontSize: '0.825rem',
                      fontWeight: 600,
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 600 }}>Brand</label>
                  <input
                    type="text"
                    value={offEditBrand}
                    onChange={(e) => setOffEditBrand(e.target.value)}
                    style={{
                      width: '100%',
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '6px',
                      padding: '6px 10px',
                      color: '#f8fafc',
                      fontSize: '0.8rem',
                      outline: 'none',
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 600 }}>Category</label>
                  <input
                    type="text"
                    value={offEditCategory}
                    onChange={(e) => setOffEditCategory(e.target.value)}
                    style={{
                      width: '100%',
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '6px',
                      padding: '6px 10px',
                      color: '#f8fafc',
                      fontSize: '0.8rem',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 600 }}>Selling Price (₹)</label>
                  <input
                    type="number"
                    value={offEditPrice}
                    onChange={(e) => setOffEditPrice(Number(e.target.value))}
                    style={{
                      width: '100%',
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '6px',
                      padding: '6px 10px',
                      color: '#4ade80',
                      fontWeight: 800,
                      fontSize: '0.9rem',
                      outline: 'none',
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 600 }}>Barcode (EAN/UPC)</label>
                  <div style={{ padding: '6px 10px', backgroundColor: '#0f172a', borderRadius: '6px', fontSize: '0.8rem', color: '#94a3b8', fontFamily: 'monospace' }}>
                    {offProductDraft.barcode}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={handleSaveOFFProduct}
                  style={{
                    flex: 1,
                    backgroundColor: '#16a34a',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '8px 16px',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                  }}
                >
                  <Plus size={16} /> Save to Catalog & Add to Cart
                </button>
                <button
                  type="button"
                  onClick={() => setOffProductDraft(null)}
                  style={{
                    backgroundColor: 'transparent',
                    border: '1px solid #475569',
                    color: '#94a3b8',
                    borderRadius: '8px',
                    padding: '8px 14px',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Quick Simulation Barcodes */}
          <div>
            <div
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                color: '#94a3b8',
                marginBottom: '8px',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Quick Test Barcodes (Click to simulate instant scan)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
              {products.slice(0, 6).map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleScanCode(p.barcode, 'Test Palette')}
                  style={{
                    backgroundColor: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    textAlign: 'left',
                    color: '#f8fafc',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <Barcode size={16} color="#38bdf8" />
                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <div style={{ fontWeight: 600, fontSize: '0.8rem', color: '#f1f5f9' }}>
                      {p.name.split(' ').slice(0, 3).join(' ')}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', fontFamily: 'monospace' }}>
                      {p.barcode} • ₹{p.sellingPrice}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
