# Absolute layout: the numbers that get guessed wrong

None of these is visible in the source, and each has shipped a defect past a compile, a marker
check and a full audit suite. Measure in the running app; use static checks as a floor.

## Contents

1. Absolute layout, not nested AutoLayout
2. Text width and height (and the unit)
3. Galleries
4. Unclickable controls: z-order and its exception
5. Moving and removing controls
6. Readable, reachable controls
7. What a static geometry audit must do to be worth running
8. Long text: the fit rule
9. Responsive screens: computed geometry or auto-layout containers
10. Theme tokens: decided once, referenced everywhere

---

## 1. Absolute layout, not nested AutoLayout

Two projects built screens from nested AutoLayout containers (`GroupContainer` with
`FillPortions`, `LayoutWrap`, `LayoutGap`) and got "areas cut off", "text invisible" and grey boxes
in Studio and the player - and the result could not be reasoned about from source. Both rebuilt on
absolute `X`/`Y`/`Width`/`Height` (Rectangles, classic Labels with explicit colours, Buttons) on a
fixed design surface, which fixed the reports and made geometry auditable. One project's write-time
hook now blocks `Variant: AutoLayout`. This is team experience, not a platform guarantee.

- **Define shared column positions once**, as globals set in `App.OnStart` (`gblColName`,
  `gblColQty`), so a grid's header, entry row, gallery template and subtotal cannot drift apart.
  A static audit then has to resolve those globals (section 7).
- **Absolute layout on a fixed surface is desktop-only.** A fixed 1366x768 app does not reflow;
  making it responsive is a per-screen rebuild. State the supported size in the in-app help.
  Absolute layout can still be responsive when every coordinate is computed from the app's width;
  section 9 compares that with auto-layout containers.

## 2. Text width and height (and the unit)

**State the unit before quoting a ratio.** A canvas `Size` is in **points**: Size 11 renders at
about 14.7 CSS px. A "chars per font size" ratio means nothing until you say which of the two it
divides by. **A modern Button's `FontSize` is in pixels**, not points (FontSize 13 measured 13 px), and
it pads its caption 12 px a side: five phone bottom-bar captions at 15 px did not fit 360 px as modern
buttons and fit as classic ones (2 px padding). Subtract 24 px from a modern button's width before
fitting its caption (`canvas-controls-and-patterns.md` section 1).

- **Measure the character width; do not assume it.** Measured per CSS px of rendered font size,
  body text ran 0.55 to 0.6 in one app and bold headings approached 0.75. Measured per unit of
  `Size`, another app's layout needed ~8.9 px/char at Size 11 and ~8.1 at Size 10 (about 0.81 x
  Size) - the same order as 0.6 x 14.7 px. A guess of ~6 px/char at Size 11 was about two thirds
  of the measured 8.9. A constant of 0.74 inherited from another project was close to the worst
  case and made a static audit wrong nineteen times in twenty. Font, weight and scaling all move
  the number, so **measure it in your app**: pick a string you can see exactly filling a known
  width in a screenshot of the running app and divide, or let the browser decide
  (`canvas-browser.mjs` `measurefont` prints both units; `clipcheck` reports actual clips).
- **A wrap breaks at word boundaries, so a column must fit the longest WORD**, not the average
  string. Query the real data for the longest value and its longest single word before choosing a
  width. **Separator-joined data is one unbreakable word**: a semicolon-joined address list does not
  wrap - insert a space or line break after each separator before display.
- **Text longer than its box is simply not drawn.** No error, nothing in the compiler, and nothing
  in an overlap audit - the control is exactly where it was told to be. Static approximation, with
  the font size converted to px (`px = Size * 4/3`): characters per line = `Width / (k * px)`,
  lines available = `Height / (1.3 * px)`; flag only where needed lines exceed available lines.
  `k` is an average over a proportional font, so this is a floor, not a guarantee.
- **Descenders clip first; give a single-line label about twice its `Size` in height.** The 1.3
  line-height rule says Size 11 fits in 22 px. In the player, labels 22-24 px tall at Size 11
  clipped - and only the ones containing g, y or p were reported. Height 28 for Size 11 fixed eight
  screens. When one label is reported clipped, check every label of that height and size, and use
  the browser clip check for single-line headers.
- **A Label centres its text vertically by default.** Prose labels then sit mid-box, leaving a gap
  under every title - set `VerticalAlign: =VerticalAlign.Top`. Worse, a centred label that
  overflows **clips both ends**: a 20 px box holding three lines showed only the middle one; four
  lines in a 52 px box bled above and below. Top-align long text and size it for the longest value.
- **Numbers cannot be aligned with spaces.** Padding values with spaces inside one label never lines
  up columns, because the font is proportional - a "1" is narrower than an "8". Use one label per
  numeric column with `Align: =Align.Right`, the header and every value sharing the same `X` and
  `Width`.
- **Make truncation recoverable rather than pretending it away.** When no width fits every value
  (one list had 2,103 names), set `Wrap: =false` so a long value clips on one line instead of
  wrapping into the row below a fixed-height row, and add a `Tooltip` with the full text (Labels
  take `Tooltip`). Section 8 makes this a checked rule for every data-bound label.

### Text that fits vertically

A label whose text is centred and cut at the **top and the bottom** is the commonest text defect
after overflow, and it passed every check until measured. Two causes: a box too short for its font,
and text that wraps in a box that holds one line. Measured in a published player:

- `Size` is points: **px = Size x 4/3**. A rendered line (Arial) is about **1.15 x px**. Text may
  draw into the padding but never past the control's box. One line of Size 13 (17.3 px, a 20 px
  line) needs **Height of about 17 or more**; Size 26 in a 20-high box is cut at both ends.
- `check-canvas-format.mjs` reports `text-cut-vertically` when one line does not fit
  (`floor((Height + 3) / (1.15 x px)) < 1`; the 3 px tolerance passes Size 13 in an 18-high box), and
  counts wrapped lines the same way: `lines = floor((Height + 3) / (1.15 x px))`. It no longer
  counts a box too short for one line as one line.
- **A one-line cell holding data: `Wrap: =false` plus a `Tooltip`** reading the same columns. With
  Wrap on, a value wider than the box wraps to a second line the box cannot show and the centred
  text loses both ends - nothing readable is left. With Wrap off it is cut at the right edge and the
  tooltip shows the rest. The check reports `one-line-box-wraps` when the box fits one line, Wrap is
  on, there is no Tooltip, and the value can exceed the width; Wrap off with a matching Tooltip is
  accepted as remedy (a) (section 8).
- **A title that shows data** (a record name in a header, a card heading) needs room for two lines,
  or one line with Wrap off and a tooltip. Decide which per title; never a one-line box with Wrap on.
- **Prose** (a hint, an explanation, an empty state) is literal text: count its lines at the design
  width, not at the width you are looking at. A paragraph that wraps to three lines in a 44-high box
  (two lines at Size 11) is `literal-text-overflow`. Top-align it (`VerticalAlign.Top`) and give it
  the lines it needs.
- **In the running app**, the walk's `clipcheck` step now measures the rendered text against the
  box that clips it and reports `text cut Npx top+bottom` - centred overflow of less than a line at
  each edge was invisible to the old whole-line count. In one published app it found 14 cut labels
  the old check missed.

## 3. Galleries

- **A vertical gallery draws its scrollbar INSIDE its width**, over the last ~16px of every row,
  once it has more items than fit. A child flush to the right edge looks right with two rows and is
  covered with six (an amount column read `9.` for `9.38`). **Usable row width is `Width - 16`.**
- **The viewport must be a whole number of row pitches.** Pitch is `TemplateSize +
  TemplatePadding`, and **`TemplatePadding` defaults to 5 when unset**: measured in the player, a
  gallery with `TemplateSize: 44` and no padding rendered rows 49 px apart with the first at y=5.
  Power Apps draws the row that does not fit and clips it at the gallery's edge, slicing through its
  text - it reads as a rendering fault, not "scroll for more". In one app all 31 literal-height
  galleries had been sized on `TemplateSize` alone and sliced their last row; in another, 29 of 33
  vertical galleries used `Height: =Parent.Height - N`, which hides the remainder from any static
  check. Make heights a multiple of the pitch, or trim the padding.

```yaml
- galOrders:
    Control: Gallery
    Variant: Vertical
    Properties:
      TemplateSize: =44
      TemplatePadding: =5          # state it: the default is 5, not 0
      Height: =5 * (44 + 5)        # five whole rows
```

- **Gallery header labels sit outside the gallery, in screen coordinates**: header `X` = child `X`
  + gallery `X`. A header placed by eye drifted 16 px from its column.
- **A list can end up with less room than one row** on a crowded tabbed screen (112px for a 156px
  row: no entry was ever fully visible). Layout fix, not arithmetic: put the always-open entry form
  behind a button - reading is the common case - and reuse the screen's existing modal pattern.
- **Row-level clicks.** Gallery-level `OnSelect` did not fire reliably on a row click in the player
  in two apps. Give each row its own button. Observations on transparent buttons disagree: a button
  with `Appearance.Transparent` / a Transparent fill received no clicks in two apps, while another
  used a text-less full-row button declared last in the template successfully, and a text-less
  Subtle-appearance button drawn last over a KPI tile is a deliberate pattern in a fourth. The safe
  default is a visible per-row button ("Open"); if you overlay, give the button a real (even subtle)
  fill, declare it last, and prove it by clicking it in the published app. Where the row's own
  `OnSelect` is used, every template child written in source needs `OnSelect: =Select(Parent)`, or a
  click on it reaches nothing (`canvas-controls-and-patterns.md` section 7).
- **A gallery keeps every row in the DOM well past its viewport.** Automation that counts DOM hits
  or compares rectangles is fooled; use `elementFromPoint` and viewport bounds.

- **Padding sits above, between and below the rows.** Two rows of `TemplateSize: 56` with
  `TemplatePadding: 4` need `2*56 + 3*4 = 124` px, not 112, or the second row's bottom is clipped
  (seen on chip galleries). Height for n whole rows: `n*TemplateSize + (n+1)*TemplatePadding`. A
  wrapped two-line label at size 11 needs `PaddingTop`/`PaddingBottom` 0 or about 46 px.

## 4. Unclickable controls: z-order and its exception

**Declaration order in `.pa.yaml` is z-order.** An interactive control declared **before**
decoration that overlaps it is painted underneath, and the click lands on the decoration - which
has no `OnSelect`, so nothing happens. One app's "Edit" button was 72% covered by two status pills,
centre included: the only route to editing that record had never worked, for anyone, through
seven audits and four rounds of user testing.

- **Declare interactive controls after nearby decoration**, and do not rely on that alone - give
  them geometry that does not overlap, so paint order stops mattering.
- **Ask the browser**: for every focusable control, does `document.elementFromPoint` at its centre
  return that control? (`canvas-browser.mjs` scenario step `{"deadclick": "screen-name"}`.)
- **Labels swallow clicks.** A Label, Rectangle, Image or HtmlViewer declared after an input it
  overlaps is a finding, not a style choice.
- **A whole panel can be covered, and every check says fine.** A tab body declared before the
  screen's content card rendered blank: the geometry audit, the marker check and the accessibility
  snapshot all passed, because the controls existed; only a screenshot showed it. Fixed order per
  screen: background card, tab bodies, overlays last; a help overlay after any panel added later.
- **Hide what an overlay covers.** Give each input under an overlay panel
  `Visible: =<its own condition> && !locOverlayOpen`. A push can put a control above the panel
  whatever the source order: a control whose type changed in source was rebuilt at the top of the
  draw order, and the form's input under the panel took the clicks (`elementFromPoint` proved it).
  Source-order checks cannot see this; `check-published-order.py` on the downloaded app can, and a
  `deadclick` step with the overlay open confirms it.

**The exception: modern (Fluent/PCF) input controls paint over a gallery whatever the declaration
order.** A search-results gallery could not overlay a form built from modern inputs; the inputs
showed through. Do not design a dropdown-style results list over modern inputs - push the form down
with a hidden spacer whose `Height` equals the list's, added to the `Y` of every control below:

```yaml
- recResultsSpacer:
    Control: Rectangle
    Properties:
      Visible: =false
      Height: =If(Len(txtSearch.Value) >= 2, galResults.Height, 0)
- txtNotes:
    Control: TextInput
    Properties:
      Y: =txtSearch.Y + txtSearch.Height + 8 + recResultsSpacer.Height
```

**A button that clicks only at one edge is covered by something conditional.** A 900x20 empty-state
label, shown only while a setting was blank, lay across two buttons, so they clicked only at their
top edge. A click that works "intermittently" by data or configuration state means a conditional
overlap. Put hints above or below a button row, never across it.

**Gate tab content on `Visible`, not only `DisplayMode`.** Two buttons gated only by `DisplayMode`
were both visible and stacked at identical coordinates on different tabs, so a click could hit the
wrong handler. A control missing its tab condition in `Visible` draws over every other tab.

## 5. Moving and removing controls

- **A layout fix can relocate the collision.** A Clear button moved off one control landed on a
  checkbox and, being later in document order, covered it - unnoticed for two sessions. After any
  move, re-check the new neighbours.
- **Removing a control means recomputing the stack below it.** Removing two fields left a note
  overlapping a dropdown by 8 px. Re-derive the `Y`/`Height` stack of the whole column.
- **The same `Y` on many screens is not the same slot.** A banner placed at one `Y` on seven
  editors landed inside each screen's 72 px header. Check each screen's header height, or reuse an
  existing control's proven slot (merging into an existing banner worked).
- **After a scripted layout edit, diff every coordinate.** A re-layout script kept a "current tile"
  variable it never reset, so every control after the last tile inherited its offset and half a
  screen moved 807 px right, off-canvas. Nothing overlapped, so seven audits, a clean compile and a
  marker check passed; a person found it by looking. Diff `X`/`Y`/`Width`/`Height` of every control
  against the pre-change file, and when a script went wrong, restore the file from git and re-run
  the fixed script rather than hand-patching forward.

## 6. Readable, reachable controls

- **Subtle or white-palette modern buttons on a dark header are unreadable** (grey chips on a navy
  bar). Nav items, tabs and back-links worked as classic Labels with an explicit `Color`, an
  `OnSelect` and `TabIndex: =0` (Labels are not in the tab order otherwise). To add a count badge
  without re-laying out every screen, put it in the label text ("Approvals (3)", capped at "9+").
- **Set an explicit, contrasting `Color` on every Label over a coloured fill.** Implicit colour gave
  grey-on-grey text, and empty tiles drawn light grey with grey text read as "missing data". Make
  an empty state white with a border and dark text.
- **Measure inherited colours for contrast.** A carried-over orange scored 3.32:1 on white and
  failed WCAG AA (4.5:1); a darker token passed at 5.02:1. Let colour reinforce a text label, never
  replace it.
- **A disabled control must say why**, with a hint label beside it. A disabled button with no
  reason, or one enabled only by typing in a box far away, is filed as a bug.

### Accessible names and contrast

`scripts/check-canvas-format.mjs` checks both from source, offline, at write time (`--hook`). That
check is the first of two: after a push, the canvas authoring server's own accessibility checker
reads the live Studio session and is the second check. Run both; neither stands in for the other
(what the server's checker reports has not been measured here).

- **`no-accessible-name`.** A screen reader announces an input, or a clickable control that shows
  no text, as "edit" or "button" with nothing else, unless `AccessibleLabel` is set. (A classic
  Button has no `AccessibleLabel`: its name is `Text`.) A label drawn
  beside an input is not associated with it in canvas. Flagged: every visible input (text, number,
  combo box, dropdown, date picker, toggle, slider, radio, list box) and every icon, image or shape
  with an `OnSelect` - including an empty `AccessibleLabel: =""`, which is right for a decorative
  image and wrong for anything clickable - and a button whose text is empty. Buttons and labels with
  text are named by it and are not flagged. A shape that only repeats the click of a labelled
  control (a row's click pad, a scrim that closes a menu) may instead leave the tab order with
  `TabIndex: =-1`. Measured on one 9-screen app: 101 controls needed a name, 16 had none - six
  clickable home tiles, a capacity cell and the menu scrim on every screen.
- **`low-contrast`.** The text's `Color` against what is actually behind it: its own `Fill`, else
  the nearest earlier sibling (a rectangle, gallery, container, or label with a fill) whose box
  contains the text's centre, else the parent gallery's `TemplateFill` or `Fill`, else the
  container's, else the screen's (white by default). Colours resolve through `RGBA`, `ColorValue`,
  `ColorFade`, `Color.*` and the app's colour tokens (`Set` in `App.OnStart` or Named Formulas); a
  half-transparent fill is composited over what is under it. WCAG minimums: 4.5:1, or 3:1 from
  18 pt or 14 pt bold. Checked at the configured screen width and at 390 px, since a backdrop can
  move with the layout. Branches of the same `If` in `Color` and `Fill` are paired (a selected chip
  is white on navy, an unselected one navy on white); one bad branch is a finding.
- **Not examined is not a pass.** A colour read from data (`LookUp(colStage, ...).Bg`), a theme
  default (no `Color` set), an image, HtmlViewer or modern button behind the text, a `Color` and
  `Fill` that depend on two different conditions, or a backdrop whose geometry depends on data
  (`Height: =CountRows(...) * 60`) leaves the text unexamined; the summary counts these separately.
  A sibling whose `Visible` is a condition the text itself (or an ancestor) also requires is taken
  as shown with it. When every backdrop it could have passes, the text counts as examined. The same
  app: 373 examined, none below the minimum, 96 not examined (mostly cards whose height grows with
  their rows). Check the unexamined ones in the running app or with the server's checker.
- **`literal-text-overflow`.** A caption or hint the app writes itself (strings joined with `&`,
  chosen by `If`/`Switch`) is measured like data (section 8) at the configured screen width. The
  same app had two: a 168-character legend and a 63-character hint, each needing two lines in a
  40 px box sized for one. Text that includes a count, a date or a variable is not literal and is
  left to the data rule.
- **Layout constants from Named Formulas resolve.** `lyW = Max(App.Width - 18, 320)`,
  `lyPhone = lyW < 700`, `If(lyPhone, 14, 28)`, `Mod` and `RoundDown` are evaluated at the screen
  width given, so geometry written that way is measured rather than skipped. An `If` whose
  condition still does not resolve takes the smaller branch, as before.

- **Not every accessibility finding is a tab stop.** Non-interactive labels and rectangles flagged for
  `TabIndex` stay out of the tab order (a tab stop on them is a dead keyboard stop); galleries and
  every control that acts take one. When a layout checker evaluates a navigation height variable as 0
  at phone width, derive the positions from that variable explicitly so the checker and the player
  agree.

## 7. What a static geometry audit must do to be worth running

`scripts/check-canvas-overlap.mjs` implements the rules below; run it over the whole `Src` folder
after any layout change, and wire `--hook` so a write that puts a control over another is refused
at once. In a git repo the write-time hook lists the findings that edit introduced first ("N NEW since
the last commit"), then those already committed: measured, a new label covering a button shipped
unnoticed among a file's existing overlap errors. It reports `overlap` (two text-bearing or interactive controls that can be on screen
together), `covers-control` and `hidden-under` (decoration declared after a button or a label, so
the click or the text is lost), and the warnings `off-canvas` and `outside-row`. Each finding names
both controls, their lines, which one is drawn on top, the two conditions, and the layout (the
`If` branch) it occurs in. Its first run on a real 700-control app found five real overlaps,
including a count label that a card declared after it had hidden since the screen was built, and a
mentor search panel that could open over the manager's (the app closed one when the other opened,
but no `Visible` said so - the fix was to write the rule into `Visible`, which makes it provable).

- **Compare across `Visible` conditions.** An audit that only compares controls sharing the same
  `Visible` expression missed seven overlaps a user found in an afternoon. An always-visible control
  is in every group. Two groups are compared unless their conditions are **provably exclusive**
  (same local against different literals, `A` vs `!A`, `A || B` vs `!A && !B`); anything not
  provably exclusive is concurrent.
- **Compare each geometry branch under its own condition.** `Y: =If(locType = "on", 140, 100)` is
  140 only while `locType = "on"`; comparing every branch against every control without that
  condition produced 44 false warnings on one screen. Numeric tests are conditions too: `x > 0`
  against `x = 0` is exclusive, and so is `x = y` against `x <> y` whatever `y` is.
- **Exempt overlays narrowly.** A later control is an overlay only when its `Visible` carries every
  term of the covered control's plus more, or it is driven by a panel local and its group contains
  a full-size backdrop rectangle. A card whose `Visible` is only a role or tab test is body content,
  not an overlay. Whitelist the deliberate text-less button drawn last over a tile. Treat 1-2 px
  touches as rounding. A backdrop with its own `OnSelect` (click outside to dismiss) is still a
  backdrop - counting it as a control produced 259 false overlaps in one app - and the dialog's
  content sitting on it is not an overlap.
- **Text on a shape: background or click target.** Text declared after a non-clickable rectangle
  (a card, or a row background whose only `OnSelect` is `Select(Parent)`) is normal. Text over a
  rectangle with its own `OnSelect` takes the click on the caption - `covers-control` - unless the
  label carries the same `OnSelect`, or a text-less transparent button sits on top of both.
- **Read the resolved count before the finding count.** `check-canvas-overlap.mjs` prints how many
  controls it resolved and warns when under half; a run that resolved nothing exits 2. Layout
  constants after a comment in `App.Formulas` were once lost, nothing resolved, and "0 errors" hid
  real overlaps users could see. The share is also judged per screen file: a new 113-control screen
  that resolved nothing passed while the rest of the app resolved, so any file under half is named
  and the run exits 2 unless it found errors (`check-canvas-format.mjs` does the same for bound text).
- **Check every control against the design surface**, not only against each other: read
  `DocumentLayoutWidth`/`DocumentLayoutHeight` from the live app's `Properties.json` and flag any
  screen-level control extending past it ("runs 775 px past the right edge"). A uniform shift
  creates no overlap and only this check sees it. Include the shared header and nav band: a button
  moved into it overlapped nav text unseen.
- **Resolve what the layout is written in, and print what you could not.** Read numeric globals set
  literally in `App.OnStart` (longest name first, so `gblGutterWide` is not read as `gblGutter`),
  and resolve simple arithmetic on `Parent.Width`/`Parent.Height` for direct children of a screen -
  never inside a gallery, where `Parent` is the row. One audit resolved only literals and skipped
  353 of 367 controls; reading the globals cut that to 14 and surfaced 8 real overlaps at once.
  Another skipped 450, including the actual offender. Print the skip count every run and make the
  runner show it, not only the finding count. If the audit cannot resolve a high-risk bar (nav),
  keep that bar at literal coordinates.
- **Visit gallery children, and group by parent.** A parser that consumed a control's whole block
  skipped every control in a gallery template (272 in one app) - where row buttons and dense layouts
  live. Check them against the row bounds: `Width - 16` wide and `TemplateSize` tall. Group controls
  by **parent**, not indent depth: two galleries' templates sit at the same depth in different
  coordinate spaces, and grouping by depth produced 57 phantom overlaps.
- **Parse the YAML the way it is written.** Read multi-line plain scalars to the end (a `Text:
  =If(cond,` whose branches continue below let a 163-character sentence pass the fit check), and
  read block-scalar `Visible: |` (read as missing, it put two mutually exclusive controls in the
  always-visible group).
- **Fit-check formula text with its longest literal.** A `Text` that is an `If()` or concatenation
  still draws real words; its longest double-quoted literal is a lower bound on what is drawn, so
  flagging on it cannot cry wolf. Exclude `Text()` format arguments (`"[$-en-US]0.00"`) and literals
  with no letters, or every date and number cell is flagged.
- **Skip text-free controls in overlap checks.** A card is a Rectangle drawn behind its contents as
  a sibling and overlaps every label on it by design; without this rule one screen reported 40
  false pairs.
- **Compare hidden lines, not raw pixels.** Every label's line box is a few px taller than its box;
  a pixel comparison reports the whole app.
- **Prove the check red against geometry that shipped broken** before trusting it green - and
  restore the WHOLE pre-fix state for that test: moving one control back after the fix also moved
  its neighbours, and the mutation proved nothing.

Measured against a running player the same day, one static audit flagged 20 clipped labels (0 of
13 checked were real) and missed the 1 real clip, because that label's `Text` was a formula. The
browser is the authority; the static audit stops the obvious cases reaching a user.

## 8. Long text: the fit rule

**A label bound to data shows whatever the data holds.** The screen is laid out with sample values;
the first real record with a 60-character name wraps onto lines a fixed-height gallery row does not
have, and the row shows half a sentence. Nothing reports it: the compile passes, the app runs, and
every audit that reads literals is satisfied. Two earlier apps carried this defect throughout (58
and 95 gallery labels flagged on a first run); the third avoided it only because the rule existed.

**The rule:** every text control whose `Text` reads data either fits the widest value its
expression can produce, or carries one of the four remedies below. `scripts/check-canvas-format.mjs`
enforces it from source, before a compile, and as a PostToolUse hook.

```bash
node scripts/check-canvas-format.mjs canvas/<app>/Src --schema canvas/text-fit-schema.json
node scripts/check-canvas-format.mjs --selftest
```

Exit 0 clean, 1 findings, 2 nothing examined (no files, no data-bound label, or none of them
measurable) - which is not a pass. Every run prints how many text controls it examined, how many
read data, and how many it could measure, and warns loudly when under half were measured; read
those numbers, not only the finding count. Measured: a `//` comment in `App.Formulas` once glued
itself to the next statement, the layout constants after it never evaluated, and a 33-screen app
reported "0 measured, 225 not measurable" with no findings (fixed in 0.27.0: comments are stripped).

**The room** (classic Label defaults when a property is absent: Size 13, padding 5, Wrap on;
the modern Text control: Size 14, no padding):

```
px        = Size * 4/3                                   (Size is in points)
fitLines  = floor((Height + 3) / (px * min(LineHeight, 1.15)))   (under 1: text-cut-vertically)
lines     = Wrap ? fitLines : 1
room (px) = (Width - PaddingLeft - PaddingRight) * lines * (lines > 1 ? 0.9 : 1)
need (px) = widest text in em * px * (1.06 if Semibold/Bold)
```

`Width`, `Height` and `Size` are resolved through numeric globals set in `App.OnStart` (or Named
Formulas), `Parent.Width`, `Parent.TemplateWidth`/`TemplateHeight` in a gallery, `Min`/`Max`, and
other controls' properties. An `If()` in a geometry property takes its smaller branch. What cannot be
resolved is counted as "not measurable" and printed.

**The widest text** an expression can produce, in em (multiples of the font size):

- literals are measured character by character with approximate proportional-font widths;
- a choice column is measured by its real labels (the schema lists them);
- a text column is costed at its maximum length times **0.56 em** per character - wider than
  typical mixed-case text (about 0.5 em), so the check errs toward "does not fit";
- `&` adds, `If`/`Switch`/`Coalesce` take the widest branch, `Text(x, "fmt")` is the format's
  length, numbers and dates are short, `Concat()` of rows is unbounded;
- `Left(x, n)` cuts to n; inside `If(Len(x) > n, ..., x)` the last `x` is at most n; `With({v: x}, ...)`
  carries `x`'s width into `v`;
- a gallery over a collection is measured from the formula that builds the collection
  (`ClearCollect(col, ForAll(src As r, {Name: ...}))`, `AddColumns`), anywhere in the app.

Calibrate the 0.56 for your font with `canvas-browser.mjs measurefont` and `--char-em`. Measured
character widths ran 0.55 to 0.6 em in two apps (section 2); a value below the truth lets real clips
through. The check is still a floor: confirm a borderline case in the running app, where
`canvas-browser.mjs clipcheck` reports what actually clipped.

**Where the lengths come from.** `--schema` takes a JSON file:

```json
{
  "overrides": { "Quantity": { "maxLength": 2, "reason": "the quantity input allows 1 to 99" } },
  "tables": { "Requests": { "Title": 200, "Status": { "values": ["Open", "Waiting on Approval", "Closed"] } } },
  "columns": { "Title": 200, "Notes": { "maxLength": 2000 } }
}
```

`tables` is looked up first, for the table the gallery's `Items` reads (by display collection name,
logical name or entity set name); `columns` is the fallback (a name shared by tables keeps the
longest). `overrides` wins over both: a limit the **app** enforces that is tighter than the column
(an input's `Max`, a generated name's pattern). Give each override its reason and keep it next to
the input that enforces it. Generate `tables` and `columns` read-only from Dataverse metadata:
`StringAttributeMetadata` and `MemoAttributeMetadata` give `MaxLength`; `Picklist`/`Status`/`State`
attributes give the option labels (`$expand=OptionSet($select=Options)`); integer and decimal columns
give `MinValue`/`MaxValue`, whose digit count (plus separators) is the length. Without a schema the
length is guessed from the column name (notes and descriptions 2000, emails 200, names and titles
100, status-like columns 30) and every such finding says so.

**The four remedies.** A gallery row is fixed height unless the gallery is flexible-height, so in a
row only (a) and (c) work; (b) needs a flexible-height gallery; (d) is for detail panes.

(a) **Clamp with an ellipsis, and show the full text on hover.** Use the room the check printed:

```yaml
- lblRowTitle:
    Control: Label
    Properties:
      Text: |
        =With({v: ThisItem.Title},
          If(Len(v) > 36, Left(v, 33) & "...", v))
      Tooltip: =ThisItem.Title
      Wrap: =false
```

Write the clamp as a block scalar: `{v: ...}` holds a colon-space, which breaks a single-line value.
The Tooltip must read every column the clamped text reads - a tooltip showing the email does not
reveal a cut-off name, and the check reports that as `clamped-without-full-text`. The short form
is accepted too: `Wrap: =false` with a `Tooltip` that reads the same columns, no clamp - the value
is cut at the right edge on its one line and hover shows it all. `Wrap: =false` without a tooltip
is still `text-overflow`.

(b) **Let the row grow.** A flexible-height gallery with `AutoHeight` on the label; everything below
it in the template is positioned from it (`Y: =lblBody.Y + lblBody.Height + 4`). `AutoHeight` in a
fixed-height gallery changes nothing - the row still clips (`autoheight-in-fixed-row`).

```yaml
- galNotes:
    Control: Gallery
    Variant: VariableHeight    # the flexible-height variant; confirm the name a Studio-inserted one writes
    Children:
      - lblBody:
          Control: Label
          Properties:
            Text: =ThisItem.Notes
            AutoHeight: =true
            VerticalAlign: =VerticalAlign.Top
```

(c) **Open the record.** Clamp as in (a) and give the label (or the row's button) an `OnSelect` that
opens a detail view showing the full value. The check accepts `OnSelect` in place of a Tooltip.

(d) **Scroll inside a detail pane.** Outside a gallery, a tall label with `Overflow: =Overflow.Scroll`
and `VerticalAlign: =VerticalAlign.Top` shows long text in place. Never in a gallery row: the wheel
then scrolls the label instead of the list (`scroll-in-gallery-row`).

**As a hook.** `check-canvas-format.mjs --hook` reads the edited file from the hook payload, reads
the rest of `Src` (collections built on other screens), and blocks (exit 2) only on findings that
rest on known lengths: set `"textFitSchema": "canvas/text-fit-schema.json"` in
`.claude/hooks/standards.config.json` so it knows them. Without a schema a guessed length never
blocks a write; the CLI still reports it.

## 9. Responsive screens: computed geometry or auto-layout containers

One app for desktop, tablet and phone has two workable routes. Choose per app, before the first
screen, and do not mix them on one screen.

| | Computed geometry | Auto-layout containers |
|---|---|---|
| How | absolute `X`/`Y`/`Width`/`Height`, every value a formula over layout values derived from `App.Width` | `GroupContainer` with `Variant: AutoLayout`; children sized by `FillPortions`, minimums and alignment; the platform places them |
| Strength | exact control; the overlap, text-fit and format checks in this skill can resolve every box; easy to reason about from source | reflows by itself, including at widths nobody tested; what Microsoft's canvas generators produce |
| Cost | every screen computes a phone branch and a wide branch; nothing reflows that you did not write | positions are decided at render time, so the geometry checks here cannot see them; more ways to clip silently (below) |
| Measured here | yes - one multi-screen management app, published and checked at 1440 and 390 px | no - written from Microsoft's documentation and its plugin's layout rules; confirm in your tenant |

Either route needs **Scale to fit turned off** (Settings > Display) so `App.Width` follows the
window. Display settings are not in `.pa.yaml`; check them in Studio.

### Computed geometry (measured)

Define the layout once as named formulas in `App.Formulas`. Named formulas recalculate when the
window is resized; a variable captured with `Set()` in `OnStart` or `OnVisible` does not, so never
hold layout in a variable:

```
lyW = Max(App.Width - 18, 320);                     // 18: the vertical scrollbar takes width
lyPhone = lyW < 700;
lyNarrow = lyW < 1180;
lyPad = If(lyPhone, 14, 28);
lyCW = Min(lyW - 2 * lyPad, 1360);                  // content width, capped on wide monitors
lyX = (lyW - lyCW) / 2;                             // centred content column
lyGap = If(lyPhone, 14, 24);
lyMainW = If(lyNarrow, lyCW, lyCW - 380 - lyGap);   // the side panel stacks below when narrow
```

Controls read only these: `X: =lyX`, `Width: =lyMainW`, `Height: =If(lyPhone, 58, 40)`.

- **Subtract the scrollbar.** Without the 18 px allowance a scrolling screen showed a horizontal
  scroll bar at every width.
- **A screen that grows taller than the window needs the same allowance on its own `Width`.** A
  report or print screen whose `Height` exceeds `App.Height` gets a vertical scrollbar of about 17 px,
  and a screen `Width` of `App.Width` (or a layout width floored without the allowance) then also
  scrolls sideways. Three published screens were fixed with:

  ```yaml
  Width: =If(Self.Height > App.Height, lyW - 18, lyW)
  ```

  Walk a growing screen at desktop width too, and check for sideways scroll there, not only at phone
  width (`viewport` step, below).
- **A phone branch is a second design, not a squeeze.** Rows that hold three facts side by side
  need a taller phone template with the facts stacked (a ranked list's phone rows grew to 104 px; a
  capacity cell's detail went from one line to three). Filter chips on a phone need their own row
  height, and a template wide enough that the scrollbar does not cover the last chip.
- **Use short date formats in narrow cells**; the long format truncated on the phone.
- **The checks see everything**, because every value resolves from the named formulas. Run them,
  then check both branches in the published player (below).

### Auto-layout containers (from documentation; confirm in your tenant)

The shape that Microsoft's generator and documentation converge on: one vertical auto-layout root,
the **only** child of the screen, sized to the screen, scrolling, with every section inside it.
Nothing in this skeleton was compiled here: copy control names, variants and enum literals from
`describe_control` in your tenant, which is the authority.

```yaml
Screens:
  OrdersScreen:
    Children:
      - conOrdersRoot:
          Control: GroupContainer
          Variant: AutoLayout
          Properties:
            LayoutDirection: =LayoutDirection.Vertical
            LayoutOverflowY: =LayoutOverflow.Scroll
            LayoutGap: =16
            LayoutMinWidth: =0
            LayoutMinHeight: =0
            Width: =Parent.Width
            Height: =Parent.Height
          Children:
            - conOrdersHeader:
                Control: GroupContainer
                Variant: AutoLayout
                Properties:
                  LayoutDirection: =LayoutDirection.Horizontal
                  LayoutWrap: =true
                  LayoutMinWidth: =0
                  LayoutMinHeight: =0
                  FillPortions: =0
                  Height: =64
            - galOrders:
                Control: Gallery
                Variant: Vertical
                Properties:
                  Items: =colOrders
                  FillPortions: =0
                  Height: =480
                  TemplateSize: =72
                  TemplatePadding: =8
                Children:
                  - conOrdersRow:
                      Control: GroupContainer
                      Variant: AutoLayout
                      Properties:
                        LayoutDirection: =LayoutDirection.Horizontal
                        LayoutMinWidth: =0
                        LayoutMinHeight: =0
                        Width: =Parent.TemplateWidth
                        Height: =Parent.TemplateHeight
            - conOrdersFooter:
                Control: GroupContainer
                Variant: AutoLayout
                Properties:
                  LayoutDirection: =LayoutDirection.Horizontal
                  LayoutMinWidth: =0
                  LayoutMinHeight: =0
                  FillPortions: =0
                  Height: =56
```

The traps, each of which compiles clean:

- **Anything beside the root escapes the layout.** A header placed as the root's sibling is
  positioned absolutely and can cover the content. Overlays, confirmations and editors go inside
  the root, with their own `Visible`.
- **Minimum sizes default large.** A container's `LayoutMinWidth` and `LayoutMinHeight` default to
  about 250 and 100 px and push a narrow sidebar or cell wider than intended. Set both to 0 on
  every container and give real minimums deliberately.
- **A fixed size is ignored without `FillPortions: =0`.** An auto-layout child with a `Width` or
  `Height` and a non-zero fill portion is resized by the container. Set one or the other.
- **The scroll trap.** A direct child of a scrolling container with `FillPortions: =1` is pinned to
  the viewport height, so its content is clipped rather than scrolled. Direct children of a
  scrolling root take `FillPortions: =0` and a height.
- **A fixed-height container does not grow for its content.** `AutoHeight` on a label inside it
  does not make the parent taller; budget every child, gap and padding at each breakpoint.
- **Gallery rows do not reflow.** A gallery template is classic absolute layout. Give it one
  auto-layout child sized with `Parent.TemplateWidth` and `Parent.TemplateHeight` (they resolve only
  on that direct child), and size the row's content by fill portions inside it. Give the gallery a
  bounded height and let it scroll; do not derive its height from `CountRows`.
- **Horizontal rows need a reflow plan.** Three or more substantive children in a horizontal
  container need `LayoutWrap: =true` or a direction switch below a width
  (`LayoutDirection: =If(Parent.Width < 640, LayoutDirection.Vertical, LayoutDirection.Horizontal)`);
  otherwise they squeeze to unusable sizes on a phone.
- **Breakpoints belong in properties, not variables.** `App.Size` against `App.SizeBreakpoints`, or a
  `Parent.Width` test, written in the property itself recalculates on resize; a `varIsPhone` set in
  `OnVisible` does not - the same rule as the named formulas above.
- **Hide a region by its container.** An emptied container with a fixed height keeps its space;
  set `Visible` on the container. Confirm in the player whether a hidden child releases its space
  in your layout before relying on it.
- **Do not nest scrolling containers**, and do not put a manual-layout container inside an
  auto-layout one.

**What this skill's checks cannot see.** `check-canvas-overlap.mjs` and the text-fit rules in
`check-canvas-format.mjs` resolve literal and formula coordinates. Inside an auto-layout container
the platform decides `X` and `Y` at render time, so those controls cannot be placed, and a clean
result there proves nothing about overlap or clipping. For auto-layout screens, rely on the render
checks below.

### Phone width: App.MinScreenWidth

A screen's default size is `Max(App.Width, App.MinScreenWidth)`, and the player will not let the app
narrower than `App.MinScreenWidth`. At its default the app stays wider than a 390 px phone window:
the layout switches to its phone branch and the page still scrolls sideways. Two measured builds
passed their own phone walks and a blind evaluator, resizing the window, found the sideways scroll
(597 px of content in a 390 px window). Any app with a phone branch sets, in `App.pa.yaml`:

```yaml
App:
  Properties:
    MinScreenWidth: =320
```

`check-canvas-format.mjs` reports an app with an `App.Width <` breakpoint and no `MinScreenWidth`
of 400 or less, and the walk driver measures horizontal scroll after every `viewport` step.

- **Read-only at phone width means values drawn as text, not disabled inputs.** A "read-only on a
  phone" rule built as disabled inputs still looked editable, and a design review scored the fix
  unresolved. Showing each value as a label (no box, a hairline rule under it) closed it.
- **A fixed-width app does not become a phone app by a fix.** A canvas laid out at a fixed 1366
  showed its left 375 px at 390, with sideways scroll. Meeting a 390 px requirement on such an app is
  a scoped redesign of the reading screens into computed geometry (above), not a property change;
  plan and estimate it as one.

### Verifying a responsive app (either route)

Measure in the **published player** at each size the app claims, by performing the task at that
size. Studio's canvas is a fixed design surface and proves nothing about reflow.

```js
for (const [w, h] of [[1440, 900], [1024, 768], [390, 844]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(1500);               // the player re-lays out after a resize
  await page.screenshot({ path: `orders-${w}.png` });
  // then walk the scenario at this size: the primary action must be reachable
}
```

At each size: no horizontal scroll bar on the page; the primary action reachable by scrolling the
screen; no text clipped or overlapping (the sweeps in `browser-verification.md`); tap targets at
least 44 px at phone size; every state shown, not only the empty one. The management app above found
five phone defects this way that no static check flagged: wrapped detail text in a cell, a truncated
meta line, filter chips wrapping and covered by the scrollbar, header chips overflowing, and a
truncated row in a list.

## 10. Theme tokens: decided once, referenced everywhere

**Record the theme before the first screen** (`references/project-setup.md`, section 3): the
organisation's palette and restrictions, fonts, logo and imagery, iconography and symbolism, the
landing page, tone, contrast target and light/dark. Re-theming twenty finished screens is a rebuild;
re-theming an app built on tokens is twenty values in one file.

- **One definition, in `App.pa.yaml`.** Either Named Formulas or `Set()` calls at the top of
  `App.OnStart`, one per token (save one Named Formula in Studio and read back the key it writes
  before scripting many):

```yaml
App:
  Properties:
    Formulas: |-
      clrPrimary = RGBA(11, 83, 148, 1);
      clrText = RGBA(31, 41, 51, 1);
      clrSurface = RGBA(255, 255, 255, 1);
      fntBody = Font.'Segoe UI';
```

  Named Formulas need no `OnStart` and cannot be reassigned; use them where the app allows. Keep the
  same tokens, with their purpose, in a `canvas/theme.json` (`assets/templates/theme.json`) so a
  person can review the palette without reading YAML, and change both together.
- **Screens reference tokens, never literals.** `Fill: =clrSurface`, `Color: =clrTextMuted`. The
  check reports a literal `RGBA()`, `ColorValue()`, `Color.<Name>` (Transparent excepted), hex string
  or `Font.<Name>` in a colour or font property of a screen as `literal-colour` / `literal-font`:
  an error once the app defines tokens, a warning (with a pointer here) before it does.
- **Name tokens by role, not by hue**: `clrPrimary`, `clrTextMuted`, `clrError`, `clrSurface` -
  so a brand change does not leave `clrBlue` holding green.
- **Check contrast per pair, once, at the token level** (text on surface, text on primary,
  muted text on canvas): WCAG AA is 4.5:1 for body text (section 6).
- **Imagery and logos are media, referenced by name** from one place (a token or a single image
  control on a shared header component), so swapping a logo is one change. Record its source and
  licence in `theme.json`.
- **Respect the organisation's own palette and restrictions.** The skill prescribes no brand and
  bans no colour on anyone's behalf; the project's `standards.config.json` holds any colour rule the
  organisation has.
- **Let the design skill choose, and this reference constrain.** Run impeccable `init` before
  the first screen (`references/project-setup.md` section 3; it is a required step), take the
  palette, type scale, spacing and hierarchy from its `DESIGN.md`, express them as the tokens above,
  and run its `critique` on the published screens' screenshots at desktop and phone width before
  calling the look done.
- **Use the width.** A desktop layout that is one stretched column at 1440 px reads as unfinished:
  at desktop width show a table (several columns) or list plus detail side by side; at phone width
  stack them.
- **Wrap names at phone width; do not cut them.** An asset or person name truncated with an
  ellipsis at 390 px failed acceptance in a measured build even though a tooltip existed (there is
  no hover on a phone). Give the row a flexible height or a second line for the name.
- **One date format across the app**, defined once as a token (`fmtDate = "dd mmm yyyy"`), used by
  every label, gallery and email.

### Restyling an existing app

A restyle (a new palette, a new font, a layout conversion) changes values every screen reads, so
its faults appear on screens nobody edited. Three measured on one app:

- **A wider font clips text that fitted.** Moving the body face from Lato to Arial clipped text in 4
  places over about 30 screen states, and only a walk of the published player found them; the static
  fit model uses one character width for every face. After a font change, run the walk's
  `clipcheck` over every reachable screen and state, at desktop and phone width.
- **A layout conversion can blind the geometry checks.** Converting literal geometry to fluid
  expressions took one project's own geometry audit from 72 skipped controls to 246, and it passed.
  Record the skipped and unresolved counts of every geometry check before the restyle and show them
  unchanged after (`audits.md` section 2); the bundled checks fail a screen file under half
  resolved.
- **Two tokens mapped to one value erase a distinction.** Mapping a new palette onto the existing
  token names gave `clrInfo` and `clrAccent` the same value, and two pairs the app told apart by
  colour (resource or purchase, employee or contractor) became one colour. `check-canvas-format.mjs`
  warns `same-colour-branches` where an `If` or `Switch` in a colour property chooses between tokens
  that resolve to the same value. When a new palette has fewer colours than the old token set,
  decide which distinctions survive before mapping, not after.
