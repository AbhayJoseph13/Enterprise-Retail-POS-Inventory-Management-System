import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

interface MouseEnterContextValue {
  isMouseEntered: boolean;
  tiltEnabled: boolean;
}

const MouseEnterContext = createContext<MouseEnterContextValue>({
  isMouseEntered: false,
  tiltEnabled: false,
});

function useCanTilt(): boolean {
  const [canTilt, setCanTilt] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const update = () => {
      setCanTilt(hoverQuery.matches && !motionQuery.matches);
    };

    update();
    hoverQuery.addEventListener?.('change', update);
    motionQuery.addEventListener?.('change', update);

    return () => {
      hoverQuery.removeEventListener?.('change', update);
      motionQuery.removeEventListener?.('change', update);
    };
  }, []);

  return canTilt;
}

export interface CardContainerProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  /** Tilt divisor — larger means subtler tilt (default 22) */
  sensitivity?: number;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
}

/**
 * Pure React + Vanilla CSS adaptation of Aceternity UI's 3D Card Effect.
 * Applies smooth mouse-driven perspective tilt on desktop pointer devices
 * and stays flat & immediately tappable on phones/touchscreens or when
 * prefers-reduced-motion is enabled.
 */
export const CardContainer: React.FC<CardContainerProps> = ({
  children,
  className = '',
  style,
  sensitivity = 22,
  onClick,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isMouseEntered, setIsMouseEntered] = useState(false);
  const tiltEnabled = useCanTilt();

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!tiltEnabled || !containerRef.current) return;
    const { left, top, width, height } = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - left - width / 2) / sensitivity;
    const y = (e.clientY - top - height / 2) / sensitivity;
    containerRef.current.style.transform = `rotateY(${x}deg) rotateX(${-y}deg)`;
  };

  const handleMouseEnter = () => {
    if (!tiltEnabled) return;
    setIsMouseEntered(true);
  };

  const handleMouseLeave = () => {
    if (!containerRef.current) return;
    setIsMouseEntered(false);
    containerRef.current.style.transform = 'rotateY(0deg) rotateX(0deg)';
  };

  return (
    <MouseEnterContext.Provider value={{ isMouseEntered, tiltEnabled }}>
      <div
        className={`three-d-card-perspective ${className}`.trim()}
        style={style}
        onClick={onClick}
      >
        <div
          ref={containerRef}
          onMouseEnter={handleMouseEnter}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="three-d-card-inner"
        >
          {children}
        </div>
      </div>
    </MouseEnterContext.Provider>
  );
};

export interface CardBodyProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export const CardBody: React.FC<CardBodyProps> = ({ children, className = '', style }) => {
  return (
    <div className={`three-d-card-body ${className}`.trim()} style={style}>
      {children}
    </div>
  );
};

export interface CardItemProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  translateZ?: number;
}

export const CardItem: React.FC<CardItemProps> = ({
  children,
  className = '',
  style,
  translateZ = 0,
}) => {
  const { isMouseEntered, tiltEnabled } = useContext(MouseEnterContext);

  const transform =
    tiltEnabled && isMouseEntered && translateZ !== 0
      ? `translateZ(${translateZ}px)`
      : 'translateZ(0px)';

  return (
    <div
      className={`three-d-card-item ${className}`.trim()}
      style={{
        ...style,
        transform,
      }}
    >
      {children}
    </div>
  );
};
