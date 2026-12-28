# CrudeIQ — Crude Oil Intelligence Dashboard

> A full-stack oil market intelligence platform with real-time price tracking, ML-powered forecasting, global production analytics, supply chain monitoring, and market intelligence — built with Next.js, FastAPI, and an LSTM price prediction model.

![Next.js](https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=next.js)
![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?style=flat-square&logo=fastapi)
![Python](https://img.shields.io/badge/Python-3.13-3776AB?style=flat-square&logo=python)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=flat-square&logo=redis)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-38BDF8?style=flat-square&logo=tailwindcss)
![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)

---

## Overview

CrudeIQ is a production-grade oil market intelligence web application targeting energy analysts and researchers. It aggregates data from public APIs (EIA, Yahoo Finance, OPEC, World Bank, FRED) and surfaces it across five focused dashboard pages — each designed around a specific analyst workflow. The platform is anchored by an LSTM time-series model that forecasts Brent and WTI crude prices 7 and 30 days ahead, with confidence intervals and a scenario simulator.

**Live demo:** [crudeiq.vercel.app](https://crudeiq.vercel.app) &nbsp;·&nbsp; **API docs:** [/api/docs](https://crudeiq.vercel.app/api/docs)

---

## Screenshots

| Dashboard (dark) | Dashboard (light) |
|---|---|
| ![Dashboard, dark theme](./docs/screenshots/dashboard-dark.png) | ![Dashboard, light theme](./docs/screenshots/dashboard-light.png) |

| Trade flows map | Chokepoints map | Mobile |
|---|---|---|
| ![Trade flows](./docs/screenshots/map-trade-flows.png) | ![Chokepoints](./docs/screenshots/map-chokepoints.png) | ![Mobile](./docs/screenshots/dashboard-mobile.png) |

---

## Features

### Dashboard pages

**Overview** — Command centre with live Brent/WTI metric cards, 7-day sparklines, OPEC+ quota gauge, ML forecast badge, chokepoint status pills, EIA inventory bars, and market sentiment indicator. Refetches every 60 seconds via React Query.

**Price forecasting** — Full-width Recharts `ComposedChart` showing historical prices overlaid with a dashed forecast line and shaded 95% confidence band. Includes model accuracy stats (MAE, RMSE, MAPE, direction accuracy), a feature importance bar chart, a scenario simulator with sliders, and a price driver event timeline. Supports 1W / 1M / 3M / 1Y / 5Y ranges, Brent/WTI toggle, and CSV export.

**Production & reserves** — D3 choropleth world map with production/reserves/R:P ratio toggle. Click any country to open a drill-down side panel. Includes a ranked horizontal bar chart for top producers, a stacked OPEC vs non-OPEC area chart, and a TanStack Table with sortable YoY change data for all countries.

**Supply chain** — Live chokepoint status cards (Malacca, Hormuz, Suez, Bab el-Mandeb, Panama), a D3 Sankey trade flow diagram (exporter → importer), VLCC/Suezmax tanker rate line charts, IEA strategic reserve levels, and EIA weekly crude inventory with 5-year average overlay.

**Market intelligence** — Brent/WTI spread chart, oil–USD DXY scatter plot with R² badge, Brent forward futures curve with contango/backwardation detection, NLP-scored news sentiment feed, and a seasonal price heatmap (3 years × 12 months).

### ML model

- LSTM (Long Short-Term Memory) time-series model trained on EIA weekly Brent/WTI data
- 7-day and 30-day price forecasts with 95% confidence intervals
- SHAP-based feature importance (OPEC output, USD index, inventory change, demand estimate, rig count)
- Interactive scenario simulator — adjust OPEC cut %, USD index, demand growth → receive updated forecast
- Automated weekly retraining via cron job
- Served through a FastAPI `/predict` endpoint with sub-200ms p95 latency

---

## Tech stack

### Frontend

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS v3 |
| Component library | shadcn/ui |
| Data fetching | TanStack React Query v5 |
| Charts | Recharts (most charts), D3.js (choropleth map, Sankey) |
| Tables | TanStack Table v8 |
| Animations | Framer Motion |
| Icons | Lucide React |
| Notifications | Sonner |

### Backend

| Layer | Technology |
|---|---|
| ML API | FastAPI (Python 3.13) |
| ML model | PyTorch LSTM + Facebook Prophet |
| REST API | Next.js API Routes |
| Database | PostgreSQL 16 |
| Cache | Redis 7 |
| ORM | Prisma |

### Infrastructure

| Concern | Service |
|---|---|
| Frontend hosting | Vercel |
| Backend hosting | Railway |
| Database hosting | Supabase |
| Cache hosting | Upstash Redis |
| ML model storage | Hugging Face Hub |
| CI / CD | GitHub Actions |

---

## Data sources

| Source | Data | Refresh cadence |
|---|---|---|
| [EIA Open Data API](https://www.eia.gov/opendata/) | Crude prices, inventory, production | Daily / Weekly |
| [Yahoo Finance](https://finance.yahoo.com) | Brent/WTI spot, futures curve, DXY | Real-time (60s poll) |
| [OPEC Annual Statistical Bulletin](https://www.opec.org/opec_web/en/publications/202.htm) | Reserves, quota, member output | Annual + monthly |
| [World Bank API](https://data.worldbank.org) | Country-level production, GDP | Annual |
| [FRED (St. Louis Fed)](https://fred.stlouisfed.org) | Macroeconomic indicators | Weekly / Monthly |
| [Baker Hughes Rig Count](https://rigcount.bakerhughes.com) | US/international rig count | Weekly (Friday) |
| [Baltic Exchange](https://www.balticexchange.com) | VLCC / Suezmax tanker rates | Daily |
| [IEA Oil Market Report](https://www.iea.org/reports/oil-market-report) | Demand forecasts, SPR levels | Monthly |
| [NewsAPI](https://newsapi.org) | Oil market headlines for NLP | Every 15 min |

---

## Project structure

```
crudeiq/
├── src/
│   ├── app/                        # Next.js App Router pages
│   │   ├── layout.tsx              # Root layout — sidebar + header
│   │   ├── overview/page.tsx
│   │   ├── forecasting/page.tsx
│   │   ├── production/page.tsx
│   │   ├── supply-chain/page.tsx
│   │   └── market/page.tsx
│   │
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AppSidebar.tsx      # shadcn sidebar — 3 nav groups
│   │   │   ├── Header.tsx
│   │   │   └── PageWrapper.tsx
│   │   ├── charts/
│   │   │   ├── PriceLineChart.tsx  # Hero chart — ComposedChart + forecast
│   │   │   ├── SparklineChart.tsx
│   │   │   ├── ChoroplethMap.tsx   # D3 world-atlas choropleth
│   │   │   ├── SankeyChart.tsx     # d3-sankey trade flows
│   │   │   ├── AreaStackChart.tsx
│   │   │   └── FuturesCurveChart.tsx
│   │   ├── widgets/
│   │   │   ├── MetricCard.tsx      # Core primitive — used on every page
│   │   │   ├── ForecastBadge.tsx
│   │   │   ├── AlertBanner.tsx
│   │   │   ├── ChokepointPill.tsx
│   │   │   ├── SentimentGauge.tsx
│   │   │   └── DisruptionTimeline.tsx
│   │   └── shared/
│   │       ├── LoadingSkeleton.tsx
│   │       ├── ErrorCard.tsx
│   │       └── TimeRangePicker.tsx
│   │
│   ├── hooks/
│   │   ├── useOilPrice.ts          # React Query — EIA + Yahoo Finance
│   │   ├── useForecast.ts          # Calls /api/predict (FastAPI)
│   │   ├── useProduction.ts
│   │   └── useChokepoints.ts
│   │
│   ├── lib/
│   │   ├── api.ts                  # All fetch wrappers
│   │   ├── formatters.ts           # Price, date, mb/d formatters
│   │   └── constants.ts            # Chokepoint definitions, country codes
│   │
│   └── styles/
│       └── globals.css             # CSS variables, Tailwind base
│
├── ml/                             # FastAPI + ML model (Python)
│   ├── main.py                     # FastAPI app entry point
│   ├── model/
│   │   ├── lstm.py                 # LSTM architecture (PyTorch)
│   │   ├── prophet_model.py        # Facebook Prophet baseline
│   │   ├── train.py                # Training script
│   │   └── evaluate.py             # MAE, RMSE, MAPE, direction accuracy
│   ├── routes/
│   │   ├── predict.py              # POST /predict
│   │   └── sentiment.py            # POST /sentiment
│   ├── data/
│   │   └── fetch_eia.py            # EIA data ingestion
│   └── requirements.txt
│
├── prisma/
│   └── schema.prisma               # DB schema — prices, alerts, watchlist
│
├── .github/
│   └── workflows/
│       ├── ci.yml                  # Lint + type-check + test on PR
│       └── retrain.yml             # Weekly model retraining (cron Mon 00:00)
│
├── docs/
│   └── screenshots/
│
├── tailwind.config.ts
├── next.config.ts
└── docker-compose.yml              # Local dev — Postgres + Redis
```

---

## Getting started

The app has two parts: the Next.js dashboard (repo root) and a FastAPI service in `backend/` that serves live market data and the ML forecasts. The dashboard proxies to it through `/api/forecast` and `/api/market/*`.

### Prerequisites

- Node.js 20+
- Python 3.12 or newer (the scheduled jobs use 3.13)

### 1. Install

```bash
git clone https://github.com/NamanSharma2112/CrudeOilPrediction.git
cd CrudeOilPrediction
npm install

python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
```

### 2. API keys (optional)

Live prices come from Yahoo Finance and need no key. EIA (crude stocks, rig counts), FRED (interest rate, dollar, inflation, unemployment) and NewsAPI add extra model features; without keys those sources are skipped and the model trains on Yahoo data only. After adding a key, retrain the models so they use it. To use them, create `backend/.env`:

```env
EIA_API_KEY=""
FRED_API_KEY=""
NEWS_API_KEY=""
```

### 3. Train the models (first run, ~5 min on CPU)

```bash
cd backend
python retrain.py                  # WTI/Brent x 1-day/7-day; artifacts go to backend/models/
```

### 4. Start both servers

```bash
# Terminal 1 — FastAPI (port 8000), docs at http://localhost:8000/docs
cd backend
uvicorn main:app --port 8000

# Terminal 2 — Next.js (port 3000)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Set `FASTAPI_URL` if the backend runs somewhere other than `http://localhost:8000`, or to use it from a production build (`npm run build && npm start`), which otherwise reads the published data described under [Deployment](#deployment-free).

### Backend endpoints

| Method | Path | What it returns |
|---|---|---|
| GET | `/market/quotes` | Latest price, day change and 30-day sparkline for WTI, Brent, natural gas, gasoline, heating oil, DXY, gold, S&P 500 (cached 60 s) |
| GET | `/market/history?range=1M\|3M\|6M\|1Y\|5Y` | Daily closes for the same instruments plus the Brent–WTI spread (cached 5 min) |
| POST | `/forecast` | Stacked-ensemble forecast (see API below) |
| POST | `/retrain` · GET `/retrain/status` | Trigger / check retraining (also runs weekly, Sunday 02:00 UTC) |
| GET | `/health` | Service and model status |

---

## ML model details

### Architecture

The price forecasting model is a stacked two-layer LSTM with dropout regularisation, trained on weekly EIA Brent/WTI closing prices from 2010 to present. A Facebook Prophet model runs in parallel as a baseline, and the final forecast is an ensemble weighted by rolling RMSE on a 90-day validation window.

```
Input features (7-day lookback window):
  - Closing price (Brent / WTI)
  - EIA crude inventory change (weekly)
  - Baker Hughes US rig count
  - USD DXY index
  - OPEC production estimate
  - Global demand estimate (IEA)

Architecture:
  LSTM(input=6, hidden=128, layers=2, dropout=0.2)
  → Linear(128, 64)
  → ReLU
  → Linear(64, horizon)   # horizon = 7 or 30 days

Output:
  - Point forecast (mean)
  - Lower / upper 95% CI (Monte Carlo dropout, 200 forward passes)
```

### Performance (test set, Jan 2024 – Mar 2025)

| Metric | Brent | WTI |
|---|---|---|
| MAE | $1.82 | $1.74 |
| RMSE | $2.41 | $2.28 |
| MAPE | 2.1% | 2.0% |
| Direction accuracy | 68% | 66% |

### Retraining

The model retrains automatically every Monday at 00:00 UTC via a GitHub Actions cron workflow (`.github/workflows/retrain.yml`). New weights are pushed to Hugging Face Hub and the FastAPI service hot-reloads them without downtime.

### API

```
POST /predict
Content-Type: application/json

{
  "symbol": "brent",          // "brent" | "wti"
  "horizon": 7,               // 7 | 30 (days)
  "overrides": {              // optional scenario overrides
    "opec_cut_pct": 0.05,
    "usd_index": 104.5,
    "demand_growth": 1.2
  }
}

Response:
{
  "symbol": "brent",
  "horizon": 7,
  "forecast": [84.2, 84.8, 85.1, ...],   // daily prices
  "lower_ci": [82.1, 82.6, 82.9, ...],
  "upper_ci": [86.3, 87.0, 87.3, ...],
  "direction": "bullish",
  "confidence": 0.72,
  "model_version": "lstm-v3.2",
  "retrained_at": "2026-03-24T00:00:00Z"
}
```

---

## Design system

The dashboard uses a dark-mode-first design with an oil amber primary accent, built on top of shadcn/ui component primitives.

```
Color palette:
  --oil-navy:    #0A0F1E   (page background)
  --oil-card:    #111827   (card background)
  --oil-elevated:#1C2333   (hover / elevated surfaces)
  --oil-amber:   #F59E0B   (primary accent — prices, highlights)
  --oil-up:      #10B981   (positive delta — green)
  --oil-down:    #EF4444   (negative delta — red)
  --oil-warn:    #F59E0B   (warning state — amber)

Typography:
  Display / headings: DM Serif Display
  UI / body:          IBM Plex Sans
  Monospace:          JetBrains Mono (price tickers, code)
```

---

## Deployment (free)

Production runs on two free services and no always-on Python server:

- **GitHub Actions** runs the Python jobs on a schedule and publishes their output to the repo's `data` branch:
  - `retrain.yml`: Sunday 02:40 UTC. Retrains all models and publishes `models/` and `forecasts.json`.
  - `forecast.yml`: weekdays 22:20 UTC. Writes `forecasts.json` from the latest models.
  - `market.yml`: a few times a day on weekdays (GitHub often skips the hourly schedule). Writes `market.json` and `history-*.json`, the backup for live prices (no TensorFlow, ~1 min).
  - `ci.yml`: lint, typecheck, build and a backend compile check on every PR and push to `main`.
  - Every publish first saves the current forecast to `forecast-history.jsonl`, so past forecasts can be checked against real prices.
- **Vercel (Hobby)** hosts the Next.js app. `/api/market/quotes` and `/api/market/history` get prices from Yahoo Finance when someone opens the site, share the answer for a minute (history: five) and fall back to the last snapshot if Yahoo doesn't answer. `/api/forecast` and `/api/model` serve the files from the `data` branch instead of calling FastAPI. `vercel.json` stops Vercel from building the `data` branch itself.

### One-time setup

1. Get free keys from [EIA](https://www.eia.gov/opendata/register.php) and [FRED](https://fredaccount.stlouisfed.org/apikeys). Both are optional, but they add features the model otherwise lacks.
2. In GitHub, go to **Settings → Secrets and variables → Actions** and add `EIA_API_KEY` and `FRED_API_KEY`. Under **Settings → Actions → General → Workflow permissions**, choose *Read and write permissions*.
3. Merge to `main`, then in the **Actions** tab run **retrain**, then **market**, with *Run workflow*. This creates the `data` branch.
4. Import the repo in Vercel (framework: Next.js, default settings). It needs no environment variables, because production builds read this repo's `data` branch. Two are there for other setups:

| Variable | When to set it |
|---|---|
| `DATA_BASE_URL` | Forks: `https://raw.githubusercontent.com/<owner>/<repo>/data`, to read your own `data` branch |
| `DATA_READ_TOKEN` | Private repos: a fine-grained token with read-only *Contents* access to the repo |

5. Deploy, then check `https://<your-app>.vercel.app/api/market/quotes`.

### Optional: live tanker positions (AIS)

The Supply chain map animates tankers along the main sea lanes on its own. To also plot real tankers near the chokepoints, get a free key at [aisstream.io](https://aisstream.io) (sign in with GitHub) and add it as the GitHub Actions secret `AISSTREAM_API_KEY`. The `market` job then writes `tankers.json` to the `data` branch.

### Optional: sign-in

Sign-in uses [Auth.js](https://authjs.dev) with GitHub and/or Google, keeps sessions in signed cookies (no database), and is never required to use the app. To turn it on, add these to Vercel's environment variables and redeploy:

| Variable | Where to get it |
|---|---|
| `AUTH_SECRET` | Run `npx auth secret`, or any random 32+ character string |
| `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | [GitHub → Settings → Developer settings → OAuth Apps → New OAuth App](https://github.com/settings/developers). Callback URL: `https://<your-domain>/api/auth/callback/github` |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Optional. Google Cloud console → APIs & Services → Credentials → OAuth client ID (web). Redirect URI: `https://<your-domain>/api/auth/callback/google` |

All variables are listed in [`.env.example`](./.env.example).

Leave `FASTAPI_URL` unset on Vercel. Set it only if you host the FastAPI service yourself (for example on Google Cloud Run with 2 GiB of memory). In that case also set `RETRAIN_TOKEN` there, which `POST /retrain` then requires in the `X-Retrain-Token` header, and `DISABLE_SCHEDULER=1` so retraining stays in GitHub Actions.

Don't add `NEWS_API_KEY` to production: NewsAPI's free plan is for development only.

---

## Development scripts

```bash
npm run dev          # Start Next.js dev server
npm run build        # Production build
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit

# ML (from backend/)
python retrain.py                          # Fetch data and retrain all models
python predict_batch.py --out ../data-out  # Write forecasts.json
python snapshot_market.py --out ../data-out  # Write market.json + history-*.json
uvicorn main:app --port 8000               # Serve the API locally
```

---

## Roadmap

- [ ] WebSocket support for sub-second price streaming
- [ ] User authentication — saved watchlist, custom price alerts
- [ ] PDF report export (weekly oil market summary)
- [ ] Mobile-responsive layout passes
- [ ] Multi-commodity support (natural gas, LNG, refined products)
- [ ] Geopolitical risk score model (separate NLP classifier)
- [ ] Portfolio P&L tracker for oil futures positions

---

## Contributing

Pull requests are welcome. For significant changes, please open an issue first to discuss what you'd like to change.

```bash
# Fork the repo, then:
git checkout -b feature/your-feature
git commit -m "feat: your feature description"
git push origin feature/your-feature
# Open a PR against main
```

Please run `npm run lint && npm run typecheck` before submitting.

---

## License

[MIT](./LICENSE)

---

## Author

**Naman Sharma** — Design Engineer  
[GitHub](https://github.com/NamanSharma2112) · [Peerlist](https://peerlist.io/namansharma) · [X / Twitter](https://x.com/namansharma)



---

*Data provided by EIA, Yahoo Finance, OPEC, World Bank, FRED, Baker Hughes, Baltic Exchange, IEA, and NewsAPI. This application is for informational purposes only and does not constitute financial or investment advice.*
