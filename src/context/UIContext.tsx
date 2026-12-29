import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { AuditLog } from '../types';
import { INITIAL_AUDIT_LOGS } from '../data/mockData';

export interface UIContextType {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  auditLogs: AuditLog[];
  logAudit: (actionType: AuditLog['actionType'], details: string) => void;
}

const UIContext = createContext<UIContextType | undefined>(undefined);

export const UIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Navigation
  const [activeTab, setActiveTab] = useState<string>('pos');

  // Theme Management (Light / Dark)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('ledger_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('ledger_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  // Audit Logs
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    const saved = localStorage.getItem('ledger_audit');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('[Ledger] Failed to parse localStorage key:', 'ledger_audit', e);
      }
    }
    return INITIAL_AUDIT_LOGS;
  });

  useEffect(() => {
    localStorage.setItem('ledger_audit', JSON.stringify(auditLogs));
  }, [auditLogs]);

  const logAudit = useCallback(
    (actionType: AuditLog['actionType'], details: string) => {
      const newLog: AuditLog = {
        id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: new Date().toISOString(),
        actionType,
        details,
        ipOrTerminal: 'Store Terminal',
        processedBy: 'owner',
      };
      setAuditLogs((prev) => [newLog, ...prev]);
    },
    []
  );

  const value = useMemo(
    () => ({
      theme,
      toggleTheme,
      activeTab,
      setActiveTab,
      auditLogs,
      logAudit,
    }),
    [
      theme,
      toggleTheme,
      activeTab,
      setActiveTab,
      auditLogs,
      logAudit,
    ]
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
};

export const useUI = (): UIContextType => {
  const context = useContext(UIContext);
  if (!context) {
    throw new Error('useUI must be used within a UIProvider');
  }
  return context;
};
