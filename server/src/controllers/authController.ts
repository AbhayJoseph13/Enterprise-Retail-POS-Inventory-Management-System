import { Request, Response } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { User, UserRole } from '../models/User.js';
import { AuthRequest } from '../middleware/auth.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * POST /api/auth/login
 * Standard username/employeeId + password or PIN authentication.
 * Enforces bcrypt hashing and issues secure httpOnly cookie session.
 */
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { employeeId, userId, password, pin } = req.body;
    const credential = (password || pin || '').trim();
    const identifier = (employeeId || userId || '').trim();

    if (!credential) {
      res.status(400).json({ success: false, message: 'Password or PIN is required' });
      return;
    }

    let user;
    if (identifier) {
      user = await User.findOne({
        $or: [
          { customId: { $regex: new RegExp(`^${escapeRegex(identifier)}$`, 'i') } },
          { email: identifier.toLowerCase() },
        ],
        isActive: true,
      });
    } else {
      // Fallback PIN-only lookup for POS quick-terminal login
      const activeUsers = await User.find({ isActive: true });
      for (const u of activeUsers) {
        if (await u.comparePin(credential)) {
          user = u;
          break;
        }
      }
    }

    if (!user) {
      res.status(401).json({ success: false, message: 'Invalid employee identifier or credentials.' });
      return;
    }

    // Verify password or PIN using bcrypt
    const isPasswordValid = await user.comparePassword(credential);
    const isPinValid = !isPasswordValid && (await user.comparePin(credential));

    if (!isPasswordValid && !isPinValid) {
      res.status(401).json({ success: false, message: 'Invalid password or PIN.' });
      return;
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      console.error('[FATAL] JWT_SECRET is not configured on server.');
      res.status(500).json({ success: false, message: 'Authentication misconfiguration.' });
      return;
    }

    const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

    const token = jwt.sign(
      {
        id: user._id,
        customId: user.customId,
        role: user.role,
        name: user.name,
        assignedStoreId: user.assignedStoreId,
      },
      secret,
      { expiresIn: expiresIn as any }
    );

    // Set secure httpOnly cookie
    res.cookie('ledger_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      success: true,
      token,
      mustChangePassword: !!user.mustChangePassword,
      user: {
        id: user.customId,
        name: user.name,
        role: user.role,
        email: user.email,
        avatar: user.avatar,
        assignedStoreId: user.assignedStoreId,
        assignedStoreName: user.assignedStoreName,
        mustChangePassword: !!user.mustChangePassword,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Alias for legacy PIN endpoint
 */
export const loginWithPin = login;

/**
 * POST /api/auth/change-password
 * Forces seeded users to replace default passwords with secure credentials.
 */
export const changePassword = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { oldPassword, newPassword } = req.body;
    const user = req.user;

    if (!user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      res.status(400).json({ success: false, message: 'New password must be at least 6 characters long.' });
      return;
    }

    // Require current password verification unless the user is completing a forced first-login reset
    if (!user.mustChangePassword) {
      if (!oldPassword) {
        res.status(400).json({ success: false, message: 'Current password is required.' });
        return;
      }
      const isValid = (await user.comparePassword(oldPassword)) || (await user.comparePin(oldPassword));
      if (!isValid) {
        res.status(400).json({ success: false, message: 'Current password does not match.' });
        return;
      }
    }

    const salt = await bcrypt.genSalt(10);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    user.mustChangePassword = false;
    await user.save();

    res.json({
      success: true,
      message: 'Password successfully updated. Security compliance verified.',
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/auth/logout
 * Clears the secure httpOnly cookie session.
 */
export const logout = async (_req: Request, res: Response): Promise<void> => {
  res.clearCookie('ledger_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
  });
  res.json({ success: true, message: 'Logged out successfully.' });
};

/**
 * GET /api/auth/users
 */
export const getUsers = async (_req: Request, res: Response): Promise<void> => {
  try {
    const users = await User.find({ isActive: true }).select('customId name role avatar email assignedStoreId assignedStoreName');
    const formatted = users.map((u) => ({
      id: u.customId,
      name: u.name,
      role: u.role,
      avatar: u.avatar,
      email: u.email,
      assignedStoreId: u.assignedStoreId,
      assignedStoreName: u.assignedStoreName,
    }));
    res.json({ success: true, data: formatted });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/auth/me
 */
export const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Not authenticated' });
    return;
  }
  res.json({
    success: true,
    data: {
      id: req.user.customId,
      name: req.user.name,
      role: req.user.role,
      avatar: req.user.avatar,
      email: req.user.email,
      assignedStoreId: req.user.assignedStoreId,
      assignedStoreName: req.user.assignedStoreName,
      mustChangePassword: !!req.user.mustChangePassword,
    },
  });
};

/**
 * POST /api/auth/firebase-login
 * Real Firebase token verification using Google TokenInfo / Firebase API.
 */
export const loginWithFirebase = async (req: Request, res: Response): Promise<void> => {
  try {
    const { idToken, assignedStoreId } = req.body;

    if (!idToken) {
      res.status(400).json({ success: false, message: 'Firebase ID token is required' });
      return;
    }

    let email = '';
    let name = '';
    let avatar = '';
    let uid = '';

    // Verify token using official Google OAuth2 tokeninfo endpoint
    try {
      const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
      if (verifyRes.ok) {
        const payload: any = await verifyRes.json();
        const expectedAud = process.env.GOOGLE_CLIENT_ID || process.env.FIREBASE_WEB_CLIENT_ID;
        if (expectedAud && payload.aud !== expectedAud) {
          throw new Error('Token audience mismatch');
        }
        if (payload.email_verified !== 'true' && payload.email_verified !== true) {
          throw new Error('Email is not verified');
        }
        email = payload.email || '';
        name = payload.name || payload.email?.split('@')[0] || 'Google User';
        avatar = payload.picture || '';
        uid = payload.sub || '';
      } else {
        throw new Error('Google token verification failed');
      }
    } catch {
      // In development/offline sandbox only, allow explicit mock_ prefix
      if (process.env.NODE_ENV !== 'production' && idToken.startsWith('mock_')) {
        email = 'developer.store@ledgerpos.com';
        name = 'Development Operator';
        uid = `dev_uid_${Date.now()}`;
      } else {
        res.status(401).json({ success: false, message: 'Invalid or expired Firebase ID token' });
        return;
      }
    }

    if (!email) {
      res.status(400).json({ success: false, message: 'No email associated with this token' });
      return;
    }

    // Least-privilege default role; never trust client-supplied requestedRole for escalation
    const ownerEmails = (process.env.OWNER_EMAIL_ALLOWLIST || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const assignedRole: UserRole = ownerEmails.includes(email.toLowerCase()) ? 'owner' : 'cashier';

    // Lookup or provision user
    let user = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { firebaseUid: uid }],
      isActive: true,
    });

    if (!user) {
      const count = await User.countDocuments();
      const randomPin = crypto.randomInt(100000, 999999).toString();
      user = await User.create({
        customId: `emp-g-${count + 1}`,
        name,
        email: email.toLowerCase(),
        role: assignedRole,
        avatar: avatar || '',
        pin: randomPin,
        firebaseUid: uid,
        assignedStoreId: assignedStoreId || 'br-1',
        assignedStoreName: assignedStoreId === 'br-1' ? 'Mumbai Flagship' : 'Assigned Branch',
        mustChangePassword: true,
        isActive: true,
      });
    } else {
      if (uid && !user.firebaseUid) user.firebaseUid = uid;
      if (avatar && !user.avatar) user.avatar = avatar;
      await user.save();
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      res.status(500).json({ success: false, message: 'Server configuration error.' });
      return;
    }

    const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
    const token = jwt.sign(
      {
        id: user._id,
        customId: user.customId,
        role: user.role,
        name: user.name,
        assignedStoreId: user.assignedStoreId,
      },
      secret,
      { expiresIn: expiresIn as any }
    );

    // Set secure httpOnly cookie
    res.cookie('ledger_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      success: true,
      token,
      user: {
        id: user.customId,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        assignedStoreId: user.assignedStoreId,
        assignedStoreName: user.assignedStoreName,
        authProvider: 'firebase_google',
        mustChangePassword: false,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
