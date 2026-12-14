# Clinical & Medical Practice Lead Generator

An office tool for building call lists of US medical providers. It searches the federal CMS NPPES NPI Registry, optionally writes a front-desk calling script for each lead with OpenAI, and exports the results to Excel (`.xlsx`) or CSV.

It is built for medical billing / RCM companies, healthcare SaaS vendors and equipment distributors who cold-call practices.

---

## Features

- **Live US provider data:** queries the CMS NPPES NPI Registry on every search. Results are registered providers and organizations, not scraped directory listings.
- **Target states:** All Target States (national), Massachusetts (primary), NY, CA, NJ, CT, WA, MD, VA, IL, TX and FL.
- **11 specialties:**
  - Imaging & Radiology
  - Dialysis & Specialty Clinics
  - Behavioral Health / TMS
  - Surgery Centers / ASCs
  - Emergency Physician Groups
  - Orthopaedic
  - Neurology
  - Dermatology
  - Endocrinology
  - GP / Family Practice
  - Physicians & Multi-Specialty Clinics
- **Per lead:** NPI, facility / practice name, specialty and taxonomy, front-desk phone, fax, authorized official, address, who to ask for, purpose of contact and a calling script.
- **AI calling scripts (optional):** OpenAI (`gpt-4o-mini`) writes a purpose of contact and a 2-sentence phone opener for each lead. Without an API key the app uses a built-in template script instead.
- **Exports:** styled Excel (`.xlsx`) and clean CSV (`.csv`).
- **Optional password protection:** HTTP Basic Auth, switched on with two environment variables.

---

## Requirements

- **Node.js 22 or newer** (the `openai` package requires it).
- npm (ships with Node.js). Production installs with npm too. A `pnpm-lock.yaml` is also included if you prefer pnpm locally.
- Internet access, since searches call the NPPES API.

---

## Quick start (local)

1. Install dependencies:
   ```bash
   npm install
   ```
2. *(Optional)* create a `.env` file for your settings:
   ```bash
   cp .env.example .env
   ```
3. Start the web app:
   ```bash
   npm start
   ```
   Use `npm run dev` to restart automatically when files change. `./start.sh` also works: it installs dependencies, **kills whatever is using port 8000**, and prints your LAN / Tailscale URLs.
4. Open **http://localhost:8000**.

---

## Configuration

Settings come from environment variables, or from a `.env` file locally. `.env` is git-ignored. See [.env.example](.env.example).

| Variable | Required | Purpose |
| :--- | :---: | :--- |
| `API_KEY` (or `OPENAI_API_KEY`) | No | OpenAI key for AI calling scripts. Leave empty to use the built-in template scripts. |
| `BASIC_AUTH_USER` and `BASIC_AUTH_PASS` | No | Set **both** to require a username and password for the whole site, API included. If either is empty, auth is off. |
| `PORT` | No | Port to listen on (default `8000`). Hosts such as Hostinger set this for you. |
| `NODE_ENV` | No | Set to `production` when deployed so Express hides error details. |

> **Protect public deployments.** Anyone who can reach the site can run searches and, with AI enabled, spend your OpenAI credit. Set `BASIC_AUTH_USER` and `BASIC_AUTH_PASS` before exposing it. The server logs `Basic auth: DISABLED` at startup when they are missing.

---

## Command line

Generate leads straight into a file, without the web UI:

```bash
node server.js --cli --state MA --specialty orthopaedic --limit 10 --output leads.xlsx
```

| Flag | Default | Notes |
| :--- | :--- | :--- |
| `--state` | `MA` | A state code from the list above, or `ALL`. |
| `--specialty` | `orthopaedic` | One of: `imaging_radiology`, `dialysis_specialty`, `behavioral_health`, `surgery_centers`, `emergency_physicians`, `orthopaedic`, `neurology`, `dermatology`, `endocrinology`, `gp_family_practice`, `physicians_clinics`. |
| `--limit` | `10` | Maximum leads to fetch. |
| `--output` | `leads.xlsx` | Ends in `.xlsx` for Excel; anything else is written as CSV. |
| `--no-ai` | off | Skip OpenAI script generation. AI is attempted by default and falls back to the template script if no key is set. |

---

## How lead limits work

The dashboard offers 5, 10, 20, 50, 100, a custom count, or **API Max (up to 2,400 per specialty)**. The NPPES API returns at most 1,200 records per provider type (organizations, then individuals), so about 2,400 is the ceiling. Fewer leads come back when results are filtered out by state or by NPIs you already excluded. AI scripts are billed per lead to your OpenAI key, so large AI runs cost more.

---

## HTTP API

The dashboard uses these endpoints, and you can call them directly. JSON bodies are limited to 15 MB.

| Method and path | Body | Returns |
| :--- | :--- | :--- |
| `GET /api/config` | none | `{ states, specialties }` |
| `POST /api/leads/search` | `{ state, specialties: [keys], limit_per_specialty, ai_enrich, exclude_npis: [] }` | `{ total, state, leads }` |
| `POST /api/leads/export/excel` | `{ leads }` | `clinical_leads.xlsx` |
| `POST /api/leads/export/csv` | `{ leads }` | `clinical_leads.csv` |

---

## Project layout

| File | Role |
| :--- | :--- |
| `server.js` | Entry point. Starts the web server, or runs the CLI when `--cli` is passed. |
| `app.js` | Express app and routes (no port is opened here, so tests can import it). |
| `auth.js` | Optional HTTP Basic Auth middleware. |
| `config.js` | States, specialties, taxonomy queries and default pain points. |
| `nppesClient.js` | Calls the NPPES API and turns results into lead records. |
| `aiEnricher.js` | OpenAI script generation. |
| `exporter.js` | Excel and CSV generation. |
| `static/index.html` | The single-page dashboard (Tailwind via CDN). |
| `test/` | Test suite. |
| `report.md` | Data-source and accuracy write-up. |

---

## Tests

```bash
npm test
```

Runs the Node.js built-in test runner (`node --test`). Two of the tests call the live CMS NPPES API, so they need internet access and can fail on a flaky connection. Nothing runs the tests automatically, so run them before pushing to `main`.

---

## Deploying to Hostinger

Production runs at **https://laden.ran-ai.com** as a Hostinger Node.js web app, deployed from this GitHub repository through hPanel's Git integration. Hostinger installs dependencies with `npm install` and starts `server.js`. Only committed code is deployed: push to `main`, then redeploy from the app's dashboard in hPanel (if auto-deploy is on, the push does this for you).

### hPanel settings

| Setting | Value |
| :--- | :--- |
| Source | Git: this repository, branch `main` |
| Framework / application type | Express |
| Node.js version | **22** (this app needs 22+; 18 and 20 will not work) |
| Package manager | npm |
| Build command | None (there is no build step) |
| Entry file | `server.js` |

**Domain:** on the app's dashboard choose **Connect domain** and enter `laden.ran-ai.com`. If `ran-ai.com`'s DNS is managed outside Hostinger, add an **A record** for `laden` pointing at the hosting IP that hPanel shows. SSL is issued automatically once DNS resolves, which can take up to 24 hours.

**Environment variables** (the app's **Environment variables** section in hPanel; saving redeploys the app):

- `BASIC_AUTH_USER` and `BASIC_AUTH_PASS`: **strongly recommended**, since the site is public otherwise.
- `API_KEY`: your OpenAI key, if you want AI scripts.
- `NODE_ENV=production`
- Do **not** set `PORT`. Hostinger assigns it and the app reads it automatically.

### Checking a deploy

- `https://laden.ran-ai.com/api/config` should return `200` (auth off) or `401` (auth on).
- In hPanel's runtime logs, a healthy start prints `Clinical Lead Generator (Node.js) server running at ...` and `Basic auth: enabled`.
- A Hostinger **503** page means the app is not listening. Check the runtime logs for a crash and that the Node.js version is 22+.

> **Keep `server.js` starting unconditionally.** Hostinger loads the entry file through its own launcher, so a guard such as `if (process.argv[1] === fileURLToPath(import.meta.url))` is never true there. The app then never opens a port and every request gets a 503.
