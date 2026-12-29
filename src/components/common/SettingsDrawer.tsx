import React from 'react';
import { useApp } from '../../context/AppContext';
import { audio } from '../../services/audioService';
import { networkManager } from '../../services/networkManager';
import { deviceBridge } from '../../services/deviceBridge';
import {
  X,
  Volume2,
  VolumeX,
  Printer,
  Wifi,
  WifiOff,
  Moon,
  Sun,
  Shield,
  Smartphone,
  Server,
  Building,
} from 'lucide-react';

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeviceBridge: () => void;
  onOpenShiftRegister?: () => void;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  isOpen,
  onClose,
  onOpenDeviceBridge,
  onOpenShiftRegister,
}) => {
  const { theme, toggleTheme, ownerProfile } = useApp();
  const isMuted = audio.getIsMuted();
  const networkStatus = networkManager.getStatus();
  const deviceStatus = deviceBridge.getStatus();

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{ zIndex: 9999, justifyContent: 'flex-end', padding: 0 }}>
      <div
        style={{
          width: '100%',
          maxWidth: '380px',
          height: '100vh',
          background: 'var(--paper-elevated)',
          borderLeft: '2px solid var(--ink)',
          boxShadow: '-6px 0px 0px var(--ink)',
          display: 'flex',
          flexDirection: 'column',
          color: 'var(--ink)',
          animation: 'slideRight 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Drawer Header */}
        <div
          style={{
            padding: '20px',
            borderBottom: '2px solid var(--ink)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'var(--ink)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
              }}
            >
              <Server size={18} color="#fde047" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 900 }}>Terminal Settings</h3>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                System configurations & hardware
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              padding: '6px',
              cursor: 'pointer',
              color: 'var(--ink)',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Drawer Body */}
        <div style={{ padding: '20px', flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Theme Mode */}
          <div style={{ background: 'var(--paper-container)', border: '1.5px solid var(--ink)', borderRadius: '12px', padding: '14px', boxShadow: 'var(--shadow-neo-xs)' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, marginBottom: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Theme Appearance</span>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-secondary)' }}>
                {theme} Mode
              </span>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="btn btn-secondary"
              style={{ width: '100%', padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: 800, fontSize: '0.8rem' }}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              <span>Switch to {theme === 'light' ? 'Dark' : 'Light'} Palette</span>
            </button>
          </div>

          {/* Audio Beep Feedback */}
          <div style={{ background: 'var(--paper-container)', border: '1.5px solid var(--ink)', borderRadius: '12px', padding: '14px', boxShadow: 'var(--shadow-neo-xs)' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, marginBottom: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Sound Effects</span>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: isMuted ? '#ef4444' : '#10b981' }}>
                {isMuted ? 'Muted' : 'Enabled'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                audio.toggleMute();
              }}
              className="btn btn-secondary"
              style={{ width: '100%', padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: 800, fontSize: '0.8rem' }}
            >
              {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              <span>{isMuted ? 'Unmute Audio Beeps' : 'Mute Audio Beeps'}</span>
            </button>
          </div>

          {/* Peripherals & Device Bridge */}
          <div style={{ background: 'var(--paper-container)', border: '1.5px solid var(--ink)', borderRadius: '12px', padding: '14px', boxShadow: 'var(--shadow-neo-xs)' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, marginBottom: '8px' }}>
              Hardware & POS Peripherals
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginBottom: '12px' }}>
              Companion Mobiles: {deviceStatus.mobileCount} Connected • Hardware Bridge: Ready
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDeviceBridge();
              }}
              className="btn btn-secondary"
              style={{ width: '100%', padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: 800, fontSize: '0.8rem' }}
            >
              <Printer size={16} />
              <span>Configure Device Bridge</span>
            </button>
          </div>

          {/* Shift Register Management */}
          <div style={{ background: 'var(--paper-container)', border: '1.5px solid var(--ink)', borderRadius: '12px', padding: '14px', boxShadow: 'var(--shadow-neo-xs)' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, marginBottom: '8px' }}>
              Shift & Cash Drawer Reconciliation
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginBottom: '12px' }}>
              Z-Report, opening float balancing, and closing shift totals
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShiftRegister?.();
              }}
              className="btn btn-secondary"
              style={{ width: '100%', padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: 800, fontSize: '0.8rem' }}
            >
              <span>Open Cash Shift Register</span>
            </button>
          </div>

          {/* Active Operator Scope */}
          <div style={{ padding: '12px', background: 'var(--paper-container)', borderRadius: '10px', fontSize: '0.75rem' }}>
            <div style={{ fontWeight: 800, color: 'var(--ink)', marginBottom: '4px' }}>
              Shop Operator
            </div>
            <div style={{ color: 'var(--ink-secondary)' }}>
              {ownerProfile.ownerName} (Owner)
            </div>
            <div style={{ color: 'var(--ink-muted)', marginTop: '4px' }}>
              Store: {ownerProfile.shopName}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
