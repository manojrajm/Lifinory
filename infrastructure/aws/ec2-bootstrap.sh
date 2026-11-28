#!/usr/bin/env bash
# ==============================================================================
# LiFNORY AWS EC2 Free-Tier Bootstrap Script (Ubuntu 24.04 LTS / t2.micro / t3.micro)
# Sets up: 2 GB Swapfile, UFW Firewall, Docker + Compose, Nginx, Certbot & /opt/lifnory
# Usage: sudo bash ec2-bootstrap.sh <your-domain>
# ==============================================================================
set -euo pipefail

DOMAIN="${1:-lifnory-api.duckdns.org}"
APP_DIR="/opt/lifnory"

echo "[1/6] Updating system packages..."
apt-get update -y && apt-get upgrade -y
apt-get install -y ca-certificates curl gnupg ufw nginx certbot python3-certbot-nginx

echo "[2/6] Configuring 2 GB Swapfile (prevents OOM on 1 GB RAM Free-Tier EC2)..."
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "[3/6] Installing Docker Engine & Compose Plugin..."
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  usermod -aG docker ubuntu || true
fi

echo "[4/6] Enabling UFW Firewall (22, 80, 443 only — keep 8085 internal)..."
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo "[5/6] Preparing ${APP_DIR}/.env.prod template..."
mkdir -p "${APP_DIR}"
if [ ! -f "${APP_DIR}/.env.prod" ]; then
  cat > "${APP_DIR}/.env.prod" << 'EOF'
SERVER_PORT=8085

# AWS RDS PostgreSQL 16
DB_HOST=CHANGE_ME.ap-south-1.rds.amazonaws.com
DB_PORT=5432
DB_NAME=lifnory?sslmode=require
DB_USERNAME=lifnory_app
DB_PASSWORD=CHANGE_ME_STRONG_DB_PASSWORD

# AWS S3 Private Vault Bucket (ap-south-1)
OBJECT_STORAGE_ENDPOINT=https://s3.ap-south-1.amazonaws.com
OBJECT_STORAGE_PUBLIC_ENDPOINT=https://s3.ap-south-1.amazonaws.com
OBJECT_STORAGE_REGION=ap-south-1
OBJECT_STORAGE_BUCKET=lifnory-vault-private-prod
OBJECT_STORAGE_ACCESS_KEY=CHANGE_ME_IAM_ACCESS_KEY
OBJECT_STORAGE_SECRET_KEY=CHANGE_ME_IAM_SECRET_KEY
OBJECT_STORAGE_PATH_STYLE=false

# Transactional SMTP (Gmail App Password or AWS SES)
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_SMTP_AUTH=true
MAIL_STARTTLS=true
MAIL_USERNAME=CHANGE_ME@gmail.com
MAIL_PASSWORD=CHANGE_ME_APP_PASSWORD
MAIL_FROM=CHANGE_ME@gmail.com
MAIL_SENDER_NAME=LiFNORY Sovereign Vault

# Security Keys (Generate random 40+ char strings via: openssl rand -hex 32)
JWT_SECRET=CHANGE_ME_GENERATE_OPENSSL_HEX_32
TOTP_ENCRYPTION_KEY=CHANGE_ME_GENERATE_OPENSSL_HEX_24
EOF
  chmod 600 "${APP_DIR}/.env.prod"
fi

echo "[6/6] Writing Nginx config for ${DOMAIN}..."
cat > /etc/nginx/sites-available/lifnory << EOF
server {
    listen 80;
    server_name ${DOMAIN};

    client_max_body_size 25M;

    # Keep Prometheus metrics strictly internal to EC2 loopback / observability agents
    location = /actuator/prometheus {
        return 403;
    }

    location / {
        proxy_pass http://127.0.0.1:8085;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header X-Forwarded-Host \$host;
        proxy_set_header X-Forwarded-Port \$server_port;
        proxy_connect_timeout 60s;
        proxy_read_timeout 120s;
    }
}
EOF
ln -sf /etc/nginx/sites-available/lifnory /etc/nginx/sites-enabled/lifnory
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo ""
echo "=============================================================="
echo "Bootstrap complete! Next manual steps:"
echo "  1. Edit secrets:   sudo nano ${APP_DIR}/.env.prod"
echo "  2. Copy compose:   put docker-compose.prod.yml into ${APP_DIR}/docker-compose.yml"
echo "  3. Enable HTTPS:   sudo certbot --nginx -d ${DOMAIN}"
echo "  4. Start API:      cd ${APP_DIR} && docker compose up -d"
echo "=============================================================="
