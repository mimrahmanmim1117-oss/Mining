import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { backendApi } from './backendApi';

interface AdminAuthContextType {
  isAuthenticated: boolean;
  admin: any | null;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  loading: boolean;
  error: string | null;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

export const useAdminAuth = () => {
  const context = useContext(AdminAuthContext);
  if (context === undefined) {
    throw new Error('useAdminAuth must be used within an AdminAuthProvider');
  }
  return context;
};

interface AdminAuthProviderProps {
  children: ReactNode;
}

export const AdminAuthProvider: React.FC<AdminAuthProviderProps> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [admin, setAdmin] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Check for existing authentication on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        // Try to make an authenticated request to check if token is valid
        await backendApi.healthCheck();
        // If we have a token in localStorage, try to validate it
        const token = localStorage.getItem('admin_token');
        if (token) {
          backendApi.setAuthToken(token);
          // Try to get dashboard data to validate token
          await backendApi.getDashboardData();
          setIsAuthenticated(true);
        }
      } catch (err) {
        // Token is invalid or expired
        localStorage.removeItem('admin_token');
        backendApi.setAuthToken('');
        setIsAuthenticated(false);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  const login = async (username: string, password: string): Promise<boolean> => {
    setLoading(true);
    setError(null);

    try {
      const result = await backendApi.adminLogin(username, password);
      
      // Store token in localStorage
      localStorage.setItem('admin_token', result.token);
      backendApi.setAuthToken(result.token);
      
      setAdmin(result.admin);
      setIsAuthenticated(true);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('admin_token');
    backendApi.setAuthToken('');
    setAdmin(null);
    setIsAuthenticated(false);
    setError(null);
  };

  const value: AdminAuthContextType = {
    isAuthenticated,
    admin,
    login,
    logout,
    loading,
    error,
  };

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
};

// Hook for real-time data fetching
export const useRealtimeData = <T>(
  fetchFunction: () => Promise<T>,
  interval: number = 30000, // 30 seconds default
  dependencies: any[] = []
) => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setError(null);
      const result = await fetchFunction();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch data');
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, dependencies);

  useEffect(() => {
    const intervalId = setInterval(fetchData, interval);
    return () => clearInterval(intervalId);
  }, [interval, ...dependencies]);

  return { data, loading, error, refetch: fetchData };
};

export default AdminAuthProvider;
