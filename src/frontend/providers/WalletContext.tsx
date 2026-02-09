'use client';

// Re-export from the single source of truth — wallet-standard-context
// All wallet state, SIWS auth, and session management lives there.
import { useWalletStandard } from '@/lib/wallet-standard-context';

export function useWallet() {
  return useWalletStandard();
}
