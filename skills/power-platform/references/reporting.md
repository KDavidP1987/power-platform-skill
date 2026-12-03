# Reporting: history first, then in-app charts, then Power BI

Reports for a Power Platform app come in two places, and both stand on the same foundation:

1. **History in Dataverse** - the past states that every trend chart needs (section 1), and the
   change log that explains variance, planned against unplanned (section 1b).
2. **In-app reports** - a canvas screen for the people doing the work, no extra licence (section 2).
3. **Power BI over a medallion** - cross-project views, leadership KPIs, volumes past the app's row
   limit (section 4), embedded in the app or linked from it (section 5).

Offer reporting when an app manages work, money, cases or requests over time. Ask who reads each
report and what decision it serves before building charts: a team lead deciding what to pull into
the next sprint needs a different view from a director comparing teams.

## Contents

1. History first - start it before anyone asks for a chart
1b. Change log and variance: plan against actual, planned against unplanned
2. In-app reports (canvas)
3. Metrics: definitions that survive scrutiny
4. Power BI over a medallion (Fabric)
5. Power BI inside the app: embed it, and always offer the link

## 1. History first - start it before anyone asks for a chart

A row holds the CURRENT state. Burn-down, burn-up, velocity, cumulative flow, cycle time and aging
all need PAST states, and history cannot be reconstructed later: every day an app runs without
recording it is a day no chart can ever show. Add the history table in the first reporting change,
even before the first chart.

**The event table pattern (append-only).**

- One row per change to the columns reports care about (for work tracking: status, sprint, points,
  assignee; for cases: stage, owner, priority), holding the record's state AFTER the change.
- Written by a cloud flow on the record's table: trigger Create-or-Update (message 4) with
  `filteringattributes` naming exactly those columns. The flow writes ONLY the event table, and no
  flow triggers on the event table, so it cannot loop (`lint-flows.mjs` proves it on the zip).
- Take the values from the **trigger body**, not a re-read of the row: a re-read can return a later
  state when two changes land seconds apart, and history then records the same state twice.
- Store related ids as **text columns** (project id, sprint id, assignee id) rather than lookups. A
  Dataverse-connector "Add a new row" with an empty `@odata.bind` fails the run; text ids never
  do, and reports join on them just as well. Keep one real lookup to the parent record (always
  present) for navigation.
- `ChangedOn` = the trigger body's `modifiedon`, falling back to `utcNow()`.
- A `Source` choice: Flow (live), Baseline, and Demo where the project needs a demo.
- Read-only for every app role, including administrators: history that users can edit is not
  history. The flow writes as its owner's connection.

**Baseline.** When history starts, write one Baseline row per existing record holding its current
state, dated now, with an idempotent script (skip records that already have a Baseline or Flow row).
Say plainly in the report that nothing before that date exists.

**Demo history**, when a demo project needs charts on day one: derive plausible past events from
each record's current state, label every row Source = Demo, keep each step at least a day after the
one before (same-timestamp steps make order ambiguous), never date anything after now, and touch
nothing outside the demo project. Never mix invented rows into real projects.

**Let the record carry its own commitment.** A sprint (or any time box, release, or plan) should
record what was committed when it started and what was completed and carried over when it closed:
the app writes those numbers on Start and Complete, before it moves unfinished work back to the
backlog. Otherwise "committed versus completed" is unrecoverable the moment items leave the sprint.

**State on a day = the last event at or before the end of that day.** Every chart below derives
from that one rule: scope added mid-sprint appears as scope, an item carried back to the backlog
leaves the sprint on the day it left, and a status that moved back and forth counts where it ended
the day.

**Inserting a past event means rewriting the events after it too.** A demo seed inserted "blocked
on day 3" and set the earlier events to not-blocked, but left a later backfilled event that still
said not-blocked. The derived change log then recorded a false "unblocked" at the backfill time, the
report showed two blocked periods, and the live flow (which diffs against the LAST event) would have
logged a false "blocked" on the item's next edit. When a script inserts a change at time t, set the
column on every event after t as well, then re-derive anything built from the events.

## 1b. Change log and variance: plan against actual, planned against unplanned

The event table answers "what was the state". Leaders also ask "what changed, when, was it planned,
and why". Add a change-log table beside the events, one row per changed FIELD:

- Columns: record lookup (plus text ids for the reporting joins), field (a choice), old and new value
  as display text (labels and names, not ids), numeric delta where it means something, the **stage**
  (the status before the change), a **kind**, an **Unplanned** flag, an **in-active-period** flag,
  who, when, a **Reason** that people fill in afterwards, and Source (Flow, Baseline, Demo).
- Written by the history flow, in the same run as the event: read the record's LAST event
  (`$orderby=changedon desc,createdon desc&$top=1`), compare it with the trigger body field by field,
  write one change row per difference, then append the new event. Set the trigger's **concurrency to
  1** so two quick edits diff in order; otherwise both compare with the same old event. Resolve labels
  for ids in one query per related table (an `or` filter over the ids involved, with the all-zero GUID
  as a harmless fallback when one is empty) rather than one lookup per field.
- Classify in the flow, from the old and new values and the stage, with rules written in the design
  doc and repeated exactly in any backfill script. A set that held up for sprint work:

| Field | Kinds | Unplanned when |
|---|---|---|
| Period (sprint) | Scope Added, Scope Removed, Carry-over, else Planned | added to or removed from an active period |
| Size or estimate | Planned (first value), Re-estimate | re-estimated during an active period |
| Due date | Planned (first value), Slip, Pull-in | slipped |
| Status | Rework (moved back from review or done), else Planned | rework |
| Owner | Planned (first), Reassignment | reassigned mid-work |
| Priority, team | Reprioritised, Team Change | during an active period |
| Blocked | Blocked, Unblocked | blocked |

- **Carry work into the next period by two separate moves, not one.** Closing a period returns its
  unfinished items to the backlog (one Carry-over each); planning them into the next period is a
  later, separate step (no period -> future period = Planned). Moving items straight from the closing
  period into the next is classified as Scope Removed from an active period - unplanned - and two
  writes to the same row seconds apart can race the history writer, which reads the previous state.
  Offer the planning step as one action ("add the items carried from the last period") driven by
  the change log's Carry-over rows.
- **Plan against actual needs the plan kept.** Store "original" columns (original points, original
  estimate hours, original due date) set ONCE, the first time the value is set, and never overwritten
  by the app; store actuals beside them (actual hours, started on, resolved on). A time box keeps its
  capacity and its committed figure at start. Variance is then a subtraction, and the change log
  explains it.
- Report it as a waterfall per period (capacity, committed, added, removed, re-estimates, scope now,
  done, carried), on-time against the ORIGINAL due date, effort variance, unplanned changes by kind
  over time, and the change log with reasons.
- Give the change table Read for every role and Write for the Reason only by convention; no Create
  or Delete in the app. A label that needs to change goes through the app, never a new choice option
  on a column the canvas app already binds (manifest-caches.md: the app never sees it).

## 2. In-app reports (canvas)

Use when the readers already use the app and the data fits under the row limit. No extra licence.

**Load once, compute locally.** A hidden "load" button collects the records, the time boxes and the
events for the selected scope (one project, or all) into collections; separate hidden "calc"
buttons compute each tab's chart collections; the screen's OnVisible initialises every scale
variable and selects "load". Recompute only the part whose filter changed.

**Charts are galleries of rectangles.** A horizontal gallery, one template per day, week or time
box; each bar is a Rectangle with `Height = value / Max(1, scale) * chartHeight` and
`Y = chartHeight - Height`. An ideal line is a 3 px rectangle per template at the ideal value. Axis
labels and gridlines are labels and 1 px rectangles outside the gallery. Horizontal bars in a
vertical gallery work the same way on Width. This renders identically in every player, compiles
from `.pa.yaml`, and the overlap and format checkers can read it; chart controls cannot claim all
three.

**Traps that broke a real build (each one compiles or renders wrongly with no useful message):**

- `ClearCollect(col, If(cond, Table(), ForAll(...)))` - the empty `Table()` gives the collection no
  columns, and every control that reads it fails to compile with "name isn't valid". Always run the
  `ForAll` and make the count zero instead: `ForAll(Sequence(If(cond, 0, n), 0) As k, ...)`.
- A bare field in a collected record (`{L: s.Name}`) can be left out of the Dataverse `$select`,
  so every row arrives with a blank value. Make each field an expression (`s.Name & ""`,
  `Coalesce(s.Points, 0) + 0`, `DateAdd(s.When, 0, TimeUnit.Days)`); read the player's `$batch`
  response to confirm what was actually selected (`browser-verification.md`).
- Galleries render before the load finishes: a scale variable that is still blank divides by zero
  and `Average` of a still-empty table errors, each raising a banner. Initialise scales to 1 in
  OnVisible, divide by `Max(1, scale)`, and guard averages with `If(CountRows(t) = 0, ...)`.
- `Text(date, "d")` is not a day-of-month format; use `Day(date) & ""`.
- "Age" means time in the CURRENT status: the first event of the trailing run of the current status
  (after the last event with a different status), not the latest event - a Baseline row written
  today would otherwise make every item zero days old.
- Collections stop at the data row limit. Say so on the screen and send larger or cross-project
  questions to Power BI.

**In a model-driven app**, prefer a sitemap web resource page with FetchXML aggregates over a
scripted dashboard or chart: in a measured build a scripted dashboard never opened, and the charts
ignored their series colours and drew a blue-violet and a magenta. The page pattern, its checks and
the chart traps are in `model-driven-and-docs.md` 8, "Reporting inside a model-driven app".

## 3. Metrics: definitions that survive scrutiny

Define each metric on the screen or in the model, in one line, where its reader sees it.

| Metric | Definition | Needs |
|---|---|---|
| Burn-down | Points still to do at the end of each day of the time box; ideal line from the committed points to zero | events, committed |
| Burn-up | Scope (points in the box, excluding abandoned work) and done points per day; a rising scope line is added work | events |
| Velocity | Completed points per closed time box, last six, with the average | commitment fields |
| Say/do | Completed / committed points over the closed boxes that recorded both | commitment fields |
| Scope change | Scope now minus committed, + or - | events, committed |
| Throughput | Items (and points) finished per week, Monday weeks | resolved date |
| Cycle time | First "in progress" to first "done" after it, in days; report the median and 85th percentile, never the mean alone | events |
| Lead time | Created to done | created, resolved |
| Work in progress | Items in each active status now | current rows |
| Aging | Days each open item has been in its current status, oldest first, with a threshold colour | events |
| Cumulative flow | Items per status per day, stacked; widening bands are queues | events (best in Power BI) |
| Mix / investment | Share of finished points (or items) by type over 30 days; operations and incidents usually carry no points, so count items | type, resolved |
| Per person | Open, in progress, finished in 30 days - for balancing load, never for ranking; say so on the screen | assignee |
| Service levels (operations work) | Time to acknowledge and to resolve against targets by severity | acknowledged-on and target fields |

Points are a planning tool, not a productivity measure. A report that ranks individuals by points
or throughput invites gaming and usually measures the wrong thing; show team figures to leaders.

## 4. Power BI over a medallion (Fabric)

Use for cross-project and leadership views, history beyond the row limit, and anything that needs a
cumulative flow diagram or long trends.

**Layers, each defined as code in its own repo and deployed through the Fabric REST API:**

| Layer | Holds | Built by |
|---|---|---|
| Bronze | The app's Dataverse tables as landed, one dataflow per app, driven by a table manifest (tables, dropped columns, exclusions) | Dataflow Gen2 from Dataverse |
| Silver | Clean dimensions (keys readable, choice labels resolved, people from the shared person table) and the event-sourced daily snapshot: one row per record per calendar day from its first event to today, holding its end-of-day state | Dataflow Gen2, hand-written Power Query template with tokens |
| Gold | Facts at a stated grain: box x day burn, project x day x status flow, week throughput by type, item cycle and lead time, box velocity, open-item aging | Dataflow Gen2 |
| Semantic model | Direct Lake over gold, with the measures in section 3 | TMDL in the repo, deployed by API |

Build, deploy, run and verify each layer in order, and verify against Dataverse with concrete numbers
(a box's committed and completed points, day rows present up to today, the count of finished items
in the cycle-time fact) - not just "the dataflow succeeded". Record each gold table's grain in the
repo's design doc. Keep the Demo source filterable end to end.

**Rules that a real build needed** (each one cost a failed run or a wrong number):

- **Normalise ids to lower-case text in silver.** The Dataverse SQL endpoint returns upper-case GUIDs;
  a flow writing ids as text writes lower-case. Joins between them silently match nothing. Turn the
  all-zero GUID an app uses for "none" into null in the same function.
- **Fix the day convention once.** Use UTC calendar days unless a local day is required, and define a
  record's state on day d as its last event at or before the end of d. Write it in the design doc.
- **Put the record-day snapshot in silver, facts in gold.** Every chart groups over the snapshot, so
  gold stays plain group-bys. Gold carries its own copies of the dimensions, because a Direct Lake
  model reads one lakehouse.
- **One relationship path per table.** Facts with a record relate through the record dimension, box
  facts through the box dimension; only facts with no record relate to the project directly. Two
  paths to the project make every project filter ambiguous.
- **Facts hold only rows with output** (a week with nothing finished has no throughput row). Use the
  date dimension for zero periods rather than inventing rows.
- **Run order is bronze, silver, gold, then a model refresh.** Without the refresh, Direct Lake keeps
  serving the old frame and the report shows stale numbers after a successful data run.
- **After a schema change, sync the SQL endpoint before framing.** Direct Lake reads through the
  lakehouse's SQL analytics endpoint, whose copy of the Delta schema lags. A refresh about a minute
  after a notebook added a column failed "We cannot access the source column '<column>' of delta
  table '<table>'" while the Delta log held the column. Call `POST /v1/workspaces/{ws}/sqlEndpoints/{id}/refreshMetadata?preview=true`
  (long-running; wait for it) and then refresh; put the call in the model deploy so it is never
  skipped. Read that error as endpoint lag once the Delta schema shows the column.
- **The first bronze refresh after a new Dataverse table can fail with no detail.** A Dataflow Gen2
  over the Dataverse connector failed "Job instance failed without detail error" minutes after a table
  was created and added to its queries; the same definition passed about ten minutes later with
  nothing changed. Retry once after a wait before debugging, and keep later layers tolerant of the
  new table being absent (a guarded read) so they still run on the previous bronze.
- **A new dataflow's first refresh can fail with no detail; retry once.** When a run fails with a
  real cause, the job API hides the Power Query error and does not say which query broke.
  `fabric.py probe --manifest fabric.json <dataflow>` evaluates every loaded query through the
  dataflow's `executeQuery` API and prints each one's M error; `--mashup <file>` sends a
  `customMashupDocument` instead, to bisect without republishing. One measured "failed without
  detail" had two causes at once: an M error in one query, and a template whose `[DataDestinations]`
  named `*_DataDestination` queries it never defined. `fabric.py deploy` refuses the second in the plan.
- **Verify by recomputation, not by status.** A script recomputes each silver and gold table in SQL
  from the layer below and compares counts and sums, then runs a handful of the model's measures in
  DAX and checks they equal the SQL answer.
- **`MissingField.UseNull` fails the whole refresh when a column type is not nullable.**
  `Table.FromRecords(rows, type table [...], MissingField.UseNull)` with a non-nullable column type
  failed the dataflow with "failed without detail"; the query-execution API returned the real M
  error. Make every column type in such a table nullable.
- **A combined table keeps its types only if every part has them.** Appending a hand-built row
  (`Table.FromRecords({[...]})`, untyped) to a typed table turned the shared columns into type `any`,
  and the lakehouse destination silently dropped every `any` column: the name and key columns vanished
  from gold, and the model refresh then failed with "column not found in delta table". Build the extra
  row with the base table's type: `Table.FromRecords({[...]}, Value.Type(Base), MissingField.UseNull)`.
- **Give "none" a named member in gold; keep the null in silver.** Records that legitimately have no
  parent (work without a project) should map to one "None" row of the dimension in gold (an id such as
  `"none"`, a readable key and name), so users can select them. Silver keeps the honest null. Recompute
  checks in SQL with the same mapping: `ISNULL(parent_id, 'none')`, because a null never joins and a
  check that groups by it reports false mismatches.
- **Direct Lake lists "(Blank)" on a dimension even when nothing is orphaned.** `VALUES(Dim[key])` had
  one more row than `COUNTROWS(Dim)` while no fact failed `RELATED(...)` and SQL found no orphans or
  nulls. Prove the data clean with those two queries, then hide the member on every slicer with a
  visual-level filter (`NOT IN (null)`); otherwise a slicer offers it and an unfiltered single-select
  slicer can land on it and blank every visual.
- **Do not relate two sibling dimensions to each other.** With both a team and a project dimension,
  relating team to project gave some facts two paths to the same filter. Keep one path per fact:
  period facts reach team through the period, record facts through the record, aggregates directly.
  Check each fact for a second route before deploying the model.
- **Start an SLA clock where the policy says it started.** Measuring from the row's creation gave
  negative durations for imported and backfilled records ("raised" before the row existed). Use the
  record's stated start, or the target minus the policy hours for its priority, and record which one
  was used in a column.
- **Keep the workspace tidy as code.** Create a folder per app (the Fabric folders API) and deploy
  every item into it; keep the report as PBIR in the repo; refresh the semantic model from a small
  notebook (semantic-link) as the last pipeline activity, so data and model refresh in one run.
- **Name the refresh identity.** A dataflow on one person's Dataverse connection stops when that
  account does. Record it as an open decision until a service account or workspace identity owns it.
- **Run the notebooks on the folder's own Environment item (Spark runtime 1.3).** A workspace's
  default runtime can be retired (two measured builds found 1.1 retired, and each spent minutes
  working it out), and workspace settings are the owner's. The template ships `environment/` and
  binds both notebooks to it (`"environment"` in the manifest).
- **When the TDS endpoint lists no tables, read the Web API.** The template's bronze reads the
  Dataverse SQL (TDS) endpoint; it can be off in an environment, and tables created minutes earlier
  were missing from it in a measured build. `dataflow-bronze-webapi/` reads the same tables through
  the Web API: one Web connection on the API base with `RelativePath` (a URL per table makes the
  service ask for a credential per table), organizational account, no `OData-Version` header,
  lookups as `_<column>_value`. Decide at the start: if the TDS endpoint lists this build's tables
  when the lane starts, use it; otherwise use the Web API template straight away.
- **Read another team's Gen1 dataflow without changing it.** Gen1 entity data is not readable over
  REST. A Gen2 dataflow opens the entity through `PowerPlatform.Dataflows(null)` (Workspaces >
  workspace > dataflow > entity) on a PowerPlatformDataflows connection, renames the columns to
  snake_case with `MissingField.Error` so an upstream rename fails loudly instead of landing nulls,
  and lands the result in bronze.
- **A count that can be empty needs `+ 0`.** `COUNTROWS` over an empty filter is blank: the card
  shows "(Blank)" and the reconcile compares null with 0. Write `COUNTROWS(...) + 0` in measures and
  in the checks, and colour an alert figure only when it is above zero.
- **An average leaves out the rows it is not about.** A rejected or still-pending request has no
  duration; counting it as zero days pulls an average loan length down. State the rows each average
  covers in the measure's description.
- **A source schema change needs a changed query, a republish, then a refresh.** A Dataflow Gen2
  lakehouse destination with automatic settings fixes the table's columns when the dataflow is
  published. A column added to a Dataverse table (bronze selecting every column) did not land on a
  plain refresh, and the refresh was green. In one build republishing the unchanged definition
  (`fabric.py deploy --only <dataflow> --apply`, which sends `updateDefinition`) and refreshing added
  it; in another, three new columns stayed missing after a republish and even after the Delta tables
  were deleted and refreshed: the destination keeps the column list it last saw for a query whose
  TEXT is unchanged. Changing the query text landed them on the next run. So give each bronze query a
  schema-revision comment (`// schema revision 2026-01-15`) and bump it whenever its source table
  gains columns; generate it from the table manifest so it cannot be forgotten. After the run, check
  the new columns are in the bronze table (the SQL endpoint's `INFORMATION_SCHEMA.COLUMNS`), not only
  that the row count matches.
- **Filter a Yes/No column from a lakehouse with `List.Contains`.** `Table.SelectRows(t, each [flag]
  <> false)` (or `= true`) over a lakehouse table with nullable logical values failed the query "We
  cannot apply operator < to types Null and Logical", even with `EnableFolding = false`. `each not
  List.Contains({false}, [flag])` (keeps true and null) and `each List.Contains({true}, [flag])` work.
  `fabric.py deploy` refuses the comparison form in a Dataflow query that reads `Lakehouse.Contents`.
- **Type every date column read through `Lakehouse.Contents`.** With no definition changed, the
  connector began returning a Delta `date` column as DateTime: a gold dataflow comparing it with
  `Date.FromText(..)` failed every daily run with only "Something went wrong" in the job history;
  `executeQuery` named the cause ("cannot apply operator < to types DateTime and Date"), while the SQL
  endpoint still reported the column as `date`. Convert right after the source step -
  `Table.TransformColumns(t, {{"Week Begin", Date.From, type date}})` - before any comparison or merge.
- **Alert on a scheduled run that fails.** That dataflow failed daily for 17 days before anyone
  noticed; a failure notification on the schedule (or a daily check of the last run's status) is part
  of shipping a pipeline, not an extra.
- **An item description is at most 256 characters.** A longer one on a semantic model create returned
  a bare 400 with no body. `fabric.py deploy` refuses it in the plan.
- **Read the body of every 4xx.** Fabric puts the reason in the response body, and Windows PowerShell
  5.1's `Invoke-WebRequest` / `Invoke-RestMethod` throw on a 4xx and show only "(400) Bad Request". A
  REST helper catches the exception and prints `$_.ErrorDetails.Message` (or the response stream);
  the 256-character limit above took two blind attempts before the helper did.
- **A `sortByColumn` needs one sort value per value of the sorted column.** Sorting a quarter label by
  a period start date (three per quarter) is refused when the model is processed. Sort by a column that
  is 1:1 with the label, or many-to-one into it (a quarter number).
- **A measure cannot share a name with a column of its table.** Names are not case-sensitive: a
  measure `Budget` beside a column `budget` was refused ("a column with the same name already
  exists"), and the REST create first returned only a bare 400. When measures take the plain business
  names, give the fact columns a suffix (`budget_amount`). `fabric.py deploy` refuses a model whose
  `.tmdl` files have such a pair, in the plan, before anything is sent.
- **One owner for the refresh.** The reporting lane runs and proves it (`prove-refresh`) while it
  builds. After it hands back, only the lead refreshes, once, after the seed is restored, in the
  background while it writes the hand-back. A measured build refreshed four times at the end, from
  two agents.

**The report's look comes from the design, never from the default theme.** Power BI's default
palette (with purple and magenta series) shipped in a measured build because nothing replaced it.
Generate the report theme from the app's tokens with `scripts/pbi-theme.py --tokens canvas/theme.json
--report fabric/report --apply` (data colours, text classes, background; it refuses purple,
violet, indigo and magenta, contrast under 4.5:1 and unset values), and check it by screenshot. One page reads top to
bottom: the headline figures in cards, then the trend, then the breakdown, then the detail table;
titles state the question each visual answers; the same date format as the app. Run impeccable
`critique` on the report screenshot with the canvas screens. The text classes use a heavier face
only where Power BI has one (Segoe UI Semibold): a made-up face such as "Arial Semibold" is not
refused, the text silently falls back to the default font, so `pbi-theme.py` keeps any other family
in its plain face.

**Brand the report with one masthead image, not shapes.** Brand colours alone still read as a
generic report. One image across the top of each page (a dark frame, the reversed wordmark, a brand
band), registered as a report resource (`StaticResources/RegisteredResources/`, an `Image` item in
`report.json`), set as the page background or an image visual, with the title text box and the
slicers laid over it, brands every page; a stack of rectangles and text boxes shifts with each
resize. Deploy scripts send an image as its bytes, base64-encoded as they are; reading it as text
corrupts it (`fabric.py` treats only text extensions as text, and its selftest sends a PNG through
byte for byte). **Give each kind of card its own format:** money in the display unit the readers
use (thousands or millions, one decimal), counts as whole numbers with no unit, percentages as a
percent format with display units off. A percent card left on the page's millions unit showed
"-0.00M%". Screenshot the report canvas only
(an element screenshot of the page, or the report in full-screen view): the service's header shows
the signed-in person's photo and the organisation's logo, and the workspace rail lists other work.

**Report layout traps in generated (PBIR) reports**, each seen in the service after a clean deploy:

- **Set "Maintain layer order" on anything that overlaps.** A full-width masthead image with the title
  and slicers laid over it came to the front when a reader clicked it (service and app embed), hiding
  the title and slicers until reload; readers reported it as "the filters disappear". Set
  `visualContainerObjects.general.keepLayerOrder = true` on the background visual and on every visual
  laid over it, and turn the background's visual header off. Check: click the band in reading view,
  then confirm the slicers are still there.
- **Size the row headers of a wide matrix.** A matrix with several text row fields and many period
  columns let the row headers take the whole width, and the values were cut off at the right edge in
  the service while validation passed. Set `columnWidth` per row-field `queryRef` and per value
  `queryRef`, and `columnHeaders.autoSizeColumnWidth` false, then look at it in reading view:
  validation cannot see layout (and `validate-report.py` does not resolve fields against the model).
- **A matrix opens expanded only when every row projection is active.** `expansionStates` alone
  (levels `isCollapsed` / `isPinned`, root `isToggled`) passed schema validation and deployed, and the
  service still opened the matrix at its first level, in two variants. What opened it to the last
  level, as a saved report does: `"active": true` on every projection in `queryState.Rows`, plus
  `expansionStates` with one level per row field, each `isPinned`, the first carrying
  `identityKeys`, the last `isCollapsed`. Check it in reading view, not in the definition.
- **Quarter subtotals after their months, without an expand state.** A Quarter > Month hierarchy puts
  each quarter after its three months only when expanded, which a generated report does not carry. A
  small report-column table (each month, and each quarter after its third month, 16 rows) with a
  bridge to period number, read in the measure with `TREATAS`, gives Oct Nov Dec Q1 ... Q4 with
  correct totals. Shading the quarter columns by a fill measure applied nothing until the
  conditional-format selector's `metadata` was set to the value's queryRef.

**Build the reporting lane in parallel with the app** once schema and sample data exist
(`references/orchestration.md`): `scripts/fabric.py` deploys folder, notebooks, pipeline, model and
report from `assets/templates/fabric-medallion/` (plan by default, `--apply` to write), runs the
pipeline and waits; `scripts/reconcile-report.py` runs each figure's DAX and compares it with an
independent Dataverse count.

**Never hand a token to Fabric through a file.** A measured build wrote the owner's Dataverse
token into a lakehouse file for a notebook to read: anyone with workspace access could read it
until the notebook deleted it. Tokens never go to files, lakehouses, notebooks' parameters or logs.
Fabric reaches Dataverse through a connection (Dataflow Gen2), Link to Microsoft Fabric, or a
workspace identity.

**The refresh runs in Fabric, or it is not a refresh.** A measured build landed Dataverse rows as
files from a script on the builder's machine and pointed bronze at them; the pipeline then ran
"successfully" on stale files, and the report disagreed with Dataverse after the tests (6 loans
shown, 8 live). Bronze must read Dataverse from inside Fabric: a Dataflow Gen2 on a Dataverse
connection, Link to Microsoft Fabric (shortcuts), or a notebook with a token Fabric can mint.
**Create the Dataflow's connection yourself, in the signed-in browser profile** the driver uses
(`canvas-browser.mjs`, the persistent profile): open the Dataflow Gen2, select the first query, on
"Credentials are required" choose Configure connection, Create new connection, name it
`<prefix>_Dataverse`, Organizational account, Sign in (single sign-on completes in that profile with
no prompt), Connect; the other queries pick it up. The lakehouse destination gets its own new
connection the same way (never an unrelated existing one). Record both connection ids in
`docs/STATE.md`. A measured build asked the person to do this and then did it itself in a few
minutes; only a sign-in that actually prompts for credentials is a person step. Before handing back,
prove it with
`scripts/fabric.py prove-refresh --manifest fabric.json --checks report-checks.json --check "<figure>"
--touch "<prefix>_table/<key column>=<key>/<column>=<value>" --apply`: it changes one row of this
build's own (any other table is refused), confirms the Dataverse figure moved, runs the pipeline
from Fabric, re-reads the figure through the model, then restores the row and refreshes again.
Exit 1 means the refresh does not reach Dataverse from Fabric; the hand-back cannot call the report
live until it exits 0. Nor describe the report as refreshing on its own until its pipeline has a
schedule set (the Fabric item schedule API) and one scheduled run has succeeded.

**Licensing, before promising a report to leaders:** viewing a Power BI report needs a Pro (or
Premium Per User) licence for each viewer unless the workspace sits on a capacity of F64 / P1 or
larger, where free-licence viewers can open what is SHARED with them (share the report or an app,
not a workspace role, when the model carries sensitive figures such as rates). Confirm which applies with whoever owns Microsoft licensing, in writing, alongside any
standard-licence or mirroring caveats the app already carries.

**Do not wire new gold tables into production reports** until the owner confirms the first live
period reconciles; build, verify, and hand over the model and the reconciliation numbers.

**Teardown is an owner step, in a fixed order.** `fabric.py` never deletes; `fabric.py teardown-plan
--workspace <ws> --folder <folder>` prints the folder's items in the order the owner's cleanup script
(or the person, in the portal) removes them: reports and semantic models first, then pipelines,
**Dataflows before lakehouses**, notebooks and environments, warehouses and lakehouses last, then
the empty folder. The order matters: in a measured close-out, five Dataflow Gen2 items whose
destination lakehouses were already gone could not be deleted through the API at all (UnknownError,
400, on both the dataflows and the items endpoints); they had to be removed in the Fabric portal.
Delete a Dataflow while its lakehouse still exists. A lakehouse's SQL analytics endpoint goes with
the lakehouse: do not delete it separately (that returns 404, which is expected). When the API still
refuses an item, list it for the person with the portal path (workspace, folder, item, Delete); do
not retry it in a loop.

Power BI and Fabric guidance grows inside this skill. For a workspace that already exists (Gen1
dataflows, Import models, reports read by Excel templates), audit it before building anything:
`fabric-workspace-audit.md`. Replacing it with a medallion fed by SharePoint lists and Excel workbooks,
and proving the new layers against the old model: `fabric-rebuild-and-parity.md`.

**Measure and review checks from template builds** (each found on a known row, then fixed):

- **`CALCULATE` replaces a page filter on the same column.** A share measure that set the activity
  class inside `CALCULATE` silently replaced the page's own filter on it and read 100%. Wrap such
  filters in `KEEPFILTERS`. A utilisation denominator takes the same status filter as its numerator.
- **Every card on a page shares the slicer's basis**, so two cards divide to the third. Trend visuals
  exclude open periods (a coverage threshold) and start percentage axes at 0. A rolling
  `DATESINPERIOD` measure ignores page date filters and plots future periods unless gated on a base
  measure. One number format per unit (no `4.02K` beside `32.00`).
- **Report state comes from the app's stored state.** An ageing page recomputed service-level
  breaches with a different clock rule and showed 7 where the app showed none: use the stored current
  state and compute only history. Match a choice by its full label ("Red - off track", not "Red") or
  by its value.
- **Direct Lake shows a blank member row** per dimension when facts hold unmatched keys: filter blank
  and "Not set" out of every visual (a measure ending `+ 0` lists it), and add a data-quality check
  for orphan keys.
- **RLS over an effective-dated hierarchy.** A week's snapshot manager can differ from the person's
  current manager; the team-access table must carry each week's own snapshot manager, or a former
  manager loses (or a new one gains) weeks they approved.
- **Testing RLS.** View-as-role with invented user names returns 404: evaluate the role's filter for
  a named viewer inside the model and record the gap. `MAX` over a boolean column is refused inside an
  RLS filter; a filter on the security table itself blanks other roles' lookups; testing with
  `FILTER(ALL(fact))` filters every related table, so test by filtering one column.
- **Visual type names.** The stacked bar is `barChart` ("stackedBarChart" renders "add it to this
  report first"). A target band without custom visuals: `lineStackedColumnComboChart` (not
  `lineStackedColumnChart`, which asks for a custom visual) with two stacked column measures (a floor
  in the panel colour up to the low threshold, then the band height), category axis inner padding 0,
  `secShow` false so the lines share the axis, and value-axis start and end bound to measures. Table
  columns: `columnWidth` by queryRef selector plus values `wordWrap` stops clipping.
- **Captures of report pages**: one fresh headless browser per page with a hard timeout; reusing tabs
  hung after the first page.

**Testing and proving a medallion build (measured on report polish).**

- **A date-shifted test run poisons "the latest run".** A local run made with a future `--today` (to
  test a date-driven data quality rule) stayed in the run history, and the ops step took the LATEST run
  by run date as the current result: the next normal run reported "failed at data quality" although
  every check passed. Send date-shifted runs to a throwaway output folder, order the history by the
  time the run was made (not the date it pretended to be), and clear silver and gold after one.
- **A data quality rule over a periodic confirmation checks the latest DUE row per subject.** A
  "capacity confirmed" rule failed every team because any blank row counted, and future periods are
  blank by design. For each subject, take the latest row whose period has started (period start <=
  today) and test that one.
- **Validate, then render.** Report schema validation (PBIR) does not check chart properties - axis
  titles, dash styles, sort-by column, label switches - so a report that validates can still render
  wrong. Prove each changed page by an export or a capture after the deploy.
- **The export API may be refused where the deploy API is not.** `ExportTo` (PNG) answered 403 for a
  report the same identity had just deployed through the Fabric API: export may be off in the tenant
  settings or need the Power BI scope consented. Keep a browser capture of the report canvas as the
  post-deploy render check.

## 5. Power BI inside the app: embed it, and always offer the link

- **Embed** with the canvas Power BI tile control: `AllowNewAPI: true`, `TileUrl` = the report's
  `reportEmbed?reportId=...&groupId=...&autoAuth=true&ctid=<tenant>` link, plus a URL filter;
  `LoadPowerBIContent` true only while its tab is visible. Keep both URLs (report and embed) in a
  settings table, not in formulas.
- **Filter by URL:** `&filter=TABLE/column eq 'value'` (table and column names are case-sensitive,
  the value quoted, the whole thing URL-encoded; `EncodeUrl()` the value). A filter on a column the
  deployed model does not have is ignored with only a warning icon in the filter pane - the report
  shows everything. Verify the filter pane reads "column is value", and test a value that matches
  nothing (every visual blank).
- **When the app supplies the navigation, hide the report's own:** add
  `&filterPaneEnabled=false&navContentPaneEnabled=false` to the embed URL. Inside an app with its own
  tabs and filters, the report's filter pane and page navigator duplicate that chrome. Because the
  embed URL sits in a settings row, the change needs no republish.
- **What users will see the first time - tell the owner before publishing.** Adding the tile has two
  first-use costs, and Studio preview shows neither (it signs in silently):
  1. Every user gets the app's consent dialog again on the next open, now listing Power BI among the
     resources, even users who accepted it before.
  2. In the published player the tile shows "Sign in to view this report" until they select Sign in
     once (a pop-up opens and closes itself); after that every page renders.

  Neither is an error. Say so to the owner before the publish that adds the tile, put a one-line hint
  on the screen beside the tile ("First time: select Sign in on the report"), and say so in the user
  guide. The tile does not render in the Power Apps mobile player.
- **Verify it in the published player with a browser.** Accept the consent dialog, then select the
  tile's Sign in. In Playwright, Sign in sits under a player overlay, so `locator.click()` fails:
  read the button's box and `page.mouse.click(x, y)` at its centre. Then check the report pages
  render with data. The player walk itself is in `references/browser-verification.md`.
- **Always add "Open in Power BI"** (`Launch()` with the same filter on the report URL). It works in
  every player, opens the full report with its pages and filter pane, and is the fallback when the
  tile cannot render. The embedded tile has no export or print: Open in Power BI is the route to
  File > Export (PowerPoint, PDF, Analyze in Excel) and Print, so say so beside the link.
- Viewers need access to the report itself (section 4, licensing); the app grants nothing.

