import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import { executeQuery } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Generate referral code
const generateReferralCode = () => {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
};

// Register new user
router.post('/register', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  body('firstName').trim().isLength({ min: 2 }),
  body('lastName').trim().isLength({ min: 2 }),
  body('phone').optional().isMobilePhone(),
  body('country').optional().trim(),
  body('walletAddress').optional().trim(),
  body('referredBy').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { email, password, firstName, lastName, phone, country, walletAddress, referredBy } = req.body;

    // Check if user already exists
    const existingUser = await executeQuery('SELECT id FROM users WHERE email = ?', [email]);
    if (existingUser.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    // Validate referral code if provided
    if (referredBy) {
      const referrer = await executeQuery('SELECT id FROM users WHERE referral_code = ?', [referredBy]);
      if (referrer.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid referral code'
        });
      }
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);
    const referralCode = generateReferralCode();

    // Create user
    const result = await executeQuery(`
      INSERT INTO users (email, password_hash, first_name, last_name, phone, country, wallet_address, referral_code, referred_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [email, passwordHash, firstName, lastName, phone, country, walletAddress, referralCode, referredBy]);

    const userId = result.insertId;

    // Create referral record if referredBy is provided
    if (referredBy) {
      const referrer = await executeQuery('SELECT id FROM users WHERE referral_code = ?', [referredBy]);
      if (referrer.length > 0) {
        await executeQuery(`
          INSERT INTO referrals (referrer_id, referred_id)
          VALUES (?, ?)
        `, [referrer[0].id, userId]);
      }
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId, email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        token,
        user: {
          id: userId,
          email,
          firstName,
          lastName,
          referralCode
        }
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Login user
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { email, password } = req.body;

    // Find user
    const users = await executeQuery(`
      SELECT id, email, password_hash, first_name, last_name, referral_code, is_active
      FROM users WHERE email = ?
    `, [email]);

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const user = users[0];

    if (!user.is_active) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          referralCode: user.referral_code
        }
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get current user profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const users = await executeQuery(`
      SELECT id, email, first_name, last_name, phone, country, wallet_address, 
             referral_code, referred_by, is_verified, created_at
      FROM users WHERE id = ?
    `, [req.user.userId]);

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const user = users[0];

    // Get user stats
    const [miningStats] = await executeQuery(`
      SELECT 
        COUNT(*) as total_sessions,
        SUM(eth_mined) as total_eth_mined,
        SUM(duration_minutes) as total_mining_time
      FROM mining_sessions 
      WHERE user_id = ? AND status = 'completed'
    `, [req.user.userId]);

    const [referralStats] = await executeQuery(`
      SELECT COUNT(*) as total_referrals
      FROM referrals 
      WHERE referrer_id = ?
    `, [req.user.userId]);

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          phone: user.phone,
          country: user.country,
          walletAddress: user.wallet_address,
          referralCode: user.referral_code,
          referredBy: user.referred_by,
          isVerified: user.is_verified,
          createdAt: user.created_at
        },
        stats: {
          totalSessions: miningStats.total_sessions || 0,
          totalEthMined: miningStats.total_eth_mined || 0,
          totalMiningTime: miningStats.total_mining_time || 0,
          totalReferrals: referralStats.total_referrals || 0
        }
      }
    });

  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update user profile
router.put('/profile', authenticateToken, [
  body('firstName').optional().trim().isLength({ min: 2 }),
  body('lastName').optional().trim().isLength({ min: 2 }),
  body('phone').optional().isMobilePhone(),
  body('country').optional().trim(),
  body('walletAddress').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { firstName, lastName, phone, country, walletAddress } = req.body;
    const updateFields = [];
    const updateValues = [];

    if (firstName) {
      updateFields.push('first_name = ?');
      updateValues.push(firstName);
    }
    if (lastName) {
      updateFields.push('last_name = ?');
      updateValues.push(lastName);
    }
    if (phone) {
      updateFields.push('phone = ?');
      updateValues.push(phone);
    }
    if (country) {
      updateFields.push('country = ?');
      updateValues.push(country);
    }
    if (walletAddress) {
      updateFields.push('wallet_address = ?');
      updateValues.push(walletAddress);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updateValues.push(req.user.userId);

    await executeQuery(`
      UPDATE users SET ${updateFields.join(', ')} WHERE id = ?
    `, updateValues);

    res.json({
      success: true,
      message: 'Profile updated successfully'
    });

  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

export default router;
