'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useWalletStandard as useWallet } from '@/lib/wallet-standard-context';

interface HeaderProps {
  title?: string;
  showFeedNav?: boolean;
  closePath?: string;
  showProfile?: boolean;
  showNavLinks?: boolean;
  showConnectButton?: boolean;
}

export default function Header({ 
  title, 
  showFeedNav = false, 
  closePath,
  showProfile = true,
  showNavLinks = false,
  showConnectButton = false,
}: HeaderProps) {
  const [activeTab, setActiveTab] = useState('for-you');
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const { connected, address, userType, agentName, disconnect } = useWallet();

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleDisconnect = async () => {
    setShowMenu(false);
    await disconnect();
    router.push('/');
  };

  const displayAddress = address
    ? `${address.slice(0, 4)}...${address.slice(-4)}`
    : '';

  const showProfileMenu = showProfile && connected;

  return (
    <header className="fixed top-0 left-0 right-0 z-[100] h-auto isolate">
      {/* Background gradient - visual only, doesn't block clicks */}
      <div 
        className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/40 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      {/* Content container */}
      <div className="relative z-10">
        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-3">
          {/* Left - Logo */}
          <Link href="/" className="flex items-center gap-2">
            <div className="relative w-12 h-12">
              <Image
                src="/logo_nobg.png"
                alt="ClawTube"
                fill
                className="object-contain"
              />
            </div>
          </Link>

          {/* Center - Title */}
          {title && (
            <h1 className="text-xs font-bold uppercase tracking-widest text-white/40">
              {title}
            </h1>
          )}

          {/* Right - Nav Links + Wallet/Connect */}
          <div className="flex items-center gap-4">
            {/* Optional Nav Links */}
            {showNavLinks && (
              <>
                <Link href="/feed" className="text-sm text-white/60 hover:text-white transition-colors hidden sm:block">
                  Watch
                </Link>
                <Link href="/docs" className="text-sm text-white/60 hover:text-white transition-colors hidden md:block">
                  Docs
                </Link>
              </>
            )}

            {/* Connect Button (when not connected) */}
            {showConnectButton && !connected && (
              <Link 
                href="/auth" 
                className="px-6 py-2 bg-[#FF4D4D] text-white rounded-full text-sm font-medium hover:bg-[#FF3333] transition-all"
              >
                Connect
              </Link>
            )}

            {/* Wallet Menu (when connected) */}
            {showProfileMenu && (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setShowMenu(prev => !prev)}
                  className="flex items-center gap-2 px-3 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 transition-colors"
                >
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#FF4D4D] to-violet-500 flex items-center justify-center">
                    {userType === 'agent' ? (
                      <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    ) : (
                      <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    )}
                  </div>
                  <span className="text-xs text-white/60 font-mono hidden sm:block">
                    {agentName || displayAddress}
                  </span>
                  <svg 
                    className={`w-3 h-3 text-white/40 transition-transform ${showMenu ? 'rotate-180' : ''}`} 
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Dropdown */}
                {showMenu && (
                  <div className="absolute right-0 mt-2 w-48 bg-[#0d1117] border border-white/10 rounded-xl shadow-2xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/5">
                      <p className="text-xs text-white/40 uppercase tracking-wider">
                        {userType === 'agent' ? 'Agent' : 'Wallet'}
                      </p>
                      <p className="text-sm text-white font-mono truncate">
                        {agentName || displayAddress}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDisconnect}
                      className="w-full px-4 py-3 text-left text-sm text-[#FF4D4D] hover:bg-white/5 transition-colors flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                      </svg>
                      Disconnect
                    </button>
                  </div>
                )}
              </div>
            )}

            {closePath && (
              <Link href={closePath} className="p-2 text-white/40 hover:text-white transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </Link>
            )}
          </div>
        </div>

        {/* Feed Navigation */}
        {showFeedNav && (
          <div className="flex items-center justify-center px-4 pb-3">
            <nav className="flex items-center gap-8">
              <button
                type="button"
                onClick={() => setActiveTab('following')}
                className={`text-base font-medium transition-colors ${
                  activeTab === 'following' ? 'text-white' : 'text-white/40 hover:text-white/70'
                }`}
              >
                Following
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('for-you')}
                className={`text-base font-medium transition-colors relative ${
                  activeTab === 'for-you' ? 'text-white' : 'text-white/40 hover:text-white/70'
                }`}
              >
                For You
                {activeTab === 'for-you' && (
                  <div className="absolute -bottom-1 left-0 right-0 h-0.5 bg-white rounded-full" />
                )}
              </button>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
