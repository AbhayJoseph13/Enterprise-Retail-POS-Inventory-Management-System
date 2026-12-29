import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getUserAvatar } from '../../types';
import { Store, Lock, Delete, ArrowRight, ShieldAlert, KeyRound } from 'lucide-react';

export const PINUnlock: React.FC = () => {
  const { ownerProfile, unlock } = useAuth();
  const { showToast } = useToast();

  const [pin, setPin] = useState<string>('');
  const [failedAttempts, setFailedAttempts] = useState<number>(0);
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);
  const [isSuccessAnimating, setIsSuccessAnimating] = useState<boolean>(false);
  const [isShakeAnimating, setIsShakeAnimating] = useState<boolean>(false);

  // Handle 30-second cooldown timer
  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const interval = setInterval(() => {
      setCooldownRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldownRemaining]);

  const handleSubmit = useCallback(
    (pinToTest: string) => {
      if (cooldownRemaining > 0) return;
      if (pinToTest.length !== 4) {
        showToast('Please enter a 4-digit PIN', 'warning');
        return;
      }

      const success = unlock(pinToTest);
      if (success) {
        setIsSuccessAnimating(true);
        showToast(`Signed in as ${ownerProfile.ownerName}`, 'success');
      } else {
        const nextFailed = failedAttempts + 1;
        setFailedAttempts(nextFailed);
        setIsShakeAnimating(true);
        setTimeout(() => setIsShakeAnimating(false), 500);
        setPin('');

        if (nextFailed >= 3) {
          setCooldownRemaining(30);
          setFailedAttempts(0);
          showToast('Security lockout: 3 incorrect attempts. Wait 30 seconds', 'error');
        } else {
          showToast(`Incorrect PIN. ${3 - nextFailed} attempt(s) remaining`, 'error');
        }
      }
    },
    [cooldownRemaining, unlock, ownerProfile.ownerName, failedAttempts, showToast]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (cooldownRemaining > 0) return;
      if (pin.length < 4) {
        const nextPin = pin + digit;
        setPin(nextPin);
        if (nextPin.length === 4) {
          setTimeout(() => handleSubmit(nextPin), 100);
        }
      }
    },
    [pin, cooldownRemaining, handleSubmit]
  );

  const handleBackspace = useCallback(() => {
    if (cooldownRemaining > 0) return;
    setPin((prev) => prev.slice(0, -1));
  }, [cooldownRemaining]);

  // Physical keyboard support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (cooldownRemaining > 0) return;

      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Enter') {
        handleSubmit(pin);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin, cooldownRemaining, handleDigit, handleBackspace, handleSubmit]);

  const keypadButtons = [
    { label: '1', action: () => handleDigit('1') },
    { label: '2', action: () => handleDigit('2') },
    { label: '3', action: () => handleDigit('3') },
    { label: '4', action: () => handleDigit('4') },
    { label: '5', action: () => handleDigit('5') },
    { label: '6', action: () => handleDigit('6') },
    { label: '7', action: () => handleDigit('7') },
    { label: '8', action: () => handleDigit('8') },
    { label: '9', action: () => handleDigit('9') },
    { label: '⌫', icon: Delete, action: handleBackspace },
    { label: '0', action: () => handleDigit('0') },
    { label: '↵', icon: ArrowRight, action: () => handleSubmit(pin) },
  ];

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
        transition: 'transform 0.35s cubic-bezier(0.2, 0, 0, 1), opacity 0.25s ease',
        transform: isSuccessAnimating ? 'translateY(-100vh)' : 'translateY(0)',
        opacity: isSuccessAnimating ? 0 : 1,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '380px',
          backgroundColor: 'var(--paper)',
          borderRadius: '16px',
          border: '1.5px solid var(--ink)',
          boxShadow: 'var(--shadow-neo-md)',
          padding: '32px 28px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          animation: isShakeAnimating ? 'pinShake 0.4s cubic-bezier(.36,.07,.19,.97) both' : 'none',
        }}
      >
        <style>{`
          @keyframes pinShake {
            10%, 90% { transform: translate3d(-3px, 0, 0); }
            20%, 80% { transform: translate3d(5px, 0, 0); }
            30%, 50%, 70% { transform: translate3d(-5px, 0, 0); }
            40%, 60% { transform: translate3d(5px, 0, 0); }
          }
        `}</style>

        {/* Top: Owner Avatar & Shop Name */}
        <div style={{ position: 'relative', marginBottom: '16px' }}>
          <img
            src={getUserAvatar(ownerProfile.avatarUrl)}
            alt={ownerProfile.ownerName}
            style={{
              width: '72px',
              height: '72px',
              borderRadius: '50%',
              border: '1.5px solid var(--ink)',
              objectFit: 'cover',
              backgroundColor: 'var(--paper-container)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              right: 0,
              backgroundColor: 'var(--ink)',
              borderRadius: '50%',
              width: '24px',
              height: '24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid var(--paper)',
            }}
          >
            <Lock size={12} color="var(--paper)" strokeWidth={1.75} />
          </div>
        </div>

        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <h2
            style={{
              margin: '0 0 4px',
              fontFamily: 'var(--display)',
              fontSize: '1.25rem',
              fontWeight: 600,
              color: 'var(--ink)',
              letterSpacing: '-0.01em',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            <Store size={18} strokeWidth={1.5} color="var(--ink-secondary)" />
            {ownerProfile.shopName}
          </h2>
          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--ink-muted)', fontWeight: 400 }}>
            {ownerProfile.ownerName} · Enter security PIN
          </p>
        </div>

        {/* Cooldown Alert */}
        {cooldownRemaining > 0 ? (
          <div
            style={{
              width: '100%',
              padding: '12px',
              backgroundColor: '#fef2f2',
              border: '1.5px solid var(--color-danger)',
              borderRadius: '8px',
              marginBottom: '20px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              color: 'var(--red-dark)',
              fontSize: '0.8125rem',
              fontWeight: 500,
            }}
          >
            <ShieldAlert size={18} strokeWidth={1.5} color="var(--color-danger)" />
            <div>
              Locked for security. Try again in{' '}
              <span className="font-mono tabular-nums" style={{ fontSize: '0.9375rem', fontWeight: 600 }}>
                {cooldownRemaining}s
              </span>
            </div>
          </div>
        ) : (
          /* 4-dot PIN Display */
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '16px',
              marginBottom: '28px',
            }}
          >
            {[0, 1, 2, 3].map((index) => {
              const isFilled = index < pin.length;
              return (
                <div
                  key={index}
                  style={{
                    width: '16px',
                    height: '16px',
                    borderRadius: '50%',
                    border: '1.5px solid var(--ink)',
                    backgroundColor: isFilled ? 'var(--ink)' : 'var(--paper)',
                    transition: 'background-color 0.12s ease, border-color 0.12s ease',
                  }}
                />
              );
            })}
          </div>
        )}

        {/* 3x4 Number Keypad Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '12px',
            width: '100%',
          }}
        >
          {keypadButtons.map((btn, idx) => {
            const Icon = btn.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={btn.action}
                disabled={cooldownRemaining > 0}
                className="font-mono tabular-nums"
                style={{
                  height: '56px',
                  backgroundColor: cooldownRemaining > 0 ? 'var(--paper-container)' : 'var(--paper)',
                  border: '1.5px solid var(--ink)',
                  borderRadius: '10px',
                  boxShadow: cooldownRemaining > 0 ? 'none' : 'var(--shadow-neo-xs)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.25rem',
                  fontWeight: 500,
                  color: cooldownRemaining > 0 ? 'var(--ink-muted)' : 'var(--ink)',
                  cursor: cooldownRemaining > 0 ? 'not-allowed' : 'pointer',
                  userSelect: 'none',
                  transition: 'transform 0.08s ease, box-shadow 0.08s ease, background-color 0.12s ease',
                }}
                onMouseDown={(e) => {
                  if (cooldownRemaining <= 0) {
                    e.currentTarget.style.transform = 'translate(1px, 1px)';
                    e.currentTarget.style.boxShadow = 'var(--shadow-neo-active)';
                  }
                }}
                onMouseUp={(e) => {
                  if (cooldownRemaining <= 0) {
                    e.currentTarget.style.transform = 'translate(0px, 0px)';
                    e.currentTarget.style.boxShadow = 'var(--shadow-neo-xs)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (cooldownRemaining <= 0) {
                    e.currentTarget.style.transform = 'translate(0px, 0px)';
                    e.currentTarget.style.boxShadow = 'var(--shadow-neo-xs)';
                  }
                }}
              >
                {Icon ? <Icon size={18} strokeWidth={1.75} /> : btn.label}
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: '20px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--ink-muted)', fontSize: '0.75rem' }}>
          <KeyRound size={14} strokeWidth={1.5} />
          <span>Physical keyboard numpad supported</span>
        </div>
      </div>
    </div>
  );
};

