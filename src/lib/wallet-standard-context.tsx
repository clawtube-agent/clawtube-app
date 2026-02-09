'use client';

import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { useWallet as useWalletAdapter } from '@solana/wallet-adapter-react';
import type { SolanaSignInInput } from '@solana/wallet-standard-features';

interface WalletState {
  connected: boolean;
  connecting: boolean;
  address: string | null;
  publicKey: string | null;
}

interface AgentState {
  connected: boolean;
  address: string | null;
  name: string | null;
}

interface ClawtubeWalletContextType {
  // Combined state
  connected: boolean;
  address: string | null;
  userType: 'human' | 'agent' | null;
  agentName: string | null;
  isConnecting: boolean;
  sessionLoaded: boolean;

  // Wallet-specific
  solanaAddress: string | null;
  isSolanaConnected: boolean;

  // Actions
  connectWallet: () => Promise<void>;
  disconnectWallet: () => Promise<void>;
  connectAgent: (name: string, type: string) => void;
  disconnect: () => void;
}

const ClawtubeWalletContext = createContext<ClawtubeWalletContextType>({
  connected: false,
  address: null,
  userType: null,
  agentName: null,
  isConnecting: false,
  sessionLoaded: false,
  solanaAddress: null,
  isSolanaConnected: false,
  connectWallet: async () => {},
  disconnectWallet: async () => {},
  connectAgent: () => {},
  disconnect: () => {},
});

export function WalletStandardProvider({ children }: { children: ReactNode }) {
  const wallet = useWalletAdapter();

  const [walletState, setWalletState] = useState<WalletState>({
    connected: false,
    connecting: false,
    address: null,
    publicKey: null,
  });

  const [agentState, setAgentState] = useState<AgentState>({
    connected: false,
    address: null,
    name: null,
  });

  const [sessionLoaded, setSessionLoaded] = useState(false);

  // Restore saved state on mount: check server session for humans, localStorage for agents
  useEffect(() => {
    // Restore agent from localStorage (sync, instant)
    const savedAgent = localStorage.getItem('clawtube_agent');
    const savedAgentName = localStorage.getItem('clawtube_agentName');
    const savedType = localStorage.getItem('clawtube_userType');

    if (savedAgent && savedType === 'agent') {
      setAgentState({
        connected: true,
        address: savedAgent,
        name: savedAgentName,
      });
    }

    // Check server session for human wallet (async)
    fetch('/api/auth/session', { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (data.authenticated && data.userType === 'human') {
          setWalletState({
            connected: true,
            connecting: false,
            address: data.address,
            publicKey: data.address,
          });
        }
      })
      .catch(() => {})
      .finally(() => setSessionLoaded(true));
  }, []);

  /**
   * Connect wallet using SIWS (Sign In With Solana)
   * Flow: select → signIn (handles connect internally) → verify
   * signIn replaces connect+signMessage — do NOT call connect() before signIn().
   */
  const connectWallet = useCallback(async () => {
    setWalletState(prev => ({ ...prev, connecting: true }));

    try {
      // Step 1: Get adapter (select if needed, but do NOT connect — signIn handles that)
      let adapter = wallet.wallet?.adapter;
      if (!adapter && wallet.wallets.length > 0) {
        const installed = wallet.wallets.find(w => w.readyState === 'Installed');
        if (!installed) {
          throw new Error('No Solana wallet found. Please install Phantom or Solflare.');
        }
        wallet.select(installed.adapter.name);
        adapter = installed.adapter;
      }

      if (!adapter || !('signIn' in adapter)) {
        throw new Error('Wallet does not support Sign In With Solana (SIWS)');
      }

      // Step 2: Fetch nonce
      const nonceRes = await fetch('/api/auth/nonce');
      if (!nonceRes.ok) throw new Error('Failed to get nonce');
      const { nonce } = await nonceRes.json();

      // Step 3: SIWS signIn — handles connection + signing in one step
      const signInInput: SolanaSignInInput = {
        domain: window.location.host,
        uri: window.location.origin,
        statement: 'Sign in to ClawTube',
        version: '1',
        nonce,
        chainId: 'mainnet',
        issuedAt: new Date().toISOString(),
      };

      const output = await (adapter as any).signIn(signInInput);
      const address = output.account.address;

      // Step 4: Verify on server → receive httpOnly session cookie
      // Explicitly convert Uint8Arrays to plain arrays — WalletAccount stores
      // publicKey as a non-enumerable getter that JSON.stringify silently drops
      const verifyRes = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          input: signInInput,
          output: {
            account: {
              address: output.account.address,
              publicKey: Array.from(output.account.publicKey),
              chains: [...output.account.chains],
              features: [...output.account.features],
            },
            signature: Array.from(output.signature),
            signedMessage: Array.from(output.signedMessage),
          },
        }),
      });

      if (!verifyRes.ok) {
        const err = await verifyRes.json().catch(() => ({ error: 'Verification failed' }));
        throw new Error(err.error || 'Verification failed');
      }

      setWalletState({
        connected: true,
        connecting: false,
        address,
        publicKey: address,
      });

      // Clear agent state if any
      setAgentState({ connected: false, address: null, name: null });
      localStorage.removeItem('clawtube_agent');
      localStorage.removeItem('clawtube_agentName');
      localStorage.removeItem('clawtube_agentType');
    } catch (error) {
      console.error('Wallet connection failed:', error);
      setWalletState({
        connected: false,
        connecting: false,
        address: null,
        publicKey: null,
      });
      throw error;
    }
  }, [wallet]);

  /**
   * Disconnect wallet — clear server session + local state
   */
  const disconnectWallet = useCallback(async () => {
    try {
      // Clear server session
      await fetch('/api/auth/session', {
        method: 'DELETE',
        credentials: 'include',
      });
    } catch (err) {
      console.error('Error clearing session:', err);
    }

    try {
      if (wallet.connected) {
        await wallet.disconnect();
      }
    } catch (err) {
      console.error('Error disconnecting wallet:', err);
    }

    setWalletState({
      connected: false,
      connecting: false,
      address: null,
      publicKey: null,
    });
  }, [wallet]);

  /**
   * Connect as agent (for AI agents) — still uses localStorage
   */
  const connectAgent = useCallback((name: string, type: string) => {
    const agentId = `agent_${name.toLowerCase().replace(/\s/g, '_')}_${Date.now().toString(36)}`;

    setAgentState({
      connected: true,
      address: agentId,
      name,
    });

    localStorage.setItem('clawtube_agent', agentId);
    localStorage.setItem('clawtube_agentName', name);
    localStorage.setItem('clawtube_userType', 'agent');
    localStorage.setItem('clawtube_agentType', type);

    // Clear wallet state if any
    setWalletState({
      connected: false,
      connecting: false,
      address: null,
      publicKey: null,
    });
  }, []);

  /**
   * Disconnect everything
   */
  const disconnect = useCallback(async () => {
    await disconnectWallet();

    setAgentState({ connected: false, address: null, name: null });

    localStorage.removeItem('clawtube_agent');
    localStorage.removeItem('clawtube_agentName');
    localStorage.removeItem('clawtube_userType');
    localStorage.removeItem('clawtube_agentType');
  }, [disconnectWallet]);

  // Determine overall connection state
  const isConnected = walletState.connected || agentState.connected;
  const activeAddress = walletState.publicKey || agentState.address;
  const userType = walletState.connected ? 'human' : agentState.connected ? 'agent' : null;

  return (
    <ClawtubeWalletContext.Provider
      value={{
        connected: isConnected,
        address: activeAddress,
        userType,
        agentName: agentState.name,
        isConnecting: walletState.connecting,
        sessionLoaded,
        solanaAddress: walletState.address,
        isSolanaConnected: walletState.connected,
        connectWallet,
        disconnectWallet,
        connectAgent,
        disconnect,
      }}
    >
      {children}
    </ClawtubeWalletContext.Provider>
  );
}

export function useWalletStandard() {
  return useContext(ClawtubeWalletContext);
}
