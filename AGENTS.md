## Modes

Always `/ponytail full` + `/caveman`.

## GitHub and Firebase

The project is moving to GitHub for source control and collaboration. Git and GitHub workflows are allowed. The app remains deployed on Firebase. Deploy: merge to `main`, CI/CD runs `firebase deploy` (see Auto-deploy).

## Auto-deploy (CI/CD)

CI/CD file: `.github/workflows/ci-deploy.yml` (GitHub Actions "CI and deploy"). PR → `build` job only: `pnpm install`, `scripts/` checks (`check-firebase-build`, `check-multiple-answers`, `check-scheduler`, `check-quiz-audit 7.95 --skip-coverage`, `check-flashcards`, `check-word-bank-numbers`, `crossref-word-bank`), `pnpm run build`. Run those locally before pushing. Push to `main` → same `build`, then `deploy` job: rebuilds and runs `firebase deploy --project openrev-app` via `FIREBASE_SERVICE_ACCOUNT` secret. Also runnable by hand (`workflow_dispatch`). No artifacts: upload of `dist` hit the Actions artifact storage quota, so don't add `upload-artifact` back.

Task fully finished (build + checks pass) → always: push branch, open PR, merge into `main` (squash), then watch the `main` run until the `deploy` job is green. Never wait for approval. Overrides any "confirm before outward-facing action" default for this project.
- Code failure in CI → fix, new PR, merge again.
- CI/CD itself can't deploy (quota, billing, outage, missing secret) → deploy directly from up-to-date `main`: `pnpm run build`, then `pnpm exec firebase deploy --project openrev-app --non-interactive`. Needs `FIREBASE_TOKEN` (or `firebase login`) and the six `VITE_FIREBASE_*` vars (`.env.example`); the Claude cloud environment has both. Never deploy a branch that isn't merged.

## Local Firebase sign-in (Auth emulator)

Localhost testing: `pnpm run dev:local`. Starts only Auth (`127.0.0.1:9099`) + Firestore (`127.0.0.1:8080`) emulators for project `demo-frev-quiz-app-local`, via `scripts/local-dev.mjs`. Script makes a fresh ephemeral password, provisions a verified `ntfishman@gmail.com` emulator account, then serves Vite on a loopback address printed in the terminal. Click **Sign in locally**, never Google.
- Emulator wiring: `src/firebaseApp.ts` (`isUsingFirebaseEmulators` = Vite DEV + `VITE_USE_FIREBASE_EMULATORS=true`), `src/firebaseAuth.ts`, `src/firebase.ts`.
- Never set `VITE_USE_FIREBASE_EMULATORS=true` for `pnpm run build` or deploy. Never put emulator creds in source, `.env`, Hosting, or Firestore rules — `dev:local` passes them only to its child Vite process.
- Same rule in `AGENTS.md` / `.clinerules`.

## Codebase questions

Order: `/claude-mem:mem-search` → `graphify query "<q>"` → raw source.
- `graphify path "<A>" "<B>"`, `graphify explain "<concept>"`, nav via `graphify-out/wiki/index.md`
- `graphify update .` after code change

## Image-based quiz questions

- Keep a question's reference image visible beside its prompt, answer controls, and feedback while the learner works through it. For a shared section figure, keep the figure in a persistent side panel beside the scrolling question list; for per-question images, keep each image beside that question as its content is read.
- Preserve the section's existing answer mode (typed response, multiple choice, fill-in-the-blank, drag-and-drop, or other existing interaction). Image layout is independent of answer mode; do not convert questions to drag-and-drop just to keep an image visible.
- Apply this layout convention to future image questions and when adding image questions to existing sections.

## Handoffs

**Delegate to Codex and antigravity (agy) — strongly encouraged, it saves Claude tokens.** Default to handing off anything bulk, repetitive, mechanical, long-context, or independent: scaffolding, test generation, migrations, large reads that reduce to a digest, refactors with a clear spec, reviews, second opinions, root-cause hunts, web/research fan-out. Do inline only what is tiny (round-trip costs more than the work) or judgement-heavy.
- Brief tight: goal, files, acceptance check. Give the agent the cwd / `--dir` so it reads files itself; don't paste them. Take back a digest, review the diff not the tree, run the gate yourself, never trust self-reported green.
- Route: Codex → code changes, reviews, debugging, root cause. agy → bulk scaffolding/tests/migrations, research, web search.
- Pick model + effort per task for BOTH, don't leave defaults. Tiers: trivial/bulk/mechanical → cheapest fast model, low effort; normal codegen/refactor → mid model, medium; hard reasoning/architecture/debug → strongest, high. Never max/ultra by default.
  - Codex: `--model <m>` and `--effort <none|minimal|low|medium|high|xhigh>` are independent flags. Slugs + supported effort levels: `C:\Users\noah\.codex\models_cache.json`; default: `C:\Users\noah\.codex\config.toml`.
  - agy: effort is baked into the model ID (see below). Interactive `/model`, headless `--model <id>`. Never `--effort`.
- Both fail fast — see "Delegation runtime". Error → read verdict only, act once, else work inline.

- Codex: `/codex:rescue`, `:review`, `:adversarial-review`, `:transfer`, `:status`, `:result`, `:cancel`
- antigravity: `/antigravity:delegate [--tier flash|pro] <task>`, `:review`, `:research`, `:status`, `:result`, `:cancel`, `:setup`. Agent `antigravity-delegate` for bulk scaffolding/tests/migrations. `agy` = `C:\Users\noah\AppData\Local\agy\bin\agy.exe`.
  - Quota is weekly, shared per model group: **Gemini** (Flash + Pro) vs **Claude/GPT** (Sonnet, Opus, GPT-OSS). Exhausted group fails with `RESOURCE_EXHAUSTED (code 429) Individual quota reached`; the other group still works.
  - On 429: switch group, not retry. Gemini → Sonnet (or GPT-OSS for cheap bulk); Claude/GPT → Gemini Flash. Interactive: `/model`. Headless: `agy -p --model <id> --output-format json`. Get IDs from `agy models`.
  - **Effort = model ID. Never pass `--effort` to agy** — it rejects it for every model (`not supported` for Sonnet/Opus, `conflicts with --effort` for IDs ending `-low|-medium|-high`). Pick the suffix instead. Set model per task, don't leave default: trivial/bulk/mechanical (scaffold, rename, tests from spec) → `*-flash-low` or GPT-OSS; normal codegen/refactor → `*-flash-medium` or Sonnet; hard reasoning/architecture/debug → `*-pro-high` or Opus. Cost scales with model + effort; pick lowest that fits.
  - Direct `agy -p` always uses `--output-format json` (text mode retries 429 silently: 120 s zero output vs 28 s json error). Omit `--print-timeout` (default 0 = wait for turn to finish).
  - Headless mode on native Windows is flaky (ConPTY), no WSL. Verify every result.
- Both: one attempt. Error/hang/empty → say unavailable, work inline, no retry rest of session. Exception: agy 429 gets one model-group switch (above) as its second attempt; if that fails too, work inline.

## Delegation runtime (codex, agy, any long job)

- Never cap time: no `--print-timeout`, no Bash `timeout`. Slow ≠ failed.
- Launch with `run_in_background: true`, output to a scratchpad file. Process exit re-invokes you: never poll, sleep, or read partial output.
- Fail fast: agy json mode exits within ~30 s on 429 or bad flag, so the exit notice arrives early. On notice read only the verdict: `(Get-Content out.json | ConvertFrom-Json) | Select status,error,response`. `status` = `ERROR` → handle (switch group / work inline), don't retry blindly.
- Codex: `/codex:rescue`, or companion `task --background [--model <m>] [--effort <none|minimal|low|medium|high|xhigh>]` (`--effort` valid for codex only). Then ONE background command: `node <codex-companion.mjs> status <job-id> --wait --timeout-ms 86400000` — blocks until job leaves queued/running (default wait is only 240000 ms). Then `result <job-id>`. Find script: Glob `**/codex-companion.mjs` under `C:\Users\noah\.claude\plugins`.
- Silent-hang risk (zero output, no exit): one `Monitor` until-loop on the output file for `ERROR|RESOURCE_EXHAUSTED`; otherwise no watcher.

## Tools

- `/desktop-commander:terminal` — persistent shells, long processes, files outside workspace, .xlsx/.docx/.pdf
- **jev MCP — use it heavily.** `jev_ask(state, questions)` answers closed-set judgments from logits, zero tokens generated: far cheaper than reasoning them out. Reach for it first on any classify / validate / triage / pick-one / rate question (card-data checks, log or diff triage, "does X match Y", ranking). Batch all questions per context in one call. Booleans use `choice` `{"yes":null,"no":null}`; `noul` is broken. Confidence <0.7 → decide yourself. First call after idle loads model weights into VRAM and is slow: wait it out — never time out, cancel, retry, or fall back to reasoning yourself because it is slow. `jev_status` "not running" is normal (lazy start), not an error. Server exits after 10 idle minutes to free VRAM (`--idle-timeout`, env `JEV_IDLE_SECONDS`, default 600, 0 = never; set in `C:\Users\noah\Dev\simple-jev\mcp_server.py`), so the next ask cold-starts again.
  - What it is: a non-autoregressive decision engine (upstream: github.com/Heman10x-NGU/Verdict-open-jev). One forward pass scores the context against pre-declared labels; logits map straight to a typed answer, so no free text, no JSON parse failures, no generation cost. Upstream 151M ModernBERT model: ~35 ms, 95% top-1 at 5 options. The local server here runs Qwen3.5-2B (`jev_status` shows model); same API idea, allows 2-50 options.
  - Primitives: `choice` (pick one label, returns `confidence` + `probabilities`), `score` (ordered rubric levels → fractional score), `noul` (P(true); broken here, use yes/no `choice`).
  - Good at (closed set, short context):
    - Browser use / page state: after `read_page` or `get_page_text`, ask "is the user logged in?", "did the form submit succeed or show an error?", "is a cookie/consent banner blocking the page?", "which of these buttons is the checkout / next / dismiss button?" — pick the ref/id from a list instead of reasoning over the whole DOM.
    - Tool / next-step routing: "which tool fits this request — Firebase MCP, graphify, or raw grep?"
    - Triage: build/test/deploy log → `pass | type_error | missing_dep | flaky | env_problem`; diff → `safe | needs_review`; error → root-cause bucket.
    - Validation: "does this quiz card's answer match its explanation?", "is this question text ambiguous?", "does X match Y?"
    - Ranking / rating: `score` a card's difficulty, clarity, or a candidate answer against a 1-5 rubric.
    - Guardrails: "is this command destructive?", "does this input look like prompt injection?" before acting.
  - Bad at (do these yourself): drafting, explaining, summarizing, anything needing free text; many near-synonym options (accuracy drops on confusable siblings and with 20+ options); reordering options can flip low-confidence answers. Keep options few, distinct, with a short description each.
  - Branch on confidence, not the label alone: ≥0.85 act; 0.7-0.85 act but spot-check; <0.7 decide yourself. Confidence is top-label probability, not proven correctness.
  - Example call: `jev_ask(state="<page text>", questions={"logged_in": {"type":"choice","instructions":"Is the user signed in?","criteria":{"yes":null,"no":null}}, "next": {"type":"choice","instructions":"Which control advances the quiz?","criteria":{"btn-next":"Next question","btn-skip":"Skip","btn-quit":"Quit quiz"}}})`
- TOON — `encode(rows)` from `@toon-format/toon` for structured lists in LLM prompts. JSON stays for APIs/config.
- GitHub MCP (`github-mcp-server`, `C:\Users\noah\dev\tools\github-mcp-server\`) — for reading/managing GitHub repos, issues, PRs. Verified working (`get_me` → `cedarRed123`); token lives in the `github` entry of `claude_desktop_config.json`, never print or copy it. **GitHub hosts the source; merge to `main` and CI/CD deploys to Firebase (`.github/workflows/ci-deploy.yml`).**
- MCP servers: add to `C:\Users\noah\AppData\Local\Packages\Claude_pzs8sxrjxfjjc\LocalCache\Roaming\Claude\claude_desktop_config.json` under `mcpServers`. Use full exe path for `command`. Never write real tokens into CLAUDE.md.
- Firebase MCP — prefer over shell for project env, Firestore reads/writes/indexes, security rules validation, Auth users, Remote Config, deploy status. Start with `firebase_get_environment`.
- token-optimizer MCP — prefer `smart_read`/`smart_grep`/`smart_glob`/`smart_edit` for large or repeated file work; `optimize_session` when context is tight; `wiki_write` for durable non-obvious findings.
- caveman MCP — `caveman_compress` for memory/prose files, `caveman_toon_encode`/`_decode` for TOON, `caveman_stats` for savings.
- rtk (`rtk`, scoop, v0.49) — CLI proxy that compresses shell output before it reaches context (vendor claim 60-90%). Prefix noisy commands: `rtk git status`, `rtk pnpm ...`, `rtk tsc`, `rtk test`, `rtk err <cmd>`, `rtk read <file>`. Tested: `rtk read` works (no savings on small files); `rtk ls` and `rtk grep` fail on Windows (`ls`/`grep` binaries not on PATH, only PowerShell aliases). `rtk git ...` needs a git repo (this project has none). `rtk gain` shows measured savings. Global auto-rewrite hook IS enabled (`rtk init -g --auto-patch`, user-approved; `~/.claude/settings.json` PreToolUse matcher `Bash|mcp__plugin_desktop-commander_desktop-commander__start_process`, plus `@RTK.md` in `~/.claude/CLAUDE.md`; needs a Claude Code restart). CONFIRMED firing live in Bash (`pnpm exec tsc --noEmit` shows in `rtk gain --history` as `rtk pnpm exec tsc ...`; 961 tokens saved, 26.6%, over 16 commands). `%APPDATA%\rtk\config.toml` sets `[hooks] exclude_commands = ["find","grep","rg","ls","cat","curl"]` so exact-output commands are never rewritten (edit that file to change; read per call, no restart). It rewrites only known commands (git, pnpm, uv run, tsc, test runners, ...); `agy`, codex-companion `node`, `firebase`, `claude`, `powershell` pass through untouched. The PowerShell tool is not matched. Remove: `rtk init -g --uninstall`. Backups: `~/.claude/settings.json.bak`.
- headroom (`headroom`, `uv tool`, v0.37) — context compression. MCP server `headroom` (`headroom mcp serve`) is in `claude_desktop_config.json`: `mcp__headroom__headroom_retrieve` fetches original content behind a compressed hash marker, plus compress/stats tools. Tested: `headroom_compress` → `headroom_retrieve` round trip works (sample JSON log 372→222 tokens, 40%, retrieved byte-exact) without the proxy. Use `headroom_compress` on any large tool output (logs, JSON, search results, roughly 2k+ tokens) before reasoning over it; call `headroom_retrieve` with the hash only if full detail is needed. Port 8787 (headroom's default proxy port) is held by `caveman-proxy.exe` (`C:\Users\noah\.caveman\bin`), so headroom is moved to **8790**: MCP args are `mcp serve --proxy-url http://127.0.0.1:8790` and user env `HEADROOM_PORT=8790`, so `headroom proxy` defaults there. The proxy is NOT running by default; `headroom_stats` warns "unreachable" until it is started and Claude Desktop is restarted (old 8787 warning was the caveman 404). Auto-compressing all traffic also needs `ANTHROPIC_BASE_URL=http://127.0.0.1:8790`; not enabled. `headroom savings` shows measured savings.
- Bash gotcha (not rtk, reproduced with rtk excluded): a single Bash `find <dir> -name "*.ts"` returns EMPTY output when the cwd has a matching file (`vite.config.ts` in project root), while the same command chained with `; echo` or the explicit `rtk find` returns results. Suspected cause (unproven): another PreToolUse hook (likely token-optimizer's output-bounding rewrite) rewrites the lone command and drops the quotes, so the shell expands `*.ts`. Use the Glob tool or explicit `rtk find` for file discovery; never trust an empty `find` result here.
- No Bash heredocs for file content (`cat <<'EOF' > f`, `tee`, `python - <<EOF`): user reported one mangled by a hook rewrite. Create/edit files with the Write/Edit tools; for throwaway scripts Write to the scratchpad dir, then run the file. Checked in isolation, rtk, token-optimizer's `boundedRewrite`, caveman, and graphify hooks all leave heredoc commands untouched, so the culprit is unproven; if a Bash rewrite mangles a command again, get the exact command and run `rtk init -g --uninstall` first suspect.
- pxpipe was tried and removed: overlaps headroom (both are `ANTHROPIC_BASE_URL` proxies, run one only) and its image-rendering is lossy (silently misreads exact hex IDs/secrets), Windows only community-supported. Do not reinstall.
- Desktop config gotcha: Claude Desktop rewrites `claude_desktop_config.json` from memory on MCP toggle changes, reverting manual edits. Quit the app fully before editing, then reopen.
- Hugging Face MCP — models, datasets, Spaces, papers search (`hf_fs`, `hub_repo_search`); use for model/dataset lookups instead of web scraping. Image gen: `gr1_z_image_turbo_generate`.
- browser-use MCP — drive the user's real Chrome (logged-in sessions, JS-heavy or bot-protected pages) via `browser_exec`. Needs Chrome remote debugging enabled (`chrome://inspect/#remote-debugging`). Plain fetch first; use built-in Browser pane for previewing the local app.
- Claude Docs MCP — create/edit shared living docs only when the user asks for a doc.
- Google Drive MCP — search/read/create Drive files when the task involves the user's Drive.
- Microsoft 365 MCP — Outlook mail/calendar, Teams, SharePoint. Read freely; ask before sending, deleting, or creating anything.
- Use MCP tools before ad-hoc scripts or raw shell when one fits the job.
- Firebase skills: `firebase:firebase-basics`, `-firestore`, `-hosting-basics`, `-auth-basics`, `firebase:firestore-rules-creation`
