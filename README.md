# CrudeIQ: crude oil dashboard

Live oil prices, a tested five-day forecast for WTI and Brent, the wars that affect oil and what people expect to happen next, tanker traffic, US inventories and world production. It runs entirely on free services and needs no API keys.

**Live site:** [crude-oil-prediction.vercel.app](https://crude-oil-prediction.vercel.app)

| | |
|---|---|
| ![Landing page](./docs/screenshots/landing.png) | ![Wars & news page, dark theme](./docs/screenshots/wars.png) |
| ![Overview page, light theme](./docs/screenshots/dashboard-light.png) | ![Overview page, dark theme](./docs/screenshots/dashboard-dark.png) |
| ![Forecasting page](./docs/screenshots/forecasting.png) | ![Markets page](./docs/screenshots/markets.png) |

## Pages

- **Landing page** (`/`): what the site does, with today's numbers in each box.
- **Overview** (`/dashboard`): live prices, price history, the forecast, tanker routes and world production.
- **Forecasting**: the next five trading days with a likely range, forecast against actual price for the last six months, and how the models did in their test.
- **Wars & news**: for each war that matters for oil, last week's news and how likely people think the next steps are, such as a ceasefire; tankers through seven straits since 2023; other wars; and all news about oil.
- **Markets**: WTI and Brent from one month to five years, the gap between them, other markets, US crude inventories against their five-year range, and price moves by calendar month.
- **Production**: oil production by country.
- **Supply chain**: tanker routes and the straits they pass through.

Charts have a table view and a CSV download. The bell at the top sets price alerts; they are saved in the browser and checked while the site is open in a tab.

## The forecast

Oil prices are close to unpredictable, so every forecast here has to beat the simplest one there is: "the price stays the same".

1. Three models (Ridge regression, XGBoost and LightGBM) learn percentage moves over five trading days from the last five years of oil, gold, dollar and stock prices. The forecast is their average.
2. Every weekday they are tested on the last 500 trading days, training again for each month with only what was known at the time.
3. The models' forecast is published only if it was closer to the real price than "the price stays the same", by a margin that luck would produce less than 5% of the time (Diebold-Mariano test). Otherwise the site shows the last closing price and says that no model beats it.
4. The likely range comes from past moves over the same number of days, scaled to how much the price is swinging now. It is made to contain the price 8 times out of 10.

Test results on 28 December 2026, for forecasts made from December 2024 to December 2026:

| Average error, five trading days ahead | WTI | Brent |
|---|---|---|
| "The price stays the same" | 4.82% | 4.73% |
| Average of the three models | 4.97% | 4.94% |
| Price ended inside the likely range | 79% | 79% |

So no model is published at the moment. The Forecasting page always shows the latest test.

Futures contracts expire every month, and the next one trades at a different price. The models learn from moves within one contract, so a switch between contracts doesn't look like a price move. The code is in [`backend/model.py`](./backend/model.py), [`backend/forecasting.py`](./backend/forecasting.py) and [`backend/contracts.py`](./backend/contracts.py).

## Wars and news

This part is information, not a model. Nothing in it feeds the forecast.

- **News** are sentences from Wikipedia's [Current events](https://en.wikipedia.org/wiki/Portal:Current_events) pages, which volunteers write from press reports. [`backend/conflict_news.py`](./backend/conflict_news.py) sorts them by war with a list of keywords.
- **What may happen next** are the chances from Polymarket, a prediction market: they follow from what people bet, so they show expectations. The questions are listed in [`backend/odds.py`](./backend/odds.py). A question that has ended disappears by itself; new ones have to be added there.
- **Tankers** are counted by IMF PortWatch from the ships' position signals. Ships that switch theirs off are missing.
- **The expected swing** of the price comes from the oil volatility index (OVX), which follows from the prices of oil options.

## How it works

```
Yahoo Finance ──────────────── live prices ───────────────────────┐
      │                                                           ▼
      └─► GitHub Actions (Python) ──────► `data` branch ─► Next.js on Vercel
EIA, IMF,   forecast.yml, market.yml,        JSON files
Wikipedia,  news.yml
Polymarket
```

- **Site**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, TanStack Query, Recharts, d3-geo and [meridian-ui](https://github.com/NamanSharma2112/Maps) maps.
- **Forecast**: Python 3.13 with pandas, scikit-learn, XGBoost and LightGBM.
- **No server or database**: scheduled jobs write JSON files to the `data` branch, and the site reads them. Live prices come straight from Yahoo Finance, shared between visitors for a minute, with the last published snapshot as the backup.

| Workflow | When | What it does |
|---|---|---|
| `forecast.yml` | Weekdays, 22:20 UTC | Tests the models and writes `forecasts.json`, `seasonality.json`, `inventories.json` and `straits.json` |
| `market.yml` | A few times a day on weekdays (scheduled hourly; GitHub skips many runs) | Writes `market.json` and `history-*.json`, the backup of the prices, and `tankers.json` if a key is set |
| `news.yml` | A few times a day (scheduled hourly) | Writes `news.json` and `odds.json` |
| `ci.yml` | Pull requests and pushes to `main` | Lint, types, tests and build |

Before a forecast is replaced it is added to `forecast-history.jsonl` on the `data` branch. The Forecasting page compares those forecasts with the real prices.

| Data | Source |
|---|---|
| Prices | [Yahoo Finance](https://finance.yahoo.com), delayed |
| US crude inventories | [US Energy Information Administration](https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=WCESTUS1&f=W), weekly |
| Tankers through the straits | [IMF PortWatch](https://portwatch.imf.org), weekly |
| News | [Wikipedia: Current events](https://en.wikipedia.org/wiki/Portal:Current_events), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Chances | Polymarket |
| Production by country, chokepoint volumes | Fixed approximate figures for 2023 in `app/libs` |
| Tanker positions (optional) | [aisstream.io](https://aisstream.io) |

## Run it locally

You need Node.js 22.18 or newer.

```bash
git clone https://github.com/NamanSharma2112/CrudeOilPrediction.git
cd CrudeOilPrediction
npm install
```

To work on the site only, create `.env.local` with this line. The site then uses live prices and the published forecast:

```env
DATA_BASE_URL=https://raw.githubusercontent.com/NamanSharma2112/CrudeOilPrediction/data
```

```bash
npm run dev                        # http://localhost:3000
```

To work on the forecast too, leave that line out and start the Python API as well (Python 3.13):

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
cd backend
python -m uvicorn main:app --port 8000
```

`npm run dev` gets its data from that API. The first forecast takes a few seconds.

### Checks

```bash
npm run lint
npm run typecheck
npm test                           # tests/
npm run build

pip install pytest
cd backend && python -m pytest     # backend/tests/
```

To write the published files yourself, run `python predict_batch.py --out ../data-out` in `backend`, and `python snapshot_news.py --out ../data-out` for the news.

## Deploy your own copy

1. Fork the repository. Under **Settings → Actions → General → Workflow permissions**, choose *Read and write permissions*.
2. In the **Actions** tab, enable workflows, then run **market**, **forecast** and **news** once with *Run workflow*. This creates the `data` branch.
3. Import the repository in Vercel with the default settings and set `DATA_BASE_URL` to `https://raw.githubusercontent.com/<owner>/<repo>/data`.

This repository's own deployment needs no settings. Everything below is optional and listed in [`.env.example`](./.env.example):

| Setting | Where | What for |
|---|---|---|
| `DATA_READ_TOKEN` | Vercel | Private repositories: a fine-grained token with read-only *Contents* access |
| `AISSTREAM_API_KEY` | GitHub Actions secret | Real tanker positions on the map, with a free key from [aisstream.io](https://aisstream.io) |
| `AUTH_SECRET` | Vercel | Sign-in: any random string of 32 or more characters, for example from `npx auth secret` |
| `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | Vercel | Sign-in with a [GitHub OAuth app](https://github.com/settings/developers). Callback URL: `https://<your-domain>/api/auth/callback/github` |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Vercel | Sign-in with a Google OAuth client. Redirect URI: `https://<your-domain>/api/auth/callback/google` |

The Sign in button appears once `AUTH_SECRET` and one provider are set. No page requires an account.

## Project structure

```
app/                    landing page, API routes (app/api), hooks and helpers (app/libs)
app/(dashboard)/        all other pages, with the sidebar
components/dashboard/   charts, maps and panels
components/conflicts/   the Wars & news page
components/landing/     the boxes on the landing page
backend/                forecast, data jobs and the local API
backend/tests/, tests/  tests for the Python code and for the site
.github/                workflows and the script that publishes the data
crudeoil.ipynb          the notebook the project started from
```

## License

MIT

## Author

**Naman Sharma**, Design Engineer: [GitHub](https://github.com/NamanSharma2112) · [Peerlist](https://peerlist.io/namansharma) · [X / Twitter](https://x.com/namansharma)

---

*For information only, not investment advice. Prices are delayed and may be wrong.*
