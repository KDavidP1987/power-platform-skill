# Code apps

## Contents

1. When a code app is the right choice
2. Setting up: the environment switch, the folder, the CLI and sign-in
3. Data sources and reading Dataverse
4. Building it: rules as tested code, one loader, a reconciled total
5. Designing it: do not port the canvas screen
6. Saving: a dry run first, then a planned write test
7. Shipping: build, push, and the build stamp
8. Verifying in the player
9. Measures worth recording

A code app is a web app (React and TypeScript, or any framework Vite can build) that Power Platform
hosts: it opens in the Power Apps player, signs the person in, and reaches Dataverse and connectors
through generated, typed services. Everything here was observed building a production-data prototype
of a canvas finance app as a code app beside the canvas app (2026), unless it is marked as coming
from documentation. Microsoft's `code-apps` plugin (`microsoft/power-platform-skills`) can generate
one; this reference is the part after generation: data, rules, design, the ship, and the proof.

## 1. When a code app is the right choice

Choose it when the screens are dense and exact (a 12-month grid of hundreds of rows, keyboard entry,
sticky headers and totals), when the rules deserve real unit tests, or when the canvas app keeps
hitting its own ceilings (screen-file limits, delegation workarounds, Save and Publish that do not
prove what landed). Choose canvas when makers who do not write code must maintain it.

Constraints (documentation, checked 2026-11): users need Power Apps Premium (anyone already using a
Dataverse canvas app has it); no Power Apps mobile app and no SharePoint form hosting; Dataverse
access has no FetchXML, alternate keys or polymorphic lookups (aggregates do work, see 3). The
environment must have **Enable code apps** switched on. Not in the Power Apps for Windows app, and no
Power Platform git integration: the source of truth is the project's own repository.

What a prototype measured against the canvas app it copies: open to reconciled figures 2.4 to 3.8 s
(canvas 3.0 s to its home figures); a 3,216-row fiscal year loaded in about 1 s; the grid with totals
0.1 s after the load; a line item 30 to 40 ms; a push visible to a fresh session in 2 s to 3 min with
no Save or Publish step. Typing in an edit grid with all 269 rows shown: 30 to 50 ms a keystroke for
one measure (about 3,200 cells), 65 to 90 ms for three measures (about 9,700 cells).

## 2. Setting up: the environment switch, the folder, the CLI and sign-in

1. **The switch.** Power Platform admin centre > Environments > the environment > Settings > Product >
   Features > *Enable code apps*. It was Off by default. The settings page uses its own id, not the
   environment id, so a URL built from the environment id returns 404: navigate the UI (the browser
   driver can do it; hand it to a person only if the account is not an environment admin).
2. **The folder.** Keep the app out of a synced folder (OneDrive): `node_modules` alone is tens of
   thousands of files. A git worktree outside it (`C:\Users\<user>\dev\<app>`, own branch) keeps the
   project repo as the record without syncing the build.
3. **Scaffold** Microsoft's template: `npx degit github:microsoft/PowerAppsCodeApps/templates/vite <dir>`.
   Pin `@microsoft/power-apps` and the dev dependency `@microsoft/power-apps-cli` to exact versions
   that are at least two weeks old.
4. **The CLI is `pa`** (npm `@microsoft/power-apps-cli`, run as `npx pa`); it replaces `pac code`,
   which still works but is to be deprecated. Sign in with
   `npx pa auth login --device-code --account <upn> -e <environment-id>` - it signs in as the pac
   client app and completes in the driver's browser profile. Check with `npx pa auth status` (there is
   no `who` or `list`). A revoked `pac` token does not affect `pa`; they keep separate caches.
5. **Create the app record:** `npx pa app init --display-name "<name>" --environment-id <id>`. It
   writes `power.config.json` (app id, environment, data sources): commit it.
6. **App settings:** `npx pa app get-settings`; `npx pa app set-setting --show-header false
   --non-interactive` hides the player's own header bar (app name, Share, settings), which otherwise
   stacks above the app's masthead. Per app, reversible. `--customize-request-access` sets the dialog
   people see when they lack access.

## 3. Data sources and reading Dataverse

- **One table per call:** `npx pa app add data-source --connector dataverse --table <logical name>
  --org-url <org url>`; several tables in one call is "not supported yet". Loop it (about 6 s each).
  Each call generates `src/generated/services/<Table>Service.ts` and a model with choice maps.
- **Reads:** `getAll({ select, filter, orderBy, top, maxPageSize, skip, skipToken })`. Always pass a
  narrow `select`, and page with `skipToken` until it is empty - write one `all()` helper and use it
  everywhere; a year of period rows is thousands.
- **Totals on the server:** `getAll({ apply: "filter(app_fiscalyear eq 'FY27')/aggregate(app_amount
  with sum as amount, $count as rows)" })` returns the sums. Documentation's "no aggregates" is about
  FetchXML, not OData `$apply`. Use it to **reconcile**: sum the loaded rows on the client, compare
  with the server, and show the result on the screen ("Reconciled to the cent: 3,216 rows"). A
  mismatch then names itself instead of hiding in a total.
- **Writes:** `update(id, changedColumnsOnly)` and `create(body)`; set a lookup with
  `"app_Order@odata.bind": "/app_orders(<id>)"` (navigation property name, entity set name). Send only
  the columns that changed: a "false update" still fires plugins and flows and fills the audit log.
- **Choices** come back as numbers; the generated model carries the label map. Formatted values are
  available on reads.

- **Refresh the data sources after every schema change.** A data source added before its global
  choices existed lacked every choice column until `npx pa app refresh data-source --non-interactive`
  ran. The generated schema also lists each lookup's virtual `<lookup>name` column, and selecting it
  fails `0x80060888 Could not find a property named ...`: select real columns only. It lists no
  navigation properties, so check every `@odata.bind` name against live metadata
  (`dataverse-web-api.md` section 2).

## 4. Building it: rules as tested code, one loader, a reconciled total

- **Port the business rules first, as pure functions with tests** (who may edit which measure in which
  period, locks, closed months, numeric parsing). When a canvas or model-driven app already has the
  rules, port them case for case and keep the test names; the code app then provably agrees with it.
- **One context loader** replaces `App.OnStart`: identity, admin flag, permissions, ownership sets,
  locks, closed periods, reference data. Load the fact rows for one fiscal year in a second step with
  a narrow select, and index them by item and period.
- **A build stamp in the footer** (build time to the second and the git sha), so every check can say
  which build it saw (see 7).
- **React lint traps when porting canvas-style state** (`eslint-plugin-react-hooks` 7 failed 28 times
  on the first port): refs read during render, `setState` inside effects, impure render. Key a screen
  on its fiscal year (`<Screen key={fy} />`) so its state resets by remounting, and derive values
  with `useMemo` instead of copying them into state.
- **Lint every read against the schema.** The generated model lists a lookup twice (`app_x?: object`
  and `_app_x_value?: string`) and `select` takes any string, so `select: ['app_x']` passes tsc, lint
  and every unit test, then fails in the player: "Could not find a property named 'app_x'". Copy
  `assets/templates/code-app/selects.test.ts` into `src/data/`: it reads every `getAll` call's
  `select` and `orderBy` and checks each field against `.power/schemas/dataverse/*.Schema.json` (a
  `_x_value` must be a lookup; a plain name must exist and be neither a lookup nor a virtual label
  column). It caught exactly that bug before a push, on its first run.
- Gates before every ship: `npx tsc -b`, `npx eslint src`, `npx vitest run`.

### Map canvas data sources to tables before porting

A canvas app's display names hide which table it reads: 'Vendors' and 'Vendors_1', or a 'Vendor' and
a 'Vendor (shared)' lookup, can be two different tables. Unzip the `.msapp`, read
`References/DataSources.json` (Name to LogicalName), and check each lookup's schema title before
writing a select. Porting by display name once read a legacy table and reported 195 problems that
did not exist; an independent count against the screen is what caught it.

### Turning saving on without a write

When the owner allows saving in the published app but no changes: put the flag in `.env.production`
(`VITE_WRITES=on`), so `npm run build` and every later push carry it and `npm run dev` stays a dry
run. Before that push, find every walk that types into a cell and make any Save click conditional on
the footer saying saving is off - fail closed, record the step as skipped. After the walks, query
`modifiedon ge <walk start>` on every table the app can write; zero rows is the proof.

- **Load once and pass the data down.** A child component that called the data-load hook again
  rendered first with empty state ("Cannot read properties of undefined"). Load in one place, pass
  props, and wrap each view in an error boundary so a failing view shows a message, not a blank page.
- **Compare percentage bands on integers.** `495 / 450 * 100` is `110.00000000000001`, which read as
  "Over" against a 110 band. Round (or work in whole basis points) before comparing with a threshold.

## 5. Designing it: do not port the canvas screen

Use the organisation's established design (`DESIGN.md`, the canvas app's tokens) and run the design
skill (impeccable) as for any surface. Then refuse three canvas habits that make a code app look
cluttered:

- **A Save button on every row and a bordered box in every cell.** Edit tables read better as a
  spreadsheet: open cells borderless until hovered or focused, locked cells filled with a lock icon
  and the reason on hover (never grey alone), a changed cell outlined, and **one save bar** that
  appears only when something changed - "3 changed values on 2 line items, not saved yet", Discard,
  Save changes. The save still sends only the changed cells.
- **Every filter visible at once.** Show the four used daily; fold the rest behind "More filters (n)",
  where n counts the active folded filters so none is invisible; show Clear only when a filter is on.
- **Two scrollbars.** The player's host iframe is the viewport. For a long table, make the shell
  `height: 100vh`, give the table's panel `flex: 1; min-height: 0`, and let only the table scroll,
  with a sticky header and a sticky grand total. Gate it with a `min-height` media query so a short
  window falls back to page scroll. **Banners break a fixed-height shell:** with the shell at `100vh`,
  two notices above the table pushed the panel's legend and help text out over the page footer. Let
  the page grow instead: page `flex: 1 0 auto`, panel `flex: 1 0 auto`, the scroller `flex: 1 1 0`
  with a `min-height` of about ten rows. The grid still fills a tall window, and when notices take
  room the page scrolls rather than squeezing the grid to two rows or spilling text.

Name modes plainly (a Read / Edit switch, then the edit layout) rather than four peer views with long
labels.

### Bulk editing in an edit grid

Finance grids need "set the year to 120,000", "+3% from June" and "paste this block from Excel".
Built as below, it stays one tested planner and reuses the save path, review and dry run unchanged:

- **A pure planner, tested.** One function takes the line items, the measure, the chosen months and
  an operation - annual total, set each month, change by %, add or subtract, copy from another
  measure with an uplift, clear - and returns the changes, the cells skipped with their reasons, and
  the before and after totals. An annual total is split to the cent across the chosen open months,
  with the odd cents on the last month, and an option counts closed, locked and unchosen months
  toward the total so the year lands exactly. Every cell goes through the same rule check as typing;
  a locked cell is skipped and named, never written.
- **Stage, do not save.** The dialog writes into the same pending-edit map that typing uses, so the
  changed-cell outline, the save bar, Discard and the dry run apply as they are. Say so in the dialog
  footer ("Nothing is saved until you choose Save changes").
- **A live preview** in the dialog: number of changes, the year before and after, the difference, which
  months are protected and why, and the first few line items.
- **Review a large save.** Above one line's year of changes (12 operations), Save opens a Was / Will be
  table (capped at a few hundred rows, with the net change) before anything is sent.
- **Paste from Excel** on the grid container: parse tab- and newline-separated text, fill right and
  down from the focused cell, and count locked cells **in place** - skipped, not closed up - so a value
  never slides into the wrong month. Report "Pasted n values; m locked months skipped".
- **A Year column** pinned at the right edge (`position: sticky; right: 0`, a soft shadow so months
  visibly slide under it) with live column totals; selecting a line's Year opens the annual editor
  for that one line.
- **One parser for cell and save.** A cell typed "1,25" passed the cell's own check and then failed the
  save guard; the cell must mark invalid with the exact parser the save uses.
- **The walk stages and discards:** select two lines, preview an annual total, stage it, assert the
  outlined count equals the staged count and each Year equals the target, paste a block, discard,
  and assert Save was never pressed.

Port the screen's job, then improve what it decides:

- **Compute the decision, do not just label the state.** A renewals list that tags every open contract
  "NOTICE DUE" leaves the reader to work out when. Compute the date notice must be given by (end
  date minus the notice period) and state it: Overdue / Notice date passed / Notice due soon / Ends
  soon, with the counts above the list.
- **Merge columns that repeat.** When a contract name equals its line item name in most rows, show one
  column and the contract name only when it differs.
- **On a phone, a multi-line table becomes cards** (thead hidden, each row a grid, values labelled),
  not a sideways scroll; filters go behind one button that states what is applied ("Filters: next
  90 days"). Controls that are the screen's subject (Group by, Period) stay visible.
- **Many list screens become one list.** A canvas Browse hub with a screen per table ports as one
  config-driven list: each kind declares its columns (text, number, money, date, yes/no, line item),
  a loader with a narrow select, any default narrowing the canvas list applied, and the permission
  that hides it; one table supplies search across shown values, sort on any column (blanks last),
  export and phone cards. Keep search and sort as pure, tested functions and prove each count
  against an independent query.
- **Embedded Power BI does not port as a frame.** The player's content security policy blocks an
  iframe to the Power BI embed URL; give each report page a card that opens it in Power BI in a new
  tab (allowing the frame is an environment CSP setting, not app code).
- **Port a formula for parity, then surface what misleads.** When a canvas rule produces a figure
  that misleads (full-year allocations compared with year-to-date actuals: 974%), keep the rule,
  prove it against an independent sum, and add the fairer comparison and a note beside it rather
  than silently changing it.
- **Charts:** draw an SVG at the container's measured width (`ResizeObserver`), not a fixed viewBox
  scaled down (labels fell to about 5 px at 390 px); shorten tick labels on narrow screens. Validate
  the colours (a diverging pair for over/under budget, never the status red and green) and keep a
  visually hidden data table - wrapped in a `div.sr-only`, because a `<table>` ignores the clip's
  1 px width and widened the page by 5 px, which made the whole page scroll sideways. Measure
  `scrollWidth` against `clientWidth` on every phone round.

- **Dates: never the bare browser date input for display.** `<input type="date">` shows the browser
  locale's order (month first in an en-US browser), which breaks an unambiguous-date rule ("7 Dec 2026").
  A small `DateInput` component that shows the formatted date when not focused and the native picker
  when focused kept one format across three apps; keep the value an ISO date underneath.

## 6. Saving: a dry run first, then a planned write test

- **Build flag for writes** (`VITE_WRITES=on` at build time, off by default). With it off, Save
  builds the exact plan and opens a dialog listing each request it would send ("Update ITEM-0053
  2027-02 (Forecast): app_forecast = 12345.67"). A prototype can then run against production data
  with every edit path exercised and nothing written.
- **Before the first real write, non-negotiable 9:** list the flows that read or trigger on the table
  (scheduled digests that report "changed since yesterday" will list a test row even after a restore)
  and the downstream readers (a lakehouse refresh).
- **A UI round trip cannot restore a value exactly.** Inputs show two decimals; the column may hold
  more. Pick test cells whose original values are blank or zero, or capture the raw values by API
  before the test and restore them by API, then read them back from Dataverse in a fresh load.
- Write tests and pushes against a production environment are deploys: an agent's permission layer
  may refuse them even for a prototype shared with one person. Build and verify locally, then ask.
  A push authorisation ("publish it, nobody else uses it") does not cover writes to production rows
  that other apps read: ask for the write test separately.
- **The write test as a script:** read the column's originals from a fresh load and stop unless all
  are blank or zero; type distinct values (101.01, 202.02, ...), Save, reload, read back; type the
  originals, Save, reload, compare. Assert the footer says saving is on before typing anything.

### Write screens proven without writing

- **Plan, review, then save.** Every form and admin action builds its operations with a pure, tested
  planner, then opens a Review step: each change as Field / Was / Will be, and the exact request
  body. Save exists only on that step. The person sees what changes; the walk reads the same step.
- **Port edit screens as field lists.** One list per record kind (column, type, choices from the
  generated model maps, lookup navigation property and entity set) and one planner, instead of a
  hand-built screen each. A test reads `.power/schemas/dataverse/*.Schema.json` and fails when a
  field is not a column, has the wrong type, or a lookup's navigation property is not listed in
  `x-ms-dataverse-navigation-properties`. Bind as `"<NavProperty>@odata.bind": "/<entityset>(<id>)"`;
  the schema does not name the target table, so read `LookupAttributeMetadata` Targets and the
  target's EntitySetName once.
- **Send only what changed.** An update carries the changed columns only, so a save cannot rewrite
  a value nobody touched; a blank lookup on an existing record keeps its value (canvas parity).
- **The walk cannot save.** Install a capture-phase `click` listener on `document` that swallows
  any click on a Save button and counts it; open each form, change one field, assert the review
  holds exactly that column, cancel; assert the guard counted nothing. Finish with a `modifiedon`
  check across every writable table that names who changed each row.

## 7. Shipping: build, push, and the build stamp

1. `npm run build` (runs `tsc -b` then Vite).
2. `npx pa app push --non-interactive`. The first push places the app in the **preferred solution**,
   which defaults to the Default solution - not the project's (and a default-publisher logical
   name). **Pass `--solution-id <guid>` on the first push**: proved, it creates the app directly in
   the project's solution. Fallback for an app already pushed elsewhere: `AddSolutionComponent`
   (component type 300) into the project solution, then `RemoveSolutionComponent` from the other one
   (`dataverse-web-api.md` section 10). Either way, check solution membership as a build gate before
   any export (`alm-pipelines.md`).
3. **No Save, no Publish.** The push is the release. Prove it from a fresh session: reload the play
   URL until the footer's build stamp matches what was built. Three pushes became visible in 2 s,
   5 s and about 3 minutes. **A reused browser profile can keep serving the previous build** under
   the player's "You're using an old version of this app. Refresh" banner, and the banner's Refresh
   did not swap it: re-navigate to the play URL every 15 s until the stamp matches (fail after about
   3 minutes). Screenshot and design rounds need the same check - one round audited the day-old
   build because only the walks waited for the stamp. The plain play URL served a build 17 minutes
   old after a push: load the URL the push prints (it carries `sourcetime`), and push the same build
   again if it is still stale. In one session the player showed the new build, then reverted to the
   old one after in-app hash navigation: **check the stamp on every capture**, and never click until
   it matches (one cached player ran a whole triage on the old build).
4. Share with `npx pa app share --principal <email>`.

- **The publisher prefix comes from the first push, not from the solution the app moves to.** Two of
  five apps pushed with `pa app push --solution-id` after creation kept the DEFAULT publisher's prefix
  in their logical name; three created with the solution from the first push got the solution's.
  Create the app into its solution (or set the preferred solution) before the first push, then check
  the `solutioncomponents` row and the logical name's prefix.
- **`power.config.json` is bound to the build environment.** It holds the environment id and is
  committed by default, and an unpacked solution carries the same id under
  `CanvasApps/*_CodeAppPackages/.pa/`. For anything reused (a template, a second environment): ignore
  `power.config.json`, commit a `power.config.example.json`, blank the id in the unpacked source, and
  have the deploy run `npx pa init` against the target environment.

## 8. Verifying in the player

- **Local play:** `npm run dev` prints a *Local Play* URL on `apps.powerapps.com` that loads the local
  dev server inside the real player, signed in, against real data. Edge asks once to allow local
  network access. Use it for fast design rounds.
- **Pin the port.** Stopping an agent's background `npm run dev` can leave the Vite child listening;
  the next server then takes 5174 or 5175 while the Local Play URL still points at 5173 - the old
  build. Start with `npx vite --port 5173 --strictPort` (fails instead of moving), kill by port when
  done, and read the ready line before trusting a run.
- **Local play hides the top of the app:** a "running in local mode" strip covers about 32 px and the
  player chrome changes colour. Never judge the masthead or navigation from a local-play screenshot;
  check them in the pushed app.
- **The app is in the iframe named `fullscreen-app-host`.** Match frames by name: the outer player URL
  also contains `localhost` in local play, so a URL-substring match picks the wrong frame.
- **Give walk targets stable hooks from the first build** (`data-walk="save"`, or roles and
  accessible names). A walk that finds buttons by caption broke on nine selectors after one design
  pass that renamed and moved them.
- Walk the task, as for canvas: open, filter, open an item, type a full row, Save (dry run shows the
  plan), the leave guard, every view, the side panel; check the grand total against the server
  aggregate. Screenshot desktop (1440) and phone (390) in one batch.
- **An export:** prove one real download (Playwright `download` event). For its content on later
  runs, read the file in the page: wrap `URL.createObjectURL` to keep the Blob and read
  `blob.text()` when the anchor is clicked. Fetching the `blob:` URL from the host frame did not
  resolve. Check the row count, and that the column total equals the server aggregate.

- **Drive the app through `frameLocator`.** Over `connectOverCDP`, `page.frames()` omitted the
  cross-origin app iframe (blank names): evaluate through
  `page.frameLocator('iframe[name="fullscreen-app-host"]').locator(...)`. A design or accessibility
  checker that scans only top-level documents over CDP sees nothing of the app: run element checks
  inside the frame. Extra tabs push the player to the background and `page.screenshot` times out:
  close them and `bringToFront()` first.
- **A restore re-fires flows.** Writing a stage back to undo a walk re-fired the stage-change flow (a
  new history row, a digest notification, the entered-on date re-stamped). Re-plan a restore until
  the plan is empty, and keep the notification log as the audit record.

## 9. Measures worth recording

Cold open to reconciled figures; rows loaded and seconds; time to open an item; time to save a row
of twelve periods; push to visible; totals equal to the server to the cent; lines of code and test
count. **Keystroke latency in the largest edit grid:** set a cell's value through the native setter,
dispatch `input`, and time to the second animation frame, with every row shown. Measure before
optimising. Paging the grid (50 rows, "Show 50 more") is the first fix; then decide each cell's
rule once (cache by sign-in context, item and month - rules do not depend on typed values) and
memoise the input on plain props so a keystroke re-renders one cell (here 76-101 ms became 65-87 ms
on 9,700 cells; the remainder is the parent rebuilding the row elements). Record the same measures for the app being replaced, so the comparison is a table, not an
impression.
