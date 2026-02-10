import { Connection, clusterApiUrl, type Cluster } from '@solana/web3.js';

/**
 * Simplified Solana client using @solana/web3.js
 * Environment-aware cluster configuration
 */

export type ClusterName = 'mainnet-beta' | 'devnet' | 'testnet' | 'localnet';

export interface ClusterConfig {
  name: ClusterName;
  endpoint: string;
}

/**
 * Get cluster configuration based on environment
 * Defaults to devnet for safety
 */
export function getClusterConfig(): ClusterConfig {
  const env = (process.env.NEXT_PUBLIC_SOLANA_CLUSTER || 'devnet') as Cluster;
  const customRpc = process.env.NEXT_PUBLIC_SOLANA_RPC_URL;

  // Use custom RPC if provided
  if (customRpc) {
    return {
      name: env as ClusterName,
      endpoint: customRpc,
    };
  }

  // Use standard cluster URLs
  return {
    name: env as ClusterName,
    endpoint: clusterApiUrl(env),
  };
}

/**
 * Create Solana connection
 */
export function createSolanaClient() {
  const config = getClusterConfig();
  const connection = new Connection(config.endpoint, 'confirmed');

  return {
    connection,
    cluster: config.name,
  };
}

/**
 * Export singleton client for use across the app
 */
export const solanaClient = createSolanaClient();
