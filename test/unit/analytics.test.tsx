import { describe, it, expect } from 'vitest';
import React from 'react';
import { render } from '@testing-library/react';
import { AppProvider } from '../../src/context/AppContext';
import { BusinessDashboard } from '../../src/components/analytics/BusinessDashboard';
import { AIInsightsHub } from '../../src/components/insights/AIInsightsHub';

describe('Analytics & AI Insights Hub rendering', () => {
  it('renders BusinessDashboard without crashing or throwing blank screen error', () => {
    const { container } = render(
      <AppProvider>
        <BusinessDashboard />
      </AppProvider>
    );
    expect(container).toBeDefined();
  });

  it('renders AIInsightsHub without crashing or throwing blank screen error', () => {
    const { container } = render(
      <AppProvider>
        <AIInsightsHub />
      </AppProvider>
    );
    expect(container).toBeDefined();
  });
});

