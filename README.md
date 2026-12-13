# BriefReady

**Clarity before commitment.** An AI scope-clarity workspace by Team MINDSMESH.

BriefReady turns a vague client request into an evidence-backed project brief. Every point is labelled **Confirmed**, **Unclear**, **Missing** or **Suggested**, and every quote is verified in code against the client's own words.

> The AI drafts. Our code verifies every quote. The human decides.

---

## Quick start

Requirements: Node.js 20+ and a Google Gemini API key.

```bash
npm install
npm run set-key                 # once per computer: paste your Gemini key
npm run dev                     # http://localhost:3000
```

`npm run set-key` checks the key with Google and saves it in your user folder (`~/.briefready/gemini-key`), **outside the project**, so it is never committed or uploaded and every copy of BriefReady on that computer uses it, even a fresh download. `npm run set-key -- --remove` deletes it. A `GEMINI_API_KEY` in `.env.local` or the environment always takes priority. Never paste the key into a source file: it would reach the browser and GitHub.

| Variable | Required | Default | Notes |
|---|---|---|---|
| `GEMINI_API_KEY` | Yes* | none | Create one at Google AI Studio. Server-side only; never prefix with `NEXT_PUBLIC_`. *Not needed locally if you ran `npm run set-key`; required on Vercel. |
| `GEMINI_MODEL` | No | automatic | Leave unset: BriefReady asks Google which models your key can use and picks the best (gemini-3.8-flash, gemini-3.6-flash, gemini-3.5-flash-lite, ...). Set it only to force one model first; a retired or busy model is skipped. |
| `GEMINI_FALLBACK_MODELS` | No | the preferred list | Your own backup order, comma-separated, or `none`. Newer Flash models Google lists are added automatically. |
| `BRIEFREADY_RULES_FALLBACK` | No | `on` | When every model fails (busy, timing out, rate-limited), BriefReady makes a **rule-based draft**: exact quotes, vague words and checklist gaps, clearly labelled on every page, never shown as AI. `off` shows the AI error instead. |
| `GEMINI_API_BASE` | No | Google's endpoint | Used only by the end-to-end tests to point at a local stand-in. Leave unset in production. |
| `SUPABASE_URL` | No | none | Turns on accounts and cloud sync. Without it the app runs in **local demo mode**. |
| `SUPABASE_ANON_KEY` | No | none | The project's public anon key (safe in the browser; row-level security protects data). Never use the service-role key. |

Without a Gemini key the app still runs, but analysis is disabled and the UI says so. It never shows made-up results.

### Accounts and cloud sync (optional)

1. Create a Supabase project. In **SQL Editor**, run `supabase/schema.sql`. It creates the `projects` table with row-level security, so each user can read and write only their own rows.
2. In **Authentication → URL Configuration**, set the Site URL to your deployment, and add `https://<your-domain>/auth/reset` to the redirect URLs (password reset links land there).
3. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` (from **Project Settings → API**) and restart.

With these set:
- `/app` requires sign-in.
- Sign up, sign in, sign out, forgot password and reset password all work.
- Passwords are handled by Supabase Auth; BriefReady never stores them.
- Projects sync to Postgres, and the top bar shows "Saving…", "Saved" or "Not synced" with a Retry button.
- The AI routes reject requests without a valid session token (401).

Without these settings, the app says **Local demo mode** in the top bar and on the auth pages. Projects stay in this browser, and nothing claims to be an account.

### Deploy to Vercel

1. Push this folder to a GitHub repository.
2. Import it in Vercel. The framework (Next.js) is detected automatically.
3. Add `GEMINI_API_KEY` under **Project → Settings → Environment Variables**.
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

- **Demo mode:** projects are saved in the browser's **localStorage** (`briefready.projects.v1`). They are not synced across devices.
- **Accounts mode:** each user's projects are cached locally under their own key and synced to the Supabase `projects` table (one JSONB document per project). Sign in on a new device and they come back. When two copies differ, the newer `updatedAt` wins. Only the request text (masked if enabled) and client replies are sent to Gemini. On load, stored evidence is re-checked against its source and anything that no longer matches is marked unverified.

---

## Running it fast (read before a demo)

- `npm run dev` is development mode. Each page compiles the first time you open it, so the first click on a page can take a few seconds. Click once and wait for the spinner in the sidebar to finish; later visits are quick. It uses Turbopack; `npm run dev:webpack` is the fallback.
- `npm run preview` builds and runs the production version. Pages open almost instantly. **Use this for demos and judging.**

## What is built

The full workflow from the final plan is implemented end to end:

| Stage | Feature | Where |
|---|---|---|
| Understand | Paste a request, or upload .pdf/.docx/.txt/.md/.eml (2 MB, checked by extension and file signature, text extracted on the server and not stored) | Your Studio `/app`, Request Analyzer `/app/new` |
| Understand | AI extraction into Confirmed / Unclear / Missing / Suggested (Gemini, Zod-validated, one controlled retry) | `/api/analyze` |
| Investigate | Evidence Lens with Quote Guard; correct, reject (restorable) or add findings | `/app/p/[id]/evidence` |
| Investigate | Vague-Term Flags (rules + AI): ask, mark resolved, or "not vague here" | `/app/p/[id]/vague` |
| Define | Scope X-Ray across six dimensions: Clarity Observatory (one faceted object per dimension, built from its findings) plus radar view | `/app/p/[id]/xray` |
| Define | **Cost Risk Flags**: fixed rules over findings and the client's words (deliverables, open-ended wording, revisions, integrations, content, timeline, support). Each risk shows why it matters, evidence, impact and an action. No prices are ever estimated | `/app/p/[id]/risks` |
| Create | Brief Editor (Tiptap): outline; regenerate, add or remove single sections; assumptions, exclusions and approval sections; Markdown, JSON, a **real PDF file** (built with pdf-lib, A4, page numbers, approval block kept together), print, and **Share safely** (redacted copy: emails, phones, likely addresses, ID numbers and your own terms; originals unchanged) | `/app/p/[id]/brief` |
| Confirm | Client Questions with a ready-to-send message | `/app/p/[id]/questions` |
| Confirm | Decision Room: filter by dimension, "why it matters" and source context on each card, mark as sent (recorded by you; BriefReady sends nothing), reopen, record replies | `/app/p/[id]/decisions` |
| Confirm | Answer Loop: AI review, current vs proposed scope side by side, **approve, keep unclear or reject**, decision history | Decision Room, `/app/p/[id]/answers` |
| Confirm | **Scope Drift Detector:** paste a client's later message; each point is sorted as New work, Changes agreed scope, Answers an open point, Already agreed or Unclear, with the client's exact words (Quote Guard) and a link to the scope item it affects. Drafts a change-request message to copy. Never changes the agreed scope; a labelled rule-based check runs if Gemini is down | `/app/p/[id]/drift`, `POST /api/drift` |
| — | Projects: open, rename, duplicate, export JSON and delete (with confirmation) from a menu on every project; history; workflow stage | Your Studio gallery, `/app/projects` |
| — | Accounts: sign up, sign in, sign out, password reset, cloud sync with visible save state (or a labelled local demo mode) | `/auth/*`, top bar |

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

**Left for the Round 3 final touches:** the demo video, the accuracy results from the 25–30 hand-labelled requests and the user feedback, and final visual and accessibility polish.

**Not built (after the event, by design):** automatic name detection (names are added as terms in Share safely), scanned-image PDFs, sending messages to clients (BriefReady drafts them; you send them), and team workspaces.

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

BriefReady is measured on a fixed set of 31 labelled test requests (`src/data/eval-requests.json`): websites, stores, apps, logos and other work, 4 in Hinglish. For each request, all 13 checklist decisions are labelled Confirmed, Unclear or Missing, plus the vague phrases to ask about. The labels start as **drafts** and need a human review.

Everything can be done in the app (sidebar → Settings → **Accuracy**):

1. **Test set** tab: open each request, check or change its 13 labels and vague phrases, tick *Checked*, and enter the reviewers' names. Edits are kept in your browser. **Export reviewed labels** downloads the merged file; put it at `src/data/eval-requests.json` and commit it so everyone (and the command line) uses the same labels.
2. **Run benchmark** tab: runs every request through the real `/api/analyze` pipeline (Gemini, validation, Quote Guard) from your browser, with progress and a Stop button. "Pace requests 4 s apart" keeps the free tier happy. A request that fails, or that only got a rule-based draft because Gemini was down, is counted as **failed**, never as an AI result. A stopped run saves nothing.
3. **Results** tab: open points caught, exact agreement, precision and recall per status, false alarms, vague phrases, Hinglish agreement and quotes, for Gemini (latest browser run) and the built-in rules. **Export this browser's results** downloads `eval-ai.json`; commit it to `src/data/eval-ai.json` so the deployed page shows it to everyone.

The same benchmark also runs from the terminal:

```
npm run eval          # Gemini (uses the key from npm run set-key or .env.local; about 3 minutes, paced for the free tier)
npm run eval:rules    # the built-in rule-based fallback (instant)
```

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

The end-to-end tests start two production servers: one in demo mode and one in accounts mode. They run against two **test-only** local stand-ins: `tests/e2e/mock-gemini.mjs` for the Gemini REST API and `tests/e2e/mock-supabase.mjs` for Supabase Auth and the `projects` REST table. The real server code (streaming, Zod validation, retries, Quote Guard) runs unchanged. The stand-in deliberately returns one fabricated quote, so the Quote Guard rejection path is always exercised.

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

---

## Known limitations

- A rule-based draft (made only when Gemini is unavailable) finds exact quotes, vague words and checklist gaps; it does not interpret meaning or suggest extras. Re-run with AI when Gemini is back; a re-run that still cannot reach Gemini keeps the current analysis.
- In demo mode, data lives in one browser. Clearing site data deletes it; use **Export all** in Data & privacy to back it up.
- Accounts were tested end to end against a local stand-in for Supabase, not a live Supabase project. Run `supabase/schema.sql` and try a sign-up after you configure it.
- Each project is stored as one JSONB document, not normalized tables. Sync is last-write-wins per project, so edits made on two devices at the same time are not merged.
- Pages under `/app` are protected in the browser, and the AI routes check the session token on the server. There is no server-side cookie middleware; project data itself is protected by row-level security.
- Deleting a project removes it from the browser and from the database row. No backup or secure-erase guarantee is made beyond what Supabase provides.
- The 3D scene needs WebGL. Slow devices get a lighter scene (no reflections on mobile), and anything without WebGL gets the CSS version.
- The API rate limit (12 AI calls per minute per client) is in-memory per server instance. On serverless it is best-effort; use a shared store such as Redis if stricter limits are needed.
- The PDF uses standard fonts. Characters outside Western European text are replaced (for example ₹ becomes "Rs."); use Print for other scripts.
- Analysis quality depends on the Gemini model. The three sample requests are inputs only: results are produced live and may differ from the expected distinctions listed in `src/lib/samples.ts`.
- Future features (Scope Drift Detector, Hinglish, imports, team workspaces, more project types) are listed on the Roadmap page and are not implemented.
