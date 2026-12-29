import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  BarChart3,
  Bell,
  BookOpen,
  BrainCircuit,
  Cpu,
  History,
  Layers,
  Lock,
  Moon,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  Sun,
  Truck,
} from 'lucide-react';
import { networkManager } from '../../services/networkManager';
import { fcmService, PushNotificationItem } from '../../services/fcmNotificationService';
import { ShopSettings } from '../settings/ShopSettings';
import { Banknote } from 'lucide-react';
import { useCashRegister } from '../../context/CashRegisterContext';
import { CashRegisterModal } from '../pos/CashRegisterModal';

interface NavbarProps {
  onOpenOfflineSync: () => void;
  onOpenAudit?: () => void;
  onOpenReturns?: () => void;
  onOpenDeviceBridge?: () => void;
  onOpenShiftRegister?: () => void;
  onOpenApprovals?: () => void;
  onOpenLoginModal?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenOfflineSync,
  onOpenDeviceBridge,
}) => {
  const {
    ownerProfile,
    lock,
    activeTab,
    setActiveTab,
    reorderRecommendations,
    slowMovingItems,
    theme,
    toggleTheme,
  } = useApp();

  const [currentTime, setCurrentTime] = useState<string>('');
  const [networkState, setNetworkState] = useState(networkManager.getStatus());
  const [notifications, setNotifications] = useState<PushNotificationItem[]>([]);
  const [isNotifDropdownOpen, setIsNotifDropdownOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isCashRegisterOpen, setIsCashRegisterOpen] = useState<boolean>(false);
  const { currentDrawerBalance } = useCashRegister();

  useEffect(() => {
    fcmService.setUserContext('owner', 'main');
    const unsub = fcmService.subscribe((list) => {
      setNotifications(list);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = networkManager.subscribe((status) => {
      setNetworkState(status);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  const criticalStockouts = reorderRecommendations.filter((r) => r.stockoutRisk === 'CRITICAL').length;
  const criticalExpiries = slowMovingItems.filter((i) => i.nearestExpiryDays > 0 && i.nearestExpiryDays <= 7).length;
  const insightsBadge = criticalStockouts + criticalExpiries;

  const navItems = [
    { id: 'pos', label: 'Billing', icon: ShoppingCart },
    { id: 'inventory', label: 'Inventory', icon: Layers },
    { id: 'suppliers', label: 'Suppliers & POs', icon: Truck },
    { id: 'khata', label: 'Khata', icon: BookOpen },
    { id: 'insights', label: 'AI Insights', icon: BrainCircuit, highlight: true, badge: insightsBadge },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'compliance', label: 'GST', icon: ShieldCheck },
    { id: 'blockchain', label: 'Provenance', icon: Cpu },
    { id: 'log', label: 'Activity Log', icon: History },
  ];

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  return (
    <>
      <header
        style={{
          backgroundColor: 'var(--nav-bg)',
          borderBottom: '1.5px solid var(--ink-border)',
          position: 'sticky',
          top: 0,
          zIndex: 100,
          height: '56px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          gap: '16px',
        }}
      >
        {/* Left: Ledger logo + Shop Name */}
        <div
          onClick={() => setIsSettingsOpen(true)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            cursor: 'pointer',
            padding: '4px 6px',
            borderRadius: '8px',
            userSelect: 'none',
            flexShrink: 0,
          }}
          title="Open shop settings"
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              backgroundColor: 'var(--ink)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--paper)',
            }}
          >
            <Store size={16} strokeWidth={1.75} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
            <span
              style={{
                fontFamily: 'var(--display)',
                fontWeight: 600,
                fontSize: '1rem',
                letterSpacing: '-0.01em',
                color: 'var(--ink)',
              }}
            >
              Ledger
            </span>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 400,
                color: 'var(--ink-muted)',
                whiteSpace: 'nowrap',
                maxWidth: '180px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {ownerProfile.shopName}
            </span>
          </div>
        </div>

        {/* Center: 8 Nav Tabs (Scrollable on narrow viewports) */}
        <nav
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            overflowX: 'auto',
            padding: '4px 0',
            scrollbarWidth: 'none',
          }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  height: '36px',
                  padding: '0 12px',
                  borderRadius: '8px',
                  border: isActive ? '1.5px solid var(--ink)' : '1.5px solid transparent',
                  backgroundColor: isActive ? 'var(--ink)' : 'transparent',
                  color: isActive ? 'var(--paper)' : 'var(--ink-secondary)',
                  fontSize: '0.8125rem',
                  fontWeight: isActive ? 500 : 400,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease',
                  position: 'relative',
                }}
              >
                <Icon
                  size={16}
                  strokeWidth={1.5}
                  color={isActive ? 'var(--paper)' : 'var(--ink-muted)'}
                />
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className="font-mono tabular-nums"
                    style={{
                      backgroundColor: 'var(--color-danger)',
                      color: '#ffffff',
                      fontSize: '0.6875rem',
                      fontWeight: 600,
                      borderRadius: '4px',
                      padding: '1px 5px',
                      lineHeight: 1.2,
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {/* 1. Live Clock */}
          <div
            className="font-mono tabular-nums"
            style={{
              fontSize: '0.75rem',
              fontWeight: 500,
              color: 'var(--ink-secondary)',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              padding: '0 8px',
            }}
          >
            {currentTime}
          </div>

          {/* 2. Network Status Dot */}
          <button
            type="button"
            onClick={onOpenOfflineSync}
            style={{
              height: '32px',
              padding: '0 8px',
              backgroundColor: 'var(--paper)',
              border: '1px solid var(--hairline)',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: 'var(--ink-secondary)',
            }}
            title={
              networkState.isOnline
                ? networkState.pendingCount > 0
                  ? `Syncing (${networkState.pendingCount} pending)`
                  : 'Cloud synced (online)'
                : `Offline (${networkState.pendingCount} queued)`
            }
          >
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: !networkState.isOnline
                  ? 'var(--color-danger)'
                  : networkState.pendingCount > 0
                  ? 'var(--color-warning)'
                  : 'var(--color-success)',
              }}
            />
            {networkState.pendingCount > 0 && (
              <span className="font-mono tabular-nums" style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--ink)' }}>
                {networkState.pendingCount}
              </span>
            )}
          </button>

          {/* 3. Notifications Bell */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setIsNotifDropdownOpen((prev) => !prev)}
              style={{
                height: '32px',
                width: '32px',
                backgroundColor: 'var(--paper)',
                border: '1px solid var(--hairline)',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                color: 'var(--ink-secondary)',
              }}
              title="Store notifications"
            >
              <Bell size={16} strokeWidth={1.5} />
              {unreadNotifCount > 0 && (
                <span
                  className="font-mono tabular-nums"
                  style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    backgroundColor: 'var(--color-danger)',
                    color: '#ffffff',
                    fontSize: '0.6875rem',
                    fontWeight: 600,
                    minWidth: '16px',
                    height: '16px',
                    padding: '0 4px',
                    borderRadius: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {unreadNotifCount}
                </span>
              )}
            </button>

            {/* Notifications Dropdown */}
            {isNotifDropdownOpen && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 'calc(100% + 8px)',
                  width: '320px',
                  backgroundColor: 'var(--paper)',
                  border: '1.5px solid var(--ink)',
                  borderRadius: '12px',
                  boxShadow: 'var(--shadow-neo-sm)',
                  zIndex: 1300,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    padding: '12px 16px',
                    backgroundColor: 'var(--ink)',
                    color: 'var(--paper)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Bell size={16} strokeWidth={1.5} />
                    <span style={{ fontSize: '0.8125rem', fontWeight: 500 }}>Store alerts</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => fcmService.markAllAsRead()}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--paper)',
                      opacity: 0.85,
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      fontWeight: 500,
                    }}
                  >
                    Mark read
                  </button>
                </div>

                <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
                  {notifications.length === 0 ? (
                    <div style={{ padding: '24px', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.8125rem' }}>
                      No active alerts
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          fcmService.markAsRead(n.id);
                          if (n.type === 'LOW_STOCK' || n.type === 'NEAR_EXPIRY') {
                            setActiveTab('insights');
                          }
                          setIsNotifDropdownOpen(false);
                        }}
                        style={{
                          padding: '12px 16px',
                          borderBottom: '1px solid var(--hairline)',
                          cursor: 'pointer',
                          backgroundColor: n.read ? 'var(--paper)' : 'var(--paper-container)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--ink)' }}>
                            {n.title}
                          </span>
                          {!n.read && (
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--ink)' }} />
                          )}
                        </div>
                        <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                          {n.body}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                {import.meta.env.DEV && (
                  <div
                    style={{
                      padding: '8px 16px',
                      backgroundColor: 'var(--paper-container)',
                      borderTop: '1px solid var(--hairline)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => fcmService.notifyLowStock('Fortune Sunflower Oil 1L', 6, 25, 'main')}
                      style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500 }}
                    >
                      Simulate low stock
                    </button>
                    <button
                      type="button"
                      onClick={() => fcmService.notifyNearExpiry('Mother Dairy Curd 200g', 'BAT-772', 2, 'main')}
                      style={{ fontSize: '0.75rem', color: 'var(--color-danger)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500 }}
                    >
                      Simulate expiry
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Cash Register Quick Trigger */}
          <button
            type="button"
            onClick={() => setIsCashRegisterOpen(true)}
            style={{
              height: '32px',
              padding: '0 12px',
              backgroundColor: 'var(--paper)',
              border: '1.5px solid var(--ink)',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.8125rem',
              fontWeight: 500,
              color: 'var(--ink)',
            }}
            title={`Cash drawer balance: ₹${currentDrawerBalance.toLocaleString('en-IN')}`}
          >
            <Banknote size={16} strokeWidth={1.5} color="var(--ink-secondary)" />
            <span className="font-mono tabular-nums">₹{currentDrawerBalance.toLocaleString('en-IN')}</span>
          </button>

          {/* Theme Toggle (Light / Dark) */}
          <button
            type="button"
            onClick={toggleTheme}
            style={{
              height: '32px',
              width: '32px',
              backgroundColor: 'var(--paper)',
              border: '1px solid var(--hairline)',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--ink-secondary)',
            }}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
          </button>

          {/* 4. Settings Gear Icon */}
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            style={{
              height: '32px',
              width: '32px',
              backgroundColor: 'var(--paper)',
              border: '1px solid var(--hairline)',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--ink-secondary)',
            }}
            title="Shop settings"
          >
            <Settings size={16} strokeWidth={1.5} />
          </button>

          {/* 5. Lock Icon */}
          <button
            type="button"
            onClick={() => lock()}
            style={{
              height: '32px',
              width: '32px',
              backgroundColor: 'var(--paper)',
              border: '1px solid var(--hairline)',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--ink-secondary)',
            }}
            title="Lock register"
          >
            <Lock size={16} strokeWidth={1.5} />
          </button>
        </div>
      </header>

      {/* Settings Drawer */}
      <ShopSettings
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onOpenDeviceBridge={onOpenDeviceBridge}
      />

      {/* Cash Register Management Modal */}
      <CashRegisterModal
        isOpen={isCashRegisterOpen}
        onClose={() => setIsCashRegisterOpen(false)}
      />
    </>
  );
};
