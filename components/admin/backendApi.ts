// Backend API service for admin user management
const API_BASE_URL = 'http://localhost:5000/api/v1';

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: any[];
}

interface BackendUser {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  country?: string;
  wallet_address?: string;
  referral_code: string;
  referred_by?: string;
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface BackendUserStats {
  totalSessions: number;
  totalEthMined: number;
  totalMiningTime: number;
  totalReferrals: number;
}

interface BackendUserWithStats extends BackendUser {
  stats: BackendUserStats;
}

class BackendApiService {
  private token: string | null = null;

  // Set authentication token
  setAuthToken(token: string) {
    this.token = token;
  }

  // Get headers for API requests
  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    return headers;
  }

  // Handle API response
  private async handleResponse<T>(response: Response): Promise<T> {
    const data: ApiResponse<T> = await response.json();

    if (!response.ok) {
      throw new Error(data.message || `HTTP error! status: ${response.status}`);
    }

    if (!data.success) {
      throw new Error(data.message || 'API request failed');
    }

    return data.data as T;
  }

  // Admin login
  async adminLogin(username: string, password: string): Promise<{ token: string; admin: any }> {
    const response = await fetch(`${API_BASE_URL}/admin/login`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ username, password }),
    });

    const result = await this.handleResponse<{ token: string; admin: any }>(response);
    this.setAuthToken(result.token);
    return result;
  }

  // Get all users with pagination and search
  async getUsers(page: number = 1, limit: number = 20, search?: string): Promise<{
    users: BackendUser[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      pages: number;
    };
  }> {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    });

    if (search) {
      params.append('search', search);
    }

    const response = await fetch(`${API_BASE_URL}/admin/users?${params}`, {
      method: 'GET',
      headers: this.getHeaders(),
    });

    return this.handleResponse(response);
  }

  // Get user details with stats
  async getUserDetails(userId: number): Promise<BackendUserWithStats> {
    const response = await fetch(`${API_BASE_URL}/admin/users/${userId}`, {
      method: 'GET',
      headers: this.getHeaders(),
    });

    return this.handleResponse(response);
  }

  // Update user status
  async updateUserStatus(userId: number, isActive: boolean): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/admin/users/${userId}/status`, {
      method: 'PUT',
      headers: this.getHeaders(),
      body: JSON.stringify({ isActive }),
    });

    await this.handleResponse(response);
  }

  // Get admin dashboard data
  async getDashboardData(): Promise<{
    users: any;
    mining: any;
    transactions: any;
    referrals: any;
  }> {
    const response = await fetch(`${API_BASE_URL}/admin/dashboard`, {
      method: 'GET',
      headers: this.getHeaders(),
    });

    return this.handleResponse(response);
  }

  // Get all transactions
  async getTransactions(page: number = 1, limit: number = 20, type?: string, status?: string): Promise<{
    transactions: any[];
    pagination: any;
  }> {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    });

    if (type) params.append('type', type);
    if (status) params.append('status', status);

    const response = await fetch(`${API_BASE_URL}/admin/transactions?${params}`, {
      method: 'GET',
      headers: this.getHeaders(),
    });

    return this.handleResponse(response);
  }

  // Update transaction status
  async updateTransactionStatus(transactionId: number, status: string, transactionHash?: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/admin/transactions/${transactionId}/status`, {
      method: 'PUT',
      headers: this.getHeaders(),
      body: JSON.stringify({ status, transactionHash }),
    });

    await this.handleResponse(response);
  }

  // Get site settings
  async getSiteSettings(): Promise<Record<string, any>> {
    const response = await fetch(`${API_BASE_URL}/admin/settings`, {
      method: 'GET',
      headers: this.getHeaders(),
    });

    return this.handleResponse(response);
  }

  // Update site settings
  async updateSiteSettings(settings: Record<string, any>): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/admin/settings`, {
      method: 'PUT',
      headers: this.getHeaders(),
      body: JSON.stringify({ settings }),
    });

    await this.handleResponse(response);
  }

  // Health check
  async healthCheck(): Promise<{ status: string; timestamp: string; uptime: number }> {
    const response = await fetch(`${API_BASE_URL.replace('/api/v1', '')}/health`, {
      method: 'GET',
    });

    return this.handleResponse(response);
  }
}

// Create singleton instance
export const backendApi = new BackendApiService();

// Helper function to transform backend user to frontend AdminUser format
export const transformBackendUserToAdminUser = (backendUser: BackendUserWithStats): any => {
  return {
    id: backendUser.id.toString(),
    walletAddress: backendUser.wallet_address || 'N/A',
    walletName: 'MetaMask', // Default, could be determined from wallet_address format
    referralCode: backendUser.referral_code,
    usdtDepositAddress: 'N/A', // Not in backend schema yet
    usdcDepositAddress: 'N/A', // Not in backend schema yet
    ipAddress: 'N/A', // Not tracked in backend yet
    location: backendUser.country || 'Unknown',
    joinDate: backendUser.created_at,
    lastActive: backendUser.updated_at,
    status: backendUser.is_active ? 'Active' : 'Suspended',
    ethBalance: backendUser.stats?.totalEthMined || 0,
    walletBalance: { usdt: 0, usdc: 0 }, // Not tracked in backend yet
    usdtAllowance: 0, // Not tracked in backend yet
    usdcAllowance: 0, // Not tracked in backend yet
    totalDeposits: 0, // Not tracked in backend yet
    invitationParent: backendUser.referred_by || null,
    referrals: backendUser.stats?.totalReferrals || 0,
    // Additional backend fields
    email: backendUser.email,
    firstName: backendUser.first_name,
    lastName: backendUser.last_name,
    phone: backendUser.phone,
    country: backendUser.country,
    isVerified: backendUser.is_verified,
    createdAt: backendUser.created_at,
    updatedAt: backendUser.updated_at,
  };
};

export default backendApi;
