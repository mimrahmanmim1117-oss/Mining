import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import { executeQuery } from '../config/database.js';
import { authenticateAdmin } from '../middleware/auth.js';

const router = express.Router();

// Admin login
router.post('/login', [
  body('username').trim().notEmpty(),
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

    const { username, password } = req.body;

    // Find admin user
    const admins = await executeQuery(`
      SELECT id, username, password_hash, email, role, is_active
      FROM admin_users WHERE username = ?
    `, [username]);

    if (admins.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const admin = admins[0];

    if (!admin.is_active) {
      return res.status(401).json({
        success: false,
        message: 'Admin account is deactivated'
      });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, admin.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Update last login
    await executeQuery(`
      UPDATE admin_users SET last_login = NOW() WHERE id = ?
    `, [admin.id]);

    // Generate JWT token
    const token = jwt.sign(
      { adminId: admin.id, username: admin.username, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      success: true,
      message: 'Admin login successful',
      data: {
        token,
        admin: {
          id: admin.id,
          username: admin.username,
          email: admin.email,
          role: admin.role
        }
      }
    });

  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get admin dashboard stats
router.get('/dashboard', authenticateAdmin, async (req, res) => {
  try {
    // Get total users
    const [userStats] = await executeQuery(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN is_verified = 1 THEN 1 END) as verified_users,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as new_users_week,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as new_users_month
      FROM users
    `);

    // Get mining stats
    const [miningStats] = await executeQuery(`
      SELECT 
        COUNT(*) as total_sessions,
        SUM(eth_mined) as total_eth_mined,
        SUM(duration_minutes) as total_mining_time,
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_sessions
      FROM mining_sessions
    `);

    // Get transaction stats
    const [transactionStats] = await executeQuery(`
      SELECT 
        COUNT(*) as total_transactions,
        SUM(CASE WHEN transaction_type = 'mining_reward' THEN amount ELSE 0 END) as total_mining_rewards,
        SUM(CASE WHEN transaction_type = 'referral_bonus' THEN amount ELSE 0 END) as total_referral_bonuses,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_transactions
      FROM transactions
    `);

    // Get referral stats
    const [referralStats] = await executeQuery(`
      SELECT COUNT(*) as total_referrals FROM referrals
    `);

    res.json({
      success: true,
      data: {
        users: userStats,
        mining: miningStats,
        transactions: transactionStats,
        referrals: referralStats
      }
    });

  } catch (error) {
    console.error('Admin dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get all users
router.get('/users', authenticateAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT id, email, first_name, last_name, phone, country, wallet_address, 
             referral_code, referred_by, is_verified, is_active, created_at
      FROM users
    `;
    const params = [];

    if (search) {
      query += ' WHERE email LIKE ? OR first_name LIKE ? OR last_name LIKE ?';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const users = await executeQuery(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM users';
    const countParams = [];
    if (search) {
      countQuery += ' WHERE email LIKE ? OR first_name LIKE ? OR last_name LIKE ?';
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm);
    }

    const [countResult] = await executeQuery(countQuery, countParams);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult.total,
          pages: Math.ceil(countResult.total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Admin users error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update user status
router.put('/users/:id/status', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    await executeQuery(`
      UPDATE users SET is_active = ? WHERE id = ?
    `, [isActive, id]);

    res.json({
      success: true,
      message: 'User status updated successfully'
    });

  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get all transactions
router.get('/transactions', authenticateAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, type, status } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT t.*, u.email, u.first_name, u.last_name
      FROM transactions t
      JOIN users u ON t.user_id = u.id
    `;
    const params = [];

    const conditions = [];
    if (type) {
      conditions.push('t.transaction_type = ?');
      params.push(type);
    }
    if (status) {
      conditions.push('t.status = ?');
      params.push(status);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY t.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const transactions = await executeQuery(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM transactions t JOIN users u ON t.user_id = u.id';
    const countParams = [];
    if (conditions.length > 0) {
      countQuery += ' WHERE ' + conditions.join(' AND ');
      countParams.push(...params.slice(0, -2)); // Remove limit and offset
    }

    const [countResult] = await executeQuery(countQuery, countParams);

    res.json({
      success: true,
      data: {
        transactions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult.total,
          pages: Math.ceil(countResult.total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Admin transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update transaction status
router.put('/transactions/:id/status', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, transactionHash } = req.body;

    await executeQuery(`
      UPDATE transactions SET status = ?, transaction_hash = ? WHERE id = ?
    `, [status, transactionHash, id]);

    res.json({
      success: true,
      message: 'Transaction status updated successfully'
    });

  } catch (error) {
    console.error('Update transaction status error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get site settings
router.get('/settings', authenticateAdmin, async (req, res) => {
  try {
    const settings = await executeQuery(`
      SELECT setting_key, setting_value, description, updated_at
      FROM site_settings
      ORDER BY setting_key
    `);

    const settingsObj = {};
    settings.forEach(setting => {
      settingsObj[setting.setting_key] = {
        value: setting.setting_value,
        description: setting.description,
        updatedAt: setting.updated_at
      };
    });

    res.json({
      success: true,
      data: settingsObj
    });

  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update site settings
router.put('/settings', authenticateAdmin, async (req, res) => {
  try {
    const { settings } = req.body;
    const adminId = req.admin.adminId;

    for (const [key, value] of Object.entries(settings)) {
      await executeQuery(`
        UPDATE site_settings 
        SET setting_value = ?, updated_by = ?
        WHERE setting_key = ?
      `, [value, adminId, key]);
    }

    res.json({
      success: true,
      message: 'Settings updated successfully'
    });

  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

export default router;
