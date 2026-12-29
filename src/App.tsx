import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/common/Navbar';
import { InvoiceModal } from './components/common/InvoiceModal';
import { AuditLogModal } from './components/common/AuditLogModal';
import { DeviceBridgeModal } from './components/common/DeviceBridgeModal';
import { MobileCompanion } from './components/mobile/MobileCompanion';
import { ReturnsModal } from './components/pos/ReturnsModal';
import { POSBilling } from './components/pos/POSBilling';
import { InventoryManagement } from './components/inventory/InventoryManagement';
import { AIInsightsHub } from './components/insights/AIInsightsHub';
import { BusinessDashboard } from './components/analytics/BusinessDashboard';
import { SupplierPurchasing } from './components/suppliers/SupplierPurchasing';
import { GSTComplianceDashboard } from './components/compliance/GSTComplianceDashboard';
import { OfflineSyncModal } from './components/common/OfflineSyncModal';
import { PINUnlock } from './components/auth/PINUnlock';
import { FirstLaunchSetup } from './components/auth/FirstLaunchSetup';
import { ChainOfCustody } from './components/blockchain/ChainOfCustody';
import { AuditTrailPage } from './components/audit/AuditTrailPage';
import { LoyaltyDashboard } from './components/loyalty/LoyaltyDashboard';
import { KhataDashboard } from './components/khata/KhataDashboard';
import { BasketIntelligence } from './components/analytics/BasketIntelligence';
import { LiveDashboard } from './components/analytics/LiveDashboard';
import { LossPreventionDashboard } from './components/security/LossPreventionDashboard';
import { ManagerApp } from './components/pwa/ManagerApp';
import { ErrorBoundary } from './components/common/ErrorBoundary';

const MainAppContent: React.FC = () => {
  const { isFirstLaunch, isUnlocked, activeTab } = useApp();
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [isReturnsModalOpen, setIsReturnsModalOpen] = useState(false);
  const [isDeviceModalOpen, setIsDeviceModalOpen] = useState(false);
  const [isOfflineSyncModalOpen, setIsOfflineSyncModalOpen] = useState(false);

  // If first launch, show one-time setup wizard
  if (isFirstLaunch) {
    return <FirstLaunchSetup />;
  }

  // If locked, show full-screen Neobrutalist PIN unlock
  if (!isUnlocked) {
    return <PINUnlock />;
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--paper)', color: 'var(--ink)' }}>
      {/* Top Single-Row Navigation */}
      <Navbar
        onOpenOfflineSync={() => setIsOfflineSyncModalOpen(true)}
        onOpenAudit={() => setIsAuditModalOpen(true)}
        onOpenReturns={() => setIsReturnsModalOpen(true)}
        onOpenDeviceBridge={() => setIsDeviceModalOpen(true)}
      />

      {/* Main Module Content */}
      <main style={{ flex: 1, backgroundColor: 'var(--paper)' }}>
        {activeTab === 'pos' && <POSBilling />}
        {activeTab === 'inventory' && <InventoryManagement />}
        {activeTab === 'suppliers' && <SupplierPurchasing />}
        {activeTab === 'khata' && <KhataDashboard />}
        {(activeTab === 'insights' || activeTab === 'forecast' || activeTab === 'reorder' || activeTab === 'expiry') && (
          <ErrorBoundary fallbackTitle="AI Insights Engine">
            <AIInsightsHub />
          </ErrorBoundary>
        )}
        {activeTab === 'analytics' && (
          <ErrorBoundary fallbackTitle="Business Analytics Dashboard">
            <BusinessDashboard />
          </ErrorBoundary>
        )}
        {activeTab === 'compliance' && <GSTComplianceDashboard />}
        {activeTab === 'blockchain' && <ChainOfCustody />}
        {(activeTab === 'log' || activeTab === 'audit') && <AuditTrailPage />}

        {/* Secondary feature pages if directly navigated */}
        {activeTab === 'loyalty' && <LoyaltyDashboard />}
        {activeTab === 'basket-intel' && <BasketIntelligence />}
        {activeTab === 'live' && <LiveDashboard />}
        {activeTab === 'security' && <LossPreventionDashboard />}
      </main>

      {/* Global Modals */}
      <InvoiceModal />
      <OfflineSyncModal
        isOpen={isOfflineSyncModalOpen}
        onClose={() => setIsOfflineSyncModalOpen(false)}
      />
      <AuditLogModal
        isOpen={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
      />
      <ReturnsModal
        isOpen={isReturnsModalOpen}
        onClose={() => setIsReturnsModalOpen(false)}
      />
      <DeviceBridgeModal
        isOpen={isDeviceModalOpen}
        onClose={() => setIsDeviceModalOpen(false)}
      />
    </div>
  );
};

export function App() {
  // If URL has ?mode=manager-app, render manager mobile PWA
  const isManagerApp =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mode') === 'manager-app';

  if (isManagerApp) {
    return (
      <AppProvider>
        <ManagerApp />
      </AppProvider>
    );
  }

  // If URL has ?mode=companion or ?mobile=1, render dedicated mobile app
  const isCompanion =
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('mode') === 'companion' ||
      new URLSearchParams(window.location.search).get('mobile') === '1');

  if (isCompanion) {
    return <MobileCompanion />;
  }

  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}

export default App;
