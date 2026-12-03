#!/usr/bin/env node
/**
 * One-time multi-user backfill.
 *
 * 1. Ensures the owner account exists (APP_LOGIN_EMAIL + APP_PASSWORD_HASH).
 * 2. Assigns every row that predates multi-user support to that owner.
 * 3. Copies the old singleton app_settings row into the owner's user_settings.
 *
 * Usage:
 *   node scripts/backfill-owner.mjs
 *   node scripts/backfill-owner.mjs --email you@example.com   # override
 *   node scripts/backfill-owner.mjs --update-password         # reset from env
 *
 * Safe to re-run: it only fills rows whose user_id is still NULL.
 */
import fs from "node:fs";

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env");

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const emailArgIndex = process.argv.indexOf("--email");
const email = (
  emailArgIndex > -1 ? process.argv[emailArgIndex + 1] : process.env.APP_LOGIN_EMAIL
)?.trim().toLowerCase();

if (!url || !key) {
  console.error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
  process.exit(1);
}
if (!email) {
  console.error("APP_LOGIN_EMAIL (or --email) is required.");
  process.exit(1);
}

const headers = {
  apikey: key,
  Authorization: `Bearer ${key}`,
  "Content-Type": "application/json",
  Prefer: "return=representation",
};

async function api(path, init = {}) {
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { ...headers, ...(init.headers || {}) },
  });
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(`${path} -> HTTP ${response.status}: ${text.slice(0, 300)}`);
  }
  return body;
}

async function main() {
  // 1. Owner account
  let owner = (await api(`users?email=eq.${encodeURIComponent(email)}&select=*`))[0];

  if (!owner) {
    const hash = process.env.APP_PASSWORD_HASH;
    if (!hash || !hash.startsWith("scrypt:")) {
      console.error(
        "APP_PASSWORD_HASH is missing or not in scrypt:<salt>:<hash> format.\n" +
          "Generate one with: npm run hash-password -- \"your password\""
      );
      process.exit(1);
    }
    const name = email.split("@")[0];
    owner = (
      await api("users", {
        method: "POST",
        body: JSON.stringify({ email, name, password_hash: hash }),
      })
    )[0];
    console.log(`Created owner account: ${owner.email}`);
  } else {
    console.log(`Owner account already exists: ${owner.email}`);

    if (process.argv.includes("--update-password")) {
      const hash = process.env.APP_PASSWORD_HASH;
      if (!hash || !hash.startsWith("scrypt:")) {
        console.error("APP_PASSWORD_HASH is missing or malformed.");
        process.exit(1);
      }
      await api(`users?id=eq.${owner.id}`, {
        method: "PATCH",
        body: JSON.stringify({ password_hash: hash }),
      });
      console.log("Owner password updated from APP_PASSWORD_HASH");
    }
  }

  // 2. Assign orphaned rows
  const tables = ["activities", "notifications", "push_subscriptions"];
  for (const table of tables) {
    const updated = await api(`${table}?user_id=is.null&select=id`, {
      method: "PATCH",
      body: JSON.stringify({ user_id: owner.id }),
    });
    console.log(`${table}: assigned ${Array.isArray(updated) ? updated.length : 0} row(s)`);
  }

  // 3. Per-user settings
  const existing = (
    await api(`user_settings?user_id=eq.${owner.id}&select=user_id`)
  )[0];

  if (!existing) {
    const legacy = (
      await api("app_settings?select=default_location,notifications_enabled,push_enabled,last_sync_at,last_sync_status,last_sync_error")
    )[0];

    await api("user_settings", {
      method: "POST",
      body: JSON.stringify({
        user_id: owner.id,
        default_location: legacy?.default_location ?? "Hyderabad",
        notifications_enabled: legacy?.notifications_enabled ?? true,
        push_enabled: legacy?.push_enabled ?? false,
        last_sync_at: legacy?.last_sync_at ?? null,
        last_sync_status: legacy?.last_sync_status ?? null,
        last_sync_error: legacy?.last_sync_error ?? null,
      }),
    });
    console.log("Created owner settings from the legacy singleton row");
  } else {
    console.log("Owner settings already exist");
  }

  console.log("\nBackfill complete.");
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
