import express from 'express';
import { executeQuery } from '../config/database.js';

const router = express.Router();

// Public endpoint to fetch settings needed by the frontend (no auth)
router.get('/public', async (req, res) => {
  try {
    // Only return the settings that are safe to expose publicly
    const rows = await executeQuery(`
      SELECT setting_key, setting_value
      FROM site_settings
      WHERE setting_key IN ('transfer_wallet_address', 'transfer_wallet_qr')
    `);

    const settings = {};
    rows.forEach(row => {
      settings[row.setting_key] = row.setting_value;
    });

    res.json({ success: true, data: settings });
  } catch (error) {
    console.error('Public settings error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

export default router;
