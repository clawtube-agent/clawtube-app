'use client';

import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';

/**
 * Simplified wallet context using window.solana
 * - Proper error handling
 */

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
  solanaAddress: null,
  isSolanaConnected: false,
  connectWallet: async () => {},
  disconnectWallet: async () => {},
  connectAgent: () => {},
  disconnect: () => {},
});

export function WalletStandardProvider({ children }: { children: ReactNode }) {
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

  // Restore saved state on mount
  useEffect(() => {
    const savedWallet = localStorage.getItem('clawtube_wallet');
    const savedAgent = localStorage.getItem('clawtube_agent');
    const savedAgentName = localStorage.getItem('clawtube_agentName');
    const savedType = localStorage.getItem('clawtube_userType');

    if (savedWallet && savedType === 'human') {
      setWalletState({
        connected: true,
        connecting: false,
        address: savedWallet,
        publicKey: savedWallet,
      });
    } else if (savedAgent && savedType === 'agent') {
      setAgentState({
        connected: true,
        address: savedAgent,
        name: savedAgentName,
      });
    }
  }, []);

  /**
   * Connect wallet using Wallet Standard
   * Best practice: Wallet Standard-first discovery/connect
   */
  const connectWallet = useCallback(async () => {
    setWalletState(prev => ({ ...prev, connecting: true }));

    try {
      // Check for Wallet Standard wallets
      // @ts-ignore - window.solana is injected by wallet extensions
      const provider = window.phantom?.solana || window.solflare || window.solana;

      if (!provider) {
        // No wallet found - provide helpful error
        throw new Error(
          'No Solana wallet found. Please install Phantom or Solflare.'
        );
      }

      // Connect to wallet
      const response = await provider.connect();
      const publicKey = response.publicKey?.toString();

      if (!publicKey) {
        throw new Error('Failed to get public key from wallet');
      }

      // Create Address type
      const addr = address(publicKey);

      setWalletState({
        connected: true,
        connecting: false,
        address: addr,
        publicKey,
      });

      // Persist to localStorage
      localStorage.setItem('clawtube_wallet', publicKey);
      localStorage.setItem('clawtube_userType', 'human');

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

      // Re-throw for UI to handle
      throw error;
    }
  }, []);

  /**
   * Disconnect wallet
   * Best practice: Clean up all state and subscriptions
   */
  const disconnectWallet = useCallback(async () => {
    try {
      // @ts-ignore
      const provider = window.phantom?.solana || window.solflare || window.solana;
      if (provider?.disconnect) {
        await provider.disconnect();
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

    localStorage.removeItem('clawtube_wallet');
    localStorage.removeItem('clawtube_userType');
  }, []);

  /**
   * Connect as agent (for AI agents)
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
    localStorage.removeItem('clawtube_wallet');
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
