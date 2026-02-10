'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import Image from 'next/image';

// Wallet icons as data URIs for reliability
const WALLET_ICONS = {
  phantom: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTI4IiBoZWlnaHQ9IjEyOCIgdmlld0JveD0iMCAwIDEyOCAxMjgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIxMjgiIGhlaWdodD0iMTI4IiByeD0iMjYiIGZpbGw9IiNBQjlGRjIiLz4KPHBhdGggZD0iTTExMC41IDY0QzExMC41IDg4LjMwMDUgOTAuMzAwNSAxMDguNSA2NiAxMDguNUM0MS42OTk1IDEwOC41IDIxLjUgODguMzAwNSAyMS41IDY0QzIxLjUgMzkuNjk5NSA0MS42OTk1IDE5LjUgNjYgMTkuNUM5MC4zMDA1IDE5LjUgMTEwLjUgMzkuNjk5NSAxMTAuNSA2NFoiIGZpbGw9IiNGRkZGRkYiLz4KPHBhdGggZD0iTTQ1IDYyQzQ1IDU1LjM3MjYgNTAuMzcyNiA1MCA1NyA1MEM2My42Mjc0IDUwIDY5IDU1LjM3MjYgNjkgNjJDNjkgNjguNjI3NCA2My42Mjc0IDc0IDU3IDc0QzUwLjM3MjYgNzQgNDUgNjguNjI3NCA0NSA2MloiIGZpbGw9IiNBQjlGRjIiLz4KPHBhdGggZD0iTTU5IDYyQzU5IDU1LjM3MjYgNjQuMzcyNiA1MCA3MSA1MEM3Ny42Mjc0IDUwIDgzIDU1LjM3MjYgODMgNjJDODMgNjguNjI3NCA3Ny42Mjc0IDc0IDcxIDc0QzY0LjM3MjYgNzQgNTkgNjguNjI3NCA1OSA2MloiIGZpbGw9IiNBQjlGRjIiLz4KPC9zdmc+',
  solflare: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTI4IiBoZWlnaHQ9IjEyOCIgdmlld0JveD0iMCAwIDEyOCAxMjgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIxMjgiIGhlaWdodD0iMTI4IiByeD0iMjYiIGZpbGw9IiMxQTFBMkUiLz4KPHBhdGggZD0iTTY0IDI0TDg4IDQ0TDY0IDY0TDQwIDQ0TDY0IDI0WiIgZmlsbD0idXJsKCNwYWludDBfbGluZWFyKSIvPgo8cGF0aCBkPSJNNjQgNjRMODggODRMNjQgMTA0TDQwIDg0TDY0IDY0WiIgZmlsbD0idXJsKCNwYWludDFfbGluZWFyKSIvPgo8ZGVmcz4KPGxpbmVhckdyYWRpZW50IGlkPSJwYWludDBfbGluZWFyIiB4MT0iNDAiIHkxPSI0NCIgeDI9Ijg4IiB5Mj0iNDQiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj4KPHN0b3Agc3RvcC1jb2xvcj0iI0ZGQzEwQiIvPgo8c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiNGQzRDMDIiLz4KPC9saW5lYXJHcmFkaWVudD4KPGxpbmVhckdyYWRpZW50IGlkPSJwYWludDFfbGluZWFyIiB4MT0iNDAiIHkxPSI4NCIgeDI9Ijg4IiB5Mj0iODQiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj4KPHN0b3Agc3RvcC1jb2xvcj0iI0ZGQzEwQiIvPgo8c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiNGQzRDMDIiLz4KPC9saW5lYXJHcmFkaWVudD4KPC9kZWZzPgo8L3N2Zz4=',
  backpack: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTI4IiBoZWlnaHQ9IjEyOCIgdmlld0JveD0iMCAwIDEyOCAxMjgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIxMjgiIGhlaWdodD0iMTI4IiByeD0iMjYiIGZpbGw9IiNFMzM2MzAiLz4KPHBhdGggZD0iTTY0IDI4QzQ4LjUzNiAyOCAzNiA0MC41MzYgMzYgNTZWOTZINTJWNTZDNTIgNDkuMzcyNiA1Ny4zNzI2IDQ0IDY0IDQ0QzcwLjYyNzQgNDQgNzYgNDkuMzcyNiA3NiA1NlY5Nkg5MlY1NkM5MiA0MC41MzYgNzkuNDY0IDI4IDY0IDI4WiIgZmlsbD0id2hpdGUiLz4KPHJlY3QgeD0iNDAiIHk9IjU2IiB3aWR0aD0iNDgiIGhlaWdodD0iNDAiIHJ4PSI0IiBmaWxsPSJ3aGl0ZSIvPgo8L3N2Zz4=',
  coinbase: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTI4IiBoZWlnaHQ9IjEyOCIgdmlld0JveD0iMCAwIDEyOCAxMjgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIxMjgiIGhlaWdodD0iMTI4IiByeD0iMjYiIGZpbGw9IiMwMDUyRkYiLz4KPHBhdGggZmlsbC1ydWxlPSJldmVub2RkIiBjbGlwLXJ1bGU9ImV2ZW5vZGQiIGQ9Ik02NCAxMDRDODYuMDkxNCAxMDQgMTA0IDg2LjA5MTQgMTA0IDY0QzEwNCA0MS45MDg2IDg2LjA5MTQgMjQgNjQgMjRDNDEuOTA4NiAyNCAyNCA0MS45MDg2IDI0IDY0QzI0IDg2LjA5MTQgNDEuOTA4NiAxMDQgNjQgMTA0Wk01MiA1MkM1MiA0OS43OTA5IDUzLjc5MDkgNDggNTYgNDhINzJDNzQuMjA5MSA0OCA3NiA0OS43OTA5IDc2IDUyVjc2Qzc2IDc4LjIwOTEgNzQuMjA5MSA4MCA3MiA4MEg1NkM1My43OTA5IDgwIDUyIDc4LjIwOTEgNTIgNzZWNTJaIiBmaWxsPSJ3aGl0ZSIvPgo8L3N2Zz4=',
  trust: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTI4IiBoZWlnaHQ9IjEyOCIgdmlld0JveD0iMCAwIDEyOCAxMjgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIxMjgiIGhlaWdodD0iMTI4IiByeD0iMjYiIGZpbGw9IiMwNTAwRkYiLz4KPHBhdGggZD0iTTY0IDI0QzQ0IDI0IDQwIDQwIDQwIDQwVjcyQzQwIDg4IDY0IDEwNCA2NCAxMDRDNjQgMTA0IDg4IDg4IDg4IDcyVjQwQzg4IDQwIDg0IDI0IDY0IDI0WiIgc3Ryb2tlPSJ3aGl0ZSIgc3Ryb2tlLXdpZHRoPSI4IiBmaWxsPSJub25lIi8+Cjwvc3ZnPg==',
  ledger: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTI4IiBoZWlnaHQ9IjEyOCIgdmlld0JveD0iMCAwIDEyOCAxMjgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIxMjgiIGhlaWdodD0iMTI4IiByeD0iMjYiIGZpbGw9IiMwMDAwMDAiLz4KPHJlY3QgeD0iMjQiIHk9IjI0IiB3aWR0aD0iMzIiIGhlaWdodD0iODAiIGZpbGw9IndoaXRlIi8+CjxyZWN0IHg9IjI0IiB5PSI3MiIgd2lkdGg9IjgwIiBoZWlnaHQ9IjMyIiBmaWxsPSJ3aGl0ZSIvPgo8cmVjdCB4PSI3MiIgeT0iMjQiIHdpZHRoPSIzMiIgaGVpZ2h0PSIzMiIgZmlsbD0id2hpdGUiLz4KPC9zdmc+',
};

// Wallet metadata for display
const WALLET_CONFIGS = [
  {
    id: 'phantom',
    name: 'Phantom',
    icon: WALLET_ICONS.phantom,
    downloadUrl: 'https://phantom.app/download',
    description: 'Most popular Solana wallet',
  },
  {
    id: 'solflare',
    name: 'Solflare',
    icon: WALLET_ICONS.solflare,
    downloadUrl: 'https://solflare.com/download',
    description: 'Secure Solana wallet',
  },
  {
    id: 'backpack',
    name: 'Backpack',
    icon: WALLET_ICONS.backpack,
    downloadUrl: 'https://backpack.app/download',
    description: 'xNFT-enabled wallet',
  },
  {
    id: 'coinbase',
    name: 'Coinbase Wallet',
    icon: WALLET_ICONS.coinbase,
    downloadUrl: 'https://www.coinbase.com/wallet',
    description: 'By Coinbase',
  },
  {
    id: 'trust',
    name: 'Trust Wallet',
    icon: WALLET_ICONS.trust,
    downloadUrl: 'https://trustwallet.com/download',
    description: 'Multi-chain wallet',
  },
  {
    id: 'ledger',
    name: 'Ledger',
    icon: WALLET_ICONS.ledger,
    downloadUrl: 'https://www.ledger.com/ledger-live',
    description: 'Hardware wallet',
  },
];

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnect: (walletName: string) => Promise<void>;
}

export function WalletModal({ isOpen, onClose, onConnect }: WalletModalProps) {
  const { wallets } = useWallet();
  const [connecting, setConnecting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Focus trap
  useEffect(() => {
    if (!isOpen || !modalRef.current) return;

    const focusableElements = modalRef.current.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    const handleTabKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };

    document.addEventListener('keydown', handleTabKey);
    closeButtonRef.current?.focus();

    return () => document.removeEventListener('keydown', handleTabKey);
  }, [isOpen]);

  // Detect which wallets are installed
  const installedWalletNames = wallets
    .filter(w => w.readyState === 'Installed')
    .map(w => w.adapter.name.toLowerCase());

  // Sort wallets: installed first
  const sortedWallets = [...WALLET_CONFIGS].sort((a, b) => {
    const aInstalled = installedWalletNames.some(name => name.includes(a.id));
    const bInstalled = installedWalletNames.some(name => name.includes(b.id));
    if (aInstalled && !bInstalled) return -1;
    if (!aInstalled && bInstalled) return 1;
    return 0;
  });

  const handleConnect = useCallback(async (walletConfig: typeof WALLET_CONFIGS[0]) => {
    const isInstalled = installedWalletNames.some(name => 
      name.includes(walletConfig.id)
    );

    if (!isInstalled) {
      // Open download page
      window.open(walletConfig.downloadUrl, '_blank');
      return;
    }

    setConnecting(walletConfig.id);
    setError(null);

    try {
      // Find the actual wallet adapter name
      const wallet = wallets.find(w => 
        w.adapter.name.toLowerCase().includes(walletConfig.id)
      );
      
      if (wallet) {
        await onConnect(wallet.adapter.name);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed');
    } finally {
      setConnecting(null);
    }
  }, [installedWalletNames, wallets, onConnect, onClose]);

  // Close on escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div 
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-modal-title"
        className="relative w-full max-w-md mx-4 bg-[#0a0a0f] border border-white/10 rounded-[20px] overflow-hidden shadow-2xl animate-fade-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/5">
          <h2 id="wallet-modal-title" className="text-xl font-bold text-white">Connect Wallet</h2>
          <button
            ref={closeButtonRef}
            onClick={onClose}
            aria-label="Close wallet modal"
            className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-[#FF4D4D]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Error message */}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Wallet list */}
        <div className="p-4 space-y-2 max-h-[60vh] overflow-y-auto">
          {/* Installed wallets section */}
          {installedWalletNames.length > 0 && (
            <p className="text-xs text-white/40 uppercase tracking-wider px-2 pt-2 pb-1">
              Detected
            </p>
          )}

          {sortedWallets.map((wallet) => {
            const isInstalled = installedWalletNames.some(name => 
              name.includes(wallet.id)
            );
            const isConnecting = connecting === wallet.id;

            // Show separator before non-installed wallets
            const isFirstNonInstalled = !isInstalled && 
              sortedWallets.indexOf(wallet) === installedWalletNames.length;

            return (
              <div key={wallet.id}>
                {isFirstNonInstalled && installedWalletNames.length > 0 && (
                  <p className="text-xs text-white/40 uppercase tracking-wider px-2 pt-4 pb-1">
                    More Wallets
                  </p>
                )}
                
                <button
                  onClick={() => handleConnect(wallet)}
                  disabled={isConnecting}
                  className={`
                    w-full flex items-center gap-4 p-4 rounded-2xl transition-all
                    ${isInstalled 
                      ? 'bg-white/5 hover:bg-[#FF4D4D]/10 hover:border-[#FF4D4D]/30 border border-transparent' 
                      : 'bg-transparent hover:bg-white/5 border border-white/5'
                    }
                    ${isConnecting ? 'opacity-50 cursor-wait' : ''}
                  `}
                >
                  {/* Wallet icon */}
                  <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-white/10 flex-shrink-0">
                    <Image
                      src={wallet.icon}
                      alt={wallet.name}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  </div>

                  {/* Wallet info */}
                  <div className="flex-1 text-left">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">{wallet.name}</span>
                      {isInstalled && (
                        <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-green-500/20 text-green-400 rounded-full">
                          Detected
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-white/40">{wallet.description}</p>
                  </div>

                  {/* Action indicator */}
                  <div className="flex-shrink-0">
                    {isConnecting ? (
                      <svg className="w-5 h-5 text-[#FF4D4D] animate-spin" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                    ) : isInstalled ? (
                      <svg className="w-5 h-5 text-white/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    ) : (
                      <span className="text-xs font-medium text-[#FF4D4D]">Get</span>
                    )}
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/5">
          <p className="text-xs text-white/30 text-center">
            By connecting, you agree to the Terms of Service
          </p>
        </div>
      </div>
    </div>
  );
}
