/**
 * Edge-safe auth configuration helpers. Must not import Node-only modules.
 */

export const SESSION_COOKIE_NAME = "awarely_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

const DEV_SESSION_SECRET = "awarely-local-dev-secret-please-change";

/**
 * Detects unset values and the placeholder strings shipped in .env.example.
 * Treating these as configured in production would leave the app unlocked with
 * a publicly documented passcode.
 */
export function isTemplateValue(value: string | undefined): boolean {
  if (!value) return true;
  const normalized = value.trim().toLowerCase();
  return (
    normalized.includes("replace-with") ||
    normalized.includes("change-me") ||
    normalized.includes("please-change") ||
    normalized.includes("insecure") ||
    normalized.includes("your-project") ||
    normalized.includes("your-domain") ||
    normalized.includes("your-service-role") ||
    normalized.includes("your-weatherapi") ||
    normalized.includes("example.com") ||
    normalized === "your-anon-public-key"
  );
}

export function getSessionSecret(): string {
  const secret = process.env.APP_SESSION_SECRET;
  if (secret && secret.length >= 16 && !isTemplateValue(secret)) return secret;
  if (process.env.NODE_ENV !== "production") return DEV_SESSION_SECRET;
  return "";
}

/**
 * The single account's sign-in email. Compared case-insensitively.
 */
export function getLoginEmail(): string {
  const email = process.env.APP_LOGIN_EMAIL;
  if (!email || isTemplateValue(email)) return "";
  const normalized = email.trim().toLowerCase();
  return normalized.includes("@") ? normalized : "";
}

/**
 * scrypt hash of the account password, produced by `npm run hash-password`.
 * Format: `scrypt:<saltHex>:<hashHex>`.
 */
export function getPasswordHash(): string {
  const hash = process.env.APP_PASSWORD_HASH;
  if (!hash || isTemplateValue(hash)) return "";
  const normalized = hash.trim();
  return normalized.startsWith("scrypt:") ? normalized : "";
}
