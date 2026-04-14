# Project Hunter

AI-powered job search automation. Scrapes job boards, filters and scores postings against your profile with an LLM, generates personalized cover letters and cold emails, and tracks your applications end-to-end.

> **Status:** Alpha. Built as a personal tool and open-sourced for anyone who wants to self-host their own job hunt. Expect rough edges, opinionated defaults, and that you'll need to configure a few API keys before it's useful.

---

## What it does

- **Multi-source scraping** — Hacker News "Who's Hiring", Remotive, RemoteOK, Wellfound, and more. Pluggable, see `lib/scraping/`.
- **Pre-LLM filtering** — Keyword, salary, location, blacklist, and work-model filters discard obvious non-matches before spending tokens on AI evaluation.
- **AI matching** — DeepSeek or Gemini scores each remaining job against your CV, skills, and preferences, and writes a short "why this matches you" rationale.
- **Artifact generation** — Personalized cover letters and cold emails per job, in your voice.
- **Application funnel** — `PENDING → MATCHED → APPLIED → INTERVIEWING → OFFER/REJECTED`, with notes, dates, and per-job artifacts.
- **Notifications** — Telegram and Discord webhooks for new high-score matches.
- **Cron-friendly** — Scrape and match on a schedule via Vercel Cron, GitHub Actions, or any cron.

## Tech stack

Next.js 16 (App Router), TypeScript, Prisma + PostgreSQL, Tailwind + shadcn/ui, NextAuth, Playwright + Cheerio, DeepSeek / Gemini, Resend, Sentry, Vitest + Playwright tests.

---

## Quick start

Requirements: Node 20+, a PostgreSQL database (a free [Neon](https://neon.tech) tier works), and at least one LLM API key.

```bash
git clone https://github.com/crstn210/project-hunter.git
cd project-hunter
npm install
cp .env.example .env    # fill in the values you have
npx prisma migrate dev
npm run dev
```

Open `http://localhost:3000`, sign up, and walk through the profile setup (CV upload, preferences, salary floor, locations).

### Required environment variables

At minimum you need:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `AUTH_SECRET` | Random 32-byte secret (`openssl rand -base64 32`) |
| `NEXTAUTH_URL` | `http://localhost:3000` in dev |
| `DEEPSEEK_API_KEY` _or_ `GEMINI_API_KEY` | LLM for matching + artifact generation |
| `CRON_SECRET` | Bearer token protecting `/api/cron/*` |

Optional (enables extra features):

| Variable | Enables |
| --- | --- |
| `RESEND_API_KEY`, `AUTH_RESEND_FROM` | Magic-link email login in production |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Telegram new-match alerts |
| `DISCORD_WEBHOOK_URL` | Discord new-match alerts |
| `SENTRY_DSN` | Error reporting |
| `BRIGHT_DATA_API_KEY` / `SCRAPINGBEE_API_KEY` | Rotating proxies for scrapers that get rate-limited |

See `.env.example` for the full list and inline notes.

---

## How it works

```
┌──────────┐    ┌────────────┐    ┌─────────────┐    ┌────────────┐
│ Scrapers │──▶ │ Pre-filter │──▶ │ LLM matcher │──▶ │  Database  │
└──────────┘    └────────────┘    └─────────────┘    └────────────┘
                                         │                 │
                                         ▼                 ▼
                                  ┌─────────────┐   ┌────────────┐
                                  │  Artifacts  │   │ Dashboard  │
                                  │ (cover ltr, │   │ (Next.js)  │
                                  │ cold email) │   └────────────┘
                                  └─────────────┘          │
                                                           ▼
                                                  ┌─────────────┐
                                                  │Notifications│
                                                  │ (TG/Discord)│
                                                  └─────────────┘
```

1. **Scrape** — `npm run scrape` (or hit `/api/cron/scrape` with the bearer token) fetches raw postings from each configured source.
2. **Pre-filter** — `lib/scraping/filters.ts` drops jobs by blacklist, work model, location restriction, min salary, and rejected keywords. Typically discards 60–70% before AI sees them.
3. **Match** — `npm run match` sends survivors to the configured LLM with the user's CV + preferences. Each job gets a `score (0–100)`, a `reasoning` string, and a `missingSkills` list.
4. **Generate** — For any job above your threshold (default 70), `npm run generate-artifacts` produces a cover letter and cold email.
5. **Review** — Everything surfaces in the dashboard at `/` — filter by status, expand any job, copy or edit artifacts, mark applied.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright end-to-end |
| `npm run scrape` | Run the scraping pipeline once |
| `npm run match` | Run AI matching on pending jobs |
| `npm run generate-artifacts` | Generate cover letters for matched jobs |

---

## Deploying

Designed for Vercel + Neon, but nothing is Vercel-specific:

1. Push the repo to your own GitHub.
2. Import into Vercel, set the env vars above.
3. Add a Neon Postgres integration (or any Postgres URL in `DATABASE_URL`).
4. Run `npx prisma migrate deploy` in the Vercel build step or a release command.
5. Point Vercel Cron at `/api/cron/scrape` and `/api/cron/match` (see `vercel.json`) with your `CRON_SECRET` as a Bearer header.

Estimated monthly cost for personal use on free tiers + DeepSeek: **$0–20**.

## Security notes

- `.env` is gitignored — never commit it.
- `/api/cron/*` endpoints require `Authorization: Bearer ${CRON_SECRET}`.
- CV text and salary bands are encrypted at the application layer before being stored.
- All user input is validated with Zod before hitting the database.
- Prisma is used for all queries; no raw SQL.

If you find a security issue, please open a private GitHub security advisory rather than a public issue.

## Contributing

Issues and PRs are welcome, but this is primarily a personal project — expect opinionated responses. If you want to add a scraper, look at `lib/scraping/remotive.ts` for the cleanest example and keep each source behind a feature flag.

## Author

Built by **Cristian Agudelo** ([@crstn210](https://github.com/crstn210)) — senior frontend engineer, React/Next.js/TypeScript, based in Medellín, Colombia. Open to remote roles and interesting contracts.

## License

MIT © Cristian Agudelo
