import { executeQuery } from '../config/database.js';
import bcrypt from 'bcryptjs';

const seed = async () => {
  try {
    console.log('🌱 Starting database seeding...');
    
    // Create sample users
    const sampleUsers = [
      {
        email: 'john.doe@example.com',
        password: await bcrypt.hash('password123', 10),
        first_name: 'John',
        last_name: 'Doe',
        phone: '+1234567890',
        country: 'United States',
        wallet_address: '0x742d35Cc6634C0532925a3b8D4C9db96C4b4d8b6',
        referral_code: 'JOHN001',
        is_verified: true
      },
      {
        email: 'jane.smith@example.com',
        password: await bcrypt.hash('password123', 10),
        first_name: 'Jane',
        last_name: 'Smith',
        phone: '+1234567891',
        country: 'Canada',
        wallet_address: '0x8ba1f109551bD432803012645Hac136c',
        referral_code: 'JANE002',
        referred_by: 'JOHN001',
        is_verified: true
      }
    ];
    
    for (const user of sampleUsers) {
      await executeQuery(`
        INSERT INTO users (email, password_hash, first_name, last_name, phone, country, wallet_address, referral_code, referred_by, is_verified)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE email=email
      `, [
        user.email, user.password, user.first_name, user.last_name,
        user.phone, user.country, user.wallet_address, user.referral_code,
        user.referred_by || null, user.is_verified
      ]);
    }
    
    // Create sample mining sessions
    await executeQuery(`
      INSERT INTO mining_sessions (user_id, session_type, duration_minutes, eth_mined, status)
      SELECT u.id, 'free', 60, 0.001, 'completed'
      FROM users u WHERE u.email = 'john.doe@example.com'
      LIMIT 1
    `);
    
    await executeQuery(`
      INSERT INTO mining_sessions (user_id, session_type, duration_minutes, eth_mined, status)
      SELECT u.id, 'premium', 120, 0.005, 'active'
      FROM users u WHERE u.email = 'jane.smith@example.com'
      LIMIT 1
    `);
    
    // Create sample transactions
    await executeQuery(`
      INSERT INTO transactions (user_id, transaction_type, amount, status, description)
      SELECT u.id, 'mining_reward', 0.001, 'completed', 'Mining reward from free session'
      FROM users u WHERE u.email = 'john.doe@example.com'
      LIMIT 1
    `);
    
    await executeQuery(`
      INSERT INTO transactions (user_id, transaction_type, amount, status, description)
      SELECT u.id, 'referral_bonus', 0.01, 'completed', 'Referral bonus for inviting Jane Smith'
      FROM users u WHERE u.email = 'john.doe@example.com'
      LIMIT 1
    `);
    
    // Create sample events
    await executeQuery(`
      INSERT INTO events (title, description, event_type, start_date, end_date, is_active)
      VALUES 
      ('Double Mining Rewards', 'Get 2x mining rewards for the next 24 hours!', 'mining_boost', NOW(), DATE_ADD(NOW(), INTERVAL 1 DAY), true),
      ('New User Bonus', 'New users get 0.01 ETH bonus on registration', 'bonus', NOW(), DATE_ADD(NOW(), INTERVAL 7 DAY), true)
    `);
    
    console.log('🎉 Database seeding completed successfully!');
    console.log('📊 Sample data created:');
    console.log('   - 2 sample users');
    console.log('   - 2 mining sessions');
    console.log('   - 2 transactions');
    console.log('   - 2 events');
    
  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
    process.exit(1);
  }
};

// Run seeding if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  seed();
}

export default seed;
