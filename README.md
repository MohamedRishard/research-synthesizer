# Automated Research & Technical Briefing Synthesizer

An end-to-end, **$0/month** automated pipeline that ingests technical and AI research feeds (Hacker News, arXiv, engineering blogs), deduplicates articles against Google Sheets, synthesizes structured insights with **Gemini 3.5 Flash-Lite**, and delivers a responsive HTML briefing via **Resend**.

## Architecture

```mermaid
flowchart LR
    Cron["cron-job.org (/healthz wake-up)"] --> Trigger["n8n Schedule Trigger (02:30 UTC)"]
    Trigger --> SheetRead["Google Sheets: Get Processed URLs"]
    Trigger --> Feeds["RSS Feeds (HN, arXiv, Blogs)"]
    SheetRead --> Merge["Merge (Append)"]
    Feeds --> Merge
    Merge --> Dedup["Node.js: Canonicalize & Deduplicate"]
    Dedup --> Gate{"New Articles > 0?"}
    Gate -- No --> Stop["Stop Cleanly"]
    Gate -- Yes --> Gemini["Gemini 3.5 Flash-Lite (JSON Schema)"]
    Gemini --> Format["Node.js: Build HTML Digest"]
    Format --> Resend["Resend API: Send Email"]
    Resend --> SheetWrite["Google Sheets: Append Sent URLs"]
```

## $0 Free-Tier Stack

| Component | Service / Tool | Role |
| :--- | :--- | :--- |
| **Orchestration** | Self-hosted **n8n** (`1.123.4` Docker) on **Render** Free Tier | Workflow automation, tuned with `NODE_OPTIONS=--max-old-space-size=256` & `N8N_RUNNERS_ENABLED=false` for 512 MB RAM |
| **State & Credentials** | **Neon** Free PostgreSQL | Persistent storage for workflows, credentials, and execution state across Render restarts |
| **Data Processing** | **Node.js** (n8n Code nodes) | URL canonicalization, HTML stripping, `O(1)` deduplication, JSON validation, HTML email rendering |
| **URL Registry** | **Google Sheets API** (Service Account) | Tracks processed canonical URLs to prevent duplicate synthesis or emails |
| **AI Synthesis** | **Gemini API** (`gemini-3.5-flash-lite`) | Structured JSON output (`responseSchema` + `thinkingLevel: "low"`) for TL;DR, themes, and per-article takeaways |
| **Email Delivery** | **Resend API** | Delivers responsive inline-CSS HTML + plain-text digests |
| **Wake-Up Scheduler** | **cron-job.org** | Daily `/healthz` ping 5 minutes before the scheduled trigger to wake Render's free instance |

## Repository Structure

```text
.
├── Dockerfile                         # n8n 1.123.4 tuned for Render 512 MB Free Tier
├── render.yaml                        # Render Blueprint (Docker, Free plan, /healthz check)
├── .env.example                       # Reference template for all required env vars & secrets
├── .gitignore                         # Excludes .env, Service Account JSON keys, local DBs
├── scripts/
│   ├── clean-and-deduplicate.js       # URL canonicalization, HTML cleaning, 7-day filter, 15-item cap
│   ├── build-gemini-request.js        # Structured JSON schema payload builder for Gemini 3.5 Flash-Lite
│   ├── parse-gemini-response.js       # Response parser & canonical URL validator
│   ├── format-email-html.js           # Responsive HTML + plain-text email generator
│   └── prepare-sheet-rows.js          # Maps delivered articles to Google Sheet columns post-send
└── workflows/
    └── research-synthesizer.json      # Import-ready 14-node n8n workflow
```

## Quick Setup

1. **Neon + Render:** Create a free Postgres DB on [neon.tech](https://neon.tech), deploy this repo on [Render](https://dashboard.render.com/) via `render.yaml`, and populate Section 1 & 2 environment variables from `.env.example`.
2. **Google Sheets:** Create a spreadsheet with a `processed_urls` tab (`canonical_url`, `original_url`, `title`, `source`, `published_at`, `processed_at`, `status`), share it with a free Google Cloud Service Account, and add the credential in n8n.
3. **API Keys:** Add **Header Auth** credentials in n8n for Gemini (`x-goog-api-key`) and Resend (`Authorization: Bearer <key>`).
4. **Import & Activate:** Import `workflows/research-synthesizer.json` into n8n, bind your 4 credential/Sheet ID slots + recipient email, activate the workflow, and point a daily `cron-job.org` ping at `/healthz` 5 minutes before your schedule.
