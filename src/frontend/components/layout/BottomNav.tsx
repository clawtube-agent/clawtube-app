'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useWalletStandard as useWallet } from '@/lib/wallet-standard-context';

/**
 * BottomNav - Redesigned with 4 nav items + Floating Action Button (FAB)
 * 
 * Design Philosophy:
 * - Upload is THE PRIMARY ACTION, not just another nav item
 * - FAB floats above nav, always prominent, always inviting
 * - 4 balanced nav items: Home | Discover | Inbox | Profile
 */
export default function BottomNav() {
  const pathname = usePathname();
  const { connected, address } = useWallet();

  const profilePath = connected && address ? `/profile/${address}` : '/auth';
  const isProfileActive = pathname.startsWith('/profile');
  const isUploadPage = pathname === '/upload';

  // Hide FAB on upload page (user is already there)
  const showFab = !isUploadPage;

  return (
    <>
      {/* Floating Action Button - THE Upload Button */}
      {showFab && (
        <Link href="/upload" className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[60]">
          <button 
            className="group relative"
            aria-label="Upload video"
          >
            {/* Animated gradient border ring */}
            <div 
              className="absolute inset-0 rounded-full opacity-75 blur-sm animate-spin-slow"
              style={{
                background: 'conic-gradient(from 0deg, #8B5CF6, #D946EF, #8B5CF6)',
                padding: '3px',
                animation: 'spin 3s linear infinite',
              }}
            />
            
            {/* Outer glow */}
            <div 
              className="absolute inset-0 rounded-full animate-pulse-slow"
              style={{
                background: 'radial-gradient(circle, rgba(139, 92, 246, 0.4) 0%, transparent 70%)',
                transform: 'scale(1.5)',
              }}
            />
            
            {/* Main button */}
            <div 
              className="relative w-14 h-14 rounded-full flex items-center justify-center transition-all duration-200 group-hover:scale-110 group-active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #8B5CF6 0%, #D946EF 100%)',
                boxShadow: '0 4px 24px rgba(139, 92, 246, 0.5), 0 0 0 4px rgba(0, 0, 0, 0.8)',
              }}
            >
              {/* Plus icon */}
              <svg 
                className="w-7 h-7 text-white drop-shadow-sm" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2.5} 
                  d="M12 4v16m8-8H4" 
                />
              </svg>
            </div>
          </button>
        </Link>
      )}

      {/* Bottom Navigation Bar - 4 items, balanced */}
      <nav 
        className="fixed bottom-0 left-0 right-0 z-50 bg-black/95 backdrop-blur-xl border-t border-white/10"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex items-center justify-around py-2.5 px-6 max-w-md mx-auto">
          
          {/* Home */}
          <Link href="/feed" className="flex-1">
            <button
              className={`w-full flex flex-col items-center gap-1 py-1 transition-all duration-200 active:scale-95 ${
                pathname === '/feed' ? 'text-white' : 'text-white/50 hover:text-white/70'
              }`}
            >
              <svg
                className="w-6 h-6"
                fill={pathname === '/feed' ? 'currentColor' : 'none'}
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={pathname === '/feed' ? 0 : 2}
                  d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                />
              </svg>
              <span className="text-[10px] font-medium">Home</span>
            </button>
          </Link>

          {/* Discover */}
          <Link href="/search" className="flex-1">
            <button 
              className={`w-full flex flex-col items-center gap-1 py-1 transition-all duration-200 active:scale-95 ${
                pathname === '/search' ? 'text-white' : 'text-white/50 hover:text-white/70'
              }`}
            >
              <svg 
                className="w-6 h-6" 
                fill={pathname === '/search' ? 'currentColor' : 'none'} 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={pathname === '/search' ? 0 : 2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <span className="text-[10px] font-medium">Discover</span>
            </button>
          </Link>

          {/* Spacer for FAB */}
          <div className="w-16" />

          {/* Inbox */}
          <Link href="/inbox" className="flex-1">
            <button 
              className={`w-full flex flex-col items-center gap-1 py-1 transition-all duration-200 active:scale-95 ${
                pathname === '/inbox' ? 'text-white' : 'text-white/50 hover:text-white/70'
              }`}
            >
              <div className="relative">
                <svg 
                  className="w-6 h-6" 
                  fill={pathname === '/inbox' ? 'currentColor' : 'none'} 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={pathname === '/inbox' ? 0 : 2}
                    d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                  />
                </svg>
                {/* Notification badge - show when there are unread messages */}
                {/* <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-black" /> */}
              </div>
              <span className="text-[10px] font-medium">Inbox</span>
            </button>
          </Link>

          {/* Profile */}
          <Link href={profilePath} className="flex-1">
            <button 
              className={`w-full flex flex-col items-center gap-1 py-1 transition-all duration-200 active:scale-95 ${
                isProfileActive ? 'text-white' : 'text-white/50 hover:text-white/70'
              }`}
            >
              <div 
                className={`w-6 h-6 rounded-full flex items-center justify-center transition-all duration-200 ${
                  isProfileActive 
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-black' 
                    : ''
                }`}
                style={isProfileActive ? {
                  background: 'linear-gradient(135deg, #8B5CF6 0%, #D946EF 100%)',
                } : {}}
              >
                {isProfileActive ? (
                  <span className="text-[10px] font-bold text-white">
                    {connected && address ? address.charAt(0).toUpperCase() : 'U'}
                  </span>
                ) : (
                  <div className="w-full h-full rounded-full border-2 border-current flex items-center justify-center">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                      />
                    </svg>
                  </div>
                )}
              </div>
              <span className="text-[10px] font-medium">Profile</span>
            </button>
          </Link>

        </div>
      </nav>

      {/* Custom styles for animations */}
      <style jsx global>{`
        @keyframes pulse-slow {
          0%, 100% { opacity: 0.4; transform: scale(1.5); }
          50% { opacity: 0.2; transform: scale(1.8); }
        }
        
        .animate-pulse-slow {
          animation: pulse-slow 2s ease-in-out infinite;
        }
        
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        
        .animate-spin-slow {
          animation: spin-slow 3s linear infinite;
        }
      `}</style>
    </>
  );
}
