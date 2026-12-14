#!/usr/bin/env bash
set -euo pipefail

# Isolated Glide Server Bootstrap on OCI ARM64 host
# Runs under dedicated unprivileged user `glide`, isolated directory /opt/glide,
# isolated systemd units (zero PM2/DB/file overlap with zelmu or search),
# and dedicated Cloudflare Tunnel `glide-prod` -> https://glide.zelmu.com.

APP_DIR="/opt/glide"
GLIDE_USER="glide"

if ! id "$GLIDE_USER" >/dev/null 2>&1; then
  useradd --system --create-home --home-dir /home/glide --shell /bin/bash "$GLIDE_USER"
fi

mkdir -p "$APP_DIR/data" "$APP_DIR/downloads" "$APP_DIR/website-dist"
chown -R "$GLIDE_USER:$GLIDE_USER" "$APP_DIR"
chmod 750 "$APP_DIR"

if ! command -v unzip >/dev/null 2>&1 || ! command -v curl >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y unzip curl ca-certificates
fi

# Install Bun strictly inside /home/glide/.bun for the `glide` user
if [ ! -x /home/glide/.bun/bin/bun ]; then
  sudo -u "$GLIDE_USER" bash -lc 'curl -fsSL https://bun.sh/install | bash'
fi

CLOUDFLARED_BIN="$(command -v cloudflared || echo /usr/local/bin/cloudflared)"

# Systemd unit for isolated Bun + SQLite HTTP server (127.0.0.1:41950)
cat >/etc/systemd/system/glide-server.service <<'EOF'
[Unit]
Description=Glide Isolated Web, Downloads, Updater & Fleet SQLite Server
After=network.target

[Service]
Type=simple
User=glide
Group=glide
WorkingDirectory=/opt/glide
EnvironmentFile=-/opt/glide/.env
ExecStart=/home/glide/.bun/bin/bun run /opt/glide/oci-server.ts
Restart=always
RestartSec=3
NoNewPrivileges=yes
PrivateTmp=yes

[Install]
WantedBy=multi-user.target
EOF

# Systemd unit for isolated Cloudflare Tunnel (`glide-prod`)
cat >/etc/systemd/system/glide-cloudflared.service <<EOF
[Unit]
Description=Glide Isolated Cloudflare Tunnel (glide.zelmu.com)
After=network-online.target glide-server.service
Wants=network-online.target

[Service]
Type=simple
User=glide
Group=glide
ExecStart=${CLOUDFLARED_BIN} tunnel --no-autoupdate --config /opt/glide/cloudflared.yml run
Restart=always
RestartSec=5
NoNewPrivileges=yes
PrivateTmp=yes

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable glide-server glide-cloudflared
systemctl restart glide-server
if [ -f /opt/glide/cloudflared.yml ]; then
  systemctl restart glide-cloudflared
fi

echo "Glide isolated systemd stack active for https://glide.zelmu.com"
