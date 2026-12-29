import React from 'react';
import { Loader2 } from 'lucide-react';

interface SpinnerProps {
  size?: number;
  color?: string;
  className?: string;
  label?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({
  size = 20,
  color = 'var(--ink, #09090b)',
  className = '',
  label,
}) => {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
      }}
      className={className}
    >
      <Loader2
        size={size}
        color={color}
        style={{
          animation: 'spin 1s linear infinite',
        }}
      />
      {label && <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>{label}</span>}
    </div>
  );
};

