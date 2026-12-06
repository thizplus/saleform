# LINE Sales - Production Deployment Guide

## Server: alljs (5.223.54.168)

| Item | Value |
|------|-------|
| SSH | `ssh alljs` |
| Path | `/opt/line-sales/` |
| Repo | `https://github.com/thizplus/saleform.git` |

## Domains & Ports

| Service | Domain | Host Port | Container Port |
|---------|--------|-----------|----------------|
| API (Go Fiber) | api.up-steel.com | 9100 | 9100 |
| LIFF (Vite+Nginx) | liff.up-steel.com | 3005 | 80 |
| Admin (Vite+Nginx) | admin.up-steel.com | 3006 | 80 |
| PostgreSQL | - | 5457 | 5432 |
| Redis | - | 6380 | 6379 |

## Container Names

| Service | Container |
|---------|-----------|
| API | `linesales_api` |
| LIFF | `linesales_liff` |
| Admin | `linesales_admin` |
| PostgreSQL | `linesales_db` |
| Redis | `linesales_redis` |

## DNS (Cloudflare) - DONE

| Record | Type | Content | Proxy |
|--------|------|---------|-------|
| admin.up-steel.com | A | 5.223.54.168 | Proxied |
| api.up-steel.com | A | 5.223.54.168 | Proxied |
| liff.up-steel.com | A | 5.223.54.168 | Proxied |

SSL Mode: **Full** (Cloudflare Proxied + self-signed cert on server)

---

## Step 1: SSH & Clone

```bash
ssh alljs
mkdir -p /opt/line-sales
cd /opt/line-sales
git clone https://github.com/thizplus/saleform.git .
```

## Step 2: Create .env.production files

### _gofiber/.env.production

```bash
cat > _gofiber/.env.production << 'EOF'
# Application
APP_ENV=production
APP_PORT=9100

# Database (container name = postgres, internal port)
DB_HOST=postgres
DB_PORT=5432
DB_USER=linesales
DB_PASSWORD=linesales_secret
DB_NAME=linesales_db
DB_SSL_MODE=disable

# Redis
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0

# JWT
JWT_SECRET=2889aa6f14319f9db1e3e234cab87f772b60f1622cf11b1b2f714ace44ba97d6
JWT_EXPIRE_HOURS=168

# LINE Messaging API (OA)
LINE_CHANNEL_ID=2012062971
LINE_CHANNEL_SECRET=2a73aec69fa861968c602065d41f2692
LINE_CHANNEL_ACCESS_TOKEN=oyiSHZpq6aaiShGrTZQOIsIqSIoN8jBrOVX+nP7Cc6z6w2zI2rdK7dHrp1qIxxlkMvlHrjuG1o10unn4LQIp1Pzf1fJyqGjTL2+KzVOOhkNJfB3p6KxBCkwDloiznwfQQvGwNmqso1bsPoQoOrmrBwdB04t89/1O/w1cDnyilFU=

# LINE Login (LIFF)
LINE_LOGIN_CHANNEL_ID=2012062839
LINE_LIFF_ID=2012062839-lm9XiKmr

# Cloudflare R2
R2_ACCOUNT_ID=fcc0e164ed5f9fcf121a73f8f111ccd1
R2_ACCESS_KEY_ID=ec1293bc10ab6bff0c09788a73b839dd
R2_SECRET_ACCESS_KEY=b325b8272364c52e5b49b53b47aa7e4d747357595d903e72450f98ee583b5e89
R2_BUCKET_NAME=sale-form
R2_PUBLIC_URL=https://pub-99ec74775d1d4eb3af11b9c10526a573.r2.dev

# CORS
CORS_ORIGINS=https://liff.line.me,https://liff.up-steel.com,https://admin.up-steel.com

# Business
BUNDLE_TIMEOUT_MINUTES=10
EOF
```

### _liff/.env.production

```bash
cat > _liff/.env.production << 'EOF'
VITE_LIFF_ID=2012062839-lm9XiKmr
VITE_API_URL=https://api.up-steel.com/api/v1
EOF
```

### _admin/.env.production

```bash
cat > _admin/.env.production << 'EOF'
VITE_API_URL=https://api.up-steel.com/api/v1
EOF
```

## Step 3: Nginx Config (Server)

### สร้าง Self-Signed Cert

```bash
openssl req -x509 -nodes -days 3650 -newkey rsa:2048 \
  -keyout /etc/ssl/private/up-steel.key \
  -out /etc/ssl/certs/up-steel.crt \
  -subj "/CN=*.up-steel.com"
```

### สร้าง Nginx Config

```bash
cat > /etc/nginx/sites-available/line-sales << 'NGINX'
# API - api.up-steel.com
server {
    listen 80;
    listen 443 ssl;
    server_name api.up-steel.com;

    ssl_certificate /etc/ssl/certs/up-steel.crt;
    ssl_certificate_key /etc/ssl/private/up-steel.key;

    client_max_body_size 20M;

    location / {
        proxy_pass http://127.0.0.1:9100;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# LIFF - liff.up-steel.com
server {
    listen 80;
    listen 443 ssl;
    server_name liff.up-steel.com;

    ssl_certificate /etc/ssl/certs/up-steel.crt;
    ssl_certificate_key /etc/ssl/private/up-steel.key;

    location / {
        proxy_pass http://127.0.0.1:3005;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# Admin - admin.up-steel.com
server {
    listen 80;
    listen 443 ssl;
    server_name admin.up-steel.com;

    ssl_certificate /etc/ssl/certs/up-steel.crt;
    ssl_certificate_key /etc/ssl/private/up-steel.key;

    location / {
        proxy_pass http://127.0.0.1:3006;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGINX
```

### Enable & Reload

```bash
ln -sf /etc/nginx/sites-available/line-sales /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
```

## Step 4: Build & Run

```bash
cd /opt/line-sales
docker compose -f docker-compose.prod.yml up -d --build
```

### ตรวจสอบ

```bash
# ดูสถานะ
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'

# ดู logs
docker logs linesales_api --tail 50 -f
docker logs linesales_liff --tail 20
docker logs linesales_admin --tail 20

# Health check
curl http://localhost:9100/health
curl http://localhost:3005
curl http://localhost:3006
```

## Step 5: Seed Admin User

```bash
docker exec linesales_db psql -U linesales -d linesales_db -c "
INSERT INTO admin_users (id, email, password_hash, role, created_at, updated_at)
VALUES (
  gen_random_uuid(),
  'admin@puekk.com',
  '\$2a\$10\$8WKSG1Z1Z1Z1Z1Z1Z1Z1Z.PLACEHOLDER_HASH_HERE',
  'admin',
  NOW(), NOW()
) ON CONFLICT (email) DO NOTHING;
"
```

**หมายเหตุ**: password hash ต้อง generate จาก bcrypt ของ password จริง
หรือเข้า API endpoint `/api/v1/admin/register` ถ้ามี

## Step 6: LINE Developers Settings

ไปที่ [LINE Developers Console](https://developers.line.biz/):

### LINE Login Channel (LIFF)
1. **LIFF** > Edit LIFF app
2. **Endpoint URL** เปลี่ยนเป็น: `https://liff.up-steel.com`

### LINE Messaging API Channel
1. **Webhook URL** เปลี่ยนเป็น: `https://api.up-steel.com/api/v1/webhook` (ถ้ามี)

---

## Deploy Updates (ครั้งถัดไป)

```bash
ssh alljs
cd /opt/line-sales
git pull

# Build + restart ทุก service
docker compose -f docker-compose.prod.yml up -d --build

# หรือ build เฉพาะ service ที่แก้
docker compose -f docker-compose.prod.yml up -d --build api
docker compose -f docker-compose.prod.yml up -d --build liff
docker compose -f docker-compose.prod.yml up -d --build admin
```

## Backup DB

```bash
# Backup
docker exec linesales_db pg_dump -U linesales -d linesales_db -F c -f /tmp/backup.dump
docker cp linesales_db:/tmp/backup.dump /opt/line-sales/backup_$(date +%Y%m%d).dump

# Restore
docker cp backup.dump linesales_db:/tmp/backup.dump
docker exec linesales_db pg_restore -U linesales -d linesales_db -c /tmp/backup.dump
```

## SSH Tunnel (Access DB from local)

```bash
ssh -L 5457:127.0.0.1:5457 alljs
# DBeaver/pgAdmin: localhost:5457, user=linesales, db=linesales_db
```

## Troubleshooting

| ปัญหา | วิธีแก้ |
|--------|---------|
| LIFF เปิดไม่ได้ | ตรวจ LINE Developers > LIFF Endpoint URL = `https://liff.up-steel.com` |
| API CORS error | ตรวจ CORS_ORIGINS ใน `_gofiber/.env.production` |
| 502 Bad Gateway | `docker logs linesales_api --tail 50` ดู error |
| DB connection refused | `docker ps` ตรวจ linesales_db ว่า healthy |
| Admin login ไม่ได้ | ตรวจ seed admin user ใน DB |
| รูปไม่ขึ้น | ตรวจ R2 credentials + CORS ของ R2 bucket |

## Port Map (อัพเดตใน ALL_SERVERS_SUMMARY.md)

เพิ่มใน alljs port map:

| Port | ใช้โดย |
|------|--------|
| 3005 | line-sales LIFF (Nginx) |
| 3006 | line-sales Admin (Nginx) |
| 5457 | line-sales PostgreSQL |
| 6380 | line-sales Redis |
| 9100 | line-sales API (Go Fiber) |
