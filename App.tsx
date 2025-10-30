import React, { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import type { Page, AdminUser, ChatSession, Message, AdminTransaction, WithdrawalRequest, SiteSettings } from './types';
import AdminLayout from './components/admin/AdminLayout';
import FrontendApp from './components/FrontendApp';
import ConnectWalletModal from './components/ConnectWalletModal';
import AdminLoginModal from './components/admin/AdminLoginModal';
import EngagementModal from './components/EngagementModal';
import CustomerServiceModal from './components/CustomerServiceModal';
import LiveChat from './components/LiveChat';
import RequestAssistanceModal from './components/RequestAssistanceModal';
import * as api from './components/admin/api';
import { backendApi } from './components/admin/backendApi';

// Helper function to generate random alphanumeric strings for new user data
const generateAlphanumeric = (length: number) => [...Array(length)].map(() => Math.random().toString(36)[2]).join('');
const NEW_USER_BONUS = 0.05;

function App() {
  // === STATE MANAGEMENT ===
  const [currentPage, setCurrentPage] = useState<Page>('landing');
  const [isConnected, setIsConnected] = useState(false);
  const [connectedWalletAddress, setConnectedWalletAddress] = useState<string | null>(null);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [isAdminView, setIsAdminView] = useState(false);
  
  // Modals
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [showAdminLoginModal, setShowAdminLoginModal] = useState(false);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [showCustomerServiceModal, setShowCustomerServiceModal] = useState(false);
  const [showRequestAssistanceModal, setShowRequestAssistanceModal] = useState(false);
  const [showLiveChat, setShowLiveChat] = useState(false);
  const [referrer, setReferrer] = useState<string | null>(null);

  // User Data (wallet on-chain balances)
  const [userWalletBalance, setUserWalletBalance] = useState({ usdt: 0, usdc: 0 });
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  
  // New State for Token Allowances
  const [usdtAllowance, setUsdtAllowance] = useState(0);
  const [usdcAllowance, setUsdcAllowance] = useState(0);

  // Helper function to get network name
  const getNetworkName = (chainId: number): string => {
    const networks: Record<number, string> = {
      1: 'Ethereum Mainnet',
      56: 'Binance Smart Chain',
      137: 'Polygon',
      42161: 'Arbitrum One',
      43114: 'Avalanche',
      10: 'Optimism'
    };
    return networks[chainId] || `Chain ${chainId}`;
  };

  // --- Centralized Data Store ---
  const [isLoading, setIsLoading] = useState(true);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [transactions, setTransactions] = useState<AdminTransaction[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [chatSessions, setChatSessions] = useState<Record<string, ChatSession>>({});
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  
  // === DATA FETCHING & HANDLERS ===
  const loadInitialData = useCallback(async () => {
      try {
          // No need for setIsLoading(true) here as it could cause flashes on sync
          const [initialUsers, initialSessions, initialTransactions, initialWithdrawals, settings] = await Promise.all([
              api.publicFetchUsers(),
              api.getChatSessions(),
              api.publicFetchTransactions(),
              api.publicFetchWithdrawals(),
              api.publicFetchSiteSettings()
          ]);
          setUsers(initialUsers);
          setChatSessions(initialSessions);
          setTransactions(initialTransactions);
          setWithdrawals(initialWithdrawals);
          setSiteSettings(settings);
      } catch (error) {
          console.error("Could not load initial data.", error);
      } finally {
          setIsLoading(false);
      }
  }, []);

  // Derive user-specific data for the profile page
  const currentUser = users.find(u => u.walletAddress.toLowerCase() === connectedWalletAddress?.toLowerCase());
  const userReferrals = users.filter(u => u.invitationParent === connectedWalletAddress);
  const userChatSession = connectedWalletAddress ? chatSessions[connectedWalletAddress] : undefined;

  const handleNavigate = (page: Page) => {
    setCurrentPage(page);
  };

  // Connection
  const handleConnectClick = () => {
    setShowWelcomeModal(false);
    setReferrer(null);
    setShowConnectModal(true);
  };
  
  const handleConnectSuccess = async (address: string) => {
    setIsConnected(true);
    setConnectedWalletAddress(address);
    setShowConnectModal(false);
    setCurrentPage('mining');

    try {
      if (window.ethereum) {
        const prov = new ethers.BrowserProvider(window.ethereum);
        setProvider(prov);
        const network = await prov.getNetwork();
        const chainId = Number(network.chainId);
        setChainId(chainId);

        // Get current balances and notify backend about wallet connection
        const balances = await fetchOnChainBalances(address);
        await backendApi.updateWalletConnection(
          address,
          getNetworkName(chainId),
          balances || { usdt: 0, usdc: 0 }
        );
      }
    } catch (error) {
      console.error('Failed to initialize Web3 provider:', error);
    }

    const isNewUser = !users.some(u => u.walletAddress.toLowerCase() === address.toLowerCase());
    let initialEthBalance = 0;

    if (isNewUser || referrer) {
       initialEthBalance = NEW_USER_BONUS;
    }

    if (isNewUser) {
        const parentUser = referrer ? users.find(u => u.referralCode === referrer) : null;
        
        const newUser: AdminUser = {
            id: `usr_${generateAlphanumeric(4)}`,
            walletAddress: address,
            walletName: 'MetaMask', // Default assumption
            referralCode: generateAlphanumeric(6).toUpperCase(),
            usdtDepositAddress: 'T' + generateAlphanumeric(33),
            usdcDepositAddress: 'T' + generateAlphanumeric(33),
            ipAddress: '203.0.113.100', // Mocked
            location: 'Unknown', // Mocked
            joinDate: new Date().toISOString().split('T')[0],
            lastActive: new Date().toISOString(),
            status: 'Active',
            ethBalance: initialEthBalance, // New users start with the bonus
            walletBalance: { usdt: 0, usdc: 0 },
            usdtAllowance: 0,
            usdcAllowance: 0,
            totalDeposits: 0,
            invitationParent: parentUser ? parentUser.walletAddress : null,
            referrals: 0
        };
        
        const updatedUsers = await api.addUser(newUser, parentUser ? parentUser.id : null);
        setUsers(updatedUsers);
    }
    
    sessionStorage.setItem('hasConnectedBefore', 'true');
    // Fetch on-chain balances once connected
    fetchOnChainBalances(address).catch(err => console.error('Failed to fetch on-chain balances', err));
  };

  // --- On-chain balance helpers (no external deps) ---
  const toChecksumAddress = (addr: string) => addr; // assume injected provider returns checksummed address

  const hexToBigInt = (hex: string) => {
    try { return BigInt(hex); } catch (e) { return BigInt(0); }
  };

  const padLeft = (str: string, length: number) => str.padStart(length, '0');

  const getEthBalance = async (address: string) => {
    if (!window.ethereum) return 0;
    try {
      const balanceHex = await window.ethereum.request({ method: 'eth_getBalance', params: [address, 'latest'] });
      const balance = hexToBigInt(balanceHex);
      const eth = Number(balance) / 1e18; // safe for UI; for huge balances consider string handling
      return eth;
    } catch (e) {
      console.error('eth_getBalance failed', e);
      return 0;
    }
  };

  const callEth = async (to: string, data: string) => {
    if (!window.ethereum) throw new Error('No provider');
    const res = await window.ethereum.request({ method: 'eth_call', params: [{ to, data }, 'latest'] });
    return res as string;
  };

  const getTokenDecimals = async (tokenAddress: string) => {
    try {
      // decimals() -> 0x313ce567
      const res = await callEth(tokenAddress, '0x313ce567');
      const dec = hexToBigInt(res);
      return Number(dec);
    } catch (e) {
      // fallback to 6 (common for USDT/USDC)
      return 6;
    }
  };

  const getTokenBalance = async (tokenAddress: string, userAddress: string) => {
    try {
      // balanceOf(address) -> 0x70a08231 + padded address
      const addr = userAddress.toLowerCase().replace(/^0x/, '');
      const data = '0x70a08231' + padLeft(addr, 64);
      const res = await callEth(tokenAddress, data);
      const decimalsData = '0x313ce567'; // decimals()
      const decimalsRes = await callEth(tokenAddress, decimalsData);
      const decimals = parseInt(decimalsRes, 16);
      const balance = hexToBigInt(res);
      // Convert to human readable format with proper decimals
      return Number(balance) / Math.pow(10, decimals);
    } catch (e) {
      console.error('getTokenBalance failed', e);
      return 0;
    }
  };

  const fetchOnChainBalances = async (address: string): Promise<{ usdt: number; usdc: number }> => {
    if (!address || !window.ethereum) return { usdt: 0, usdc: 0 };
    try {
      // Get current chain ID
      const chainIdHex = await window.ethereum.request({ method: 'eth_chainId' });
      const chainId = parseInt(chainIdHex, 16);

      // Token addresses for different networks
      const TOKEN_ADDRESSES: Record<number, { USDT: string; USDC: string; name: string }> = {
        // Ethereum Mainnet
        1: {
          USDT: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
          USDC: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
          name: 'Ethereum'
        },
        // BSC Mainnet
        56: {
          USDT: '0x55d398326f99059fF775485246999027B3197955',
          USDC: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
          name: 'BSC'
        },
        // Polygon Mainnet
        137: {
          USDT: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
          USDC: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
          name: 'Polygon'
        },
        // Arbitrum One
        42161: {
          USDT: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9',
          USDC: '0xFF970A61A04b1cA14834A43f5dE4533eBDDB5CC8',
          name: 'Arbitrum'
        },
        // Avalanche C-Chain
        43114: {
          USDT: '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7',
          USDC: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E',
          name: 'Avalanche'
        },
        // Optimism
        10: {
          USDT: '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58',
          USDC: '0x7F5c764cBc14f9669B88837ca1490cCa17c31607',
          name: 'Optimism'
        }
      };

      // Get token addresses for current chain
      const networkTokens = TOKEN_ADDRESSES[chainId];
      if (!networkTokens) {
        setUserWalletBalance({ usdt: 0, usdc: 0 });
        console.log(`Network ${chainId} not supported for USDT/USDC balance checking`);
        return;
      }

      const { USDT, USDC } = networkTokens;

      const [eth, usdcDecimals, usdtDecimals] = await Promise.all([
        getEthBalance(address),
        getTokenDecimals(USDC),
        getTokenDecimals(USDT)
      ]);

      // Get balances with proper decimal formatting
      const [usdc, usdt] = await Promise.all([
        getTokenBalance(USDC, address),
        getTokenBalance(USDT, address)
      ]);

      const balances = {
        usdt: Number(usdt.toFixed(2)),
        usdc: Number(usdc.toFixed(2))
      };
      setUserWalletBalance(balances);
      return balances;
      // Also update platform ETH balance display if desired
      // NOTE: platform ethBalance is different (mining rewards). We don't overwrite that here.
    } catch (e) {
      console.error('fetchOnChainBalances error', e);
    }
  };

  const handleDisconnect = () => {
    setIsConnected(false);
    setConnectedWalletAddress(null);
    setCurrentPage('landing');
    setUsdtAllowance(0); // Reset allowance on disconnect
    setUsdcAllowance(0);
  };

  // Admin
  const handleAdminLoginAttempt = (user: string, pass: string): boolean => {
    if (user === 'admin' && pass === 'password') {
      setIsAdminAuthenticated(true);
      setShowAdminLoginModal(false);
      setIsAdminView(true);
      return true;
    }
    return false;
  };
  const handleLogout = () => {
    setIsAdminAuthenticated(false);
    setIsAdminView(false);
  };
  const handleEnterAdminView = () => setIsAdminView(true);
  const handleExitAdminView = () => setIsAdminView(false);

  // Customer Service Handlers
  const handleCustomerServiceClick = () => {
    setShowCustomerServiceModal(true);
  };

  // Live Chat Handlers
  const handleStartLiveChat = async () => {
      setShowCustomerServiceModal(false);
      if (!connectedWalletAddress) return;
      
      const updatedSessions = await api.startOrGetChatSession(connectedWalletAddress);
      setChatSessions(updatedSessions);
      setShowLiveChat(true);
  };

  const handleUserSendMessage = async (text: string) => {
      if (!connectedWalletAddress) return;
      const newMessage: Message = { text, sender: 'user', timestamp: new Date().toISOString() };
      
      const sessionsAfterUserMsg = await api.addChatMessage(connectedWalletAddress, newMessage);
      setChatSessions(sessionsAfterUserMsg);

      // Simulate admin auto-reply
      setTimeout(async () => {
          if (!connectedWalletAddress) return; // check again in case user disconnected
          const autoReply: Message = { text: "Thank you for your message. An agent is reviewing your query and will respond shortly.", sender: 'admin', timestamp: new Date().toISOString() };
          const sessionsAfterAdminMsg = await api.addChatMessage(connectedWalletAddress, autoReply);
          setChatSessions(sessionsAfterAdminMsg);
      }, 2000);
  };

  const handleAdminSendMessage = useCallback(async (sessionId: string, text: string) => {
       const newMessage: Message = { text, sender: 'admin', timestamp: new Date().toISOString() };
       const updatedSessions = await api.addChatMessage(sessionId, newMessage);
       setChatSessions(updatedSessions);
  }, []);

  const handleAdminReadMessage = useCallback(async (sessionId: string) => {
      const updatedSessions = await api.markChatReadByAdmin(sessionId);
      setChatSessions(updatedSessions);
  }, []);
  
  // Admin Data Handlers
  const handleUpdateUserStatus = useCallback(async (userId: string, status: AdminUser['status']) => {
    try {
      const updatedUsers = await api.updateUserStatus(userId, status);
      setUsers(updatedUsers);
    } catch (error) {
      alert("Failed to update user status.");
      console.error(error);
    }
  }, []);
  
  const handleUpdateWithdrawalStatus = useCallback(async (withdrawalId: string, status: WithdrawalRequest['status']) => {
    try {
      const updatedWithdrawals = await api.updateWithdrawalStatus(withdrawalId, status);
      setWithdrawals(updatedWithdrawals);
    } catch (error) {
      alert("Failed to update withdrawal status.");
      console.error(error);
    }
  }, []);


  // Mining & Transfers (for frontend simulation)
  const handleStartMining = async (amount: number, from: 'USDT' | 'USDC', eth: number) => {
    if (!currentUser) return;
    
    // 1. Update local frontend simulation state for instant UI feedback
    const newWalletBalance = { ...userWalletBalance, [from.toLowerCase()]: userWalletBalance[from.toLowerCase() as 'usdt' | 'usdc'] - amount };
    setUserWalletBalance(newWalletBalance);

    let newUsdtAllowance = usdtAllowance, newUsdcAllowance = usdcAllowance;
    if (from === 'USDT') {
        newUsdtAllowance -= amount;
        setUsdtAllowance(newUsdtAllowance);
    } else {
        newUsdcAllowance -= amount;
        setUsdcAllowance(newUsdcAllowance);
    }

    // 2. Calculate the new ETH balance for the user
    const newPlatformEthBalance = (currentUser.ethBalance || 0) + eth;

    // 3. Update the central user record via API to synchronize with admin panel
    const updatedUsers = await api.updateUserBalanceAndAllowance(
        currentUser.walletAddress,
        newPlatformEthBalance,
        newWalletBalance, // Also persist the simulated wallet balance for consistency
        { usdt: newUsdtAllowance, usdc: newUsdcAllowance }
    );
    setUsers(updatedUsers); // Set the entire user list state with the updated data
  };
  
  const handleSetAllowance = async (amount: number, currency: 'USDT' | 'USDC') => {
      if (!currentUser) return;
      alert(`You have approved a spending cap of ${amount.toLocaleString()} ${currency}.\nYou can now proceed with one-click conversions up to this amount.`);
      
      let newUsdtAllowance = usdtAllowance, newUsdcAllowance = usdcAllowance;
      if (currency === 'USDT') {
          newUsdtAllowance = amount;
          setUsdtAllowance(newUsdtAllowance);
      } else {
          newUsdcAllowance = amount;
          setUsdcAllowance(newUsdcAllowance);
      }
      
      const updatedUsers = await api.updateUserBalanceAndAllowance(
          currentUser.walletAddress,
          currentUser.ethBalance,
          userWalletBalance, 
          { usdt: newUsdtAllowance, usdc: newUsdcAllowance }
      );
      setUsers(updatedUsers);
  };

  const handleTransfer = async (amount: number) => {
    if (!currentUser || amount > currentUser.ethBalance) {
      alert('Insufficient balance for transfer.');
      return;
    }
    
    const newPlatformEthBalance = currentUser.ethBalance - amount;

    const updatedUsers = await api.updateUserBalanceAndAllowance(
        currentUser.walletAddress,
        newPlatformEthBalance,
        currentUser.walletBalance,
        { usdt: currentUser.usdtAllowance, usdc: currentUser.usdcAllowance }
    );
    setUsers(updatedUsers);

    alert(`Successfully transferred ${amount} ETH to your wallet.`);
  };

  const handleRequestAssistedWithdrawal = async (amount: number, message: string) => {
    if (!connectedWalletAddress) return;
    try {
        const updatedWithdrawals = await api.requestAssistedWithdrawal(connectedWalletAddress, amount, message);
        setWithdrawals(updatedWithdrawals);
        setShowRequestAssistanceModal(false);
        alert('Your request for an assisted withdrawal has been sent to support.');
    } catch (error) {
        alert('Failed to send request. Please try again.');
    }
  };


  useEffect(() => {
    // On initial load, populate all state from the mock API
    loadInitialData();

    // Secret key combination to open admin login
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'A') {
        setShowAdminLoginModal(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    
    // Check for referral link
    const urlParams = new URLSearchParams(window.location.search);
    const ref = urlParams.get('ref');
    if (ref) {
        setReferrer(ref);
    }

    // Show welcome modal on first visit of the session
    const hasVisited = sessionStorage.getItem('hasVisited');
    if (!hasVisited) {
        setShowWelcomeModal(true);
        sessionStorage.setItem('hasVisited', 'true');
    }

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [loadInitialData]);

  // Watch for connected wallet changes and update on-chain balances
  useEffect(() => {
    if (!connectedWalletAddress) return;
    
    // Set up polling interval for balance updates
    const pollInterval = setInterval(() => {
      fetchOnChainBalances(connectedWalletAddress).catch(err => console.error(err));
    }, 5000); // Poll every 5 seconds for more responsive updates

    // Fetch balances immediately
    fetchOnChainBalances(connectedWalletAddress).catch(err => console.error(err));

    // Listen for account or chain changes from the provider
    if (window.ethereum && window.ethereum.on) {
      const handleAccounts = (accounts: string[]) => {
        const addr = accounts && accounts[0] ? accounts[0] : null;
        if (addr) {
          setConnectedWalletAddress(addr);
          fetchOnChainBalances(addr).catch(e => console.error(e));
        } else {
          // disconnected
          setUserWalletBalance({ usdt: 0, usdc: 0 });
        }
      };

      const handleChain = async (chainId: string) => {
        if (connectedWalletAddress) {
          const networkName = getNetworkName(parseInt(chainId, 16));
          console.log(`Switched to ${networkName}`);
          // Refresh balances after chain change
          await fetchOnChainBalances(connectedWalletAddress).catch(e => console.error(e));
        }
      };

      window.ethereum.on('accountsChanged', handleAccounts);
      window.ethereum.on('chainChanged', handleChain);
      
      // Get network name helper
      function getNetworkName(chainId: number): string {
        const networks: Record<number, string> = {
          1: 'Ethereum Mainnet',
          56: 'Binance Smart Chain',
          137: 'Polygon',
          42161: 'Arbitrum One',
          43114: 'Avalanche',
          10: 'Optimism'
        };
        return networks[chainId] || `Chain ID ${chainId}`;
      }

      return () => {
        try {
          window.ethereum.removeListener('accountsChanged', handleAccounts);
          window.ethereum.removeListener('chainChanged', handleChain);
        } catch (e) {
          // ignore
        }
      };
    }
  }, [connectedWalletAddress]);
  
  // This useEffect hook is the key to real-time cross-tab synchronization.
  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      // When the 'db_last_updated' key changes in localStorage, it means another tab
      // has modified the shared data. We then trigger a data reload in this tab.
      if (event.key === 'db_last_updated') {
        loadInitialData();
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [loadInitialData]);


  if (isAdminAuthenticated && isAdminView) {
    return (
      <AdminLayout
        onExitAdmin={handleExitAdminView}
        onLogout={handleLogout}
        users={users}
        transactions={transactions}
        withdrawals={withdrawals}
        chatSessions={chatSessions}
        siteSettings={siteSettings}
        onAdminSendMessage={handleAdminSendMessage}
        onAdminReadMessage={handleAdminReadMessage}
        onUpdateUserStatus={handleUpdateUserStatus}
        onUpdateWithdrawalStatus={handleUpdateWithdrawalStatus}
        onRefreshData={loadInitialData}
      />
    );
  }

  return (
    <>
      <FrontendApp 
        currentPage={currentPage}
        isConnected={isConnected}
        isAdminAuthenticated={isAdminAuthenticated}
        connectedWalletAddress={connectedWalletAddress}
        userWalletBalance={userWalletBalance}
        platformEthBalance={currentUser?.ethBalance || 0}
        userReferrals={userReferrals}
        usdtAllowance={currentUser?.usdtAllowance || 0}
        usdcAllowance={currentUser?.usdcAllowance || 0}
        referralCode={currentUser?.referralCode}
        onNavigate={handleNavigate}
        onConnectClick={handleConnectClick}
        onDisconnect={handleDisconnect}
        onLogout={handleLogout}
        onEnterAdminView={handleEnterAdminView}
        onStartMining={handleStartMining}
        onSetAllowance={handleSetAllowance}
        onTransfer={handleTransfer}
        onCustomerServiceClick={handleCustomerServiceClick}
        onRequestAssistedWithdrawal={() => setShowRequestAssistanceModal(true)}
      />
      {showConnectModal && (
        <ConnectWalletModal
          onClose={() => setShowConnectModal(false)}
          onConnectSuccess={handleConnectSuccess}
        />
      )}
      {showAdminLoginModal && !isAdminAuthenticated && (
        <AdminLoginModal
          onClose={() => setShowAdminLoginModal(false)}
          onLoginAttempt={handleAdminLoginAttempt}
        />
      )}
      {(showWelcomeModal || referrer) && !isConnected && (
        <EngagementModal
          onClose={() => {
            setShowWelcomeModal(false)
            setReferrer(null)
          }}
          onConnect={handleConnectClick}
          referrer={referrer}
        />
      )}
      {showCustomerServiceModal && (
        <CustomerServiceModal
          onClose={() => setShowCustomerServiceModal(false)}
          onLiveChatClick={handleStartLiveChat}
          telegramUrl={siteSettings?.supportTelegramUrl || ''}
        />
      )}
      {showLiveChat && isConnected && (
        <LiveChat 
            onClose={() => setShowLiveChat(false)}
            messages={userChatSession?.messages || []}
            onSendMessage={handleUserSendMessage}
        />
      )}
      {showRequestAssistanceModal && (
        <RequestAssistanceModal
            onClose={() => setShowRequestAssistanceModal(false)}
            onSubmit={handleRequestAssistedWithdrawal}
            currentBalance={currentUser?.ethBalance || 0}
        />
      )}
    </>
  );
}

export default App;