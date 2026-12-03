// canvas-page.mjs: the data and in-page functions canvas-browser.mjs uses, kept apart so each file stays small
// enough to read whole. Nothing here runs on import: SELECTOR_DEFAULTS is a table, and MEASURE / SCROLLERS are
// functions canvas-browser.mjs passes to frame.evaluate, so each must stay self-contained (no outer variables).

// --- UI anchors ------------------------------------------------------------------------------
// Every selector, text anchor, title marker and URL shape this driver relies on, in ONE table.
// Microsoft changes Studio and the player without notice; when something stops resolving, fix
// assets/selectors.json (and these defaults), then prove it with `doctor`. These compiled-in
// defaults are the fallback when the file is missing or unreadable; a file entry overrides the
// fields it names. Keep the two in step - `--selftest` fails when they differ.
export const SELECTOR_DEFAULTS = {
  'portal.makerHome':         { surface: 'portal', kind: 'template', value: 'https://make.powerapps.com/', check: 'required' },
  'portal.makerUrl':          { surface: 'portal', kind: 'regex', pattern: 'make\\.powerapps\\.com', flags: '', check: 'required' },
  'portal.signedInUrl':       { surface: 'portal', kind: 'regex', pattern: 'make\\.powerapps\\.com/(environments|e/|home)', flags: '', check: 'required' },
  'portal.signInUrl':         { surface: 'portal', kind: 'regex', pattern: 'login\\.microsoftonline\\.com|signin', flags: 'i', check: 'conditional' },
  'portal.signInInput':       { surface: 'portal', kind: 'css', value: 'input[name="loginfmt"], #i0116', check: 'conditional' },
  'portal.playerUrl':         { surface: 'player', kind: 'template', value: 'https://apps.powerapps.com/play/e/{environmentId}/a/{appId}', check: 'required' },
  'portal.studioUrl':         { surface: 'studio', kind: 'template', check: 'required',
    value: 'https://make.powerapps.com/e/{environmentId}/canvas/?action=edit&app-id=/providers/Microsoft.PowerApps/apps/{appId}' },
  'portal.newAppUrl':         { surface: 'studio', kind: 'template', check: 'conditional',
    value: 'https://make.powerapps.com/e/{environmentId}/canvas/?action=new-blank&form-factor={formFactor}&name={name}&solution-id={solutionId}' },
  'portal.appIdInUrl':        { surface: 'studio', kind: 'regex', pattern: 'app-id=(?:%2F|/)providers(?:%2F|/)Microsoft\\.PowerApps(?:%2F|/)apps(?:%2F|/)([0-9a-f-]{36})', flags: 'i', check: 'conditional' },
  'player.controlAttribute':  { surface: 'player', kind: 'attribute', value: 'data-control-name', check: 'required' },
  'player.consentAllow':      { surface: 'player', kind: 'role', role: 'button', name: '^allow$', flags: 'i', check: 'conditional' },
  'player.staleBanner':       { surface: 'player', kind: 'text', pattern: 'old version of this app', flags: 'i', check: 'conditional' },
  'player.throttled':        { surface: 'player', kind: 'regex', pattern: 'Throttle\\.htm|does not match any known API routes', flags: 'i', check: 'conditional' },
  'player.staleRefresh':     { surface: 'player', kind: 'role', role: 'button', name: '^refresh$', flags: 'i', check: 'conditional' },
  'player.batchUrl':          { surface: 'player', kind: 'regex', pattern: '/api/data/v9\\.\\d/\\$batch', flags: '', check: 'conditional' },
  'studio.titleEditing':      { surface: 'studio', kind: 'regex', pattern: '\\(Editing\\)', flags: 'i', check: 'required' },
  'studio.titleReadOnly':     { surface: 'studio', kind: 'regex', pattern: '\\(Read-only\\)', flags: 'i', check: 'conditional' },
  'studio.authoringFrameUrl': { surface: 'studio', kind: 'regex', pattern: 'authoring\\..*powerapps\\.com', flags: '', check: 'required' },
  'studio.saveButton':        { surface: 'studio', kind: 'css', value: 'button[aria-label^="Save" i]', check: 'required' },
  'studio.saveFlyout':        { surface: 'studio', kind: 'anyOf', check: 'required', anyOf: [
    // Studio (2026-11): Save is a split menu item; its chevron is a child button named "More options".
    { kind: 'css', value: '[role="menuitem"][aria-label^="Save" i] button[aria-label="More options" i][aria-haspopup]' },
    { kind: 'css', value: 'button[aria-haspopup][aria-label*="save" i]:not([aria-label="Save" i]):not([aria-label^="Save (" i])' },
    { kind: 'css', value: 'button[aria-label*="more save" i]' },
    { kind: 'css', value: 'button[aria-label*="save options" i]' }] },
  'studio.savedStamp':        { surface: 'studio', kind: 'regex', pattern: '\\bSaved:[ \\t]*([^\\n]{1,48})', flags: 'i', check: 'required' },
  'studio.disconnected':      { surface: 'studio', kind: 'regex', pattern: 'There[\'’]s been a disconnect', flags: 'i', check: 'conditional' },
  'studio.publishButton':     { surface: 'studio', kind: 'css', value: 'button[aria-label^="Publish" i]', check: 'required' },
  'studio.publishConfirm':    { surface: 'studio', kind: 'anyOf', check: 'conditional', anyOf: [
    { kind: 'role', role: 'button', name: 'publish this version', flags: 'i' },
    { kind: 'css', value: 'button:has-text("Publish this version")' },
    { kind: 'role', role: 'button', name: '^publish$', flags: 'i' }] },
  'studio.publishToSharePoint': { surface: 'studio', kind: 'anyOf', check: 'conditional', anyOf: [
    { kind: 'role', role: 'button', name: '^publish to sharepoint$', flags: 'i' },
    { kind: 'css', value: 'button:has-text("Publish to SharePoint")' }] },
  'studio.publishedToSharePoint': { surface: 'studio', kind: 'regex', pattern: 'All changes are saved and published', flags: 'i', check: 'conditional' },
  'studio.closePreview':     { surface: 'studio', kind: 'css', value: 'button[aria-label^="Close preview" i]', check: 'conditional' },
  'studio.leaveButton':       { surface: 'studio', kind: 'css', value: 'button:has-text("Leave")', check: 'conditional' },
  'studio.unsavedDontSave':   { surface: 'studio', kind: 'css', value: '[role="alertdialog"]:has-text("Unsaved changes") button:has-text("Don\'t save"), [role="dialog"]:has-text("Unsaved changes") button:has-text("Don\'t save")', check: 'conditional' },
  'studio.unsavedDialog':     { surface: 'studio', kind: 'css', value: '[role="alertdialog"]:has-text("Unsaved changes"), [role="dialog"]:has-text("Unsaved changes")', check: 'conditional' },
  'studio.backButton':        { surface: 'studio', kind: 'css', value: 'button[aria-label^="Back" i]', check: 'required' },
  'studio.gotIt':             { surface: 'studio', kind: 'anyOf', check: 'conditional', anyOf: [
    { kind: 'role', role: 'button', name: '^got it$', flags: 'i' },
    { kind: 'css', value: 'button:has-text("Got it")' }] },
  'studio.notificationClose': { surface: 'studio', kind: 'role', role: 'button', name: 'notification close$', flags: 'i', check: 'conditional' },
  'studio.welcomeSkip':       { surface: 'studio', kind: 'css', value: '[role="dialog"]:has-text("Welcome to Power Apps Studio") button:has-text("Skip")', check: 'conditional' },
  'studio.welcomeDontShow':   { surface: 'studio', kind: 'css', value: '[role="dialog"]:has-text("Welcome to Power Apps Studio") input[type="checkbox"]', check: 'conditional' },
  'studio.appSettings':       { surface: 'studio', kind: 'role', role: 'menuitem', name: '^app settings$', flags: 'i', check: 'conditional' },
  'studio.settingsDisplayTab': { surface: 'studio', kind: 'role', role: 'tab', name: '^display$', flags: 'i', check: 'conditional' },
  'studio.settingsUpdatesTab': { surface: 'studio', kind: 'role', role: 'tab', name: '^updates$', flags: 'i', check: 'conditional' },
  'studio.appLayout':         { surface: 'studio', kind: 'role', role: 'combobox', name: '^app layout$', flags: 'i', check: 'conditional' },
  'studio.listOption':        { surface: 'studio', kind: 'css', value: '[role="option"]', check: 'conditional' },
  'studio.modernSwitch':      { surface: 'studio', kind: 'role', role: 'switch', name: '^modern controls and themes$', flags: 'i', check: 'conditional' },
  'studio.coauthoringSwitch': { surface: 'studio', kind: 'role', role: 'switch', name: '^coauthoring$', flags: 'i', check: 'conditional' },
  'studio.saveRefreshUpdate': { surface: 'studio', kind: 'css', value: '[role="alertdialog"] button:has-text("Update")', check: 'conditional' },
  'studio.closeSettings':     { surface: 'studio', kind: 'role', role: 'button', name: '^close( settings)?$', flags: 'i', check: 'conditional' },
  'studio.addData':           { surface: 'studio', kind: 'role', role: 'menuitem', name: '^add data$', flags: 'i', check: 'conditional' },
  'studio.dataSearch':        { surface: 'studio', kind: 'role', role: 'searchbox', name: '^search$', flags: 'i', check: 'conditional' },
  'studio.dataItemDescription': { surface: 'studio', kind: 'template', value: 'Table {logical}', check: 'conditional' },
  'studio.dataSourceAdded':   { surface: 'studio', kind: 'regex', pattern: 'data source was successfully added|was added to your app', flags: 'i', check: 'conditional' },
  'studio.dataSourceMore':    { surface: 'studio', kind: 'template', value: 'More options for {display}', check: 'conditional' },
  'studio.dataSourceRemove':  { surface: 'studio', kind: 'role', role: 'menuitem', name: '^remove$', flags: 'i', check: 'conditional' },
  'studio.dataSourceRemoved': { surface: 'studio', kind: 'regex', pattern: 'successfully removed from (the )?app', flags: 'i', check: 'conditional' },
  'studio.dataPane':          { surface: 'studio', kind: 'anyOf', check: 'conditional', anyOf: [
    { kind: 'role', role: 'tab', name: '^data$', flags: 'i' },
    { kind: 'role', role: 'button', name: '^data$', flags: 'i' },
    // Studio (2026-11): the left rail's Data is a button with role menuitem and aria-label "Data".
    { kind: 'css', value: 'button[role="menuitem"][aria-label="Data" i]' }] },
  'studio.canvasRoute':       { surface: 'studio', kind: 'regex', pattern: '/canvas/', flags: '', check: 'required' },
  'studio.editUrl':           { surface: 'studio', kind: 'regex', pattern: '[?&]action=edit', flags: '', check: 'conditional' },
  'studio.formulaBar':        { surface: 'studio', kind: 'role', role: 'textbox', name: 'formula', flags: 'i', check: 'conditional' },
  'studio.formulaEditor':     { surface: 'studio', kind: 'css', value: '.monaco-editor .view-lines', check: 'conditional' },
  'studio.treeViewButton': { surface: 'studio', kind: 'css', value: 'button[role="menuitem"][aria-label="Tree view" i]', check: 'conditional' },
  'studio.treePane': { surface: 'studio', kind: 'css', value: '[role="tree"][aria-label="Tree view" i]', check: 'conditional' },
  'studio.insertButton': { surface: 'studio', kind: 'css', value: '#commandBar_insert', check: 'conditional' },
  'studio.insertSearch': { surface: 'studio', kind: 'css', value: 'input[placeholder="Search"]', check: 'conditional' },
  'studio.insertBlankGallery': { surface: 'studio', kind: 'css', value: '[role="treeitem"][aria-label="Blank vertical gallery" i]', check: 'conditional' },
  'studio.treeItemMore': { surface: 'studio', kind: 'css', value: 'button[aria-label="More options"]', check: 'conditional' },
  'studio.menuRename': { surface: 'studio', kind: 'css', value: '[role="menu"] [role="menuitem"]:has-text("Rename")', check: 'conditional' },
  'studio.menuDelete': { surface: 'studio', kind: 'css', value: '[role="menu"] [role="menuitem"]:has-text("Delete")', check: 'conditional' },
  'browser.blankUrl':         { surface: 'portal', kind: 'regex', pattern: '^(about:blank|chrome://new-tab-page|chrome://newtab|edge://newtab|chrome-error://|chrome://crash|edge://crash)', flags: 'i', check: 'conditional' },
  'player.dropdownOption':    { surface: 'player', kind: 'role', role: 'option', name: '', flags: '', check: 'conditional' },
  'consent.confirmUrl':       { surface: 'portal', kind: 'regex', pattern: 'consent\\.azure-apim\\.net/confirm\\?[^#]*[?&]code=', flags: 'i', check: 'conditional' },
  'consent.accountTile':      { surface: 'portal', kind: 'template', value: '[data-test-id="{login}" i]', check: 'conditional' },
};

// --- in-page measurements (run inside the app frame) ---------------------------------------
export const MEASURE = {
  clipped: (attr) => {
    // Two failures. Sideways: text wider than its box. Vertical: text taller than the box that clips it.
    // A single line centred in a box too short for its font is cut at the TOP and the BOTTOM; centred
    // overflow is not counted by scrollHeight (the top half is negative overflow), so the vertical test
    // measures the rendered text against its nearest clipping ancestor instead.
    const out = []; const seen = new Set();
    // Text drawn in its own fill colour (or fully transparent) is not a caption anyone reads: a transparent
    // full-row button used as a tap target (Color = Fill) was reported as a clipped caption. Skipped.
    const rgb = (c) => { const m = String(c || '').match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?/); return m ? { v: m.slice(1, 4).map(Number).join(','), a: m[4] == null ? 1 : parseFloat(m[4]) / (/%$/.test(m[4]) ? 100 : 1) } : null; };
    const fillOf = (el) => { for (let c = el; c && c !== document.documentElement; c = c.parentElement) { const b = rgb(getComputedStyle(c).backgroundColor); if (b && b.a > 0) return b; } return null; };
    const unseen = (el, cs) => { const t = rgb(cs.color); if (t && t.a === 0) return true; const f = fillOf(el); return !!(t && f && t.v === f.v); };
    const clipBox = (el) => {
      for (let c = el; c && c !== document.body; c = c.parentElement) {
        const s = getComputedStyle(c);
        if (/hidden|clip|auto|scroll/.test(s.overflowY + ' ' + s.overflow)) return { el: c, r: c.getBoundingClientRect(), scrolls: /auto|scroll/.test(s.overflowY) };
      }
      return null;
    };
    for (const el of document.querySelectorAll('div,span,p')) {
      if (el.children.length > 0) continue;
      const txt = (el.textContent || '').trim();
      if (!txt) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      if (el.clientWidth < 2 || el.clientHeight < 2) continue;
      if (unseen(el, cs)) continue;                                     // text colour = its fill: a tap target
      const rr = el.getBoundingClientRect();
      if (rr.bottom < 0 || rr.top > innerHeight) continue;             // below the fold
      const fs = parseFloat(cs.fontSize) || 13;
      const lh = parseFloat(cs.lineHeight) || fs * 1.4;
      let dw = 0, hidden = 0, vcut = 0;
      const ownClip = !(cs.overflow === 'visible' && cs.overflowX === 'visible' && cs.overflowY === 'visible');
      if (ownClip && !/auto|scroll/.test(cs.overflowY + cs.overflowX)) {
        dw = el.scrollWidth - el.clientWidth;
        hidden = Math.floor((el.scrollHeight - el.clientHeight) / lh);   // whole lines below the box
      }
      try {
        const rg = document.createRange(); rg.selectNodeContents(el);
        const tr = rg.getBoundingClientRect();
        const cb = clipBox(el);
        if (cb && !cb.scrolls && tr.height > 0) vcut = Math.round(Math.max(0, cb.r.top - tr.top) + Math.max(0, tr.bottom - cb.r.bottom));
      } catch { /* no range */ }
      if (dw < 2 && hidden < 1 && vcut < 3) continue;
      const host = el.closest('[' + attr + ']');
      const name = host ? host.getAttribute(attr) : '(unnamed)';
      const key = name + '|' + txt.slice(0, 40);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ name, text: txt.slice(0, 96), dw, hidden, vcut, font: Math.round(fs * 10) / 10, box: Math.round(el.clientWidth) + 'x' + Math.round(el.clientHeight) });
    }
    return out;
  },
  dead: (attr) => {
    // Declaration order is z-order: decoration declared after a control is painted over it.
    const out = [];
    for (const el of document.querySelectorAll('div[' + attr + ']')) {
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (el.querySelector('div[' + attr + ']')) continue;
      const hit = el.querySelector('button,[role="button"],[tabindex],input,select,textarea') ||
                  (el.matches('button,[role="button"],[tabindex]') ? el : null);
      if (!hit) continue;
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
      const top = document.elementFromPoint(x, y);
      if (!top || el === top || el.contains(top) || top.contains(el)) continue;
      const over = top.closest('[' + attr + ']');
      out.push({ n: el.getAttribute(attr), by: over ? over.getAttribute(attr) : '(unnamed)', txt: (el.textContent || '').trim().slice(0, 34) });
    }
    return out;
  },
  overlaps: (attr) => {
    const painted = (el, r) => {
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
      const top = document.elementFromPoint(x, y);
      return !!top && (el === top || el.contains(top) || top.contains(el));
    };
    // The box as drawn: cut to every ancestor that clips its overflow. A gallery row scrolled past
    // the gallery's edge keeps its full layout box, but none of it is on screen.
    const clipped = (el) => {
      const r = el.getBoundingClientRect();
      let x1 = r.left, y1 = r.top, x2 = r.right, y2 = r.bottom;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const ps = getComputedStyle(p);
        if (ps.overflowX === 'visible' && ps.overflowY === 'visible') continue;
        const q = p.getBoundingClientRect();
        if (ps.overflowX !== 'visible') { x1 = Math.max(x1, q.left); x2 = Math.min(x2, q.right); }
        if (ps.overflowY !== 'visible') { y1 = Math.max(y1, q.top); y2 = Math.min(y2, q.bottom); }
      }
      return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
    };
    const boxes = [];
    for (const el of document.querySelectorAll('div[' + attr + ']')) {
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') continue;
      const r = clipped(el);
      if (r.width < 2 || r.height < 2) continue;
      if (el.querySelector('div[' + attr + ']')) continue;
      const txt = (el.textContent || '').trim();
      if (!txt) continue;                     // cards are text-free rectangles behind content
      if (!painted(el, r)) continue;
      boxes.push({ name: el.getAttribute(attr), x: r.x, y: r.y, w: r.width, h: r.height, txt: txt.slice(0, 30) });
    }
    const out = [];
    for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
      const A = boxes[a], B = boxes[b];
      const ox = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x);
      const oy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y);
      if (ox > 2 && oy > 2) out.push({ a: A.name, b: B.name, ox: Math.round(ox), oy: Math.round(oy), at: A.txt || B.txt });
    }
    return out;
  },
  font: () => {
    const rows = [];
    for (const el of document.querySelectorAll('div,span,p')) {
      if (el.children.length > 0) continue;
      const txt = (el.textContent || '').trim();
      if (txt.length < 12) continue;
      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize);
      if (!fs) continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      if (!r.width || r.height > fs * 2) continue;           // single line only
      rows.push({ ratio: r.width / (txt.length * fs), fs, bold: Number(cs.fontWeight) >= 600 });
    }
    return rows;
  },
};

// Every element that holds more than it shows; see pickScroller in canvas-browser.mjs.
export const SCROLLERS = {
  // Every element that holds more than it shows, kept on window for `scroll` to address by index.
  list: (attr) => {
    const els = [...document.querySelectorAll('div, main, section')].filter((el) => el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 0);
    window.__cbScrollers = els;
    return els.map((el) => {
      const host = el.closest('[' + attr + ']');
      return { overflowY: getComputedStyle(el).overflowY, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight, clientWidth: el.clientWidth,
        name: host ? host.getAttribute(attr) : '<' + el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? ' class="' + el.className.slice(0, 40) + '"' : '') + '>' };
    });
  },
  scroll: ({ k, y }) => {
    const el = (window.__cbScrollers || [])[k];
    if (!el) return { from: null, to: null };
    const from = el.scrollTop;
    el.scrollTop = y === 'bottom' ? el.scrollHeight : Number(y);
    return { from, to: el.scrollTop };
  },
  // The deepest visible element whose text holds `text` (case and spacing ignored), scrolled to the centre.
  to: ({ text, attr }) => {
    const n = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const want = n(text);
    const shows = (el) => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.visibility !== 'hidden' && cs.display !== 'none' && r.width > 0 && r.height > 0; };
    const holds = (el) => n(el.textContent).includes(want);
    for (const el of document.querySelectorAll('body *')) {
      if (!holds(el) || !shows(el)) continue;
      if ([...el.children].some((ch) => holds(ch) && shows(ch))) continue;
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
      const host = el.closest('[' + attr + ']');
      return 'scrolled ' + (host ? host.getAttribute(attr) : '<' + el.tagName.toLowerCase() + '>') + ' into view';
    }
    return null;
  },
};
