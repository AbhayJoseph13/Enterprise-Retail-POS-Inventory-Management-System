import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { OwnerProfile } from '../types/owner';
import { DEFAULT_AVATAR_SILHOUETTE } from '../types';

export interface AuthContextType {
  ownerProfile: OwnerProfile;
  isUnlocked: boolean;
  isFirstLaunch: boolean;
  unlock: (pin: string) => boolean;
  lock: () => void;
  updateProfile: (updates: Partial<OwnerProfile>) => void;
  changePin: (oldPin: string, newPin: string) => boolean;
  completeFirstLaunch: (profile: OwnerProfile) => void;
  // Compatibility helpers
  currentUser: { id: string; name: string; role: 'owner'; avatar: string; pin: string };
  isAuthenticated: boolean;
  logout: () => void;
  isLoginModalOpen: boolean;
  setIsLoginModalOpen: (open: boolean) => void;
}

const STORAGE_KEY = 'ledger_owner_profile';

const DEFAULT_PROFILE: OwnerProfile = {
  shopName: 'Sharma General Store',
  ownerName: 'Rajesh Sharma',
  pin: '1234',
  shopGSTIN: '27AABCS1429B1Z2',
  shopAddress: 'Shop 4, Market Yard, Station Road, Mumbai 400001',
  shopPhone: '+91 98200 12345',
  avatarUrl: DEFAULT_AVATAR_SILHOUETTE,
  businessType: 'grocery',
  currency: 'INR',
  taxRegistered: true,
  autoLockMinutes: 10,
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isFirstLaunch, setIsFirstLaunch] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEY) === null;
  });

  const [ownerProfile, setOwnerProfile] = useState<OwnerProfile>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        return { ...DEFAULT_PROFILE, ...JSON.parse(saved) };
      } catch (e) {
        console.error('[Ledger] Failed to parse owner profile:', e);
      }
    }
    return DEFAULT_PROFILE;
  });

  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);

  const saveProfile = useCallback((profile: OwnerProfile) => {
    setOwnerProfile(profile);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  }, []);

  const unlock = useCallback((inputPin: string): boolean => {
    if (inputPin === ownerProfile.pin) {
      setIsUnlocked(true);
      // Establish a real backend JWT session (httpOnly cookie + bearer token) for protected APIs like Cashfree
      if (typeof window !== 'undefined') {
        fetch('/api/auth/login-pin', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: inputPin }),
        })
          .then(async (res) => {
            if (!res.ok) return;
            const data = await res.json().catch(() => null);
            if (data?.token) {
              window.localStorage.setItem('ledger_token', data.token);
            }
          })
          .catch(() => {
            // Offline mode: local unlock still proceeds
          });
      }
      return true;
    }
    return false;
  }, [ownerProfile.pin]);

  const lock = useCallback(() => {
    setIsUnlocked(false);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('ledger_token');
      fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    }
  }, []);

  const updateProfile = useCallback((updates: Partial<OwnerProfile>) => {
    setOwnerProfile((prev) => {
      const next = { ...prev, ...updates };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const changePin = useCallback((oldPin: string, newPin: string): boolean => {
    if (oldPin !== ownerProfile.pin) {
      return false;
    }
    updateProfile({ pin: newPin });
    return true;
  }, [ownerProfile.pin, updateProfile]);

  const completeFirstLaunch = useCallback((profile: OwnerProfile) => {
    saveProfile(profile);
    setIsFirstLaunch(false);
    setIsUnlocked(true);
  }, [saveProfile]);

  // Auto-lock idle timer
  useEffect(() => {
    if (!isUnlocked) return;

    const timeoutMinutes = ownerProfile.autoLockMinutes ?? 10;
    if (timeoutMinutes <= 0) return; // 0 = Never auto-lock

    const timeoutMs = timeoutMinutes * 60 * 1000;
    let timer: ReturnType<typeof setTimeout>;

    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        lock();
      }, timeoutMs);
    };

    resetTimer();

    const handleActivity = () => {
      resetTimer();
    };

    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('keydown', handleActivity);
    window.addEventListener('touchstart', handleActivity);
    window.addEventListener('click', handleActivity);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      window.removeEventListener('click', handleActivity);
    };
  }, [isUnlocked, ownerProfile.autoLockMinutes, lock]);

  const currentUser = useMemo(() => ({
    id: 'owner-1',
    name: ownerProfile.ownerName,
    role: 'owner' as const,
    avatar: ownerProfile.avatarUrl || DEFAULT_AVATAR_SILHOUETTE,
    pin: ownerProfile.pin,
  }), [ownerProfile]);

  const value = useMemo(() => ({
    ownerProfile,
    isUnlocked,
    isFirstLaunch,
    unlock,
    lock,
    updateProfile,
    changePin,
    completeFirstLaunch,
    currentUser,
    isAuthenticated: isUnlocked,
    logout: lock,
    isLoginModalOpen,
    setIsLoginModalOpen,
  }), [
    ownerProfile,
    isUnlocked,
    isFirstLaunch,
    unlock,
    lock,
    updateProfile,
    changePin,
    completeFirstLaunch,
    currentUser,
    isLoginModalOpen,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
