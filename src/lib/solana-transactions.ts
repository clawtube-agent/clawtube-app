import { PublicKey, Transaction, SystemProgram, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { solanaClient } from './solana-client';

/**
 * Platform fee configuration
 */
export const PLATFORM_FEE_PERCENT = 0.05; // 5%
export const PLATFORM_WALLET = new PublicKey(
  process.env.NEXT_PUBLIC_PLATFORM_WALLET || '11111111111111111111111111111111'
);

/**
 * Calculate platform fee and net amount
 */
export function calculateFees(amount: number): {
  platformFee: number;
  netAmount: number;
} {
  const platformFee = amount * PLATFORM_FEE_PERCENT;
  const netAmount = amount - platformFee;
  return { platformFee, netAmount };
}

/**
 * Build a tip transaction with platform fee
 */
export async function buildTipTransaction(params: {
  fromAddress: string;
  toAddress: string;
  amount: number; // in lamports
}): Promise<Transaction> {
  const { fromAddress, toAddress, amount } = params;

  // Calculate fees
  const { platformFee, netAmount } = calculateFees(amount);

  const transaction = new Transaction();

  // Add creator payment instruction
  transaction.add(
    SystemProgram.transfer({
      fromPubkey: new PublicKey(fromAddress),
      toPubkey: new PublicKey(toAddress),
      lamports: Math.floor(netAmount),
    })
  );

  // Add platform fee instruction
  transaction.add(
    SystemProgram.transfer({
      fromPubkey: new PublicKey(fromAddress),
      toPubkey: PLATFORM_WALLET,
      lamports: Math.floor(platformFee),
    })
  );

  // Get recent blockhash
  const { blockhash } = await solanaClient.connection.getLatestBlockhash('finalized');
  transaction.recentBlockhash = blockhash;
  transaction.feePayer = new PublicKey(fromAddress);

  return transaction;
}

/**
 * Validate transaction signature on-chain
 * CRITICAL: Always validate signatures server-side
 */
export async function validateTransactionSignature(
  signature: string
): Promise<{
  valid: boolean;
  amount?: number;
  from?: string;
  to?: string;
  error?: string;
}> {
  try {
    // Get transaction details
    const transaction = await solanaClient.connection.getTransaction(signature, {
      maxSupportedTransactionVersion: 0,
    });

    if (!transaction) {
      return { valid: false, error: 'Transaction not found' };
    }

    // Check if transaction succeeded
    if (transaction.meta?.err) {
      return { valid: false, error: 'Transaction failed on-chain' };
    }

    // Parse transaction to extract transfer details
    const postBalances = transaction.meta?.postBalances || [];
    const preBalances = transaction.meta?.preBalances || [];

    if (postBalances.length === 0 || preBalances.length === 0) {
      return { valid: false, error: 'Invalid transaction structure' };
    }

    // Calculate amount transferred
    const amount = Math.abs(preBalances[0] - postBalances[0]);

    return {
      valid: true,
      amount,
      from: transaction.transaction.message.getAccountKeys().get(0)?.toString(),
      to: transaction.transaction.message.getAccountKeys().get(1)?.toString(),
    };
  } catch (error) {
    console.error('Error validating transaction:', error);
    return { valid: false, error: 'Failed to validate transaction' };
  }
}

/**
 * Wait for transaction confirmation
 */
export async function confirmTransaction(
  signature: string,
  commitment: 'processed' | 'confirmed' | 'finalized' = 'confirmed'
): Promise<{ confirmed: boolean; error?: string }> {
  try {
    const result = await solanaClient.connection.confirmTransaction(signature, commitment);

    if (result.value.err) {
      return { confirmed: false, error: 'Transaction failed' };
    }

    return { confirmed: true };
  } catch (error) {
    console.error('Error confirming transaction:', error);
    return { confirmed: false, error: 'Failed to check confirmation' };
  }
}
