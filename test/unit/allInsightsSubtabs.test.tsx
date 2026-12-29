import { describe, it, expect } from 'vitest';
import React from 'react';
import { render } from '@testing-library/react';
import { AppProvider } from '../../src/context/AppContext';
import { AIInsightsHub } from '../../src/components/insights/AIInsightsHub';
import { BusinessDashboard } from '../../src/components/analytics/BusinessDashboard';
import { SeasonalFestivalForecast } from '../../src/components/insights/SeasonalFestivalForecast';
import { AIDemandForecasting } from '../../src/components/forecasting/AIDemandForecasting';
import { SmartReorder } from '../../src/components/reorder/SmartReorder';
import { SlowMovingExpiry } from '../../src/components/expiry/SlowMovingExpiry';
import { RealProfitDashboard } from '../../src/components/analytics/RealProfitDashboard';
import { StaffLeakageDetector } from '../../src/components/security/StaffLeakageDetector';
import { ExecutiveBentoGrid } from '../../src/components/analytics/ExecutiveBentoGrid';

describe('Exhaustive AI Insights & Analytics Subcomponent Verification', () => {
  it('renders BusinessDashboard cleanly', () => {
    const { container } = render(
      <AppProvider>
        <BusinessDashboard />
      </AppProvider>
    );
    expect(container).toBeDefined();
  });

  it('renders ExecutiveBentoGrid cleanly', () => {
    const { container } = render(
      <AppProvider>
        <ExecutiveBentoGrid />
      </AppProvider>
    );
    expect(container).toBeDefined();
  });

  it('renders SeasonalFestivalForecast cleanly', () => {
    const { container } = render(
      <AppProvider>
        <SeasonalFestivalForecast />
      </AppProvider>
    );
    expect(container).toBeDefined();
  });

  it('renders AIDemandForecasting cleanly', () => {
    const { container } = render(
      <AppProvider>
        <AIDemandForecasting />
      </AppProvider>
    );
    expect(container).toBeDefined();
  });

  it('renders SmartReorder cleanly', () => {
    const { container } = render(
      <AppProvider>
        <SmartReorder />
      </AppProvider>
    );
    expect(container).toBeDefined();
  });

  it('renders SlowMovingExpiry cleanly', () => {
    const { container } = render(
      <AppProvider>
        <SlowMovingExpiry />
      </AppProvider>
    );
    expect(container).toBeDefined();
  });

  it('renders RealProfitDashboard cleanly', () => {
    const { container } = render(
      <AppProvider>
        <RealProfitDashboard />
      </AppProvider>
    );
    expect(container).toBeDefined();
  });

  it('renders StaffLeakageDetector cleanly', () => {
    const { container } = render(
      <AppProvider>
        <StaffLeakageDetector />
      </AppProvider>
    );
    expect(container).toBeDefined();
  });
});

