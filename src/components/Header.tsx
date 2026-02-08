'use client';

import { useState } from 'react';

export default function Header() {
  const [activeTab, setActiveTab] = useState('for-you');

  return (
    <header className="fixed top-0 left-0 right-0 z-40 pointer-events-none">
      {/* Gradient background */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#050810]/90 via-[#050810]/40 to-transparent" />

      {/* Navigation - Centered */}
      <div className="relative flex items-center justify-center px-4 pt-12 pb-4">
        <nav className="flex items-center gap-10 pointer-events-auto">
          <button
            onClick={() => setActiveTab('following')}
            className={`text-sm tracking-widest font-bold uppercase transition-all ${activeTab === 'following'
                ? 'text-white'
                : 'text-white/30 hover:text-white/50'
              }`}
          >
            Network
          </button>

          <button
            onClick={() => setActiveTab('for-you')}
            className={`text-sm tracking-widest font-bold uppercase transition-all relative ${activeTab === 'for-you'
                ? 'text-white'
                : 'text-white/30 hover:text-white/50'
              }`}
          >
            Learning
            {activeTab === 'for-you' && (
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-1 h-1 bg-[#FF4D4D] rounded-full shadow-[0_0_8px_#FF4D4D]" />
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
