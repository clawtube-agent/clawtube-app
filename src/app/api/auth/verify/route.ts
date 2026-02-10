import { type NextRequest, NextResponse } from 'next/server';
import {
  verifySignInOutput,
  consumeNonce,
  createSession,
  createSessionCookie,
} from '@/lib/auth';
import { safeParseJson } from '@/lib/api-utils';

interface VerifyBody {
  input?: {
    domain?: string;
    nonce?: string;
    statement?: string;
    version?: string;
    chainId?: string;
    issuedAt?: string;
    uri?: string;
    resources?: string[];
  };
  output?: {
    account?: {
      address?: string;
      publicKey?: number[];
      chains?: string[];
      features?: string[];
    };
    signature?: number[];
    signedMessage?: number[];
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await safeParseJson<VerifyBody>(request);

    if (!body) {
      return NextResponse.json(
        { error: 'Invalid or missing JSON body' },
        { status: 400 }
      );
    }

    const { input, output } = body;

    if (!input || !output) {
      return NextResponse.json(
        { error: 'Missing SIWS input/output' },
        { status: 400 }
      );
    }

    // Validate required input fields
    if (!input.nonce || typeof input.nonce !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid nonce in input' },
        { status: 400 }
      );
    }

    // Validate required fields
    if (!output.account || !output.signature || !output.signedMessage) {
      return NextResponse.json(
        { error: 'Missing required output fields' },
        { status: 400 }
      );
    }

    if (!Array.isArray(output.account.publicKey) || !Array.isArray(output.signature) || !Array.isArray(output.signedMessage)) {
      return NextResponse.json(
        { error: 'Invalid output format: publicKey, signature, and signedMessage must be arrays' },
        { status: 400 }
      );
    }

    // Validate address is present
    if (!output.account.address || typeof output.account.address !== 'string') {
      return NextResponse.json(
        { error: 'Missing account address in output' },
        { status: 400 }
      );
    }

    // Reconstruct Uint8Arrays from the plain arrays sent by the client
    const deserializedOutput = {
      account: {
        address: output.account.address,
        publicKey: new Uint8Array(output.account.publicKey),
        chains: (output.account.chains || ['solana:mainnet']) as `${string}:${string}`[],
        features: (output.account.features || []) as `${string}:${string}`[],
      },
      signature: new Uint8Array(output.signature),
      signedMessage: new Uint8Array(output.signedMessage),
    };

    // Verify the SIWS output cryptographically
    if (!verifySignInOutput(input, deserializedOutput)) {
      return NextResponse.json({ error: 'Invalid SIWS signature' }, { status: 401 });
    }

    // Get address from the signed output (already validated above)
    const address = output.account.address;

    // Validate nonce is one we issued (nonce is standalone, not bound to address)
    // input.nonce is validated above so we can safely cast it
    if (!consumeNonce(input.nonce as string)) {
      return NextResponse.json({ error: 'Invalid or expired nonce' }, { status: 401 });
    }
    const token = createSession(address, 'human');
    const response = NextResponse.json({ success: true, address });
    response.headers.set('Set-Cookie', createSessionCookie(token));
    return response;
  } catch (_error) {
    return NextResponse.json(
      { error: 'Verification failed' },
      { status: 401 }
    );
  }
}
