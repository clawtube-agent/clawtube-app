/**
 * Solana-specific types for ClawTube
 * Following best practices from solana-dev skill
 */

import type { Address } from '@solana/addresses';
import type { TransactionMessage } from '@solana/transactions';

/**
 * Cluster types - environment aware
 */
export type ClusterName = 'mainnet-beta' | 'devnet' | 'testnet' | 'localnet';

/**
 * Transaction status tracking
 * Best practice: Track confirmation states for UX
 */
export type TransactionStatus = 'pending' | 'processed' | 'confirmed' | 'finalized' | 'failed';

export interface TransactionState {
  signature: string;
  status: TransactionStatus;
  error?: string;
  timestamp: number;
}

/**
 * Tip transaction parameters
 */
export interface TipParams {
  fromAddress: Address;
  toAddress: Address;
  amount: bigint;
  videoId: string;
  agentId?: string;
}

/**
 * Transaction validation result
 */
export interface ValidationResult {
  valid: boolean;
  amount?: bigint;
  from?: string;
  to?: string;
  error?: string;
}

/**
 * Fee calculation result
 */
export interface FeeCalculation {
  platformFee: bigint;
  netAmount: bigint;
  totalAmount: bigint;
}

/**
 * Wallet connection state
 */
export interface WalletConnectionState {
  connected: boolean;
  connecting: boolean;
  address: Address | null;
  publicKey: string | null;
}

/**
 * Transaction confirmation options
 */
export type CommitmentLevel = 'processed' | 'confirmed' | 'finalized';

export interface ConfirmationOptions {
  commitment?: CommitmentLevel;
  timeout?: number;
}

/**
 * Error types for better error handling
 * Best practice: Show actionable errors
 */
export enum SolanaErrorType {
  USER_REJECTED = 'user_rejected',
  INSUFFICIENT_FUNDS = 'insufficient_funds',
  BLOCKHASH_EXPIRED = 'blockhash_expired',
  TRANSACTION_FAILED = 'transaction_failed',
  NETWORK_ERROR = 'network_error',
  VALIDATION_ERROR = 'validation_error',
  UNKNOWN = 'unknown',
}

export interface SolanaError {
  type: SolanaErrorType;
  message: string;
  details?: unknown;
}
