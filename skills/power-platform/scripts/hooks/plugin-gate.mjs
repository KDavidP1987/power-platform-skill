// Stop hook shipped with the PLUGIN (hooks/hooks.json at the plugin root), so it runs whenever the
// plugin is enabled - no project harness needed.
//
// Why: in a measured build the agent never ran the design-first and planning steps the skill calls
// required (not one mention in 72 minutes), and the project-level design gate never ran because the
// harness is installed only "when the person agrees" and nobody was present. Guidance an agent can
// skip is not a gate; this is.
//
// A Stop gate alone produced a report, not compliance: in a live test the agent listed the missing
// steps and ended. So the same script also runs BEFORE tools (--pre, PreToolUse) and refuses work done
// out of order, which is when doing the step is cheapest:
//   A. no screen .pa.yaml (canvas Src/, not App.pa.yaml) is written, by a file tool or a shell command,
//      until DESIGN.md and design/prototype.html exist - impeccable first. Only for a NEW app (its Src
//      holds fewer than three screens), so maintenance of an established app is never held up;
//   B. no table deploy (deploy-tables.py without --plan) until the plan exists: a DOD plan in docs/dod/
//      when dod is installed, otherwise docs/acceptance-contract.md filled in (not the bare template).
//   C. no `pac solution import` while the folder holds flows and no clean lint-flows.mjs run over all
//      of them, newer than the newest flow, is recorded in .ship-work/flow-lint.json (non-negotiable 8;
//      deploy-flows.py lints itself, a plain import did not).
//   D. select before apply (must-hold 12): no Dataverse write (POST, PATCH, PUT, DELETE to /api/data/)
//      sent inline from a shell command, and no script written that sends one without a plan mode
//      (--apply, -Apply, --plan, -WhatIf, a dry run). deploy-tables.py and seed-data.py also refuse an
//      apply that no matching plan preceded.
// The Stop gate blocks up to three times per session (counted per session_id in the temp folder), so
// one listed summary does not end the build; after that it lets the stop through and writes the gaps
// to stderr, so it can never trap a session.
//
// Scope (references/rules-and-scope.md has the full matrix): every message starts with the surfaces it
// applies to - [Canvas], [Power Pages], [Power BI], [Dataverse], [Power Automate], [Fabric] - and each
// rule is silent outside them. The project harness's audit-stop.mjs calls evaluate() itself, so a
// harnessed project gets exactly these rules once (this Stop hook stands aside there).
// The build gate does nothing (exit 0, no output) unless the folder builds a designed surface (canvas
// source, a Power Pages site folder, a Power BI report under fabric/) or has a fabric/ folder (the
// token rule only). A Dataverse-only or model-driven solution gets no build gate.
// It never loops (stop_hook_active), stands aside when the project harness's own audit-stop hook is
// installed, and can be turned off with "pluginGate": false in .claude/hooks/standards.config.json or
// scripts/canvas-app.json. Otherwise it blocks the stop once, with every missing step in one reason:
//   1. DESIGN.md (root or docs/)                   - impeccable init
//   2. design/prototype.html (canvas source)       - the HTML design pass
//   3. docs/design-critique.md, once shipped        - impeccable critique of the published screens
//   4. docs/review.md, once shipped                 - the independent reviewer
// A Power Pages site in git (a folder with website.yml) counts as a build and as shipped: it needs
// DESIGN.md, the critique at 30/40 or more (or a stated reason), and a review (docs/review.md or
// docs/review/*.md) covering identity, the profile page, permission scope, the Web API and refusals.
//   5. no access token written to a file or to shared storage (lakehouse, OneLake), including a
//      token file placed there over REST
// The plan is the acceptance contract, or a DOD plan when the person chose DOD; neither is demanded
// at the stop (a measured build spent four times the cost of the one before it on an open-ended
// DOD plan, so DOD is opt-in since 0.20).
//
// Three run checks apply in any Power Platform project (any surface above, a solution or table
// definitions, flows, .ship-work or canvas-app.json), harness or not, read from the session transcript.
// They are silent in every other folder, so the plugin changes nothing in unrelated projects:
//   R1. background shell work still running (a command started with run_in_background whose
//       completion has not arrived): a headless run ends with the turn and kills it; a measured build
//       lost two legs this way. Wait for it, then end the turn.
//   R2. no person present (a headless run: entrypoint sdk-*, or "unattended": true in
//       scripts/canvas-app.json) and the last message asks the person a question: take the
//       recommendation, record it, carry on. A measured build stopped three times to ask questions
//       it had already answered with a recommendation.
//   R3. the seed is not proven back: production data was written (a walk with --allow-writes logs
//       each one in .ship-work/writes.json) and there is no clean seed check (seed-data.py check,
//       which records .ship-work/seed-check.json) newer than the last write, or the last check found
//       drift. Two measured builds handed back with their own test edits still in the seed rows; one
//       said "the final seed check showed no drift" after walks that ran later returned seeded loans.
//       A build with no seed file (a Power Pages site over existing tables) is asked instead for
//       docs/test-rows.md written after the last write; there is nothing to re-seed.
// After tools (--post, PostToolUse on Bash and PowerShell) it keeps the build to its budget, with
// numbers rather than advice: every 40 shell calls it reports the count (a measured lead made 472
// single calls, each re-sending the whole conversation) and points at the batched tools, and at 45,
// 60, 90 and 120 minutes it reports the elapsed time against the one-hour budget; and once, when
// DESIGN.md is more than 20 minutes old and design/prototype.html is still missing, it tells the lead
// the design helper is past its cap (a measured helper ran 42 minutes). It never blocks.
// Self-test: node plugin-gate.mjs --selftest
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readStdinJson, readFileSafe, loadConfig, canvasSrcDirs } from './lib.mjs';

function readJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch { return null; }
}
function appConfig(root) {
  for (const c of ['scripts/canvas-app.json', 'canvas-app.json']) {
    const j = readJson(path.join(root, c));
    if (j) return j;
  }
  return {};
}
function hasReport(dir, depth = 0) {
  if (depth > 4) return false;
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return false; }
  for (const e of entries) {
    if (e.isFile() && e.name.toLowerCase() === 'definition.pbir') return true;
    if (e.isDirectory() && (/\.report$/i.test(e.name) || hasReport(path.join(dir, e.name), depth + 1))) return true;
  }
  return false;
}
// The project a hook call belongs to: the nearest folder at or above the session's working directory
// that holds the app config or a .git, else the working directory itself. The shell's directory drifts
// (cd canvas/<app>/Src), and a gate that read the config from there missed "pluginGate": false and
// refused a write the project had opted out of.
export function projectRoot(start) {
  let dir = path.resolve(start);
  for (let i = 0; i < 12; i++) {
    if (fs.existsSync(path.join(dir, 'scripts', 'canvas-app.json')) || fs.existsSync(path.join(dir, 'canvas-app.json'))
      || fs.existsSync(path.join(dir, '.git'))) return dir;
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return path.resolve(start);
}
const exists = (root, ...rels) => rels.some((r) => fs.existsSync(path.join(root, r)));
// A sub-folder with its own .git is another project (an umbrella folder of repos): its site, flows and
// design records are not this folder's, so the walks below stop there. A live gate at an umbrella
// folder found a sibling project's site and demanded a design pass for "Power Pages" there.
const ownRepo = (dir) => fs.existsSync(path.join(dir, '.git'));
// A Power Pages site in git: a folder holding website.yml (pac pages download --modelVersion 2),
// up to three levels down, skipping dot folders and node_modules (scratch copies live there).
export function pagesSites(root, depth = 0) {
  if (depth > 3) return [];
  let entries = [];
  try { entries = fs.readdirSync(root, { withFileTypes: true }); } catch { return []; }
  if (depth > 0 && entries.some((e) => e.isFile() && e.name.toLowerCase() === 'website.yml')) return [root];
  return entries.filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules' && !ownRepo(path.join(root, e.name)))
    .flatMap((e) => pagesSites(path.join(root, e.name), depth + 1));
}
// What a folder builds. Every rule below names the surfaces it applies to (references/rules-and-scope.md)
// and stays silent elsewhere. canvas: canvas source; pages: a site folder; bi: a Power BI report under
// fabric/; fabric: a fabric/ folder at all (notebooks, pipelines); dataverse: table definitions or an
// unpacked solution; flows: flow definitions.
export function flowFiles(root) {
  const out = [];
  (function walk(dir, depth) {
    if (depth > 6 || out.length > 500) return;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) { if (!e.name.startsWith('.') && e.name !== 'node_modules' && !ownRepo(full)) walk(full, depth + 1); continue; }
      const rel = path.relative(root, full).replace(/\\/g, '/');
      if (/\.json$/i.test(e.name) && (/^flows\//i.test(rel) || /\/workflows\//i.test('/' + rel))) out.push(full);
    }
  })(root, 0);
  return out;
}
export function surfaces(root) {
  const cfg = loadConfig(root);
  const app = appConfig(root);
  return {
    canvas: canvasSrcDirs(root, cfg.canvasSrcGlob || 'canvas').length > 0 || !!(app.canvasSrc && fs.existsSync(path.join(root, app.canvasSrc))),
    pages: pagesSites(root).length > 0,
    bi: hasReport(path.join(root, 'fabric')),
    fabric: fs.existsSync(path.join(root, 'fabric')),
    dataverse: exists(root, 'solution/src', 'scripts/dataverse', 'dataverse', 'tables.json', 'scripts/tables.json'),
    flows: flowFiles(root).length > 0,
  };
}
// A Power Platform project at all: any surface, the skill's work folder, or its app config. The run
// checks (R1, R2) apply only here, so the plugin changes nothing in unrelated projects.
export function ppProject(root) {
  const s = surfaces(root);
  return Object.values(s).some(Boolean) || exists(root, '.ship-work', 'scripts/canvas-app.json', 'canvas-app.json');
}
// A clean lint-flows.mjs run over every flow, newer than the newest flow file (lint-flows writes
// .ship-work/flow-lint.json). null when proven, else what is missing.
export function flowLintState(root) {
  const files = flowFiles(root);
  if (!files.length) return null;
  const rec = readJson(path.join(root, appConfig(root).workDir || '.ship-work', 'flow-lint.json'));
  if (!rec) return 'no lint-flows.mjs run is recorded';
  if (rec.clean !== true) return `the last lint-flows.mjs run (${rec.at}) found errors`;
  if ((rec.count || 0) < files.length) return `the last lint-flows.mjs run covered ${rec.count || 0} of ${files.length} flows`;
  const newest = Math.max(...files.map((f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } }));
  if (Date.parse(rec.at) + 2000 < newest) return `a flow changed after the last lint-flows.mjs run (${rec.at})`;
  return null;
}

// The design critique must reach the score the measured builds were judged by (impeccable's Nielsen
// total, /40). Three measured site builds scored 30, 29 and 25 while all passing every functional
// check; the difference was polish a fix batch could have closed. A lower score passes only with a
// stated reason ("Below 30 accepted: ...").
export const CRITIQUE_FLOOR = 30;
// floor: the minimum /40 score, or null for no floor. Applied to Power Pages only: the evidence is three
// measured site builds; no canvas or report build has been measured against it yet.
export function critiqueState(text, floor = CRITIQUE_FLOOR) {
  if (!(/\.png\b/i.test(text) && /score/i.test(text))) return text ? 'does not name the screenshots (.png) and a score' : 'is missing';
  const scores = [...text.matchAll(/\b(\d{1,2})\s*\/\s*40\b/g)].map((m) => Number(m[1]));
  if (!scores.length || floor === null) return null;
  const last = scores[scores.length - 1];
  if (last < floor && !/below 30 accepted\s*:/i.test(text)) return `scores ${last}/40, under ${floor}`;
  return null;
}
// What the independent review of a Power Pages site must cover (the measured gaps): who a person can
// claim to be (a third build's reviewer found the profile page let anyone rename the author of what
// they wrote), how wide each table permission reads, the Web API per table, and the refusals.
export const PAGES_REVIEW_TOPICS = [['identity', /identity|impersonat|spoof/i], ['profile page', /profile/i],
  ['table permission scope', /scope|global read|table permission/i], ['Web API', /web ?api|\/_api/i], ['refusals', /refus|403|404|denied/i]];
export function reviewText(root, dirs = [root]) {
  for (const d of dirs) {
    const one = readFileSafe(path.join(d, 'docs', 'review.md'));
    if (one) return one;
    try {
      const many = fs.readdirSync(path.join(d, 'docs', 'review')).filter((f) => /\.(md|json)$/i.test(f))
        .map((f) => readFileSafe(path.join(d, 'docs', 'review', f))).join('\n');
      if (many) return many;
    } catch { /* none here */ }
  }
  return '';
}
// The folders a design record may sit in: the project root, and for each Power Pages site every folder
// between the site and the root (a project holding an app and a site keeps the site's records beside it,
// portal/DESIGN.md and portal/docs/). Nearest the site first.
export function recordDirs(root) {
  const out = [];
  for (const site of pagesSites(root)) {
    for (let d = path.dirname(site); d.length > root.length && d.startsWith(root); d = path.dirname(d)) out.push(d);
  }
  return [...new Set([...out, root])];
}
const designIn = (dirs) => dirs.some((d) => exists(d, 'DESIGN.md', 'docs/DESIGN.md', 'design/DESIGN.md'));
const firstFile = (dirs, rel) => { for (const d of dirs) { const t = readFileSafe(path.join(d, rel)); if (t) return t; } return ''; };

// What this session did, read from its transcript: the design-surface files it wrote and whether it ran
// a build or ship step. The design, critique and review demands apply only to a session that built:
// live gates blocked a read-only analysis, a user-guide edit and a data report, three times each, in
// apps that were already live (null: no transcript, so the session cannot be judged and the gate
// applies as before).
const SURFACE_FILE = /\.pa\.ya?ml$|\.msapp$|[\\/]website\.yml$|[\\/](web-pages|web-templates|web-files|content-snippets|basic-forms|advanced-forms|lists|server-logics?)[\\/]|\.Report[\\/]|\.pbir$|[\\/]design[\\/]prototype\.html$/i;
const SHIP_CMD = /canvas-mcp\.py\s+(hold|push|compile)|canvas-browser\.mjs\s+(save|publish)|\bpac\s+(pages\s+upload|canvas\s+pack|solution\s+import)|deploy-report|compile_canvas/i;
export function sessionWork(transcriptPath) {
  if (!transcriptPath) return null;
  let text = '';
  try { text = fs.readFileSync(transcriptPath, 'utf8'); } catch { return null; }
  const work = { built: false, files: [] };
  for (const line of text.split(/\r?\n/)) {
    if (!line.includes('"tool_use"') || line.includes('"isSidechain":true')) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    for (const c of e.message?.content || []) {
      if (c.type !== 'tool_use') continue;
      const ti = c.input || {};
      if (/compile_canvas|publish/i.test(c.name || '')) work.built = true;
      if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(c.name) && SURFACE_FILE.test(String(ti.file_path || ''))) {
        work.built = true; work.files.push(String(ti.file_path));
      }
      if (/^(Bash|PowerShell)$/.test(c.name)) {
        const cmd = String(ti.command || '');
        if (SHIP_CMD.test(cmd) || shellScreenWrite(cmd)) { work.built = true; work.files.push(cmd.slice(0, 200)); }
      }
    }
  }
  return work;
}

// DOD counts as installed when the plugin list or a skill folder names it.
export function dodInstalled(env = process.env) {
  const homes = [env.CLAUDE_CONFIG_DIR, path.join(os.homedir(), '.claude')].filter(Boolean);
  for (const h of homes) {
    if (/"dod@/.test(readFileSafe(path.join(h, 'plugins', 'installed_plugins.json')))) return true;
    if (fs.existsSync(path.join(h, 'skills', 'dod', 'SKILL.md'))) return true;
  }
  return false;
}

// A token written to a file or to shared storage. Heuristic, line based: a line naming a *token*
// variable next to (within two lines of) a write to a file or a lakehouse / OneLake path. Local
// credential caches in the user profile are not the concern; shared storage and project files are.
const CODE_EXT = new Set(['.py', '.ps1', '.psm1', '.mjs', '.js', '.cjs', '.ts', '.ipynb', '.sh', '.scala']);
const SKIP_DIRS = new Set(['.git', 'node_modules', 'out', 'bin', 'obj', 'scratchpad', '.claude']);
const TOKEN_ID = /\b\w*token\w*\b/i;
const SHARED = /(notebookutils|mssparkutils)\.fs\.(put|append)|onelake|abfss:\/\/|dfs\.fabric\.microsoft\.com|\/Files\/|lakehouse/i;
// A token FILE on shared storage (written over REST, e.g. a DFS PUT/PATCH, so no write call names it).
const TOKEN_FILE_ON_SHARED = /(\/Files\/|onelake|abfss:\/\/|dfs\.fabric)[^\n'"]*token[^\n'"]*\.(txt|json|key)\b/i;
const WRITE = /\.write\(|write_text\(|writeFileSync\(|Set-Content|Out-File|Add-Content|\bfs\.(put|append)\(|upload/i;
export function tokenWrites(root, limit = 5) {
  const hits = [];
  (function walk(dir, depth) {
    if (depth > 6 || hits.length >= limit) return;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (hits.length >= limit) return;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(full, depth + 1); continue; }
      if (!CODE_EXT.has(path.extname(e.name).toLowerCase())) continue;
      const lines = readFileSafe(full).split(/\r?\n/);
      const underFabric = path.relative(root, full).replace(/\\/g, '/').startsWith('fabric/');
      for (let i = 0; i < lines.length; i++) {
        const win = lines.slice(Math.max(0, i - 2), i + 3).join('\n');
        if ((TOKEN_ID.test(lines[i]) && WRITE.test(lines[i]) && (SHARED.test(win) || underFabric)) || TOKEN_FILE_ON_SHARED.test(lines[i])) {
          hits.push(`${path.relative(root, full).replace(/\\/g, '/')}:${i + 1}`);
          break;
        }
      }
    }
  })(root, 0);
  return hits;
}

// The whole decision, pure: returns null (stay silent) or the reason to block with.
// opts.harness: called by the project harness's audit-stop.mjs, which then owns the stop (the plugin's
// own Stop hook stands aside in a harnessed project, so the two never block twice for one gap, and the
// harness enforces exactly the same rules).
export function evaluate(root, input = {}, env = process.env, opts = {}) {
  if (!opts.harness && fs.existsSync(path.join(root, '.claude', 'hooks', 'audit-stop.mjs'))) return null;   // the harness gates this project
  const cfg = loadConfig(root);
  const app = appConfig(root);
  if (cfg.pluginGate === false || app.pluginGate === false) return null;
  const sf = surfaces(root);
  const hasCanvas = sf.canvas, hasBi = sf.bi, hasPages = sf.pages;
  const designed = hasCanvas || hasBi || hasPages;
  if (!designed && !sf.fabric) return null;
  const tag = [hasCanvas && 'Canvas', hasPages && 'Power Pages', hasBi && 'Power BI'].filter(Boolean).join(', ');
  const work = sessionWork(input.transcript_path);
  const building = work === null || work.built;   // read-only, docs and data sessions are not held to the build steps
  const dirs = recordDirs(root);

  let shipped = false;
  try { shipped = fs.readdirSync(path.join(root, app.outDir || 'out')).some((f) => /\.(zip|msapp)$/i.test(f)); } catch { /* nothing packed */ }
  if (hasPages) shipped = true;   // a site in git is uploaded as it is built; its hand-back is a release
  const missing = [];
  if (designed && building && !designIn(dirs)) {
    missing.push(`[${tag}] DESIGN.md is missing. Invoke the impeccable skill (Skill tool: impeccable) init now: PRODUCT.md, DESIGN.md (create the theme if none was given)` +
      `${hasCanvas ? ', then design/prototype.html per references/project-setup.md section 3' : ''}.`);
  }
  // The prototype is the new-app step (as the PreToolUse gate): an established app (3+ screens) is maintenance.
  const newCanvas = canvasSrcDirs(root, cfg.canvasSrcGlob || 'canvas').some((d) => screenCount(d) <= NEW_APP_MAX_SCREENS);
  if (hasCanvas && building && newCanvas && !dirs.some((d) => exists(d, 'design/prototype.html'))) {
    missing.push('[Canvas] design/prototype.html is missing. Design every screen at 1440 and 390 px (and the report page) in HTML with impeccable, critique it and fix it, ' +
      'before more .pa.yaml is written (references/project-setup.md section 3).');
  }
  if (shipped && building) {
    const critique = firstFile(dirs, 'docs/design-critique.md');
    const why = critiqueState(critique, hasPages ? CRITIQUE_FLOOR : null);
    if (why) {
      missing.push(`[${tag}] docs/design-critique.md ${why}. Run impeccable critique on the ${hasPages ? 'live pages' : 'published screens'} at 1440 and 390 px` +
        `${hasBi ? ' and the report' : ''}, fix every P0 and P1 it raises in one batch, critique once more, and record the screenshots and the score (/40` +
        `${hasPages ? `; ${CRITIQUE_FLOOR} or more for a site, or "Below 30 accepted: <reason>"` : ''}).`);
    }
  }
  const review = reviewText(root, dirs);
  if (shipped && building && !review) {
    missing.push(`[${tag}] docs/review.md is missing. Run the independent reviewer (assets/templates/reviewer-prompt.md, orchestration.md section 7) and record its findings and what was fixed.`);
  } else if (shipped && building && hasPages) {
    // The profile page is asked about only when this session changed it (a live gate demanded a review of
    // a built-in profile page that the change never touched).
    const topics = work && !work.files.some((f) => /profile/i.test(f)) ? PAGES_REVIEW_TOPICS.filter(([t]) => t !== 'profile page') : PAGES_REVIEW_TOPICS;
    const gaps = topics.filter(([, re]) => !re.test(review)).map(([t]) => t);
    if (gaps.length) {
      missing.push(`[Power Pages] docs/review.md does not cover ${gaps.join(', ')}. A site review works through power-pages.md section 8, "The reviewer's list", ` +
        'and records what it tried and what happened.');
    }
  }
  const leaks = tokenWrites(root);
  if (leaks.length) {
    missing.push(`[All builds; most often Fabric] An access token appears to be written to a file or shared storage (${leaks.join(', ')}). Tokens must never be written to files or to a lakehouse; ` +
      'use a connection or an identity the service holds, or pass the token in memory.');
  }
  if (!missing.length) return null;
  return 'Power Platform build gate (power-platform plugin). Do not hand back yet: carry out each step below now, with the tools ' +
    '(listing them in a summary is not doing them), then finish:\n' + missing.map((m, i) => `${i + 1}. ${m}`).join('\n') +
    '\nTurn this gate off only with the person\'s agreement: "pluginGate": false in scripts/canvas-app.json.';
}

// ---- Run checks from the transcript (R1, R2) ---------------------------------------------------
const BG_START = /running in background with ID: ([\w-]+)/g;
const BG_DONE = /<task-id>([\w-]+)<\/task-id>[\s\S]{0,600}?<status>(completed|failed|killed|stopped|cancelled|timed_out)<\/status>/g;
// A request to the person, with or without a question mark (a live stop listed "Decisions I need from
// you" as statements); weaker wording counts only next to a question mark.
const ASKS_STRONG = /\b(waiting (?:on|for) (?:you|your)|i need (?:you|your|from you)|decisions? (?:i need|for you)|answer by number|paused until you|your (?:go-ahead|choice|decision|answer|reply|confirmation)s?\b|please (?:confirm|sign in|choose|reply|answer|decide|approve))/i;
const ASKS_WEAK = /\b(recommend(?:ed|ation)?|should i|do you want|would you like|may i|shall i)\b/i;
export function transcriptFacts(transcriptPath) {
  const facts = { entrypoint: '', pending: [], lastText: '' };
  let text = '';
  try { text = fs.readFileSync(transcriptPath, 'utf8'); } catch { return facts; }
  const started = new Map(); const done = new Set();
  for (const line of text.split(/\r?\n/)) {
    if (!facts.entrypoint) { const m = line.match(/"entrypoint":"([^"]+)"/); if (m) facts.entrypoint = m[1]; }
    if (line.includes('in background with ID')) {
      for (const m of line.matchAll(BG_START)) {
        const out = line.slice(m.index).match(/Output is being written to: (.+?)(?=\\n|\\"|"|$)/);
        started.set(m[1], out ? out[1].replace(/\\\\/g, '\\').trim() : true);
      }
    }
    // A task stopped with TaskStop (or the older KillShell) is finished: a long-lived holder such as a
    // Studio session never exits on its own, and a live gate kept reporting one as running after it was
    // stopped and its output ended in [killed].
    if (line.includes('"tool_use"') && /"name":"(TaskStop|KillShell|KillBash)"/.test(line)) {
      try {
        const e = JSON.parse(line);
        for (const c of e.message?.content || []) {
          if (c.type === 'tool_use' && /^(TaskStop|KillShell|KillBash)$/.test(c.name)) {
            const id = c.input?.task_id || c.input?.shell_id || c.input?.id;
            if (id) done.add(String(id));
          }
        }
      } catch { /* partial line */ }
    }
    if (line.includes('<task-id>')) for (const m of line.replace(/\\n/g, '\n').matchAll(BG_DONE)) done.add(m[1]);
    if (line.includes('"type":"assistant"') && !line.includes('"isSidechain":true')) {
      try {
        const e = JSON.parse(line);
        const t = (e.message?.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
        if (t.trim()) facts.lastText = t;
      } catch { /* partial line */ }
    }
  }
  const killed = (out) => typeof out === 'string' && /\[killed\]\s*$/.test(readFileSafe(out).slice(-200));
  facts.pending = [...started.entries()].filter(([id, out]) => !done.has(id) && !killed(out)).map(([id]) => id);
  // A driver holding Studio open (for the person's Publish click) never exits on its own: name it, so the
  // message says how to end it rather than "wait for it".
  facts.studioHolders = facts.pending.filter((id) => typeof started.get(id) === 'string' && /Holding Studio open|STUDIO READY/.test(readFileSafe(started.get(id))));
  return facts;
}
export function unattended(root, facts, env = process.env) {
  if (appConfig(root).unattended === true) return true;
  return /^sdk/i.test(env.CLAUDE_CODE_ENTRYPOINT || facts.entrypoint || '');
}
export function asksPerson(text) {
  const t = text || '';
  return ASKS_STRONG.test(t) || (/\?/.test(t) && ASKS_WEAK.test(t));
}
// R3, pure: null when the seed is proven back (or nothing was written), else what is wrong.
// A build has seed data when its config names a seed file or a seed*.json / seed*.csv sits in the
// usual places. A build with none (a Power Pages site over existing tables) has nothing to re-seed:
// its test rows are proven listed instead, in docs/test-rows.md written after the last write (a
// measured site build was told to re-seed a seed it never had).
export function hasSeed(root) {
  const cfg = appConfig(root);
  if (typeof cfg.seed === 'string' && fs.existsSync(path.join(root, cfg.seed))) return true;
  for (const dir of ['', 'data', 'seed', 'scripts', 'assets']) {
    let names = [];
    try { names = fs.readdirSync(path.join(root, dir)); } catch { continue; }
    if (names.some((n) => /^seed[\w.-]*\.(json|csv)$/i.test(n) && !/example/i.test(n))) return true;
  }
  return false;
}
export function seedState(root) {
  const work = path.join(root, appConfig(root).workDir || '.ship-work');
  const writes = readJson(path.join(work, 'writes.json'));
  const check = readJson(path.join(work, 'seed-check.json'));
  const lastWrite = Array.isArray(writes) && writes.length ? writes[writes.length - 1] : null;
  if (check && check.clean === false) return `the last seed check (${check.at}) found drift`;
  if (!lastWrite) return null;
  if (!check && !hasSeed(root)) {
    let listed = 0;
    try { listed = fs.statSync(path.join(root, 'docs', 'test-rows.md')).mtimeMs; } catch { /* none yet */ }
    if (listed >= Date.parse(lastWrite.at)) return null;
    return `NO-SEED: data was written (last: "${lastWrite.scenario}" at ${lastWrite.at}) and docs/test-rows.md does not list it (${listed ? 'older than the last write' : 'missing'})`;
  }
  if (!check) return `production data was written (last: "${lastWrite.scenario}" at ${lastWrite.at}) and no seed check has run`;
  if (Date.parse(check.at) < Date.parse(lastWrite.at)) {
    return `the last seed check (${check.at}) is older than the last write ("${lastWrite.scenario}" at ${lastWrite.at})`;
  }
  return null;
}
export function runChecks(root, input = {}, env = process.env) {
  const facts = transcriptFacts(input.transcript_path || '');
  const out = [];
  const seed = seedState(root);
  if (seed && seed.startsWith('NO-SEED: ')) {
    out.push(`Test rows are not accounted for: ${seed.slice(9)}. This build has no seed file, so there is nothing to re-seed. ` +
      'List every row your walks and probes created or changed in docs/test-rows.md (table, key or title, id, and how the owner removes it), ' +
      'after the last write walk, then hand back.');
  } else if (seed) {
    out.push(`The seed data is not proven back: ${seed}. Walks that lend, return or approve change seed rows, and a hand-back ` +
      'with test edits in them fails its data checks. Run python scripts/seed-data.py seed --seed <seed file> --update --apply ' +
      '(it re-checks and records the result), list any test rows you leave, and only then hand back. Run no write walk after it.');
  }
  const pp = ppProject(root);
  if (pp && facts.pending.length) {
    out.push(`Background shell work started in this session is still running (${facts.pending.slice(0, 5).join(', ')}). ` +
      'When this turn ends a headless run ends with it and the work is killed. Wait for it now (Monitor with an until-loop on its ' +
      'output, or read the output file once its notification arrives), act on the result, then finish. Run walks and other ' +
      'checks you need the answer to in the foreground (timeout up to 600000 ms) or inside a helper agent.' +
      ((facts.studioHolders || []).length ? ` ${facts.studioHolders.join(', ')} ${facts.studioHolders.length > 1 ? 'hold' : 'holds'} Studio open and will not exit ` +
        'on its own. Close Studio the way a person does - node canvas-browser.mjs close-studio (Back, then Leave, which frees the edit ' +
        'lock; the holder then exits) - and confirm the task finished. Do not kill the browser: that races the Leave dialog in Studio and can ' +
        'keep the lock. A project with its own browser driver should take close-studio and tidy from the skill.' : ''));
  }
  if (pp && unattended(root, facts, env) && asksPerson(facts.lastText)) {
    out.push('No person is present in this run, so a question will not be answered. Do not end the turn on one: take your own ' +
      'recommendation for each question, record it in docs/decisions.md ("taken unattended"), and carry on with the work. A step only ' +
      'the person can do (a licence, a sign-in with no browser path) goes into docs/STATE.md as open, and the build continues around it. ' +
      'First try the documented no-person path: connections with canvas-browser.mjs connection, the Fabric connection in the signed-in ' +
      'browser profile (reporting.md), your own test approvals in the browser (orchestration.md section 5), and the sign-in consent of a ' +
        'Power Pages site with site-walk.mjs signin --accept-site-consent "<site name>" (power-pages.md section 4).');
  }
  return out;
}

// Stop: block up to MAX_BLOCKS times per session and kind, then let it through with the gaps on stderr.
export const MAX_BLOCKS = 3;
function counted(stateDir, sid, kind, reason) {
  const f = path.join(stateDir, `pp-plugin-gate-${sid}${kind}.json`);
  const n = (readJson(f) || {}).blocks || 0;
  if (n >= MAX_BLOCKS) return { block: false, note: reason };
  try { fs.writeFileSync(f, JSON.stringify({ blocks: n + 1 })); } catch { /* unwritable temp: still block this once */ }
  return { block: true, reason: n ? `(Block ${n + 1} of ${MAX_BLOCKS}: still open.)\n${reason}` : reason };
}
export function decideStop(root, input = {}, env = process.env, stateDir = os.tmpdir()) {
  const sid = String(input.session_id || '').replace(/[^\w-]/g, '');
  const run = runChecks(root, input, env);
  if (run.length) {
    const reason = 'Power Platform run gate (power-platform plugin). Not finished yet:\n' + run.map((m, i) => `${i + 1}. ${m}`).join('\n');
    if (!sid) return input.stop_hook_active === true ? { block: false, note: reason } : { block: true, reason };
    const d = counted(stateDir, sid, '-run', reason);
    if (d.block) return d;
  }
  const reason = evaluate(root, input, env);
  if (!reason) return { block: false };
  if (!sid) return input.stop_hook_active === true ? { block: false, note: reason } : { block: true, reason };   // no id: block once
  return counted(stateDir, sid, '', reason);
}

// ---- PostToolUse budget ------------------------------------------------------------------------
export const SHELL_NUDGE_EVERY = 40;
export const TIME_MARKS = [45, 60, 90, 120];
export function isBuildFolder(root) {
  const app = appConfig(root);
  const sf = surfaces(root);
  return !!(app.appId || app.canvasSrc) || sf.canvas || sf.bi || sf.pages;
}
export function budgetNote(state, now = Date.now()) {
  const notes = [];
  const mins = Math.floor((now - state.start) / 60000);
  if (state.shell >= state.nextNudge) {
    notes.push(`Budget: ${state.shell} shell calls so far this session. Each call re-sends the whole conversation. Batch: ` +
      'node scripts/check-all.mjs for the static checks, one canvas-browser.mjs walk call with every scenario (walk <folder>), ' +
      'one script for a group of Dataverse reads, and helpers for anything that produces long output.');
    state.nextNudge = state.shell + SHELL_NUDGE_EVERY;
  }
  const mark = TIME_MARKS.filter((m) => mins >= m && !state.marks.includes(m)).pop();
  if (mark) {
    state.marks.push(...TIME_MARKS.filter((m) => m <= mark && !state.marks.includes(m)));
    notes.push(`Budget: ${mins} minutes since this session's first shell call, against about 60 for a five-screen app with two flows and a ` +
      'medallion. Finish what is open in one batch: fix every high and medium finding together, ship once, walk once (one call), ' +
      'refresh the report last; list the low findings in the hand-back instead of fixing them one by one.');
  }
  return notes.join('\n');
}
// The design helper's cap. A measured build's helper ran 42 minutes (a second critique round and
// polish) while the screen helpers waited for its tokens. DESIGN.md's write time starts the clock;
// the prototype ends it. Reported once, never blocks: the lead tells the helper to return.
export const DESIGN_BUDGET_MIN = 20;
export function designOverdue(root, now = Date.now()) {
  const d = ['DESIGN.md', 'docs/DESIGN.md'].map((r) => path.join(root, r)).find((p) => fs.existsSync(p));
  if (!d || fs.existsSync(path.join(root, 'design/prototype.html'))) return 0;
  let since = 0;
  try { since = Math.floor((now - fs.statSync(d).mtimeMs) / 60000); } catch { return 0; }
  // A DESIGN.md from an earlier day belongs to a finished or paused build, not to this session's design
  // lane: measured, the note fired in a reporting repo whose DESIGN.md was a month old (41,887 minutes).
  return since > DESIGN_BUDGET_MIN && since <= DESIGN_STALE_MIN ? since : 0;
}
const DESIGN_STALE_MIN = 12 * 60;
// Tool hints: a hand-rolled call that a bundled tool already does better. Measured: an agent diagnosing
// failed flow runs wrote its own scripts against the Flow API (four calls once it knew the route, after
// an eight-minute stalled query) while flow-runs.py does the walk, the loop repetitions and the error
// bodies; another polled importjobs by hand before import-watch.py existed. Each hint is said once a session.
const TOOL_HINTS = [
  { id: 'flow-runs', rx: /api\.flow\.microsoft\.com[^\s'"]*\/runs\b|\/api\/data\/v\d[^\s'"]*\/flowruns\b/i,
    note: 'Tool hint: this reads flow run history by hand. scripts/flow-runs.py does it in one call: `why <flow>` finds the real failing action ' +
      '(inside loops too) with its error body and the side effects a resubmit repeats; `failures <flow> --since <date>` tallies every failed run ' +
      'by action and error code. For the Dataverse flowruns table, always $select and a starttime ge filter, never $orderby (references/power-automate.md sections 14 and 18).' },
  { id: 'import-watch', rx: /\/api\/data\/v\d[^\s'"]*\/importjobs\b/i,
    note: 'Tool hint: this polls importjobs by hand. scripts/import-watch.py reads the server-side result per component and the flow states after it.' },
];
export function toolHint(text, said = []) {
  const s = String(text || '');
  for (const h of TOOL_HINTS) if (!said.includes(h.id) && h.rx.test(s)) return h;
  return null;
}

export function decidePost(root, input = {}, stateDir = os.tmpdir(), now = Date.now()) {
  const tool = input.tool_name || '';
  if (!/^(Bash|PowerShell|Write)$/.test(tool)) return null;
  if (loadConfig(root).pluginGate === false || appConfig(root).pluginGate === false) return null;
  if (!isBuildFolder(root)) return null;
  const sid = String(input.session_id || '').replace(/[^\w-]/g, '') || 'nosession';
  const f = path.join(stateDir, `pp-plugin-budget-${sid}.json`);
  const state = readJson(f) || { start: now, shell: 0, nextNudge: SHELL_NUDGE_EVERY, marks: [] };
  const ti = input.tool_input || {};
  const hint = toolHint(tool === 'Write' ? ti.content : ti.command, state.hints || []);
  if (hint) state.hints = [...(state.hints || []), hint.id];
  if (tool === 'Write') {
    if (hint) { try { fs.writeFileSync(f, JSON.stringify(state)); } catch { /* unwritable temp */ } }
    return hint ? hint.note : null;
  }
  state.shell++;
  let note = [budgetNote(state, now), hint && hint.note].filter(Boolean).join('\n') || null;
  const late = state.designNoted ? 0 : designOverdue(root, now);
  if (late) {
    state.designNoted = true;
    note = [note, `Budget: DESIGN.md was written ${late} minutes ago and design/prototype.html does not exist yet; the design helper's cap is ` +
      `${DESIGN_BUDGET_MIN} minutes (orchestration.md section 1). Tell it to write the prototype as it stands, design/app-formulas.txt and ` +
      'its unfixed critique findings now, then start the screen helpers. Finish belongs to the screenshot critique after the first publish.'].filter(Boolean).join('\n');
  }
  try { fs.writeFileSync(f, JSON.stringify(state)); } catch { /* unwritable temp */ }
  return note || null;
}

// ---- PreToolUse order gates --------------------------------------------------------------------
// A glob (Src/*.pa.yaml) names no file to write, so * and ? end a name.
const SCREEN_RE = /(^|[\\/])Src[\\/](?:[^\\/\s'"`*?]+[\\/])*([^\\/\s'"`*?]+)\.pa\.yaml\b/i;
const IGNORED_SEG = /(^|[\\/])(_EditorState|node_modules|\.git|out)([\\/]|$)/i;
// A shell command writes a screen when a redirect targets one, or a write command names one. A live
// run had a read (`cat Src/*.pa.yaml 2>/dev/null`) denied by a looser test; reads must pass.
const SHELL_WRITE_CMD = /Set-Content|Add-Content|Out-File|New-Item|Copy-Item|Move-Item|\bcp\b|\bmv\b|\btee\b|WriteAllText|write_text|writeFileSync|\bopen\([^)]*['"][wa]/i;
export function shellScreenWrite(cmd) {
  for (const m of String(cmd || '').matchAll(/>>?\s*['"]?([^\s'";|&>]+)/g)) {
    const hit = screenPathIn(m[1]);
    if (hit) return hit;
  }
  return SHELL_WRITE_CMD.test(cmd) ? screenPathIn(cmd) : null;
}
// The WHOLE path token around Src/, not only the Src/<name>.pa.yaml tail: a tail resolved against the
// session root never finds the app repo's DESIGN.md when the session runs from an umbrella folder
// (measured: a fix batch blocked twice although both design files existed). A quoted path may hold spaces.
export function screenPathIn(text) {
  const t = String(text || '');
  const m = t.match(SCREEN_RE);
  if (!m || IGNORED_SEG.test(m[0])) return null;
  if (/^app$/i.test(m[2])) return null;
  const before = t.slice(0, m.index);
  let start = -1;
  for (const q of ['"', "'"]) {
    if ((before.split(q).length - 1) % 2 === 1) start = Math.max(start, before.lastIndexOf(q) + 1);
  }
  if (start < 0) start = Math.max(...[...' \t\n=>(|;&,'].map((c) => before.lastIndexOf(c))) + 1;
  const tok = (t.slice(start, m.index) + m[0]).trim();
  return tok.replace(/^[\\/](?=Src[\\/])/i, '');
}
// A shell path as the hook's platform reads it: ~ is the home folder, and Git Bash's /c/... is C:/....
export function nativePath(p, platform = process.platform) {
  let s = String(p || '').trim();
  if (/^~(?=$|[\\/])/.test(s)) s = os.homedir() + s.slice(1);
  if (platform === 'win32') s = s.replace(/^\/([a-zA-Z])(?=\/|$)/, '$1:');
  return s;
}
// The folder a shell command writes from: a leading `cd <dir> &&` (or Set-Location / Push-Location / pushd).
export function shellBaseDir(cmd, root) {
  const m = String(cmd || '').match(/^\s*(?:cd|Set-Location|Push-Location|sl|pushd)\s+(?:-Path\s+)?(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))\s*(?:&&|;|\n)/i);
  if (!m) return root;
  return path.resolve(root, nativePath(m[1] || m[2] || m[3]));
}
// Every folder a shell command may write a screen from: the session root, then each `cd <dir>` anywhere in
// the command (outside heredoc bodies), each resolved from the one before. Measured false positive: a heredoc
// wrote a Python script to a scratch folder, then `cd <repo> && python <script>` rewrote screens by relative
// paths; only a LEADING cd was read, so DESIGN.md was looked for in the session folder and the write was denied.
export function shellBaseDirs(cmd, root) {
  const out = [root];
  let cur = root;
  const re = /(?:^|&&|;|\n|\|\||\()\s*(?:cd|Set-Location|Push-Location|sl|pushd)\s+(?:-Path\s+)?(?:"([^"]+)"|'([^']+)'|([^\s;&|)]+))/gi;
  for (const m of withoutHeredocs(cmd).matchAll(re)) {
    cur = path.resolve(cur, nativePath(m[1] || m[2] || m[3]));
    out.push(cur);
  }
  return [...new Set(out)];
}
function ancestors(p) {
  const out = [];
  for (let d = path.resolve(p); out.length < 10; d = path.dirname(d)) { out.push(d); if (path.dirname(d) === d) break; }
  return out;
}
// An established app (three or more screens already in its Src) is maintenance, not a new build.
export const NEW_APP_MAX_SCREENS = 2;
function screenCount(srcDir) {
  try { return fs.readdirSync(srcDir).filter((f) => /\.pa\.yaml$/i.test(f) && !/^app\.pa\.yaml$/i.test(f)).length; } catch { return 0; }
}
function designReady(dirs) {
  const has = (...rels) => dirs.some((d) => rels.some((r) => fs.existsSync(path.join(d, r))));
  return { design: has('DESIGN.md', 'docs/DESIGN.md'), proto: has('design/prototype.html') };
}
const TEMPLATE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'templates', 'acceptance-contract.md');
function planReady(root) {
  // A DOD plan counts when the person chose DOD; otherwise the acceptance contract is the plan.
  try { if (fs.readdirSync(path.join(root, 'docs', 'dod')).some((f) => /\.md$/i.test(f) && f.toLowerCase() !== 'readme.md')) return true; } catch { /* none */ }
  const c = readFileSafe(path.join(root, 'docs', 'acceptance-contract.md')).replace(/\r/g, '').trim();
  if (c && c !== readFileSafe(TEMPLATE).replace(/\r/g, '').trim()) return true;
  return 'docs/acceptance-contract.md filled in from the brief (assets/templates/acceptance-contract.md)';
}

// The PreToolUse decision, pure: null (allow, say nothing) or the reason to deny with.
export function evaluatePre(root, input = {}, env = process.env) {
  const tool = input.tool_name || '';
  const ti = input.tool_input || {};
  // E. feedback about the skill goes out only through feedback.mjs (references/feedback.md), so its privacy
  //    scrub always runs. In every folder, and not switched off by "pluginGate": false - it guards the
  //    person's data, not a build order.
  if (rawSkillIssueWrite(tool, ti, root)) {
    return 'power-platform plugin [feedback]: an issue or comment on the skill\'s repository is written through ' +
      'scripts/feedback.mjs, never directly: `feedback.mjs template <defect|lesson>`, fill it in generic terms, ' +
      '`feedback.mjs draft --kind ... --title ... --body-file ...`, then `feedback.mjs file <draft> [--yes]` ' +
      '(or `comment <issue> <draft>`). It adds the technical details and refuses project names, ids, URLs and data ' +
      '(references/feedback.md).';
  }
  const isFile = /^(Write|Edit|MultiEdit)$/.test(tool);
  const isShell = /^(Bash|PowerShell)$/.test(tool);
  if (!isFile && !isShell) return null;
  if (loadConfig(root).pluginGate === false || appConfig(root).pluginGate === false) return null;
  const cmd = isShell ? String(ti.command || '') : '';

  // A. screens before design
  const screen = isFile ? screenPathIn(ti.file_path) : shellScreenWrite(cmd);
  if (screen) {
    // A shell write may run from any folder it cds into: the screen is judged against each, and passes when
    // one of them holds the design files (or is an established app).
    const targets = isFile ? [path.resolve(root, nativePath(ti.file_path))]
      : [...new Set(shellBaseDirs(cmd, root).reverse().map((b) => path.resolve(b, nativePath(screen))))];
    const judged = targets.map((target) => ({
      r: designReady([...new Set([...ancestors(path.dirname(target)), root])]),
      isNewApp: screenCount(path.dirname(target)) <= NEW_APP_MAX_SCREENS,
    }));
    const { r, isNewApp } = judged.find((j) => !j.isNewApp || (j.r.design && j.r.proto)) || judged[0];
    if (isNewApp && (!r.design || !r.proto)) {
      const need = [!r.design && 'DESIGN.md', !r.proto && 'design/prototype.html'].filter(Boolean).join(' and ');
      return `Power Platform order gate (power-platform plugin) [Canvas]: design comes before screens. ${need} ${!r.design && !r.proto ? 'do' : 'does'} not exist yet, ` +
        'so no screen .pa.yaml is written. Invoke the impeccable skill now (Skill tool: impeccable): init for PRODUCT.md and DESIGN.md ' +
        '(create the theme when none was given), then design/prototype.html with every screen at 1440 and 390 px, critiqued and fixed once ' +
        '(references/project-setup.md section 3). Then write the screens from the prototype. ' +
        '(Only with the person\'s agreement, for work that is not a new app: "pluginGate": false in scripts/canvas-app.json.)';
    }
  }
  // C. no solution import with flows until lint-flows.mjs passed over all of them (SKILL.md non-negotiable 8:
  //    a looping flow measured 1,203 runs in 45 minutes; deploy-flows.py lints, a plain pac import did not)
  if (isShell && /\bpac\s+solution\s+import\b/i.test(cmd)) {
    const why = flowLintState(root);
    if (why) {
      return `Power Platform order gate (power-platform plugin) [Power Automate]: no import while ${why}. Run node scripts/lint-flows.mjs ` +
        'over every flow (flows/ or solution/src/Workflows) and fix every error first; it records the run in .ship-work/flow-lint.json. ' +
        'No finding is waived (SKILL.md non-negotiable 8).';
    }
  }
  // D. select before apply (SKILL.md must-hold 12): a Dataverse write is never sent inline from the shell,
  //    and a script that sends one plans by default. One loader's plan took another path than its apply and
  //    failed part-way; another wrote hundreds of wrong rows; an old reconcile script wrote with no plan at all.
  // A heredoc body is a script (written to a file or fed to an interpreter), so it is judged as a script
  // is: refused only without a plan mode. Measured: a plan-by-default script created in a heredoc was
  // refused as an inline write, twice, and passed once it was saved with the Write tool.
  // Each message quotes the line judged to be the write, so a false positive is obvious. Requests to
  // localhost or 127.0.0.1 (a browser driver) are never writes.
  const inlineHit = isShell ? inlineDataverseWrite(withoutHeredocs(cmd)) : '';
  if (inlineHit) {
    return 'Power Platform order gate (power-platform plugin) [Dataverse]: select before apply. This command sends a Dataverse write ' +
      `inline (matched: ${inlineHit}). An inline write is refused even when its GET already ran, because the plan must come from the same code path as the write. ` +
      'Save the write as a script file (Write tool) that plans by default - selects the rows with the same $filter, prints them and the exact ' +
      'request bodies - and writes only with --apply (or -Apply). Run it once without the switch, read the plan, then run it with the switch ' +
      '(references/dataverse-web-api.md section 16).';
  }
  const docHit = isShell ? heredocBodies(cmd).map((b) => writeScriptWithoutPlan(b)).find(Boolean) : '';
  if (docHit) {
    return 'Power Platform order gate (power-platform plugin) [Dataverse]: select before apply. The script in this heredoc sends Dataverse ' +
      `writes but has no plan mode (matched: ${docHit}). Give it one (plan by default, write only with --apply or -Apply), or save it with the Write tool, ` +
      'run it without the switch, read the plan, then run it with the switch (references/dataverse-web-api.md section 16).';
  }
  const fileHit = tool === 'Write' && /\.(py|ps1|psm1|mjs|js|cjs|ts|sh)$/i.test(String(ti.file_path || '')) ? writeScriptWithoutPlan(String(ti.content || '')) : '';
  if (fileHit) {
    return 'Power Platform order gate (power-platform plugin) [Dataverse]: select before apply. This script sends Dataverse writes ' +
      `(POST, PATCH, PUT or DELETE to /api/data/) but has no plan mode (matched: ${fileHit}). Make plan the default: select the target rows with the same ` +
      'filter the write will use, print them and the exact request bodies, and write only with --apply (or -Apply); the apply acts on ' +
      'the rows the plan selected and refuses if they changed (references/dataverse-web-api.md section 16). A request to localhost ' +
      '(a browser driver) is not counted as a write.';
  }
  // B. plan before schema
  if (isShell && runsDeployer(cmd)) {
    const ok = planReady(root);
    if (ok !== true) {
      return `Power Platform order gate (power-platform plugin) [Dataverse]: plan before schema. Tables are deployed only once ${ok} exists; ` +
        'the plan is where the schema decisions are made. A dry run (deploy-tables.py --plan) is allowed.';
    }
  }
  return null;
}

// Does this tool call write an issue or comment on the skill's own repository by hand? The shell form
// is a gh segment (issue create / comment, issue edit with a title or body, or gh api on .../issues);
// it targets the skill when it names the repository, or names none while running inside the skill's
// own clone. The MCP form is a GitHub server's issue or comment tool with the skill's repo. feedback.mjs
// itself calls gh as a child process, which no hook sees.
const SKILL_REPO = /KDavidP1987\/power-platform-skill\b/i;
function isSkillClone(root) {
  try { return JSON.parse(fs.readFileSync(path.join(root, '.claude-plugin', 'plugin.json'), 'utf8')).name === 'power-platform'; } catch { return false; }
}
export function rawSkillIssueWrite(tool, ti, root) {
  if (/^mcp__.+__(issue_write|create_issue|add_issue_comment|update_issue_comment|create_issue_comment|update_issue)$/.test(tool)) {
    return /^power-platform-skill$/i.test(String(ti.repo || '')) && (!ti.owner || /^KDavidP1987$/i.test(String(ti.owner)));
  }
  if (!/^(Bash|PowerShell)$/.test(tool)) return false;
  const cmd = withoutHeredocs(String(ti.command || ''));
  for (const seg of cmd.split(/&&|\|\||[;|\n]/)) {
    const s = seg.trim();
    const m = s.replace(/^&\s*/, '').match(/^"([^"]+)"|^'([^']+)'|^(\S+)/);
    const prog = m ? (m[1] || m[2] || m[3]).replace(/\.exe$/i, '') : '';
    if (!/(^|[\\/])gh$/i.test(prog)) continue;
    const writes = /\bissue\s+(create|new|comment)\b/i.test(s) || (/\bissue\s+edit\b/i.test(s) && /\s(--title|-t|--body|-b|--body-file|-F)\b/.test(s))
      || (/\bapi\b/i.test(s) && /\/issues\b/i.test(s) && /(-X\s*|--method\s+)(POST|PATCH)\b|\s(-f|-F|--field|--raw-field|--input)\s/i.test(s));
    if (!writes) continue;
    if (SKILL_REPO.test(s)) return true;
    if (!/\s(--repo|-R)\s/.test(s) && !/repos\//.test(s) && isSkillClone(root)) return true;
  }
  return false;
}

// Does this shell command RUN the schema deployer for real? Only a segment whose program is the script
// (or an interpreter given it) counts, and --plan, --selftest and --help are dry. A git diff, a grep or a
// commit message that merely names the file is not a deploy (the gate blocked reading it).
// A heredoc body is data handed to another program (a Python edit of a markdown log that named the
// deployer in a table cell was denied as a deploy), so it is removed before the command is read.
export function withoutHeredocs(cmd) {
  const lines = String(cmd).split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    out.push(lines[i]);
    const m = lines[i].match(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/);
    if (!m) continue;
    while (i + 1 < lines.length && lines[i + 1].trim() !== m[2]) i++;
  }
  return out.join('\n');
}
export function heredocBodies(cmd) {
  const lines = String(cmd).split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/);
    if (!m) continue;
    const body = [];
    while (i + 1 < lines.length && lines[i + 1].trim() !== m[2]) body.push(lines[++i]);
    out.push(body.join('\n'));
  }
  return out;
}
export function runsDeployer(cmd) {
  for (const seg of withoutHeredocs(cmd).split(/&&|\|\||[;|&\n]/)) {
    const toks = seg.trim().split(/\s+/).filter((t) => t && !/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)).map((t) => t.replace(/^["']|["']$/g, ''));
    if (!toks.length) continue;
    const prog = path.basename(toks[0]).toLowerCase();
    const at = /^deploy-tables\.py$/.test(prog) ? 0
      : /^(python[0-9.]*|py)(\.exe)?$/.test(prog) ? toks.findIndex((t, i) => i > 0 && /deploy-tables\.py$/i.test(t)) : -1;
    if (at < 0) continue;
    if (toks.slice(at + 1).some((t) => /^(--plan|--selftest|--help|-h)$/.test(t))) continue;
    return true;
  }
  return false;
}

// A shell command that itself sends POST, PATCH, PUT or DELETE to a Dataverse Web API URL (curl,
// Invoke-RestMethod / Invoke-WebRequest, an inline python or node one-liner). Running a script that does
// the write is not matched here; the script's own plan mode is (writeScriptWithoutPlan).
const DV_URL = /\/api\/data\/v\d/i;
const WRITE_METHOD = /(?:-X\s*|--request\s+|-Method\s+['"]?|method\s*[:=]\s*['"]|requests\.)(POST|PATCH|PUT|DELETE|MERGE)\b/gi;
const SCRIPT_WRITE = /(?:-Method\s+['"]?|method\s*[:=]\s*['"]|-X\s*|\b(?:call|request|_req|send)\(\s*['"])(POST|PATCH|PUT|DELETE|MERGE)\b|requests\.(post|patch|put|delete)\(/gi;
// A request to the local machine (a browser driver, a local command server) is not a Dataverse write,
// even when its body names a Dataverse page or carries a page-side GET to /api/data/. Measured: every
// read-only screenshot and click-through walk that POSTed to a local Playwright server was refused.
const LOCAL_URL = /^['"`]?https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?:[:/'"`]|$)/i;
const OPENER = /\b(?:fetch|request|_req|call|send|requests\.(?:post|patch|put|delete)|curl|Invoke-RestMethod|Invoke-WebRequest|irm|iwr)\b/gi;
function localNames(s) {
  const names = new Set();
  for (const m of s.matchAll(/(\$?[A-Za-z_][\w$]*)\s*=\s*['"`]https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])\b/gi)) names.add(m[1].replace(/^\$/, '').toLowerCase());
  return names;
}
// The write is local when the request it belongs to (from the nearest opener at or before the method to the
// end of that line) names a local target before any other URL: a localhost literal or a variable holding one.
function writeIsLocal(s, at, names) {
  const from = Math.max(0, at - 400);
  let open = -1;
  for (const m of s.slice(from, at + 24).matchAll(OPENER)) if (from + m.index <= at) open = from + m.index;
  if (open < 0) open = s.lastIndexOf('\n', at) + 1;
  let end = s.indexOf('\n', at);
  if (end < 0) end = s.length;
  const tok = /['"`]?https?:\/\/[^\s'"`]+|\/api\/data\/|\$?[A-Za-z_][\w$]*/g;
  for (const m of s.slice(open, end).matchAll(tok)) {
    const t = m[0];
    if (/^['"`]?https?:/i.test(t)) return LOCAL_URL.test(t);
    if (/^\/api\/data\//i.test(t)) return false;
    if (names.has(t.replace(/^\$/, '').toLowerCase())) return true;
  }
  return false;
}
function lineAt(s, at) {
  const a = s.lastIndexOf('\n', at) + 1;
  const b = s.indexOf('\n', at);
  return s.slice(a, b < 0 ? s.length : b).trim().slice(0, 160);
}
// The first write in the text that does not go to the local machine, as its line (for the message), or ''.
function firstRemoteWrite(s, re) {
  const names = localNames(s);
  for (const m of s.matchAll(re)) {
    if (!writeIsLocal(s, m.index, names)) return lineAt(s, m.index) || m[0];
  }
  return '';
}
export function inlineDataverseWrite(cmd) {
  const c = String(cmd);
  if (!DV_URL.test(c)) return '';
  return firstRemoteWrite(c, WRITE_METHOD);
}

// Script source that sends Dataverse writes and has no plan/apply switch: the matched line, or ''.
export function writeScriptWithoutPlan(src) {
  const s = String(src);
  if (!DV_URL.test(s) && !/crm[0-9]*\.dynamics\.com/i.test(s)) return '';
  const hit = firstRemoteWrite(s, SCRIPT_WRITE);
  if (!hit) return '';
  return /--apply|-Apply\b|-WhatIf|SupportsShouldProcess|--plan\b|dry[-_ ]?run|read_only\s*=|plan[-_ ]?only/i.test(s) ? '' : hit;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (!isMain) { /* imported: no side effects */ }
else if (process.argv.includes('--selftest')) selftest();
else if (process.argv.includes('--post')) {
  const input = readStdinJson();
  const note = decidePost(projectRoot(input.cwd || process.cwd()), input);
  if (note) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: note } }));
  process.exit(0);
} else if (process.argv.includes('--pre')) {
  const input = readStdinJson();
  const reason = evaluatePre(projectRoot(input.cwd || process.cwd()), input);
  if (reason) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
  process.exit(0);
} else {
  const input = readStdinJson();
  const d = decideStop(projectRoot(input.cwd || process.cwd()), input);
  if (d.block) process.stdout.write(JSON.stringify({ decision: 'block', reason: d.reason }));
  else if (d.note) process.stderr.write(`power-platform build gate: handing back with steps still missing (blocked ${MAX_BLOCKS} times):\n${d.note}\n`);
  process.exit(0);
}

function selftest() {
  const fails = [];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-gate-'));
  const cfgHome = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-gate-home-'));
  const put = (rel, text = 'x', base = tmp) => { fs.mkdirSync(path.dirname(path.join(base, rel)), { recursive: true }); fs.writeFileSync(path.join(base, rel), text); };
  const rm = (rel) => fs.rmSync(path.join(tmp, rel), { recursive: true, force: true });
  const env = { CLAUDE_CONFIG_DIR: cfgHome };
  let CASES = 0;
  const check = (name, got, want) => { CASES++; if (!want(got)) fails.push(`${name}: got ${JSON.stringify(got)}`); };
  const silent = (g) => g === null;
  const blocks = (...frags) => (g) => typeof g === 'string' && frags.every((f) => g.includes(f));
  try {
    put('README.md', '# unrelated');
    check('unrelated project is silent', evaluate(tmp, {}, env), silent);
    put('canvas/app/Src/Screen1.pa.yaml', 'Screens: {}');
    check('canvas without DESIGN.md blocks', evaluate(tmp, {}, env), blocks('DESIGN.md is missing', 'design/prototype.html is missing'));
    const st = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-gate-state-'));
    const runs = [1, 2, 3, 4].map(() => decideStop(tmp, { session_id: 's1', stop_hook_active: true }, env, st));
    check('stop blocks three times per session, then passes', runs.map((r) => r.block), (g) => g.join() === 'true,true,true,false');
    check('the fourth stop carries the gaps', runs[3].note, (g) => typeof g === 'string' && g.includes('DESIGN.md is missing'));
    check('another session has its own count', decideStop(tmp, { session_id: 's2' }, env, st).block, (g) => g === true);
    check('no session id: stop_hook_active passes', decideStop(tmp, { stop_hook_active: true }, env, st).block, (g) => g === false);
    fs.rmSync(st, { recursive: true, force: true });
    const pre = (tool, ti) => evaluatePre(tmp, { tool_name: tool, tool_input: ti }, env);
    const denies = (...frags) => (g) => typeof g === 'string' && frags.every((f) => g.includes(f));
    check('A: Write to a screen before design is denied', pre('Write', { file_path: path.join(tmp, 'canvas/app/Src/Loans.pa.yaml') }), denies('design comes before screens', 'DESIGN.md and design/prototype.html'));
    check('A: App.pa.yaml is allowed', pre('Write', { file_path: path.join(tmp, 'canvas/app/Src/App.pa.yaml') }), silent);
    check('A: _EditorState is allowed', pre('Edit', { file_path: path.join(tmp, 'canvas/app/Src/_EditorState/Loans.pa.yaml') }), silent);
    check('A: shell write to a screen is denied', pre('PowerShell', { command: 'Set-Content canvas\\app\\Src\\Loans.pa.yaml -Value $y' }), denies('design comes before screens'));
    {
      // Umbrella session root: the app repo (with its design files) is a subfolder, and the shell names
      // the screen by a longer path, a quoted path with spaces, or after a leading cd. Measured false
      // positive: only the Src/<name>.pa.yaml tail was resolved, against the umbrella, so DESIGN.md was never found.
      const umb = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-gate-umb-'));
      const uput = (rel) => put(rel, 'x', umb);
      uput('apps repo/DESIGN.md'); uput('apps repo/design/prototype.html'); uput('apps repo/canvas/app/Src/Screen1.pa.yaml');
      uput('bare/canvas/app/Src/Screen1.pa.yaml');
      const upre = (tool, command) => evaluatePre(umb, { tool_name: tool, tool_input: { command } }, env);
      const abs = path.join(umb, 'apps repo', 'canvas', 'app', 'Src', 'Loans.pa.yaml');
      check('A umbrella: quoted absolute path with spaces finds the repo design', upre('PowerShell', `Set-Content "${abs}" -Value $y`), silent);
      check('A umbrella: a leading cd is the base', upre('Bash', 'cd "apps repo" && cp /tmp/x canvas/app/Src/Loans.pa.yaml'), silent);
      check('A umbrella: a relative path below the root resolves into its repo', upre('Bash', 'cp /tmp/x bare/canvas/app/Src/Loans.pa.yaml'), denies('design comes before screens'));
      check('A umbrella: the whole token is kept', screenPathIn(`cp a "${abs}"`), (g) => g === abs);
      check('A umbrella: Git Bash drive paths read natively on Windows', nativePath('/c/Users/x', 'win32'), (g) => g === 'c:/Users/x');
      // A heredoc writes a script to a scratch folder, then a later cd into the repo runs it; the script
      // rewrites screens by relative paths. The design lives in the cd target, not the session folder.
      const hd = "cat > /tmp/fix.py <<'EOF'\nopen('canvas/app/Src/Loans.pa.yaml', 'w').write(y)\nEOF\ncd \"apps repo\" && python /tmp/fix.py";
      check('A umbrella: a cd after a heredoc script is a base (design found)', upre('Bash', hd), silent);
      check('A umbrella: the same script run from a repo without design is denied', upre('Bash', hd.replace('apps repo', 'bare')), denies('design comes before screens'));
      check('A umbrella: every cd is a base, in order', shellBaseDirs('echo a; cd x && cd y\npython z.py', umb), (g) => g.length === 3 && g[2] === path.join(umb, 'x', 'y'));
      fs.rmSync(umb, { recursive: true, force: true });
    }
    check('A: shell redirect to a screen is denied', pre('Bash', { command: 'echo x > canvas/app/Src/Loans.pa.yaml' }), denies('design comes before screens'));
    check('A: the live false positive (glob read, stderr redirect) is allowed', pre('Bash', { command: 'find . -type f | head -50 && cat canvas/TestApp/Src/*.pa.yaml 2>/dev/null; cat canvas/theme.json' }), silent);
    check('A: a read then a write elsewhere is allowed', pre('Bash', { command: 'cat canvas/app/Src/Loans.pa.yaml > /tmp/copy.txt' }), silent);
    check('A: shell read of a screen is allowed', pre('Bash', { command: 'cat canvas/app/Src/Loans.pa.yaml 2>&1 | head' }), silent);
    for (const n of ['A', 'B', 'C']) put(`canvas/app/Src/${n}.pa.yaml`, 'Screens: {}');
    check('A: an established app (3+ screens) is not held up', pre('Edit', { file_path: path.join(tmp, 'canvas/app/Src/A.pa.yaml') }), silent);
    for (const n of ['A', 'B', 'C']) rm(`canvas/app/Src/${n}.pa.yaml`);
    check('A: other tools are allowed', pre('Read', { file_path: path.join(tmp, 'canvas/app/Src/Loans.pa.yaml') }), silent);
    check('B: deploy-tables without a plan is denied', pre('Bash', { command: 'python scripts/deploy-tables.py --solution X' }), denies('plan before schema', 'acceptance-contract.md'));
    check('B: reading or diffing the deployer is not a deploy', pre('Bash', { command: 'git diff main -- scripts/deploy-tables.py && grep -n default scripts/deploy-tables.py' }), silent);
    check('B: a heredoc that only names the deployer is not a deploy', pre('Bash', { command: "python - <<'EOF'\ns = open('LOG.md').read()\nrow = '| deploy-tables.py --apply denied |'\nEOF" }), silent);
    check('B: a deploy after a heredoc is still a deploy', pre('Bash', { command: "cat > n.txt <<EOF\nnote\nEOF\npython scripts/deploy-tables.py --manifest t.json" }), denies('plan before schema'));
    check('B: the deployer selftest is not a deploy', pre('Bash', { command: 'cd x && python scripts/deploy-tables.py --selftest' }), silent);
    check('B: a deploy after a cd is still a deploy', pre('Bash', { command: 'cd x && python3 "scripts/deploy-tables.py" --manifest t.json' }), denies('plan before schema'));
    check('D: an inline curl DELETE to the Web API is denied', pre('Bash', { command: "curl -s -X DELETE -H \"Authorization: Bearer $T\" 'https://org.crm.dynamics.com/api/data/v9.2/app_orders(1f0e)'" }), denies('select before apply', 'same code path'));
    check('D: an inline Invoke-RestMethod PATCH is denied', pre('PowerShell', { command: 'Invoke-RestMethod -Uri "$org/api/data/v9.2/app_orders($id)" -Method Patch -Body $b -Headers $h' }), denies('select before apply'));
    check('D: an inline python requests.delete is denied', pre('Bash', { command: "python -c \"import requests; requests.delete(o + '/api/data/v9.2/app_orders(1)')\"" }), denies('select before apply'));
    check('D: an inline GET (the selection) is allowed', pre('Bash', { command: "curl -s 'https://org.crm.dynamics.com/api/data/v9.2/app_orders?$filter=app_status eq 1&$select=app_name'" }), silent);
    check('D: Invoke-RestMethod GET is allowed', pre('PowerShell', { command: 'Invoke-RestMethod -Uri "$org/api/data/v9.2/app_orders?`$top=5" -Method Get -Headers $h' }), silent);
    check('D: running a write script is not an inline write', pre('Bash', { command: 'python scripts/close-orders.py --apply' }), silent);
    const noPlan = "import requests\nORG='https://org.crm.dynamics.com/api/data/v9.2/'\nfor r in rows:\n    requests.patch(ORG + 'app_orders(%s)' % r, json=b)\n";
    check('D: writing a Web API write script with no plan mode is denied', pre('Write', { file_path: path.join(tmp, 'scripts/close.py'), content: noPlan }), denies('select before apply', 'no plan mode'));
    check('D: the same script with --apply is allowed', pre('Write', { file_path: path.join(tmp, 'scripts/close.py'), content: noPlan + "if '--apply' in sys.argv: pass\n" }), silent);
    check('D: a PowerShell write script with -WhatIf is allowed', pre('Write', { file_path: path.join(tmp, 'scripts/Fix.ps1'), content: '[CmdletBinding(SupportsShouldProcess)]\nInvoke-RestMethod -Uri "$org/api/data/v9.2/x" -Method Delete\n' }), silent);
    check('D: a read-only script is allowed', pre('Write', { file_path: path.join(tmp, 'scripts/read.py'), content: "requests.get('https://org.crm.dynamics.com/api/data/v9.2/app_orders')\n" }), silent);
    check('D: a doc naming a DELETE is not a script', pre('Write', { file_path: path.join(tmp, 'docs/notes.md'), content: '-Method Delete /api/data/v9.2/x' }), silent);
    const withPlan = noPlan + "if '--apply' not in sys.argv: print('plan only'); sys.exit(0)\n";
    check('D: a heredoc script with a plan mode is a script, not an inline write', pre('Bash', { command: `cat > scripts/move.py <<'EOF'\n${withPlan}EOF\npython scripts/move.py` }), silent);
    check('D: a heredoc script fed to python with a plan mode is allowed', pre('Bash', { command: `python - <<'EOF'\n${withPlan}EOF` }), silent);
    check('D: a heredoc script with no plan mode is denied', pre('Bash', { command: `python - <<'EOF'\n${noPlan}EOF` }), denies('select before apply', 'heredoc', 'no plan mode'));
    const drv = "const r = await fetch('http://localhost:8931', { method: 'POST', body: JSON.stringify({ a: 'goto', url: 'https://org.crm.dynamics.com/main.aspx' }) });\n";
    check('D: a POST to the local browser driver is not a Dataverse write', pre('Write', { file_path: path.join(tmp, 'scripts/walk.mjs'), content: drv }), silent);
    const drvGet = "const DRV = 'http://127.0.0.1:8931';\nawait fetch(DRV, {\n  method: 'POST', body: JSON.stringify({ a: 'eval', code: \"fetch('/api/data/v9.2/app_orders?$top=1')\" }) });\nawait page.evaluate(() => indexedDB.deleteDatabase('x'));\n";
    check('D: a driver POST through a variable, carrying a page-side GET, is not a write', pre('Write', { file_path: path.join(tmp, 'scripts/walk2.mjs'), content: drvGet }), silent);
    check('D: an inline curl POST to localhost naming /api/data is not a write', pre('Bash', { command: "curl -s -X POST http://localhost:8931 -d '{\"a\":\"goto\",\"url\":\"https://org.crm.dynamics.com/api/data/v9.2/app_orders\"}'" }), silent);
    check('D: an inline PowerShell POST to a localhost variable is not a write', pre('PowerShell', { command: "$drv = 'http://localhost:8931'; Invoke-RestMethod $drv -Method Post -Body (@{a='eval';code=\"fetch('/api/data/v9.2/x')\"} | ConvertTo-Json)" }), silent);
    const mixed = drv + "await fetch('https://org.crm.dynamics.com/api/data/v9.2/app_orders(1)', { method: 'PATCH', body: b });\n";
    check('D: a driver POST beside a real Dataverse PATCH is still denied, naming the line', pre('Write', { file_path: path.join(tmp, 'scripts/walk3.mjs'), content: mixed }), denies('no plan mode', "matched: await fetch('https://org.crm"));
    const afterLocal = drv + "requests.patch(ORG + 'app_orders(1)', json=b)\n";
    check('D: a remote write on the line after a local one is still a write', pre('Write', { file_path: path.join(tmp, 'scripts/walk4.py'), content: afterLocal }), denies('no plan mode', 'requests.patch'));
    check('D: an inline write after a heredoc is still denied', pre('Bash', { command: `cat > n.txt <<'EOF'\nnote\nEOF\ncurl -X PATCH 'https://org.crm.dynamics.com/api/data/v9.2/app_orders(1)' -d @b.json` }), denies('select before apply', 'even when its GET already ran', 'Write tool'));
    check('B: deploy-tables --plan is allowed', pre('Bash', { command: 'python scripts/deploy-tables.py --plan' }), silent);
    fs.mkdirSync(path.join(tmp, 'docs'), { recursive: true });
    fs.copyFileSync(TEMPLATE, path.join(tmp, 'docs', 'acceptance-contract.md'));
    check('B: the bare template is not a plan', pre('Bash', { command: 'python scripts/deploy-tables.py' }), denies('plan before schema'));
    put('docs/acceptance-contract.md', '# Equipment Loans\n| R1 | lend an item |');
    check('B: a filled contract allows the deploy', pre('Bash', { command: 'python scripts/deploy-tables.py' }), silent);
    put('scripts/canvas-app.json', JSON.stringify({ pluginGate: false }));
    check('pre: opt-out passes', pre('Write', { file_path: path.join(tmp, 'canvas/app/Src/Loans.pa.yaml') }), silent);
    put('scripts/canvas-app.json', JSON.stringify({}));
    put('.claude/hooks/audit-stop.mjs', '// harness');
    check('project harness present passes', evaluate(tmp, {}, env), silent);
    rm('.claude/hooks/audit-stop.mjs');
    put('scripts/canvas-app.json', JSON.stringify({ pluginGate: false }));
    check('opt-out in canvas-app.json passes', evaluate(tmp, {}, env), silent);
    fs.mkdirSync(path.join(tmp, 'canvas', 'app', 'Src'), { recursive: true });
    check('a working directory inside canvas/<app>/Src resolves to the project root',
      projectRoot(path.join(tmp, 'canvas', 'app', 'Src')), (g) => path.resolve(g) === path.resolve(tmp));
    check('opt-out still read from a drifted working directory', evaluate(projectRoot(path.join(tmp, 'canvas', 'app', 'Src')), {}, env), silent);
    put('scripts/canvas-app.json', JSON.stringify({}));
    put('.claude/hooks/standards.config.json', JSON.stringify({ pluginGate: false }));
    check('opt-out in standards.config.json passes', evaluate(tmp, {}, env), silent);
    rm('.claude/hooks/standards.config.json');
    put('DESIGN.md', '# design');
    check('A: DESIGN.md without the prototype is still denied', evaluatePre(tmp, { tool_name: 'Write', tool_input: { file_path: 'canvas/app/Src/Loans.pa.yaml' } }, env), (g) => typeof g === 'string' && g.includes('design/prototype.html does'));
    put('design/prototype.html', '<!doctype html>');
    check('A: designed project may write screens', evaluatePre(tmp, { tool_name: 'Write', tool_input: { file_path: 'canvas/app/Src/Loans.pa.yaml' } }, env), silent);
    check('designed, not shipped, no DOD: passes', evaluate(tmp, {}, env), silent);
    put('out/app.zip', 'zip');
    check('shipped without critique and review blocks', evaluate(tmp, {}, env), blocks('design-critique.md', 'docs/review.md'));
    put('docs/design-critique.md', 'Score 34/40. Screens: list-1440.png list-390.png'); put('docs/review.md', '# findings');
    check('complete project passes', evaluate(tmp, {}, env), silent);
    put('plugins/installed_plugins.json', JSON.stringify({ plugins: { 'dod@dod-skill': [{}] } }), cfgHome);
    check('dod detected', dodInstalled(env), (g) => g === true);
    check('dod installed is not a demand (opt-in since 0.20)', evaluate(tmp, {}, env), silent);
    rm('docs/acceptance-contract.md');
    put('docs/dod/equipment-loans.md', '# plan');
    check('B: a DOD plan also counts as the plan', evaluatePre(tmp, { tool_name: 'Bash', tool_input: { command: 'python scripts/deploy-tables.py' } }, env), silent);
    rm('docs/dod');
    // R1, R2 from a transcript
    const tr = path.join(tmp, 't.jsonl');
    const line = (o) => JSON.stringify(o);
    const asst = (text, extra = {}) => line({ type: 'assistant', message: { content: [{ type: 'text', text }] }, ...extra });
    const res = (text) => line({ type: 'user', message: { content: [{ type: 'tool_result', content: text }] } });
    const st2 = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-gate-state-'));
    const stop = (lines, sid = 'r', e = {}) => { fs.writeFileSync(tr, lines.join('\n')); return decideStop(tmp, { session_id: sid, transcript_path: tr }, e, st2); };
    const cli = line({ type: 'user', entrypoint: 'cli', message: { content: 'go' } });
    const sdk = line({ type: 'user', entrypoint: 'sdk-cli', message: { content: 'go' } });
    check('R1: pending background shell blocks', stop([cli, res('Command running in background with ID: b1x. Output is being written to: x'), asst('I will continue when the walks report.')], 'r1'),
      (g) => g.block && g.reason.includes('still running (b1x)'));
    check('R1: completed background shell passes', stop([cli, res('Command running in background with ID: b1x.'), line({ type: 'user', message: { content: '<task-notification>\n<task-id>b1x</task-id>\n<status>completed</status>' } }), asst('All walks passed.')], 'r1b'),
      (g) => !g.block);
    check('R2: unattended question blocks', stop([sdk, asst('Decisions I need from you:\n1. Install Playwright? Recommend: yes.')], 'r2'),
      (g) => g.block && g.reason.includes('No person is present'));
    check('R2: the same question with a person present passes', stop([cli, asst('Decisions I need from you:\n1. Install Playwright? Recommend: yes.')], 'r2b'), (g) => !g.block);
    check('R2: a request without a question mark blocks', stop([sdk, asst("I'm still waiting on your choice for the plan review: (a) run it, which I recommend.")], 'r2f'), (g) => g.block);
    check('R2: an unattended hand-back without a question passes', stop([sdk, asst('Built and verified: 35 of 35 rows pass.')], 'r2c'), (g) => !g.block);
    check('R2: "unattended": true in canvas-app.json counts', (put('scripts/canvas-app.json', JSON.stringify({ unattended: true })), stop([cli, asst('Should I publish now? I recommend yes.')], 'r2d')), (g) => g.block);
    put('scripts/canvas-app.json', JSON.stringify({}));
    check('R2: a sidechain question is not the lead\'s', stop([sdk, asst('Shall I continue? Recommend yes.', { isSidechain: true }), asst('Done.')], 'r2e'), (g) => !g.block);
    const rr = [1, 2, 3, 4].map(() => stop([sdk, asst('May I proceed? I recommend yes.')], 'r3').block);
    check('run checks block three times, then pass', rr, (g) => g.join() === 'true,true,true,false');
    put('.claude/hooks/audit-stop.mjs', '// harness');
    check('run checks apply with the project harness too', stop([sdk, asst('Shall I go on? Recommend yes.')], 'r4'), (g) => g.block);
    rm('.claude/hooks/audit-stop.mjs');
    fs.rmSync(st2, { recursive: true, force: true });
    // PostToolUse budget
    const st3 = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-gate-budget-'));
    put('scripts/canvas-app.json', JSON.stringify({ appId: 'x', canvasSrc: 'canvas/app/Src' }));
    const t0 = 1_000_000_000_000;
    const post = (n, at, tool = 'Bash') => { let out = null; for (let i = 0; i < n; i++) out = decidePost(tmp, { tool_name: tool, session_id: 'b1' }, st3, at) || out; return out; };
    check('post: a Read is ignored', decidePost(tmp, { tool_name: 'Read', session_id: 'b0' }, st3, t0), silent);
    {
      const st4 = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-hint-'));
      const hp = (tool, ti) => decidePost(tmp, { tool_name: tool, session_id: 'h1', tool_input: ti }, st4, t0);
      check('hint: a hand-rolled Flow API runs read names flow-runs.py', hp('Bash', { command: "curl -s \"https://api.flow.microsoft.com/providers/Microsoft.ProcessSimple/environments/e/flows/f/runs?api-version=2016-11-01\"" }), (g) => typeof g === 'string' && g.includes('flow-runs.py'));
      check('hint: said once a session', hp('Bash', { command: 'curl -s https://api.flow.microsoft.com/x/flows/f/runs' }), silent);
      check('hint: a script written to read flowruns names it too (another session)', decidePost(tmp, { tool_name: 'Write', session_id: 'h2', tool_input: { content: "u = org + '/api/data/v9.2/flowruns?$select=status'" } }, st4, t0), (g) => typeof g === 'string' && g.includes('flow-runs.py'));
      check('hint: a Write with nothing to hint is silent', decidePost(tmp, { tool_name: 'Write', session_id: 'h3', tool_input: { content: 'print(1)' } }, st4, t0), silent);
      check('hint: importjobs polling names import-watch.py', hp('PowerShell', { command: 'Invoke-RestMethod "$org/api/data/v9.2/importjobs?$select=progress"' }), (g) => typeof g === 'string' && g.includes('import-watch.py'));
      fs.rmSync(st4, { recursive: true, force: true });
    }
    check('post: 39 shell calls say nothing', post(39, t0), silent);
    check('post: the 40th reports the count', post(1, t0), (g) => typeof g === 'string' && g.includes('40 shell calls') && g.includes('walk <folder>'));
    check('post: the next note waits 40 more', post(39, t0), silent);
    check('post: 45 minutes reports the budget once', post(1, t0 + 46 * 60000), (g) => typeof g === 'string' && g.includes('46 minutes') && g.includes('ship once'));
    check('post: the same mark is not repeated', post(1, t0 + 50 * 60000), silent);
    check('post: a jump past several marks reports once', post(1, t0 + 125 * 60000), (g) => typeof g === 'string' && g.includes('125 minutes'));
    // Design helper cap: DESIGN.md's write time starts the clock, the prototype stops it.
    rm('design'); put('DESIGN.md', '# Design');
    const dAt = fs.statSync(path.join(tmp, 'DESIGN.md')).mtimeMs;
    const dpost = (sid, mins) => decidePost(tmp, { tool_name: 'Bash', session_id: sid }, st3, dAt + mins * 60000);
    check('post: design 15 minutes in says nothing', dpost('d1', 15), silent);
    check('post: design past 20 minutes reports once', dpost('d1', 25), (g) => typeof g === 'string' && g.includes('25 minutes ago') && g.includes('design/app-formulas.txt'));
    check('post: the design note is not repeated', dpost('d1', 30), silent);
    check('post: a DESIGN.md from an earlier day is not the design lane of this session', dpost('d3', 41887), silent);
    put('design/prototype.html', '<!doctype html>');
    check('post: prototype written, no design note', dpost('d2', 40), silent);
    check('post: silent outside a build folder', (put('scripts/canvas-app.json', '{}'), rm('canvas'), decidePost(tmp, { tool_name: 'Bash', session_id: 'b9' }, st3, t0)), silent);
    fs.rmSync(st3, { recursive: true, force: true });
    // Scope: each rule silent outside its surfaces, active inside them (references/rules-and-scope.md)
    {
      const sc = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-gate-scope-'));
      const sput = (rel, text = 'x') => put(rel, text, sc);
      const scl = (rel) => fs.rmSync(path.join(sc, rel), { recursive: true, force: true });
      const st3 = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-gate-scope-state-'));
      const trs = path.join(sc, 't.jsonl');
      const L = (o) => JSON.stringify(o);
      const bgPending = [L({ type: 'user', entrypoint: 'cli', message: { content: 'go' } }),
        L({ type: 'user', message: { content: [{ type: 'tool_result', content: 'Command running in background with ID: z9.' }] } }),
        L({ type: 'assistant', message: { content: [{ type: 'text', text: 'Waiting.' }] } })];
      const stopIn = (sid) => { fs.writeFileSync(trs, bgPending.join('\n')); return decideStop(sc, { session_id: sid, transcript_path: trs }, {}, st3); };
      check('scope: R1 is silent in a folder that is not a Power Platform project', stopIn('s1'), (g) => !g.block);
      sput('.ship-work/writes.json', '[]');
      check('scope: R1 applies once the folder is a Power Platform project', stopIn('s2'), (g) => g.block && g.reason.includes('still running (z9)'));
      scl('.ship-work');
      sput('solution/src/Other/Solution.xml', '<ImportExportXml/>'); sput('solution/src/AppModules/app/AppModule.xml', '<AppModule/>');
      check('scope: a Dataverse or model-driven solution gets no build gate (no design rule)', evaluate(sc, {}, env), silent);
      check('scope: a solution folder counts as a Power Platform project for the run checks', ppProject(sc), (g) => g === true);
      scl('solution');
      sput('fabric/notebooks/load.py', 'rows = read()\n');
      check('scope: a Fabric folder with no report gets no design rule', evaluate(sc, {}, env), silent);
      sput('fabric/notebooks/load.py', "token = get_token()\nnotebookutils.fs.put('Files/landing/t.txt', token, True)\n");
      check('scope: the token rule applies in a Fabric folder with no report', evaluate(sc, {}, env), blocks('[All builds; most often Fabric]', 'fabric/notebooks/load.py:2'));
      scl('fabric');
      // canvas: no critique floor (no measured canvas evidence yet); pages: floor applies
      sput('canvas/app/Src/Screen1.pa.yaml', 'Screens: {}'); sput('DESIGN.md', '# d'); sput('design/prototype.html', '<!doctype html>');
      sput('out/app.msapp', 'x'); sput('docs/review.md', '# findings');
      sput('docs/design-critique.md', 'Score 24/40. list-1440.png list-390.png');
      check('scope: a canvas critique of 24/40 passes (the floor is Power Pages only)', evaluate(sc, {}, env), silent);
      check('critiqueState: no floor passes 24/40', critiqueState('Score 24/40 a.png', null), silent);
      check('scope: every build-gate message names its surfaces', (scl('DESIGN.md'), evaluate(sc, {}, env)), blocks('[Canvas] DESIGN.md is missing'));
      // the harness calls the same rules
      sput('.claude/hooks/audit-stop.mjs', '// harness');
      check('harness present: the plugin Stop hook stands aside', evaluate(sc, {}, env), silent);
      check('harness present: audit-stop gets the same rules (opts.harness)', evaluate(sc, {}, env, { harness: true }), blocks('[Canvas] DESIGN.md is missing'));
      scl('.claude'); scl('canvas'); scl('out'); scl('docs'); scl('design');
      // C. flow lint before a solution import
      const imp = { tool_name: 'Bash', tool_input: { command: 'pac solution import --path out/App.zip' } };
      check('C: an import with no flows passes', evaluatePre(sc, imp, env), silent);
      sput('solution/src/Workflows/Notify-1.json', '{}'); sput('solution/src/Workflows/Sweep-2.json', '{}');
      check('C: an import with flows and no lint run is refused', evaluatePre(sc, imp, env), (g) => typeof g === 'string' && g.includes('[Power Automate]') && g.includes('no lint-flows.mjs run'));
      sput('.ship-work/flow-lint.json', JSON.stringify({ at: new Date(Date.now() + 5000).toISOString(), clean: true, count: 1 }));
      check('C: a lint run over fewer flows than exist is refused', evaluatePre(sc, imp, env), (g) => typeof g === 'string' && g.includes('covered 1 of 2'));
      sput('.ship-work/flow-lint.json', JSON.stringify({ at: new Date(Date.now() + 5000).toISOString(), clean: false, count: 2 }));
      check('C: a lint run with errors is refused', evaluatePre(sc, imp, env), (g) => typeof g === 'string' && g.includes('found errors'));
      sput('.ship-work/flow-lint.json', JSON.stringify({ at: new Date(Date.now() + 5000).toISOString(), clean: true, count: 2 }));
      check('C: a clean lint run over every flow passes', evaluatePre(sc, imp, env), silent);
      sput('.ship-work/flow-lint.json', JSON.stringify({ at: new Date(Date.now() - 60000).toISOString(), clean: true, count: 2 }));
      check('C: a flow changed after the lint run is refused', evaluatePre(sc, imp, env), (g) => typeof g === 'string' && g.includes('changed after'));
      check('C: other pac commands are not held', evaluatePre(sc, { tool_name: 'Bash', tool_input: { command: 'pac solution export --name App' } }, env), silent);
      fs.rmSync(sc, { recursive: true, force: true }); fs.rmSync(st3, { recursive: true, force: true });
    }
    // Power Pages builds, in a folder of their own: found by website.yml; critique floor; review topics
    const pg = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-gate-pages-'));
    const pput = (rel, text = 'x') => put(rel, text, pg);
    pput('.work/rt/x/website.yml', 'adx_name: scratch');
    check('pages: website.yml only in a dot folder is not a build', evaluate(pg, {}, env), silent);
    pput('site/portal---p/website.yml', 'adx_name: Portal');
    check('pages: a bare site asks for design, critique and review', evaluate(pg, {}, env), blocks('DESIGN.md is missing', 'design-critique.md is missing', 'docs/review.md is missing'));
    pput('DESIGN.md', '# d'); pput('docs/design-critique.md', 'Score 25/40. home-1440.png home-390.png');
    pput('docs/review/round-1.md', 'Tried impersonation on the profile page; Web API 404; refusals held.');
    check('pages: critique under 30 and a review without scope block', evaluate(pg, {}, env), blocks('scores 25/40, under 30', 'table permission scope'));
    pput('docs/design-critique.md', 'Score 25/40, then 32/40 after the fix batch. home-1440.png');
    pput('docs/review/round-1.md', 'Identity: profile page edits refused. Table permission scope: Global read only with the Web API off. /_api 404. Refusals held.');
    check('pages: last score 32 and a full review pass', evaluate(pg, {}, env), silent);
    pput('docs/design-critique.md', 'Score 27/40. home-1440.png. Below 30 accepted: the owner chose the list layout.');
    check('pages: under 30 with a stated reason passes', evaluate(pg, {}, env), silent);
    check('critiqueState: no /40 number is not judged', critiqueState('score good. a.png'), silent);
    check('pages: the post budget counts a site folder', isBuildFolder(pg), (g) => g === true);
    fs.rmSync(pg, { recursive: true, force: true });
    // R3 seed state
    const sw = (rel, obj) => put('.ship-work/' + rel, JSON.stringify(obj));
    rm('.ship-work');
    check('R3: nothing written, no check: silent', seedState(tmp), silent);
    put('seed.json', '{}');
    sw('writes.json', [{ at: '2026-10-05T03:00:00.000Z', scenario: 'lend' }]);
    check('R3: a write and no check blocks', seedState(tmp), (g) => typeof g === 'string' && g.includes('no seed check'));
    sw('seed-check.json', { at: '2026-10-05T02:59:00.000Z', clean: true });
    check('R3: a clean check older than the write blocks', seedState(tmp), (g) => typeof g === 'string' && g.includes('older than the last write'));
    sw('seed-check.json', { at: '2026-10-05T03:05:00.000Z', clean: true });
    check('R3: a clean check after the last write passes', seedState(tmp), silent);
    sw('seed-check.json', { at: '2026-10-05T03:06:00.000Z', clean: false });
    check('R3: a check that found drift blocks', seedState(tmp), (g) => typeof g === 'string' && g.includes('found drift'));
    check('R3: reaches the stop as a run check', runChecks(tmp, {}, {}).join(' '), (g) => g.includes('seed-data.py seed'));
    sw('seed-check.json', { at: '2026-10-05T03:05:00.000Z', clean: true });
    put('seed.json', '{}');
    check('R3: hasSeed finds seed.json', hasSeed(tmp), (g) => g === true);
    rm('seed.json'); rm('.ship-work/seed-check.json');
    check('R3: no seed file, a write, no list -> asks for test rows, not a reseed', runChecks(tmp, {}, {}).join(' '), (g) => g.includes('docs/test-rows.md') && !g.includes('seed-data.py seed'));
    put('docs/test-rows.md', '# Test rows');
    check('R3: no seed file, rows listed after the write passes', seedState(tmp), silent);
    rm('docs/test-rows.md');
    rm('.ship-work');
    put('canvas/app/Src/Screen1.pa.yaml', 'Screens: {}'); put('scripts/canvas-app.json', '{}');
    put('fabric/notebooks/refresh.py', "token = get_token()\nnotebookutils.fs.put('Files/landing/t.txt', token, True)\n");
    check('token written to a lakehouse blocks', evaluate(tmp, {}, env), blocks('access token', 'fabric/notebooks/refresh.py:2'));
    put('fabric/notebooks/refresh.py', 'def token_file_url():\n    return "%s/%s/Files/_runtime/dv_token.txt" % (ONELAKE, item)\n');
    check('token file on OneLake over REST blocks', evaluate(tmp, {}, env), blocks('access token', 'fabric/notebooks/refresh.py:2'));
    put('fabric/notebooks/refresh.py', "rows = read_rows()\nnotebookutils.fs.put('Files/landing/rows.json', rows, True)\n");
    check('non-token lakehouse write passes', evaluate(tmp, {}, env), silent);
    rm('canvas'); rm('DESIGN.md'); rm('design');
    check('unrelated write stays silent', evaluatePre(tmp, { tool_name: 'Write', tool_input: { file_path: 'notes/readme.md' } }, env), silent);
    // E. feedback through feedback.mjs only
    {
      const fb = (tool, ti, root = tmp) => evaluatePre(root, { tool_name: tool, tool_input: ti }, env);
      const denied = (g) => typeof g === 'string' && g.includes('feedback.mjs');
      check('E: gh issue create on the skill repo is denied', fb('Bash', { command: 'gh issue create --repo KDavidP1987/power-platform-skill --title x --body y' }), denied);
      check('E: full-path gh.exe comment is denied', fb('PowerShell', { command: '& "C:\\Tools\\gh\\bin\\gh.exe" issue comment 3 -R KDavidP1987/power-platform-skill --body x' }), denied);
      check('E: gh api POST to the skill\'s issues is denied', fb('Bash', { command: 'gh api repos/KDavidP1987/power-platform-skill/issues -f title=x' }), denied);
      check('E: a GitHub MCP issue write on the skill repo is denied', fb('mcp__github__issue_write', { owner: 'KDavidP1987', repo: 'power-platform-skill', title: 'x' }), denied);
      check('E: another repository is not touched', fb('Bash', { command: 'gh issue create --repo someone/other --title x' }), silent);
      check('E: an MCP write on another repo is not touched', fb('mcp__github__issue_write', { owner: 'someone', repo: 'other' }), silent);
      check('E: reading issues is allowed', fb('Bash', { command: 'gh issue list --repo KDavidP1987/power-platform-skill' }), silent);
      check('E: gh issue close is allowed', fb('Bash', { command: 'gh issue close 4 --repo KDavidP1987/power-platform-skill' }), silent);
      check('E: running feedback.mjs is allowed', fb('Bash', { command: 'node scripts/feedback.mjs file .ship-work/feedback/a.md --yes' }), silent);
      check('E: a heredoc that quotes the command is data', fb('Bash', { command: "cat > notes.md <<'EOF'\ngh issue create --repo KDavidP1987/power-platform-skill\nEOF" }), silent);
      const clone = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-gate-clone-'));
      fs.mkdirSync(path.join(clone, '.claude-plugin'));
      fs.writeFileSync(path.join(clone, '.claude-plugin', 'plugin.json'), JSON.stringify({ name: 'power-platform' }));
      check('E: a bare gh issue create inside the skill clone is denied', fb('Bash', { command: 'gh issue create --title x --body y' }, clone), denied);
      fs.mkdirSync(path.join(clone, 'scripts'));
      fs.writeFileSync(path.join(clone, 'scripts', 'canvas-app.json'), JSON.stringify({ pluginGate: false }));
      check('E: holds even with pluginGate false', fb('Bash', { command: 'gh issue create --title x --body y' }, clone), denied);
      check('E: a quoted path with spaces is still gh', fb('PowerShell', { command: '& "C:\\Program Files\\GitHub CLI\\gh.exe" issue create -R KDavidP1987/power-platform-skill -t x -b y' }), denied);
      fs.rmSync(clone, { recursive: true, force: true });
    }
    put('fabric/report/App.Report/definition.pbir', '{}');
    check('report only, no DESIGN.md blocks (no prototype demand)', evaluate(tmp, {}, env), (g) => blocks('DESIGN.md is missing')(g) && !g.includes('prototype.html is missing'));
    rm('fabric');
    // Session scope, record folders, nested repos and stopped tasks (0.27.1: four live misfires)
    {
      const sx = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-gate-sess-'));
      const xp = (rel, text = 'x') => put(rel, text, sx);
      const T = path.join(sx, 't.jsonl');
      const J = (o) => JSON.stringify(o);
      const use = (name, input) => J({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } });
      const ev = (lines) => { fs.writeFileSync(T, lines.join('\n')); return evaluate(sx, { transcript_path: T }, env); };
      xp('canvas/app/Src/Screen1.pa.yaml', 'Screens: {}');
      check('session: a docs and data session in a canvas project is not held to the design steps',
        ev([use('Edit', { file_path: path.join(sx, 'docs/user-guide.md') }), use('Bash', { command: 'python scripts/report.py --read-only' })]), silent);
      check('session: writing a screen is a build', ev([use('Write', { file_path: path.join(sx, 'canvas/app/Src/Screen1.pa.yaml') })]), blocks('DESIGN.md is missing'));
      check('session: a push is a build', ev([use('Bash', { command: 'python scripts/canvas-mcp.py hold' })]), blocks('DESIGN.md is missing'));
      check('session: no transcript keeps the old rule', evaluate(sx, {}, env), blocks('DESIGN.md is missing'));
      xp('design/DESIGN.md', '# d');
      for (const n of ['A', 'B']) xp(`canvas/app/Src/${n}.pa.yaml`, 'Screens: {}');
      check('records: design/DESIGN.md counts; an established app is not asked for a prototype',
        ev([use('Write', { file_path: path.join(sx, 'canvas/app/Src/A.pa.yaml') })]), silent);
      xp('portal/site/p---x/website.yml', 'adx_name: P'); xp('portal/DESIGN.md', '# d');
      xp('portal/docs/design-critique.md', 'Score 33/40. home-1440.png home-390.png');
      xp('docs/review.md', 'Identity held. Table permission scope: global read off. Web API 404. Refusals held.');
      check('records: a site\'s records beside it count, and an untouched profile page is not demanded',
        ev([use('Edit', { file_path: path.join(sx, 'portal/site/p---x/web-pages/home/Home.webpage.copy.html') })]), silent);
      check('records: editing the profile page asks for it in the review',
        ev([use('Edit', { file_path: path.join(sx, 'portal/site/p---x/web-pages/profile/Profile.webpage.copy.html') })]), blocks('profile page'));
      // an umbrella folder of repos: a sibling repo's site is not this folder's build
      const um = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-gate-umbrella-'));
      put('PROJ/.git/HEAD', 'ref: refs/heads/main', um); put('PROJ/site/s---y/website.yml', 'adx_name: Y', um);
      check('nested repo: an umbrella folder does not take a sibling project\'s site', pagesSites(um), (g) => g.length === 0);
      check('nested repo: the project itself still finds its site', pagesSites(path.join(um, 'PROJ')), (g) => g.length === 1);
      fs.rmSync(um, { recursive: true, force: true });
      // R1: a stopped or killed task is finished
      const res = (t) => J({ type: 'user', message: { content: [{ type: 'tool_result', content: t }] } });
      const outF = path.join(sx, 'studio.out');
      const facts = (lines) => { fs.writeFileSync(T, lines.join('\n')); return transcriptFacts(T).pending; };
      check('R1: TaskStop finishes a background task', facts([res('Command running in background with ID: hold1. Output is being written to: x'), use('TaskStop', { task_id: 'hold1' })]), (g) => g.length === 0);
      fs.writeFileSync(outF, 'studio ready\n[killed]\n');
      check('R1: output ending in [killed] is finished', facts([res(`Command running in background with ID: hold2. Output is being written to: ${outF}`)]), (g) => g.length === 0);
      fs.writeFileSync(outF, 'studio ready\n');
      check('R1: a live holder is still running', facts([res(`Command running in background with ID: hold3. Output is being written to: ${outF}`)]), (g) => g.join() === 'hold3');
      fs.writeFileSync(outF, 'STUDIO READY\n\nHolding Studio open. Leave with `close-studio`, never by killing the window.\n');
      fs.writeFileSync(T, res(`Command running in background with ID: hold4. Output is being written to: ${outF}`));
      check('R1: a Studio holder is named, with close-studio as the way out', transcriptFacts(T).studioHolders, (g) => g.join() === 'hold4');
      fs.writeFileSync(outF, 'walk 3 of 9\n');
      check('R1: other background work is not called a Studio holder', transcriptFacts(T).studioHolders, (g) => g.length === 0);
      fs.rmSync(sx, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(cfgHome, { recursive: true, force: true });
  }
  if (fails.length) { console.log('selftest FAILED:\n  ' + fails.join('\n  ')); process.exit(1); }
  console.log(`selftest ok: ${CASES} plugin-gate cases (Stop: unrelated silent, design missing, three blocks per session then a note, per-session count, ` +
    'no-id fallback, harness present, two opt-outs, designed, shipped without critique/review, complete, dod opt-in, background shell pending and done, unattended question, attended question, unattended hand-back, unattended flag, sidechain, run-check cap, run checks with harness, token to ' +
    'lakehouse, token file over REST, non-token write, report-only; Scope: R1 silent outside, R1 inside, Dataverse/model-driven silent, solution is a project, Fabric no design rule, Fabric token rule, canvas no floor, no-floor state, labelled messages, harness stands aside, harness same rules; C: no flows, no lint, partial lint, lint errors, clean lint, stale lint, other pac; Pages: dot folder ignored, bare site, critique floor and review topics, full pass, stated reason, unjudged score, budget folder; R3: silent, write without check, stale check, clean after write, drift, as a run check, seed found, no seed asks for test rows, no seed listed; Session (0.27.1): docs/data session silent, screen write, push, no transcript, design/DESIGN.md + established app, site records beside it, profile only when touched, umbrella nested repo, project finds its site, TaskStop, [killed] output, live holder; PostToolUse: Read ignored, 39 silent, 40th note, next after 40, 45-minute mark once, no repeat, jump past marks, design cap silent, design cap once, design note once only, design cap stops at the prototype, outside a build; PreToolUse: screen write before design by file, cmdlet and redirect, umbrella root (quoted path with spaces, leading cd, relative), glob read with a stderr redirect, read to elsewhere, established app, ' +
    'App.pa.yaml, _EditorState, shell read, other tools, prototype missing, designed, deploy-tables with and without --plan, bare template, ' +
    'filled contract, dod plan, opt-out, unrelated write)');
  process.exit(0);
}
