import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SCHEME = "scrypt";
const KEY_LENGTH = 64;
const MAX_PASSWORD_LENGTH = 1024;

/**
 * Hashes a password with scrypt (Node built-in, no extra dependency).
 * Output format: `scrypt:<saltHex>:<hashHex>` — safe to store in .env.
 * Colons are used deliberately: `$` is expanded by dotenv/Docker/env loaders.
 */
export function hashPassword(
  password: string,
  saltHex: string = randomBytes(16).toString("hex")
): string {
  if (password.length === 0) throw new Error("Password must not be empty");
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`Password must be at most ${MAX_PASSWORD_LENGTH} characters`);
  }

  const derived = scryptSync(password.normalize("NFKC"), saltHex, KEY_LENGTH);
  return `${SCHEME}:${saltHex}:${derived.toString("hex")}`;
}

/**
 * Verifies a password against a stored `scrypt:...` hash using a
 * constant-time comparison. Returns false for malformed hashes.
 */
export function verifyPassword(
  password: string,
  stored: string | null | undefined
): boolean {
  if (!password || !stored) return false;
  if (password.length > MAX_PASSWORD_LENGTH) return false;

  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== SCHEME) return false;

  const [, saltHex, hashHex] = parts;
  if (!/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(hashHex)) {
    return false;
  }

  const expected = Buffer.from(hashHex, "hex");
  if (expected.length === 0) return false;

  const actual = scryptSync(
    password.normalize("NFKC"),
    saltHex,
    expected.length
  );

  return timingSafeEqual(expected, actual);
}
