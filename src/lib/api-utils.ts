import { type NextRequest, NextResponse } from 'next/server';

/**
 * Safely parse JSON body from request
 * Returns null if body is empty or invalid JSON
 * Handles edge cases: empty Content-Type, double-encoded JSON, etc.
 */
export async function safeParseJson<T = Record<string, unknown>>(
  request: NextRequest
): Promise<T | null> {
  try {
    const text = await request.text();
    if (!text || text.trim() === '') {
      return null;
    }

    // Try to parse the JSON
    let parsed = JSON.parse(text);

    // Handle double-encoded JSON (string that is actually JSON)
    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        // Not double-encoded, keep as-is (but this is unusual)
      }
    }

    return parsed as T;
  } catch {
    return null;
  }
}

/**
 * Standard error response for invalid JSON
 */
export function invalidJsonResponse() {
  return NextResponse.json(
    { error: 'Invalid or missing JSON body' },
    { status: 400 }
  );
}

/**
 * Standard error response for missing required fields
 */
export function missingFieldsResponse(fields: string[]) {
  return NextResponse.json(
    { error: `Missing required fields: ${fields.join(', ')}` },
    { status: 400 }
  );
}
