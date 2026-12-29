import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  ExternalLink,
  Laptop,
  Printer,
  QrCode,
  Radio,
  Scan,
  Smartphone,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { DeviceStatusInfo, deviceBridge } from '../../services/deviceBridge';
import { audio } from '../../services/audioService';

interface DeviceBridgeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DeviceBridgeModal: React.FC<DeviceBridgeModalProps> = ({ isOpen, onClose }) => {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [companionUrl, setCompanionUrl] = useState<string>('');
  const [localIp, setLocalIp] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [status, setStatus] = useState<DeviceStatusInfo>(deviceBridge.getStatus());
  const [activeTab, setActiveTab] = useState<'wifi' | 'bluetooth'>('wifi');
  const [btStatus, setBtStatus] = useState<string>('Ready to scan');

  useEffect(() => {
    if (!isOpen) return;

    // Fetch local network info from backend
    fetch('http://localhost:5000/api/devices/network-info')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          const url = data.data.companionUrl;
          setCompanionUrl(url);
          setLocalIp(data.data.localIp);
          generateQR(url);
        } else {
          fallbackUrl();
        }
      })
      .catch(() => {
        fallbackUrl();
      });

    const unsubscribe = deviceBridge.onDeviceStatus((newStatus) => {
      setStatus(newStatus);
    });

    return () => unsubscribe();
  }, [isOpen]);

  const fallbackUrl = () => {
    const host = window.location.hostname || 'localhost';
    const port = window.location.port || '5173';
    const url = `http://${host}:${port}/?mode=companion&terminal=POS-01`;
    setCompanionUrl(url);
    setLocalIp(host);
    generateQR(url);
  };

  const generateQR = async (url: string) => {
    try {
      const dataUrl = await QRCode.toDataURL(url, {
        width: 240,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      });
      setQrCodeDataUrl(dataUrl);
    } catch (err) {
      console.error('Failed to generate QR code:', err);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(companionUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSimulateScan = () => {
    const demoBarcodes = [
      { code: '8901262010051', name: 'Amul Taaza Milk' },
      { code: '8901030777123', name: 'Tata Salt 1kg' },
      { code: '8906007281014', name: 'Fortune Sunflower Oil' },
      { code: '8901058852410', name: 'Maggi Noodles' },
    ];
    const picked = demoBarcodes[Math.floor(Math.random() * demoBarcodes.length)];
    audio.playBeep();
    deviceBridge.triggerTestScan(picked.code);
  };

  const handleSimulatePrint = () => {
    audio.playPrinterSound();
    deviceBridge.triggerTestPrint({
      invoiceNumber: `TEST-INV-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString(),
      cashierName: 'Abhay (Manager)',
      items: [
        { productName: 'Amul Taaza Milk 500ml', quantity: 2, totalAmount: 54.0 },
        { productName: 'Maggi 2-Min Noodles', quantity: 3, totalAmount: 42.0 },
      ],
      subtotal: 96.0,
      grandTotal: 96.0,
      payment: { method: 'upi' },
    });
  };

  // Web Bluetooth API handler (for testing real/simulated Bluetooth devices)
  const handleBluetoothScan = async () => {
    if (!('bluetooth' in navigator)) {
      setBtStatus('Web Bluetooth is not supported in this browser (use Chrome/Edge)');
      return;
    }
    try {
      setBtStatus('Searching for Bluetooth devices...');
      const device = await (navigator as any).bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['battery_service', 0x18f0], // standard POS / battery
      });
      setBtStatus(`Connected to Bluetooth: ${device.name || 'Unnamed Device'}`);
    } catch (error: any) {
      const msg = error.message || '';
      if (msg.includes('globally disabled') || msg.includes('not supported')) {
        setBtStatus(
          'Web Bluetooth is disabled in Windows Chrome by default (requires chrome://flags/#enable-web-bluetooth). Note: Web Bluetooth only connects to dedicated BLE hardware (printers/scanners), not mobile phones.'
        );
      } else {
        setBtStatus(`Bluetooth pairing cancelled: ${msg}`);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(8px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        style={{
          backgroundColor: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '640px',
          overflow: 'hidden',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          color: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #334155',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                backgroundColor: '#3b82f6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
              }}
            >
              <Smartphone size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0, color: '#f8fafc' }}>
                Hardware Bridge & Mobile Simulator
              </h2>
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8' }}>
                Turn your smartphone into a wireless scanner & digital thermal receipt printer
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
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid #334155',
            backgroundColor: '#0f172a',
            padding: '4px 16px',
            gap: '8px',
          }}
        >
          <button
            onClick={() => setActiveTab('wifi')}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              fontSize: '0.85rem',
              fontWeight: 600,
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: activeTab === 'wifi' ? '#2563eb' : 'transparent',
              color: activeTab === 'wifi' ? '#ffffff' : '#94a3b8',
            }}
          >
            <Wifi size={15} /> Wi-Fi Pairing (Recommended)
          </button>
          <button
            onClick={() => setActiveTab('bluetooth')}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              fontSize: '0.85rem',
              fontWeight: 600,
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: activeTab === 'bluetooth' ? '#2563eb' : 'transparent',
              color: activeTab === 'bluetooth' ? '#ffffff' : '#94a3b8',
            }}
          >
            <Radio size={15} /> Web Bluetooth API
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {activeTab === 'wifi' ? (
            <>
              {/* QR Code and Instructions */}
              <div
                style={{
                  display: 'flex',
                  gap: '20px',
                  alignItems: 'center',
                  backgroundColor: '#0f172a',
                  padding: '16px',
                  borderRadius: '12px',
                  border: '1px solid #334155',
                }}
              >
                {/* QR Code Canvas */}
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    padding: '8px',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {qrCodeDataUrl ? (
                    <img
                      src={qrCodeDataUrl}
                      alt="Pairing QR Code"
                      style={{ width: '150px', height: '150px', display: 'block' }}
                    />
                  ) : (
                    <div style={{ width: '150px', height: '150px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <QrCode size={48} color="#64748b" />
                    </div>
                  )}
                </div>

                {/* Steps */}
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        backgroundColor: '#3b82f6',
                        color: '#fff',
                        borderRadius: '50%',
                        width: '20px',
                        height: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                      }}
                    >
                      1
                    </span>
                    <span style={{ fontSize: '0.88rem', color: '#f1f5f9' }}>
                      Connect phone to the same <strong>Wi-Fi</strong> network
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        backgroundColor: '#3b82f6',
                        color: '#fff',
                        borderRadius: '50%',
                        width: '20px',
                        height: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                      }}
                    >
                      2
                    </span>
                    <span style={{ fontSize: '0.88rem', color: '#f1f5f9' }}>
                      Scan this QR code with your phone camera
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        backgroundColor: '#3b82f6',
                        color: '#fff',
                        borderRadius: '50%',
                        width: '20px',
                        height: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                      }}
                    >
                      3
                    </span>
                    <span style={{ fontSize: '0.88rem', color: '#f1f5f9' }}>
                      Phone instantly opens the camera scanner & receipt viewer
                    </span>
                  </div>

                  {/* Direct Link */}
                  <div
                    style={{
                      marginTop: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      backgroundColor: '#1e293b',
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #334155',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.78rem',
                        color: '#38bdf8',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1,
                      }}
                    >
                      {companionUrl || 'Loading URL...'}
                    </span>
                    <button
                      onClick={handleCopy}
                      title="Copy URL"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: copied ? '#4ade80' : '#94a3b8',
                        cursor: 'pointer',
                        padding: '4px',
                      }}
                    >
                      {copied ? <Check size={16} /> : <Copy size={16} />}
                    </button>
                    <a
                      href={companionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open in new tab to simulate phone"
                      style={{
                        color: '#94a3b8',
                        display: 'flex',
                        alignItems: 'center',
                      }}
                    >
                      <ExternalLink size={16} />
                    </a>
                  </div>
                </div>
              </div>

              {/* Real-time Status Card */}
              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: '10px',
                  backgroundColor: status.mobileCount > 0 ? 'rgba(34, 197, 94, 0.1)' : 'rgba(234, 179, 8, 0.1)',
                  border: `1px solid ${status.mobileCount > 0 ? 'rgba(34, 197, 94, 0.3)' : 'rgba(234, 179, 8, 0.3)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      backgroundColor: status.mobileCount > 0 ? '#22c55e' : '#eab308',
                    }}
                  />
                  <div>
                    <span style={{ fontSize: '0.88rem', fontWeight: 600, color: status.mobileCount > 0 ? '#4ade80' : '#fde047' }}>
                      {status.mobileCount > 0
                        ? `${status.mobileCount} Mobile Device(s) Connected: ${status.connectedMobiles.join(', ')}`
                        : 'Waiting for phone to scan QR code...'}
                    </span>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      Local IP: {localIp} | Terminal Session: {status.terminalId}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Laptop size={16} color="#60a5fa" />
                  <span style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>POS-01</span>
                </div>
              </div>

              {/* Simulation Quick-Test Actions */}
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#94a3b8', marginBottom: '8px', textTransform: 'uppercase' }}>
                  Desktop Simulator Quick-Tests
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <button
                    onClick={handleSimulateScan}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      padding: '10px 14px',
                      backgroundColor: '#334155',
                      border: '1px solid #475569',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'background 0.2s',
                    }}
                  >
                    <Scan size={16} color="#38bdf8" /> Simulate Scan from Phone
                  </button>

                  <button
                    onClick={handleSimulatePrint}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      padding: '10px 14px',
                      backgroundColor: '#334155',
                      border: '1px solid #475569',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'background 0.2s',
                    }}
                  >
                    <Printer size={16} color="#4ade80" /> Send Test Thermal Receipt
                  </button>
                </div>
              </div>
            </>
          ) : (
            /* Bluetooth Tab */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                style={{
                  backgroundColor: '#0f172a',
                  padding: '16px',
                  borderRadius: '12px',
                  border: '1px solid #334155',
                }}
              >
                <h3 style={{ margin: '0 0 6px 0', fontSize: '0.95rem', color: '#f8fafc' }}>
                  Web Bluetooth Peripheral Support
                </h3>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#94a3b8' }}>
                  Connect physical Bluetooth ESC/POS receipt printers, wireless barcode handhelds, or BLE peripherals
                  directly through the browser.
                </p>

                <div style={{ marginTop: '16px' }}>
                  <button
                    onClick={handleBluetoothScan}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 18px',
                      backgroundColor: '#2563eb',
                      border: 'none',
                      borderRadius: '8px',
                      color: '#fff',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Radio size={16} /> Scan for Bluetooth Devices
                  </button>
                </div>

                <div style={{ marginTop: '12px', fontSize: '0.8rem', color: '#38bdf8' }}>
                  Status: {btStatus}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid #334155',
            backgroundColor: '#0f172a',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
            Low-latency bidirectional WebSocket connection (ws://{localIp || 'localhost'}:5000/ws)
          </span>
          <button
            onClick={onClose}
            style={{
              padding: '6px 14px',
              backgroundColor: '#334155',
              border: 'none',
              borderRadius: '6px',
              color: '#f8fafc',
              fontSize: '0.82rem',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
