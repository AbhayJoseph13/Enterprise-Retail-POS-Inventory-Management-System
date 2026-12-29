import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  duration?: number;
  id?: string;
}

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  duration: number;
}

interface ToastContextType {
  toasts: ToastItem[];
  addToast: (message: string, type?: ToastType, options?: ToastOptions) => string;
  showToast: (message: string, type?: ToastType, options?: ToastOptions) => string;
  removeToast: (id: string) => void;
  success: (message: string, options?: ToastOptions) => string;
  error: (message: string, options?: ToastOptions) => string;
  warning: (message: string, options?: ToastOptions) => string;
  info: (message: string, options?: ToastOptions) => string;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message: string, type: ToastType = 'info', options?: ToastOptions): string => {
      const id = options?.id || `toast_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const duration = options?.duration ?? 4000;

      const newToast: ToastItem = { id, type, message, duration };

      setToasts((prev) => [...prev.filter((t) => t.id !== id), newToast]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }

      return id;
    },
    [removeToast]
  );

  const success = useCallback((message: string, options?: ToastOptions) => addToast(message, 'success', options), [addToast]);
  const error = useCallback((message: string, options?: ToastOptions) => addToast(message, 'error', options), [addToast]);
  const warning = useCallback((message: string, options?: ToastOptions) => addToast(message, 'warning', options), [addToast]);
  const info = useCallback((message: string, options?: ToastOptions) => addToast(message, 'info', options), [addToast]);

  const value = useMemo(
    () => ({
      toasts,
      addToast,
      showToast: addToast,
      removeToast,
      success,
      error,
      warning,
      info,
    }),
    [toasts, addToast, removeToast, success, error, warning, info]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Toast container portal/overlay */}
      <div
        style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          maxWidth: '420px',
          width: 'calc(100vw - 48px)',
          pointerEvents: 'none',
        }}
        aria-live="polite"
      >
        {toasts.map((toast) => {
          let bg = '#ffffff';
          let border = '2px solid var(--ink, #1e293b)';
          let iconColor = '#2563eb';
          let IconComponent = Info;

          if (toast.type === 'success') {
            bg = '#ecfdf5';
            border = '2px solid #065f46';
            iconColor = '#059669';
            IconComponent = CheckCircle2;
          } else if (toast.type === 'error') {
            bg = '#fef2f2';
            border = '2px solid #991b1b';
            iconColor = '#dc2626';
            IconComponent = AlertCircle;
          } else if (toast.type === 'warning') {
            bg = '#fffbeb';
            border = '2px solid #92400e';
            iconColor = '#d97706';
            IconComponent = AlertTriangle;
          }

          return (
            <div
              key={toast.id}
              role="alert"
              style={{
                pointerEvents: 'auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '12px 16px',
                background: bg,
                border,
                borderRadius: '8px',
                boxShadow: '4px 4px 0px rgba(0,0,0,0.85)',
                color: '#1e293b',
                fontSize: '0.875rem',
                fontWeight: 600,
                lineHeight: 1.4,
                animation: 'slideUp 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
                <IconComponent size={20} color={iconColor} style={{ flexShrink: 0 }} />
                <span>{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '4px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#64748b',
                  borderRadius: '4px',
                }}
                aria-label="Close notification"
              >
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

