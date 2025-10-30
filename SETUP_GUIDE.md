# ETH Mining Nexus - Complete Setup Guide

## Project Overview

This project consists of a React frontend and Node.js Express backend with MySQL database integration using XAMPP.

## Project Structure

```
Mine-the-future-frontend-main/
├── components/          # React frontend components
├── backend/            # Node.js Express backend
│   ├── config/         # Database configuration
│   ├── routes/         # API routes
│   ├── middleware/     # Authentication & error handling
│   ├── database/       # Database schema and migrations
│   ├── scripts/        # Database setup scripts
│   └── server.js       # Main server file
└── package.json        # Frontend dependencies
```

## Prerequisites

1. **Node.js** (v16 or higher) - [Download](https://nodejs.org/)
2. **XAMPP** - [Download](https://www.apachefriends.org/)
3. **Git** (optional) - [Download](https://git-scm.com/)

## Quick Start Guide

### 1. XAMPP Setup

1. Download and install XAMPP
2. Start XAMPP Control Panel
3. Start **Apache** and **MySQL** services
4. Open phpMyAdmin (http://localhost/phpmyadmin)
5. Create a new database named `eth_mining_nexus`

### 2. Backend Setup

```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Run database migration
npm run migrate

# Seed sample data (optional)
npm run seed

# Start development server
npm run dev
```

### 3. Frontend Setup

```bash
# Navigate to project root
cd ..

# Install frontend dependencies
npm install

# Start development server
npm run dev
```

## Detailed Setup Instructions

### Backend Configuration

1. **Environment Variables** (backend/.env):
```env
PORT=5000
NODE_ENV=development
DB_HOST=localhost
DB_PORT=3306
DB_NAME=eth_mining_nexus
DB_USER=root
DB_PASSWORD=
JWT_SECRET=eth-mining-nexus-super-secret-key-2024
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:5173
```

2. **Database Schema**: The migration script will create all necessary tables:
   - users
   - mining_sessions
   - transactions
   - referrals
   - admin_users
   - site_settings
   - events
   - support_tickets

### API Endpoints

#### Authentication
- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/login` - User login
- `GET /api/v1/auth/profile` - Get user profile
- `PUT /api/v1/auth/profile` - Update user profile

#### Mining Operations
- `POST /api/v1/mining/start` - Start mining session
- `POST /api/v1/mining/stop` - Stop mining session
- `GET /api/v1/mining/history` - Get mining history
- `GET /api/v1/mining/current` - Get current session
- `GET /api/v1/mining/stats` - Get mining statistics

#### User Management
- `GET /api/v1/users/dashboard` - Get user dashboard
- `GET /api/v1/users/transactions` - Get user transactions
- `GET /api/v1/users/referrals` - Get user referrals
- `PUT /api/v1/users/wallet` - Update wallet address

#### Admin Panel
- `POST /api/v1/admin/login` - Admin login
- `GET /api/v1/admin/dashboard` - Admin dashboard
- `GET /api/v1/admin/users` - Get all users
- `PUT /api/v1/admin/users/:id/status` - Update user status
- `GET /api/v1/admin/transactions` - Get all transactions
- `PUT /api/v1/admin/transactions/:id/status` - Update transaction status
- `GET /api/v1/admin/settings` - Get site settings
- `PUT /api/v1/admin/settings` - Update site settings

### Default Credentials

**Admin Account:**
- Username: `admin`
- Password: `admin123`
- Email: `admin@ethmining.com`

**Sample User Account:**
- Email: `john.doe@example.com`
- Password: `password123`

## Development Commands

### Backend Commands
```bash
npm run dev          # Start development server with auto-reload
npm start           # Start production server
npm run migrate     # Run database migration
npm run seed        # Seed sample data
```

### Frontend Commands
```bash
npm run dev         # Start development server
npm run build       # Build for production
npm run preview     # Preview production build
```

## Troubleshooting

### Common Issues

1. **Database Connection Failed**
   - Ensure XAMPP MySQL is running
   - Check database credentials in `.env`
   - Verify database `eth_mining_nexus` exists

2. **Port Already in Use**
   ```bash
   # Kill process using port 5000 (backend)
   npx kill-port 5000
   
   # Kill process using port 5173 (frontend)
   npx kill-port 5173
   ```

3. **Permission Issues (Windows)**
   ```powershell
   # Run PowerShell as Administrator
   Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
   ```

4. **Module Not Found Errors**
   ```bash
   # Clear npm cache and reinstall
   npm cache clean --force
   rm -rf node_modules package-lock.json
   npm install
   ```

### Database Issues

1. **Reset Database**
   ```sql
   -- In phpMyAdmin, drop the database
   DROP DATABASE eth_mining_nexus;
   
   -- Recreate and run migration
   CREATE DATABASE eth_mining_nexus;
   ```

2. **Manual Database Setup**
   - Open phpMyAdmin
   - Select `eth_mining_nexus` database
   - Go to SQL tab
   - Copy contents from `backend/database/schema.sql`
   - Execute the SQL

## Production Deployment

### Backend Deployment

1. **Environment Setup**
   ```env
   NODE_ENV=production
   PORT=5000
   DB_HOST=your-production-db-host
   DB_USER=your-production-db-user
   DB_PASSWORD=your-secure-password
   JWT_SECRET=your-super-secure-jwt-secret
   ```

2. **Process Management**
   ```bash
   # Install PM2 globally
   npm install -g pm2
   
   # Start with PM2
   pm2 start server.js --name "eth-mining-api"
   
   # Save PM2 configuration
   pm2 save
   pm2 startup
   ```

### Frontend Deployment

1. **Build for Production**
   ```bash
   npm run build
   ```

2. **Deploy to Static Hosting**
   - Upload `dist` folder to your hosting provider
   - Configure server to serve `index.html` for all routes

## Security Considerations

1. **Change Default Passwords**
   - Update admin password
   - Use strong JWT secrets
   - Secure database credentials

2. **Environment Variables**
   - Never commit `.env` files
   - Use different secrets for production
   - Enable HTTPS in production

3. **Database Security**
   - Use strong database passwords
   - Limit database user permissions
   - Enable SSL for database connections

## Support

For issues and questions:
1. Check the troubleshooting section above
2. Review console logs for error messages
3. Ensure all prerequisites are installed correctly
4. Verify XAMPP services are running

## License

This project is licensed under the MIT License.
