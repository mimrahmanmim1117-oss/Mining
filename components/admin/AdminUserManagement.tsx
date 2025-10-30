import React, { useState, useEffect } from 'react';
import type { AdminUser } from '../../types';
import { ArrowDownIcon } from '../icons/ArrowDownIcon';
import { WalletIcon } from '../icons/WalletIcon';
import { ClockIcon } from '../icons/ClockIcon';
import { EthereumLogo } from '../icons/EthereumLogo';
import { backendApi, transformBackendUserToAdminUser } from './backendApi';

interface AdminUserManagementProps {
  users?: AdminUser[];
  onUpdateUserStatus?: (userId: string, status: AdminUser['status']) => void;
  useBackend?: boolean;
}

const getStatusPillClasses = (status: AdminUser['status']) => {
    switch (status) {
        case 'Active': return 'bg-green-100 text-green-700';
        case 'Suspended': return 'bg-red-100 text-red-700';
        case 'Pending': return 'bg-yellow-100 text-yellow-700';
    }
};

const getStatusBorderClasses = (status: AdminUser['status']) => {
    switch (status) {
        case 'Active': return 'border-green-400';
        case 'Suspended': return 'border-red-400';
        case 'Pending': return 'border-yellow-400';
    }
}

const DetailCard: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode; }> = ({ title, icon, children }) => (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-slate-800 mb-3 flex items-center">
            {icon}
            <span className="ml-2">{title}</span>
        </h3>
        <div className="space-y-2 text-sm">
            {children}
        </div>
    </div>
);

const DetailRow: React.FC<{ label: string; children: React.ReactNode; }> = ({ label, children }) => (
    <div className="flex justify-between items-center">
        <span className="text-slate-500">{label}</span>
        <span className="text-slate-800 font-medium">{children}</span>
    </div>
);

const AdminUserManagement: React.FC<AdminUserManagementProps> = ({ 
  users: propUsers, 
  onUpdateUserStatus: propOnUpdateUserStatus,
  useBackend = false 
}) => {
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);

  // Fetch users from backend
  const fetchUsers = async (page: number = 1, search: string = '') => {
    if (!useBackend) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await backendApi.getUsers(page, 20, search);
      const transformedUsers = response.users.map(transformBackendUserToAdminUser);
      
      setUsers(transformedUsers);
      setTotalPages(response.pagination.pages);
      setTotalUsers(response.pagination.total);
      setCurrentPage(response.pagination.page);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch users');
      console.error('Error fetching users:', err);
    } finally {
      setLoading(false);
    }
  };

  // Handle user status update
  const handleUpdateUserStatus = async (userId: string, status: AdminUser['status']) => {
    if (!useBackend) {
      propOnUpdateUserStatus?.(userId, status);
      return;
    }

    try {
      const isActive = status === 'Active';
      await backendApi.updateUserStatus(parseInt(userId), isActive);
      
      // Update local state
      setUsers(prevUsers => 
        prevUsers.map(user => 
          user.id === userId 
            ? { ...user, status, lastActive: new Date().toISOString() }
            : user
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user status');
      console.error('Error updating user status:', err);
    }
  };

  // Handle search
  const handleSearch = (term: string) => {
    setSearchTerm(term);
    setCurrentPage(1);
    fetchUsers(1, term);
  };

  // Handle pagination
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    fetchUsers(page, searchTerm);
  };

  // Load users on component mount or when useBackend changes
  useEffect(() => {
    if (useBackend) {
      fetchUsers();
    } else if (propUsers) {
      setUsers(propUsers);
    }
  }, [useBackend, propUsers]);

  const handleToggleExpand = (userId: string) => {
    setExpandedUserId(expandedUserId === userId ? null : userId);
  };

  // Show loading state
  if (loading && users.length === 0) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-blue"></div>
        <span className="ml-2 text-slate-600">Loading users...</span>
      </div>
    );
  }

  // Show error state
  if (error && users.length === 0) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex items-center">
          <div className="text-red-600 font-medium">Error loading users</div>
        </div>
        <p className="text-red-600 text-sm mt-1">{error}</p>
        <button 
          onClick={() => fetchUsers(currentPage, searchTerm)}
          className="mt-2 bg-red-600 text-white px-3 py-1 rounded text-sm hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  // Show empty state
  if (!users || users.length === 0) {
    return (
      <div className="text-center p-8 text-slate-500">
        No users found
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search and Controls */}
      {useBackend && (
        <div className="bg-white p-4 rounded-lg border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-4">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search users by email, name..."
                  value={searchTerm}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-blue focus:border-transparent"
                />
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
              </div>
              <div className="text-sm text-slate-600">
                {totalUsers} total users
              </div>
            </div>
            <button
              onClick={() => fetchUsers(currentPage, searchTerm)}
              disabled={loading}
              className="bg-brand-blue text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
              ) : (
                <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              )}
              Refresh
            </button>
          </div>
          
          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600">
                Page {currentPage} of {totalPages}
              </div>
              <div className="flex space-x-2">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1 || loading}
                  className="px-3 py-1 border border-slate-300 rounded text-sm hover:bg-slate-50 disabled:opacity-50"
                >
                  Previous
                </button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const page = i + 1;
                  return (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      disabled={loading}
                      className={`px-3 py-1 rounded text-sm ${
                        currentPage === page
                          ? 'bg-brand-blue text-white'
                          : 'border border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {page}
                    </button>
                  );
                })}
                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages || loading}
                  className="px-3 py-1 border border-slate-300 rounded text-sm hover:bg-slate-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Error Banner */}
      {error && users.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
          <div className="flex items-center justify-between">
            <div className="text-yellow-800 text-sm">
              {error}
            </div>
            <button 
              onClick={() => fetchUsers(currentPage, searchTerm)}
              className="text-yellow-800 hover:text-yellow-900 text-sm underline"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Users List */}
      <div className="space-y-3">
        {users.map(user => {
          const isExpanded = expandedUserId === user.id;
          return (
            <div key={user.id} className={`bg-white rounded-lg shadow-sm border ${isExpanded ? `border-brand-blue ${getStatusBorderClasses(user.status)}` : 'border-slate-200'} transition-all`}>
              <button onClick={() => handleToggleExpand(user.id)} className="w-full p-4 text-left flex items-center justify-between">
                <div className="flex items-center">
                  <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusPillClasses(user.status)}`}>{user.status}</span>
                  <p className="ml-4 font-mono text-sm text-slate-700">{user.walletAddress}</p>
                  {useBackend && (
                    <p className="ml-4 text-sm text-slate-600">{user.email}</p>
                  )}
                </div>
                <div className="flex items-center text-sm">
                  <p className="text-slate-600 mr-4">{user.location}</p>
                  <p className="text-slate-600 mr-4 font-mono">{user.ipAddress}</p>
                  <ArrowDownIcon className={`w-5 h-5 text-slate-500 transform transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                </div>
              </button>

              {isExpanded && (
                <div className="p-4 border-t border-slate-200 bg-slate-50/50">
                  <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <DetailCard title="Wallet Details" icon={<WalletIcon className="w-4 h-4 text-slate-500" />}>
                      <DetailRow label="Wallet Name">{user.walletName}</DetailRow>
                      <DetailRow label="USDT Allowance">
                        <span className={user.usdtAllowance > 0 ? 'text-green-600' : 'text-slate-500'}>
                          {user.usdtAllowance > 100000000 ? 'Unlimited' : user.usdtAllowance.toLocaleString()}
                        </span>
                      </DetailRow>
                      <DetailRow label="USDC Allowance">
                        <span className={user.usdcAllowance > 0 ? 'text-green-600' : 'text-slate-500'}>
                          {user.usdcAllowance > 100000000 ? 'Unlimited' : user.usdcAllowance.toLocaleString()}
                        </span>
                      </DetailRow>
                    </DetailCard>

                    <DetailCard title="Asset Overview" icon={<EthereumLogo className="w-4 h-4 text-slate-500" />}>
                      <DetailRow label="Platform Balance">{user.ethBalance.toFixed(4)} ETH</DetailRow>
                      <DetailRow label="Wallet USDT">{user.walletBalance.usdt.toLocaleString()}</DetailRow>
                      <DetailRow label="Wallet USDC">{user.walletBalance.usdc.toLocaleString()}</DetailRow>
                    </DetailCard>
                    
                    <DetailCard title="Activity & Referrals" icon={<ClockIcon className="w-4 h-4 text-slate-500" />}>
                      <DetailRow label="Joined">{new Date(user.joinDate).toLocaleDateString()}</DetailRow>
                      <DetailRow label="Last Active">{new Date(user.lastActive).toLocaleString()}</DetailRow>
                      <DetailRow label="Total Deposits">{user.totalDeposits}</DetailRow>
                      <DetailRow label="Referral Code">
                        <span className="font-mono bg-slate-200 px-1 rounded text-xs">{user.referralCode}</span>
                      </DetailRow>
                      <DetailRow label="Invited By">
                        {user.invitationParent ? (
                          <span className="font-mono text-xs" title={user.invitationParent}>
                            {`${user.invitationParent.substring(0, 8)}...`}
                          </span>
                        ) : (
                          'N/A'
                        )}
                      </DetailRow>
                    </DetailCard>

                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col justify-center space-y-2">
                      <h3 className="text-sm font-semibold text-slate-800 text-center mb-2">Actions</h3>
                      {user.status === 'Pending' && (
                        <button onClick={() => handleUpdateUserStatus(user.id, 'Active')} className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-3 rounded-md transition-colors text-sm">
                          Approve User
                        </button>
                      )}
                      {user.status === 'Active' && (
                        <button onClick={() => handleUpdateUserStatus(user.id, 'Suspended')} className="bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-3 rounded-md transition-colors text-sm">
                          Suspend User
                        </button>
                      )}
                      {user.status === 'Suspended' && (
                        <button onClick={() => handleUpdateUserStatus(user.id, 'Active')} className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-3 rounded-md transition-colors text-sm">
                          Re-activate User
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  );
};

export default AdminUserManagement;