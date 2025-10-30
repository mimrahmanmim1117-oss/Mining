import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { executeQuery } from '../config/database.js';

const router = express.Router();

// Get user dashboard data
router.get('/dashboard', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    // Get user info
    const [user] = await executeQuery(`
      SELECT first_name, last_name, email, referral_code, wallet_address, is_verified
      FROM users WHERE id = ?
    `, [userId]);

    // Get mining stats
    const [miningStats] = await executeQuery(`
      SELECT 
        COUNT(*) as total_sessions,
        SUM(eth_mined) as total_eth_mined,
        SUM(duration_minutes) as total_mining_time,
        AVG(eth_mined) as avg_eth_per_session
      FROM mining_sessions 
      WHERE user_id = ? AND status = 'completed'
    `, [userId]);

    // Get active mining session
    const [activeSession] = await executeQuery(`
      SELECT id, session_type, start_time, duration_minutes, eth_mined, status
      FROM mining_sessions 
      WHERE user_id = ? AND status = 'active'
      ORDER BY start_time DESC
      LIMIT 1
    `, [userId]);

    // Get recent transactions
    const transactions = await executeQuery(`
      SELECT transaction_type, amount, status, description, created_at
      FROM transactions 
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 10
    `, [userId]);

    // Get referral stats
    const [referralStats] = await executeQuery(`
      SELECT COUNT(*) as total_referrals, SUM(bonus_amount) as total_bonus
      FROM referrals 
      WHERE referrer_id = ?
    `, [userId]);

    // Get total balance
    const [balanceStats] = await executeQuery(`
      SELECT SUM(amount) as total_balance
      FROM transactions 
      WHERE user_id = ? AND status = 'completed' AND transaction_type IN ('mining_reward', 'referral_bonus')
    `, [userId]);

    res.json({
      success: true,
      data: {
        user: {
          firstName: user.first_name,
          lastName: user.last_name,
          email: user.email,
          referralCode: user.referral_code,
          walletAddress: user.wallet_address,
          isVerified: user.is_verified
        },
        mining: {
          totalSessions: miningStats.total_sessions || 0,
          totalEthMined: miningStats.total_eth_mined || 0,
          totalMiningTime: miningStats.total_mining_time || 0,
          avgEthPerSession: miningStats.avg_eth_per_session || 0,
          activeSession: activeSession || null
        },
        referrals: {
          totalReferrals: referralStats.total_referrals || 0,
          totalBonus: referralStats.total_bonus || 0
        },
        balance: {
          totalEth: balanceStats.total_balance || 0
        },
        recentTransactions: transactions
      }
    });

  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get user transactions
router.get('/transactions', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { page = 1, limit = 20, type } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT transaction_type, amount, currency, status, description, created_at
      FROM transactions 
      WHERE user_id = ?
    `;
    const params = [userId];

    if (type) {
      query += ' AND transaction_type = ?';
      params.push(type);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const transactions = await executeQuery(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM transactions WHERE user_id = ?';
    const countParams = [userId];
    if (type) {
      countQuery += ' AND transaction_type = ?';
      countParams.push(type);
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
    console.error('Transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get user referrals
router.get('/referrals', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    const referrals = await executeQuery(`
      SELECT 
        r.id,
        u.first_name,
        u.last_name,
        u.email,
        u.created_at as joined_at,
        r.bonus_amount,
        r.status
      FROM referrals r
      JOIN users u ON r.referred_id = u.id
      WHERE r.referrer_id = ?
      ORDER BY r.created_at DESC
    `, [userId]);

    res.json({
      success: true,
      data: referrals
    });

  } catch (error) {
    console.error('Referrals error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update wallet address
router.put('/wallet', authenticateToken, async (req, res) => {
  try {
    const { walletAddress } = req.body;
    const userId = req.user.userId;

    if (!walletAddress) {
      return res.status(400).json({
        success: false,
        message: 'Wallet address is required'
      });
    }

    await executeQuery(`
      UPDATE users SET wallet_address = ? WHERE id = ?
    `, [walletAddress, userId]);

    res.json({
      success: true,
      message: 'Wallet address updated successfully'
    });

  } catch (error) {
    console.error('Wallet update error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

export default router;
