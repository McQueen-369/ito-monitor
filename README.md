# ITO Monitor

A personal, bilingual (English / 繁體中文·台灣) dashboard with:

- **Watchlist**: live price tiles (TradingView widgets). Add or remove tickers in the page; the list is saved per browser.
- **World event map**: located events, coloured by severity.
- **Situation summary**: AI-written summary cards and a **Global Stress Index** (0 = calm, 100 = systemic collapse).
- **News feed**: headlines from public RSS feeds, filterable by category, with Traditional Chinese translations of the newest headlines.

Static site on GitHub Pages. A GitHub Actions workflow refreshes news every 15 minutes and the AI summary about once an hour.

## How it works

```
Browser (GitHub Pages)
 ├─ TradingView widgets ── live prices, no API key
 └─ reads data/news.json + data/summary.json (re-checked every 60 s)

GitHub Actions (every 15 min)
 ├─ scripts/fetch_news.mjs  → data/news.json      (RSS feeds in data/feeds.json)
 ├─ scripts/summarize.mjs   → data/summary.json   (OpenAI API, at most hourly)
 └─ deploys the site to Pages (data is not committed to git)
```

## One-time setup

1. **Merge this branch into `main`.** The workflow deploys from `main`.
2. **Turn on Pages:** Settings → Pages → *Build and deployment* → Source: **GitHub Actions**.
3. **Add your OpenAI key:** Settings → Secrets and variables → Actions → *New repository secret*:
   `OPENAI_API_KEY` = your key. Without it the site still works, just with no summary, map events or translations.
4. **(Recommended) set the model:** same page, *Variables* tab → `OPENAI_MODEL` = the model you want, e.g. a current small/cheap model from your OpenAI account. If unset the script uses `gpt-4.1-mini`.
5. **(Recommended) set a monthly spending limit** in your OpenAI account's billing settings.
6. Run it once by hand: Actions → *Update data and deploy* → *Run workflow* (tick *Regenerate the AI summary now*).

The site URL appears in Settings → Pages, usually `https://mcqueen-369.github.io/ito-monitor/`.

## Settings you can change

| What | Where |
|---|---|
| Default tickers | `DEFAULTS` in `assets/js/tickers.js` (use TradingView symbols like `NASDAQ:NVDA`) |
| News sources | `data/feeds.json` |
| Summary frequency | repo variable `SUMMARY_MIN_AGE_MIN` (default 55 minutes) |
| News frequency | `cron` in `.github/workflows/update-and-deploy.yml` (GitHub's minimum is 5 min, and runs can start late) |
| UI text | `assets/js/i18n.js` |

## Local development

```bash
npm ci
npm test
npm run news                      # fetch feeds into data/news.json
OPENAI_API_KEY=... npm run summary
npm run serve                     # http://localhost:8080
```

## Things to know

- **Not private.** Anyone with the URL can open a GitHub Pages site. The page asks search engines not to index it, but that is a request, not access control.
- **The Global Stress Index is an AI opinion**, not a measured statistic. The model gets a rubric and the previous score, and the script limits each update to ±15 points so it can't jump wildly. Treat it as a mood gauge.
- **Prices:** S&P 500 uses FOREXCOM's `SPXUSD` CFD, because TradingView does not allow the index itself in free widgets. Some exchanges' prices are delayed in widgets.
- **News content:** only headlines, short snippets and links are stored. Full articles stay with their publishers.
- Nothing here is financial advice.

## Licences of bundled files

`assets/vendor/`: d3, topojson-client and world-atlas (Natural Earth data), all ISC-licensed; see the `LICENSE-*` files.
