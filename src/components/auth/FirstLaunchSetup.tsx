import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { OwnerProfile } from '../../types/owner';
import { DEFAULT_AVATAR_SILHOUETTE, getUserAvatar } from '../../types';
import { Store, User, KeyRound, Check, ArrowRight, ArrowLeft, Building, Phone, FileText } from 'lucide-react';

export const FirstLaunchSetup: React.FC = () => {
  const { completeFirstLaunch, ownerProfile: initialProfile } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form states
  const [shopName, setShopName] = useState<string>(initialProfile.shopName || 'Sharma General Store');
  const [shopAddress, setShopAddress] = useState<string>(
    initialProfile.shopAddress || 'Shop 4, Market Yard, Station Road, Mumbai 400001'
  );
  const [shopPhone, setShopPhone] = useState<string>(initialProfile.shopPhone || '+91 98200 12345');
  const [shopGSTIN, setShopGSTIN] = useState<string>(initialProfile.shopGSTIN || '27AABCS1429B1Z2');
  const [businessType, setBusinessType] = useState<'grocery' | 'pharmacy' | 'general'>(
    initialProfile.businessType || 'grocery'
  );

  const [ownerName, setOwnerName] = useState<string>(initialProfile.ownerName || 'Rajesh Sharma');
  const [avatarUrl, setAvatarUrl] = useState<string>(initialProfile.avatarUrl || DEFAULT_AVATAR_SILHOUETTE);

  const [pin, setPin] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');

  const handleNextFromStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      showToast('Please enter your shop name', 'warning');
      return;
    }
    if (!shopAddress.trim()) {
      showToast('Please enter your shop address', 'warning');
      return;
    }
    setStep(2);
  };

  const handleNextFromStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerName.trim()) {
      showToast('Please enter the owner name', 'warning');
      return;
    }
    setStep(3);
  };

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      showToast('PIN must be exactly 4 digits', 'warning');
      return;
    }
    if (pin !== confirmPin) {
      showToast('PINs do not match. Please re-enter.', 'error');
      return;
    }

    const newProfile: OwnerProfile = {
      shopName: shopName.trim(),
      ownerName: ownerName.trim(),
      pin,
      shopGSTIN: shopGSTIN.trim(),
      shopAddress: shopAddress.trim(),
      shopPhone: shopPhone.trim(),
      avatarUrl: avatarUrl || DEFAULT_AVATAR_SILHOUETTE,
      businessType,
      currency: 'INR',
      taxRegistered: !!shopGSTIN.trim(),
      autoLockMinutes: 10,
    };

    completeFirstLaunch(newProfile);
    showToast(`Setup complete for ${ownerName.trim()}`, 'success');
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'var(--paper-container)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '24px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '520px',
          backgroundColor: 'var(--paper)',
          borderRadius: '16px',
          border: '1.5px solid var(--ink)',
          boxShadow: 'var(--shadow-neo-md)',
          padding: '32px',
        }}
      >
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              backgroundColor: 'var(--ink)',
              color: 'var(--paper)',
              marginBottom: '12px',
            }}
          >
            <Store size={24} strokeWidth={1.5} />
          </div>
          <h1
            style={{
              margin: '0 0 4px',
              fontFamily: 'var(--display)',
              fontSize: '1.5rem',
              fontWeight: 600,
              color: 'var(--ink)',
              letterSpacing: '-0.02em',
            }}
          >
            Set up Ledger POS
          </h1>
          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--ink-muted)', fontWeight: 400 }}>
            Single-operator store setup
          </p>
        </div>

        {/* Step Indicator */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '32px',
            position: 'relative',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '40px',
              right: '40px',
              height: '2px',
              backgroundColor: 'var(--paper-container-high)',
              zIndex: 0,
              transform: 'translateY(-50%)',
            }}
          />
          {[
            { num: 1, label: 'Store Details' },
            { num: 2, label: 'Owner Profile' },
            { num: 3, label: 'Set PIN' },
          ].map((item) => {
            const isActive = step === item.num;
            const isCompleted = step > item.num;
            return (
              <div
                key={item.num}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px',
                  zIndex: 1,
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    border: '1.5px solid var(--ink)',
                    backgroundColor: isCompleted ? 'var(--color-success)' : isActive ? 'var(--ink)' : 'var(--paper)',
                    color: isCompleted || isActive ? '#ffffff' : 'var(--ink-muted)',
                    fontWeight: 600,
                    fontSize: '0.875rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease',
                  }}
                >
                  {isCompleted ? <Check size={16} strokeWidth={2.5} /> : item.num}
                </div>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: isActive ? 500 : 400,
                    color: isActive ? 'var(--ink)' : 'var(--ink-muted)',
                  }}
                >
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* STEP 1: Store Details */}
        {step === 1 && (
          <form onSubmit={handleNextFromStep1} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '6px' }}>
                Shop Name *
              </label>
              <div style={{ position: 'relative' }}>
                <Store size={16} color="#64748b" style={{ position: 'absolute', left: '12px', top: '12px' }} />
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Sharma General Store"
                  required
                  style={{
                    width: '100%',
                    padding: '10px 12px 10px 38px',
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    borderRadius: '8px',
                    border: '1.5px solid var(--ink-border)',
                    outline: 'none',
                    backgroundColor: 'var(--paper-elevated)',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '6px' }}>
                Business Category
              </label>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value as 'grocery' | 'pharmacy' | 'general')}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  borderRadius: '8px',
                  border: '1.5px solid var(--ink-border)',
                  outline: 'none',
                  backgroundColor: 'var(--paper-elevated)',
                  boxSizing: 'border-box',
                }}
              >
                <option value="grocery">Grocery & Supermarket (Kirana)</option>
                <option value="pharmacy">Pharmacy & Chemist</option>
                <option value="general">General Retail & Departmental</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '6px' }}>
                Shop Address *
              </label>
              <div style={{ position: 'relative' }}>
                <Building size={16} color="#64748b" style={{ position: 'absolute', left: '12px', top: '12px' }} />
                <input
                  type="text"
                  value={shopAddress}
                  onChange={(e) => setShopAddress(e.target.value)}
                  placeholder="e.g. Shop 4, Market Yard, Station Road"
                  required
                  style={{
                    width: '100%',
                    padding: '10px 12px 10px 38px',
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    borderRadius: '8px',
                    border: '1.5px solid var(--ink-border)',
                    outline: 'none',
                    backgroundColor: 'var(--paper-elevated)',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '6px' }}>
                  Phone Number
                </label>
                <div style={{ position: 'relative' }}>
                  <Phone size={16} color="#64748b" style={{ position: 'absolute', left: '12px', top: '12px' }} />
                  <input
                    type="text"
                    value={shopPhone}
                    onChange={(e) => setShopPhone(e.target.value)}
                    placeholder="+91 98200 12345"
                    style={{
                      width: '100%',
                      padding: '10px 12px 10px 38px',
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      borderRadius: '8px',
                      border: '1.5px solid var(--ink-border)',
                      outline: 'none',
                      backgroundColor: 'var(--paper-elevated)',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '6px' }}>
                  GSTIN (Optional)
                </label>
                <div style={{ position: 'relative' }}>
                  <FileText size={16} color="#64748b" style={{ position: 'absolute', left: '12px', top: '12px' }} />
                  <input
                    type="text"
                    value={shopGSTIN}
                    onChange={(e) => setShopGSTIN(e.target.value.toUpperCase())}
                    placeholder="27AABCS1429B1Z2"
                    style={{
                      width: '100%',
                      padding: '10px 12px 10px 38px',
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      borderRadius: '8px',
                      border: '1.5px solid var(--ink-border)',
                      outline: 'none',
                      backgroundColor: 'var(--paper-elevated)',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              style={{
                marginTop: '12px',
                padding: '12px',
                backgroundColor: 'var(--ink)',
                color: 'var(--paper)',
                border: '1.5px solid var(--ink)',
                borderRadius: '8px',
                fontSize: '0.9375rem',
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                cursor: 'pointer',
                boxShadow: 'var(--shadow-neo-xs)',
              }}
            >
              <span>Continue to owner details</span>
              <ArrowRight size={16} strokeWidth={1.75} />
            </button>
          </form>
        )}

        {/* STEP 2: Owner Details */}
        {step === 2 && (
          <form onSubmit={handleNextFromStep2} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
              <img
                src={getUserAvatar(avatarUrl)}
                alt="Owner Avatar"
                style={{
                  width: '84px',
                  height: '84px',
                  borderRadius: '50%',
                  border: '2px solid var(--ink-border)',
                  objectFit: 'cover',
                  backgroundColor: 'var(--paper-container)',
                }}
              />
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                Owner Avatar (can update photo in Settings)
              </span>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '6px' }}>
                Owner / Proprietor Full Name *
              </label>
              <div style={{ position: 'relative' }}>
                <User size={16} color="#64748b" style={{ position: 'absolute', left: '12px', top: '12px' }} />
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. Rajesh Sharma"
                  required
                  style={{
                    width: '100%',
                    padding: '10px 12px 10px 38px',
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    borderRadius: '8px',
                    border: '1.5px solid var(--ink-border)',
                    outline: 'none',
                    backgroundColor: 'var(--paper-elevated)',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
              <button
                type="button"
                onClick={() => setStep(1)}
                style={{
                  flex: 1,
                  padding: '12px',
                  backgroundColor: 'var(--paper-elevated)',
                  color: 'var(--ink)',
                  border: '2px solid var(--ink-border)',
                  borderRadius: '8px',
                  fontSize: '0.95rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  boxShadow: '2px 2px 0px #0f172a',
                }}
              >
                <ArrowLeft size={18} />
                <span>Back</span>
              </button>

              <button
                type="submit"
                style={{
                  flex: 2,
                  padding: '12px',
                  backgroundColor: 'var(--ink)',
                  color: 'var(--paper)',
                  border: '1.5px solid var(--ink)',
                  borderRadius: '8px',
                  fontSize: '0.9375rem',
                  fontWeight: 500,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  boxShadow: 'var(--shadow-neo-xs)',
                }}
              >
                <span>Continue to set PIN</span>
                <ArrowRight size={16} strokeWidth={1.75} />
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: Set PIN */}
        {step === 3 && (
          <form onSubmit={handleFinish} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ textAlign: 'center', marginBottom: '8px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--paper-container)',
                  border: '2px solid var(--ink-border)',
                  marginBottom: '8px',
                }}
              >
                <KeyRound size={22} color="#0f172a" />
              </div>
              <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--ink-muted)', fontWeight: 400 }}>
                Set your 4-digit security PIN to unlock Ledger daily
              </p>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '6px' }}>
                Create 4-Digit PIN *
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                required
                style={{
                  width: '100%',
                  padding: '12px',
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  textAlign: 'center',
                  letterSpacing: '0.5em',
                  borderRadius: '8px',
                  border: '2px solid var(--ink-border)',
                  outline: 'none',
                  backgroundColor: 'var(--paper-elevated)',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink)', marginBottom: '6px' }}>
                Confirm 4-Digit PIN *
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                required
                style={{
                  width: '100%',
                  padding: '12px',
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  textAlign: 'center',
                  letterSpacing: '0.5em',
                  borderRadius: '8px',
                  border: '2px solid var(--ink-border)',
                  outline: 'none',
                  backgroundColor: 'var(--paper-elevated)',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
              <button
                type="button"
                onClick={() => setStep(2)}
                style={{
                  flex: 1,
                  padding: '12px',
                  backgroundColor: 'var(--paper-elevated)',
                  color: 'var(--ink)',
                  border: '2px solid var(--ink-border)',
                  borderRadius: '8px',
                  fontSize: '0.95rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  boxShadow: '2px 2px 0px #0f172a',
                }}
              >
                <ArrowLeft size={18} />
                <span>Back</span>
              </button>

              <button
                type="submit"
                style={{
                  flex: 2,
                  padding: '12px',
                  backgroundColor: 'var(--ink)',
                  color: 'var(--paper)',
                  border: '1.5px solid var(--ink)',
                  borderRadius: '8px',
                  fontSize: '0.9375rem',
                  fontWeight: 500,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  boxShadow: 'var(--shadow-neo-xs)',
                }}
              >
                <Check size={16} strokeWidth={2} />
                <span>Complete setup</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

