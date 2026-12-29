import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { deviceBridge } from '../../services/deviceBridge';
import { getUserAvatar, DEFAULT_AVATAR_SILHOUETTE } from '../../types';
import {
  X,
  Store,
  User,
  Lock,
  Sun,
  Moon,
  Printer,
  Bell,
  Coins,
  Shield,
  Smartphone,
  Save,
  KeyRound,
  Check,
  Building,
  Phone,
  FileText,
} from 'lucide-react';

interface ShopSettingsProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeviceBridge?: () => void;
}

export const ShopSettings: React.FC<ShopSettingsProps> = ({
  isOpen,
  onClose,
  onOpenDeviceBridge,
}) => {
  const {
    ownerProfile,
    updateProfile,
    changePin,
    theme,
    toggleTheme,
  } = useApp();
  const { showToast } = useToast();

  // Shop Details State
  const [shopName, setShopName] = useState<string>(ownerProfile.shopName || '');
  const [ownerName, setOwnerName] = useState<string>(ownerProfile.ownerName || '');
  const [shopAddress, setShopAddress] = useState<string>(ownerProfile.shopAddress || '');
  const [shopPhone, setShopPhone] = useState<string>(ownerProfile.shopPhone || '');
  const [shopGSTIN, setShopGSTIN] = useState<string>(ownerProfile.shopGSTIN || '');
  const [businessType, setBusinessType] = useState<'grocery' | 'pharmacy' | 'general'>(
    ownerProfile.businessType || 'grocery'
  );
  const [avatarUrl, setAvatarUrl] = useState<string>(ownerProfile.avatarUrl || DEFAULT_AVATAR_SILHOUETTE);

  // Security State
  const [oldPin, setOldPin] = useState<string>('');
  const [newPin, setNewPin] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');
  const [autoLockMinutes, setAutoLockMinutes] = useState<number>(ownerProfile.autoLockMinutes ?? 10);

  // Notifications State
  const [lowStockAlerts, setLowStockAlerts] = useState<boolean>(true);
  const [expiryAlertDays, setExpiryAlertDays] = useState<number>(7);

  // Financial State
  const [defaultTaxRate, setDefaultTaxRate] = useState<number>(5);
  const [roundOffRule, setRoundOffRule] = useState<'nearest_1' | 'nearest_0.5'>('nearest_1');

  if (!isOpen) return null;

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      shopName: shopName.trim(),
      ownerName: ownerName.trim(),
      shopAddress: shopAddress.trim(),
      shopPhone: shopPhone.trim(),
      shopGSTIN: shopGSTIN.trim(),
      businessType,
      avatarUrl,
      autoLockMinutes,
    });
    showToast('Shop details updated successfully!', 'success');
  };

  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.length !== 4 || !/^\d{4}$/.test(newPin)) {
      showToast('New PIN must be exactly 4 digits.', 'warning');
      return;
    }
    if (newPin !== confirmPin) {
      showToast('New PIN and Confirm PIN do not match.', 'error');
      return;
    }

    const success = changePin(oldPin, newPin);
    if (success) {
      showToast('PIN changed successfully!', 'success');
      setOldPin('');
      setNewPin('');
      setConfirmPin('');
    } else {
      showToast('Incorrect current PIN.', 'error');
    }
  };

  const handleTestPrinter = () => {
    deviceBridge.printThermalReceipt({
      storeName: shopName,
      invoiceNumber: 'TEST-RECEIPT-001',
      date: new Date().toLocaleString('en-IN'),
      cashier: ownerName,
      items: [{ name: 'Thermal Alignment Test', qty: 1, rate: 10, amount: 10 }],
      subtotal: 10,
      discount: 0,
      tax: 0,
      total: 10,
      paymentMethod: 'TEST',
    });
    showToast('Sent test print command to thermal printer.', 'info');
  };

  const handleTestCashDrawer = () => {
    deviceBridge.openCashDrawer();
    showToast('Triggered cash drawer kick pulse.', 'info');
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.4)',
        backdropFilter: 'blur(3px)',
        zIndex: 9999,
        display: 'flex',
        justifyContent: 'flex-end',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '480px',
          height: '100vh',
          backgroundColor: 'var(--paper-elevated)',
          borderLeft: '2.5px solid var(--ink-border)',
          boxShadow: '-6px 0px 0px #0f172a',
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
          animation: 'slideInRight 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <style>{`
          @keyframes slideInRight {
            from { transform: translateX(100%); }
            to { transform: translateX(0); }
          }
        `}</style>

        {/* Drawer Header */}
        <div
          style={{
            padding: '20px',
            borderBottom: '2px solid var(--ink-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: 'var(--paper-container)',
            position: 'sticky',
            top: 0,
            zIndex: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#fef08a',
                border: '1.5px solid var(--ink-border)',
                boxShadow: '2px 2px 0px #0f172a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Store size={20} color="#0f172a" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 900, color: 'var(--ink)' }}>
                Shop Settings
              </h2>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                Store profile, security, and hardware
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: '1.5px solid var(--ink-border)',
              borderRadius: '6px',
              padding: '6px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '1.5px 1.5px 0px #0f172a',
            }}
          >
            <X size={18} color="#0f172a" />
          </button>
        </div>

        {/* Settings Body */}
        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '28px' }}>
          {/* SECTION 1: Shop & Owner Details */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1.5px solid var(--hairline)', paddingBottom: '8px' }}>
              <Store size={18} color="#0f172a" />
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 900, color: 'var(--ink)' }}>
                Shop & Owner Details
              </h3>
            </div>

            <form onSubmit={handleSaveDetails} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '4px' }}>
                  Shop Name
                </label>
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    borderRadius: '6px',
                    border: '1.5px solid var(--ink-border)',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '4px' }}>
                  Owner / Proprietor Name
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    borderRadius: '6px',
                    border: '1.5px solid var(--ink-border)',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '4px' }}>
                  Shop Address
                </label>
                <input
                  type="text"
                  value={shopAddress}
                  onChange={(e) => setShopAddress(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    borderRadius: '6px',
                    border: '1.5px solid var(--ink-border)',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '4px' }}>
                    Phone
                  </label>
                  <input
                    type="text"
                    value={shopPhone}
                    onChange={(e) => setShopPhone(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      borderRadius: '6px',
                      border: '1.5px solid var(--ink-border)',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '4px' }}>
                    GSTIN
                  </label>
                  <input
                    type="text"
                    value={shopGSTIN}
                    onChange={(e) => setShopGSTIN(e.target.value.toUpperCase())}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      borderRadius: '6px',
                      border: '1.5px solid var(--ink-border)',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '4px' }}>
                  Business Category
                </label>
                <select
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value as 'grocery' | 'pharmacy' | 'general')}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    borderRadius: '6px',
                    border: '1.5px solid var(--ink-border)',
                    boxSizing: 'border-box',
                  }}
                >
                  <option value="grocery">Grocery & Supermarket (Kirana)</option>
                  <option value="pharmacy">Pharmacy & Chemist</option>
                  <option value="general">General Retail & Departmental</option>
                </select>
              </div>

              <button
                type="submit"
                style={{
                  marginTop: '8px',
                  padding: '10px',
                  backgroundColor: '#0f172a',
                  color: '#ffffff',
                  border: '1.5px solid var(--ink-border)',
                  borderRadius: '6px',
                  fontSize: '0.85rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  boxShadow: '2px 2px 0px #64748b',
                }}
              >
                <Save size={15} />
                <span>Save Store Profile</span>
              </button>
            </form>
          </div>

          {/* SECTION 2: Owner Avatar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1.5px solid var(--hairline)', paddingBottom: '8px' }}>
              <User size={18} color="#0f172a" />
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 900, color: 'var(--ink)' }}>
                Owner Avatar
              </h3>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <img
                src={getUserAvatar(avatarUrl)}
                alt="Owner Avatar"
                style={{
                  width: '60px',
                  height: '60px',
                  borderRadius: '50%',
                  border: '2px solid var(--ink-border)',
                  objectFit: 'cover',
                  backgroundColor: 'var(--paper-container)',
                }}
              />
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-muted)', marginBottom: '4px' }}>
                  Avatar Image URL
                </label>
                <input
                  type="text"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    borderRadius: '6px',
                    border: '1.5px solid var(--ink-border)',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>
          </div>

          {/* SECTION 3: Security & Auto-Lock */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1.5px solid var(--hairline)', paddingBottom: '8px' }}>
              <Lock size={18} color="#0f172a" />
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 900, color: 'var(--ink)' }}>
                Security & PIN
              </h3>
            </div>

            {/* Auto-lock Timeout */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '6px' }}>
                Auto-Lock Timeout (Inactivity)
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                {[
                  { value: 5, label: '5 min' },
                  { value: 10, label: '10 min' },
                  { value: 30, label: '30 min' },
                  { value: 0, label: 'Never' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setAutoLockMinutes(opt.value);
                      updateProfile({ autoLockMinutes: opt.value });
                      showToast(`Auto-lock set to ${opt.label}`, 'info');
                    }}
                    style={{
                      padding: '8px 4px',
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      borderRadius: '6px',
                      border: '1.5px solid var(--ink-border)',
                      backgroundColor: autoLockMinutes === opt.value ? '#fef08a' : '#ffffff',
                      color: '#0f172a',
                      cursor: 'pointer',
                      boxShadow: autoLockMinutes === opt.value ? '2px 2px 0px #0f172a' : 'none',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Change PIN Form */}
            <form onSubmit={handleChangePin} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)' }}>
                Change Unlock PIN
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                <input
                  type="password"
                  maxLength={4}
                  value={oldPin}
                  onChange={(e) => setOldPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Old PIN"
                  required
                  style={{
                    padding: '8px',
                    fontSize: '0.85rem',
                    textAlign: 'center',
                    fontWeight: 800,
                    borderRadius: '6px',
                    border: '1.5px solid var(--ink-border)',
                    boxSizing: 'border-box',
                  }}
                />
                <input
                  type="password"
                  maxLength={4}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="New PIN"
                  required
                  style={{
                    padding: '8px',
                    fontSize: '0.85rem',
                    textAlign: 'center',
                    fontWeight: 800,
                    borderRadius: '6px',
                    border: '1.5px solid var(--ink-border)',
                    boxSizing: 'border-box',
                  }}
                />
                <input
                  type="password"
                  maxLength={4}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Confirm"
                  required
                  style={{
                    padding: '8px',
                    fontSize: '0.85rem',
                    textAlign: 'center',
                    fontWeight: 800,
                    borderRadius: '6px',
                    border: '1.5px solid var(--ink-border)',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <button
                type="submit"
                style={{
                  padding: '8px',
                  backgroundColor: 'var(--paper-elevated)',
                  color: 'var(--ink)',
                  border: '1.5px solid var(--ink-border)',
                  borderRadius: '6px',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  boxShadow: '1.5px 1.5px 0px #0f172a',
                }}
              >
                <KeyRound size={14} />
                <span>Update Security PIN</span>
              </button>
            </form>
          </div>

          {/* SECTION 4: Appearance */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1.5px solid var(--hairline)', paddingBottom: '8px' }}>
              <Sun size={18} color="#0f172a" />
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 900, color: 'var(--ink)' }}>
                Appearance & Theme
              </h3>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--ink)' }}>
                  Current Mode: {theme === 'dark' ? 'Dark Mode' : 'Light Canvas'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                  Neobrutalist high-contrast visual palette
                </div>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: '1.5px solid var(--ink-border)',
                  backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
                  color: theme === 'dark' ? '#ffffff' : '#0f172a',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  boxShadow: '2px 2px 0px #0f172a',
                }}
              >
                {theme === 'dark' ? <Moon size={15} color="#38bdf8" /> : <Sun size={15} color="#d97706" />}
                <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>
            </div>
          </div>

          {/* SECTION 5: Hardware Peripherals */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1.5px solid var(--hairline)', paddingBottom: '8px' }}>
              <Printer size={18} color="#0f172a" />
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 900, color: 'var(--ink)' }}>
                Hardware Peripherals
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={handleTestPrinter}
                  style={{
                    flex: 1,
                    padding: '10px',
                    backgroundColor: 'var(--paper-elevated)',
                    border: '1.5px solid var(--ink-border)',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    boxShadow: '2px 2px 0px #0f172a',
                  }}
                >
                  <Printer size={14} />
                  <span>Test Thermal Printer</span>
                </button>

                <button
                  type="button"
                  onClick={handleTestCashDrawer}
                  style={{
                    flex: 1,
                    padding: '10px',
                    backgroundColor: 'var(--paper-elevated)',
                    border: '1.5px solid var(--ink-border)',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    boxShadow: '2px 2px 0px #0f172a',
                  }}
                >
                  <Coins size={14} />
                  <span>Test Cash Drawer</span>
                </button>
              </div>

              {onOpenDeviceBridge && (
                <button
                  type="button"
                  onClick={onOpenDeviceBridge}
                  style={{
                    padding: '10px',
                    backgroundColor: '#eff6ff',
                    border: '1.5px solid #0284c7',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    color: '#0369a1',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    boxShadow: '2px 2px 0px #0284c7',
                  }}
                >
                  <Smartphone size={15} />
                  <span>Pair Phone as Wireless Barcode Scanner</span>
                </button>
              )}
            </div>
          </div>

          {/* SECTION 6: Notifications */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1.5px solid var(--hairline)', paddingBottom: '8px' }}>
              <Bell size={18} color="#0f172a" />
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 900, color: 'var(--ink)' }}>
                Alert Notifications
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--ink)' }}>
                  Low Stock Safety Alerts
                </span>
                <input
                  type="checkbox"
                  checked={lowStockAlerts}
                  onChange={(e) => setLowStockAlerts(e.target.checked)}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
              </label>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '6px' }}>
                  Expiry Alert Threshold: {expiryAlertDays} days before expiry
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                  {[3, 5, 7, 14].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setExpiryAlertDays(d)}
                      style={{
                        padding: '6px',
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        borderRadius: '6px',
                        border: '1.5px solid var(--ink-border)',
                        backgroundColor: expiryAlertDays === d ? '#fef08a' : '#ffffff',
                        cursor: 'pointer',
                      }}
                    >
                      {d} days
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 7: Financial & Tax */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1.5px solid var(--hairline)', paddingBottom: '8px' }}>
              <Coins size={18} color="#0f172a" />
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 900, color: 'var(--ink)' }}>
                Financial & GST Defaults
              </h3>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '6px' }}>
                Default GST Rate for New SKUs
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                {[5, 12, 18, 28].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setDefaultTaxRate(rate)}
                    style={{
                      padding: '6px',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      borderRadius: '6px',
                      border: '1.5px solid var(--ink-border)',
                      backgroundColor: defaultTaxRate === rate ? '#fef08a' : '#ffffff',
                      cursor: 'pointer',
                    }}
                  >
                    {rate}% GST
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '6px' }}>
                POS Round-Off Rule
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setRoundOffRule('nearest_1')}
                  style={{
                    padding: '8px',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    borderRadius: '6px',
                    border: '1.5px solid var(--ink-border)',
                    backgroundColor: roundOffRule === 'nearest_1' ? '#fef08a' : '#ffffff',
                    cursor: 'pointer',
                  }}
                >
                  Nearest ₹1.00
                </button>
                <button
                  type="button"
                  onClick={() => setRoundOffRule('nearest_0.5')}
                  style={{
                    padding: '8px',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    borderRadius: '6px',
                    border: '1.5px solid var(--ink-border)',
                    backgroundColor: roundOffRule === 'nearest_0.5' ? '#fef08a' : '#ffffff',
                    cursor: 'pointer',
                  }}
                >
                  Nearest ₹0.50
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

