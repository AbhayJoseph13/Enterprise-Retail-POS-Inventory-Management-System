import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Copy,
  Flashlight,
  FlashlightOff,
  History,
  Layers,
  Package,
  Printer,
  QrCode,
  Radio,
  RefreshCw,
  Scan,
  Send,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { deviceBridge } from '../../services/deviceBridge';
import { audio } from '../../services/audioService';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';

interface ScannedEntry {
  barcode: string;
  name: string;
  time: string;
}

const QUICK_PRODUCTS = [
  { barcode: '8901262010051', name: 'Amul Milk 500ml', price: '₹27' },
  { barcode: '8901030777123', name: 'Tata Salt 1kg', price: '₹28' },
  { barcode: '8906007281014', name: 'Fortune Oil 1L', price: '₹149' },
  { barcode: '8901058852410', name: 'Maggi Noodles', price: '₹14' },
  { barcode: '8901725181222', name: 'Aashirvaad Atta 5kg', price: '₹260' },
  { barcode: '8901719101014', name: 'Parle-G Biscuits', price: '₹28' },
  { barcode: '8901764012204', name: 'Coca-Cola 750ml', price: '₹40' },
  { barcode: '8901396112001', name: 'Dettol Soap 125g', price: '₹56' },
  { barcode: '8906077380123', name: 'Epigamia Yogurt', price: '₹50' },
];

export const MobileCompanion: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'scanner' | 'printer'>('scanner');
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [terminalId, setTerminalId] = useState<string>('POS-01');
  const [scanHistory, setScanHistory] = useState<ScannedEntry[]>([]);
  const [manualBarcode, setManualBarcode] = useState<string>('');
  const [latestReceipt, setLatestReceipt] = useState<any | null>(null);
  const [liveCart, setLiveCart] = useState<any | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [hasTorch, setHasTorch] = useState<boolean>(false);
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);
  const [scanFlash, setScanFlash] = useState<boolean>(false);
  const [isPrintingAnim, setIsPrintingAnim] = useState<boolean>(false);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [videoRefState] = useState<HTMLVideoElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    // Read terminal from URL
    const params = new URLSearchParams(window.location.search);
    const term = params.get('terminal') || 'POS-01';
    setTerminalId(term);

    // Initialize device bridge as mobile role
    deviceBridge.init('mobile', term);

    // Listen for device status
    const unsubStatus = deviceBridge.onDeviceStatus((status) => {
      setIsConnected(true);
    });

    // Listen for live cart sync
    const unsubCart = deviceBridge.onCartSync((cart) => {
      setLiveCart(cart);
    });

    // Listen for incoming print jobs from POS terminal
    const unsubPrint = deviceBridge.onPrintReceipt((invoice) => {
      setLatestReceipt(invoice);
      setActiveTab('printer');
      setIsPrintingAnim(true);
      audio.playPrinterSound();
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([120, 60, 120]);
      }
      setTimeout(() => setIsPrintingAnim(false), 2000);
    });

    return () => {
      unsubStatus();
      unsubCart();
      unsubPrint();
      stopCamera();
    };
  }, []);

  // Camera Management using Html5Qrcode
  const html5ScannerRef = useRef<Html5Qrcode | null>(null);

  const startCamera = async () => {
    try {
      if (html5ScannerRef.current) {
        await stopCamera();
      }

      const scanner = new Html5Qrcode('mobile-camera-reader', {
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

      html5ScannerRef.current = scanner;

      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 15,
          qrbox: { width: 280, height: 160 },
          aspectRatio: 1.777778,
        },
        (decodedText) => {
          handleTriggerScan(decodedText, 'Camera Scan');
        },
        () => {
          // Frame error (no barcode)
        }
      );
      setIsCameraActive(true);
    } catch (err: any) {
      console.warn('Camera failed:', err);
      setCameraError('Camera error: ' + (err.message || 'Please check camera permissions in your browser.'));
      setIsCameraActive(false);
    }
  };

  const stopCamera = async () => {
    if (html5ScannerRef.current) {
      try {
        if (html5ScannerRef.current.isScanning) {
          await html5ScannerRef.current.stop();
        }
        html5ScannerRef.current.clear();
      } catch (e) {
        console.warn(e);
      }
      html5ScannerRef.current = null;
    }
    setIsCameraActive(false);
  };

  // Perform Scan Action
  const handleTriggerScan = (barcode: string, label?: string) => {
    if (!barcode) return;

    // Laser beep and tactile vibration
    audio.playBeep();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(60);
    }

    // Visual flash feedback
    setScanFlash(true);
    setTimeout(() => setScanFlash(false), 250);

    // Send through WebSocket to terminal
    deviceBridge.sendScan(barcode);

    // Add to local scan history
    const matched = QUICK_PRODUCTS.find((p) => p.barcode === barcode);
    const entry: ScannedEntry = {
      barcode,
      name: label || matched?.name || `Barcode ${barcode}`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    };
    setScanHistory((prev) => [entry, ...prev.slice(0, 19)]);
    setManualBarcode('');
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#090d16',
        color: '#f8fafc',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        display: 'flex',
        flexDirection: 'column',
        maxWidth: '480px',
        margin: '0 auto',
        boxShadow: '0 0 40px rgba(0,0,0,0.8)',
      }}
    >
      {/* Top Mobile App Bar */}
      <header
        style={{
          padding: '12px 16px',
          backgroundColor: '#0f172a',
          borderBottom: '1px solid #1e293b',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          position: 'sticky',
          top: 0,
          zIndex: 50,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              backgroundColor: '#2563eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Smartphone size={18} color="#fff" />
          </div>
          <div>
            <h1 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0, lineHeight: 1.2 }}>
              POS Mobile Companion
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  backgroundColor: '#22c55e',
                }}
              />
              <span style={{ fontSize: '0.72rem', color: '#4ade80', fontWeight: 600 }}>
                Synced: {terminalId}
              </span>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div
          style={{
            display: 'flex',
            backgroundColor: '#1e293b',
            borderRadius: '20px',
            padding: '2px',
            border: '1px solid #334155',
          }}
        >
          <button
            onClick={() => setActiveTab('scanner')}
            style={{
              padding: '6px 12px',
              borderRadius: '16px',
              border: 'none',
              fontSize: '0.75rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: activeTab === 'scanner' ? '#3b82f6' : 'transparent',
              color: activeTab === 'scanner' ? '#fff' : '#94a3b8',
            }}
          >
            <Scan size={13} /> Scanner
          </button>
          <button
            onClick={() => setActiveTab('printer')}
            style={{
              padding: '6px 12px',
              borderRadius: '16px',
              border: 'none',
              fontSize: '0.75rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: activeTab === 'printer' ? '#3b82f6' : 'transparent',
              color: activeTab === 'printer' ? '#fff' : '#94a3b8',
            }}
          >
            <Printer size={13} /> Thermal
          </button>
        </div>
      </header>

      {/* Main Mode View */}
      <main style={{ flex: 1, padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {activeTab === 'scanner' ? (
          <>
            {cameraError && (
              <div
                style={{
                  padding: '10px 14px',
                  backgroundColor: '#7f1d1d',
                  border: '1px solid #ef4444',
                  borderRadius: '10px',
                  color: '#fecaca',
                  fontSize: '0.8rem',
                }}
              >
                {cameraError}
              </div>
            )}
            {/* Camera Viewfinder Box */}
            <div
              style={{
                borderRadius: '14px',
                overflow: 'hidden',
                backgroundColor: '#111827',
                border: scanFlash ? '2px solid #22c55e' : '1px solid #374151',
                position: 'relative',
                height: '240px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'border-color 0.15s ease',
              }}
            >
              {/* html5-qrcode camera mounting container */}
              <div
                id="mobile-camera-reader"
                style={{
                  width: '100%',
                  display: isCameraActive ? 'block' : 'none',
                }}
              />

              {isCameraActive && (
                <button
                  onClick={stopCamera}
                  style={{
                    position: 'absolute',
                    bottom: '12px',
                    backgroundColor: 'rgba(239, 68, 68, 0.9)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '20px',
                    padding: '6px 16px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    zIndex: 10,
                  }}
                >
                  Close Camera
                </button>
              )}

              {!isCameraActive && (
                <div style={{ textAlign: 'center', padding: '20px' }}>
                  <div
                    style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '50%',
                      backgroundColor: 'rgba(59, 130, 246, 0.15)',
                      color: '#60a5fa',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 12px auto',
                    }}
                  >
                    <Camera size={28} />
                  </div>
                  <h3 style={{ margin: '0 0 6px 0', fontSize: '0.95rem', color: '#f1f5f9' }}>
                    Camera Barcode Scanner
                  </h3>
                  <p style={{ margin: '0 0 14px 0', fontSize: '0.78rem', color: '#94a3b8' }}>
                    Point camera at retail products to scan instantly
                  </p>
                  <button
                    onClick={startCamera}
                    style={{
                      backgroundColor: '#2563eb',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '8px 18px',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Camera size={16} /> Open Camera
                  </button>
                </div>
              )}
            </div>

            {/* Quick 1-Tap Barcode Palette (Ultra useful for testing without physical barcodes) */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '8px',
                }}
              >
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase' }}>
                  1-Tap Barcode Simulator
                </span>
                <span style={{ fontSize: '0.72rem', color: '#38bdf8' }}>Tap to scan into POS</span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: '8px',
                  maxHeight: '220px',
                  overflowY: 'auto',
                }}
              >
                {QUICK_PRODUCTS.map((prod) => (
                  <button
                    key={prod.barcode}
                    onClick={() => handleTriggerScan(prod.barcode, prod.name)}
                    style={{
                      backgroundColor: '#1e293b',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      padding: '10px 12px',
                      textAlign: 'left',
                      color: '#f8fafc',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      transition: 'transform 0.1s, border-color 0.1s',
                    }}
                  >
                    <Package size={18} color="#94a3b8" />
                    <div style={{ overflow: 'hidden', flex: 1 }}>
                      <div
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {prod.name}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#38bdf8' }}>{prod.price}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Manual Barcode Input */}
            <div
              style={{
                display: 'flex',
                gap: '8px',
                backgroundColor: '#1e293b',
                padding: '6px',
                borderRadius: '10px',
                border: '1px solid #334155',
              }}
            >
              <input
                type="text"
                placeholder="Or enter barcode manually..."
                value={manualBarcode}
                onChange={(e) => setManualBarcode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleTriggerScan(manualBarcode)}
                style={{
                  flex: 1,
                  background: 'none',
                  border: 'none',
                  outline: 'none',
                  color: '#fff',
                  fontSize: '0.85rem',
                  padding: '6px 10px',
                }}
              />
              <button
                onClick={() => handleTriggerScan(manualBarcode)}
                style={{
                  backgroundColor: '#3b82f6',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '6px 14px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <Send size={14} /> Send
              </button>
            </div>

            {/* Recent Scans Log */}
            {scanHistory.length > 0 && (
              <div style={{ marginTop: 'auto' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#94a3b8', marginBottom: '6px' }}>
                  Recently Scanned ({scanHistory.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {scanHistory.slice(0, 3).map((item, idx) => (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: '#111827',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.76rem',
                        borderLeft: '3px solid #22c55e',
                      }}
                    >
                      <span style={{ color: '#e2e8f0', fontWeight: 500 }}>{item.name}</span>
                      <span style={{ color: '#64748b' }}>{item.time}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          /* Digital Thermal Receipt & Customer Facing Display Tab */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', alignItems: 'center' }}>
            {/* Live Cart Customer Display (if no completed invoice yet) */}
            {liveCart && liveCart.itemCount > 0 && !latestReceipt && (
              <div
                style={{
                  width: '100%',
                  backgroundColor: '#1e293b',
                  borderRadius: '12px',
                  padding: '16px',
                  border: '1px solid #334155',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#94a3b8' }}>
                    CUSTOMER DISPLAY (LIVE CART)
                  </span>
                  <span style={{ fontSize: '0.85rem', color: '#38bdf8', fontWeight: 600 }}>
                    {liveCart.itemCount} items
                  </span>
                </div>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#22c55e', marginBottom: '4px' }}>
                  ₹{Number(liveCart.grandTotal || 0).toFixed(2)}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  Checkout in progress at Terminal {terminalId}...
                </div>
              </div>
            )}

            {/* Thermal Receipt Paper Component */}
            <div
              style={{
                width: '100%',
                maxWidth: '340px',
                backgroundColor: '#ffffff',
                color: '#111827',
                fontFamily: '"Courier New", Courier, monospace',
                borderRadius: '4px',
                padding: '20px 16px',
                boxShadow: isPrintingAnim
                  ? '0 20px 40px rgba(59, 130, 246, 0.4)'
                  : '0 10px 25px rgba(0,0,0,0.5)',
                transform: isPrintingAnim ? 'translateY(10px) scale(1.02)' : 'none',
                transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                position: 'relative',
              }}
            >
              {/* Serrated tear-off edge header */}
              <div
                style={{
                  position: 'absolute',
                  top: '-8px',
                  left: 0,
                  right: 0,
                  height: '8px',
                  backgroundImage:
                    'radial-gradient(circle, transparent, transparent 50%, #ffffff 50%, #ffffff 100%)',
                  backgroundSize: '16px 16px',
                }}
              />

              {/* Receipt Header */}
              <div style={{ textAlign: 'center', marginBottom: '12px' }}>
                <div style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '1px' }}>
                  LEDGER RETAIL
                </div>
                <div style={{ fontSize: '0.72rem', color: '#4b5563' }}>
                  Near Metro Station, Sector 18, Noida
                </div>
                <div style={{ fontSize: '0.72rem', color: '#4b5563' }}>
                  GSTIN: 07AAACS1234D1Z8
                </div>
                <div style={{ margin: '8px 0', borderBottom: '1px dashed #9ca3af' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
                  <span>{latestReceipt?.invoiceNumber || 'INV-DEMO-1001'}</span>
                  <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
                  <span>Cashier: {latestReceipt?.cashierName || 'Rahul Verma'}</span>
                  <span>Terminal: {terminalId}</span>
                </div>
                <div style={{ margin: '8px 0', borderBottom: '1px dashed #9ca3af' }} />
              </div>

              {/* Item Lines */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.75rem' }}>
                {(latestReceipt?.items || [
                  { productName: 'Amul Taaza Milk 500ml', quantity: 2, totalAmount: 54.0 },
                  { productName: 'Maggi 2-Min Noodles', quantity: 3, totalAmount: 42.0 },
                ]).map((item: any, idx: number) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ flex: 1, paddingRight: '8px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.quantity}x {item.productName || item.product?.name}
                    </span>
                    <span style={{ fontWeight: 700 }}>₹{Number(item.totalAmount || 0).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              {/* Separator */}
              <div style={{ margin: '12px 0', borderBottom: '1px dashed #9ca3af' }} />

              {/* Totals */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal:</span>
                  <span>₹{Number(latestReceipt?.subtotal || 96.0).toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>GST (CGST+SGST):</span>
                  <span>₹{Number((latestReceipt?.cgstTotal || 3.0) + (latestReceipt?.sgstTotal || 3.0)).toFixed(2)}</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontWeight: 800,
                    fontSize: '0.95rem',
                    marginTop: '4px',
                    paddingTop: '4px',
                    borderTop: '1px solid #111827',
                  }}
                >
                  <span>GRAND TOTAL:</span>
                  <span>₹{Number(latestReceipt?.grandTotal || 96.0).toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: '#4b5563' }}>
                  <span>Payment: {(latestReceipt?.payment?.method || 'UPI').toUpperCase()}</span>
                  <span>Status: PAID</span>
                </div>
              </div>

              {/* Barcode Footer */}
              <div style={{ textAlign: 'center', marginTop: '16px' }}>
                <div
                  style={{
                    fontFamily: 'monospace',
                    letterSpacing: '4px',
                    fontWeight: 800,
                    fontSize: '1.1rem',
                  }}
                >
                  ||| | |||| | ||||| || |
                </div>
                <div style={{ fontSize: '0.68rem', color: '#6b7280', marginTop: '4px' }}>
                  *** THANK YOU FOR VISITING ***
                </div>
                <div style={{ fontSize: '0.62rem', color: '#9ca3af' }}>
                  Keep receipt for easy returns within 7 days
                </div>
              </div>
            </div>

            {/* Test reprint trigger */}
            <button
              onClick={() => {
                audio.playPrinterSound();
                setIsPrintingAnim(true);
                setTimeout(() => setIsPrintingAnim(false), 2000);
              }}
              style={{
                backgroundColor: '#1e293b',
                color: '#94a3b8',
                border: '1px solid #334155',
                borderRadius: '8px',
                padding: '8px 16px',
                fontSize: '0.78rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Printer size={14} /> Re-feed Thermal Paper
            </button>
          </div>
        )}
      </main>

      {/* Global CSS for laser and pulse animations */}
      <style>{`
        @keyframes laserScan {
          0% { transform: translateY(-50px); opacity: 0.3; }
          50% { opacity: 1; }
          100% { transform: translateY(50px); opacity: 0.3; }
        }
        @keyframes pulse {
          0% { transform: scale(0.95); opacity: 0.7; }
          50% { transform: scale(1.05); opacity: 1; }
          100% { transform: scale(0.95); opacity: 0.7; }
        }
      `}</style>
    </div>
  );
};
