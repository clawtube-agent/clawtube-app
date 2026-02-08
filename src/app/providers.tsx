'use client';

import React from 'react';

// Simple provider wrapper - Solana client is initialized as needed
export function SolanaProviders({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
