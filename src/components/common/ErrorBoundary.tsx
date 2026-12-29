import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, ShoppingCart } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[LEDGER ErrorBoundary] Uncaught rendering exception:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            padding: '32px 24px',
            maxWidth: '680px',
            margin: '40px auto',
            backgroundColor: 'var(--paper-elevated)',
            border: '2px solid var(--ink, var(--ink-border))',
            borderRadius: '16px',
            boxShadow: 'var(--shadow-neo-lg, 6px 6px 0px #09090b)',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '14px',
              backgroundColor: '#fee2e2',
              border: '2px solid #ef4444',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
            }}
          >
            <AlertTriangle size={28} color="#dc2626" />
          </div>

          <h3
            style={{
              fontSize: '1.25rem',
              fontWeight: 900,
              color: 'var(--ink, #09090b)',
              margin: '0 0 8px',
            }}
          >
            {this.props.fallbackTitle || 'Section Temporarily Unavailable'}
          </h3>

          <p
            style={{
              fontSize: '0.85rem',
              color: 'var(--ink-muted, #52525b)',
              margin: '0 0 20px',
              lineHeight: 1.5,
            }}
          >
            An unexpected error occurred while rendering this module:{' '}
            <strong style={{ color: '#dc2626' }}>{this.state.error?.message || 'Unknown error'}</strong>.
            All your transactional data and cart items are safe.
          </p>

          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={this.handleReload}
              className="btn btn-primary"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                fontWeight: 800,
              }}
            >
              <RefreshCw size={16} />
              <span>Retry / Reload Section</span>
            </button>

            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.hash = '';
                window.dispatchEvent(new CustomEvent('ledger-navigate', { detail: 'pos' }));
              }}
              className="btn btn-secondary"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                fontWeight: 800,
              }}
            >
              <ShoppingCart size={16} />
              <span>Back to Billing</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

