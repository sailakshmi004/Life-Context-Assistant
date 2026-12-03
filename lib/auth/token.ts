/**
 * Edge-safe session token verification.
 *
 * Token format: `<userId>.<unixExpirySeconds>.<base64url HMAC-SHA256>`, signed
 * over `<userId>.<expiry>`. The payload is not encrypted — it only contains the
 * user id and expiry, and the signature makes both tamper-evident.
 *
 * This file must stay free of Node-only imports because it is used by
 * `middleware.ts` (Edge runtime).
 */

export interface SessionClaims {
  userId: string;
  expiry: number;
}

function base64UrlToBytes(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    "="
  );
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function verifySessionToken(
  token: string | undefined,
  secret: string
): Promise<SessionClaims | null> {
  if (!token || !secret) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [userId, expiryPart, signaturePart] = parts;
  if (!UUID_PATTERN.test(userId)) return null;

  const expiry = Number(expiryPart);
  if (!Number.isFinite(expiry) || expiry * 1000 < Date.now()) return null;

  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const signature = base64UrlToBytes(signaturePart);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      signature as unknown as BufferSource,
      encoder.encode(`${userId}.${expiryPart}`)
    );
    return valid ? { userId, expiry } : null;
  } catch {
    return null;
  }
}
