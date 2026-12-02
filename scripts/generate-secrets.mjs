#!/usr/bin/env node
/**
 * Prints the secrets Awarely needs. Run with `npm run generate:secrets`.
 * Nothing is written to disk — copy the values into your .env file.
 */
import { randomBytes, scryptSync } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const webpush = require("web-push");

const sessionSecret = randomBytes(32).toString("hex");
const cronSecret = randomBytes(32).toString("hex");
const loginPassword = randomBytes(12).toString("base64url");

const salt = randomBytes(16).toString("hex");
const passwordHash = `scrypt:${salt}:${scryptSync(
  loginPassword.normalize("NFKC"),
  salt,
  64
).toString("hex")}`;

const vapid = webpush.generateVAPIDKeys();

console.log(`
# ---- Copy these into .env (never commit them) ----

# Sign-in account (single user). Change the email to yours.
APP_LOGIN_EMAIL=you@your-domain.com

# scrypt hash of the password below. To change the password later:
#   npm run hash-password -- "new password"
APP_PASSWORD_HASH=${passwordHash}

# Generated sign-in password (shown once). Change it if you prefer.
# PASSWORD: ${loginPassword}

# Session cookie signing key
APP_SESSION_SECRET=${sessionSecret}

# Scheduler <-> app shared secret
CRON_SECRET=${cronSecret}

# Web Push VAPID keys
VAPID_PUBLIC_KEY=${vapid.publicKey}
VAPID_PRIVATE_KEY=${vapid.privateKey}
VAPID_SUBJECT=mailto:you@your-domain.com

# Tip: for HTTPS without a domain, set SITE_ADDRESS to
#   awarely.<YOUR_SERVER_PUBLIC_IP>.sslip.io
`);
