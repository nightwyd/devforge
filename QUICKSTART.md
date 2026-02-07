# DevForge - Quick Start Guide

**Get from code to live platform in 30 minutes**

---

## What You'll Need

1. VPS/Cloud Server (DigitalOcean, AWS, etc.) - $10-20/mo
2. Domain name - $12/year
3. Stripe account (free)
4. 30 minutes

---

## Option 1: One-Command Deploy (Docker)

### Step 1: Server Setup
```bash
# SSH into your server
ssh root@your-server-ip

# Install Docker & Docker Compose
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
apt-get install docker-compose-plugin

# Clone repository
git clone <your-repo> /opt/devforge
cd /opt/devforge
```

### Step 2: Configure Environment
```bash
# Copy environment template
cp backend/.env.example backend/.env

# Edit with your values
nano backend/.env
```

Set these:
```
DB_PASSWORD=random-strong-password-here
JWT_SECRET=another-random-string-256-bits
STRIPE_SECRET_KEY=sk_test_your_stripe_key
STRIPE_WEBHOOK_SECRET=whsec_get_from_stripe_dashboard
```

### Step 3: Launch
```bash
# Start everything
docker-compose up -d

# Check logs
docker-compose logs -f
```

**Done!** Platform is now live at `http://your-server-ip:8080`

### Step 4: Domain Setup
```bash
# Install nginx
apt install nginx certbot python3-certbot-nginx

# Configure nginx
nano /etc/nginx/sites-available/devforge
```

Add:
```nginx
server {
    server_name devforge.io www.devforge.io;
    
    location / {
        proxy_pass http://localhost:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

```bash
# Enable site
ln -s /etc/nginx/sites-available/devforge /etc/nginx/sites-enabled/
nginx -t
systemctl restart nginx

# Get SSL certificate
certbot --nginx -d devforge.io -d www.devforge.io
```

**Platform now live at https://devforge.io** ✅

---

## Option 2: Manual Setup (No Docker)

### Step 1: Install Dependencies
```bash
# Update system
apt update && apt upgrade -y

# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs

# Install PostgreSQL
apt install postgresql postgresql-contrib

# Clone repository
git clone <your-repo> /opt/devforge
cd /opt/devforge
```

### Step 2: Database Setup
```bash
# Create database
sudo -u postgres psql

CREATE DATABASE devforge;
CREATE USER devforge WITH PASSWORD 'your-password';
GRANT ALL PRIVILEGES ON DATABASE devforge TO devforge;
\q
```

### Step 3: Backend Setup
```bash
cd /opt/devforge/backend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
nano .env  # Edit with your values

# Build and start
npm run build
npm start &
```

### Step 4: Frontend Setup
```bash
cd /opt/devforge/frontend

# Install nginx
apt install nginx

# Copy frontend files
cp -r * /var/www/html/

# Configure nginx
nano /etc/nginx/sites-available/default
```

Add proxy for API:
```nginx
location /api {
    proxy_pass http://localhost:3000;
}
```

```bash
systemctl restart nginx
```

**Platform now live!**

---

## Stripe Setup

### 1. Create Stripe Account
- Go to stripe.com
- Sign up for free account
- Complete verification

### 2. Get API Keys
```
Dashboard → Developers → API keys
- Copy "Publishable key" (starts with pk_)
- Copy "Secret key" (starts with sk_)
```

Add to backend/.env:
```
STRIPE_SECRET_KEY=sk_test_...your_key
```

### 3. Setup Webhook
```
Dashboard → Developers → Webhooks
- Click "Add endpoint"
- URL: https://devforge.io/api/payments/webhook
- Events to send: payment_intent.succeeded
- Copy webhook secret (starts with whsec_)
```

Add to backend/.env:
```
STRIPE_WEBHOOK_SECRET=whsec_...your_secret
```

### 4. Test Payment
- Use test card: 4242 4242 4242 4242
- Any future expiry date
- Any CVC

---

## First Test Run

### 1. Create Account
- Go to https://your-domain.com
- Click "Start Free Test"
- Register with email/password

### 2. Submit Test
- Dashboard → New Test
- Place ID: 606849621 (any public game)
- Select 5 bots (free)
- Click "Start Load Test"

### 3. Monitor
- Check "My Tests" tab
- Wait 30 minutes
- View generated report

**If this works, your platform is fully operational!**

---

## Monitoring

### Check Logs
```bash
# Docker
docker-compose logs -f backend

# Manual
tail -f /opt/devforge/backend/logs/app.log

# Database
tail -f /var/log/postgresql/postgresql-14-main.log
```

### Health Check
```bash
curl http://localhost:3000/api/health
# Should return: {"status":"ok","timestamp":"..."}
```

### Active Connections
```bash
# Docker
docker stats

# Manual
top
netstat -tulpn
```

---

## Troubleshooting

### Backend Won't Start
```bash
# Check environment variables
cat backend/.env | grep -v PASSWORD

# Check database connection
psql -h localhost -U devforge -d devforge

# Check port availability
netstat -tulpn | grep 3000
```

### Frontend Not Loading
```bash
# Check nginx status
systemctl status nginx

# Check nginx config
nginx -t

# Check frontend files
ls -la /var/www/html/
```

### Bots Not Connecting
```bash
# Check bot script
node bots/roblox-bot.js --help

# Check bot logs
tail -f /opt/devforge/backend/logs/bot-*.log

# Test bot manually
node bots/roblox-bot.js \
  --test-id 1 \
  --place-id 606849621 \
  --bot-id test-bot-1
```

### Database Issues
```bash
# Check database is running
systemctl status postgresql

# Check connection
psql -U devforge -d devforge -c "SELECT COUNT(*) FROM users;"

# Reset database (CAUTION)
psql -U postgres
DROP DATABASE devforge;
CREATE DATABASE devforge;
\q
# Restart backend to recreate tables
```

---

## Security Hardwall

### 1. Firewall
```bash
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
```

### 2. Fail2Ban
```bash
apt install fail2ban
systemctl enable fail2ban
systemctl start fail2ban
```

### 3. SSL
```bash
# Auto-renew cert
certbot renew --dry-run
```

### 4. Database
```bash
# Edit PostgreSQL config
nano /etc/postgresql/14/main/pg_hba.conf

# Change to:
local   all   all   md5
host    all   all   127.0.0.1/32   md5

# Restart
systemctl restart postgresql
```

---

## Backup Strategy

### Daily Database Backup
```bash
# Create backup script
nano /opt/scripts/backup-db.sh
```

Add:
```bash
#!/bin/bash
pg_dump -U devforge devforge > /opt/backups/db-$(date +%Y%m%d).sql
find /opt/backups -name "db-*.sql" -mtime +7 -delete
```

```bash
chmod +x /opt/scripts/backup-db.sh

# Add to cron
crontab -e
# Add line:
0 2 * * * /opt/scripts/backup-db.sh
```

### Restore From Backup
```bash
psql -U devforge devforge < /opt/backups/db-20250207.sql
```

---

## Scaling Tips

### When You Hit 1000+ Users

**1. Separate Database Server**
```bash
# Move PostgreSQL to dedicated server
# Update DB_HOST in backend/.env
```

**2. Add Redis for Caching**
```bash
docker run -d --name redis -p 6379:6379 redis:alpine
```

**3. Load Balancer**
```bash
# Run multiple backend instances
# Use nginx upstream for load balancing
```

**4. CDN for Frontend**
```bash
# Upload frontend to Cloudflare/Vercel
# Update backend CORS settings
```

---

## Cost Breakdown

### Starter Setup ($25/mo)
- DigitalOcean Droplet 2GB: $12/mo
- Domain: $1/mo (amortized)
- Backup storage: $5/mo
- Monitoring: $7/mo
- **Total: ~$25/mo**

### At 1000 Users ($150/mo)
- DigitalOcean Droplet 8GB: $48/mo
- Managed PostgreSQL: $40/mo
- CDN: $20/mo
- Monitoring/logging: $20/mo
- Support tools: $15/mo
- **Total: ~$150/mo**

### Revenue at 1000 Users
- 1000 users × 2 tests/mo avg = 2000 tests
- 2000 tests × $15 avg = $30,000/mo
- Costs: $150/mo
- **Profit: $29,850/mo** 🚀

---

## Launch Day Checklist

### Pre-Launch (Do 1 day before)
- [ ] Test full user flow (signup → test → report)
- [ ] Test payment flow with real card
- [ ] Check all links work
- [ ] Test on mobile
- [ ] Set up monitoring alerts
- [ ] Prepare social media posts
- [ ] Prepare Discord announcement

### Launch Day
- [ ] 8am: Post on Twitter
- [ ] 9am: Post in 5 Discord servers
- [ ] 10am: Post on Reddit
- [ ] 11am: Email friends
- [ ] 12pm: Check for any bugs
- [ ] 2pm: Post in 5 more Discord servers
- [ ] 4pm: Respond to all feedback
- [ ] 6pm: Check analytics
- [ ] 8pm: Post end-of-day update

### Post-Launch (Every day for first week)
- [ ] Check server health
- [ ] Respond to all messages within 2 hours
- [ ] Post 3 times on Twitter
- [ ] Join 2 new Discord servers
- [ ] Fix any reported bugs immediately

---

**You're ready to launch! Good luck! 🚀**

Need help? Check MARKETING.md for detailed growth strategy.
