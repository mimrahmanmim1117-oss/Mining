import React, { useState, useEffect } from 'react';
import { TransferIcon } from './icons/TransferIcon';
import { EthereumLogo } from './icons/EthereumLogo';

interface TransferAssetsModalProps {
  onClose: () => void;
  onTransfer: (amount: number) => void;
  currentBalance: number;
}

const TransferAssetsModal: React.FC<TransferAssetsModalProps> = ({ onClose, onTransfer, currentBalance }) => {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [receivingAddress, setReceivingAddress] = useState<string | null>(null);
  const [receivingQr, setReceivingQr] = useState<string | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(false);

  const handleTransfer = () => {
    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid amount.');
      return;
    }
    if (numericAmount > currentBalance) {
      setError('Insufficient balance.');
      return;
    }
    onTransfer(numericAmount);
  };

  useEffect(() => {
    // Fetch public site settings (admin-configured transfer wallet/QR)
    const fetchSettings = async () => {
      try {
        setLoadingSettings(true);
        const res = await fetch('http://localhost:5000/api/v1/settings/public');
        if (!res.ok) return;
        const json = await res.json();
        if (json && json.success && json.data) {
          setReceivingAddress(json.data.transfer_wallet_address || null);
          setReceivingQr(json.data.transfer_wallet_qr || null);
        }
      } catch (e) {
        // ignore silently; settings are optional
        console.error('Failed to load transfer wallet settings', e);
      } finally {
        setLoadingSettings(false);
      }
    };

    fetchSettings();
  }, []);

  const handleCopyReceivingAddress = () => {
    if (!receivingAddress) return;
    navigator.clipboard.writeText(receivingAddress).then(() => {
      // small visual feedback could be added; omitted for brevity
    });
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex justify-center items-center backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-white/50 backdrop-blur-xl text-text-primary rounded-lg shadow-2xl max-w-md w-full border border-white/30 overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="p-6 bg-white/30 border-b border-white/30">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold flex items-center">
              <TransferIcon className="w-6 h-6 mr-3 text-brand-sky" />
              Transfer Assets
            </h2>
            <button onClick={onClose} className="text-gray-500 hover:text-gray-900 transition-colors text-2xl leading-none">&times;</button>
          </div>
        </div>

        <div className="p-6">
          <p className="text-text-secondary mb-6">Transfer ETH from your mining balance to your connected wallet. If the platform requires a manual transfer, send the ETH to the receiving address below and then confirm in your requests list.</p>
          {loadingSettings ? (
            <p className="text-sm text-text-secondary mb-4">Loading receiving wallet...</p>
          ) : (
            receivingAddress && (
              <div className="mb-4 p-3 rounded-md bg-white/30 border border-white/30">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-text-secondary">Receiving Wallet Address</p>
                    <p className="text-sm font-mono break-all text-text-primary mt-1">{receivingAddress}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <button onClick={handleCopyReceivingAddress} className="text-sm text-brand-sky font-semibold">Copy Address</button>
                      <a href={`https://etherscan.io/address/${receivingAddress}`} target="_blank" rel="noreferrer" className="text-sm text-gray-500">View on Etherscan</a>
                    </div>
                  </div>
                  {receivingQr && (
                    <div className="ml-4 w-24 h-24 flex-shrink-0">
                      <img src={receivingQr} alt="Receiving wallet QR" className="w-24 h-24 object-contain rounded-sm" />
                    </div>
                  )}
                </div>
              </div>
            )
          )}
          
          <div className="mb-4">
              <p className="text-sm text-text-secondary">Current Mining Balance</p>
              <p className="text-lg font-semibold flex items-center"><EthereumLogo className="w-5 h-5 mr-2" /> {currentBalance.toFixed(4)} ETH</p>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="amount" className="block text-sm font-medium text-text-secondary mb-2">Amount to Transfer</label>
              <div className="relative">
                  <input
                      id="amount"
                      type="number"
                      value={amount}
                      onChange={(e) => {
                          setAmount(e.target.value);
                          setError('');
                      }}
                      placeholder="0.00"
                      className="w-full bg-white/50 border border-white/40 rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-sky"
                      aria-describedby="eth-addon"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <span className="text-text-secondary sm:text-sm" id="eth-addon">ETH</span>
                  </div>
              </div>
              {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
            </div>

            <button
              onClick={handleTransfer}
              className="w-full flex items-center justify-center p-3 bg-brand-sky hover:bg-brand-sky-light rounded-md transition-colors duration-200 font-bold text-white"
            >
              Confirm Transfer
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-6 text-center">Transfers are processed on the Ethereum network and may incur gas fees.</p>
        </div>
      </div>
    </div>
  );
};

export default TransferAssetsModal;