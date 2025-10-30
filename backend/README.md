# ETH Mining Nexus - Backend Setup Guide

## Prerequisites

1. **Node.js** (v16 or higher)
2. **XAMPP** with MySQL
3. **Git** (optional)

## Installation Steps

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. XAMPP Setup

1. Start XAMPP Control Panel
2. Start **Apache** and **MySQL** services
3. Open phpMyAdmin (http://localhost/phpmyadmin)
4. Create a new database named `eth_mining_nexus`

### 3. Database Setup

#### Option A: Using Migration Script (Recommended)
```bash
npm run migrate
```

#### Option B: Manual Setup
1. Open phpMyAdmin
2. Select the `eth_mining_nexus` database
3. Go to SQL tab
4. Copy and paste the contents of `database/schema.sql`
5. Click "Go" to execute

### 4. Environment Configuration

1. Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

2. Update the `.env` file with your settings:
```env
# Database Configuration (XAMPP MySQL)
DB_HOST=localhost
DB_PORT=3306
DB_NAME=eth_mining_nexus
DB_USER=root
DB_PASSWORD=

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d

# Server Configuration
PORT=5000
NODE_ENV=development
```

### 5. Seed Sample Data (Optional)

```bash
npm run seed
```

### 6. Start the Server

#### Development Mode (with auto-restart)
```bash
npm run dev
```

#### Production Mode
```bash
npm start
```

## API Endpoints

### Authentication
- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/login` - User login
- `GET /api/v1/auth/profile` - Get user profile
- `PUT /api/v1/auth/profile` - Update user profile

### User Management
- `GET /api/v1/users/dashboard` - Get user dashboard
- `GET /api/v1/users/transactions` - Get user transactions
- `GET /api/v1/users/referrals` - Get user referrals
- `PUT /api/v1/users/wallet` - Update wallet address

### Mining
- `POST /api/v1/mining/start` - Start mining session
- `POST /api/v1/mining/stop` - Stop mining session
- `GET /api/v1/mining/history` - Get mining history
- `GET /api/v1/mining/current` - Get current session
- `GET /api/v1/mining/stats` - Get mining statistics

### Admin
- `POST /api/v1/admin/login` - Admin login
- `GET /api/v1/admin/dashboard` - Admin dashboard
- `GET /api/v1/admin/users` - Get all users
- `PUT /api/v1/admin/users/:id/status` - Update user status
- `GET /api/v1/admin/transactions` - Get all transactions
- `PUT /api/v1/admin/transactions/:id/status` - Update transaction status
- `GET /api/v1/admin/settings` - Get site settings
- `PUT /api/v1/admin/settings` - Update site settings

## Default Admin Credentials

- **Username:** admin
- **Password:** admin123
- **Email:** admin@ethmining.com

## Database Schema

The database includes the following tables:
- `users` - User accounts and profiles
- `mining_sessions` - Mining session records
- `transactions` - All financial transactions
- `referrals` - Referral system tracking
- `admin_users` - Admin user accounts
- `site_settings` - Application settings
- `events` - Site events and announcements
- `support_tickets` - Customer support system

## Troubleshooting

### Database Connection Issues
1. Ensure XAMPP MySQL is running
2. Check database credentials in `.env`
3. Verify database `eth_mining_nexus` exists
4. Check MySQL port (default: 3306)

### Port Already in Use
```bash
# Kill process using port 5000
npx kill-port 5000
```

### Permission Issues
```bash
# On Windows (PowerShell as Administrator)
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

## Development Tips

1. **Hot Reload:** Use `npm run dev` for development with auto-restart
2. **Database Reset:** Drop and recreate database, then run `npm run migrate`
3. **Logs:** Check console output for detailed error messages
4. **API Testing:** Use Postman or similar tool to test endpoints

## Production Deployment

1. Set `NODE_ENV=production` in `.env`
2. Use a strong JWT secret
3. Configure proper database credentials
4. Set up SSL certificates
5. Use PM2 for process management

```bash
# Install PM2 globally
npm install -g pm2

# Start with PM2
pm2 start server.js --name "eth-mining-api"
```
