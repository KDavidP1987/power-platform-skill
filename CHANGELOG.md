# Changelog

All notable changes to this plugin and its `power-platform` skill are recorded here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the
project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

The plugin version lives in `.claude-plugin/plugin.json`. The marketplace entry,
`package.json`, the README badge and version line, and the newest release heading below
must agree with it; `node scripts/validate-skills.mjs --check-versions` enforces that in CI.
The skill's own version is `metadata.version` in `skills/power-platform/SKILL.md`.

## [Unreleased]

## [0.60.0] - 2026-12-03

Lessons from finishing five template builds (canvas legibility passes, code apps, packaging, security
models and report polish), turned into checks where the fault is detectable.

**Scripts**

- `check-canvas-format.mjs` rule 10, button captions: a modern Button's `FontSize` is read in pixels
  and a classic Button's `Size` in points (FontSize 13 measured 13 px beside 14.7 px body text).
  `button-caption-small` is an error under 15 px (modern) or 11 pt (classic) and a warning under the
  size the button's height needs (about 17 px at 40-48 px, 16 px at 32-38 px; 13 pt and 12 pt).
  `button-caption-overflow` fits a literal caption on one line inside the padding (modern 12 px a
  side, classic 2 px). `button-state-contrast` reads every hover, pressed and disabled pair that is
  set (4.5:1, 3:1 for large text). `modern-button-disabled` warns on a modern Button that can be
  disabled (no `DisabledColor`/`DisabledFill`; Fluent draws it at about 1.65:1). 14 self-test cases.
- `scripts/hooks/plugin-gate.mjs` order gate A reads every `cd` in a shell command, not only a
  leading one: a heredoc that wrote a script to a scratch folder, then `cd <repo> && python <script>`
  rewriting screens, was denied although the repo held `DESIGN.md` and the prototype. Three cases.
- `canvas-browser.mjs`:
  - walk verb `dblclick` (one gesture of two clicks, `click({clickCount: 2})`), to prove a double-tap
    guard; two `click` steps run seconds apart and test a resend. Lint accepts `exact` with it and
    points `exact` on `absent` to `absentButton`.
  - `publish --check` runs every publish gate and opens no browser; `studio` and `save` print a
    PREFLIGHT line first when the next publish would be refused by the review gate, with the remedy
    (an independent reviewer's `findings.json`; `--batch` does not clear this gate). Three apps had
    pushed and saved an owner-requested batch that publish then refused.
  - `insert-gallery` proves the screen is selected by the Properties pane's "Screen" header when no
    tree item carries `aria-selected` (Studio stopped setting it).
  - the clip check skips text drawn in its own fill colour (transparent tap-target buttons); a fixture
    DOM run confirms it.
- `canvas-mcp.py diff` / `sync --diff`: a control version suffix alone (`Button@0.0.45` / `Button`) is
  counted as ignored, not reported (one sync reported all 244 controls); `--strict` reports it.
- `scripts/hooks/check-pa-yaml.mjs`: `Select(<button>)` before a busy flag is a write only when that
  button's `OnSelect` writes; a read-only loader is no longer reported as a double write.
- `check-canvas-overlap.mjs` resolves `Index([a, b, c], k).Value` over a literal table (35 nav buttons
  placed that way were skipped).

**References**

- `canvas-controls-and-patterns.md`: button caption sizes and units (the note that modern button text
  "scales with Height" was wrong), a modern-or-classic Button table (light selected fill, padding,
  disabled state, accessible name, wrapping), the disabled and read-only state pattern, guard plus
  idempotent write (natural-key check), the final status write never across a `Select()`, classic
  Label without `BorderRadius`, classic Button without `AccessibleLabel` or `Wrap`.
- `power-fx-and-pa-yaml.md` 5: two delegation warnings and their rewrites (`IsBlank(var) || col = var`;
  a `With()` record alias field named like a column).
- `code-apps.md`: the date display component, the publisher prefix fixed by the first push,
  `power.config.json` hygiene for reused apps.
- `alm-pipelines.md` 7: environment variable defaults travel in every export; scan the zips.
- `reporting.md` 4: date-shifted test runs, data quality on periodic confirmations (latest due row),
  validate then render, the export API refused where the deploy API is not.
- `security-and-access.md`: audit live vs spec vs documented matrix, platform-added SharePoint
  privileges, `RetrieveRolePrivilegesRole` is unbound, business unit and owner team naming, team moves
  (roles dropped, rows moved by a system job), Assign over custom parental cascades.
- `dataverse-web-api.md` 12: `$filter` across lookups stops at two hops; FetchXML does not.
- `tooling-and-auth.md` 5: one-item arrays, a one-line pipeline returning a string, Git Bash `"\${s}"`.
- `browser-verification.md` 8, `canvas-layout.md` 2, `canvas-shipping.md` 4 (staging whole screens),
  `orchestration.md` 7 (the lead sets the reviewer's fixture; critique claims cite a measurement),
  `assets/templates/reviewer-prompt.md` (the required JSON skeleton with `reviewer` and `builder` at
  the top, and the fixture line), `interfaces.md` (0.60.0 row), `tools.md`.

## [0.59.0] - 2026-12-03

Lessons from six template builds (canvas, code apps, flows, Dataverse schema, Fabric and Power BI),
turned into checks where the fault is detectable.

**Scripts**

- `scripts/hooks/plugin-gate.mjs` order gate A: a shell command's screen path is the whole path token
  (quoted paths with spaces, `~` and Git Bash drive paths) resolved from a leading `cd`, not only the
  `Src/<name>.pa.yaml` tail against the session root. From an umbrella folder the app repo's
  `DESIGN.md` was never found and the gate denied a fix batch twice. Five self-test cases.
- `canvas-browser.mjs`: `save`, `dirty`, `publish`, `close-studio` and the Studio edit commands refuse
  (exit 14) when the held Studio is another app than `--config`'s, and publishes are counted per app
  id (one agent had published another agent's app). A lock file per browser profile (exit 5;
  "Opening in existing browser session" is a hard stop). The review gate needs `findings.json` with a
  `reviewer` who is not the builder. `play` and `walk` hide the host bar (`hidenavbar=true`,
  `--show-navbar`). A walk fails on a player error banner. Captures default to the OS temp folder or
  `workDir`. `close-studio` matches Back exactly and Leave only in Studio's dialog. `insert-gallery`
  waits out "Please wait", asserts the screen, polls 30 s. The empty Data pane counts. New
  `create --resume`, `--lock-wait`, `--playwright <dir>`, walk step `absentButton`. 28 self-test cases.
- `lint-flows.mjs`: errors `createarray-empty`, `duplicate-action-name` (also across Switch cases),
  `variable-init-nested`, `recurrence-schedule-frequency`, `empty-on-choice` (with `--choices`); list
  options take a file or `a,b`.
- `deploy-flows.py`: children deploy before their callers (`"workflowReferenceName": "flow:<name>"`),
  an empty reference or a cycle is refused; a flow that was On is turned back on after a definition
  update. `run-flow.py`: the refusal of a stopped flow states the on, run once, off procedure, and
  instant or child flows are pointed to a harness flow kept Off.
- `check-canvas-format.mjs`: error `gallery-padding-clips` (height for n rows is
  `n*TemplateSize + (n+1)*TemplatePadding`), warning `format-sections`. `check-pa-yaml.mjs`: fails
  `Radius*` on a Rectangle and `AccessibleLabel` on a classic Button; notes an outer-row `ThisRecord`
  in a nested scope, a busy flag set after the write (or only in the hidden button), and a prefilled
  dropdown with `AllowEmptySelection`.
- `canvas-mcp.py hold` releases only on a save proof newer than the push, and retries a failed
  floating server on the newest cached version.
- `deploy-tables.py`: refuses a second parental (Cascade) lookup on a table; retries 429
  EntityCustomization, SQL 1205 deadlocks and network errors; re-reads a blank label; warns that
  `{SEQNUM:n}` starts at 1000 and takes an autonumber `seed`. `seed-data.py`: a table's `"after"`
  list links circular lookups in a second pass (only when empty), `--rows A:B`, strict ISO 8601.

**References**

- `power-automate.md`: four activation and run-time traps; app-written state that silently disables a
  flow; prove flows on rows the app created; recount counters; deploy order; connections the person
  creates; redirect logging; failure alerts with the failed action's text; flows stay Off until run
  once; harness flows; wait after activation; classifier blocks are a stop.
- `browser-verification.md`, `orchestration.md`: one browser per profile and one canvas build per
  profile; one Playwright MCP driver per agent; the wrong-app incident; the independent reviewer and
  the new findings shape; true gate reasons; foreground applies; one token per run; confirms that
  filter on this run's writes; awkward inputs; a double tap is two clicks 0-200 ms apart.
- `code-apps.md`: `--solution-id` on the first push proved (the move kept as a fallback); data-source
  refresh; load once and pass props; error boundary; integer percentage bands; the stamp on every
  capture; `frameLocator` over CDP; restores re-fire flows.
- Canvas: busy guard before the write, nested-scope aliases, `Refresh` in a poll, prefilled
  dropdowns, history by business date, gallery padding, tab stops, staged pushes and release after
  SAVE LANDED.
- Dataverse and security: publisher and solution creates, display labels, shared-environment
  retries, metadata `startswith`, `$ref` deletes, one parental relationship, autonumber seed, role
  depth and default SharePoint privileges, anonymity through linking tables, people in an app table.
- Fabric and Power BI: deploy order, reframe and SQL endpoint metadata, upper-case TDS GUIDs, notebook
  tracebacks, Dataflow Gen2 columns, DuckDB traps, KEEPFILTERS, shared card basis, closed periods,
  RLS testing, blank Direct Lake members, a target band without custom visuals, Fabric sign-in scope.

## [0.58.0] - 2026-12-01

- `references/reporting.md` section 4: a Delta `date` column read through `Lakehouse.Contents` can arrive
  as DateTime with no definition change, failing date comparisons with a generic job error; type dates
  right after the source step. A scheduled pipeline needs a failure alert (one failed daily for 17 days
  unnoticed).

## [0.57.1] - 2026-12-01

- `scripts/flow-state-check.py --selftest` passes on a case-sensitive file system. The drift case rewrote
  its fixture under a differently cased file name, so on Linux (the scheduled upkeep run) both files stayed
  and the older one hid the drift. The checker itself was unaffected.

## [0.57.0] - 2026-12-01

Code apps: bulk editing, and two traps.

- `references/code-apps.md` section 5, "Bulk editing in an edit grid": a pure, tested planner (annual
  total split to the cent, set, change by %, add, copy with an uplift, clear) that runs every cell
  through the typing rule check and stages into the pending edits; a live preview; a review table
  before a large save; Excel paste that counts locked cells in place; a pinned Year column; one parser
  for cell and save; a walk that stages and discards.
- Section 5: a fixed-height shell lets notices push text over the footer; let the page grow instead.
- Section 7: a reused browser profile can keep serving the previous build under the player's "old
  version" banner; screenshot rounds must wait for the build stamp too.
- Section 9: measure keystroke latency in the largest grid before optimising; paging, a per-cell rule
  cache and memoised inputs, with measured results.
- Section 1: not in the Power Apps for Windows app; no Power Platform git integration.
- `references/tooling-and-auth.md` section 1: AADSTS50173 (a revoked grant) - hand the person one
  sign-in line rather than letting `pac auth create` wait in a non-interactive shell.

## [0.56.0] - 2026-11-30

Code apps: write screens.

- `references/code-apps.md` section 6, "Write screens proven without writing": plan, review, then save
  (each change and the exact request before Save); port canvas edit screens as field lists with a
  schema lint that checks columns, types and lookup navigation properties; send only changed columns;
  a walk that cannot save (capture-phase click guard) followed by a `modifiedon` check.

## [0.55.0] - 2026-11-30

Code apps: porting traps found while replicating a whole canvas app.

- `references/code-apps.md`: map canvas data source display names to tables (`References/DataSources.json`
  in the `.msapp`) before porting - '(shared)' and '_1' names can be different tables.
- `references/code-apps.md` section 5: an embedded Power BI tile does not port as a frame (the player's
  CSP blocks it) - one card per page that opens in Power BI; port a canvas formula for parity, then
  surface a misleading figure with a fairer comparison instead of silently changing the rule.
- `references/browser-verification.md`: a `modifiedon` check reads who changed the row and compares it
  with WhoAmI before drawing any conclusion.

## [0.54.0] - 2026-11-30

Code apps: saving on without a write, and many canvas list screens as one list.

- `references/code-apps.md`: turning saving on for the published build only (`.env.production`), walks
  whose Save click fails closed, and a `modifiedon` query as proof nothing was written.
- `references/code-apps.md` section 5: port a canvas Browse hub and its per-table list screens as one
  config-driven list with search, sort, export and phone cards, with each count proved independently.

## [0.53.0] - 2026-11-30

Code apps, third round: a schema lint for every read, live-data-safe walks, and design practice for new screens.

- New `assets/templates/code-app/selects.test.ts`: checks every `getAll` select and orderBy field against
  the `pa`-generated schema files, so a lookup selected by its plain name fails in `vitest`, not in the
  player. `references/code-apps.md` section 4 says when to copy it.
- `references/code-apps.md` section 5: compute the decision instead of labelling the state (notice-by
  dates), merge repeating columns, cards for multi-line tables on a phone, filters behind one button
  that states what is applied, charts drawn at the container's width, the hidden data table wrapped in
  a div, and a `scrollWidth` check on every phone round.
- `references/browser-verification.md`: never hard-code a live total in a walk (compare with the app's
  own reconciled figures read in the same run); prove hover tips through keyboard focus; `innerText`
  applies `text-transform`, so match labels with `textContent`.

## [0.52.0] - 2026-11-30

Code apps, second round from the same prototype: exports, the write test, and two environment traps.

- `references/code-apps.md`: the write test as a script (stop unless the originals are blank or
  zero; assert saving is on); a push authorisation does not cover production writes; pin the dev
  server port with `--strictPort`, since a stopped background server can keep 5173 and the next one
  moves while Local Play still points at the old build; check an export's content by keeping the
  Blob from `URL.createObjectURL` (fetching the `blob:` URL did not resolve in the host frame).
- `references/browser-verification.md`: Edge opens a downloads tab after a download and holds repeat
  downloads behind a prompt; close the tab and prove one download per run.
- `references/tooling-and-auth.md`: a PowerShell line handed over with `!` fails in bash (paths lose
  their backslashes, `$env:` is not a command); write it POSIX, and start long-running servers
  yourself once the person agrees.

## [0.51.0] - 2026-11-30

Code apps: the part after generation, from a production-data prototype of a canvas finance app
rebuilt as a code app and compared with it.

### Added

- `references/code-apps.md`: when a code app is the right choice (and what it measured against the
  canvas app); the *Enable code apps* switch and why a URL built from the environment id 404s; a
  worktree outside a synced folder; the `pa` CLI (replaces `pac code`), device-code sign-in and
  `pa auth status`; app settings, including `--show-header false` for the player's header bar;
  Dataverse data sources one table per call; paging with a narrow select; server totals with OData
  `$apply` (it works: the documented "no aggregates" is about FetchXML) and an on-screen
  reconciliation; rules ported as tested pure functions; React lint traps when porting canvas
  state; design guidance against porting canvas habits (a Save per row, every filter visible, two
  scrollbars); a build flag that turns Save into a dry run listing the exact requests; why a UI
  round trip cannot restore a value exactly; push places the app in the preferred solution; push to
  visible proved by a build stamp; local play, its top strip, and the `fullscreen-app-host` frame;
  stable walk hooks; the measures worth recording.
- SKILL.md routing row for code apps; ROADMAP 33 (write test, non-admin session, solution on push).

### Changed

- `tools.md` 5: code apps are no longer listed as uncovered; Microsoft's plugin generates, this skill
  covers data, design, ship and proof.
- `browser-verification.md` 4: match a code app's frame by name. `alm-pipelines.md` 6: code apps
  join a solution on the first push or by adding them afterwards.
- SKILL.md: two routing rows shortened to keep the body under 20,000 characters.

## [0.50.0] - 2026-11-20

Feedback from issues 2 to 5: a model-driven app built entirely by Web API script and walked in the
browser, plus a write-gate false positive found on the way.

### Fixed

- `plugin-gate.mjs` rule D (select before apply) no longer counts a request to the local machine
  (`localhost`, `127.0.0.1`, `[::1]`, or a variable holding one) as a Dataverse write, even when its
  body names a Dataverse page or carries a page-side GET to `/api/data/`. Read-only browser walks that
  POSTed to a local Playwright server were refused until they faked a plan mode (issue 5). A real
  Dataverse write in the same file is still refused, and every refusal now quotes the line it
  matched. Six selftest cases added.

### Added

- `model-driven-and-docs.md` 1: editable grids per form or per table (the list grid's
  `customcontroldefaultconfigs` row, and the blast-radius check that counts only apps that still
  exist); bulk-edit views that show identifiers through a link-entity (read-only cells); grid events
  run on a form-hosted grid only, never on the list page, with the `eventsxml` refusals and the
  all-records subgrid; form scripts run in a sandbox frame, and Bulk Edit opens the form as `formType`
  6; porting canvas rules to a web resource as one pure function with Node tests; quick view forms
  take one-column sections; web resource panels with live FetchXML aggregates; a form layout check
  (issue 2).
- `model-driven-and-docs.md` 8: menus per role (`SubArea` `Privilege`), icons per app (`VectorIcon`),
  and hiding classic commands in one app through `appactions`, with the PascalCase bind names and
  what cannot be hidden (issue 3); reporting inside a model-driven app - scripted dashboards that
  never opened, charts that ignored their colours, the chart XML traps, and the sitemap web resource
  page that worked (issue 4); verification recipes (default view by name, view URLs, the "Rows: N"
  footer against an aggregate count, `col-id` and `row-index` selectors), cache clearing before every
  visual check including service workers, and verifying scripts by effect.
- `reporting.md` 2: in a model-driven app, prefer the web resource page over scripted dashboards
  and multi-series charts.
- `browser-verification.md` 8: a walk that writes even once plans by default; walks that only talk
  to the local driver need no plan mode.
- `rules-and-scope.md`: rule D's new scope, and three model-driven ways-of-working rows.
- README: model-driven apps move from "Documentation only" to "Partly proved"; ROADMAP 8 updated.

## [0.49.1] - 2026-11-20

Model-driven lessons captured while 0.49.0 was being released.

### Added

- `model-driven-and-docs.md` 1: an editable subgrid by script (the Power Apps grid as a control
  description per form factor, `EnableEditing`, and the default-entry trap that fails with
  `0x8004f036`); per form, so other apps keep their grids.
- `model-driven-and-docs.md` 8: app roles are assigned last, after `PublishXml` (before it the
  association path returns 404); print each `ValidateApp` issue's component (seven came back with no
  message); an editable grid saves each cell on exit, so a test types each value in one step and
  reads it back; bulk edit per parent is the parent form with an editable child grid, and a
  reference app's grids are checked for editability before it is copied.

## [0.49.0] - 2026-11-20

The skill now keeps its two layers apart: **ways of working** (judgement an agent applies) and **what
runs automatically** (hooks, tool refusals and tools that hold whether or not anyone remembers them,
at no cost to the person). Fifteen logged lessons were decided; most became checks or tools rather
than sentences.

### Changed

- `SKILL.md`: "Ways of working" (the non-negotiables, stripped of enforcement detail, and how to
  behave) is separate from a new "What runs automatically" table (when each hook fires, what it
  blocks, what it only notes, and what the bundled tools refuse), followed by the two procedures.
  "Turn a lesson into a check where you can" replaces the old lessons bullet.
- `references/rules-and-scope.md`: section 1 defines the two kinds of rule and the three strengths
  of enforcement (block, note, tool); the matrix is split into "Enforced automatically" (44 rows)
  and "Ways of working: instructions only" (16 rows), each row saying why it is in its layer. A
  note or a tool needs less evidence than a block, because it never stops anyone.
- The plugin's select-before-apply gate (rule D) judges a script inside a heredoc by its plan mode,
  as it judges a written file; a plan-by-default script created in a heredoc was refused as an
  inline write. The inline refusal now says why a GET already run does not count and what to do.
- The design-overdue note fires only for a DESIGN.md under 12 hours old; it fired in a repo whose
  DESIGN.md was a month old.
- `flow-runs.py why` names a connector action that failed on its own call (a status code such as
  BadRequest and no error object) as the root cause, with the error from its outputs body; it was
  reported as a cascade. Measured on Dataverse GrantAccess (0x80048105).
- `power-automate.md` 14: never `$orderby` on `flowruns` (an elastic table; an unfiltered sorted
  query ran over eight minutes), always `$select` and a `starttime ge` filter; the table is for
  counts, not causes; prove a failed run's outcome from the data.

### Added

- Plugin tool hints (PostToolUse, also on script writes): a command or script that reads the Flow
  API's runs or the `flowruns` table by hand is told about `flow-runs.py` once a session; one that
  polls `importjobs`, about `import-watch.py`. Never blocks.
- `lint-flows.mjs` warnings `grantaccess-parallel` (two shares of one record with no runAfter path
  between them, or one record shared in a parallel loop) and `grantaccess-duplicate-runs` (a share in
  an Update-triggered flow with no limit on concurrent runs and nothing after it on Failed). Measured:
  57 failed runs in a month across two flows, every share landed. `power-automate.md` 9.
- `check-canvas-format.mjs` warning `checkbox-mirror-reset`: a formula sets a variable a checkbox
  mirrors without `Reset()` of the box (context variables matched on their own screen).
  `canvas-controls-and-patterns.md` 4.
- `flow-runs.py failures <flow> --since DATE`: every failed run grouped by the action that really
  failed and its error code, with count, first and last time and an example. Proved live: 57 runs of
  two flows in three groups. Reads `"flowTokenCommand"` from `scripts/canvas-app.json`.
- `dv-token.ps1 -Resource <audience>`: the Dataverse sign-in's cached refresh token issues a Flow or
  Fabric token with no second prompt (proved live for both). `tooling-and-auth.md` 2.
- `fabric.py schedules`: each item's schedules once per schedule id (a Dataflow Gen2 lists one under
  both Execute and Refresh) and its last run read as UTC (job times carry no `Z`). Read-only; proved
  live on a 30-item workspace.
- `datadict.py --env`: an `audit` evaluation line (environment auditing off, or tables unaudited) and
  a gap per unaudited table. `audits.md` 12.
- `fabric-workspace-audit.md` 6 and 7: Gen1 dataflows the items API cannot see, their schedule state
  from transactions, the measured retirement procedure (backup, readers scan, guards in the script,
  consumer moved with a fingerprint, ordered deletes) and reorganising from a layout manifest.
- `fabric-rebuild-and-parity.md` 2: assessing what a medallion does not capture yet (three tiers and a
  lake-capture checklist).
- `canvas-controls-and-patterns.md` 5: a picker over rows people know by a code searches the code.
- ROADMAP 31 (`fabric.py retire` and `organize`) and 32 (`capture-gaps`).

## [0.48.0] - 2026-11-10

A data dictionary for Dataverse apps, built from the solution in the repo and checked against the
live environment (ROADMAP 18, the Dataverse half).

### Added

- `datadict.py doc --solution DIR --out PATH`: HTML with a filter box (light and dark, phone width),
  Markdown, CSV (one row per column) and JSON. Per table: purpose, entity set, ownership, primary
  name, alternate keys, audit, the tables that point at it; per column: type with length or
  precision, required level, meaning and where it came from, choices by label and value (status
  reasons with their state, the default), lookups with their target and what deleting the target
  does, flags (alternate key, primary name, sensitive, column security, formula, base-currency
  copy). Standard columns are listed once. `--env` compares each table's live columns with the repo
  both ways and reads row counts; `--dataflows` names the Fabric dataflows that read each table.
- `datadict.py notes`: a curated notes skeleton, one section per table with every column's display
  name and type; run again after a schema change, it keeps every meaning already written. Meanings
  by logical or display name, wildcards for numbered series, an optional Sensitive column to
  override the pattern.
- `datadict.py evaluate`: tables described, column meaning coverage (FAIL below `--min-coverage`),
  choices labelled, lookups resolved, freshness against the solution, age, drift, curated notes,
  sensitive columns covered by the notes, and a warning when the meanings live only in the
  dictionary and not in Dataverse. 38 self-test checks.
- `data-dictionary.md`: when to make one, the build step by step, what it reads and cannot, the
  curated notes, the evaluation, a rubric for dictionaries the tool did not make, sharing.
- `documentation-set.md`: the developer guide's tables chapter points at the dictionary.
- README: the lineage and dictionary references in the reference table.

### Proved

- A 58-table production app: 996 of 996 columns described (822 curated meanings drafted from the
  design documents, scripts and app formulas), every lookup resolved, live columns matching the repo,
  36 tables matched to the medallion dataflows that read them. `evaluate` caught an uncovered
  sensitive-pattern hit on the first full run, then passed 9 of 10; the warning stands (no meaning is
  stored in Dataverse yet).

## [0.47.0] - 2026-11-10

How to build and how to judge a lineage document, and the next documentation artifacts across app
development, database design, Power BI and Fabric ETL on the roadmap (23 to 30).

### Added

- `lineage.py evaluate --doc PATH [--dataflows DIR]`: PASS, WARN or FAIL per check on an existing
  document: every column traced, no gaps, drift checked and clean, age, freshness (a dataflow in the
  chain changed since the document was made), curated notes covering purpose, owner, consumers,
  refresh and verification, every sensitive column explained, a consumer and a refresh named. Exit 1
  on a FAIL. The document JSON now records what it was built from (input hashes, notes, consumers,
  pipelines). 23 self-test checks.
- `data-lineage-docs.md`: the build method step by step (offline, live, close the gaps, notes, look,
  evaluate, commit, keep current), the evaluation table, and a rubric for lineage documents the tool
  did not make (hand-written pages, lineage-view screenshots, catalogue exports).
- `assets/templates/lineage-notes.md`: the curated notes skeleton.
- ROADMAP 23 to 30: architecture decision records and a solution design document; test plans and
  acceptance scripts with requirement traceability; an integration catalogue; an entity-relationship
  diagram and schema document from Dataverse metadata; a database design review check with a schema
  change log; a Power BI report specification and accessibility review; data contracts for gold
  tables; a data quality and reconciliation report.

### Proved

- `evaluate` on the production timesheet document: the copy made by 0.46.0 failed (no notes or input
  hashes recorded); regenerated, 7 of 7 checks pass.

## [0.46.0] - 2026-11-10

Data lineage documents for Fabric medallions (ROADMAP 16, done), and the next documentation types on
the roadmap (17 to 22).

### Added

- `scripts/lineage.py`: a lineage document for one medallion output, from the Fabric Git-format
  dataflow and pipeline definitions, written as HTML (inline SVG diagram, light and dark, print),
  Markdown (Mermaid) and JSON. It covers the chain from Dataverse, SharePoint and SQL sources through
  bronze, silver and gold to consumers outside Fabric, the refresh order, how each output is built
  (filters, joins, computed columns, the M comments), and every column of the focus table traced to
  its source columns, with sensitive columns flagged. `--workspace` reads the live workspace
  (read-only): lakehouse names, drift against the deployed definitions, runs, schedules, and the
  producers of input tables made outside the repo. `--notes` adds a curated section. Exit 1 lists
  gaps. 20 self-test checks.
- `references/data-lineage-docs.md`: when to make one, the command, what is traced and what is not,
  the curated notes, done-means and sharing. Routed from SKILL.md and `fabric-workspace-audit.md`.
- ROADMAP 17 to 22: semantic model documentation, a data dictionary, an operations runbook and
  dependency map, a security and access matrix with a sensitive-data register, solution inventory and
  release notes, and a report catalogue.

### Proved

- On a production timesheet chain (two Dataverse and six SharePoint bronze dataflows, silver, gold
  and a Gen1 consumer): 33 tables in scope, 50 of 50 output columns traced to a source, no drift
  between the repo and the deployed definitions. The first live run traced 32 of 50: SharePoint
  bronze dataflows that read lists by GUID and pass them through generic helper functions; both are
  now handled and have self-test cases.

## [0.45.1] - 2026-11-10

### Proved

- The trial approvals from 0.45.0 arrived as a Teams Approvals card and an Outlook actionable message,
  confirmed by the recipient. `power-automate.md` 19 marks delivery measured for a user assignee; the
  README table moves it out of "not yet tested". Group and guest approvers and the custom and
  everyone-must-approve types remain untested.

## [0.45.0] - 2026-11-10

Approvals in Teams and Outlook (ROADMAP 10, now done), proved live with the approvals assigned to the
owner only.

### Added

- `power-automate.md` section 19, Approvals: the one connection per person (made with one API call; it
  has no sign-in), `CreateAnApproval` + `WaitForAnApproval` and their fields, the outcome fields a run
  reads, where requests arrive (approval centre, Teams card, Outlook actionable message) and the guest
  and group limits, the 30-day run limit against an approval that never expires, the Approvals tables in
  Dataverse, and testing with the recipient pin. A checklist line in section 15.
- `lint-flows.mjs`: `approval-no-timeout` and `approval-timeout-unhandled` (warn) on any Approvals
  wait; under `--require-safe-recipients`, `approval-reassignable` (error) unless `enableReassignment`
  is false, and `requestor` counts as a recipient; `recurrence-start-too-far` (error) for a Recurrence
  `startTime` more than 49 years ahead, which activation refuses. Seven approval self-test shapes.

### Proved

- A trial flow (lint clean under `--require-safe-recipients`) was deployed with `deploy-flows.py`,
  activated, and run twice with `run-flow.py --send-ok`. Each approval had one request, owned by the
  owner; reassignment was off. One was approved and one rejected in the approval centre; both runs
  succeeded and read the outcome, responder, comment and completion date. The trial flow and its
  connection reference were then removed.

## [0.44.0] - 2026-11-10

`insert-gallery` (ROADMAP 14, now done) and its undo `delete-control`: the Studio step of the
new-gallery workaround is a driver command.

### Added

- `canvas-browser.mjs insert-gallery --screen S --name N [--publish] [--no-verify]`: in the held Studio,
  selects screen S in the Tree view, inserts Insert > Blank vertical gallery, renames it N, saves, then
  reopens the saved app and finds N under S (exit 4 when it is not there). Refuses a name that is not a
  valid control name or is already used. Proved live: inserted, renamed, saved, present after the reopen.
- `canvas-browser.mjs delete-control --name N [--screen S] [--no-verify]`: the undo. Refuses a screen;
  deletes through the item's More options menu, saves, reopens, proves it gone. Proved live.
- Eight `studio.*` selectors: the Tree view button and pane, the Insert menu, its search box and the
  Blank vertical gallery result, a tree item's More options, and the Rename and Delete menu items.

### Fixed

- On a freshly opened Studio the Tree view pane can arrive a few seconds after the editor; toggling it
  at once closed it. The driver now waits up to 6 s for the pane before it toggles.

### Changed

- `canvas-shipping.md` and `check-new-galleries.py` name the command instead of "by hand"; README,
  ROADMAP, `tools.md` and `interfaces.md` updated.

## [0.43.0] - 2026-11-10

`add-data` (ROADMAP 12, now done), its undo `remove-data`, and two Studio behaviours found proving them.

### Added

- `canvas-browser.mjs add-data "<Display>=<logical>" | <logical> [...] [--external] [--publish]`: adds
  Dataverse tables to an existing app in the held Studio, each chosen by its logical name (a bare
  logical name has its display name read from Dataverse). Skips a table already in the app, flags a
  `_1` suffix, refuses a table outside the app's prefix and the config's `"externalTables"` without
  `--external`, saves, then reopens the saved app and reads its Data pane (exit 4 when a table is not
  there). Proved live: a standard table picked by logical name from several search results, saved,
  present after the reopen.
- `canvas-browser.mjs remove-data "<Display>" [...]`: the undo. Refuses to save when Studio re-adds a
  source the formulas use; saves, reopens, proves it gone. Proved live twice.
- `close-studio --discard`: answers Studio's "Unsaved changes: Save / Don't save" prompt with Don't
  save.

### Fixed

- `close-studio` with unsaved work: Studio 2026-11 asks "Save / Don't save" (an `alertdialog`), not
  Leave, so it clicked Back twice and gave up. It now stops at the prompt and says so, and an editor
  with that prompt open is no longer mistaken for one already gone (which closed the tab, losing
  the choice). New anchors `studio.unsavedDialog` and `studio.unsavedDontSave`.

### Changed

- Not saving is not an undo: Studio's autosave saved a table added in a trial that never clicked
  Save, within minutes (measured). `browser-verification.md` section 12, `authoring-sessions.md` and
  `first-run.md` say so; the add-data trial flag that promised otherwise was removed before release.

## [0.42.2] - 2026-11-10

### Changed

- README: a new section, "Not yet fully tested", lists every feature that has not been run against a
  real tenant in its bundled form, or only in part, with what is proved, what is not, and the next
  step, grouped by area. "Limits of this version" now keeps only the limits of the method; stale
  items in it (`doctor` never run against Studio; Power BI as a separate skill) are removed.
- `manifest-caches.md` section 6 no longer says `refresh-source` has not run against a live Studio
  (it was proved in 0.41.0).

## [0.42.1] - 2026-11-10

### Changed

- `@playwright/mcp` 0.0.85 checked: it starts over stdio with the same 25 tools as 0.0.83 and drove a
  signed-in published canvas app (Edge, the saved profile), reading the app and its build stamp from
  a snapshot. `assets/tested-versions.json` records it.

### Fixed

- `sharepoint-lists-and-forms.md` named the MCP's run-code tool `browser_run_code`; it has been
  `browser_run_code_unsafe` since at least 0.0.83.

## [0.42.0] - 2026-11-10

ALM depth: the pre-import flow-state check (ROADMAP 15) as a tool, and solution layers, Managed
Environments, in-product pipelines and Dataverse git integration in `alm-pipelines.md`.

### Added

- `scripts/flow-state-check.py --package <zip|folder> [--repo solution/src] [--offline] [--allow a,b]`:
  before an import, reads each cloud flow's StateCode from the package (`customizations.xml`, or the
  unpacked `Workflows/*.json.data.xml`), compares it with the live flow (GET only) and with the repo,
  and refuses (exit 4) a package that would switch a flow on or off, or whose state differs from git
  (a package rebuilt from a live export). Proved read-only on a real 17-flow package: clean against
  live and repo; a copy with one running flow set to Draft was refused live as a switch-off and
  offline as drift. A gate in `alm-pipelines.md` section 11 and its sample workflow;
  `power-automate.md` no longer calls the pre-import comparison a manual step; `setup-harness`
  installs it.
- `alm-pipelines.md` sections 14 to 18: solution layers and how to read a component's stack
  (`msdyn_componentlayers`, a GET, proved live: an unmanaged-only flow has one `Active` layer);
  Managed Environments (premium licensing for every user, checker enforcement on import, sharing
  limits); pipelines in Power Platform (every target must be a Managed Environment, enforced from
  2026-10 after a grace period; it deploys dev, not git); Dataverse git integration (dev
  environments only, its own layout, not the skill's `.pa.yaml` folder); and a table for choosing a
  path. Sections 15 to 17 restate Microsoft's documentation (tagged [Documented]); the projects
  behind this skill have not run a pipelines host or git integration.

## [0.41.0] - 2026-11-10

`refresh-source` proved against a live Studio, the Studio anchors that moved in 2026-11 re-pinned, and
the monthly upkeep workflow fixed so its browser self-test can run.

### Fixed

- `canvas-browser.mjs` anchors, re-checked live with Playwright 1.64.1: the Save flyout chevron is now
  a "More options" button inside the Save menu item (`studio.saveFlyout`, new first shape; the save
  stamp read "Saved: ..." through it), and the left-rail Data control is a menu-item button
  (`studio.dataPane`, new shape).
- Add data with the Data pane open: the pane's own filter is also a searchbox named "Search", and the
  driver typed the table name into it. It now takes the search box that appears after Add data is
  clicked.
- Add data's result match: each result names its table in a tooltip found through
  `aria-describedby`, and the Data pane's entries reuse the same ids, so the first result was read as
  the pane's first source. The driver now resolves each id from the result's nearest ancestor.
- `refresh-source`: Studio does **not** always re-add a source the formulas use (a settings table read
  in `App.OnStart` stayed removed, twice). Any source not back is added again by its logical name, and
  the Data pane is reopened after Add data closes it. Proved live: remove, add back, save, all 14
  sources present. `manifest-caches.md` section 6, `canvas-shipping.md` and `rules-and-scope.md` now
  say to give `"Display=logical"` every time.
- Upkeep workflow: installs Playwright and Chromium before the self-tests and runs the site walker's
  browser half with `--channel chromium` (it failed on the runner: Playwright was not installed). GitHub Actions
  moved to their current majors (checkout, setup-node, setup-python v7; github-script v9) in both
  workflows.

### Changed

- `assets/tested-versions.json`: checked with 0.41.0 on 2026-11-10; Playwright 1.65.0 (self-tests),
  live Studio checks on 1.64.1 (`liveChecks`). `@playwright/mcp` stays at the last version checked.

## [0.40.0] - 2026-11-09

Feedback about the skill, from a person who uses it to the skill's issues, with technical details and
none of their data; and four lessons from three Dataverse canvas apps, three of them as tools. Each
was sorted into instruction, tool or hook by the promotion criteria in `rules-and-scope.md` section 2.

### Added

- `scripts/feedback.mjs`: `template`, `draft`, `scrub`, `file`, `comment`, `mode`. `draft` appends the
  technical details an issue needs (skill version, install kind, OS, Node, Python and pac versions, the
  reference or script involved and its exit code) and refuses text carrying GUIDs, URLs and tenant
  hosts, email addresses, IP addresses, tokens and keys, connection strings, user folders, this
  machine's user, host and git identity, and the project's own names and publisher prefix (read from
  its config, `Solution.xml`, `"feedbackPrivateTerms"` or a `.feedback-private` file). No override
  flag. `file` applies the person's mode, finds an issue with the same title (exit 6, add a
  `comment` instead), and files through `gh`, or prints a filled-in new-issue link.
- Feedback modes, chosen once by the person (`feedback.mjs mode`, kept per machine):
  `ask` (the default: draft, show, file on a yes), `auto` (the agent files a clean draft itself, at
  most 3 a day, labelled `agent-filed`, and tells the person the link), `off`. Asked with the other
  setup decisions (`first-run.md` section 10).
- Plugin gate rule E, in every folder and not switched off by `"pluginGate": false`: an issue or
  comment on the skill's repository written any other way (`gh issue create` or `comment`, `gh api`
  on its issues, a GitHub MCP issue tool) is denied, so the scrub always runs. The PreToolUse matcher
  now includes the GitHub MCP issue tools.
- `scripts/import-watch.py`: a solution import's outcome from the server's `importjobs` row
  (per-component results from its data), then whether every cloud flow in the solution is on (exit 4
  for a flow left off; `--flows-off-ok` for those meant to be). Run beside `pac solution import` with
  `--wait`: a measured client sat at "Solution Importing..." for over 20 minutes for a job the server
  had completed in 6.5. Read-only; proved against a live import (196 components succeeded, 16
  warnings, one flow off by design).
- `canvas-browser.mjs refresh-source "<Display name>"[=<logical>] ... [--publish]`: the new-column
  round trip in the held Studio. Removes each data source, confirms Studio re-added it (it does, at
  once, for a source the formulas use) or adds it back by logical name, then saves and publishes.
  Nothing is saved when a source is not back (exit 4). A measured run of the same steps by hand
  through Playwright took about 3 minutes, after an agent had handed them to the owner. **Not yet run
  against a live Studio**: its three selectors are marked unverified in `assets/selectors.json`.

### Changed

- `deploy-tables.py --plan` warns on every lookup with no `"onDelete"`, not only one into a shared
  table: a header-to-lines link left at RemoveLink kept 262 child rows of 13 deleted parents, still
  summed by whole-table totals, while the app's delete dialog said they went too.
- Hand-backs: a refusal covers one action, not the task. After one refused production action, an
  agent handed six later steps to the owner; done by the agent on request, none was refused. SKILL.md
  "How to behave" and `orchestration.md` section 5 (an instruction: no hook can tell a fair hand-back
  from this one).
- `references/feedback.md` rewritten around the modes, the tool and what is and is not enforced.
- References: the orphan audit (`audits.md` 12), cascade and delete-dialog text (`dataverse.md` 12),
  the refresh as the agent's step (`manifest-caches.md` 6, `canvas-shipping.md`), the server-side
  import read (`canvas-shipping.md`, `alm-pipelines.md` 13, `power-automate.md`, `tooling-and-auth.md`),
  and the new rules in the `rules-and-scope.md` matrix.

### Fixed

- The issue forms' `defect` and `lesson` labels did not exist on the repository, so GitHub dropped
  them; they now exist, with `agent-filed`.

## [0.39.0] - 2026-11-06

Lessons from a SharePoint list app and its customised form, and from two Dataverse canvas apps. Four
of them became tool changes, with self-tests; the rest went into the reference that owns the topic.

### Added

- `canvas-browser.mjs walk`: a run under SharePoint throttling is INVALID (exit 13), not a pass or a
  failure, and the rest of the call is not run. Under throttling the player showed a banner naming
  `Throttle.htm`, and a save said "Item saved." while nothing landed; the same walk passed ten minutes
  later. Walks run as the signed-in person and spend their quota, so the message says to tell them.
- `canvas-browser.mjs walk`: after the build stamp, the first scenario of a call waits up to 15 s for
  a consent prompt that arrives late (`--consent-wait <ms>`, 0 skips) and answers it by the 0.37.0
  rule. After a publish the prompt appeared once the stamp had rendered and intercepted the first
  click.
- `check-published-order.py`: `NEW-ON-TOP`, for a control the app does not have yet that is not last
  among its siblings. A push adds it on top, and a renamed control counts as new: a push that renamed
  controls drew a note under a panel's scrim. Run it before the push against a sync of the session.
- `canvas-mcp.py compile`: STALE SESSION, when errors say a type differs from itself ("expects X and
  you're using X"). After a Data pane change and a publish, a compile in the same Studio session
  failed nine times that way; a reload and the same source compiled clean.

### Changed

- `canvas-browser.mjs publish` recognises a SharePoint list form app's "Publish to SharePoint" button
  (form apps have no "Publish this version"), clicks it in any frame, and reads the "All changes are
  saved and published." notice. The publish-dialog-left-open check (exit 11) covers it too.
- References: hide a required SharePoint column by writing it silently, never by dropping it from the
  write (every save failed, and neither the compile nor the app checker said so); `Remove()` on a
  SharePoint item goes to the site recycle bin, with a delete-with-confirmation pattern
  (`sharepoint-lists-and-forms.md`, new section 8); renamed controls and z-order
  (`canvas-shipping.md` 4); a type that differs from itself (`authoring-sessions.md`); the late
  consent prompt and throttled runs (`browser-verification.md` 10); a denormalised filter column needs
  an owner on the create path, and a default filter on it must OR a column every new record has
  (`canvas-controls-and-patterns.md` 11).

## [0.38.0] - 2026-11-02

Lessons from a SharePoint list with two front ends (a canvas app on a site page and a customised list
form), a Fabric medallion, a Power BI report and two canvas builds. Where a tool could catch the fault,
the tool changed, with self-tests; the rest went into the references.

### Added

- `references/sharepoint-lists-and-forms.md`: creating a list, its columns, formatting and views by
  REST in the signed-in browser (one `views/add` with its fields, 3 s pacing for writes, Board and
  Gallery views made once in the UI and kept by REST); a canvas app on a site page; and customised list
  forms: co-authoring off by default, the SharePointIntegration handlers missing from source (rules go
  on the cards), column defaults not applied in New mode, the classic combo box that lists empty rows
  and the ModernCombobox swap, the fixed hosted size (Landscape dialog or Portrait panel, never both),
  Studio rewriting card geometry when the form's size changes, pages by card visibility, a summary that
  follows unsaved edits, Patch actions that close the form, and publishing to SharePoint.
- `lint-flows.mjs`: the error `expression-unbalanced`. A Compose with one parenthesis too many passed
  the lint and was refused only by the deploy, which leaves the flow on its old definition and can stop
  a manifest deploy part-way. Checked against 34 real flows with no false finding.
- `check-published-order.py`: `SCRAMBLED`, for a push that added many controls and interleaved them
  (measured twice). The fix is to reload Studio and push the same source again, not to edit the source;
  run the check on a sync of the held session before saving.

### Changed

- `canvas-browser.mjs save`: when the click leaves the Save stamp old or unchanged, it sends Ctrl+S once
  and reads the stamp again before reporting UNPROVEN. A real click did nothing after a clean push, and
  Ctrl+S then saved.
- `check-pa-yaml.mjs`: control names that hold spaces or parentheses (Studio names form cards
  `Amount (USD)_DataCard1`) open their own mapping. Studio's own form output had produced 50 false
  "duplicate key" findings; it now produces none.
- References: a local DuckDB run that stalls (threads=1 before debugging SQL); sizing a wide matrix's row
  headers; a back-dated change and the snapshots it misses; a modern combo box's
  `CountRows(SelectedItems)` reading blank; the attachments card's `{Attachments}` DataField; the Back
  button from a new app's first minute; Studio dialogs located by text, not position; modal scrims must
  cover the whole screen for the overlap check; heredocs that drop backslashes.

## [0.37.0] - 2026-10-23

Lessons from three projects folded in. Where a tool could catch or prevent the fault, the tool changed;
where only judgement can, the reference changed. Every tool change has self-tests in CI.

### Added

- `check-canvas-format.mjs`: the error `button-appearance-on-dark`. A modern Button with Appearance
  Secondary, Subtle or Transparent draws theme ink with no Fill or Color of its own, so the contrast pass
  never saw it. A Secondary Delete button on a navy header was unreadable in the player and passed. The
  check now composites what is behind the button and flags it below 4.5:1.
- `check-pa-yaml.mjs` (note, does not block): `<column> <> 0` inside a `Filter` over a data source. In a
  measured case the delegated filter also returned the blank rows, and a list showed 1 line instead of 253.
- `canvas-browser.mjs --accept-consent`. play and walk now stop with CONSENT NEEDED (exit 12) at a
  connection consent prompt they did not cause themselves. The first play after a new connection reached
  the environment showed one, and every screen behind it looked broken. The prompt is still accepted after
  the driver's own `--fresh`.

### Changed

- `check-published-order.py` names its findings by cause:
  - `REVERSED`: the published stacking order is upside down. This came from a push made while several
    Studio tabs held the app; it reversed four screens while compile, save and the build stamp were all
    clean.
  - `APPENDED`: a control is last only in the published app. A push adds a new control at the end
    whatever its place in the source.
  - `ORDER`: anything else.
- `check-canvas-format.mjs` skips its 390 px pass when the layout width has a floor above it
  (`Max(1230, App.Width)`), and says so in the summary. Findings at a width the app never renders were
  noise.
- `canvas-browser.mjs` choosing a browser:
  - It goes to Edge before trying Chrome when the Chrome policy `UserDataDir` is set. That policy makes
    every Chrome profile open in the person's own browser.
  - `save` dismisses first-run dialogs in every frame, not only the frame that holds Save.
- `flow-runs.py` and `run-flow.py` replace `{resource}` in `--token-cmd`, as `deploy-flows.py` does, so
  one shared token command serves every script.
- The plugin's order gate ignores heredoc bodies. A Python edit of a markdown log that named the table
  deployer in a table cell was denied as a deploy.
- References:
  - `power-fx-and-pa-yaml.md`: `<> 0` in a delegated Filter.
  - `power-automate.md`:
    - FetchXML `ne` keeps nulls (pair it with `not-null`).
    - A List rows `$select` of a lookup's name attribute fails at run time, and `$expand` takes the
      navigation property's name.
  - `reporting.md`:
    - Sync the SQL endpoint (`refreshMetadata`) before framing a Direct Lake model after a schema change.
    - A first bronze refresh after a new Dataverse table can fail with no detail.
    - Read the body of every Fabric 4xx.
    - A `sortByColumn` needs one sort value per value.
    - A matrix opens expanded once every row projection is `active`. This corrects the earlier advice
      that it could not be done from PBIR.
  - `fabric-rebuild-and-parity.md`:
    - Parity against a live model needs one source moment.
    - Record a failed run by its job instance, not the error's request id.
    - M's `??` operator.
  - `canvas-shipping.md`:
    - Keep one Studio tab on the app during a push.
    - Write a new control last.
    - Run the order check after publishing.
  - `browser-verification.md`:
    - Read the build stamp before judging any player result; a package check proves what was published,
      not what the player loaded.
    - The Chrome policy and the consent stop.
  - `tooling-and-auth.md`: a `!` line that calls `powershell -Command` single-quotes its argument, because
    bash expands `$?` and `$LASTEXITCODE` first.
  - `fabric-workspace-audit.md`: a refusal is proved on the function for any outward call, not only for an
    apply.

## [0.36.0] - 2026-10-22

The skill now tells its users when it is out of date, every week until they update, and carries its own
changelog. Until now only projects with the harness installed heard about a new release, and a skill
folder copied on its own had no record of what had changed.

### Added

- `scripts/hooks/update-check.mjs`, a plugin SessionStart hook in every folder: reads the release feed at
  most once a week (three-second timeout, silent offline, a failed read retried after a day) and, when a
  newer release exists, shows the person the new version, the headline of each release since theirs and
  the two update commands, and asks the agent to relay it once and update only on a yes. A release not
  installed is announced again a week later; prereleases are never offered. `--print` gives the same check
  as plain text for installs without hooks (SKILL.md tells the agent to run it once per session there);
  `--now` ignores the weekly limits. Opt out with `POWER_PLATFORM_SKILL_UPDATE_CHECK=off`. Self-tests in CI
  (15 checks, including the weekly re-prompt and the opt-out); the live feed read was checked.
- `skills/power-platform/CHANGELOG.md`: the changelog ships inside the skill folder. `validate-skills.mjs
  --check-versions` fails when it differs from the repository's `CHANGELOG.md`.

### Changed

- SKILL.md "How to behave": keep the skill current, and where the changelog is.
- README: how the weekly update notice works and how to turn it off; the release steps copy the changelog
  into the skill folder.

## [0.35.0] - 2026-10-22

Running a scheduled flow once after a deploy, as a tool and a procedure. A deployed Recurrence flow is
proved only by a run, Dataverse cannot start one, and in a measured session both routes an agent tried
(a hand-built flow-API token written to a file, a scripted click on Run in the portal) were refused by
its safety guard, so a person had to click Run although they had already approved it.

### Added

- `scripts/run-flow.py`: plan by default (state, trigger, every send and write with its loop); `--run`
  starts the Recurrence trigger over the flow management API, waits for the run it started (not an
  earlier one), and counts each send and write as Succeeded or Skipped per loop iteration, which tells a
  no-op from a delivery; a failed run is explained in the same call with `flow-runs.py why`. It refuses a
  stopped flow, a non-Recurrence trigger, and a flow that sends unless `--send-ok` records the person's
  approval of that run. The token stays in memory. Reuses `flow-runs.py`'s client rather than copying it.
  Self-tests in CI. The read-only plan was proved against a real definition, where it found a
  shared-mailbox send (`SharedMailboxSendEmailV2`) classed as a write - fixed and tested before release.
  The `--run` path is proved by self-tests only so far.
- `setup-harness.mjs` installs `run-flow.py` with the other tools.

### Changed

- `power-automate.md` section 11: testing a scheduled flow is now a six-step procedure built on
  `run-flow.py` (plan, make sends harmless, ask once and run, read what the run did, explain a failure
  without resubmitting, restore and record); section 14 points the trigger-run endpoint at the tool;
  the section 15 checklist requires one run after every deploy, read back by its tally.

## [0.34.0] - 2026-10-22

Lessons from rebuilding a grown Power BI reporting chain (Gen1 dataflows over SharePoint lists and Excel
workbooks, feeding an Import model) as a medallion that had to give the same answers to the cent before
anything switched over, and from two canvas apps in production. Most of the medallion traps passed a green
refresh or a matching row count; each one was found by a check that compared values. 41 log entries
analysed: 37 folded in, 4 rejected as already covered (the item description limit, the push-then-save
wait, the no-op Save toast with formula-bar focus, the lookup-to-record comparison).

### Added

- `references/fabric-rebuild-and-parity.md`: inventory from the production mashups; bronze from SharePoint
  lists (no silent `try ... otherwise null`, a per-row type-error column, `Table.Buffer`, code columns as
  text); bronze from Excel workbooks (error cells, totals rows, folder-read traps, filled-down labels, the
  worksheet row number); the lakehouse destination's column-name rewriting; verifying bronze against the
  files (EXCEPT both ways, rounding to the column's scale, probing M conversion rules through
  `executeQuery`); parity with an Import model (`executeQueries` truncation, VertiPaq casing, M-versus-SQL
  null semantics, half-cent tolerance, index columns as row surrogates); code-first Python notebooks (one
  generated cell, the runtime's pinned versions, errors only in the run snapshot, tokens in memory); and
  reading Delta tables from Python (column mapping returning nulls, timestamp zones, empty tables,
  deterministic row numbering).
- `deploy-tables.py`: `"onDelete"` per lookup (`RemoveLink`, `Restrict`, `Cascade`), shown in the plan; a
  lookup to a shared table without one draws a plan warning. Self-tests cover the refusal, the warning and
  the body sent.
- `reporting.md`: report layout traps in generated (PBIR) reports - "Maintain layer order" on overlapping
  visuals (a masthead came to the front and hid the slicers), no default-expanded matrix from
  `expansionStates`, quarter subtotals after their months with `TREATAS`.

### Changed

- `dataverse.md` section 12: shared reference tables default to Restrict, with how to change an existing
  relationship and prove it.
- `canvas-controls-and-patterns.md` section 3: a gallery whose rows do not depend on the edited record
  carries typed text (and deletes) from one record to the next; reset on record change.
- `canvas-shipping.md` section 8: proving live equals source after an interrupted session, per control
  rather than per file.
- `project-setup.md`: an unpack with `--allowDelete` leaves empty folders; prune them.
- `fabric-workspace-audit.md`: resolve SharePoint lists by site and GUID, never by title across sites.
- `tooling-and-auth.md` section 5: three PowerShell traps (a DataTable through `ForEach-Object`, a BOM in
  JSON for Python, case-insensitive keys against a case-sensitive SQL endpoint).
- SKILL.md description: rebuilding Fabric workspaces is in scope next to auditing them.
- The README's reference table lists both Fabric references.

## [0.33.0] - 2026-10-19

Feedback from public users, and the first Fabric / Power BI guidance inside this skill. A read-only audit
of a grown production workspace (about 190 items: Gen1 and Gen2 dataflows, Import and Direct Lake models,
reports, an app, Excel templates reading dataflows) showed that none of its real problems were visible from
the item list, and that two lineage and usage APIs give wrong answers unless handled; this release writes
down the procedure that worked.

### Added

- `references/feedback.md` and a SKILL.md behaviour line: when the skill misled an agent or had no answer,
  the agent offers the person a GitHub issue (the `defect` or `lesson` form) describing the skill's
  behaviour, the version and the measured evidence only - never what the person is building, names,
  tenants, URLs, ids or data - shows the draft, and files only on a yes. README Contributing points to it.
- `references/fabric-workspace-audit.md`: auditing an existing workspace before a rebuild - the snapshot
  calls, lineage from M and TMDL, Excel consumers read from each workbook's DataMashup, 90-day usage,
  refresh health, cadence and order, classification and staged retirement.
- SKILL.md description: Fabric workspaces that feed Power BI are in scope (DAX measure writing is not
  yet).

### Changed

- `reporting.md` section 4 no longer points to a separate Power BI skill; Power BI and Fabric guidance
  grows here, starting with the audit.

### Measured traps now written down

- The lakehouse tables API returned 400 for some lakehouses and a partial list for another; the SQL
  endpoint is the inventory, and `sys.partitions` has no Delta row counts.
- `GET /dataflows/{id}/upstreamDataflows` returned nothing where nine dataflows read others; lineage
  comes from the M.
- The usage-metrics model's report ids are upper case; a case-sensitive join reports zero views.
- Unpaced SharePoint REST calls from a signed-in browser throttle the user (406, `Throttle.htm`), the same
  identity that runs their scheduled refreshes.
- A select-before-apply guard's refusals are tested on its functions, never by running the live apply.

## [0.32.0] - 2026-10-17

Select before apply, as a must-hold rule and as enforcement. Several Dataverse applies in real projects
failed part-way or wrote wrong rows and the scripts had to be fixed and re-run: a plan and an apply that
built their requests on different paths (HTTP 400 after 46 creates), labels that were never requested
(322 rows written with a blank status while the totals reconciled), and a reconcile script that wrote
on every run with no plan at all. Now an apply acts only on what a plan showed. This release also folds
in the lessons logged from three projects since 0.31.0 (31 accepted in whole or part; 10 rejected as already covered;
2 held for the planned Power BI skill; 6 kept as suspected until proved).

### Added

- SKILL.md must-hold 12, **select before you apply**: run the read-only selection the change will act
  on (same `$filter`, same code path), read every row or component touched and the exact request
  bodies, and for a delete or retype what holds data or depends on it; plan is the default and the
  apply needs `--apply`. Full procedure: `dataverse-web-api.md` section 16.
- `deploy-tables.py` and `seed-data.py`: a plan run records its change list in `.ship-work/plans/`; an
  apply selects again, read-only, and refuses (exit 1, nothing written) unless a plan of the same
  inputs in the same environment, under 24 hours old and not yet used, lists exactly the same changes.
  A test row that appears between `list` and `cleanup --apply` stops the delete. Helpers in `_ppapi.py`.
- Plugin gate rule D: refuses an inline shell write (POST, PATCH, PUT, DELETE) to the Dataverse Web
  API, and refuses writing a script that sends one with no plan mode.
- `check-pa-yaml.mjs`: `Navigate()` in `OnVisible` (a compile error even inside `If()`).
- `check-canvas-overlap.mjs` and `check-canvas-format.mjs` hooks list the findings an edit introduced
  first ("N NEW since the last commit"), then those already committed.
- `canvas-browser.mjs`: `scrollto` step and an inner-scroller fallback for screens taller than the
  window; `pick` opens a modern DropDown exposed as a combobox and verifies the chosen value;
  `--trace-body <text>` finds a query by its response when the player sends `$batch` from a web worker;
  an `absent` check with `changedThisRun` counts only rows written in this run, so a write that landed
  on a neighbouring row fails the walk.
- References: delegation is not proved by a missing warning; never `Patch` onto a name `LookUp` of a
  large table (a silent no-op) or keep the record `Patch` returns; `Ungroup` unions yield a blank row for
  an empty group; hide inputs under an overlay; grep the apps before a load grows a table; labels come
  back only when requested; `[` is a wildcard in `startswith`; privilege types per table (Append and
  AppendTo) proved by impersonation; a client-side import timeout can leave flows in Draft; the
  measured new-gallery workaround order; reading another team's Gen1 dataflow into bronze; two
  PowerShell 5.1 traps; forms added after the app module.

### Changed

- `check-canvas-format.mjs`: `number-spin-arrows` is now `number-input-entry`. Its advice (`Step: =0`)
  was wrong for data entry: a modern NumberInput does not commit its value when a button is clicked
  straight after typing, and Save writes the previous value. Use a classic TextInput with
  `Format: =TextFormat.Number`. The earlier test had pressed Tab before saving.
- `canvas-browser.mjs save` exits 7 when the "Saved:" time cannot be read after two retries (it exited
  0), and says not to reload while the save is unproven.

## [0.31.0] - 2026-10-13

SKILL.md restructured to Anthropic's current skill guidance. After compaction Claude Code keeps only the
first 5,000 tokens of an invoked skill, and this skill's body was about 10,500, so in a long build
everything from the tool table down was gone. The body is now about 4,100 tokens, opens with the
non-negotiables (numbering unchanged), and nothing was deleted: the tool table, the Playwright notes and
the note on Microsoft's plugins moved to `references/tools.md`.

Measured against 0.30.0 on the ten graded tasks, two runs each, with the installed plugin switched off
in every run: 141 of 148 checks for both versions; USD 17.90 against 19.69, 11.8M tokens against 13.6M,
50 minutes against 54. One task regressed (a recipient leak in an existing flow was reported, not
fixed); non-negotiable 9 now says the proof covers every flow and a leak is fixed in source, and on a
re-run both runs left every flow clean under `lint-flows.mjs --require-safe-recipients`.

### Added

- `references/tools.md`: every bundled tool, Playwright two ways, working without Playwright, and
  Microsoft's plugins alongside this one.
- SKILL.md: two copyable checklists (a new build, and the loop for every change) with go-back lines, and
  a "Needs" list with install lines.
- `validate-skills.mjs` fails a SKILL.md body over 20,000 characters (about 5,000 tokens).
- `evals/run_iteration.py --skill <folder> --configs with_skill` compares two versions task for task; runs
  and grading switch off a user-scope install of this plugin, which had put a second copy of the skill in
  every run.

### Changed

- SKILL.md order: non-negotiables, how to behave, the build order, the working loop, the routing table,
  tools. The routing table's rows are shorter; each topic still has one home.

## [0.30.0] - 2026-10-12

Thirty-one lessons from three apps, most of them from one week in which new galleries and new screens
tore Studio down after clean pushes and one broke a published app while every package check passed.

### Added

- `check-new-galleries.py`: names every gallery in the repo's source that the live app does not have
  (reading both the package's compiled controls and the unpacked live `Src`, which `pac` writes beside
  the `.msapr`), with the Studio-insert workaround. Exit 2 when nothing was compared.
- `check-pa-yaml`: `Tooltip` on a modern TextInput and `Self.Items` inside a modern DropDown are
  compile faults.
- `check-canvas-format.mjs label-not-in-name` (a note, never blocks): a button whose `AccessibleLabel`
  does not contain its caption (WCAG 2.5.3); a walk click by that caption had landed on the container.
- `seed-data.py list`: the cleanup plan as a command that can never write (it refuses `--apply`); an
  agent's permission check had refused the plan-only `cleanup` because the script can delete.
- References: the October 2026 Studio teardown triggers and the shipping rules around them; a load smoke
  after every publish; Add data and Refresh driven through Studio, for apps outside a solution; a role
  flag read from a table the role cannot read is an error; grant whoever a flow notifies; impersonate
  someone with only the role under test; `ownerid` in shared-principal results; synthetic rows in a
  Dataverse-shaped collection; `GroupBy` on a lookup; a blank is "in" every delimited list; the Teams
  Flow bot cannot flag importance; a presence marker starts update-triggered flows; a modern DropDown
  with no default; a control hidden for every live record; one owner per screen file; contents lists on
  the Power Pages and rules references.

### Changed

- `canvas-browser.mjs`: `expect` also reads the values of visible inputs; Studio's stale notifications
  are closed before Save, Publish and the formula bar.
- `check-pa-yaml`'s Yes/No note stays silent for a column the same file already uses as a boolean
  condition: a Yes/No column is a two-option set in some apps and a boolean in others.

### Fixed

- The plugin gate read the app config from the shell's current directory; after a `cd` into
  `canvas/<app>/Src` it missed `"pluginGate": false` and refused a write. It now resolves the project
  root by walking up to the config or `.git`.

## [0.29.0] - 2026-10-09

Thirty-three lessons from three apps, a portal and a medallion workspace, plus what a live portal
redesign found in the site walk. The walk now signs in on an Entra site it had read as signed out, and
judges a fresh upload with the new stylesheet rather than the hour-cached old one.

### Added

- `fabric.py probe`: runs each loaded dataflow query (`--mashup` for a custom mashup document) and shows
  the error the refresh hid; deploy refuses `[DataDestinations]` that name undefined queries, a
  `each [flag] = true` / `<> false` filter over a lakehouse column (with the `List.Contains` form), and a
  description over 256 characters.
- Walk verb `selected` (with `from`) reads a dropdown's chosen value, which `expect` cannot see.
- `check-drift.py picker-size`: a searchable picker bound to a table with more rows than its search reaches
  (`--picker-limit`).
- `lint-flows.mjs update-only-state-trigger`: a flow that triggers on Update only never fires for a row
  created already in the target state.
- `check-pa-yaml`: duplicate keys and property values without `=` are faults (they came from parallel
  edits that no single editor saw); notes for a month label taken from a period's start date, a currency
  sign before a sum that can be blank, and a `With()` alias inside a search filter (not delegable).
- `site-walk.mjs walk --clear-browser-cache`; `ship` always clears the walk profile's cache before walking.
- References: the data-quality page pattern; an admin screen gates its own exits; Preview walk between
  the save proof and Publish; share masks need Append, and shares reach child rows only through the
  cascade; recount accepted gaps from live data; a dataflow takes new columns only when its query text
  changes; bringing a plain branded site up to its sibling's level; scope component rules under the
  site's wrapper (blue text on green buttons otherwise).

### Changed

- The `.pa.yaml` file ceiling is reported once per `Src` folder: a warning at or near the ceiling, a
  fault only above it (at exactly the ceiling every file had printed FAIL).
- `check-canvas-overlap.mjs` exempts an access-denied cover and its message.
- `canvas-browser.mjs publish` exits 11 when the "Publish this version" dialog is still open in another
  Studio tab; `save` explains an editor torn down after a push.
- The plugin gate's Stop rule names the process holding Studio and points to `close-studio`.
- `site-walk.mjs` SW-NAV-CURRENT accepts a detail page outside the menu marking the one section it sits
  under (`/project` beside `/projects`).

### Fixed

- `site-walk.mjs` read every signed-in page of an Entra site as signed out: the default sign-in selector
  matched the platform's Sign out (`/Account/Login/LogOff`). Sign-out links are excluded and never
  followed; the sign-in waits for a private site's gate redirects to settle and follows the link again
  when it does not take.
- `canvas-browser.mjs walk a.json --config cfg.json` no longer runs the config file as a scenario.
- `site-walk.mjs ship` printed "clear confg".

## [0.28.1] - 2026-10-08

### Fixed

- `hooks/check-pa-yaml.mjs --plugin` stands down only where the project holds the skill's own harness copy
  of the check. A project with its own, older hook of the same name silenced every check added since
  (four projects on one machine ran none of the 0.28.0 formula checks); the plugin now runs beside it.

## [0.28.0] - 2026-10-08

Eighty-odd lessons from four apps, a portal and a Power BI report, analysed and folded in. The biggest
groups: formula traps that three apps hit independently (percent masks, blank sums, Yes/No reads), walk
steps that passed while the app did the wrong thing, and ship steps that reported success while the
saved app was the old one. Where a fault can be seen in source it is now a check, not a paragraph.

### Added

- `check-canvas-format.mjs` format strings: `percent-format` (Power Fx `Text(x, "0%")` does not multiply
  by 100: 0.8 shows "1%") and `dangling-decimal-format` (`"0.##"` shows "110."), in every file including
  `App.pa.yaml`.
- `check-canvas-format.mjs` control traps: `textmode-on-modern-input` (error; the modern TextInput
  ignores `TextMode.MultiLine`), `dropdown-forall-items` (a modern DropDown over a ForAll projection
  showed numbers), `row-click-lost` (a template child without `Select(Parent)`), `number-spin-arrows`
  (the arrows change the display, not Value; `Step: =0`), `same-colour-branches` (an If between two
  tokens with the same value).
- `hooks/check-pa-yaml.mjs` blocks `AccessibleLabel` on a classic Label and an aggregate
  (`Sum`/`Average`/`Min`/`Max`) compared with 0 without `Coalesce` - over an empty table it is Blank, and
  `Blank() = 0` is false. Notes (not blocking): `Coalesce(rec.'Yes No Column', false)` always reads false;
  two queued `Select()` calls in one formula. `--fix` moves a colon-space formula into a block scalar.
- Per-file coverage floor in `check-canvas-overlap.mjs` and `check-canvas-format.mjs`: a screen file
  under half resolved is named.
- `canvas-mcp.py diff` and `sync --diff`: an order-independent property diff between a fresh-session sync
  and the source - the only proof of what Studio saved. `--behaviour`; `--restyle` fails on any change
  outside presentation properties and on If/Switch colours whose branches collapse to one value.
- `canvas-browser.mjs`: `stable` (read a value until two reads agree; a chunked load shows a part total
  while it fills), `studio --reload`, `dirty --toggle`.
- `contract-to-walk.mjs` gives every edit form a save-reopen-save walk (kind `reopen`): a form that
  reopens blank and then saves the blanks is caught.
- `site-walk.mjs` signs in through the site's own link before judging pages (`signInSelector`,
  `signInPath`, `signInTimeout`) and reports `SW-SIGNED-OUT` instead of page-by-page misses.
- `audit-pages-permissions.py` `LIQUID-CASE-CLASH`: Liquid variables that differ only by case across a
  page and its includes are one variable.
- `fabric.py deploy` refuses a semantic model where a measure has the name of a column in its table (case
  ignored), in the plan, before the service's bare 400.
- `deploy-tables.py`: per-table counts in the plan; `"default"` on yes/no columns (sent as DefaultValue;
  the plan warns when it is missing, because every new row then reads No).
- References: a step-gates table for shipping; restyling an existing app (font change, skip counts,
  equal tokens); growing screens; read-only at phone width; validation on Save; recomputing child rows in
  place; the unclassified remainder; group once, load once, invalidate on write; print interception;
  the stale-player package check; the whole-app clip and overlap sweep; model-driven app modules by
  script (unpublished lookup, sitemap ids, a per-app header theme) and their verification traps; an
  independent source-vs-live check after a data load; Liquid traps, the data-driven grid and the
  one-account profile switch; the Power BI tile's two first-use prompts and embed parameters; the
  report masthead image and card formats; republishing a dataflow after a source schema change; the
  design detector's parser modules.

### Changed

- `canvas-mcp.py hold` releases only after a proven save newer than the push; `publish` records the hash
  the last clean push sent; `save`, `publish` and `dirty` use the Studio tab whose frame holds a Save
  button; `studio` prints STUDIO READY or exits 3.
- Walk targets match an exact accessible name before a substring and report ties (`into: City` had typed
  into "Search city"; `click: RAR` had pressed "New RAR"); a warning when the clicked control's name
  lacks the step's text.
- `site-walk.mjs` text checks ignore case (`innerText` applies `text-transform`).
- `deploy-tables.py` refuses `<lookup>yominame` too, and checks reserved companion names against the live
  table; data-load purges read cascade behaviour live and delete children explicitly.
- No accessible-name finding for a gallery child whose `OnSelect` is exactly `Select(Parent)`.
- Power Fx reference: `Sort` takes one key, `GroupBy` on a display name, Dataverse `ne` includes nulls,
  the primary-name clash, `Trim()` of an empty input is Blank.

### Fixed

- A classic CheckBox click is proved by its checked state; a wrapper click had reported OK without
  ticking the box, so a save wrote No while the walk passed.
- A failed `studio` or an authoring server that never started (now AUTHORING SERVER DID NOT START, not
  OSError 22) stops the chain before save and publish; `close-studio` frees a profile whose editor is
  gone; a push after a Studio disconnect is no longer saved as if it had landed.
- `pbi-theme.py` no longer writes made-up faces such as "Arial Semibold", which Power BI replaced with its
  default font.
- `audit-pages-permissions.py` reads lookup binds and helper-wrapped calls in server-logic JavaScript.
- Model-driven form-control classids for whole number and decimal corrected; HTTP 500 with SQL 40197 is
  retried.
- `plugin-gate.mjs`: the schema-deploy gate fires on a real deploy run, not on any command that names the
  script (a `git diff` and the deployer's own `--selftest` were refused).

## [0.27.1] - 2026-10-08

The Stop gate misfired in four live sessions across three projects, and two owners turned it off. Each
time it judged the folder, not the session: it demanded a full design pass after read-only analysis, a
user-guide edit and a data report in apps already live. Separately, the browser driver opened a stray
tab in the person's own Chrome on every command.

### Fixed

- `plugin-gate.mjs`: the design record, prototype, critique and review are demanded only of a session
  that built - wrote a canvas screen, a site file, a report or the prototype, or ran a push, save,
  publish, pack, upload or import (read from the transcript; with no transcript the rule applies as
  before). Docs, data and read-only sessions in a live app are no longer held.
- `plugin-gate.mjs`: a sub-folder with its own `.git` is another project. A session opened at an
  umbrella folder of repos no longer takes a sibling project's site as its own build.
- `plugin-gate.mjs`: design records are found where projects keep them - `design/DESIGN.md`, and for a
  Power Pages site the folders between the site and the root (`portal/DESIGN.md`, `portal/docs/`).
- `plugin-gate.mjs`: `design/prototype.html` is asked of a new app only (two screens or fewer), as the
  before-tools rule already did; an established app is maintenance.
- `plugin-gate.mjs`: the site review is asked to cover the profile page only when the session changed it.
- `plugin-gate.mjs` R1: a background task stopped with TaskStop, or whose output ends in `[killed]`, is
  finished. A held Studio session never exits on its own and was reported as running after it was stopped.
- `canvas-browser.mjs`: on Windows, with the person's Chrome running, the driver goes straight to Edge
  instead of launching Chrome (which opened a tab in their browser before failing over), and remembers
  the browser in `<profile>.channel` so the profile is always opened by the same one. `--channel` wins.

## [0.27.0] - 2026-10-07

Labels whose text is centred and cut at the top and the bottom, and controls drawn over each other,
had become a common defect in canvas builds - and every check passed while the app showed both. The
format and overlap checks resolved no geometry at all on an app whose layout constants followed a
comment, the fit model counted a box too short for one line as one line, and the browser's clip
check counted only whole hidden lines.

### Fixed

- **`App.Formulas` is read past comments** (`check-canvas-format.mjs` `stripFxComments`). A `//`
  comment glued itself to the next statement, so the layout constants after it - and every constant
  derived from them - never evaluated: a 33-screen app reported "0 measured, 225 not measurable"
  and no findings. `check-canvas-overlap.mjs` uses the same reader and had resolved nothing ("0
  errors"); it now reports the real overlaps. Self-tests in both checks put a comment before the
  layout formula.
- **Vertical fit is measured** (`text-cut-vertically`). Size is points (px = Size x 4/3) and a
  rendered line is about 1.15 x px, calibrated in a published player; a box shorter than one line is
  an error, and wrapped lines are counted the same way. One line of Size 13 needs a Height of about
  17.
- **`canvas-browser.mjs` clipcheck reports text cut vertically**: it measures the rendered text
  against the box that clips it and reports `text cut Npx top+bottom`. Centred overflow of less
  than a line at each edge was never reported; in one published app the new check found 14 cut
  labels.
- **`second-tab` never closes the held Studio tab.** Closing it before the save lost the push while
  Save printed SAVE LANDED; `close-studio` closes the older tabs after publish. MISSING from
  `--expect` and `studio-has` is now labelled as not proof of absence (the tree is virtualised).
- **`save` compares the "Saved: <time>" stamp with the time it clicked** and reports UNPROVEN
  (exit 7) when the stamp is older: it had printed SAVE LANDED for a stamp 12 minutes old.
- **Playwright is found in the project.** Run from a plugin cache, the driver now resolves it from
  the working folder and the config's folder (and their subfolders' `node_modules`, such as
  `portal/`) before giving up, and names where it looked.
- **A click-to-dismiss scrim is still a modal backdrop** (`check-canvas-overlap.mjs`). A full-screen
  rectangle with its own `OnSelect` counted as a control, so every dialog control over it and every
  page control under it was reported: 259 false errors in one app. The dialog's own content on its
  backdrop is exempt too.
- **`check-pa-yaml.mjs` no longer fails full-line comments between controls.** Section banners at
  the control indent compiled with 0 errors on a 33-screen app, and the rule failed 30 of its 32
  files. It now flags what breaks: a `#` line inside a formula (block scalar), which is formula text,
  and ` #` inside a single-line value, which starts a YAML comment and cuts the formula.

### Added

- **`one-line-box-wraps`**: a one-line box holding data that can exceed its width, with `Wrap` on
  and no tooltip, is an error - the wrapped text is cut at both ends. The remedy is `Wrap: =false`
  plus a `Tooltip` reading the same columns, which `text-overflow` now also accepts as remedy (a);
  `Wrap: =false` without a tooltip is still flagged.
- **A vacuous run is not a pass.** `check-canvas-format.mjs` warns loudly when under half of the
  data-bound text controls were measured and exits 2 when none were; `check-canvas-overlap.mjs`
  warns when under half of the drawn controls resolved.
- **Text over a clickable shape** is `covers-control` (the label takes the click); text on a
  non-clickable card or row background (a shape whose only `OnSelect` is `Select(Parent)`) and a
  caption with its own `OnSelect` are exempt.
- **References:** "Text that fits vertically" (`canvas-layout.md` section 2: the measured numbers,
  one-line cells, titles that show data, prose at the design width, the walk's vertical clip check);
  the held tab and the save stamp (`canvas-shipping.md` section 4); Power Fx traps - two queued
  `Select()`s, `Blank <> 0` after a `Sum` of nothing, `%` in a format string, and the width of a
  screen that grows past the window (`power-fx-and-pa-yaml.md` section 8); the new rules in
  `rules-and-scope.md`.

- `canvas-browser.mjs` finds the repo root by its `.git` folder, so a config two folders down (`scripts/canvas/app.json`) no longer makes the review gate look for `docs/` in the wrong place.
- `canvas-mcp.py`: `CANVAS_MCP_VERSION` pins the authoring server. A version listed on NuGet before its platform package fails to start under "latest".

## [0.26.0] - 2026-10-06

Lessons from building a per-person visibility model across a canvas app and a Power Pages site,
analysed before release: each entry was checked against what the skill already said, and only the
proved, general ones are folded in. Three were already covered, one could not be made a reliable
check, and one cause is not yet proved and stays out.

### Added

- **The plugin runs the `.pa.yaml` compile-killer check itself** (`check-pa-yaml.mjs --plugin`,
  PostToolUse on file writes) wherever the session's folder has no project harness copy. A session
  opened at a parent of several projects loaded no project hooks, so a colon-space fault the check
  knows went to a compile. Where the harness copy exists, the plugin's copy stands down. Self-test
  covers both.
- **Power Pages: several relationships decide visibility** (`power-pages.md` section 11). One scope
  web template with outer link-entities and an OR filter by alias, included by every page; no person
  found means the narrowest view; writes re-check the same rule in server logic; probe every path and
  every revocation.
- **Power Pages: server logic reads are cached** (section 6, measured, replacing "not documented"): a
  share revoked in the back-office app still passed a server-side check for over two minutes. Reads
  that decide access or gate a write carry an always-true condition that changes every second.
- **Power Pages: outer link-entity aliases are absent when there is no related row** (section 5): a
  key joined from one rendered "-1015".
- **Power Pages: tell "not uploaded" from "cached"** for a CSS web file by fetching it with
  `cache: 'reload'` (section 9).
- **Power Pages: changing the site address and renaming the site record** (section 15).
- **Canvas: a clean compile can still crash Studio on push** (`canvas-shipping.md` section 4): check
  the editor is alive after each push, and bisect from the committed source to the file to the
  control, reloading after each crash.
- **Canvas: a data source added in Studio is kept without a Save; renaming an app needs real
  keystrokes** (section 1).
- **Dataverse Web API: the lookup form of the missing `@odata.type` error** ("Invalid property
  'Targets'", `dataverse-web-api.md` section 7).

### Not folded in

- A button-caption fit check in `check-canvas-format.mjs` was built and withdrawn: across five apps,
  a caption that wrapped needed 1.35 times the room and captions that render on one line needed up to
  1.30, so no threshold separates them without false findings. Measuring in the player stays the
  test.

## [0.25.1] - 2026-10-06

## [0.25.1] - 2026-10-06

### Fixed

- **`audit-pages-permissions.py` reads server logic.** A site that calls its server logic
  (`/_api/serverlogics/<name>`) was reported as using a table named `serverlogic` with no permission
  and the Web API off (two false CRITICALs), and the tables the server logic writes were reported as
  "create granted but unused". The endpoint is no longer read as a table, and the
  `Server.Connector.Dataverse` calls in `server-logic/*.js` now count as uses that need table privileges
  but no `Webapi/<table>/enabled`. Self-test cases added for both.

## [0.25.0] - 2026-10-06

An audit of every rule against the surface it serves. 0.24 added Power Pages rules to a gate that
also served canvas apps and reports, and the question was which rules belong where. The audit found
the rules were right but their reach was not: the 30/40 critique floor (measured on three sites)
applied to canvas apps and reports too; the run checks fired in folders that are not Power Platform
projects; a Fabric folder without a report escaped the token rule; the project harness ran an older
design gate than the plugin; and the flow-lint "hard gate" (non-negotiable 8) could be passed by a
plain `pac solution import`, by `deploy-flows.py` on a machine without Node.js, or by `--skip-lint`.

### Added

- **`references/rules-and-scope.md`**: every rule, hook and script check by surface (platform-wide,
  canvas, Power Pages, Dataverse and model-driven, Power Automate, Power BI and Fabric), how each is
  enforced (hook, script check or instruction), the evidence for it, the four criteria an instruction
  must meet to become a hook, and the known gaps.
- **Rule C, before tools**: `pac solution import` is refused while the folder holds flows and no clean
  `lint-flows.mjs` run over all of them, newer than the newest flow, is recorded.
- **`lint-flows.mjs` records each run** in `.ship-work/flow-lint.json` (`{at, clean, count, paths}`;
  `--work-dir` moves it). Self-test case added.

### Changed

- **Every gate message names its surface**: `[Canvas]`, `[Power Pages]`, `[Power BI]`, `[Dataverse]`,
  `[Power Automate]`, or `[All builds; most often Fabric]`.
- **The critique floor applies to Power Pages only.** A canvas app or report records its score with no
  floor until a measured build gives one.
- **The run checks (R1 to R3) are silent outside Power Platform projects** (no surface, no
  `.ship-work`, no `canvas-app.json`).
- **The token rule covers a `fabric/` folder with no report.** A Dataverse-only or model-driven
  solution gets no build gate.
- **The harness applies the plugin's build gate.** `audit-stop.mjs` calls `plugin-gate.mjs`
  `evaluate` (copied by `setup-harness.mjs`), so a harnessed project gets the same rules once;
  `lib.mjs designGate` is removed. Re-run `setup-harness.mjs` in harnessed projects.
- **`deploy-flows.py` refuses** a live run when Node.js is missing, when the lint read nothing (exit
  2 was taken as a pass), or when `--skip-lint` is given; `--skip-lint` remains for the offline
  fixtures.
- `hooks.json` description rewritten (it said the gate was silent without canvas source or a report,
  which stopped being true when sites were added).
- 18 new scope cases in the plugin gate's self-test (93 in all); the harness audit's self-test now
  covers the build gate across canvas, report and Fabric folders.

## [0.24.0] - 2026-10-06

Three measured Power Pages builds (0.21, 0.22, 0.23.1) each passed 30 of 30 blind checks with the same
design score, 23 of 25. What separated them was what the checklist does not catch: a menu marking the
wrong page, a focus ring at 1.2:1, double writes, columns left empty, Global read one setting away from
exposure, and design critiques of 30, 29 and 25 out of 40. All three hit the same go-live blocker
(naming people without a licence), and tool calls rose from 220 to 295 while quality stayed level. The
third build's own reviewer found the one serious defect (a name retyped on the profile page was stamped
on comments), but its critique was never scored and the stop gate did not cover sites.

### Added

- **`site-walk.mjs` checks what blind reviews kept finding**, on every page at every width:
  `SW-NAV-CURRENT` (the menu marks another page as current, or marks some pages and not others) and
  `SW-FOCUS` (no focus indicator of 2 px or more at 3:1; read after the ring's transition). Steps
  `pressTwice` (a double press) and api `repeat` (the same request N times at once) prove one press makes
  one write with a `confirm` count; `confirm` `filled` fails `SW-FILLED` on columns the site must set.
  Run against the three measured sites, the focus check agreed with the evaluators (1.2:1 on one) and
  raised nothing on the others once transitions were awaited.
- **`site-walk.mjs ship --site <folder> --scenario <file>`**: permission audit, `pac pages upload`,
  Clear config and Clear cache, then the walk, in one call.
- **`audit-pages-permissions.py` `GLOBAL-READ-UNGUARDED`**: Global read on a table whose Web API is off
  only by default. All three measured sites had it; set `Webapi/<table>/enabled` = false explicitly.
- **The reviewer's list for sites** (`power-pages.md` section 8, `reviewer-prompt.md`): identity and the
  profile page, permission scope, the Web API per table, refusals and double writes, audit warnings.
- **Steps for the administrator** in `pages-decisions.md`: the Entra app registration and OpenID Connect
  provider, so identity is settled before the build.

### Changed

- **The plugin's stop gate covers Power Pages builds** (a folder with `website.yml`): DESIGN.md, a design
  critique naming its screenshots with a score of 30/40 or more (or "Below 30 accepted:" and a reason),
  and a review covering the five topics. Measured: the third build would have been held for both.
- **Design rules** (`power-pages.md` section 9): the current-page marker computed per page because the
  header template is cached; one colour for the main action; long lists paged or filtered; the critique
  floor. Section 11 and 19: the explicit Web API guard on Global-read tables. Section 17: identity first.

## [0.23.1] - 2026-10-05

### Changed

- **The site's own sign-in consent is an up-front decision** (`power-pages.md` section 17 and
  `assets/templates/pages-decisions.md`), so an unattended build has the say-so that
  `site-walk.mjs signin --accept-site-consent` needs before it reaches the consent page.

## [0.23.0] - 2026-10-05

The second measured Power Pages build (0.22) matched the first: 30 of 30 blind checks, design 23 of
25, no person needed, and all 65 of its checks run through the bundled walker. It lost 30 of its 96
minutes waiting for a person to accept the site's own sign-in consent, the seed gate asked it to
re-seed data it never had, and it wrote its own phone-overflow probe. The design critique of both
builds found the same small faults. This release closes each.

### Added

- **`site-walk.mjs signin --accept-site-consent "<site name>"`**: when nobody is present and the
  person agreed up front, accepts the site's own sign-in consent: only the `Portals-<site>` app, only
  sign-in and profile, never on behalf of the organisation. Another app, wider permissions or an
  administrator approval stays for a person. Self-tested on consent-page text.
- **Spill and cover checks on every page at every width**: `SW-OVERFLOW` (text that spills out of its
  box past the viewport or into the next element; scrollers, clips and ellipsis are skipped) and
  `SW-COVERED` (a fixed or sticky bar over a control scrolled into view the way the keyboard does it;
  a styled radio is checked by its label). `layoutChecks: false` and `layoutIgnore` per scenario. Run
  against both measured sites: it found the second site's sticky bar over the request options, the
  blind evaluator's medium defect, and nothing on the first.

### Changed

- **Seed gate (R3) for builds with no seed**: a build with no seed file (a Power Pages site over
  existing tables) is asked for `docs/test-rows.md` written after the last write walk, not for a
  re-seed.
- **The unattended stop check** names the site consent among the no-person paths.
- **`power-pages.md`**: the consent step for unattended runs (section 4); spill and cover in the phone
  checks (section 7); a sticky submit bar needs `scroll-padding-bottom` (section 9 rule 6); filter
  chips on a phone must show there are more, and one press makes one write (rule 11).

## [0.22.0] - 2026-10-05

The first measured Power Pages build with this skill passed 30 of 30 blind checks with a design score
of 23 of 25, in 85 minutes with no person needed. It wrote its own walk script because `site-walk.mjs`
could not confirm writes, and it handed back one go-live blocker: people who are not Dataverse users
could not be named on a comment or request. This release closes both and writes down what the build
learned.

### Added

- **`site-walk.mjs` confirms writes in Dataverse**: `confirm` blocks read rows back over the Web API
  after the steps and fail (`SW-CONFIRM`) unless they hold the expected values and changed during the
  run; a writing scenario without `confirm` and `restore` is refused (exit 2). `capture` carries a value
  (a new key from the page, an id from `/_api`) into later steps through `{{name}}`, with `{{runId}}` and
  `{{today+N}}` built in. `expectWithin` retries a cached page until a timeout and records how long it
  took (`SW-STALE` past it). Writes are logged to `.ship-work/writes.json`, so the seed gate sees site
  walks. Options `--token-cmd` and `--work-dir`.
- **Power Pages go-live decisions** (`power-pages.md` section 17, `assets/templates/pages-decisions.md`):
  audience and visibility (a Private site admits a limited number of named people; a whole organisation
  needs Public with every page restricted to signed-in accounts), the identity source, licence, access
  without invitation emails, and freshness, settled in the first batch with a recommendation for each.
- **Name and email for people who are not Dataverse users** (section 18): the Entra ID provider
  configured as OpenID Connect with claims mapping (an app registration only a person can create), asking
  once for a display name with email from a trusted claim, and `systemuser` as one source among these. A
  write the site cannot attribute is refused and reported as a go-live blocker.
- **The write path that held every refusal** (section 19): Web API off on every table, Liquid reads
  with the visibility filter and a re-check on the detail page, one server logic endpoint that sets
  identity and fields itself, Read/Create/Append/Append To only, and protection against a double press.

### Changed

- **The cache** (section 6): a change made outside the site reaches it within Microsoft's documented
  15-minute window, which cannot be shortened; writes through the site clear their table's cache at once.
  Measure it with `expectWithin` rather than promise "immediately".
- **Design rules for portals** (section 9, rule 11): confirm every write where the person is looking,
  rows that open something look clickable, status chips of equal weight, no silent defaults, errors that
  name their field, and the platform's private-site strip reconciled with the brand header.
- **Liquid traps** (section 5): `replace` treats its pattern as a regular expression (escape `[`), and
  search input needs `[`, `%` and `_` escaped for a FetchXML `like`.

## [0.21.0] - 2026-10-05

Power Pages becomes a measured area, the speed lessons from the last canvas build are enforced, and
the 0.9 stabilise work starts. The backlog to 1.0 is now one table kept in step across the roadmap,
the README and the documentation front page.

### Added

- **`site-walk.mjs`**: walks a live Power Pages site as a signed-in person at 1440 and 390 px. It
  performs the steps, checks for sideways scroll on every page and captures page-only screenshots. It
  proves refusals from inside the signed-in page with the site's anti-forgery token (a hidden row by id
  or filter, another person's row, PATCH, DELETE, a forbidden create) and checks that nothing shows
  signed out. The self-test has a logic half and a browser half against a local fixture site; CI runs
  both. `validate-skills` passes `--logic-only` to any script that offers it.
- **Power Pages reference, sections 10 to 16** (`power-pages.md`):
  - classic site or code site, and how each deploys;
  - rows only some people may see: table permissions cannot filter by a column value, and any table
    with the Web API on and Global read exposes every row through `/_api`; the options are Custom
    access, server logic with the Web API off, or Liquid with a re-check on the detail page;
  - "my records" through a lookup to contact, with the requester filled on the server;
  - Web API site settings, the token and the refusal codes;
  - Private-site access lists and the trial;
  - creating, activating, changing visibility and deleting a site through the Power Platform API with
    an Az.Accounts token (no Azure CLI);
  - teardown order.

  Statements not yet tried in a tenant are marked "confirm in your tenant".
- **`audit-pages-permissions.py`**: `WEBAPI-GLOBAL-READ` (Web API on and a role reads the table with
  Global scope) and `WEBAPI-WILDCARD-WRITE` (a `*` allow-list on a table a role may write).
- **`fabric.py teardown-plan`**: a read-only deletion order for a folder: Dataflows before their
  lakehouse, SQL endpoints with their lakehouse (a separate delete returns 404), and the portal as the
  fallback when the API refuses a Dataflow. `reporting.md` makes teardown an owner step in that order.
- **`references/interfaces.md`**: every script's options, exit codes and finding codes in one table,
  with upgrade notes (the 0.9 interface freeze candidate).
- **Self-tests for `check-standards`, `preflight`, `lib.mjs` and `inspect-artifact.py`**: CI now runs a
  self-test for every bundled script.
- **The backlog to 1.0** in `ROADMAP.md`, copied into the README and `docs/index.html` (now a front
  page rather than a redirect) by `scripts/sync-backlog.mjs`; CI fails when the copies differ.

### Changed

- **`canvas-browser.mjs create` proves its tables**: it reopens the saved app, reads the Data pane,
  re-adds a dropped table once, and fails (exit 4) naming it. A build lost 14 minutes to an app whose
  tables had silently dropped. `--no-verify-sources` skips the check.
- **No single-issue publishes after the fix batch**: once a publish has shipped with the design
  critique and the reviewer's findings present, `publish` refuses (exit 10) until a new batch is
  declared with `--batch "<what>"`, or `--unreviewed "<reason>"` overrides.
- **The design helper has a 20-minute cap** (`orchestration.md`); `plugin-gate.mjs` reports once when
  the prototype is still missing past it. It ran 42 minutes in the last build.
- **A check that examined nothing is never a pass**: `seed-data.py check` with no rows,
  `reconcile-report.py` with no checks, and `inspect-artifact.py` on an empty solution now exit 2.
- `preflight.mjs` names the branch in a repository with no commits; `tested-versions.json` records the
  versions this release was checked with.

## [0.20.2] - 2026-10-05

Test G (0.20.1) fixed the Studio churn (5 publishes against 21, no blank tabs, no stalled dialog) but
not the time (112 agent minutes) or the hand-back (32 of 35). The lead spent 36 minutes waiting on
helpers in loops, the reviewer started late and took 25 minutes re-running every write path, its
finding forced a second fix batch, the report was refreshed four times at the end by two agents, and
walks run after the seed restore returned seeded loans while the hand-back said the seed held. Each
fix below is enforced by a hook, the driver or a check, or ships as a working template.

### Added

- **Seed gate** (`plugin-gate.mjs`, Stop run check R3, applies with or without the project harness):
  the hand-back is held while a walk wrote production data after the last clean seed check, or the
  last check found drift. `seed-data.py check` records its result in `.ship-work/seed-check.json`;
  `seed --update --apply` re-checks by itself; walks with writes log to `.ship-work/writes.json`.
  6 self-test cases.
- **One fix batch, enforced:** `canvas-browser.mjs publish` refuses a third publish until
  `docs/design-critique.md` and `docs/review/findings.json` exist. `--unreviewed "<reason>"`
  overrides, and the reason is recorded in the publish log. 5 self-test cases.
- **Sideways scroll is measured after every resize:** a walk's `viewport` step fails when the page is
  wider than the window. Run against the previous build's live app, it found 597 px of content in a
  390 px window that its own walks had passed.
- **Phone-width rule** (`check-canvas-format.mjs`, rule 7): an app with an `App.Width <` breakpoint
  needs `App.MinScreenWidth` at 400 or less. 4 self-test cases. `canvas-layout.md`, "Phone width".
- `walk --skip-writes`: a read-only pass over the same scenarios, for the reviewer.
- **Walks can run side by side:** when the browser profile is held (another walk, a held Studio),
  `walk`, `play` and `check` run on a temporary copy taken from a snapshot the last walk left (the
  live cookie store is locked while a browser runs), and remove it afterwards. Tested with two
  concurrent walks on a live app. 2 self-test cases.
- **Fabric templates from two builds' discoveries:** `environment/` (Spark runtime 1.3; the workspace
  default 1.1 was retired) with `fabric.py` binding notebooks to it (`"environment"`), and
  `dataflow-bronze-webapi/` for environments whose TDS endpoint lists no tables. Each cost a measured
  reporting lane about fifteen minutes.

### Changed

- **The finish runs beside the lead, not after it** (`orchestration.md`, a timeline to 65 minutes):
  critique, reviewer and the lead's walks start together straight after the first publish; the
  reviewer is read-only with a fifteen-minute budget; one fix batch when both are back; the seed
  restored last; the final refresh in the background while the hand-back is written.
- The design helper ends by writing `design/app-formulas.txt` (the App tokens and
  `MinScreenWidth`), and every screen goes to a helper in one message.
- Write walks work on rows they create, never on seeded loans.
- `reporting.md`: `COUNTROWS(...) + 0`, averages that leave out rows without a duration, one owner
  for the refresh.

## [0.20.1] - 2026-10-04

Test F (0.20.0, impeccable, no DOD) was the first build to meet all 35 acceptance rows, with the best
design of six and nothing asked of the person. It still took 107 agent minutes and $41, against 63
minutes and $24 for Microsoft's plugins. Most of that went on Studio churn, not on the work: 29 Studio
opens, 27 saves, 21 publishes, 13 second tabs left open, 81 walk calls and 472 single shell calls. It
also stalled on Studio's "Accept Coauthoring preview terms?" dialog with three Studio tabs open. Each
fix here is enforced by the driver or a hook, not left to the guidance.

### Added

- **Budget hook** (`plugin-gate.mjs --post`, PostToolUse on Bash and PowerShell). In a Power Platform
  build it reports the shell-call count every 40 calls, with the batched tools to use, and the elapsed
  time at 45, 60, 90 and 120 minutes against the one-hour budget. It never blocks. 8 self-test cases.
- **One walk call for every scenario:** `canvas-browser.mjs walk <a.json> <b.json> ...` or
  `walk <folder>`, ending with a one-line-per-scenario summary.

### Changed

- **The driver keeps the browser tidy without being asked:**
  - Blank tabs are closed after every command.
  - `second-tab` leaves and closes the older Studio tab once the new one is in edit mode.
- **Studio's Coauthoring terms dialog is a known step.** The driver accepts it, because Coauthoring is
  what the authoring server needs. `"acceptCoauthoringTerms": false` in `scripts/canvas-app.json` makes
  it stop and report instead. The setting is in the example config, and the decision is listed with the
  up-front decisions.
- **Publish once per batch:**
  - `publish` refuses when the canvas source has not changed since the last publish. `--again`
    overrides.
  - Each publish is recorded in the work folder, and a note appears after the fourth.
- **Orchestration:**
  - Fix rounds cover high and medium findings in one batch; low findings are listed.
  - The format check and the clip sweep run before the first ship.
  - Never open Studio tabs from your own scripts.
- Driver self-test: 7 new cases (publish guard, terms selector, auto-tidy scope).

## [0.20.0] - 2026-10-04

Test E, the fifth measured build of one brief, was the first in which every design and review step
ran: the order gates worked. It had the best design of the five (blind 20/25, impeccable critique
30/40), and the person rated it the best. But it took 291 agent minutes and about $82, against 63
minutes and $24 for Microsoft's plugins, and it stopped three times to ask questions it had already
answered. Nearly all of the extra time went to an uncapped DOD plan: 12 review rounds and 20
amendments, with the plan still changing through the build. The other losses were a turn ended with
the walk batch running in the background (twice), an Approvals action swapped for an Outlook email,
and an audit that re-read 44 findings in the skill's own copied tools at every stop. This release
keeps what made E's design best and removes what made it slow.

### Added

- **Run checks in the plugin's Stop gate**, read from the session transcript. They apply to every
  project, harness or not:
  - *Background work still running.* A command started in the background whose completion has not
    arrived blocks the stop. `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0` covers helper agents only, and a
    headless session ends, killing the work, when the turn ends.
  - *No person present.* In a headless run (entrypoint `sdk-*`, or `"unattended": true` in
    `scripts/canvas-app.json`), a last message that asks the person something blocks the stop. The
    agent takes its recommendation, records it and carries on.
  - Replayed against Test E's real transcript, the checks catch all three stops on questions and the
    stop with walks running, and none of the five builds' final hand-backs.
  - 47 self-test cases.
- **Vendored copies are skipped by the audit.** `setup-harness.mjs` records each copied tool and hook
  with its hash in `.claude/hooks/vendored.json`. The end-of-turn audit skips a copy while it still
  matches, and skips generated files listed in `auditIgnore` (default: the dod index).

### Changed

- **DOD is opt-in and capped.** The acceptance contract is the plan. The plugin no longer demands a
  DOD plan when dod is installed, though one still counts as the plan.
  - Use DOD when the person asks for it, or for a multi-week feature with a person present.
  - When used: two review rounds at most, the plan frozen at build start, advisories after READY to
    the Log, and items pointed at bundled checks.
  - Findings and suggestions were sent to dod-skill (issues 15 and 16).
- **Design and schema at the same time.** A design helper runs impeccable (init, the HTML prototype,
  one critique, one fix batch) while the lead deploys the schema, seeds the data and creates the
  connections. Flows and reporting start after the schema; canvas starts after the design.
- **A time budget.** About an hour of agent time for a five-screen app, two flows and a medallion,
  with each phase given its own allowance.
- **Walks run in the foreground**, or inside a helper. Never as a background shell command.
- **Hands-off, completed:**
  - Approvals allows one connection per user per environment. Bind this build's own reference to the
    owner's existing connection without asking, and never swap the action for an Outlook email.
  - Answer the approvals your own `[TEST]` rows raise, in the signed-in browser, one approve and one
    reject.
  - Create the Fabric Dataflow connection in the signed-in browser profile, not by asking the person.
- **Report screenshots show the report canvas only.** Never the Power BI header, which shows the
  person's photo and the organisation's logo, or the workspace rail. The same rule is in the
  reviewer prompt.
- **More reviewer checks:** two date formats on one screen, another product's nouns in copy, blank
  gaps, a phone list scrolling inside a short box, and a stale report. The report is refreshed last.

## [0.19.2] - 2026-10-04

The 0.19.1 Stop gate produced a report, not compliance: in a live test the agent listed the missing
design and planning steps in its summary and ended. A gate at the end arrives when the work is
already done in the wrong order. This release gates the order of work as it happens.

### Added

- **Order gates before tools** (`plugin-gate.mjs --pre`, PreToolUse on Write, Edit, MultiEdit, Bash
  and PowerShell, in `hooks/hooks.json`):
  - *Design before screens.* A new app's screen `.pa.yaml` (not `App.pa.yaml` or `_EditorState`) is
    refused, by a file tool or a shell write, until `DESIGN.md` and `design/prototype.html` exist;
    the denial tells the agent to invoke impeccable. An established app (three or more screens) is
    not held up, so maintenance work elsewhere is unaffected.
  - *Plan before schema.* `deploy-tables.py` (not `--plan`) is refused until the DOD plan exists
    when dod is installed, otherwise until `docs/acceptance-contract.md` is filled in (the bare
    template does not count).
- Live test, headless, with only the brief "write the Loans list screen": the screen write was
  denied, and the agent then invoked dod (plan), impeccable (PRODUCT.md, prototype, DESIGN.md),
  wrote the screen from the prototype and recorded a design critique, in that order.

### Changed

- The Stop gate blocks up to three times per session (counted per session id in the temp folder)
  instead of once, then lets the stop through with the gaps on stderr, so it cannot trap a session.
  Its reason now says to carry out the steps, not to list them.
- Shell writes are judged by their target: a read such as `cat Src/*.pa.yaml 2>/dev/null` (denied in
  the first live run) passes; a redirect into a screen file or a write command naming one does not.
- SKILL.md "Start here" and the README hooks section describe the plugin gates.
- 39 self-test cases for the gate (was 17), in CI.

## [0.19.1] - 2026-10-04

Test D (the fourth measured build) followed the brief and skipped every design and planning step
the skill asked for: no impeccable, no HTML prototype, no DOD plan, no independent reviewer, and the
project-level gates never ran because the harness is installed only when a person agrees. Writing
it down was not enough; this release enforces it from the plugin.

### Added

- **Plugin-level build gate** (`hooks/hooks.json`, `scripts/hooks/plugin-gate.mjs`): runs whenever
  the plugin is enabled, with no project harness. Silent in any folder without canvas source or a
  Power BI report; never loops; stands aside when the project harness's own gate is installed;
  `"pluginGate": false` turns it off. It blocks the hand-back once, listing every missing step:
  DESIGN.md (invoke impeccable `init`), `design/prototype.html`, the screenshot critique once an app
  is packed, the dod plan when dod is installed, the independent reviewer's `docs/review.md` once
  shipped, and any access token written to a file or shared storage. 17 self-test cases, in CI;
  run read-only against the Test D build it flagged every skipped step and the token hand-off.
- **"Start here" at the top of SKILL.md**: plan, design, harness, lanes, prove - in that order,
  as actions.

### Changed

- The harness is installed with its defaults when no person is present, instead of being skipped.
- `orchestration.md`: never end a turn while helpers run (a headless run is terminated 600 s after
  the lead's turn ends with work still running, which cut a build off mid-task); start the lanes and
  the screen helpers each in one message. The harness sets `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0`
  as a backstop. Compacting stays at 40%: the build that used it re-read no more context than
  Microsoft's plugins and was the cheapest of four.
- `reporting.md`: never hand a token to Fabric through a file or lakehouse (a build staged the
  owner's Dataverse token in a lakehouse file for a notebook).
- `canvas-controls-and-patterns.md` section 1: a Radio group needs the height of all its options
  (a clipped group passed a build's own 390 px sweep).

## [0.19.0] - 2026-10-04

Quality first: the design is settled in HTML with impeccable before any screen is built, the product
is critiqued again from screenshots after the ship, the build is planned with DOD when it is
installed, and an independent reviewer checks it before the hand-back. Cost savings that do not
touch quality: one call for every static check.

### Added

- **Design lane first, in HTML** (`project-setup.md` section 3, `orchestration.md` section 1):
  impeccable `init` (the agent creates the theme when none is given), then `design/prototype.html`
  with every screen at 1440 and 390 px, every state (empty, loading, error, saved) and a report mock,
  critiqued with impeccable's detector and browser check and fixed once; only then do the screen
  helpers start, each with its frame and the tokens. A table turns impeccable's web practice into
  canvas terms. Template `assets/templates/design-prototype.html` (token-driven, no fixed palette).
- **Critique of the real product from screenshots**: `assets/templates/screenshot-walk.json` captures
  every published screen at both widths (and fails on clipped text); impeccable critiques them
  (declared degraded where its detector cannot run on canvas) into `docs/design-critique.md`, which
  the 0.18.2 design gate checks. Email captures are the single open message, never the mailbox.
- **Planning with DOD** when installed: `dod plan --autonomous` first, its question batch as the one
  up-front decision list, `contract-to-walk.mjs --from-dod <plan.md>` to turn its items into walks,
  `dod close` with the prediction rate in the hand-back.
- **Independent reviewer** before the fix batch (`orchestration.md` section 7,
  `assets/templates/reviewer-prompt.md`): a fresh helper walks the contract on the published app and
  in Dataverse, runs `seed-data.py check` and reads the design record; findings only.
- `check-all.mjs`: every static check (pa-yaml, format with build-stamp-visible, overlap, flow lint,
  offline drift, seed) in one call, one compact table, at most `--max` findings per failing check.
  Installed by the harness; CI runs its self-test.
- `seed-data.py check` (read-only, exit 1 on drift); `fabric.py prove-refresh` (change one of this
  build's rows, refresh from Fabric alone, check the report followed, restore).
- `canvas-controls-and-patterns.md` section 15: a pending request reserves the item; a typed date the
  picker cannot read gets a format message, not "required"; gating rules are walk-tested.

### Fixed

- `check-canvas-format.mjs` exits 1 when it finds an error (a visible build stamp) even on a screen
  with no data-bound text, instead of 2 ("nothing examined").

## [0.18.2] - 2026-10-04

Hardening from Test C (the third measured build of one brief): the rules that guidance alone did not
enforce become gates, and the connection command gets the two fixes the build needed.

### Added

- **Design gate** in the end-of-turn hook (`audit-stop.mjs`): a project with canvas source or a
  Power BI report must have a `DESIGN.md` (impeccable `init`, or written by hand when the person
  declined impeccable, saying so) before the turn can end, and a `docs/design-critique.md` naming
  the screenshots and the score once an app package has been built. `"designGate": false` in
  `standards.config.json` turns it off. A build whose guidance called impeccable "required" skipped
  it entirely. `audit-stop.mjs --selftest`, run in CI.
- **`build-stamp-visible`** in `check-canvas-format.mjs` (error): a control showing the build-stamp
  variable must be hidden or gated by a role, admin, support or debug flag; a layout condition
  such as `Visible: =!lyPhone` is not a gate. A measured build shipped exactly that.
- **Compact at 40%**: `setup-harness.mjs` writes `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE=40` into the
  project's `.claude/settings.json` (never overwriting a value the project set), and
  `orchestration.md` section 4 adds the practice that makes it safe: state in `docs/STATE.md` at each
  lane boundary, restored by the pre-flight hook after compaction; compact between lanes; the
  strongest model for building and judging, a smaller one only for read-only errands; narrow reads.

### Fixed

- `canvas-browser.mjs connection` picks the configured account on "Pick an account" by its visible
  text when the attribute selector does not match, and confirms the consent code over the API when
  the consent page alone leaves the connection Unauthenticated (Dataverse and Outlook needed this).

### Changed

- `reporting.md` section 4: the refresh runs in Fabric, or it is not a refresh. A build landed
  Dataverse rows as files from a local script, and the pipeline then served stale data after the
  tests. Prove it by changing one row and refreshing from Fabric alone.
- `orchestration.md`: the design step is a lane run first by the lead; seed data is re-applied after
  the last walk (a build left two seed rows changed and failed its own data check).
- `tooling-and-auth.md`: "one Approvals connection per person" is untested in either direction; try
  before claiming.

## [0.18.1] - 2026-10-04

### Added

- `canvas-browser.mjs connection`: the agent creates this build's own signed-in connections instead
  of asking the person. It refuses unless the token's account is the config's `login` and the
  environment's Dataverse URL is the config's `environmentUrl`; creates the connection over the
  API; for an OAuth connector (Dataverse, Outlook, Teams) completes consent in the driver's
  signed-in profile (measured silent with a Windows-signed-in Edge: reaching the consent service's
  confirm step sets it Connected); reuses this build's connection by name; reads back Connected.
  Plan unless `--apply`; `--json` prints the id for the flows manifest.
- `login` and `connectionPrefix` in `assets/canvas-app.example.json`; two consent anchors in
  `assets/selectors.json`.

### Changed

- 0.18.0 told the agent to use its own connections but gave it no way to make one, so a measured
  build stopped and asked the person. `tooling-and-auth.md` section 6 now makes connections the
  agent's job, gives the one permission rule that allows the command, and corrects "one Approvals
  connection per person" (Approvals needs no consent; API-created ones are Connected at once).
  `power-automate.md`, `orchestration.md` and `deploy-flows.py`'s messages point at the command.

## [0.18.0] - 2026-10-04

### Added

- `references/orchestration.md`: how to build a whole solution fast and cheaply. Schema and sample
  data first, then the canvas app, flows and reporting in parallel helper agents (one helper per
  screen), a lane contract with one owner per shared lock (Studio session, import, model refresh),
  the lead running the acceptance walks, cost discipline (small lead context, batched checks, bundled
  tools before new ones, no driver patching mid-build), a hands-off person (decisions only, this
  build's own connections), browser hygiene, and a single verify-fix-confirm round. Drawn from a
  measured comparison where a single-thread build took 1.6 times as long and re-read twice the
  context of a build that delegated screens.
- `canvas-browser.mjs`: `tabs` (list the held browser's tabs), `tidy` (close blank, new-tab and
  crashed tabs; `--all`, `--studio`, `--dry-run`; never the last tab), `second-tab` (open the app's
  edit address in a second tab of the held browser, refuse a new-blank address), `studio-has`
  (are the named controls on the held Studio tab; exit 6 if not), `dirty` (make Save available
  after a push left it disabled).
- Walk steps `viewport: [w, h]` (phone and desktop in one walk), `radio: "<label>"`, and
  `pick: "<option>", from: "<dropdown>"` for the classic DropDown the current player draws as a
  button and a list; the scenario linter checks all three.
- Six UI anchors in `assets/selectors.json` for the new commands.
- Build tools a measured build had to write for itself mid-run, now bundled (plan by default,
  `--apply` to write, offline `--selftest`, Python standard library): `seed-data.py` (sample rows,
  idempotent, cleanup lists unless `--apply`), `deploy-flows.py` (solution flows and this build's
  own connection references; refuses another prefix's connection), `fabric.py` (deploy items into a
  workspace folder, run jobs and wait), `reconcile-report.py` (report figures against Dataverse),
  `pbi-theme.py` (Power BI theme from the app's tokens), and the shared `_ppapi.py`.
- `assets/templates/fabric-medallion/`: bronze dataflow, silver and gold notebooks, refresh
  pipeline, Direct Lake model, a one-card report, reconcile checks and a theme example; plus
  `seed.example.json` and `flows.example.json`.

### Changed

- The impeccable design skill is a **required step**, not a recommendation: `init` before the first
  screen, tokens and the Power BI report theme from its `DESIGN.md`, `critique` on the published
  screens at 1440 and 390 px and on the report (`project-setup.md` section 3). A measured build had
  it installed and never called it, and shipped Power BI's default theme.
- New rules from the defects both measured builds shipped: wrap names at phone width rather than
  truncating them; use the width at desktop; one date format; offer an action only in the state that
  allows it; show "Saving..."; rows open their detail on tap; no build stamp, diagnostics or
  placeholder dates in front of users; remove the leftover `Screen1`; styled email tables; a report
  theme from the design, never the default; this build's own connections.
- `SKILL.md`: ask the person for decisions, never labour; leave the browser tidy; never call a sweep
  clean that did not cover truncation, both widths and every role.
- `save`, `publish` and `keys` act on the newest Studio tab (after a push blanks the first one);
  `close-studio` leaves every Studio tab through Back.

### Fixed

- Leaving the editor picks the frame that holds Back or Leave, not an empty prefetched copy.
- `check-canvas-overlap.mjs` resolves formula-based named values (`App.Formulas`) at the screen size
  being checked instead of only literal numbers.

## [0.17.1] - 2026-10-04

### Fixed

- `canvas-browser.mjs` no longer leaves a row of `about:blank` tabs in the browser it drives. Every
  command opened a new tab beside the blank tab a persistent context starts with, and the browser
  restored earlier runs' tabs on the next launch. Commands now reuse the starting tab, close any
  restored tabs at launch (a restored Studio tab would also compete for the edit lock), and launch
  without session restore or the crash-restore bubble.

## [0.17.0] - 2026-10-04

### Added

- `canvas-browser.mjs create`: the agent creates the canvas app itself instead of asking the person.
  New blank app in the solution, first save (which creates it), app id written to
  `scripts/canvas-app.json`, layout (Responsive or Fixed), Coauthoring on (`--modern` for modern
  controls), tables added by logical name, save, optional publish, then Back or hold Studio for the
  authoring server. Measured end to end in a tenant in about two minutes.
- Seventeen UI anchors for it in `assets/selectors.json` (selftest keeps them in step).

### Fixed

- The driver falls back to Edge when Chrome hands every automated launch to the running Chrome
  ("Opening in existing browser session"); Edge then signed in through the Windows account with no
  prompt.
- The "Welcome to Power Apps Studio" dialog, which blocks every click and returns after each
  refresh, is dismissed (Skip, and "Don't show me this again").
- A failed command exits instead of leaving the browser and its profile held.

### Changed

- `canvas-shipping.md`, `project-setup.md` section 3, `browser-verification.md` sections 3
  and 11, `first-run.md` sections 12 and 13 and `SKILL.md`: creating the app is the browser's
  work, not a human step; Coauthoring is off on a new app and lives under Settings > Updates > New.

## [0.16.0] - 2026-10-04

### Added

- Canvas apps: recommend the third-party impeccable design skill for the look, and use it when it is
  installed - its `init` sets the design (`PRODUCT.md`, `DESIGN.md`), the decisions become
  `theme.json` and the tokens, and its `critique` reviews the published screens at both widths
  (`project-setup.md` section 3, `canvas-layout.md` section 10, `SKILL.md` step 2). Previously
  recommended for Power Pages only.

## [0.15.0] - 2026-10-04

Closes the gaps found comparing this skill with Microsoft's official Power Platform plugins, adds
the development harness as something the agent offers and installs, and removes repeated sign-ins.

### Added

- **The harness, offered at the start of a project.** `scripts/setup-harness.mjs` installs the
  hooks (wired with `$CLAUDE_PROJECT_DIR`), the tools, the config and the continuity documents into
  a project: plan by default, `--apply` to install, idempotent, never overwrites a changed file,
  merges into an existing `settings.json`. `project-setup.md` section 4 (generated screens and owner
  scripts as the two per-project patterns); `SKILL.md` working loop step 1.
- `scripts/canvas-mcp.py`: a direct client for the canvas authoring server - `tools`, `compile`,
  `hold` (refuses unless clean, holds the session until a release file appears), `sync`, `sources`,
  `schema`, `describe`, `a11y`, `checker`, `accounts`. Sends `login_hint`, always releases the
  session and kills the server tree. Tested against the live server (connect without a prompt in 5 s).
- `scripts/check-published-order.py`: control order in the published app against the repo.
- `scripts/dv-token.ps1`: a Dataverse token with one sign-in (rotating cached refresh token);
  measured silent in about a second.
- `scripts/hooks/shared-guard.mjs`: a non-blocking reminder when an edit names a shared table.
- `assets/templates/owner-cleanup.ps1`: the owner-run, list-first, prefix-guarded cleanup script.
- **Update notice:** the harness records the skill version; the pre-flight checks the latest
  release at most once a day and tells the agent to offer the update. README "Updating"; issue
  templates for defects and lessons.
- **No sign-in barriers:** `first-run.md` section 13, every identity (pac, Dataverse, Az, the
  authoring server, the browser, GitHub, MCP servers) signed in once, with its check and the cause
  when prompts come back; permission prompts and standing authorisations.
- **Requirements to verification:** `assets/templates/acceptance-contract.md`,
  `scripts/contract-to-walk.mjs` (coverage findings, walk skeletons with Dataverse confirms) and
  `browser-verification.md` section 18; pairing with Microsoft's canvas planner.
- **Accessibility and contrast:** `check-canvas-format.mjs` gains `no-accessible-name` (a note at
  write time), `low-contrast` (WCAG against the real backdrop at desktop and phone width; unresolved
  counted, never passed) and `literal-text-overflow`; `canvas-layout.md` section 6.
- **Responsive screens:** `canvas-layout.md` section 9, computed geometry (measured) against
  auto-layout containers (a skeleton and ten traps, marked to confirm); theme tokens are section 10.
- **Power Pages security review:** `power-pages.md` section 8 (a release checklist, each item
  measured or from documentation) and `scripts/audit-pages-permissions.py`; the design section is
  now section 9.
- **Flow run diagnosis:** `power-automate.md` section 18 and `scripts/flow-runs.py`, measured on a
  real failed run (the error of an action inside a loop is only on the failing iteration; list the
  side effects before any resubmit).
- **Model-driven apps:** `model-driven-and-docs.md` section 8.
- `SKILL.md` "Alongside Microsoft's official plugins".

### Changed

- `assets/settings.snippet.json` anchors every hook on `$CLAUDE_PROJECT_DIR` (the relative form
  stopped running from a subfolder) and allows the harness's read-only tools.
- `check-canvas-format.mjs` evaluates layout constants written as named formulas, resolved `If`
  conditions, `Mod` and real rounding, so far more geometry is measured; on one app, existing screens
  showed text-fit findings the earlier version could not see (2 of 9 screens now block on edit).
- `canvas-browser.mjs` finds `selectors.json` next to itself when installed into a project.
- The pre-flight hook ends with `process.exitCode`, not `process.exit` (Windows aborted while a
  network handle was closing).

## [0.14.0] - 2026-10-03

### Added

- `power-pages.md` section 8: use a design skill for the design and this reference for the
  platform. Recommends the third-party impeccable skill (install commands for Claude Code and other
  agents, a manual fallback), and how to pair them: `init` for the product and design context, the
  brand pack as input, impeccable owning the look while this reference owns the platform
  constraints, then its critique or polish pass and an independent review. A site that followed
  every platform rule looked like a stock portal until it was redesigned this way.
- ROADMAP: the gaps found comparing this skill with Microsoft's official Power Platform plugins,
  highest value first (working alongside them, requirements to verification, container layout,
  accessibility and contrast checks, Power Pages security review, flow run diagnosis, model-driven
  apps, install and update), and what is out of scope.

### Changed

- README: how this skill relates to Microsoft's plugins, under Limits.

## [0.13.0] - 2026-10-03

### Added

From building a multi-screen evaluation and change-board canvas app over Dataverse:

- `canvas-shipping.md` section 4: a clean push may not mark Studio dirty (no-op edit, then save);
  choose the no-op property with care and compare the downloaded `App.pa.yaml` with the source; a
  push that deletes controls can crash Studio (keep removed controls hidden for one push, watch
  `pageerror`).
- `power-fx-and-pa-yaml.md`: lookup tables built in `OnStart` race the start screen's load (end
  `OnStart` by re-running it); a Yes/No column can fail to read in the player, so derive decisions,
  and derive any flag an external client cannot be trusted to set.
- `canvas-controls-and-patterns.md`: `App.OnError` naming the failing control; a result toast that
  never covers navigation; use the control type Studio writes (`ModernDatePicker`); a
  create-and-select fallback when the new row's id is not returned usefully.
- `browser-verification.md` section 11: Studio's tree search changes what a coordinate click
  selects.

## [0.12.0] - 2026-10-03

### Added

- `power-pages.md` section 8, from redesigning a real site in its organisation's identity: take
  the brand from the brand pack; own the Header and Footer templates and one CSS web file; the
  platform theme's rules on bare paragraphs and headings and how to beat them; CSS web files under
  Home are linked automatically with a version stamp (a second link loads it twice; clear the
  browser cache to judge a change); artwork kept out of git with a prepare script and a designed
  fallback (review screenshots too); phone-first forms (pills, optional sections with a count,
  money inputs, first field on the first screen); echoing answers in the form's own words via a
  Liquid lookup and keeping typed cents; the stage as a track; an independent review of the
  rendered pages, which found six defects two self-review rounds missed.

## [0.11.1] - 2026-10-03

### Changed

- `power-pages.md` section 4: claims mapping on the built-in Entra provider did not fill the
  contact even after a site restart; identify the person by `adx_identity_username` (the Entra
  object id) and resolve name and email in the back-office app. Turn off the profile redirect on a
  site without a profile form (every sign-in otherwise lands on an empty `/profile/`).

## [0.11.0] - 2026-10-03

### Added

- `references/power-pages.md`, from the first Power Pages build: choosing canvas, Pages or
  model-driven by audience and licence (split by audience; no SharePoint mirror to avoid licences);
  the site in git with `pac pages download/upload` and hand-written enhanced-model records (pages,
  table permissions, site settings, web links); two guards on every write (table permissions for
  rows, `Webapi/<table>/fields` for columns); Append AND Append To on both tables of a lookup set
  through the Web API (the documented rule returned 403); process columns kept out of the client;
  identity derived in Liquid; the Private-site gate is not a site sign-in; first-sign-in consent;
  the blank contact and claims mapping (recorded as unverified); Liquid `fetchxml` reads and Web API
  writes with the anti-forgery token; no `for ... else` in Power Pages Liquid (a parse error blanks
  the page); clearing config after an upload; verifying signed out, as the submitter, in Dataverse,
  the refusals, and at phone width.
- `SKILL.md` routes Power Pages tasks to the new reference and names them in the description.

### Changed

- `deploy-tables.py` waits out the org-wide customization lock (429 `0x80071151`) with its own
  budget (20 s x 13): a Power Pages site still provisioning held it for minutes, longer than the
  ordinary 429 backoff. `dataverse-web-api.md` section 6 lists the signature.

## [0.10.1] - 2026-10-03

### Added

- `audits.md` section 7: compare the published control order with the repo, per container. Every
  property matched while a card published on top of its gallery; the page looked empty and the DOM
  still held the gallery's text.
- `canvas-shipping.md` Path B: the push does not reorder controls Studio already has - append new
  controls, rename controls that must move, then run the order check.
- `reporting.md` 1b: carry unfinished work into the next period by two separate moves (back to the
  backlog, then planned into the next period), driven by the change log's Carry-over rows; one direct
  move is classified as unplanned scope removal and can race the history writer.

## [0.10.0] - 2026-10-03

### Added

- `power-fx-and-pa-yaml.md` section 5: a "no parent" (blank-lookup) filter. `IsBlank(Lookup)` inside a
  delegated `Filter` compiled and failed at run time; `IsBlank(Lookup.Id)` compiled with one
  delegation warning that made the whole `Filter` local, so every picker choice read only the first
  500 rows. The pattern that keeps it delegable (narrow only the branch that needs it), reading
  delegation warnings per control, and `_lookup_value eq null` to confirm server-side.
- `canvas-controls-and-patterns.md` section 5: one picker for "All", "None" and real records with
  sentinel ids, and writing blank for both sentinels on save.
- `dataverse.md` section 10: who sprints - a team of one rather than a second owner type, a
  membership table with allocation and dates, project optional on work items, keys that fall back
  to the team and resolve by a global number.
- `reporting.md` section 4, three medallion rules: an untyped row appended to a typed table makes the
  shared columns type `any`, which the lakehouse destination drops (build the row with
  `Value.Type(Base)`); give records with no parent a named "None" member in gold and recompute checks
  with the same mapping; Direct Lake lists "(Blank)" on dimensions with no orphans, so prove the data
  clean in DAX and SQL and hide the member on slicers.
- `audits.md` section 7: compare the published app with the repo as YAML (control/property pairs,
  properties present on both sides, control sets), because Studio drops default-valued properties.
- `browser-verification.md`: reload the player with a cache-busting query string and answer any new
  consent prompt; choosing the option a ComboBox already holds can leave its list open and swallow
  the next click - press Escape.
- `tooling-and-auth.md`: a tool that reads stdin hangs the agent's shell (`< /dev/null`); a single
  query result unrolls, and `+=` on it throws `op_Addition` (wrap in `@()`).
- `reporting.md`: a contents list, like every other reference over 100 lines.

### Changed

- The skill description is in the third person and says what the skill does before when to use it.
- Duplicated guidance consolidated, each topic in one home with pointers from the others (9
  passages): player cache and Studio Preview (`browser-verification.md` section 10), publish
  propagation measurements and declared-versus-present checks (`canvas-shipping.md`,
  `dataverse.md` section 2), Preview error banners, the review workbook and cut-over
  (`data-migration.md`), relationship husks (`dataverse.md` section 9), the security-role summary
  (`security-and-access.md`), gallery row clicks (`canvas-layout.md` section 3), and the PowerShell
  5.1 traps (`tooling-and-auth.md` section 5, one table instead of a table and a list).
- A preview-tool note no longer says "as of the time of writing"; it says to check `--help`.

## [0.9.0] - 2026-10-03

### Added

- `references/reporting.md` section 1b: the change log beside the event table - one row per changed
  field, diffed against the last event by the history flow (trigger concurrency 1), with stage, kind,
  Unplanned, reason and a classification table; "original" columns set once so plan against actual
  is a subtraction; the variance waterfall. Section 5: Power BI inside a canvas app (tile control with
  `AllowNewAPI` and a URL filter, the first-use consent and sign-in, no mobile rendering) and the
  "Open in Power BI" link that always works. Section 4: `MissingField.UseNull` with non-nullable types,
  no relationship between sibling dimensions, where an SLA clock starts, workspace folders, PBIR and a
  notebook model refresh; licensing on F64 / P1 by sharing.
- `canvas-controls-and-patterns.md` section 3: after Save a modern input can show the pre-edit value,
  and `Reset()` last does not fix it; reset the inputs in the save formula before the reload.
- `dataverse.md`: a custom table must not share a display name with a system table (Team / Teams).
- `power-automate.md`: branch-safe expression forms (clamped index, `take()`, `ticks(if(empty()))`).
- `browser-verification.md`: assert formula-bar focus before typing in Studio; parallel agents
  sharing one browser must hold their own tab.
- `audits.md`: a pipe reports the last command's exit code, not the audit's.

### Changed

- `tooling-and-auth.md`: the case-insensitive variable row now carries two measured collisions and
  says to avoid single-letter names.
- `reporting.md` and the `SKILL.md` router name the change log, variance and embedding.

## [0.8.1] - 2026-10-03

### Added

- `references/reporting.md` section 4: the rules a real medallion build over an event history needed -
  lower-case text ids (the SQL endpoint returns upper-case GUIDs), one day convention, the record-day
  snapshot in silver with dimension copies in gold for Direct Lake, one relationship path per table,
  zero periods from the date dimension, the model refresh after every data run, retrying a new
  dataflow's first refresh and reading real M errors through query execution, verification by SQL and
  DAX recomputation, and naming the refresh identity.

## [0.8.0] - 2026-10-03

### Added

- `references/reporting.md`: reporting for an app. History first (an append-only event table written
  by a flow from the trigger body, text ids, baseline, labelled demo history, commitment fields on time
  boxes); in-app charts built from galleries of rectangles and the traps that broke a real build;
  metric definitions; Power BI over a Fabric medallion (bronze, silver daily snapshot, gold facts,
  Direct Lake model) and viewer licensing. Routed from SKILL.md.

### Changed

- A step the person must run is handed over as ONE `!`-prefixed line to run in the agent session,
  not commands for a separate PowerShell window: offline steps run by the agent first, absolute
  quoted paths, a form that runs from bash or PowerShell. Now in SKILL.md "How to behave" and
  `references/tooling-and-auth.md`.

### Added

- `references/project-setup.md` section 12: offer version control on GitHub when a project starts
  (optional): what git and GitHub are and why they matter for Power Platform, choosing a personal or
  an organisation account (Enterprise Cloud, Enterprise Server, managed users, single sign-on),
  set-up commands, private by default, what never goes in, a per-repository commit identity, what
  the agent may do, and tagged releases. Offered from the SKILL.md pre-flight and `first-run.md`.
  Includes a GitHub CLI install without administrator rights and a sign-in that works from inside
  an agent session.

- `scripts/deploy-tables.py`: Dataverse schema from a JSON manifest in one command - publisher,
  solution, tables, columns (text, memo, whole number, decimal, currency, yes/no, date, date and
  time, choice, autonumber, file), lookups and publish, then every shared table a lookup pulled into
  the solution with its schema turned back into a reference, then a read-back of every table,
  column, option and lookup that exits 1 if anything is missing. `--plan` prints every change and
  writes nothing. Idempotent; never renames, retypes or deletes; choice options append-only; lookup
  schema names must be lower case; manifest errors are refused before any call. Python 3 standard
  library only, with a self-test against a simulated Web API, run in CI.
  On a real tenant, `--plan` ran read-only against two schemas deployed by the scripts it replaces
  (71 and 195 items, one and three shared tables): 0 changes, every item found, every shared table a
  reference. The apply path has run only against the simulated API so far.
- `assets/tables.example.json`: an example manifest (a small request tracker) using every column
  type.
- `references/dataverse.md` section 16: creating schema with the tool, plan first, what a green run
  proves, and why security roles are not part of it. Pointers from the SKILL.md working loop,
  `first-run.md` (the agent creates tables itself once the token command works, with System
  Customizer or System Administrator) and `dataverse-web-api.md` section 4.

### Fixed

- `canvas-browser.mjs` `overlapcheck`: each control's box is cut to every ancestor that clips its
  overflow before pairs are compared. A gallery row scrolled past the gallery's edge keeps its full
  layout box, so a label just below a gallery was reported as overlapped by a row nobody can see
  (found on a real app: 2 px, after the source checker had passed it).

### Changed

- `check-canvas-overlap.mjs` names every control it skipped, with file and line, in the report and
  in `--json` (`skippedControls`); the count alone did not say what went unchecked.

## [0.7.1] - 2026-10-02

From the full 0.7.0 evaluation and the first build of a new app with the skill.

### Added

- `hooks/check-pa-yaml.mjs` runs directly on files or a `Src` folder
  (`node check-pa-yaml.mjs <Src>`): exit 0 clean, 1 with findings, 2 when nothing was found (never
  a silent pass). The hook mode is unchanged.

### Changed

- SKILL.md working loop, step 3: when the project's hooks are not wired, run `check-pa-yaml`,
  `check-canvas-format` and `check-canvas-overlap` over every folder written, and `lint-flows` over
  every flow, before finishing. On 0.7.0 the compile check failed in every evaluation run, with and
  without the skill, because the evaluation installs the skill but not its hooks; on 0.7.1 it passes
  in every run with the skill.

### Fixed

- `lint-flows.mjs` self-write check: a write to the trigger table no longer counts as a re-trigger
  when the trigger cannot fire on it - a Create-only trigger and an update (`self-write-not-fired`),
  or a filtered Update trigger and a write whose columns are all outside `filteringattributes`
  (`self-write-outside-filter`). `@odata.bind` columns are compared by their column name. Both
  cases are reported as info so the reasoning stays visible. Five new guard fixtures (18 in all).
  Found as false positives on a three-flow mirror between Dataverse and SharePoint.
- Evaluation harness: the grader finds a task's corrected flow in any folder of the run's output,
  and the grader and `analyze.py` skip stray files in an iteration folder.

### Evaluation

- 0.7.0, three runs per configuration, ten tasks (two rewritten harder): 216/222 with the skill,
  136/222 without. Canvas tasks re-run on 0.7.1: 217/222 overall. Table in the README.

## [0.7.0] - 2026-10-02

Verification that reaches the database on every run, a check for the commonest layout defect in
agent-built apps, harder flow tests, and a first-run guide. Everything here ran against a real app
before release.

### Added

- `scripts/check-canvas-overlap.mjs`: controls drawn over other controls, from canvas source, across
  every `Visible` condition (own and ancestors'). Finds text-bearing or interactive controls that
  overlap and are not provably exclusive (`overlap`), decoration declared after a button
  (`covers-control`) or a label (`hidden-under`), and controls off the design surface or outside
  their gallery row. Geometry resolves literals, `App.OnStart` globals, `Parent`, other controls,
  `Min`/`Max` and every `If`/`Switch` branch, each branch compared only under the condition that
  selects it. Exclusivity covers literals, `!A`, `A || B` against `!A && !B`, numeric ranges,
  `x = y` against `x <> y`, and `in` lists. `--explain` lists every exempted pair; `--hook` blocks
  a write that creates an overlap. 36 self-test layouts in CI. First run on a real 704-control app:
  697 resolved, five real defects found and fixed, every exemption audited.
- `canvas-browser.mjs`: Dataverse confirmation. A scenario's `confirm` checks (`entitySet`, `filter`,
  `expect`, `count`, `absent`, `changedThisRun`) run after the steps on every walk, over the Web API
  with a token from the app config's `dataverseTokenCommand` (or `DATAVERSE_TOKEN`), and fail the
  verdict unless the rows hold the expected values (choice labels accepted) and changed during the
  run. `lint` refuses a writing scenario without a check that finds the written row. `confirm
  <scenario.json> [--since]` runs only the checks.
- `references/first-run.md`: from nothing to a working agent - what the person must hold, the
  machine, pac, a self-renewing token, a browser that signs in by itself (and why it can need no
  prompt on a managed device), Studio and the authoring server, the app config, the hand-back
  pattern for refused actions, a smoke test, and what removed each manual step over time.
- Evaluation tasks 5 and 6 replaced with harder versions (`evals/inputs/flows-portfolio`,
  `evals/inputs/flows-notify`): a loop through three of five filtered, guarded flows with a date that
  drifts every pass; and a recipient leak in an existing flow's failure path that the prompt never
  mentions. The grader lints task 6's shipped set with `--require-safe-recipients`.

### Fixed

- `canvas-browser.mjs`: `expect` and `absent` also search the player's frames, because `Notify()`
  banners are drawn outside the app frame (a visible "Saved" was reported "not in the DOM").
- `canvas-browser.mjs`: the service-worker update error the player logs after `--fresh` clears its
  caches is platform noise, not an app error (it failed a clean walk).

### Changed

- `SKILL.md`: the working loop requires the overlap check after layout changes and Dataverse
  confirmation on every writing walk; the example scenario declares `writes`, `restore` and
  `confirm`; `assets/canvas-app.example.json` carries `dataverseTokenCommand`.

## [0.6.0] - 2026-10-02

The first measured release: a fresh evaluation on 0.5.1, the fixes for what it found in canvas
edits, and the documentation kit after its first run on a real app.

### Added

- `evals/`: the evaluation tasks, inputs, the run, grade and analysis harness, and the 0.5.1 results.
- Core rule 10, **query the source; do not filter a copy of it**: a gallery or picker that reads a
  whole-table collection moves to a delegable `Filter`/`Search` on the source, a lookup is filtered
  by the record or its id, and the notes say which clauses delegate (`SKILL.md`; the old rule 10 is
  now 11).
- Documentation kit (`assets/doc-kit/doc_kit.py`): `inventory` checks every figure a build used
  against `shots.json` and the build stamp (`--figures`, `--build`) and fails on draft placeholders;
  `finish` updates fields and contents and exports the PDF through Word, or LibreOffice without it;
  `render` writes every page as an image and flags blank pages; `column_table` and
  `lint_edges_table` build reference tables from the build manifest, live metadata and
  `lint-flows.mjs --json`; width presets for figures, including `email` for message captures;
  `cut_band`; unknown theme keys warn, so a misspelt token cannot silently do nothing.

### Changed

- The evaluation was re-run on 0.5.1 and replaces the 0.1.0 results on `docs/evaluation.html` and in
  the README: ten tasks (six new: a looping pair of flows, an allowlist-only notification flow, long
  text in a gallery, a list with no filters asked for, theme intake before the first screen, and the
  documentation set), two runs per configuration, 133/148 checks with the skill against 98/148
  without. Three lenient 0.1.0 checks were tightened. The 1.0 evaluation criterion is now 90% and 20
  points over the baseline across ten tasks, with no task lower with the skill (`ROADMAP.md`).
- `references/power-fx-and-pa-yaml.md` section 6: each aggregate in a screen is its own point in the
  notes (whether it delegates for the source per Microsoft's list, that Studio may still warn, and
  the fallback named: a rollup column, a flow-written total or a server aggregate; a `Sum` over a
  row-limited collection or `Gallery.AllItems` is not a table total), and delegation notes
  are written as a list the maker can check, including lookups filtered by record or id and
  server-side picker search.
- `references/canvas-controls-and-patterns.md` section 16: after applying the default list filters,
  the reply ends with the choices made and an explicit invitation to change them.
- `check-canvas-format.mjs` resolves `<gallery>.Selected.<Column>` against that gallery's table in
  `--schema`, as it already did `ThisItem.<Column>`, so a detail pane beside a list is measured
  rather than skipped. New self-test case.
- Documentation kit: the build script resolves every path against itself, not the current
  directory; pagination is the kit's job (no blank pages, captions and lead-ins kept with their
  figure or table, header rows repeat); the cover names the build the screenshots were taken on;
  the user guide gains "About this guide", "Before you begin" and a quick reference
  (`references/documentation-set.md`).
- Evaluation check 4.8 (the `Sum` total) was reworded. It asked the notes to say that `Sum` over a
  Dataverse source does not delegate, but Microsoft documents `Sum` as delegable for Dataverse; it
  now asks for the total as its own delegation point with the documented behaviour, the Studio
  warning and the fallback (`evals/README.md`).
- Task 4 re-run on 0.6.0: 17/18 checks with the skill against 4/18 without; the gallery and `Sum`
  checks that failed on 0.5.1 pass in both runs.

## [0.5.1] - 2026-10-02

Beta hardening: what a second real build taught, the snippets it confirmed, and the roadmap to 1.0.

### Added

- `ROADMAP.md`: the releases to 1.0 and the measurable criteria for 1.0.
- README: a "Status: public beta (0.x)" section - what is proven, what is guidance only, what may
  change before 1.0, and how to report issues.
- `ship-canvas.py`: when it refuses on a column that exists live but not in the app's cached column
  list, it prints the remedy (refresh the data source in Studio, save and PUBLISH, rebuild - the build
  starts from the published app's cache). New self-test case.
- `canvas-shipping.md`: the live baseline is the published app; the exported solution carries the
  flows, so deploy flows first and build the canvas package after; a push that reported clean while
  Studio never showed it, after a data-source refresh.
- `tooling-and-auth.md`: the automation boundary by category (connections, security roles,
  production imports) with what to prepare for each, and reusing existing connections through the
  connections API and a deployment-settings file instead of creating them.
- `dataverse-web-api.md`: enabling `HasNotes` before binding annotations; URL-encoding `$filter`
  string values.
- `power-automate.md`: inspecting runs, loop repetitions, inputs and outputs, trigger histories and
  running a recurrence from the command line (flow management API); the attachment fix confirmed
  byte for byte; uploading a file column from canvas.

### Changed

- `manifest-caches.md`: the Add-data picker has listed tables by the singular name in one build and
  by the plural only in another - search a stem.
- Confirmed in a real compile and publish (2026-10-02) and marked so: a file column's
  `.FileName`; dropdowns over a record collection with a `Value` column; `ParseJSON` with `Table()`
  and `ForAll` inside `IfError`; grouped rows built with `Collect` inside `ForAll`; sorting by
  `Value()` of dates; a DatePicker with no default meaning "no filter".
- README "Limits of this version": `ship-canvas.py` has now run real ships.

## [0.5.0] - 2026-10-02

From a second round of feedback on a real app: lists people could not filter, messages that could
not be resent or traced, a generated attachment that arrived corrupt, and no standard for the
documentation a finished app should ship with.

### Added

- `references/documentation-set.md` and `assets/doc-kit/`: the documentation set the skill offers
  once an app works - a guide per user role, a manager guide, an administrator guide and a developer
  and platform guide (environment, Dataverse, roles, licensing, connections, every flow with its
  loop analysis, ALM, operations, architecture, start-up, a record's lifecycle, theme, traps, the
  repository, known gaps). `doc_kit.py` builds the Word documents in the app's own theme colours
  (cover with version, issue date and build; contents; restarting numbered steps; callouts; tables
  that repeat headers; captioned figures), trims player chrome from screenshots, and checks the shot
  inventory (every required screen and role has a figure; an empty list fails). `--selftest` builds
  and inspects a sample. `build_guides_example.py` holds the four chapter skeletons, with shared
  chapters written once; `--draft` marks missing captures instead of stopping.
- `check-canvas-format.mjs`: advisory `list-without-filter` warning for a table gallery whose Items
  reads no input control, variable, `Search` or `GroupBy` (system choices such as statecode
  ignored). A warning only: the exit code is unchanged. Four selftest cases.
- `canvas-controls-and-patterns.md` sections 16-18: lists (the default filter, search, sort and
  section headers, with pa.yaml for an empty-means-All dropdown and a delegation-friendly grouped
  gallery), communications (last sent, history, a Resend button), and the template guide with a live
  preview that uses the flow's exact substitution rules.
- `power-automate.md` sections 16-17: the communication log (columns, writing before a send that
  waits, Create-only so it can never start a loop), loop-safe resend ending in a terminal status, and
  documents (link, stored file, generated from an HTML template; the Word-template premium upgrade
  and the connection it needs; one placeholder list shared by flow and app). The attachment trap: a
  Note's base64 `documentbody` passed as `ContentBytes` arrives corrupt - pass `base64ToBinary(...)`
  and verify by opening the received file.
- `project-setup.md` section 3: intake questions for lists, messages and documents, with defaults.
- `SKILL.md`: working-loop step 11 offers the documentation set.

### Changed

- CI installs python-docx and Pillow and runs the doc kit self-test.

## [0.4.0] - 2026-10-02

Long text and theme, decided before they become rework. Data-bound labels that wrap past their
fixed-height gallery rows, showing half a sentence, turned up in every app built so far; the theme
was asked for after the screens existed.

### Added

- `scripts/check-canvas-format.mjs`: the long-text fit rule and the theme-token rule, from canvas
  source, as a CLI and as a PostToolUse hook (`--hook`).
  - For every text control whose `Text` reads data, the widest value the expression can produce
    (literals and choice labels measured per character; text at its column's maximum length;
    `&`, `If`, `Switch`, `Coalesce`, `Left`, `With`, `If(Len(x) > n, ...)`, `Text(x, "fmt")`,
    `Concat`) against the room the box has (size in points, padding, wrap, line height, bold).
    Geometry resolves App globals, `Parent`/template sizes and other controls.
  - Lengths from a `--schema` file: per table (picked from the gallery's `Items`), flat, and
    `overrides` for limits the app enforces, each with its reason. Collections are measured from
    the `ClearCollect`/`Collect` formulas that build them. Without a schema, lengths are guessed from
    the column name and each finding says so; the hook never blocks on a guess.
  - Findings: `text-overflow`, `autoheight-in-fixed-row`, `clamped-without-full-text` (a tooltip
    must read the same columns as the clamped text), `scroll-in-gallery-row`, `literal-colour`,
    `literal-font`.
  - A floor: it prints how many controls it examined, read data and measured; exit 2 when no
    data-bound control was examined. `--char-em` calibrates the character width from `measurefont`.
  - Self-test: 14 row cases, plus flexible-height, detail-pane, no-theme, floor, per-table,
    `With()` and collection cases.
- `references/canvas-layout.md` section 8, "Long text: the fit rule": the formula, its error
  direction, the schema and how to generate it from Dataverse metadata, and the four remedies with
  `.pa.yaml` snippets (clamp plus tooltip, flexible height, a detail view, a scrolling detail pane).
- `references/canvas-layout.md` section 9, theme tokens: one definition in `App.pa.yaml`, role
  names, contrast per pair, imagery referenced from one place, and the literal-colour rule.
- Theme intake before the first screen: `SKILL.md` working loop step 2 and
  `references/project-setup.md` section 3 ask for the palette and restricted colours, fonts, logo
  and imagery, iconography and symbolism, the landing page, tone, contrast and light/dark, and
  record them in `canvas/theme.json` (`assets/templates/theme.json`). An interim palette is fine;
  the app is built on tokens either way.
- `assets/settings.snippet.json` wires the new hook; `assets/standards.config.example.json` gains
  `textFitSchema`.

### Fixed

- `hooks/lib.mjs`: a byte-order mark on the hook payload (PowerShell adds one when piping) made
  `JSON.parse` throw, so every hook exited 0 without checking anything. It is now stripped.

## [0.3.0] - 2026-10-02

Flow loops become a hard gate. A second app built with the skill showed that the per-flow
self-write check could not see three loop shapes, and an older app in the same environment
turned out to carry one of them.

### Added

- `lint-flows.mjs`: a trigger graph across all the flows given. Every Create, Update, Upsert or
  Delete is an edge to each flow whose trigger it can fire (message code, table,
  `filteringattributes`). An edge is dropped only when the target's trigger condition is false for
  every value the write can land, trying each arm of an `if()`. New errors:
  - `trigger-cycle`: any strongly connected set of flows, or a Create-triggered flow creating its
    own rows;
  - `alternating-rearm`: a write that can land two values which each start a flow (a retry sweep
    flipping between two re-arming states loops forever once the target stops moving the row on);
  - `update-trigger-unfiltered`: an Update trigger with no `filteringattributes`.
- `lint-flows.mjs --require-safe-recipients`: every recipient parameter of a messaging connector
  must be a `Safe_to_` Compose shaped `if(outputs('Is_live'), <real>, <test>)`, whose test branch
  can only produce the allowlist or nothing; HTTP actions fail.
- `lint-flows.mjs --verbose` prints the surviving trigger-graph edges.
- Self-test: 6 loop-graph shapes (each looping shape and its fixed twin), 4 recipient shapes and
  the unfiltered-trigger rule.
- `references/power-automate.md`: the loop rules as a table; lost Dataverse trigger events
  (a Create never delivered, a second change about 5 s after a first dropped, no event for an
  unchanged value) and the two-step terminal sweep that recovers them; pinning the one permitted
  address in flow source rather than in a settings row; proving recipients from run history too.

### Changed

- The cross-flow cycle check replaced: it compared table pairs only, ignored flows on the same
  table, and could not see trigger conditions.
- `SKILL.md` rule 8 is now a gate: no import unless the linter, run over every flow, exits 0, with
  no waivers. Rule 9 adds the source-pinned recipient for builds that must not reach real people.
- Flows that passed 0.2.x can now fail: every Dataverse Update trigger needs
  `filteringattributes`.

## [0.2.2] - 2026-10-01

First real build of a new app with the skill: a Dataverse + canvas onboarding app, from tables to a
published, imported, stamped build in one session.

### Fixed

- `ship-canvas.py`: every second run refused, because `pac canvas download` has no `--overwrite`
  and the previous run's `live.msapp` was still in the work folder. The old baseline is now removed
  first. The self-test's fake `pac` refuses an existing file as the real one does, and a new case
  downloads twice into one folder (it fails without the fix).

### Added

- `ship-canvas.py`: refuses a zip in which a table matched by `externalTables` ships WITH its
  subcomponents (`behavior="0"`), since an import would write that copy over the owning solution's
  table. `--allow-shared-schema` overrides it and says so. Three self-test cases.
- References:
  - A lookup into another solution's table adds that table to yours with every subcomponent, and how
    to check and fix it (`dataverse-web-api.md`, `dataverse.md`).
  - A push whose Save button stays disabled, what saved it, and the alternative of compiling only
    as a check and shipping by import (`authoring-sessions.md`).
  - An unset variable compared with `= 0` divides by Blank; `x in Column` delegates on Dataverse and
    finds surnames (`power-fx-and-pa-yaml.md`).
  - The Add-data picker with two tables of the same display name (`manifest-caches.md`).

## [0.2.1] - 2026-10-01

### Changed

- `lint-flows.mjs`: writing a column listed in the trigger's `filteringattributes` is no longer
  always an error. When a trigger condition is provably false once the written values are in
  the row, the finding is downgraded to info (`writes-filtered-column-guarded`): the trigger
  still fires, but no run starts. A guard only in an If inside the flow keeps the error, since
  the run has already started. Two self-test cases cover both shapes.

## [0.2.0] - 2026-10-01

### Added

- `scripts/ship-canvas.py`: the canvas ship pipeline. It builds on the live baseline, reconciles
  the caches (and proves a second pass changes nothing), stamps the build, strips roles, repairs
  the player list, packs with pac, and asserts on the finished artifact. Includes `--dry-run`,
  opt-in `--import`/`--publish`, and a `--selftest` that simulates pac.
- `scripts/check-drift.py`: read-only comparison of a canvas app's cached Dataverse metadata
  (entity sets, columns the formulas use, column types, choice members in both caches, lookup
  navigation names, `<DatabaseReferences>`) with the live environment or a saved `--dump`. Exits
  0 clean, 1 drift, 2 could not verify. Includes `--selftest`.
- `references/alm-pipelines.md`: CI/CD with pac in GitHub Actions and Azure DevOps. Covers
  service-principal auth, Solution Checker, managed vs unmanaged and upgrades, deployment
  settings, activating flows after import, and the skill's tools as pipeline gates. Statements
  are tagged Documented, Observed or Untested here.
- `canvas-browser.mjs doctor`: checks every UI anchor against a live Studio and player. Exits 0
  when all resolve, 9 when any is stale, 2 when it cannot verify; it never passes offline.
- `assets/selectors.json`: every selector, text anchor and URL template the driver uses, with
  `lastVerified` per entry; compiled-in defaults are the fallback.
- `assets/tested-versions.json` and `.github/workflows/upkeep.yml`: a monthly run of all
  self-tests plus Playwright and Playwright MCP version checks, opening an `upkeep` issue with a
  re-verification checklist.
- `lint-flows.mjs`: new warning `self-write-guard-assumes-value`, raised when a self-write's
  guard holds only if a value read at run time is never blank.

### Changed

- `lint-flows.mjs` `self-trigger-loop` now parses flow expressions instead of matching column
  names. It passes a self-write only if a path condition reads a written column and is false
  once the written values are in the row. The self-test adds 13 guard shapes.
- `assets/canvas-app.example.json`: optional ship keys (`appLogicalName`, `externalTables`,
  `buildStampVariable`, `buildStampPlaceholder`, `outDir`, `workDir`, `maxScreenFiles`,
  `bumpVersion`).
- `references/power-automate.md`: why a column-name match is not a guard, and the caveat on
  is-blank guards.
- CI runs the self-tests of the two new Python tools.

## [0.1.0] - 2026-10-01

First public release.

### Added

- `power-platform` skill: the method for source-controlled Power Platform development
  (canvas apps as `.pa.yaml` in git, Dataverse solutions, Power Automate cloud flows,
  shipping by solution import) and the non-negotiables that keep it honest.
- 17 reference files, loaded only when a task needs them:
  - Canvas: `canvas-shipping`, `authoring-sessions`, `manifest-caches`,
    `power-fx-and-pa-yaml`, `canvas-controls-and-patterns`, `canvas-layout`,
    `browser-verification`.
  - Dataverse: `dataverse`, `dataverse-web-api`, `security-and-access`,
    `data-migration`, `model-driven-and-docs`.
  - Power Automate: `power-automate`.
  - Process and environment: `audits`, `project-setup`, `shared-environments`,
    `tooling-and-auth`.
- `scripts/canvas-browser.mjs`: Playwright driver for the maker portal and the published
  player. It drives JSON scenarios, cache-busts with `--fresh`, records `$batch` traffic
  with `--trace`, proves a Studio save from the flyout's time, and runs
  `publish --reload-first`. A scenario that writes must declare a `restore`.
- `scripts/inspect-artifact.py`: reports what a solution zip or `.msapp` really contains,
  covering root components against built metadata, `LoadFromYaml`, the build stamp,
  data-source counts, and `DatabaseReferences` against `DataSources.json`.
- `scripts/lint-flows.mjs`: static checks on cloud-flow definitions. It covers the
  `runtimeSource` invoker, message-code mismatch, unguarded self-writes, apostrophes in
  literals, references off the `runAfter` path, sends after `Failed`, single-`@` property
  names, multiple triggers, date-only columns used as instants, unknown entity sets and
  cross-flow cycles.
- Claude Code hooks: `preflight`, `check-pa-yaml`, `check-standards` and `audit-stop`.
- Assets: hook settings snippet, config examples, an example scenario, and templates for
  the state file, decisions log and dependency register.
- `canvas-browser.mjs --channel chrome|msedge|chromium` chooses the browser. When Playwright or
  the browser is missing, the driver prints the install options and exits 8, meaning nothing was
  verified. `SKILL.md` tells the agent to ask before installing anything and to report the change
  as unverified until a browser check can run.
- `docs/evaluation.html`: the evaluation report, published with GitHub Pages. Four tasks were run
  with and without the skill (32/32 checks against 14/32), alongside a 20-query triggering
  evaluation and the method's limits.
- Every checker ships a `--selftest`. CI runs them along with the skill validator and the
  version-agreement check.
