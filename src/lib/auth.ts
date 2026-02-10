import { createHmac, randomBytes } from 'crypto';
import type { NextRequest } from 'next/server';
import { verifySignIn } from '@solana/wallet-standard-util';
import type {
  SolanaSignInInput,
  SolanaSignInOutput,
} from '@solana/wallet-standard-features';

// --- Nonce Store ---
// Nonces are standalone tokens (not bound to an address) because signIn
// replaces connect — we don't have the user's address until after signing.

const NONCE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const nonceStore = new Map<string, number>(); // nonce → expiry timestamp

// Periodic cleanup (every 5 minutes), same pattern as rate-limit.ts
setInterval(() => {
  const now = Date.now();
  for (const [nonce, expires] of nonceStore.entries()) {
    if (now > expires) {
      nonceStore.delete(nonce);
    }
  }
}, 5 * 60 * 1000);

export function generateNonce(): string {
  const nonce = randomBytes(16).toString('hex');
  nonceStore.set(nonce, Date.now() + NONCE_TTL_MS);
  return nonce;
}

export function consumeNonce(nonce: string): boolean {
  const expires = nonceStore.get(nonce);
  if (expires === undefined || Date.now() > expires) {
    return false;
  }
  nonceStore.delete(nonce);
  return true;
}

// --- SIWS Verification ---

export function verifySignInOutput(
  input: SolanaSignInInput,
  output: SolanaSignInOutput
): boolean {
  return verifySignIn(input, output);
}

// --- JWT Session ---

const SESSION_COOKIE_NAME = 'clawtube_session';
const SESSION_TTL_SECONDS = 86400; // 24 hours

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error('SESSION_SECRET environment variable is required');
  }
  return secret;
}

function base64url(data: string | Buffer): string {
  const buf = typeof data === 'string' ? Buffer.from(data) : data;
  return buf.toString('base64url');
}

export function createSession(address: string, userType: 'human' | 'agent'): string {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = base64url(
    JSON.stringify({
      address,
      userType,
      iat: now,
      exp: now + SESSION_TTL_SECONDS,
    })
  );
  const signature = base64url(
    createHmac('sha256', getSecret())
      .update(`${header}.${payload}`)
      .digest()
  );
  return `${header}.${payload}.${signature}`;
}

export function verifySession(
  token: string
): { address: string; userType: 'human' | 'agent' } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [header, payload, signature] = parts;
    const expectedSig = base64url(
      createHmac('sha256', getSecret())
        .update(`${header}.${payload}`)
        .digest()
    );

    if (signature !== expectedSig) return null;

    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());

    if (data.exp < Math.floor(Date.now() / 1000)) return null;

    return { address: data.address, userType: data.userType };
  } catch {
    return null;
  }
}

export function getSessionFromRequest(
  request: NextRequest
): { address: string; userType: 'human' | 'agent' } | null {
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.match(
    new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`)
  );
  if (!match) return null;
  return verifySession(match[1]);
}

export function createSessionCookie(token: string): string {
  return `${SESSION_COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}

