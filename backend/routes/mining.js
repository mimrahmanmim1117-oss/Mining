import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { executeQuery } from '../config/database.js';

const router = express.Router();

// Start mining session
router.post('/start', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { sessionType = 'free' } = req.body;

    // Check if user has an active session
    const [activeSession] = await executeQuery(`
      SELECT id FROM mining_sessions 
      WHERE user_id = ? AND status = 'active'
    `, [userId]);

    if (activeSession) {
      return res.status(400).json({
        success: false,
        message: 'You already have an active mining session'
      });
    }

    // Create new mining session
    const result = await executeQuery(`
      INSERT INTO mining_sessions (user_id, session_type, start_time, status)
      VALUES (?, ?, NOW(), 'active')
    `, [userId, sessionType]);

    const sessionId = result.insertId;

    res.json({
      success: true,
      message: 'Mining session started successfully',
      data: {
        sessionId,
        sessionType,
        startTime: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Start mining error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Stop mining session
router.post('/stop', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    // Find active session
    const [activeSession] = await executeQuery(`
      SELECT id, start_time, session_type FROM mining_sessions 
      WHERE user_id = ? AND status = 'active'
      ORDER BY start_time DESC
      LIMIT 1
    `, [userId]);

    if (!activeSession) {
      return res.status(400).json({
        success: false,
        message: 'No active mining session found'
      });
    }

    // Calculate session duration and ETH mined
    const startTime = new Date(activeSession.start_time);
    const endTime = new Date();
    const durationMinutes = Math.floor((endTime - startTime) / (1000 * 60));

    // Calculate ETH mined based on session type and duration
    const miningRates = {
      free: 0.0001,      // 0.0001 ETH per minute
      premium: 0.0005,   // 0.0005 ETH per minute
      vip: 0.001         // 0.001 ETH per minute
    };

    const ethMined = durationMinutes * miningRates[activeSession.session_type];

    // Update mining session
    await executeQuery(`
      UPDATE mining_sessions 
      SET end_time = NOW(), duration_minutes = ?, eth_mined = ?, status = 'completed'
      WHERE id = ?
    `, [durationMinutes, ethMined, activeSession.id]);

    // Create transaction record
    await executeQuery(`
      INSERT INTO transactions (user_id, transaction_type, amount, status, description)
      VALUES (?, 'mining_reward', ?, 'completed', ?)
    `, [
      userId, 
      ethMined, 
      `Mining reward from ${activeSession.session_type} session (${durationMinutes} minutes)`
    ]);

    res.json({
      success: true,
      message: 'Mining session completed successfully',
      data: {
        sessionId: activeSession.id,
        durationMinutes,
        ethMined,
        sessionType: activeSession.session_type
      }
    });

  } catch (error) {
    console.error('Stop mining error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get mining history
router.get('/history', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const sessions = await executeQuery(`
      SELECT id, session_type, start_time, end_time, duration_minutes, eth_mined, status
      FROM mining_sessions 
      WHERE user_id = ?
      ORDER BY start_time DESC
      LIMIT ? OFFSET ?
    `, [userId, parseInt(limit), parseInt(offset)]);

    // Get total count
    const [countResult] = await executeQuery(`
      SELECT COUNT(*) as total FROM mining_sessions WHERE user_id = ?
    `, [userId]);

    res.json({
      success: true,
      data: {
        sessions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult.total,
          pages: Math.ceil(countResult.total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Mining history error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get current mining session
router.get('/current', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    const [activeSession] = await executeQuery(`
      SELECT id, session_type, start_time, duration_minutes, eth_mined, status
      FROM mining_sessions 
      WHERE user_id = ? AND status = 'active'
      ORDER BY start_time DESC
      LIMIT 1
    `, [userId]);

    if (!activeSession) {
      return res.json({
        success: true,
        data: null,
        message: 'No active mining session'
      });
    }

    // Calculate current ETH mined
    const startTime = new Date(activeSession.start_time);
    const currentTime = new Date();
    const elapsedMinutes = Math.floor((currentTime - startTime) / (1000 * 60));

    const miningRates = {
      free: 0.0001,
      premium: 0.0005,
      vip: 0.001
    };

    const currentEthMined = elapsedMinutes * miningRates[activeSession.session_type];

    res.json({
      success: true,
      data: {
        ...activeSession,
        elapsedMinutes,
        currentEthMined
      }
    });

  } catch (error) {
    console.error('Current session error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get mining statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    const [stats] = await executeQuery(`
      SELECT 
        COUNT(*) as total_sessions,
        SUM(eth_mined) as total_eth_mined,
        SUM(duration_minutes) as total_mining_time,
        AVG(eth_mined) as avg_eth_per_session,
        MAX(eth_mined) as max_eth_session,
        COUNT(CASE WHEN session_type = 'free' THEN 1 END) as free_sessions,
        COUNT(CASE WHEN session_type = 'premium' THEN 1 END) as premium_sessions,
        COUNT(CASE WHEN session_type = 'vip' THEN 1 END) as vip_sessions
      FROM mining_sessions 
      WHERE user_id = ? AND status = 'completed'
    `, [userId]);

    res.json({
      success: true,
      data: stats
    });

  } catch (error) {
    console.error('Mining stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

export default router;
