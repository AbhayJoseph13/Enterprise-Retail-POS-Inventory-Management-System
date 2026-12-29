import React, { useState, useEffect } from 'react';
import {
  Heart,
  Search,
  Award,
  Crown,
  Sparkles,
  Ticket,
  Plus,
  Calendar,
  Clock,
  ArrowUpRight,
  TrendingUp,
  Users,
  CheckCircle2,
  AlertCircle,
  Percent,
  Tag,
  Gift,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';

interface CustomerProfile {
  _id: string;
  phone: string;
  name: string;
  email?: string;
  loyaltyPoints: number;
  lifetimePoints: number;
  tier: 'silver' | 'gold' | 'platinum';
  totalSpend: number;
  visitCount: number;
  lastVisitDate?: string;
  createdAt: string;
}

interface LoyaltyTx {
  _id: string;
  type: string;
  points: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
}

interface CouponItem {
  _id: string;
  code: string;
  type: 'percent_off' | 'flat_off' | 'bogo';
  value: number;
  minCartValue: number;
  usedCount: number;
  maxUses: number;
  expiresAt: string;
  isActive: boolean;
}

export const LoyaltyDashboard: React.FC = () => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'leaderboard' | 'search' | 'coupons'>('leaderboard');
  const [searchPhone, setSearchPhone] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null);
  const [customerHistory, setCustomerHistory] = useState<LoyaltyTx[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Leaderboard & stats state
  const [leaderboard, setLeaderboard] = useState<CustomerProfile[]>([]);
  const [tierCounts, setTierCounts] = useState<{ silver: number; gold: number; platinum: number }>({
    silver: 0,
    gold: 0,
    platinum: 0,
  });
  const [totalCustomers, setTotalCustomers] = useState(0);

  // Coupons state
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [isCreateCouponOpen, setIsCreateCouponOpen] = useState(false);
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percent_off' | 'flat_off'>('percent_off');
  const [newCouponValue, setNewCouponValue] = useState('10');
  const [newCouponMinCart, setNewCouponMinCart] = useState('500');
  const [newCouponExpiry, setNewCouponExpiry] = useState('2026-12-31');

  // Load Leaderboard on mount
  useEffect(() => {
    loadLeaderboard();
  }, []);

  const loadLeaderboard = async () => {
    try {
      const res = await api.get('/loyalty/leaderboard');
      if (res.success && res.data) {
        setLeaderboard(res.data.topCustomers || []);
        if (res.data.tierCounts) setTierCounts(res.data.tierCounts);
        if (res.data.totalCustomers) setTotalCustomers(res.data.totalCustomers);
      }
    } catch {
      // Mock fallback data for offline dev
      setLeaderboard([
        {
          _id: 'c-1',
          phone: '+91 98201 12345',
          name: 'Priya Sharma',
          loyaltyPoints: 1842,
          lifetimePoints: 2340,
          tier: 'platinum',
          totalSpend: 24500,
          visitCount: 38,
          createdAt: new Date().toISOString(),
        },
        {
          _id: 'c-2',
          phone: '+91 98110 54321',
          name: 'Rohan Deshmukh',
          loyaltyPoints: 940,
          lifetimePoints: 1250,
          tier: 'gold',
          totalSpend: 11200,
          visitCount: 19,
          createdAt: new Date().toISOString(),
        },
        {
          _id: 'c-3',
          phone: '+91 98330 99887',
          name: 'Ananya Iyer',
          loyaltyPoints: 320,
          lifetimePoints: 420,
          tier: 'silver',
          totalSpend: 4200,
          visitCount: 8,
          createdAt: new Date().toISOString(),
        },
      ]);
      setTierCounts({ silver: 45, gold: 28, platinum: 12 });
      setTotalCustomers(85);
    }
  };

  const handleSearchCustomer = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const phone = searchPhone.trim();
    if (!phone) return;

    setIsSearching(true);
    try {
      const res = await api.get(`/loyalty/customers/${encodeURIComponent(phone)}`);
      if (res.success && res.data?.customer) {
        setSelectedCustomer(res.data.customer);
        setCustomerHistory(res.data.recentHistory || []);
      } else {
        toast.info('No existing profile found. You can register this customer during POS checkout.');
        setSelectedCustomer(null);
      }
    } catch {
      toast.warning('Could not retrieve customer details from backend.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCouponCode.trim()) return;

    try {
      const res = await api.post('/loyalty/coupons', {
        code: newCouponCode.toUpperCase().trim(),
        type: newCouponType,
        value: parseFloat(newCouponValue),
        minCartValue: parseFloat(newCouponMinCart),
        expiresAt: newCouponExpiry,
      });

      if (res.success && res.data) {
        toast.success(`Coupon ${res.data.code} created successfully.`);
        setCoupons((prev) => [res.data, ...prev]);
        setIsCreateCouponOpen(false);
        setNewCouponCode('');
      } else {
        toast.error(res.message || 'Failed to create coupon.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error creating coupon.');
    }
  };

  const getTierBadge = (tier: string) => {
    if (tier === 'platinum') {
      return (
        <span
          className="badge"
          style={{ background: '#f5d0fe', color: '#86198f', borderColor: '#d946ef', fontWeight: 800 }}
        >
          <Crown size={12} /> Platinum Tier
        </span>
      );
    }
    if (tier === 'gold') {
      return (
        <span
          className="badge"
          style={{ background: '#fef08a', color: '#854d0e', borderColor: '#eab308', fontWeight: 800 }}
        >
          <Award size={12} /> Gold Tier
        </span>
      );
    }
    return (
      <span
        className="badge"
        style={{ background: 'var(--paper-container-high)', color: 'var(--ink-secondary)', borderColor: '#94a3b8', fontWeight: 800 }}
      >
        Silver Tier
      </span>
    );
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top Banner */}
      <div
        className="neo-card"
        style={{
          padding: '24px',
          background: 'var(--paper, #ffffff)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: '#f43f5e',
              border: '2px solid var(--ink)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'var(--shadow-neo-sm)',
            }}
          >
            <Heart size={26} color="#ffffff" />
          </div>
          <div>
            <h2 style={{ margin: 0, fontFamily: 'var(--display)', fontSize: '1.5rem', fontWeight: 900 }}>
              LEDGER Club & Customer Loyalty
            </h2>
            <div style={{ fontSize: '0.825rem', color: 'var(--ink-secondary)', marginTop: '2px' }}>
              Tier rewards, points redemption engine, and customer lifetime value optimization
            </div>
          </div>
        </div>

        {/* Tab Controls */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('leaderboard')}
            className={`btn ${activeTab === 'leaderboard' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Crown size={15} /> Top Leaderboard
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('search')}
            className={`btn ${activeTab === 'search' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Search size={15} /> Customer Lookup
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('coupons')}
            className={`btn ${activeTab === 'coupons' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Ticket size={15} /> Promotions & Coupons
          </button>
        </div>
      </div>

      {/* Tier Overview Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
        <div className="neo-card" style={{ padding: '20px', background: 'var(--paper-container)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink-secondary)', textTransform: 'uppercase' }}>
              Total Club Members
            </span>
            <Users size={18} color="var(--ink)" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 900, fontFamily: 'var(--font-mono)', marginTop: '8px' }}>
            {totalCustomers.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
            Active shopping profiles across branches
          </div>
        </div>

        <div className="neo-card" style={{ padding: '20px', background: '#faf5ff', border: '1.5px solid #a855f7' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#7e22ce', textTransform: 'uppercase' }}>
              Platinum Tier (2,000+ pts)
            </span>
            <Crown size={18} color="#9333ea" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#6b21a8', marginTop: '8px' }}>
            {tierCounts.platinum} Members
          </div>
          <div style={{ fontSize: '0.75rem', color: '#7e22ce', marginTop: '4px' }}>
            Earn 2.0 pts per ₹10 spent • Highest frequency
          </div>
        </div>

        <div className="neo-card" style={{ padding: '20px', background: '#fefce8', border: '1.5px solid #eab308' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#854d0e', textTransform: 'uppercase' }}>
              Gold Tier (500–1,999 pts)
            </span>
            <Award size={18} color="#ca8a04" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#854d0e', marginTop: '8px' }}>
            {tierCounts.gold} Members
          </div>
          <div style={{ fontSize: '0.75rem', color: '#854d0e', marginTop: '4px' }}>
            Earn 1.5 pts per ₹10 spent
          </div>
        </div>

        <div className="neo-card" style={{ padding: '20px', background: 'var(--paper-container)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink-secondary)', textTransform: 'uppercase' }}>
              Silver Tier (0–499 pts)
            </span>
            <Sparkles size={18} color="var(--ink-muted)" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 900, fontFamily: 'var(--font-mono)', marginTop: '8px' }}>
            {tierCounts.silver} Members
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
            Earn 1.0 pt per ₹10 spent
          </div>
        </div>
      </div>

      {/* TAB 1: LEADERBOARD */}
      {activeTab === 'leaderboard' && (
        <div className="neo-card" style={{ padding: '24px', background: 'var(--paper, #ffffff)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.15rem' }}>
              Top 20 Loyalty Customers by Lifetime Value
            </h3>
            <span style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
              100 pts = ₹10 Store Credit (1 pt = ₹0.10)
            </span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: '#f7f6f2', borderBottom: '2px solid var(--ink)', textAlign: 'left', textTransform: 'uppercase', fontSize: '0.725rem', color: 'var(--ink-muted)' }}>
                  <th style={{ padding: '12px 16px' }}>Rank</th>
                  <th style={{ padding: '12px 16px' }}>Customer Name</th>
                  <th style={{ padding: '12px 16px' }}>Mobile Phone</th>
                  <th style={{ padding: '12px 16px' }}>Tier</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Active Points</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Lifetime Points</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Total Spend</th>
                  <th style={{ padding: '12px 16px', textAlign: 'center' }}>Visits</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((cust, idx) => (
                  <tr key={cust._id || idx} style={{ borderBottom: '1px solid var(--ink-border)' }}>
                    <td style={{ padding: '14px 16px', fontWeight: 900 }}>
                      #{idx + 1}
                    </td>
                    <td style={{ padding: '14px 16px', fontWeight: 700 }}>
                      {cust.name}
                    </td>
                    <td style={{ padding: '14px 16px', fontFamily: 'var(--font-mono)', color: 'var(--ink-secondary)' }}>
                      {cust.phone}
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      {getTierBadge(cust.tier)}
                    </td>
                    <td style={{ padding: '14px 16px', textAlign: 'right', fontWeight: 800, color: '#0f766e', fontFamily: 'var(--font-mono)' }}>
                      {cust.loyaltyPoints.toLocaleString('en-IN')} pts
                    </td>
                    <td style={{ padding: '14px 16px', textAlign: 'right', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                      {cust.lifetimePoints.toLocaleString('en-IN')} pts
                    </td>
                    <td style={{ padding: '14px 16px', textAlign: 'right', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                      ₹{cust.totalSpend.toLocaleString('en-IN')}
                    </td>
                    <td style={{ padding: '14px 16px', textAlign: 'center', fontWeight: 700 }}>
                      {cust.visitCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CUSTOMER LOOKUP */}
      {activeTab === 'search' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 400px) 1fr', gap: '20px' }}>
          {/* Search Box */}
          <div className="neo-card" style={{ padding: '24px', background: 'var(--paper, #ffffff)', height: 'fit-content' }}>
            <h3 style={{ margin: '0 0 12px 0', fontWeight: 800 }}>Lookup Customer Profile</h3>
            <form onSubmit={handleSearchCustomer}>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, marginBottom: '6px' }}>
                  Mobile Phone Number
                </label>
                <input
                  type="text"
                  placeholder="+91 98765 43210"
                  value={searchPhone}
                  onChange={(e) => setSearchPhone(e.target.value)}
                  className="neo-input"
                  style={{ width: '100%', padding: '10px 12px' }}
                />
              </div>

              <button
                type="submit"
                disabled={isSearching || !searchPhone.trim()}
                className="btn btn-primary"
                style={{ width: '100%', padding: '10px' }}
              >
                <Search size={16} /> Search Profile
              </button>
            </form>
          </div>

          {/* Profile & History Card */}
          <div className="neo-card" style={{ padding: '24px', background: 'var(--paper, #ffffff)' }}>
            {selectedCustomer ? (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 900 }}>{selectedCustomer.name}</h3>
                    <div style={{ color: 'var(--ink-secondary)', fontSize: '0.85rem', marginTop: '2px', fontFamily: 'var(--font-mono)' }}>
                      {selectedCustomer.phone} {selectedCustomer.email ? `• ${selectedCustomer.email}` : ''}
                    </div>
                  </div>
                  <div>{getTierBadge(selectedCustomer.tier)}</div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '24px' }}>
                  <div style={{ padding: '12px', background: 'var(--canvas)', borderRadius: '8px', border: '1.5px solid var(--ink)' }}>
                    <span style={{ fontSize: '0.725rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>Available Points</span>
                    <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0f766e', fontFamily: 'var(--font-mono)' }}>
                      {selectedCustomer.loyaltyPoints} pts
                    </div>
                    <span style={{ fontSize: '0.675rem', color: 'var(--ink-muted)' }}>
                      Value: ₹{(selectedCustomer.loyaltyPoints * 0.10).toFixed(2)}
                    </span>
                  </div>

                  <div style={{ padding: '12px', background: 'var(--canvas)', borderRadius: '8px', border: '1.5px solid var(--ink)' }}>
                    <span style={{ fontSize: '0.725rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>Total Lifetime Spend</span>
                    <div style={{ fontSize: '1.4rem', fontWeight: 900, fontFamily: 'var(--font-mono)' }}>
                      ₹{selectedCustomer.totalSpend.toLocaleString('en-IN')}
                    </div>
                    <span style={{ fontSize: '0.675rem', color: 'var(--ink-muted)' }}>
                      Across {selectedCustomer.visitCount} visits
                    </span>
                  </div>

                  <div style={{ padding: '12px', background: 'var(--canvas)', borderRadius: '8px', border: '1.5px solid var(--ink)' }}>
                    <span style={{ fontSize: '0.725rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>Lifetime Points</span>
                    <div style={{ fontSize: '1.4rem', fontWeight: 900, fontFamily: 'var(--font-mono)' }}>
                      {selectedCustomer.lifetimePoints} pts
                    </div>
                    <span style={{ fontSize: '0.675rem', color: 'var(--ink-muted)' }}>
                      All-time earned
                    </span>
                  </div>
                </div>

                {/* History Table */}
                <h4 style={{ fontWeight: 800, margin: '0 0 10px 0' }}>Recent Loyalty Activity</h4>
                {customerHistory.length === 0 ? (
                  <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>No transactions recorded yet.</p>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                    <thead>
                      <tr style={{ background: 'var(--paper-container)', borderBottom: '1px solid var(--ink-border)', textAlign: 'left' }}>
                        <th style={{ padding: '8px 10px' }}>Type</th>
                        <th style={{ padding: '8px 10px' }}>Points</th>
                        <th style={{ padding: '8px 10px' }}>Description</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right' }}>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customerHistory.map((h) => (
                        <tr key={h._id} style={{ borderBottom: '1px solid var(--ink-border)' }}>
                          <td style={{ padding: '8px 10px', fontWeight: 700, textTransform: 'uppercase' }}>
                            {h.type}
                          </td>
                          <td style={{ padding: '8px 10px', fontWeight: 800, color: h.type === 'earn' ? '#10b981' : '#ef4444' }}>
                            {h.type === 'earn' ? `+${h.points}` : `-${h.points}`}
                          </td>
                          <td style={{ padding: '8px 10px', color: 'var(--ink)' }}>{h.description}</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right', color: 'var(--ink-muted)' }}>
                            {new Date(h.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--ink-secondary)' }}>
                <Search size={36} color="var(--ink-muted)" style={{ margin: '0 auto 12px', display: 'block' }} />
                <h4 style={{ margin: 0, fontWeight: 800 }}>No Customer Selected</h4>
                <p style={{ margin: '4px 0 0', fontSize: '0.8rem' }}>
                  Enter a customer mobile phone number on the left to inspect their loyalty tier, point balance, and redemption history.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: COUPONS */}
      {activeTab === 'coupons' && (
        <div className="neo-card" style={{ padding: '24px', background: 'var(--paper, #ffffff)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div>
              <h3 style={{ margin: 0, fontWeight: 800 }}>Promotional Coupon Codes</h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                Configure discounts and vouchers that cashiers can apply at the POS terminal
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsCreateCouponOpen(true)}
              className="btn btn-primary"
            >
              <Plus size={16} /> Create Coupon
            </button>
          </div>

          {/* Active Coupons Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
            {/* Default system coupons */}
            <div className="neo-card" style={{ padding: '16px', background: '#f0fdf4', border: '1.5px solid #22c55e' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="font-mono" style={{ fontWeight: 900, fontSize: '1.2rem', color: '#166534' }}>
                  WELCOME10
                </span>
                <span className="badge badge-emerald">Active</span>
              </div>
              <p style={{ fontSize: '0.8rem', margin: '8px 0', color: 'var(--ink)' }}>
                10% OFF on all orders above ₹500
              </p>
              <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Min Cart: ₹500</span>
                <span>Expires: Dec 2026</span>
              </div>
            </div>

            <div className="neo-card" style={{ padding: '16px', background: '#fefce8', border: '1.5px solid #eab308' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="font-mono" style={{ fontWeight: 900, fontSize: '1.2rem', color: '#854d0e' }}>
                  FESTIVE50
                </span>
                <span className="badge badge-amber">Active</span>
              </div>
              <p style={{ fontSize: '0.8rem', margin: '8px 0', color: 'var(--ink)' }}>
                Flat ₹50 OFF on orders above ₹1,000
              </p>
              <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Min Cart: ₹1,000</span>
                <span>Expires: Nov 2026</span>
              </div>
            </div>

            {coupons.map((c) => (
              <div key={c._id} className="neo-card" style={{ padding: '16px', background: '#faf5ff', border: '1.5px solid #a855f7' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="font-mono" style={{ fontWeight: 900, fontSize: '1.2rem', color: '#6b21a8' }}>
                    {c.code}
                  </span>
                  <span className="badge badge-purple">{c.isActive ? 'Active' : 'Inactive'}</span>
                </div>
                <p style={{ fontSize: '0.8rem', margin: '8px 0', color: 'var(--ink)' }}>
                  {c.type === 'percent_off' ? `${c.value}% OFF` : `Flat ₹${c.value} OFF`} on min cart ₹{c.minCartValue}
                </p>
                <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>Used: {c.usedCount}/{c.maxUses}</span>
                  <span>Expires: {new Date(c.expiresAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Create Coupon Modal */}
          {isCreateCouponOpen && (
            <div className="modal-backdrop" style={{ zIndex: 1100 }}>
              <div className="neo-card" style={{ maxWidth: '440px', width: '92%', padding: '24px', background: 'var(--paper, #ffffff)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ margin: 0, fontWeight: 900 }}>Create New Coupon</h3>
                  <button type="button" onClick={() => setIsCreateCouponOpen(false)} className="btn btn-secondary btn-sm">
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleCreateCoupon}>
                  <div style={{ marginBottom: '12px' }}>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, marginBottom: '4px' }}>
                      Coupon Code
                    </label>
                    <input
                      type="text"
                      className="neo-input"
                      placeholder="e.g. DIWALI20"
                      value={newCouponCode}
                      onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                      style={{ width: '100%', padding: '8px 10px', textTransform: 'uppercase' }}
                      required
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, marginBottom: '4px' }}>
                        Discount Type
                      </label>
                      <select
                        className="neo-input"
                        value={newCouponType}
                        onChange={(e) => setNewCouponType(e.target.value as any)}
                        style={{ width: '100%', padding: '8px 10px' }}
                      >
                        <option value="percent_off">Percentage (%)</option>
                        <option value="flat_off">Flat Amount (₹)</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, marginBottom: '4px' }}>
                        Discount Value
                      </label>
                      <input
                        type="number"
                        className="neo-input"
                        value={newCouponValue}
                        onChange={(e) => setNewCouponValue(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px' }}
                        required
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '16px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, marginBottom: '4px' }}>
                        Min Cart Value (₹)
                      </label>
                      <input
                        type="number"
                        className="neo-input"
                        value={newCouponMinCart}
                        onChange={(e) => setNewCouponMinCart(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, marginBottom: '4px' }}>
                        Expires On
                      </label>
                      <input
                        type="date"
                        className="neo-input"
                        value={newCouponExpiry}
                        onChange={(e) => setNewCouponExpiry(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px' }}
                        required
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                    <button type="button" onClick={() => setIsCreateCouponOpen(false)} className="btn btn-secondary">
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary">
                      Save & Activate Coupon
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

