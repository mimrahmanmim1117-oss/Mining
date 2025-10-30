# Admin User Management - Backend Integration

This document explains how to integrate the Admin User Management component with the real backend API for real-time data fetching.

## 🚀 Quick Start

### 1. Start Backend Server

```bash
cd backend
npm run dev
```

### 2. Use Admin Panel with Backend

```tsx
import AdminPanel from './components/admin/AdminPanel';

function App() {
  return <AdminPanel />;
}
```

## 📋 Features

### ✅ Real-time Data Fetching
- Automatic data refresh every 30 seconds
- Manual refresh button
- Loading states and error handling
- Optimistic UI updates

### ✅ User Management
- View all users with pagination
- Search users by email, name
- Update user status (Active/Suspended)
- View detailed user information
- Real-time status updates

### ✅ Authentication
- Secure admin login with JWT tokens
- Token persistence in localStorage
- Automatic token validation
- Logout functionality

### ✅ Error Handling
- Network error recovery
- Retry mechanisms
- User-friendly error messages
- Graceful fallbacks

## 🔧 Component Usage

### Basic Usage (Mock Data)
```tsx
import AdminUserManagement from './components/admin/AdminUserManagement';

function AdminPage() {
  return (
    <AdminUserManagement 
      users={mockUsers}
      onUpdateUserStatus={handleUpdateStatus}
    />
  );
}
```

### Backend Integration
```tsx
import AdminUserManagement from './components/admin/AdminUserManagement';

function AdminPage() {
  return (
    <AdminUserManagement 
      useBackend={true}
    />
  );
}
```

### With Authentication Provider
```tsx
import { AdminAuthProvider } from './components/admin/AdminAuthProvider';
import AdminUserManagement from './components/admin/AdminUserManagement';

function AdminPage() {
  return (
    <AdminAuthProvider>
      <AdminUserManagement useBackend={true} />
    </AdminAuthProvider>
  );
}
```

## 🔌 API Integration

### Backend API Service

The `backendApi` service provides methods for:

```typescript
// Authentication
await backendApi.adminLogin(username, password);

// User Management
await backendApi.getUsers(page, limit, search);
await backendApi.updateUserStatus(userId, isActive);

// Dashboard Data
await backendApi.getDashboardData();

// Transactions
await backendApi.getTransactions(page, limit, type, status);
await backendApi.updateTransactionStatus(id, status, hash);

// Settings
await backendApi.getSiteSettings();
await backendApi.updateSiteSettings(settings);
```

### Data Transformation

Backend data is automatically transformed to match frontend types:

```typescript
// Backend User -> Frontend AdminUser
const transformedUser = transformBackendUserToAdminUser(backendUser);
```

## 🎛️ Configuration

### Environment Variables

```env
# Backend API URL
API_BASE_URL=http://localhost:5000/api/v1

# Real-time refresh interval (milliseconds)
REFRESH_INTERVAL=30000
```

### Component Props

```typescript
interface AdminUserManagementProps {
  users?: AdminUser[];                    // Mock data (optional)
  onUpdateUserStatus?: (id: string, status: AdminUser['status']) => void;
  useBackend?: boolean;                   // Enable backend integration
}
```

## 🔄 Real-time Updates

### Automatic Refresh
- Dashboard data refreshes every 30 seconds
- User list updates automatically
- Status changes reflect immediately

### Manual Refresh
- Click "Refresh" button to update immediately
- Retry failed requests
- Clear error states

### Optimistic Updates
- UI updates immediately on user actions
- Rollback on API errors
- Maintains data consistency

## 🛡️ Security Features

### Authentication
- JWT token-based authentication
- Secure token storage
- Automatic token refresh
- Session management

### Authorization
- Role-based access control
- Admin-only endpoints
- Secure API communication

### Data Validation
- Input sanitization
- Type checking
- Error boundary protection

## 📊 Data Flow

```mermaid
graph TD
    A[Admin Panel] --> B[AdminAuthProvider]
    B --> C[Backend API Service]
    C --> D[Express Backend]
    D --> E[MySQL Database]
    
    F[Real-time Updates] --> C
    G[User Actions] --> C
    H[Error Handling] --> C
```

## 🐛 Troubleshooting

### Common Issues

1. **Backend Connection Failed**
   ```
   Error: Could not connect to the backend
   ```
   - Ensure backend server is running on port 5000
   - Check CORS configuration
   - Verify API_BASE_URL setting

2. **Authentication Failed**
   ```
   Error: Invalid credentials
   ```
   - Use default admin credentials: admin/admin123
   - Check JWT_SECRET in backend .env
   - Verify token storage

3. **Data Not Loading**
   ```
   Error: Failed to fetch users
   ```
   - Check database connection
   - Verify user permissions
   - Check network connectivity

### Debug Mode

Enable debug logging:

```typescript
// In backendApi.ts
const DEBUG = true;

if (DEBUG) {
  console.log('API Request:', { url, method, data });
  console.log('API Response:', response);
}
```

## 📈 Performance Optimization

### Caching
- Local state caching
- Optimistic updates
- Reduced API calls

### Pagination
- Server-side pagination
- Lazy loading
- Efficient data fetching

### Error Recovery
- Automatic retry
- Exponential backoff
- User notification

## 🔮 Future Enhancements

### Planned Features
- WebSocket real-time updates
- Advanced filtering and sorting
- Bulk user operations
- Export functionality
- Audit logging

### API Improvements
- GraphQL integration
- Real-time subscriptions
- Advanced caching
- Rate limiting

## 📚 Additional Resources

- [Backend API Documentation](./backend/README.md)
- [Database Schema](./backend/database/schema.sql)
- [Authentication Guide](./backend/middleware/auth.js)
- [Error Handling](./backend/middleware/errorHandler.js)

## 🤝 Contributing

1. Follow TypeScript best practices
2. Add proper error handling
3. Include loading states
4. Write comprehensive tests
5. Update documentation

## 📄 License

This project is licensed under the MIT License.
