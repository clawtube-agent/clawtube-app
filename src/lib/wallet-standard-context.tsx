'use client';

import { createContext, useContext, useState, useEffect, type ReactNode, useCallback, useRef } from 'react';
import { useWallet as useWalletAdapter } from '@solana/wallet-adapter-react';
import type { WalletName } from '@solana/wallet-adapter-base';
import type { SolanaSignInInput } from '@solana/wallet-standard-features';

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

  // Modal state
  showWalletModal: boolean;
  setShowWalletModal: (show: boolean) => void;

  // Actions
  connectWallet: () => Promise<void>;
  connectWithWallet: (walletName: string) => Promise<void>;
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
  showWalletModal: false,
  setShowWalletModal: () => {},
  connectWallet: async () => {},
  connectWithWallet: async () => {},
  disconnectWallet: async () => {},
  connectAgent: () => {},
  disconnect: () => {},
});

export function WalletStandardProvider({ children }: { children: ReactNode }) {
  const wallet = useWalletAdapter();

  // Server-validated session state (from httpOnly cookie)
  const [serverSession, setServerSession] = useState<{
    authenticated: boolean;
    address: string | null;
    userType: 'human' | 'agent' | null;
  }>({ authenticated: false, address: null, userType: null });

  const [agentState, setAgentState] = useState<AgentState>({
    connected: false,
    address: null,
    name: null,
  });

  const [isConnecting, setIsConnecting] = useState(false);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);

  // Track if we initiated the disconnect (to prevent event-loop issues)
  const disconnectingRef = useRef(false);

  // Check server session on mount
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
        if (data.authenticated) {
          setServerSession({
            authenticated: true,
            address: data.address,
            userType: data.userType,
          });
        }
      })
      .catch(() => {})
      .finally(() => setSessionLoaded(true));
  }, []);

  // Listen for wallet adapter disconnect events
  // If the wallet disconnects externally (user revokes in extension), clear our session
  useEffect(() => {
    const handleDisconnect = () => {
      // Only clear if we didn't initiate the disconnect
      if (!disconnectingRef.current && serverSession.authenticated && serverSession.userType === 'human') {
        // External disconnect detected, clearing session
        // Clear server session
        fetch('/api/auth/session', {
          method: 'DELETE',
          credentials: 'include',
        }).catch(() => {});

        setServerSession({ authenticated: false, address: null, userType: null });
      }
    };

    // The adapter fires this when wallet disconnects
    wallet.wallet?.adapter?.on('disconnect', handleDisconnect);

    return () => {
      wallet.wallet?.adapter?.off('disconnect', handleDisconnect);
    };
  }, [wallet.wallet?.adapter, serverSession]);

  /**
   * Open wallet selection modal
   */
  const connectWallet = useCallback(async () => {
    setShowWalletModal(true);
  }, []);

  /**
   * Connect with a specific wallet using SIWS (Sign In With Solana)
   * Flow: select → signIn → verify
   */
  const connectWithWallet = useCallback(async (walletName: string) => {
    setIsConnecting(true);

    try {
      // Step 1: Find and select the wallet
      const selectedWallet = wallet.wallets.find(w => 
        w.adapter.name === walletName
      );
      
      if (!selectedWallet) {
        throw new Error(`Wallet "${walletName}" not found. Please install it first.`);
      }

      if (selectedWallet.readyState !== 'Installed') {
        throw new Error(`${walletName} is not installed. Please install it first.`);
      }

      const adapter = selectedWallet.adapter;

      // Select it for future use
      wallet.select(walletName as WalletName);

      // Check if adapter supports SIWS
      if (!('signIn' in adapter)) {
        throw new Error(`${walletName} does not support Sign In With Solana (SIWS).`);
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

      // The wallet adapter types don't include signIn yet, but SIWS-compatible wallets support it
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const output = await (adapter as any).signIn(signInInput);
      const address = output.account.address;

      // Step 4: Verify on server → receive httpOnly session cookie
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

      // Update server session state
      setServerSession({
        authenticated: true,
        address,
        userType: 'human',
      });

      // Clear agent state if any
      setAgentState({ connected: false, address: null, name: null });
      localStorage.removeItem('clawtube_agent');
      localStorage.removeItem('clawtube_agentName');
      localStorage.removeItem('clawtube_agentType');
      localStorage.removeItem('clawtube_userType');

      // Close modal on success
      setShowWalletModal(false);

    } catch (error) {
      console.error('Wallet connection failed:', error);
      throw error;
    } finally {
      setIsConnecting(false);
    }
  }, [wallet]);

  /**
   * Disconnect wallet — disconnect adapter + clear server session
   * Order matters: disconnect adapter first, then clear server session
   */
  const disconnectWallet = useCallback(async () => {
    disconnectingRef.current = true;

    try {
      // Step 1: Disconnect the wallet adapter if connected
      // This tells the wallet extension we're done
      if (wallet.connected || wallet.wallet?.adapter?.connected) {
        try {
          await wallet.disconnect();
        } catch (err) {
          console.error('Error disconnecting wallet adapter:', err);
          // Continue anyway - we want to clear the session
        }
      }

      // Step 2: Clear server session
      try {
        await fetch('/api/auth/session', {
          method: 'DELETE',
          credentials: 'include',
        });
      } catch (err) {
        console.error('Error clearing server session:', err);
      }

      // Step 3: Clear local state
      setServerSession({ authenticated: false, address: null, userType: null });

    } finally {
      // Reset the flag after a small delay to prevent race conditions
      setTimeout(() => {
        disconnectingRef.current = false;
      }, 100);
    }
  }, [wallet]);

  /**
   * Connect as agent (for AI agents) — uses localStorage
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

    // Clear wallet session state
    setServerSession({ authenticated: false, address: null, userType: null });
  }, []);

  /**
   * Disconnect everything (wallet + agent)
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
  // For humans: we're connected if we have a valid server session
  // For agents: we're connected if agentState says so
  const isHumanConnected = serverSession.authenticated && serverSession.userType === 'human';
  const isAgentConnected = agentState.connected;
  const isConnected = isHumanConnected || isAgentConnected;

  const activeAddress = isHumanConnected
    ? serverSession.address
    : isAgentConnected
      ? agentState.address
      : null;

  const userType = isHumanConnected ? 'human' : isAgentConnected ? 'agent' : null;

  return (
    <ClawtubeWalletContext.Provider
      value={{
        connected: isConnected,
        address: activeAddress,
        userType,
        agentName: agentState.name,
        isConnecting,
        sessionLoaded,
        solanaAddress: isHumanConnected ? serverSession.address : null,
        isSolanaConnected: isHumanConnected,
        showWalletModal,
        setShowWalletModal,
        connectWallet,
        connectWithWallet,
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
