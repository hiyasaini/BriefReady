# BriefReady

**Clarity before commitment.** An AI scope-clarity workspace by Team MINDSMESH.

BriefReady turns a vague client request into an evidence-backed project brief. Every point is labelled **Confirmed**, **Unclear**, **Missing** or **Suggested**, and every quote is verified in code against the client's own words.

> The AI drafts. Our code verifies every quote. The human decides.

---

## Quick start

Requirements: Node.js 20+, a Google Gemini API key (free from Google AI Studio) and, for sign-in, a free Supabase project (see **Accounts** below). On your own computer you can try it without Supabase first: it runs as clearly labelled *local development* on `localhost` only.

```bash
git clone https://github.com/hiyasaini/BriefReady.git
cd BriefReady
npm install                     # also copies the OCR engine into public/ocr (see below)
npm run set-key                 # once per computer: paste your Gemini key
npm run dev                     # http://localhost:3000
```

Then open **http://localhost:3000/app**, click **Example request** (or upload a file) and **Start analysis**. The top bar shows **AI connected** when the key works. With the Supabase settings in `.env.local`, the same address asks you to sign in, exactly like the live site.

`npm install` runs `scripts/copy-ocr-assets.mjs`, which copies the OCR engine (tesseract.js), its English language data and the PDF renderer worker from `node_modules` into `public/ocr`. They are served by the app itself, so scanned documents are read in the browser with no CDN. The folder is generated, so it is not committed. If OCR ever reports that it cannot start, run `npm install` again.

`npm run set-key` checks the key with Google and saves it in your user folder (`~/.briefready/gemini-key`), **outside the project**, so it is never committed or uploaded and every copy of BriefReady on that computer uses it, even a fresh download. `npm run set-key -- --remove` deletes it. A `GEMINI_API_KEY` in `.env.local` or the environment always takes priority. Never paste the key into a source file: it would reach the browser and GitHub.

| Variable | Required | Default | Notes |
|---|---|---|---|
| `GEMINI_API_KEY` | Yes* | none | Create one at Google AI Studio. Server-side only; never prefix with `NEXT_PUBLIC_`. *Not needed locally if you ran `npm run set-key`; required on Vercel. |
| `GEMINI_MODEL` | No | automatic | Leave unset: BriefReady asks Google which models your key can use and picks the best (gemini-3.8-flash, gemini-3.6-flash, gemini-3.5-flash-lite, ...). Set it only to force one model first; a retired or busy model is skipped. |
| `GEMINI_FALLBACK_MODELS` | No | the preferred list | Your own backup order, comma-separated, or `none`. Newer Flash models Google lists are added automatically. |
| `BRIEFREADY_RULES_FALLBACK` | No | `on` | When every model fails (busy, timing out, rate-limited), BriefReady makes a **rule-based draft**: exact quotes, vague words and checklist gaps, clearly labelled on every page, never shown as AI. `off` shows the AI error instead. |
| `GEMINI_API_BASE` | No | Google's endpoint | Used only by the end-to-end tests to point at a local stand-in. Leave unset in production. |
| `SUPABASE_URL` | Yes (deployed) | none | Accounts and cloud sync. **Required on any deployed site**: without it the site stays locked and says sign-in is not set up. Only `localhost` runs without it, as labelled local development. |
| `GOOGLE_SIGN_IN` | No | off | `on` shows **Continue with Google** (needs accounts and the Google provider in Supabase; see below). |
| `DEMO_ACCOUNT_EMAIL` / `DEMO_ACCOUNT_PASSWORD` | Recommended | none | A shared demo login, **shown on the sign-in page on purpose** with a one-click button, for judges. Create the user in Supabase first. Never use a real person's account; its password cannot be changed from the app. |
| `SUPABASE_ANON_KEY` | Yes (deployed) | none | The project's public anon key (safe in the browser; row-level security protects data). Never use the service-role key. |

Without a Gemini key the app still runs, but analysis is disabled and the UI says so. It never shows made-up results.

### Accounts (required for a deployed site)

Every visitor signs up or signs in; each person's projects are private to their account. About 10 minutes, free tier:

1. Create a project at supabase.com. In **SQL Editor**, paste and run all of `supabase/schema.sql`. It creates the `projects` table with row-level security, so each user can read and write only their own rows, and nobody signed out can touch it.
2. **Authentication → Sign In / Providers → Email:** keep it on. For an event, untick **Confirm email** so new users can sign in straight away (Supabase's built-in email sends only a few messages an hour).
3. **Authentication → URL Configuration:** set the Site URL to your live link, and add `https://<your-domain>/auth/reset` and `https://<your-domain>/app/**` to the redirect URLs.
4. **The demo account for judges:** Authentication → Users → **Add user → Create new user**, enter an email such as `demo@yourteam.app` and a password, tick **Auto Confirm User**.
5. Put these in `.env.local` (and later in Vercel): `SUPABASE_URL` and `SUPABASE_ANON_KEY` (Project Settings → API; the *anon / publishable* key, never the service-role key), `DEMO_ACCOUNT_EMAIL` and `DEMO_ACCOUNT_PASSWORD` (the user from step 4).
6. Run `npm run check:accounts`. It checks each step and says exactly what to fix. It prints no secrets.

With these set:
- `/app` requires sign-in.
- Sign up, sign in, sign out, forgot password and reset password all work.
- Passwords are handled by Supabase Auth; BriefReady never stores them.
- Projects sync to Postgres, and the top bar shows "Saving…", "Saved" or "Not synced" with a Retry button.
- The AI routes reject requests without a valid session token (401).

- The sign-in page shows the **demo account** (email and password, with copy buttons) and a **Sign in with the demo account** button. It is shared by everyone who uses it, and the page says so.

Without these settings a deployed site is **locked**: the workspace and the sign-in page say "Sign-in is not set up", and the AI routes answer 503. Only on your own computer (`localhost`) does the app open without accounts, labelled **Local development** in the top bar, with projects kept in that browser.

### Google sign-in (optional)

The sign-in and sign-up pages show **Continue with Google** only when `GOOGLE_SIGN_IN=on` and accounts are configured.

1. In Google Cloud Console → APIs & Services → Credentials, create an **OAuth client ID** (type: Web application). Add this **Authorised redirect URI**: `https://<your-project>.supabase.co/auth/v1/callback` (shown in Supabase under Authentication → Providers → Google).
2. In Supabase → Authentication → Providers → **Google**: switch it on and paste the Client ID and Client Secret. The secret stays in Supabase; it is never put in this app.
3. In Supabase → Authentication → URL Configuration: set the Site URL to your deployment and add `https://<your-domain>/app/**` to the redirect URLs.
4. Set `GOOGLE_SIGN_IN=on` (in Vercel: Project → Settings → Environment Variables) and redeploy.

If the provider is not switched on in Supabase, the button says so instead of failing silently.

### Deploy to Vercel

1. Push this folder to a GitHub repository.
2. Import it in Vercel. The framework (Next.js) is detected automatically.
3. Under **Project → Settings → Environment Variables** add `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `DEMO_ACCOUNT_EMAIL` and `DEMO_ACCOUNT_PASSWORD` (and `GOOGLE_SIGN_IN=on` if you set up Google).
4. Deploy. API routes run as serverless functions (`maxDuration` 60 s).

---

## What's inside

| Screen | Route | What it does |
|---|---|---|
| Landing | `/` | Marketing site: product preview, how it works, features, evidence-first explanation, privacy. |
| Your Studio | `/app` (paste or upload a request, then continue projects) | Projects, sample requests, open decisions, recently edited briefs. Honest empty states. |
| Request Analyzer | `/app/new` | Name, type, request, character count, samples, Privacy Mask. Streams real progress from the server. |
| Overview | `/app/p/[id]` | Summary, counts, Quote Guard result, masked items, clarity, next steps. Re-run and delete. |
| Evidence Lens | `/app/p/[id]/evidence` | Three columns: original request, findings with search and filters, details. Click to highlight the exact source words. Edit, add and send to the Decision Room. |
| Vague terms | `/app/p/[id]/vague` | Each flagged phrase in context, why it is vague, the dimension, a suggested question, a link to the source, and a "Not vague here" correction. |
| Scope X-Ray | `/app/p/[id]/xray` | Six dimensions (Functionality, Design, Content, Timeline, Responsibilities, Technical) with a deterministic, displayed formula, plus a drill-down to findings and questions. |
| Brief Editor | `/app/p/[id]/brief` | Tiptap rich-text brief (9 sections plus separate AI suggestions). Save (Ctrl/⌘+S), unsaved indicator, copy as Markdown, download `.md`, print to PDF, regenerate. |
| Decision Room | `/app/p/[id]/decisions` | Awaiting, Answer received and Resolved columns. Generate, add, edit, delete, copy and resolve questions. A client-ready message. Record answers. |
| History | `/app/p/[id]/history` | Change log, plus the original request and client replies kept separately. |
| Data & privacy | `/app/settings` | AI status, setup steps, what is stored where, export all, delete all. |
| Roadmap | `/app/roadmap` | Future features, clearly marked **Not yet available**. |

### Core mechanisms

- **Quote Guard** (`src/lib/quote-guard.ts`): the AI may propose a quote, and code decides whether it exists in the source. It matches in three passes: exact; whitespace and typographic-quote normalized (case-sensitive); and case-insensitive only when the match is unique. Offsets always point into the original text, and the stored quote is always the source's own characters. Rejected quotes are kept for review and the finding is marked **Unverified**: it is shown as "To be confirmed", never as evidence. If no quote at all can be verified, the analysis is rejected.
- **Checklist coverage** (`src/lib/checklist.ts`): 13 standard decisions across the six dimensions (Technical adds platform/integrations and hosting). Anything the AI skipped is added as **Missing**, so silence never scores well.
- **Vague-term detection** (`src/lib/vague-terms.ts`): a maintainable rule list always runs, and AI-proposed phrases are accepted only if the Quote Guard finds them.
- **Scope scoring** (`src/lib/scoring.ts`): Confirmed with verified evidence = 1, Unclear or unverified = 0.5, Missing = 0. Clarity = points ÷ items. Levels: High ≥ 75%, Partial 40–74%, Low < 40%, Insufficient. Suggestions are not scored.
- **Privacy Mask** (`src/lib/privacy.ts`): emails and phone numbers (10–15 digits, so prices and years are not masked) become `[EMAIL_1]` and `[PHONE_1]` before text reaches the AI. Offsets are mapped back to the untouched original for highlighting.
- **Answer loop** (`src/lib/store.ts → applyAnswer`): replies are stored separately. The AI judges clear, ambiguous or unrelated, and the reply's supporting words are verified. An unverified "clear" verdict is downgraded to ambiguous, and the human confirms or keeps the item unclear. The finding gains evidence with `source: "answer"`, the brief regenerates (unless you have edited it, in which case you are offered a regenerate), Scope X-Ray recalculates, and History records it.

### Data and persistence

- **Local development (localhost only, no accounts):** projects are saved in the browser's **localStorage** (`briefready.projects.v1`). They are not synced across devices.
- **Accounts mode:** each user's projects are cached locally under their own key and synced to the Supabase `projects` table (one JSONB document per project). Sign in on a new device and they come back. When two copies differ, the newer `updatedAt` wins. Only the request text (masked if enabled) and client replies are sent to Gemini. On load, stored evidence is re-checked against its source and anything that no longer matches is marked unverified.

---

## Running it fast (read before a demo)

- `npm run dev` is development mode. Each page compiles the first time you open it, so the first click on a page can take a few seconds. Click once and wait for the spinner in the sidebar to finish; later visits are quick. It uses Turbopack; `npm run dev:webpack` is the fallback.
- `npm run preview` builds and runs the production version. Pages open almost instantly. **Use this for demos and judging.**

## What is built

The full workflow from the final plan is implemented end to end:

| Stage | Feature | Where |
|---|---|---|
| Understand | Paste a request, or upload a file. Word, text and email files (2 MB) are checked by extension and signature and extracted on the server, not stored. **PDFs and photos (PNG, JPG, WebP, 15 MB) are read in the browser; scanned pages are read with on-device OCR** (up to 10 pages), and the user checks the text before analysis | Your Studio `/app`, Request Analyzer `/app/new` |
| Understand | AI extraction into Confirmed / Unclear / Missing / Suggested (Gemini, Zod-validated, one controlled retry) | `/api/analyze` |
| Investigate | Evidence Lens with Quote Guard; correct, reject (restorable) or add findings | `/app/p/[id]/evidence` |
| Investigate | Vague-Term Flags (rules + AI): ask, mark resolved, or "not vague here". **Hinglish rules** in Roman and Devanagari script ("jaldi", "achha sa", "sab features", "lagbhag 200", "Diwali se pehle", "aap dekh lo"…) | `/app/p/[id]/vague` |
| Define | Scope X-Ray across six dimensions: Clarity Observatory (one faceted object per dimension, built from its findings) plus radar view | `/app/p/[id]/xray` |
| Define | **Cost Risk Flags**: fixed rules over findings and the client's words (deliverables, open-ended wording, revisions, integrations, content, timeline, support). Each risk shows why it matters, evidence, impact and an action. No prices are ever estimated | `/app/p/[id]/risks` |
| Create | Brief Editor (Tiptap): outline; regenerate, add or remove single sections; assumptions, exclusions and approval sections; Markdown, JSON, a **real PDF file** (built with pdf-lib, A4, page numbers, approval block kept together), print, and **Share safely** (redacted copy: emails, phones, likely addresses, ID numbers and your own terms; originals unchanged) | `/app/p/[id]/brief` |
| Confirm | Client Questions with a ready-to-send message | `/app/p/[id]/questions` |
| Confirm | Decision Room: filter by dimension, "why it matters" and source context on each card, mark as sent (recorded by you; BriefReady sends nothing), reopen, record replies | `/app/p/[id]/decisions` |
| Confirm | Answer Loop: AI review, current vs proposed scope side by side, **approve, keep unclear or reject**, decision history | Decision Room, `/app/p/[id]/answers` |
| Confirm | **Scope Drift Detector:** paste a client's later message; each point is sorted as New work, Changes agreed scope, Answers an open point, Already agreed or Unclear, with the client's exact words (Quote Guard) and a link to the scope item it affects. Drafts a change-request message to copy. Never changes the agreed scope; a labelled rule-based check runs if Gemini is down | `/app/p/[id]/drift`, `POST /api/drift` |
| — | Projects: open, rename, duplicate, export JSON and delete (with confirmation) from a menu on every project; history; workflow stage | Your Studio gallery, `/app/projects` |
| — | Accounts: sign up, sign in (email and password, or **Continue with Google** when switched on), sign out, password reset, cloud sync with visible save state, and a demo account on the sign-in page for judges | `/auth/*`, top bar |

**Status explanations:** every status badge in the Evidence Lens detail opens a short note on what the status means and why this finding has it. Manually added findings carry a **Manually added** tag.

**The Clarity World (landing):**
- A WebGL scene (Three.js via React Three Fiber and Drei, loaded lazily after the page). Fragments of a vague request ("modern?", "ASAP", "budget?") stream through the Clarity Lens and land in order on six glass layers, the dimensions of an agreed scope (missing parts stay empty outlines). The five stages stand on plinths along the workflow path. It is an illustration, not real data.
- An opening sequence that can be skipped and plays once per session.
- Every stage and the lens open a panel. Each stage links to its working screen.
- Keyboard: arrows move between stages and Escape closes. A screen-reader list of the stages is always present.
- The page falls back to the CSS world when WebGL is missing or fails, and to static cards under reduced motion. On mobile, stage chips sit under the scene.
- A scroll story shows 30 fragments assembling into six dimensions.
- An example Scope X-Ray is scored by the real scoring code on a labelled example.

**Scope X-Ray sculptures:** six distinct forms: Mechanism, Faceted glass, Sheets, Dial, Nodes and Lattice. Each part stands for findings in that dimension. Confirmed parts are solid, unclear parts are faint and missing parts are dashed and displaced. Click one to see its findings.

**Not built (see the Roadmap page):** automatic name masking (names can be added as terms in Share safely), a client answer link, WhatsApp and email thread import, OCR for Hindi-script scans, sending messages to clients (BriefReady drafts them; you send them), and team workspaces.

## Round 3 improvements

The three improvements committed in the Round 2 report, and how to check each one:

1. **OCR for scanned PDFs and photos** (`src/lib/ocr.ts`, `src/components/app/use-request-file.tsx`). A PDF's text layer is read first; if a PDF has almost no text it is a scan, so its pages are rendered (pdf.js) and read with tesseract.js in a web worker. Photos go straight to OCR. Progress and a Stop button are shown, the reader's confidence is reported, and a notice asks the user to check names, numbers and dates before analysing. Quote Guard then checks every quote against the text as corrected. *Try it:* upload `tests/fixtures/scanned-request.pdf` or `photo-request.jpg` on New Analysis.
2. **Hinglish vague words** (`src/lib/vague-terms.ts`). 16 new rules (Roman and Devanagari), each with a question for the client and the checklist decision it affects. A vague word beats a number for the same decision ("lagbhag 200 products" is an unclear quantity, not a confirmed one). 10 new Hinglish test requests were added (14 in all). On them the built-in rules went from catching **20% to 94%** of vague phrases and from **79% to 89%** agreement on decisions, with no request getting worse and no extra false alarms. *See it:* Accuracy page, "Hinglish rules: before and after".
3. **Scope Drift tested on follow-up messages** (`src/data/eval-drift.json`, `src/lib/eval-drift.ts`). 24 follow-up messages (5 in Hinglish, one with a prompt-injection attempt) with 60 labelled points. Scoring reports how often an "extra work" flag is right (precision), how much extra work is caught (recall), per-kind results, links to the right scope item and quotes not in the message. *Run it:* Accuracy → Run benchmark → Scope Drift follow-ups, or `npm run eval:drift`.

Reliability work in the same round: a robustness test suite (stale project links, empty and oversized input, double clicks, a refresh on every project page, corrupted saved data and a phone-sized screen), a guard against starting an analysis twice, inline validation on Scope Drift, and real plurals throughout.

## Design: Terracotta Atelier

- **Palette:** Deep Burgundy #321D27, Terracotta #A94F48, Dusty Coral #D98F76, Warm Sand #EBD6BD, Soft Cream #FAF4EA, Muted Rose #C78C86. Status colours are functional, not brand: Confirmed #287B59, Unclear #A76B20, Missing #A94F48, Suggested #75658B, Manually added #426A78. Each always carries a text label.
- **Type:** Space Grotesk (display), Inter (interface), IBM Plex Mono (evidence and metadata), self-hosted via @fontsource.
- **Landing:** a dark, full-viewport hero ("Every great project begins with clarity.") with the WebGL Clarity World (CSS fallback). It is followed by the problem → question section, the five stages, the features, the brief preview, privacy and a final call to action.
- **App:** a light editorial workspace. The home page is **Your Studio**, with the new-analysis box as its focal point.

### Routes

| Nav item | Route |
|---|---|
| Your Studio | `/app` (paste or upload a request, then continue projects) |
| Projects | `/app/projects` |
| New Analysis | `/app/new` (live rule-based pre-scan and pipeline progress) |
| Request Analyzer | `/app/p/[id]` |
| Evidence Lens | `/app/p/[id]/evidence` (animated connector from the source phrase to the finding) |
| Vague-Term Flags | `/app/p/[id]/vague` |
| Scope X-Ray | `/app/p/[id]/xray` |
| Brief Editor | `/app/p/[id]/brief` (outline, status panel) |
| Client Questions | `/app/p/[id]/questions` |
| Decision Room | `/app/p/[id]/decisions` |
| Answer Loop | `/app/p/[id]/answers` (provenance: request, reply, review, finding and brief) |
| Data & Privacy | `/app/settings` (Privacy Mask playground) |

When no project is open, project items in the nav lead to the Projects list, which then opens the chosen screen.

## Architecture

```
src/
  app/
    page.tsx                 Landing
    app/                     Workspace (sidebar shell)
      new/                   Request Analyzer
      p/[id]/                Project: overview, evidence, vague, xray, brief, decisions, history
      settings/, roadmap/
    api/
      analyze/route.ts       POST → NDJSON stream of stages, then the result
      answer/route.ts        POST → answer review
      extract/route.ts       POST → text from an uploaded file
      status/route.ts        GET  → { aiConfigured, model, accounts }
    auth/                    sign-in, sign-up, forgot, reset
  components/
    ui/                      Design system: button, fields, dialog, status badges, states…
    app/                     Sidebar, topbar, EvidenceText, BriefEditor, ScopeRadar, AnswerComposer…
    landing/                 Clarity World (world/scene.tsx is the lazy WebGL scene), scroll story, example X-Ray
    auth/                    Auth shell and form fields
  lib/
    schemas.ts               Zod schemas and all data types (single source of truth)
    quote-guard.ts           Evidence verification
    privacy.ts               Privacy Mask with offset mapping
    vague-terms.ts           Rule list
    checklist.ts, scoring.ts Scope checklist and deterministic scoring
    analysis-core.ts         Prompts and post-processing (pure, unit-tested)
    brief.ts, questions.ts   Brief generation, Markdown export, questions and client message
    store.ts                 Persistent client store and all mutations
    server/gemini.ts         REST client: picks models the key can use, retries busy (503) calls, backup models, cool-down, error mapping (server-only)
  lib/rules-analysis.ts      Rule-based draft used only when Gemini is unavailable (labelled; same Quote Guard)
    server/run.ts            Validate → retry once with errors → Quote Guard
    server/auth.ts           Verifies the Supabase session token on AI routes
    cloud/                   Auth client, sync engine, runtime config
    pdf.ts                   Brief → PDF (pdf-lib)
supabase/schema.sql          Table, row-level security policies, trigger
```

### API contracts

`POST /api/analyze` takes `{ text: string (15–6000), projectType, maskEnabled }`.
- Input errors: JSON `{ ok: false, error: { code, message, retryable } }` with status 400, 429 or 503.
- Otherwise `application/x-ndjson` lines:
  - `{"type":"stage","stage":"reading","masked":n}`
  - `{"type":"stage","stage":"extracting"}`
  - `{"type":"stage","stage":"vague","flags":n}`
  - `{"type":"stage","stage":"validating","proposed":n,"verified":n,"rejected":n}`
  - then `{"type":"result","data":Analysis}` or `{"type":"error","error":ApiError}`

`POST /api/answer` takes `{ question, findingTitle?, answer, maskEnabled }` and returns `{ ok, data: { verdict, explanation, evidence, proposedStatus, resolvedValue } }`.

Every AI route also returns 401 `unauthorized` (no or invalid session) or 503 `auth_unavailable` when accounts are on.

Error codes: `invalid_input`, `unauthorized`, `auth_unavailable`, `not_configured`, `timeout`, `rate_limited`, `auth_failed`, `provider_error`, `malformed_output`, `empty_output`, `no_verified_evidence`.

### Team ownership

| Area | Owner |
|---|---|
| `src/app/api/**`, `src/lib/server/**`, `analysis-core`, `quote-guard`, `vague-terms`, `scoring`, `checklist`, `privacy`, `tests/unit`, `tests/integration`, deployment | **Hiya Saini**, Team Lead · AI & Backend |
| `src/app/**` pages, `src/components/**`, `globals.css` design tokens, Brief Editor, Evidence Lens, Scope X-Ray UI, Decision Room, `tests/e2e`, test-set labelling, user testing | **Loveyansh Singh**, Frontend & Product |

The contract between the two is `src/lib/schemas.ts` plus the API shapes above.

---

## Accuracy testing

BriefReady is measured on two fixed, labelled test sets:

- **Client requests** (`src/data/eval-requests.json`): 41 requests (websites, stores, apps, logos and other work), 14 in Hinglish. For each, all 13 checklist decisions are labelled Confirmed, Unclear or Missing, plus the vague phrases to ask about. Requests 1–31 were reviewed by the team in Round 2; `hin-01`–`hin-10` were added in Round 3 and reviewed by the team (Loveyansh Singh, Hiya Saini).
- **Scope Drift follow-ups** (`src/data/eval-drift.json`): 24 later client messages, each with an agreed scope; every point is labelled new work, change, answer, already agreed or unclear, with the scope item it refers to. Added in Round 3; every label reviewed by the team (Loveyansh Singh, Hiya Saini).

All labels in both files have been reviewed by the team. Labels edited in the browser and not yet reviewed are shown as DRAFT on the Accuracy page.

Everything can be done in the app (sidebar → Settings → **Accuracy**):

1. **Test set** tab: open each request, check or change its 13 labels and vague phrases, tick *Checked*, and enter the reviewers' names. Edits are kept in your browser. **Export reviewed labels** downloads the merged file; put it at `src/data/eval-requests.json` and commit it so everyone (and the command line) uses the same labels.
2. **Run benchmark** tab: runs every request through the real `/api/analyze` pipeline (Gemini, validation, Quote Guard) from your browser, with progress and a Stop button. "Pace requests 6 s apart and retry busy ones" (on by default) keeps a run under the server's limit of 12 AI calls a minute; a request that is rate-limited, times out or gets only a rule-based draft is tried again after 30, 60 and 60 seconds. A request that still fails after that is counted as **failed**, never as an AI result. A stopped run saves nothing.
3. **Results** tab: open points caught, exact agreement, precision and recall per status, false alarms, vague phrases, Hinglish agreement and quotes, for Gemini (latest browser run) and the built-in rules. **Export this browser's results** downloads `eval-ai.json`; commit it to `src/data/eval-ai.json` so the deployed page shows it to everyone.

The same benchmark also runs from the terminal:

```
npm run eval              # client requests, Gemini (key from npm run set-key or .env.local; ~4 minutes, paced)
npm run eval:rules        # client requests, built-in rules (instant)
npm run eval:drift        # Scope Drift follow-ups, Gemini (~2 minutes, paced)
npm run eval:drift:rules  # Scope Drift follow-ups, built-in rules (instant)
```

Each command writes its results to `src/data/eval-*.json`, which the Accuracy page shows. `EVAL_DELAY_MS` sets the pause between Gemini calls (default 4000).

## User testing

Sidebar → Settings → **User testing** runs timed sessions with real freelancers. Enter the tester's name or initials and their freelance work, confirm they agreed to take part (and, separately, whether they may be quoted), read out the task and start the timer. While a session runs, a timer pill shows on every workspace page. Stop it when they finish or give up, then record: finished or not, whether they needed help, their 1–5 usefulness rating, where they got stuck, what confused them, what is missing, their exact words (only with consent) and your notes. The page summarises sessions, time and average rating, and exports CSV or JSON. Sessions are stored only in that browser; nothing is generated.

## Testing

```bash
npm run typecheck     # TypeScript
npm run lint          # ESLint (next/core-web-vitals + typescript)
npm test              # Vitest: unit + API integration tests
npm run build         # Production build
npx playwright install chromium   # once
npm run test:e2e      # Playwright end-to-end (builds must exist: run npm run build first)
```

The end-to-end tests start two production servers: one without accounts (local development on localhost; a test maps a fake domain to it to check that a deployed site stays locked) and one with accounts, Google sign-in and a demo account. They run against two **test-only** local stand-ins: `tests/e2e/mock-gemini.mjs` for the Gemini REST API and `tests/e2e/mock-supabase.mjs` for Supabase Auth and the `projects` REST table. The real server code (streaming, Zod validation, retries, Quote Guard) runs unchanged. The stand-in deliberately returns one fabricated quote, so the Quote Guard rejection path is always exercised.

Coverage includes:
- quote verification (exact, normalized, ambiguous-case rejection, duplicate phrases, fabricated quotes)
- privacy masking and offset mapping
- vague-term rules and the scoring formula
- the nine brief sections and separation of suggestions
- question generation and the client message
- malformed and empty model output, retry-then-success, timeouts, rate limits, 5xx retry, and a missing key
- the full user journey, an ambiguous answer staying unclear, persistence after reload, the Privacy Mask end to end, and honest error states
- PDF export, read back with a PDF parser
- accounts:
  - protected routes, and the API rejecting missing and forged tokens
  - sign up with sync to the database, and sign out
  - a second user who cannot see the first user's projects
  - a wrong password message
  - a new device getting projects back from the cloud
  - password reset
- the WebGL world: opening skip, portals, crystal, keyboard, and the no-WebGL fallback
- OCR: a scanned PDF and a photo read in a real browser; old `.doc`, empty, fake PDF, fake image and unsupported files each get a plain message
- Hinglish rules: each phrase, longest-phrase quoting, no false alarms on everyday Hinglish, and the checklist decision each word affects
- the Scope Drift benchmark: every label quotes its message and points at a fitting scope item; scoring of perfect, wrong and unlabelled points; a browser run
- robustness: stale links on every project page, bad input, double clicks, refresh on every page, corrupted saved data and a phone-sized screen

---

## Known limitations

- A rule-based draft (made only when Gemini is unavailable) finds exact quotes, vague words and checklist gaps; it does not interpret meaning or suggest extras. Re-run with AI when Gemini is back; a re-run that still cannot reach Gemini keeps the current analysis.
- In local development (localhost, no accounts), data lives in one browser. Clearing site data deletes it; use **Export all** in Data & privacy to back it up.
- Accounts were tested end to end against a local stand-in for Supabase, not a live Supabase project. Run `supabase/schema.sql` and try a sign-up after you configure it.
- Each project is stored as one JSONB document, not normalized tables. Sync is last-write-wins per project, so edits made on two devices at the same time are not merged.
- Pages under `/app` are protected in the browser, and the AI routes check the session token on the server. There is no server-side cookie middleware; project data itself is protected by row-level security.
- Deleting a project removes it from the browser and from the database row. No backup or secure-erase guarantee is made beyond what Supabase provides.
- The 3D scene needs WebGL. Slow devices get a lighter scene (no reflections on mobile), and anything without WebGL gets the CSS version.
- The API rate limit (12 AI calls per minute per client) is in-memory per server instance. On serverless it is best-effort; use a shared store such as Redis if stricter limits are needed.
- The PDF uses standard fonts. Characters outside Western European text are replaced (for example ₹ becomes "Rs."); use Print for other scripts.
- Analysis quality depends on the Gemini model. The three sample requests are inputs only: results are produced live and may differ from the expected distinctions listed in `src/lib/samples.ts`.
- OCR reads English (Latin script) only, up to 10 pages, and is a best effort on blurred or handwritten scans; the user is asked to check the text before analysis. Hindi-script scans are not read yet.
- The Hinglish rules and the 10 newest Hinglish test requests were written by the same team, and the labels were reviewed by that team, so the Hinglish “after” figure is an upper bound until more real client messages are added.
- The Scope Drift test set was written by the team, not collected from real clients; its labels are reviewed. Real client follow-ups would make the numbers stronger.
- Features on the Roadmap page (name masking, client answer link, imports, team workspaces, more project types) are not implemented.
