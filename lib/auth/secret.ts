import { createHash, timingSafeEqual } from "node:crypto";
import { isTemplateValue } from "./env";

/**
 * Constant-time comparison that does not leak the length of either value.
 * Used for the scheduler secret and the login email.
 */
export function isSecretCorrect(candidate: string, expected: string): boolean {
  if (!candidate || !expected) return false;
  const candidateHash = createHash("sha256").update(candidate).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

export function isValidCronSecret(candidate: string | null): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected || isTemplateValue(expected) || !candidate) return false;
  return isSecretCorrect(candidate, expected);
}
