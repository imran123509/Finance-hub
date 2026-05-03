# Deploying Finance Trading Hub to Render

End-to-end walkthrough for getting the entire system live on Render's Free / Hobby tier in roughly 30 minutes. This is the deployment guide for `render.yaml` and the `Dockerfile.render` files added to each service.

---

## What gets provisioned

Applying the blueprint creates eight resources in your Render workspace:

| Resource | Type | Plan | Purpose |
|---|---|---|---|
| `finance-hub-postgres` | PostgreSQL 15 | Free | Transactions, portfolios, historical data |
| `finance-hub-redis` | Key Value | Free | Streams (Kafka substitute) + cache + pub/sub |
| `api-gateway` | Web (Docker) | Free | Public REST + WebSocket entrypoint, JWT auth |
| `order-management` | Web (Docker) | Free | OMS — orders/fills lifecycle |
| `portfolio-service` | Web (Docker) | Free | PnL, positions, exposure |
| `market-data` | Web (Docker) | Free | Tick publisher |
| `trading-engine` | Web (Docker) | Free | Strategy execution + risk |
| `backtesting-engine` | Web (Docker) | Free | On-demand backtests |
| `dashboard` | Web (Docker) | Free | Next.js UI |
| `keep-warm` | Cron (Docker) | Free | Pings each service every 10 min |

---

## Prerequisites

You need a GitHub/GitLab/Bitbucket repo containing this project, a Render account (free), and roughly 30 minutes for the first deploy. No CLI required — everything is dashboard-driven.

If you intend to use real market data instead of the built-in mock provider, also have an API key ready from one of: Alpha Vantage (free tier 25 req/day), Polygon.io (free tier 5 req/min), or Finnhub (free tier 60 req/min).

---

## Step 1 — Push the deploy files to your repo

From the repo root:

```bash
git add render.yaml DEPLOY_RENDER.md .env.render.example \
        services/*/Dockerfile.render \
        frontend/Dockerfile.render
git commit -m "chore: add Render deployment blueprint"
git push
```

The `Dockerfile.render` files sit alongside the existing `Dockerfile`s — local docker-compose dev keeps working, Render uses the `.render` variants.

---

## Step 2 — Enable Next.js standalone output

Render's frontend Dockerfile expects Next.js standalone output. Edit `frontend/next.config.js`:

```js
module.exports = {
  output: 'standalone',
  // ...rest of your config
}
```

Add a `/api/health` route at `frontend/src/pages/api/health.js` (or `app/api/health/route.js` if using app router):

```js
// pages/api/health.js
export default function handler(req, res) {
  res.status(200).json({ status: 'ok' })
}
```

Commit and push.

---

## Step 3 — Apply the blueprint

In the Render dashboard:

1. Click **New** → **Blueprint**.
2. Connect your GitHub account if you haven't, then select the repo.
3. Render reads `render.yaml` from the default branch and shows a preview of the eight resources.
4. Click **Apply**.

Render starts provisioning Postgres (~2 min) and Redis (~30 s) first, then builds and deploys each Docker service in parallel. Total first-deploy time is usually 8–15 minutes because the Python images install numpy/pandas-class dependencies.

---

## Step 4 — Enter secrets

Three values are marked `sync: false` in `render.yaml` — Render does NOT generate them, so you set them yourself:

| Service | Variable | Notes |
|---|---|---|
| `market-data` | `MARKET_DATA_API_KEY` | Skip if `MARKET_DATA_PROVIDER=mock` (default) |
| `trading-engine` | `BROKER_API_KEY` | Only when `FEATURE_LIVE_TRADING=true` |
| `trading-engine` | `BROKER_API_SECRET` | Only when `FEATURE_LIVE_TRADING=true` |

For each: dashboard → service → **Environment** tab → fill in → **Save**. The service redeploys automatically.

Everything else (`DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, internal service URLs) is wired automatically from the blueprint.

---

## Step 5 — Run the database migrations

Postgres comes up empty. The portfolio service has a migration script — run it once:

1. Dashboard → `portfolio-service` → **Shell** tab.
2. Run `npm run migrate`.

If the trading-engine or backtesting-engine has its own migrations or seed scripts, run those the same way.

---

## Step 6 — Verify the system is healthy

Each service should turn green within a minute of finishing deploy. Quick sanity checks:

```bash
# Replace with your actual Render URLs (find them on each service's overview page)
curl https://api-gateway-xxxx.onrender.com/health
curl https://market-data-xxxx.onrender.com/health
curl https://trading-engine-xxxx.onrender.com/health
```

Then open `https://dashboard-xxxx.onrender.com` in your browser — the UI should load and connect to the gateway over WebSocket.

In the Postgres shell (dashboard → `finance-hub-postgres` → **Connect** → **External Connection** → use the printed `psql` command):

```sql
\dt
SELECT * FROM positions LIMIT 5;
```

In the Redis shell (dashboard → `finance-hub-redis` → **Connect**):

```
XLEN stream:ticks
XINFO GROUPS stream:ticks
```

You should see ticks accumulating and the `trading-engine-group` consumer registered.

---

## What changed vs. local development

The biggest architectural delta is the streaming layer: Kafka → Redis Streams. The data model is essentially the same (append-only log, consumer groups, offsets, message acknowledgement), but the API differs.

If your existing service code uses `kafkajs` (Node) or `aiokafka` (Python), you'll need to swap to `ioredis` and `redis-py` respectively. The publish/consume primitives map cleanly:

| Kafka concept | Redis Streams equivalent |
|---|---|
| Topic | Stream key (e.g. `stream:ticks`) |
| Producer.send(topic, msg) | `XADD stream:ticks * field value field value …` |
| Consumer group | `XGROUP CREATE stream:ticks group-name $ MKSTREAM` |
| poll/subscribe | `XREADGROUP GROUP group-name consumer-name COUNT n BLOCK ms STREAMS stream:ticks >` |
| Commit offset | `XACK stream:ticks group-name message-id` |
| Partitions | Single stream (ordering by ID); shard into multiple stream keys for parallelism |

Throughput on a single Redis instance is comfortably in the tens of thousands of messages per second — well above what an MVP paper-trading system produces. If you outgrow that, see the "Upgrading off free tier" section below for the Kafka swap path.

---

## Free-tier limits to know about

**Web service sleep.** Free web services sleep after 15 minutes of HTTP inactivity. The `keep-warm` cron job in the blueprint pings every service every 10 minutes to prevent this. If you remove the cron, expect the trading loop to halt during quiet periods.

**Postgres expires after 90 days.** Free Postgres databases are deleted 90 days after creation. Before then, either upgrade to Starter ($7/mo) or `pg_dump` your data and re-create. Render emails reminders.

**Redis is 25 MB.** Streams + cache combined. The blueprint sets `maxmemoryPolicy: noeviction` so the service rejects writes when full rather than silently dropping data. Trim streams periodically with `XTRIM stream:ticks MAXLEN ~ 10000` (the `~` makes it cheap).

**Free instance hours.** Each free service gets 750 hours/month of compute. With 7 web services running 24/7 you'd far exceed that, but free services sleep when idle so real consumption stays well below the cap for paper-trading traffic.

**Egress bandwidth.** 100 GB/month total across all free services. Plenty for a dashboard MVP.

---

## Upgrading off free tier

When you're ready to run something resembling production:

**Tier upgrades that matter most.** Postgres → Starter ($7/mo) removes the 90-day expiry and bumps connection limits. Redis → Starter ($10/mo) bumps memory to 250 MB. `api-gateway` → Starter ($7/mo) removes sleep so the dashboard always loads instantly.

**Swap to private services.** Once you're paying, change the Python services and `order-management` from `type: web` to `type: pserv` (private) so they're no longer reachable from the public internet. The `api-gateway` stays public; everything else moves behind it.

**Real Kafka.** Sign up for Upstash Kafka (serverless, ~$0.40/M req) or Confluent Cloud Basic (~$50/mo). Set `USE_KAFKA=true` plus `KAFKA_BROKERS`/`KAFKA_USERNAME`/`KAFKA_PASSWORD` in each service. Update the streaming code path to use `kafkajs`/`aiokafka` instead of Redis Streams. The producer/consumer interfaces are similar enough that a feature flag with both implementations is reasonable.

**Persistent disks for backtests.** If backtest results grow large, attach a paid disk to `backtesting-engine` and write reports/parquet files there.

**Region pinning.** All services in the blueprint default to `oregon`. For lower latency to NYSE/NASDAQ feeds, change to `virginia`. Keep Postgres + Redis + the trading-loop services in the same region — cross-region hops add 50–80 ms.

---

## Troubleshooting

**Build fails with "next/standalone not found".** Step 2 wasn't applied. Add `output: 'standalone'` to `next.config.js` and redeploy.

**Service shows "Deploy succeeded" but health check fails.** The app isn't binding to `$PORT`. Verify it reads `process.env.PORT` (Node) or `os.environ['PORT']` (Python) and binds to `0.0.0.0`, not `127.0.0.1`.

**`fromService` env var is empty.** The referenced service hasn't deployed yet. Render resolves these on each subsequent deploy — trigger a manual redeploy of the dependent service from the dashboard.

**WebSocket connections drop every 15 minutes.** Free tier sleeps the gateway. Check that the `keep-warm` cron is enabled, or upgrade `api-gateway` to Starter.

**"too many connections" in Postgres.** Free tier allows 97 connections. Use a connection pool (`pg-pool` for Node, `asyncpg.Pool` or `psycopg_pool` for Python) and cap each service at ~10 connections.

**Redis shows OOM errors.** Streams have grown past 25 MB. Add `XTRIM stream:NAME MAXLEN ~ 10000` calls in your producer code, or upgrade Redis to Starter.

**Cron job runs but services still sleep.** Verify the cron's URLs match your actual `*.onrender.com` hostnames — if you renamed any service in `render.yaml`, the hostnames change. Edit the `dockerCommand` in the cron block to match.

---

## Architecture at a glance

```
                                  ┌─────────────────────────────────┐
                                  │   Render (oregon region)        │
  Browser ─── HTTPS/WSS ─────────▶│                                 │
                                  │  ┌───────────────────────────┐  │
                                  │  │ dashboard (Next.js)       │  │
                                  │  └─────────────┬─────────────┘  │
                                  │                │                │
                                  │  ┌─────────────▼─────────────┐  │
                                  │  │ api-gateway (Node)        │  │
                                  │  │ JWT · WS · rate limit     │  │
                                  │  └──┬──────┬──────┬──────┬───┘  │
                                  │     │      │      │      │      │
                                  │  ┌──▼──┐ ┌─▼──┐ ┌─▼──┐ ┌─▼──┐   │
                                  │  │OMS  │ │Port│ │Mkt │ │Back│   │
                                  │  │Node │ │Node│ │Py  │ │Py  │   │
                                  │  └──┬──┘ └─┬──┘ └─┬──┘ └─┬──┘   │
                                  │     │      │      │      │      │
                                  │     │   ┌──▼──┐   │      │      │
                                  │     │   │Trade│◀──┘      │      │
                                  │     │   │Eng  │          │      │
                                  │     │   │Py   │          │      │
                                  │     │   └──┬──┘          │      │
                                  │     │      │             │      │
                                  │  ┌──▼──────▼─────────────▼───┐  │
                                  │  │ finance-hub-redis         │  │
                                  │  │ Streams · pub/sub · cache │  │
                                  │  └───────────────────────────┘  │
                                  │  ┌───────────────────────────┐  │
                                  │  │ finance-hub-postgres      │  │
                                  │  │ orders · fills · positions│  │
                                  │  └───────────────────────────┘  │
                                  └─────────────────────────────────┘
```

Streams flow:
`market-data` → `stream:ticks` → `trading-engine` → `stream:orders` → `order-management` → `stream:fills` → `portfolio-service` → `stream:portfolio` → `api-gateway` (WebSocket fanout) → `dashboard`.
