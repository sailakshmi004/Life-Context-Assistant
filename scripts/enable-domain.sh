#!/usr/bin/env bash
# Attach a custom domain to the app with a DEDICATED Nginx server block and a
# TLS certificate. Run this ON THE SERVER as root, after the domain's DNS A
# record already points at this machine:
#
#   sudo DOMAIN=awarely.example.com /opt/awarely/scripts/enable-domain.sh
#   sudo /opt/awarely/scripts/enable-domain.sh awarely.example.com
#
# A separate site file is created per domain, so existing domains (and their
# certificates) are never modified. Safe to re-run: the config is regenerated
# and re-validated.
#
# Options (env vars):
#   DOMAIN      domain to add (required, or pass as $1)
#   APP_NAME    site-file prefix               (default: awarely)
#   PORT        internal app port              (default: 3120)
#   UPSTREAM    host the app listens on        (default: 127.0.0.1)
#   EMAIL       Let's Encrypt contact email    (default: reuse existing account)
#   SKIP_CERT=1 add the domain to nginx only, skip certbot
set -euo pipefail

DOMAIN="${1:-${DOMAIN:-}}"
APP_NAME="${APP_NAME:-awarely}"
PORT="${PORT:-3120}"
UPSTREAM="${UPSTREAM:-127.0.0.1}"
SKIP_CERT="${SKIP_CERT:-0}"

die() { echo "ERROR: $*" >&2; exit 1; }
info() { echo "==> $*"; }

# --- validate input -----------------------------------------------------------
[ -n "$DOMAIN" ] || die "No domain given. Usage: $0 <domain>  (or DOMAIN=... $0)"
echo "$DOMAIN" | grep -qE '^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$' \
  || die "'$DOMAIN' is not a valid hostname"

[ "$(id -u)" -eq 0 ] || die "Run as root (sudo)"
command -v nginx >/dev/null || die "nginx not installed"
command -v dig >/dev/null || die "dig not installed (apt install dnsutils)"

SLUG="$(echo "$DOMAIN" | tr '.' '-')"
SITE_FILE="/etc/nginx/sites-available/${APP_NAME}-${SLUG}"
ENABLED_LINK="/etc/nginx/sites-enabled/${APP_NAME}-${SLUG}"

# --- verify DNS already points here ------------------------------------------
info "Checking DNS for $DOMAIN"
SERVER_IP="$(curl -fsS --max-time 10 https://api.ipify.org 2>/dev/null || true)"
[ -n "$SERVER_IP" ] || die "Could not determine this server's public IP"

RESOLVED="$(dig +short A "$DOMAIN" | tail -n 1)"
[ -n "$RESOLVED" ] || die "$DOMAIN does not resolve yet. Add the A record and wait."
if [ "$RESOLVED" != "$SERVER_IP" ]; then
  die "$DOMAIN resolves to $RESOLVED, but this server is $SERVER_IP.
     Fix the DNS A record first, then re-run."
fi
info "DNS OK: $DOMAIN -> $RESOLVED"

# www is optional; only include it when it also points here.
INCLUDE_WWW=0
if [ "$(dig +short A "www.$DOMAIN" | tail -n 1)" = "$SERVER_IP" ]; then
  INCLUDE_WWW=1
  info "DNS OK: www.$DOMAIN -> $SERVER_IP"
fi

SERVER_NAMES="$DOMAIN"
[ "$INCLUDE_WWW" -eq 1 ] && SERVER_NAMES="$DOMAIN www.$DOMAIN"

# --- write a dedicated server block ------------------------------------------
if [ -f "$SITE_FILE" ]; then
  cp -a "$SITE_FILE" "$SITE_FILE.bak.$(date +%Y%m%d-%H%M%S)"
  info "Existing config backed up"
fi

cat > "$SITE_FILE" <<NGINX
# Managed by scripts/enable-domain.sh — regenerate instead of editing by hand.
# Domain: $DOMAIN
server {
    listen 80;
    listen [::]:80;
    server_name $SERVER_NAMES;

    client_max_body_size 2m;

    location / {
        proxy_pass http://${UPSTREAM}:${PORT};
        proxy_http_version 1.1;

        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Host \$host;
        proxy_set_header X-Forwarded-Proto \$scheme;

        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";

        proxy_read_timeout 120s;
        proxy_send_timeout 120s;
    }
}
NGINX
info "Wrote $SITE_FILE"

if [ ! -e "$ENABLED_LINK" ]; then
  ln -s "$SITE_FILE" "$ENABLED_LINK"
  info "Enabled: $ENABLED_LINK"
fi

if ! nginx -t; then
  rm -f "$SITE_FILE" "$ENABLED_LINK"
  die "nginx -t failed; the new site file was removed. Nothing was reloaded."
fi
systemctl reload nginx
info "nginx reloaded"

# --- certificate --------------------------------------------------------------
if [ "$SKIP_CERT" = "1" ]; then
  info "SKIP_CERT=1, skipping certbot"
else
  CERT_ARGS=(-d "$DOMAIN")
  [ "$INCLUDE_WWW" -eq 1 ] && CERT_ARGS+=(-d "www.$DOMAIN")

  info "Requesting certificate for: ${CERT_ARGS[*]}"
  if [ -n "${EMAIL:-}" ]; then
    certbot --nginx "${CERT_ARGS[@]}" --redirect --non-interactive --agree-tos -m "$EMAIL"
  else
    certbot --nginx "${CERT_ARGS[@]}" --redirect --non-interactive --agree-tos \
      --register-unsafely-without-email
  fi
fi

# --- verify -------------------------------------------------------------------
info "Verifying https://$DOMAIN/api/health"
if ! curl -fsS --max-time 20 --retry 3 --retry-delay 3 "https://$DOMAIN/api/health"; then
  echo "Health check failed. Check: pm2 logs $APP_NAME --lines 50" >&2
  exit 1
fi
echo

if curl -fsS --max-time 10 -o /dev/null -w '%{http_code}' "http://$DOMAIN" | grep -q 301; then
  info "HTTP redirects to HTTPS"
else
  echo "WARN: http://$DOMAIN did not return 301" >&2
fi

cat <<EOF

Done. https://$DOMAIN now serves the app on ${UPSTREAM}:${PORT}

Next steps:
  1. Open https://$DOMAIN and confirm the UI loads.
  2. Browser push is per-origin: Settings -> Enable on the new domain.
  3. Optional: update VAPID_SUBJECT in /opt/${APP_NAME}/.env to
     mailto:you@${DOMAIN}, then: pm2 restart ${APP_NAME} --update-env

Site file: $SITE_FILE
Other domains keep their own blocks and certificates.
EOF
