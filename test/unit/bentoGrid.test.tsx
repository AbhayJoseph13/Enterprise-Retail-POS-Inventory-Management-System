import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { AppProvider } from '../../src/context/AppContext';
import { ExecutiveBentoGrid } from '../../src/components/analytics/ExecutiveBentoGrid';
import { InventorySupplierBentoGrid } from '../../src/components/inventory/InventorySupplierBentoGrid';

describe('Modular Bento Grid Architecture', () => {
  it('renders ExecutiveBentoGrid with Tile A, B, C, and D', () => {
    const { container } = render(
      <AppProvider>
        <ExecutiveBentoGrid />
      </AppProvider>
    );

    // Verify Bento Header
    expect(screen.getByText(/Executive Bento Intelligence/i)).toBeDefined();

    // Verify Tile A: Net Realized Profit & Spoilage
    expect(screen.getByText(/Live Revenue vs. Real Profit/i)).toBeDefined();
    expect(screen.getByText(/Tile A • Net Realized Profit/i)).toBeDefined();

    // Verify Tile B: ML Leakage Risk
    expect(screen.getByText(/Tile B • ML Leakage/i)).toBeDefined();
    expect(screen.getByText(/Isolation Forest Anomaly Score/i)).toBeDefined();

    // Verify Tile C: Drawer Audit & Variance
    expect(screen.getByText(/Tile C • Drawer Audit/i)).toBeDefined();
    expect(screen.getByText(/Physical Cash in Drawer/i)).toBeDefined();

    // Verify Tile D: FEFO & Markdowns
    expect(screen.getByText(/Tile D • FEFO & Markdowns/i)).toBeDefined();
    expect(screen.getByText(/FEFO Near-Expiry Batches & Smart Clearance Markdowns/i)).toBeDefined();

    // Verify modular grid classes
    expect(container.querySelector('.bento-tile-2x1')).toBeDefined();
    expect(container.querySelector('.bento-tile-1x1')).toBeDefined();
    expect(container.querySelector('.bento-tile-2x2')).toBeDefined();
  });

  it('renders InventorySupplierBentoGrid with Quick Commerce Restock, PO approvals, and Vendor Health', () => {
    const { container } = render(
      <AppProvider>
        <InventorySupplierBentoGrid />
      </AppProvider>
    );

    // Verify Quick Commerce Velocity Tile
    expect(screen.getByText(/Quick Commerce Velocity/i)).toBeDefined();
    expect(screen.getByText(/Fast-Moving Inventory Depletion Triggers/i)).toBeDefined();

    // Verify PO Approvals
    expect(screen.getByText(/PO Approvals/i)).toBeDefined();
    expect(screen.getByText(/Committed PO Value/i)).toBeDefined();

    // Verify Vendor Health
    expect(screen.getByText(/Vendor Health/i)).toBeDefined();
    expect(screen.getByText(/Average Supplier Lead Time/i)).toBeDefined();

    expect(container).toBeDefined();
  });
});

