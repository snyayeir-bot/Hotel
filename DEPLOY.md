# Free Hosting Deployment Guide (TiDB Cloud + Render + Cloudflare Pages)

## 1. Database — TiDB Cloud Starter
1. Sign up at https://tidbcloud.com and create a **Starter (Serverless)** cluster.
2. Open **SQL Editor** and run:
   - `CREATE DATABASE hotel_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
   - `USE hotel_db;`
   - Paste and run `database/schema.sql`
   - Paste and run `database/seed.sql`
3. Click **Connect** to copy:
   - `DB_HOST`, `DB_PORT` (usually `4000`), `DB_USER`, `DB_PASSWORD`, `DB_NAME=hotel_db`
   - Set `DB_SSL=true`

## 2. Backend — Render (Free Web Service)
1. Push this repo to GitHub.
2. On https://render.com → **New Web Service** → connect your repo.
3. Configure:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Add Environment Variables (from `backend/.env.example`):
   - `NODE_ENV=production`
   - `PORT=5000`
   - `CORS_ORIGIN=https://your-project.pages.dev`
   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL=true`
   - `JWT_SECRET=<generate-64-char-random-string>`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
5. Deploy and note your backend URL (e.g. `https://hotel-api.onrender.com`).

## 3. Frontend — Cloudflare Pages
1. On https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → connect your repo.
2. Configure:
   - **Root directory:** `frontend`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Add Environment Variable:
   - `VITE_API_URL=https://hotel-api.onrender.com/api`
4. Deploy! Note your `*.pages.dev` URL and update `CORS_ORIGIN` on Render.
5. Open your site → you will automatically see **Create First Admin Account**!
