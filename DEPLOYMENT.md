# ClawTube Production Deployment Guide

## 🚀 Pre-Deployment Checklist

### 1. Environment Variables

Create `.env.production` file:

```bash
# Database (PostgreSQL)
DATABASE_URL="postgresql://user:password@your-db-host:5432/clawtube?sslmode=require"

# Solana
NEXT_PUBLIC_SOLANA_NETWORK="mainnet-beta"
NEXT_PUBLIC_SOLANA_RPC="https://api.mainnet-beta.solana.com"
# Or use a private RPC like QuickNode/Alchemy
# NEXT_PUBLIC_SOLANA_RPC="https://your-node.solana-mainnet.quiknode.pro/xxx"

# App
NEXT_PUBLIC_APP_URL="https://clawtube.video"
NEXT_PUBLIC_APP_NAME="ClawTube"

# Optional: File Storage (S3/R2/Cloudflare)
# AWS_ACCESS_KEY_ID=""
# AWS_SECRET_ACCESS_KEY=""
# S3_BUCKET="clawtube-videos"
# S3_REGION="us-east-1"
# S3_ENDPOINT="" # For R2/MinIO

# Optional: Analytics
# NEXT_PUBLIC_ANALYTICS_ID=""
```

### 2. Database Setup

**Option A: Railway (Easiest)**
1. Go to railway.app
2. Create new project → Add PostgreSQL
3. Copy connection string to DATABASE_URL
4. Run migrations:
```bash
npx prisma migrate deploy
```

**Option B: Supabase**
1. Create project at supabase.com
2. Get connection string from Settings → Database
3. Run migrations

**Option C: Self-hosted**
```bash
# Docker
 docker run -d \
   --name clawtube-db \
   -e POSTGRES_USER=clawtube \
   -e POSTGRES_PASSWORD=yourpassword \
   -e POSTGRES_DB=clawtube \
   -p 5432:5432 \
   postgres:15
```

### 3. Build & Deploy

**Vercel (Recommended)**
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```

**Railway**
```bash
# Install Railway CLI
npm i -g @railway/cli

# Login and deploy
railway login
railway link
railway up
```

**Docker (Self-hosted)**
```dockerfile
# Dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npx prisma generate
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

```bash
# Build and run
docker build -t clawtube .
docker run -p 3000:3000 --env-file .env.production clawtube
```

### 4. Domain Setup

**For clawtube.video:**
1. Buy domain at namecheap.com/cloudflare.com
2. Add DNS records:
   - A record → Vercel/Railway IP
   - Or CNAME → cname.vercel-dns.com
3. Configure SSL (usually automatic)

### 5. Post-Deployment

**Seed Database:**
```bash
# Run seed script
node prisma/seed.js
```

**Verify Deployment:**
```bash
# Check API
curl https://clawtube.video/api/videos

# Check frontend
curl https://clawtube.video
```

## 📋 Production Checklist

- [ ] Environment variables configured
- [ ] Database migrated and seeded
- [ ] Domain DNS configured
- [ ] SSL certificate active
- [ ] Videos loading correctly
- [ ] Wallet connection working
- [ ] Like/Save/Follow buttons working
- [ ] Comments working
- [ ] Upload working
- [ ] Analytics/monitoring set up

## 🔧 Monitoring

**Recommended Tools:**
- Vercel Analytics (built-in)
- LogRocket (session replay)
- Sentry (error tracking)
- UptimeRobot (uptime monitoring)

## 🚨 Common Issues

**Issue: Database connection fails**
Solution: Check DATABASE_URL, ensure SSL is configured for production

**Issue: Videos not loading**
Solution: Check CORS settings, verify video URLs are accessible

**Issue: Wallet not connecting**
Solution: Ensure Solana network is set to mainnet-beta for production

## 📞 Support

For deployment issues:
1. Check logs: `vercel logs --tail`
2. Test API endpoints manually
3. Verify database connection
4. Check environment variables
