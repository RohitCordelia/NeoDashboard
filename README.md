# NEO Insurance Dashboard

Live dashboard for Cordelia Cruises NEO Insurance data.  
Auto-refreshes every 30 minutes from Metabase card #240.

## Deploy to Vercel (3 steps)

### Step 1 — Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit"
gh repo create neo-insurance-dashboard --private --push
```
Or manually create a repo on github.com and push.

### Step 2 — Import in Vercel
1. Go to https://vercel.com/new
2. Import your GitHub repo
3. Leave all build settings as default (Vercel auto-detects Vite)

### Step 3 — Add Environment Variable
In Vercel project settings → **Environment Variables**, add:

| Key | Value |
|-----|-------|
| `METABASE_API_KEY` | `mb_ZxoD62/agq/lMOINWwRIG1LA8ZBL0oZjgbyhxEhzV+k=` |

Click **Deploy** — your live URL will be ready in ~60 seconds.

## Local Development

```bash
npm install

# Create .env file
echo "METABASE_API_KEY=mb_ZxoD62/agq/lMOINWwRIG1LA8ZBL0oZjgbyhxEhzV+k=" > .env

npm run dev
```

## How it works

- `/api/metabase.js` — Vercel serverless function that proxies Metabase API (keeps key server-side)
- `/src/App.jsx` — React dashboard with filters, charts, table
- Data auto-refreshes every 30 minutes; manual refresh button available
- Vercel CDN caches API responses for 30 minutes (`s-maxage=1800`)
