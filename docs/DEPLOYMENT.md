# TailorBook — Stage 2 Deployment & Maintenance Runbook

> **Important:** Do not execute production steps until Stage 1 is reviewed and approved.

## 1. Supabase PostgreSQL Setup
1. Open your existing Supabase project (or create a project for TailorBook).
2. In **Project Settings → Database → Connection string**, copy:
   - **Transaction Pooler URI** (port `6543`, append `?pgbouncer=true&connection_limit=1`) → `DATABASE_URL`
   - **Direct / Session Connection URI** (port `5432`) → `DIRECT_URL`
3. Verify connectivity locally (without committing `.env`):
   ```bash
   cd backend
   cp .env.example .env
   # Edit .env with Supabase DATABASE_URL, DIRECT_URL, and a strong JWT_SECRET
   npx prisma migrate deploy
   npm run prisma:seed
   ```
   > Registration automatically seeds the 8 default services for every new shop. `prisma:seed` is idempotent and never overwrites customized prices.

## 2. GitHub Repository Setup
```bash
git init
git add .
git status   # Confirm no .env, secrets, node_modules, or build outputs are staged!
git commit -m "feat: initial TailorBook Stage 1 implementation"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

## 3. Render Backend Deployment
1. In Render dashboard, click **New → Blueprint** (uses `render.yaml`) or **New → Web Service** connected to your GitHub repo.
2. Settings (if creating manually):
   - **Root Directory:** `backend`
   - **Build Command:** `npm ci && npm run build`
   - **Start Command:** `npx prisma migrate deploy && npm start`
   - **Health Check Path:** `/api/health`
3. Set environment variables securely in Render:
   - `NODE_ENV=production`
   - `HOST=0.0.0.0`
   - `DATABASE_URL=<supabase pooler URL>`
   - `DIRECT_URL=<supabase direct URL>`
   - `JWT_SECRET=<generate 48+ byte random hex string>`
   - `JWT_EXPIRES_IN=30d`
   - `CORS_ORIGIN=*`
4. After deploy completes, verify:
   `GET https://<your-service>.onrender.com/api/health` returns `{"success":true,"status":"ok","database":"connected"}`.

## 4. Android APK Build (EAS Build — Direct Install, No Play Store)
1. Install EAS CLI if needed: `npm install -g eas-cli`
2. Login: `eas login`
3. Update `mobile/eas.json` (`preview` and `production` profiles) with your live Render URL:
   ```json
   "EXPO_PUBLIC_API_URL": "https://<your-service>.onrender.com/api"
   ```
4. Configure project & build APK:
   ```bash
   cd mobile
   eas build:configure
   eas build --platform android --profile preview
   ```
5. Download the generated `.apk` from the Expo link, copy it to the Android phone, enable **Install unknown apps** for the browser/Files app, and install **TailorBook**.

## 5. Backup, Restore & Maintenance
- **Automated backups:** Enable Supabase Daily Backups in **Database → Backups**.
- **Manual SQL backup:**
  ```bash
  pg_dump "<DIRECT_URL>" --format=custom --file="tailorbook-backup-$(date +%F).dump"
  ```
- **Restore backup:**
  ```bash
  pg_restore --clean --if-exists --dbname="<DIRECT_URL>" tailorbook-backup-YYYY-MM-DD.dump
  ```
- **In-app backups:** Use **Settings → Export data (CSV / PDF)** periodically to save spreadsheets and monthly summaries.
- **App updates:** Increment `version` and `android.versionCode` in `mobile/app.json`, rebuild the APK with `eas build --platform android --profile production`, and install over the existing app (data lives safely on Supabase PostgreSQL).
