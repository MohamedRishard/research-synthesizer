# Automated Research & Technical Briefing Synthesizer

Self-hosted **n8n** instance running on **Render** (Free Docker Web Service) backed by **Neon PostgreSQL** (Free tier), synthesizing technical articles with **Gemini 2.5 Flash**, deduplicating URLs in **Google Sheets**, and delivering HTML digests via **Resend**.

## Phase 1: Render + Neon Setup

1. **Create a Neon PostgreSQL Database (Free Tier)**
   - Sign up at [neon.tech](https://neon.tech) and create a project (e.g., `research-synthesizer`).
   - Copy the Postgres connection details (`Host`, `Database`, `User`, `Password`) from **Connection Details**.

2. **Push This Repo to GitHub**
   - Push `Dockerfile`, `render.yaml`, `README.md`, `.env.example`, and `.gitignore` to a private GitHub repository (never commit `.env` or secret JSON files).

3. **Deploy on Render (Free Tier)**
   - In the [Render Dashboard](https://dashboard.render.com/), either:
     - Click **New -> Blueprint** and select your GitHub repo (`render.yaml` pre-configures `plan: free`, `runtime: docker`, and `healthCheckPath: /healthz`), **or**
     - Click **New -> Web Service**, connect your repo, choose **Docker**, and select the **Free** instance type.
   - Fill in the Environment Variables from `.env.example` (Sections **1** and **2**):
     - `N8N_ENCRYPTION_KEY` (generate with `openssl rand -hex 32` and save a backup)
     - `N8N_HOST` (`<your-service-name>.onrender.com`)
     - `WEBHOOK_URL` (`https://<your-service-name>.onrender.com/`)
     - `GENERIC_TIMEZONE` / `TZ` (e.g., `UTC` or your local IANA timezone)
     - `DB_POSTGRESDB_HOST`, `DB_POSTGRESDB_DATABASE`, `DB_POSTGRESDB_USER`, `DB_POSTGRESDB_PASSWORD`

4. **Free-Tier Spin-Down & Scheduling Note**
   - Render Free Web Services sleep after **15 minutes without inbound HTTP traffic**, which pauses n8n's internal `Schedule Trigger`.
   - To keep runs reliable at **\$0**, use a free external ping service (such as [cron-job.org](https://cron-job.org)) to either:
     - Ping `/healthz` every 10 minutes during a 30-minute window around your daily digest schedule, **or**
     - Call an n8n Webhook trigger once per day (which wakes Render on demand and saves your 750 free monthly instance hours).
