#!/usr/bin/env node
/**
 * Prints an APP_PASSWORD_HASH for the login password.
 *
 *   npm run hash-password -- "your new password"
 *
 * Copy the single output line into .env, then restart the app:
 *   pm2 restart awarely --update-env
 */
import { randomBytes, scryptSync } from "node:crypto";

const password = process.argv[2];

if (!password) {
  console.error(
    'Usage: npm run hash-password -- "your new password"\n' +
      "Use quotes if the password contains spaces."
  );
  process.exit(1);
}

if (password.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}

const salt = randomBytes(16).toString("hex");
const hash = scryptSync(password.normalize("NFKC"), salt, 64).toString("hex");

console.log(`APP_PASSWORD_HASH=scrypt:${salt}:${hash}`);
