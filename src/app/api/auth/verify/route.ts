import { NextRequest, NextResponse } from 'next/server';
import {
  verifySignInOutput,
  consumeNonce,
  createSession,
  createSessionCookie,
} from '@/lib/auth';
import {
  deriveSignInMessageText,
  parseSignInMessage,
} from '@solana/wallet-standard-util';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { input, output } = body;

    if (!input || !output) {
      return NextResponse.json(
        { error: 'Missing SIWS input/output' },
        { status: 400 }
      );
    }

    // Reconstruct Uint8Arrays from the plain arrays sent by the client
    const deserializedOutput = {
      account: {
        ...output.account,
        publicKey: new Uint8Array(output.account.publicKey),
      },
      signature: new Uint8Array(output.signature),
      signedMessage: new Uint8Array(output.signedMessage),
    };

    // Debug: log the signed message text so we can see what the wallet actually signed
    const signedMessageText = new TextDecoder().decode(deserializedOutput.signedMessage);
    console.log('[SIWS verify] input:', JSON.stringify(input));
    console.log('[SIWS verify] signedMessage text:', signedMessageText);
    console.log('[SIWS verify] account.address:', output.account.address);
    console.log('[SIWS verify] publicKey bytes:', deserializedOutput.account.publicKey.length);
    console.log('[SIWS verify] signature bytes:', deserializedOutput.signature.length);

    // Debug: step-by-step verification
    const parsed = parseSignInMessage(deserializedOutput.signedMessage);
    console.log('[SIWS debug] parsed from signedMessage:', JSON.stringify(parsed));
    console.log('[SIWS debug] input sent by client:', JSON.stringify(input));

    if (parsed) {
      console.log('[SIWS debug] domain:', input.domain, '===', parsed.domain, '→', input.domain === parsed.domain);
      console.log('[SIWS debug] statement match:', input.statement === parsed.statement);
      console.log('[SIWS debug] version:', input.version, '===', parsed.version);
      console.log('[SIWS debug] nonce:', input.nonce, '===', parsed.nonce);
      console.log('[SIWS debug] chainId:', input.chainId, '===', parsed.chainId);
      console.log('[SIWS debug] issuedAt:', input.issuedAt, '===', parsed.issuedAt);
      console.log('[SIWS debug] uri:', input.uri, '===', parsed.uri);
      console.log('[SIWS debug] resources:', JSON.stringify(input.resources), '===', JSON.stringify(parsed.resources));
    }

    const derivedText = deriveSignInMessageText(input, deserializedOutput);
    console.log('[SIWS debug] derivedText null?', derivedText === null);
    if (derivedText) {
      const signedText = new TextDecoder().decode(deserializedOutput.signedMessage);
      console.log('[SIWS debug] derived matches signed?', derivedText === signedText);
    }

    // Verify the SIWS output cryptographically
    if (!verifySignInOutput(input, deserializedOutput)) {
      console.error('[SIWS verify] FAILED: cryptographic verification returned false');
      return NextResponse.json({ error: 'Invalid SIWS signature' }, { status: 401 });
    }

    // Get address from the signed output (wallet fills it, not the client input)
    const address = output.account.address;
    if (!address) {
      return NextResponse.json({ error: 'Missing account address in output' }, { status: 400 });
    }

    // Validate nonce is one we issued (nonce is standalone, not bound to address)
    if (!consumeNonce(input.nonce)) {
      console.error('[SIWS verify] FAILED: nonce not found or expired');
      return NextResponse.json({ error: 'Invalid or expired nonce' }, { status: 401 });
    }

    console.log('[SIWS verify] SUCCESS for address:', address);
    const token = createSession(address, 'human');
    const response = NextResponse.json({ success: true, address });
    response.headers.set('Set-Cookie', createSessionCookie(token));
    return response;
  } catch (error) {
    console.error('[SIWS verify] EXCEPTION:', error);
    return NextResponse.json(
      { error: 'Verification failed' },
      { status: 401 }
    );
  }
}
