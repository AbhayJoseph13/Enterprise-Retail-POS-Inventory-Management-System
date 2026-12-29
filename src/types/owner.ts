export interface OwnerProfile {
  shopName: string;          // "Sharma General Store"
  ownerName: string;         // "Rajesh Sharma"
  pin: string;               // 4-digit PIN
  shopGSTIN: string;
  shopAddress: string;
  shopPhone: string;
  avatarUrl?: string;
  businessType: 'grocery' | 'pharmacy' | 'general';
  currency: 'INR';
  taxRegistered: boolean;
  autoLockMinutes?: number;  // 5, 10, 30, or 0 (never)
}
