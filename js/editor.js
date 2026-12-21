/* WebBasic - the editing area: drag and drop designer */
(function () {
  'use strict';
  const C = window.WBControls;
  const $ = U.$, $$ = U.$$;
  const GRID = 8;

  const ICON = {
    Button: '<rect x="3" y="7" width="18" height="10" rx="2"/>',
    Label: '<path d="M6 17L10 7h1l4 10M7.5 13.5h6"/>',
    TextBox: '<rect x="3" y="7" width="18" height="10"/><path d="M7 10v4"/>',
    CheckBox: '<rect x="5" y="5" width="14" height="14" rx="1"/><path d="M8 12l3 3 5-6"/>',
    RadioButton: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/>',
    ComboBox: '<rect x="3" y="7" width="18" height="10"/><path d="M14 7v10M16 11l1.5 2 1.5-2"/>',
    ListBox: '<rect x="4" y="4" width="16" height="16"/><path d="M7 8h10M7 12h10M7 16h6"/>',
    DateTimePicker: '<rect x="4" y="5" width="16" height="15" rx="1"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    FileUpload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M4 14v5h16v-5"/>',
    Gallery: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="9.5" r="1.5"/>',
    NumericUpDown: '<rect x="3" y="7" width="18" height="10"/><path d="M16 10l1.5-1.5L19 10M16 14l1.5 1.5L19 14"/>',
    LinkLabel: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    PictureBox: '<rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="M4 16l5-5 4 4 3-3 4 4"/>',
    ProgressBar: '<rect x="3" y="9" width="18" height="6" rx="1"/><path d="M5 12h7"/>',
    HtmlBox: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13 6l-2 12"/>',
    GroupBox: '<path d="M8 6H4v14h16V6h-8"/>',
    Panel: '<rect x="4" y="4" width="16" height="16" stroke-dasharray="3 2"/>',
    DataGridView: '<rect x="3" y="5" width="18" height="14"/><path d="M3 10h18M9 5v14M15 5v14"/>',
    Timer: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2 2M10 3h4"/>',
    RichTextBox: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 8h18M7 12h10M7 16h6"/>',
    MenuStrip: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18M6 6.5h3M11 6.5h3"/>',
    StatusStrip: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 16h18M6 18h4"/>',
    TabControl: '<path d="M3 20V8h6V5h6v3h6v12z"/><path d="M9 8h6"/>',
    Chart: '<path d="M4 20V4M4 20h16"/><rect x="7" y="12" width="3" height="6"/><rect x="12" y="8" width="3" height="10"/><rect x="17" y="14" width="2" height="4"/>'
  };
  const TAG_ICON = '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4"/>';
  const icon = (t, size) => '<svg aria-hidden="true" width="' + (size || 18) + '" height="' + (size || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (ICON[t] || (String(t).indexOf('Tag_') === 0 ? TAG_ICON : '')) + '</svg>';

  const Ed = {
    root: null, form: null, sel: [], zoom: 1, grid: true, snap: true, placing: null,
    leftTab: 'tools', rightTab: 'props', codeTab: 'js', codeScope: 'form', codeOpen: true,
    clipboard: null, pasteCount: 0, active: false
  };
  window.WBEditor = Ed;
  Ed.icon = icon;

  /* ---------------- mount ---------------- */
  Ed.mount = function (root, formId) {
    const p = Store.project;
    Ed.root = root;
    Ed.form = (formId && Store.form(formId)) || p.forms[0];
    Ed.rememberParts(Ed.form);
    Ed.sel = [];
    Ed.activePages = {};
    Ed.active = true;
    Ed.zoom = U.pref.get('zoom', window.innerWidth < 700 ? 0.75 : 1);
    Ed.grid = U.pref.get('grid', true);
    Ed.guides = U.pref.get('guides', true);
    Ed.snap = U.pref.get('snap', true);
    Ed.codeOpen = U.pref.get('codeOpen', window.innerWidth >= 700);
    Ed.layout = Object.assign({ leftW: 236, rightW: 300, codeH: 280, leftMini: false, rightMini: false }, U.pref.get('layout', {}));
    root.innerHTML = '';
    const ed = U.el(`<div class="ed">
      <header class="ed-top"></header>
      <div class="ed-main">
        <aside class="ed-left" aria-label="Toolbox and project"></aside>
        <div class="ed-split" data-split="left" role="separator" aria-orientation="vertical" aria-label="Resize the toolbox. Arrow keys resize, Enter minimizes." tabindex="0"></div>
        <section class="ed-center" aria-label="Form designer">
          <div class="ed-canvasbar"></div>
          <div class="ed-canvas" tabindex="-1"><div class="ed-stage"></div></div>
          <div class="ed-hsplit" data-split="code" role="separator" aria-orientation="horizontal" aria-label="Resize the code panel. Arrow keys resize, Enter minimizes." tabindex="0"></div>
          <section class="ed-code" aria-label="Code"></section>
        </section>
        <div class="ed-split" data-split="right" role="separator" aria-orientation="vertical" aria-label="Resize the properties panel. Arrow keys resize, Enter minimizes." tabindex="0"></div>
        <aside class="ed-right" aria-label="Properties"></aside>
      </div>
      <footer class="ed-status" aria-live="polite"></footer>
    </div>`);
    root.appendChild(ed);
    Ed.el = {
      top: $('.ed-top', ed), left: $('.ed-left', ed), right: $('.ed-right', ed), bar: $('.ed-canvasbar', ed),
      canvas: $('.ed-canvas', ed), stage: $('.ed-stage', ed), code: $('.ed-code', ed), status: $('.ed-status', ed)
    };
    ensureBaseStyle();
    Ed.bindSplitters(ed);
    Ed.renderAll();
    Ed.applyLayout();
    if (location.hash !== '#editor/' + Ed.form.id) history.replaceState(null, '', '#editor/' + Ed.form.id);
  };

  Ed.unmount = function () { Ed.active = false; };

  function ensureBaseStyle() {
    if ($('#wb-base-style')) return;
    const base = WBGen.baseCss();
    const at = base.indexOf('/* ===== Website look');
    /* the designer part, plus the website look (menu bar, title, colors) so the design area looks like the website;
       the phone and no-scroll rules stay out of the editor */
    const site = at >= 0 ? base.slice(at).split('\n').filter((l) => l.indexOf('@media (max-width:600px)') !== 0 && l.indexOf('@media (min-width:601px)') !== 0).join('\n') : '';
    const css = base.split('@media (max-width:600px)')[0] + '\n' + site;
    const st = document.createElement('style');
    st.id = 'wb-base-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  Ed.renderAll = function () {
    renderTop();
    Ed.renderLeft();
    renderBar();
    Ed.renderCanvas();
    Ed.renderRight();
    Ed.renderCode();
    Ed.renderStatus();
  };

  /* After a change: redraw what depends on the model */
  Ed.refresh = function (opts) {
    opts = opts || {};
    Ed.sel = Ed.sel.filter((id) => Ed.form.controls.some((c) => c.id === id));
    WBLayout.applyDocks(Ed.form);
    Ed.renderCanvas();
    if (!opts.keepProps) Ed.renderRight();
    Ed.renderCodeSoon();
    Ed.renderStatus();
    renderTop();
    if (Ed.leftTab !== 'tools' && Ed.leftTab !== 'data') Ed.renderLeft();
  };

  /* Wrap every edit: undo point + save */
  Ed.change = function (fn, opts) {
    Store.checkpoint(Ed.form);
    const partsBefore = Ed.partList().map((q) => q.name).join('|');
    fn();
    WBLayout.applyDocks(Ed.form);
    Ed.form.updatedAt = new Date().toISOString();
    Ed.syncParts(Ed.form);
    Store.save();
    Ed.refresh(opts);
    if (Ed.leftTab === 'tools' && Ed.partList().map((q) => q.name).join('|') !== partsBefore) Ed.renderLeft();
    if (Ed.partNote) { const now = Date.now(); if (!Ed.partNoteAt || now - Ed.partNoteAt > 8000) { U.toast(Ed.partNote, 'ok'); Ed.partNoteAt = now; } Ed.partNote = ''; }
  };

  Ed.selected = () => Ed.sel.map((id) => Ed.form.controls.find((c) => c.id === id)).filter(Boolean);
  Ed.primary = () => Ed.selected()[0] || null;

  /* ---------------- top bar ---------------- */
  Ed.renderTop = () => renderTop();

  /* Delete a form from inside the editor, then open another one (or the dashboard when none is left) */
  Ed.deleteForm = async function (id) {
    const p = Store.project;
    const f = p.forms.find((x) => x.id === id);
    if (!f) return;
    if (!(await U.confirm('Delete form', 'Delete ' + f.name + ' and its files? If the project is on GitHub, the files are removed on the next push.', 'Delete', true))) return;
    p.forms = p.forms.filter((x) => x.id !== id);
    Store.log('Deleted form ' + f.name);
    await Store.saveNow();
    U.toast('Deleted ' + f.name + '.', 'ok');
    if (p.forms.length) App.go('#editor/' + p.forms[0].id); else App.go('#dashboard');
  };
  function renderTop() {
    const p = Store.project, f = Ed.form;
    const top = Ed.el.top;
    const php = WBGen.isPhpDb(p);
    top.innerHTML = `
      <a href="#dashboard" class="btn ghost" title="Back to the dashboard" aria-label="Back to the dashboard">&#8592;<span class="wide"> Dashboard</span></a>
      <button type="button" class="btn ghost ed-only-small" data-act="toggle-left" aria-label="Show toolbox">Tools</button>
      <div class="crumb">
        <label class="sr" for="formPick">Form</label>
        <select id="formPick">${p.forms.map((x) => '<option value="' + x.id + '"' + (x.id === f.id ? ' selected' : '') + '>' + U.esc(x.name) + '</option>').join('')}<option value="__new">+ New form…</option><option value="__del">Delete this form…</option></select>
      </div>
      <button type="button" class="btn" data-act="undo" ${Store.canUndo(f) ? '' : 'disabled'} title="Undo (Ctrl+Z)">Undo <kbd class="wide">Ctrl+Z</kbd></button>
      <button type="button" class="btn" data-act="redo" ${Store.canRedo(f) ? '' : 'disabled'} title="Redo (Ctrl+Y)">Redo <kbd class="wide">Ctrl+Y</kbd></button>
      <button type="button" class="btn wide" data-act="shortcuts" title="Keyboard shortcuts (Ctrl+/)">Shortcuts</button>
      <button type="button" class="btn" data-act="check" title="Look for small mistakes on every page">Check</button>
      <span class="sep wide"></span>
      <button type="button" class="btn run-btn" data-act="run" title="${php ? 'Run on XAMPP or with test data' : 'Run in a browser tab'} (F5)">&#9654; Run</button>
      <button type="button" class="btn" data-act="preview" title="Preview inside WebBasic (Shift+F5)">Preview</button>
      <button type="button" class="btn wide" data-act="phone" title="Open on your phone (QR code)">Phone</button>
      <button type="button" class="btn" data-act="save" title="Save (Ctrl+S)">Save</button>
      ${p.repo ? '<button type="button" class="btn primary" data-act="push" title="Save to GitHub (Ctrl+Shift+S)">Save to GitHub</button>' : '<button type="button" class="btn primary" data-act="zip">Download zip</button>'}
      <button type="button" class="btn ghost ed-only-small" data-act="toggle-right" aria-label="Show properties">Props</button>`;
    $('#formPick', top).onchange = (e) => {
      if (e.target.value === '__new') { e.target.value = f.id; Ed.newForm(); return; }
      if (e.target.value === '__del') { e.target.value = f.id; Ed.deleteForm(f.id); return; }
      Ed.openForm(e.target.value);
    };
    top.onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (a === 'undo') Ed.undo();
      else if (a === 'redo') Ed.redo();
      else if (a === 'shortcuts') Ed.showShortcuts();
      else if (a === 'run') WBRun.start(Ed.form);
      else if (a === 'phone') WBQR.dialog(Ed.form);
      else if (a === 'preview') Ed.preview();
      else if (a === 'xampp') App.xamppHelp();
      else if (a === 'save') Ed.saveLocal();
      else if (a === 'push') App.pushDialog();
      else if (a === 'zip') App.exportZip();
      else if (a === 'check') WBCheck.show(false);
      else if (a === 'toggle-left') { Ed.el.left.classList.toggle('open'); Ed.el.right.classList.remove('open'); }
      else if (a === 'toggle-right') { Ed.el.right.classList.toggle('open'); Ed.el.left.classList.remove('open'); }
    };
  }

  Ed.openForm = function (id) {
    const f = Store.form(id);
    if (!f) return;
    Ed.form = f; Ed.sel = []; Ed.placing = null;
    Ed.rememberParts(f);
    history.replaceState(null, '', '#editor/' + f.id);
    Ed.renderAll();
  };

  Ed.newForm = async function () {
    const f = await Ed.newFormDialog();
    if (f) Ed.openForm(f.id);
  };

  /* Ask for a name and make the form. Works from any screen. */
  Ed.newFormDialog = function () { return WBWizard.newFormDialog(); };

  Ed.saveLocal = async function () {
    await Store.saveNow();
    U.toast('Saved on this device' + (Store.project.repo ? '. Use Save to GitHub to commit.' : '.'), 'ok');
  };

  Ed.undo = function () { if (Store.undo(Ed.form)) { Ed.syncParts(Ed.form); Store.save(); Ed.refresh(); U.toast('Undo'); } };
  Ed.redo = function () { if (Store.redo(Ed.form)) { Ed.syncParts(Ed.form); Store.save(); Ed.refresh(); U.toast('Redo'); } };

  /* ---------------- canvas bar ---------------- */
  function renderBar() {
    const b = Ed.el.bar;
    b.innerHTML = `
      <label class="sr" for="zoomSel">Zoom</label>
      <select id="zoomSel">${[0.5, 0.75, 1, 1.25, 1.5, 2].map((z) => '<option value="' + z + '"' + (z === Ed.zoom ? ' selected' : '') + '>' + Math.round(z * 100) + '%</option>').join('')}</select>
      <button type="button" class="btn sm" data-a="grid" aria-pressed="${Ed.grid}">Grid</button>
      <button type="button" class="btn sm" data-a="snap" aria-pressed="${Ed.snap}">Snap to grid</button>
      <button type="button" class="btn sm" data-a="guides" aria-pressed="${Ed.guides}" title="Dashed lines that show where a tablet, laptop and big screen end on your website">Guides</button>
      <button type="button" class="btn sm" data-a="code" aria-pressed="${Ed.codeOpen}">Code</button>
      <button type="button" class="btn sm" data-a="phoneview" aria-pressed="${!!Ed.phoneView}" title="See this page on a phone, and change the order of controls on phones">Phone view</button>
      <label class="sr" for="themeSel">Theme of your app</label>
      <select id="themeSel" title="Theme of your app (all forms)">${[['modern', 'Modern'], ['classic', 'Classic Windows'], ['win11', 'Windows 11'], ['dark', 'Dark']].map((t) => '<option value="' + t[0] + '"' + (Store.project.theme === t[0] ? ' selected' : '') + '>Theme: ' + t[1] + '</option>').join('')}</select>
      ${Ed.form.fillWindow ? '<span class="chip blue" title="When opened, this form fills the whole browser window. Use Anchor and Dock to stretch controls.">Fills the window</span>' : ''}
      <span class="muted small" style="margin-left:auto">${Ed.placing ? 'Tap the form to place a ' + Ed.placing + '. Esc to cancel.' : 'Drag controls from the toolbox. Double-click a control to write its code.'}</span>`;
    $('#zoomSel', b).onchange = (e) => { Ed.setZoom(+e.target.value); };
    $('#themeSel', b).onchange = (e) => { Store.project.theme = e.target.value; Store.log('Theme: ' + e.target.selectedOptions[0].textContent.replace('Theme: ', '')); Store.save(); Ed.renderCanvas(); Ed.updateGenerated && Ed.updateGenerated(); };
    b.onclick = (e) => {
      const t = e.target.closest('[data-a]');
      if (!t) return;
      if (t.dataset.a === 'grid') { Ed.grid = !Ed.grid; U.pref.set('grid', Ed.grid); }
      if (t.dataset.a === 'snap') { Ed.snap = !Ed.snap; U.pref.set('snap', Ed.snap); }
      if (t.dataset.a === 'guides') { Ed.guides = !Ed.guides; U.pref.set('guides', Ed.guides); }
      if (t.dataset.a === 'code') { Ed.togglePanel('code'); return; }
      if (t.dataset.a === 'phoneview') { Ed.phoneView = !Ed.phoneView; }
      renderBar();
      Ed.renderCanvas();
    };
  }
  Ed.renderBar = renderBar;
  Ed.setZoom = function (z) {
    Ed.zoom = U.clamp(Math.round(z * 100) / 100, 0.25, 3);
    U.pref.set('zoom', Ed.zoom);
    renderBar();
    Ed.renderCanvas();
  };

  /* ---------------- canvas ---------------- */
  function imagesMap() {
    const m = {};
    (Store.project.images || []).forEach((i) => { m[i.name] = i.dataUrl; });
    return m;
  }

  function styleFor(c, f) {
    const s = ['left:' + c.x + 'px', 'top:' + c.y + 'px', 'width:' + c.w + 'px', 'height:' + c.h + 'px', 'z-index:' + (10 + WBLayout.depth(f, c) * 1000 + (c.z || 0) + 500)]
      .concat(WBGen.ctlStyle(c, f.font).filter((x) => x.indexOf('display:none') < 0))
      .concat(c.props.icon ? WBGen.iconCss(c, WBGen.imageUrl(Store.project, c.props.icon, null)) : []);
    if (WBLayout.hiddenByTab(f, c, Ed.activePages)) s.push('display:none');
    if (c.props.visible === false) s.push('outline:1px dotted #999');
    if (c.props.visible === false && !(c.props.opacity < 100)) s.push('opacity:.45');
    return s.join(';');
  }

  /* Screen guides: where common screens end on the website. The page area is the screen width minus 24px on each side;
     the bottom line is about where a 1366x768 laptop stops showing the page (browser bar, menu bar and spacing taken off). */
  const SCREENS = [['Tablet', 768], ['Laptop', 1366], ['Big screen', 1920]];
  const LAPTOP_BOTTOM = 560;
  function guidesHtml(f) {
    const v = SCREENS.map((s) => [s[0], s[1], s[1] - 48]).filter((s) => s[2] < f.width)
      .map((s) => '<div class="ed-guide ed-guide-v" style="left:' + s[2] + 'px"><span>' + s[0] + ' ' + s[1] + 'px</span></div>').join('');
    const h = LAPTOP_BOTTOM < f.height ? '<div class="ed-guide ed-guide-h" style="top:' + LAPTOP_BOTTOM + 'px"><span>Laptop screen ends about here</span></div>' : '';
    return '<div class="ed-guides" aria-hidden="true">' + v + h + '</div>';
  }

  /* ----- website look in the design area: what you place is what the website shows ----- */
  function siteLook() { return Store.project.siteLook !== false; }
  function isStartPage() { return Store.project.startPage === Ed.form.id; }
  function colorVal(v) { v = String(v || '').trim(); if (!v || /[;{}<>"\\]/.test(v)) return ''; const st = new Option().style; st.color = v; return st.color ? v : ''; }
  function siteOpen(f) {
    const p = Store.project;
    const bg = colorVal(f.pageBg) || colorVal(p.siteBg), fg = colorVal(f.pageFg) || colorVal(p.siteFg);
    const vars = (bg ? '--s-bg:' + bg + ';' : '') + (fg ? '--s-fg:' + fg + ';' : '');
    const login = (p.auth && p.auth.loginForm) || 'LoginForm';
    const links = p.forms.filter((x) => x.name !== login).map((x) => '<a href="#" data-goto="' + x.id + '"' + (x.id === f.id ? ' aria-current="page"' : '') + ' title="Open ' + U.esc(x.name) + ' in the editor">' + U.esc(x.title || x.name) + '</a>').join('');
    const head = p.menuBar !== true || isStartPage() ? '' : '<div class="wb-site-head" style="position:static"><div class="wb-site-bar" style="max-width:none"><span class="wb-site-brand">' + U.esc(p.name) + '</span><div class="wb-site-nav">' + links + '</div></div></div>';
    return '<div class="wb-site ed-site ' + WBGen.themeClass(p) + '" style="width:' + (f.width + 48) + 'px;' + vars + '">' + head + '<div class="wb-site-main' + (isStartPage() ? ' wb-site-start' : '') + '" style="max-width:none">';
  }
  function siteTitle(f) {
    return f.showTitleBar === false || isStartPage() ? '' : '<div class="wb-site-title" data-form="1">' + U.esc(f.title || f.name) + '</div>';
  }

  /* Brand color and font (Settings) in the design area */
  function brandStyle() {
    const p = Store.project;
    let st = document.getElementById('wb-brand-style');
    if (!st) { st = document.createElement('style'); st.id = 'wb-brand-style'; document.head.appendChild(st); }
    const css = WBGen.brandCss(p, '.ed-stage');
    if (st.textContent !== css) st.textContent = css;
    let fl = document.getElementById('wb-brand-font');
    const link = WBGen.fontLink(p);
    const href = (link.match(/href="(https:\/\/fonts\.googleapis[^"]+)"/) || [])[1] || '';
    if (href && (!fl || fl.getAttribute('href') !== href)) { if (fl) fl.remove(); fl = document.createElement('link'); fl.id = 'wb-brand-font'; fl.rel = 'stylesheet'; fl.href = href; document.head.appendChild(fl); }
  }

  /* ---------- Phone view: the page as a phone shows it, and the order of controls on phones ---------- */
  function phoneGroups(f, pid, depth) {
    const L = WBLayout;
    const parent = pid ? L.byId(f, pid) : null;
    const pages = parent && C.TYPES[parent.type].tabs ? (parent.props.tabs || ['Page 1']).map((t, i) => ({ page: i, label: t })) : [{ page: null, label: '' }];
    return pages.map((pg) => {
      const kids = L.children(f, pid, parent && C.TYPES[parent.type].tabs ? pg.page : null);
      if (!kids.length) return '';
      const items = WBGen.phoneOrder(kids).map((c, i, arr) => '<li data-id="' + c.id + '"><span class="ed-po-name">' + U.esc(c.name) + '</span><span class="small muted">' + U.esc(C.TYPES[c.type].label || c.type) + '</span>' +
        '<button type="button" class="icon-btn" data-mv="-1" aria-label="Move ' + U.esc(c.name) + ' up"' + (i ? '' : ' disabled') + '>&#8593;</button><button type="button" class="icon-btn" data-mv="1" aria-label="Move ' + U.esc(c.name) + ' down"' + (i < arr.length - 1 ? '' : ' disabled') + '>&#8595;</button>' +
        (C.TYPES[c.type].container && depth < 6 ? phoneGroups(f, c.id, depth + 1) : '') + '</li>').join('');
      return (pg.label ? '<div class="small muted ed-po-tab">' + U.esc(pg.label) + '</div>' : '') + '<ol class="ed-po">' + items + '</ol>';
    }).join('');
  }
  function renderPhone(f, stage) {
    stage.innerHTML = '<div class="ed-phone-wrap"><div class="ed-phone" aria-label="Phone view"><iframe title="This page on a phone"></iframe></div>' +
      '<div class="ed-phone-side"><h3>Order on phones</h3><p class="hint">On phones the controls stack from top to bottom. Use the arrows to change the order. Computers keep your design.</p>' +
      phoneGroups(f, null, 0) + '<button type="button" class="btn sm" data-po="reset">Use the automatic order</button></div></div>';
    const fr = $('iframe', stage);
    try { fr.srcdoc = WBGen.previewDoc(f, Store.project, {}); } catch (e) { fr.srcdoc = '<p style="font:14px sans-serif;padding:16px">' + U.esc(e.message) + '</p>'; }
    $('.ed-phone-side', stage).onclick = (e) => {
      if (e.target.closest('[data-po="reset"]')) { Ed.change(() => f.controls.forEach((c) => { delete c.phoneIdx; })); U.toast('Automatic phone order'); return; }
      const b = e.target.closest('[data-mv]');
      if (!b) return;
      Ed.phoneMove(b.closest('li').dataset.id, +b.dataset.mv);
    };
  }
  Ed.phoneMove = function (id, dir) {
    const f = Ed.form, c = f.controls.find((k) => k.id === id);
    if (!c) return;
    const sibs = WBGen.phoneOrder(WBLayout.children(f, c.parent || null, c.parent && C.TYPES[(WBLayout.byId(f, c.parent) || {}).type || 'Panel'].tabs ? (+c.page || 0) : null));
    const i = sibs.indexOf(c), j = i + dir;
    if (i < 0 || j < 0 || j >= sibs.length) return;
    sibs.splice(i, 1); sibs.splice(j, 0, c);
    Ed.change(() => sibs.forEach((k, n) => { k.phoneIdx = n; }));
    const btn = $('.ed-phone-side li[data-id="' + id + '"] > [data-mv="' + dir + '"]', Ed.el.stage) || $('.ed-phone-side li[data-id="' + id + '"] > [data-mv]', Ed.el.stage);
    if (btn && !btn.disabled) btn.focus();
  };

  Ed.renderCanvas = function () {
    const f = Ed.form;
    brandStyle();
    if (Ed.phoneView) { Ed.el.stage.style.zoom = 1; renderPhone(f, Ed.el.stage); return; }
    const stage = Ed.el.stage;
    stage.style.zoom = Ed.zoom;
    stage.classList.remove('wb-theme-win11', 'wb-theme-dark', 'wb-theme-modern');
    if (WBGen.themeClass(Store.project)) stage.classList.add(WBGen.themeClass(Store.project));
    const imgs = imagesMap();
    const ctrls = f.controls.slice().sort((a, b) => (a.z || 0) - (b.z || 0));
    const visual = ctrls.filter((c) => !C.TYPES[c.type].nonVisual);
    const tray = ctrls.filter((c) => C.TYPES[c.type].nonVisual);
    const site = siteLook();
    stage.innerHTML = (site ? siteOpen(f) : '') + `
      <div class="wb-form${f.showTitleBar === false || site ? ' no-frame' : ''}" style="width:${f.width}px;${f.font && f.font !== 'Segoe UI' ? 'font-family:\'' + U.esc(f.font) + '\',sans-serif;' : ''}${f.fontSize && +f.fontSize !== 9 ? 'font-size:' + f.fontSize + 'pt;' : ''}${f.opacity < 100 ? 'opacity:' + f.opacity / 100 + ';' : ''}${+f.radius > 0 ? 'border-radius:' + Math.round(+f.radius) + 'px;' : ''}">
        ${site ? siteTitle(f) : f.showTitleBar === false ? '' : '<div class="wb-titlebar" data-form="1"' + (+f.radius > 0 ? ' style="border-radius:' + Math.round(+f.radius) + 'px ' + Math.round(+f.radius) + 'px 0 0"' : '') + '><span>' + U.esc(f.title || f.name) + '</span><i aria-hidden="true">&#8211;</i><i aria-hidden="true">&#9633;</i><i aria-hidden="true">&#10005;</i></div>'}
        <div class="wb-client${Ed.grid ? ' grid-on' : ''}${Ed.placing ? ' placing' : ''}" style="height:${f.height}px;${f.backColor ? 'background-color:' + U.esc(f.backColor) + ';--wb-bg:' + U.esc(f.backColor) + ';' : ''}${+f.radius > 0 ? 'border-radius:' + (f.showTitleBar === false ? Math.round(+f.radius) + 'px ' + Math.round(+f.radius) + 'px ' : '0 0 ') + Math.round(+f.radius) + 'px ' + Math.round(+f.radius) + 'px;' : ''}"></div>
      </div>` + (site ? '</div></div>' : '') + `
      <div class="ed-tray"></div>`;
    const client = $('.wb-client', stage);
    visual.forEach((c) => {
      let el;
      try { el = U.el(C.html(c, { designer: true, images: imgs, activePage: Ed.activePages[c.id] })); } catch (e) { el = U.el('<div class="wb-unknown"></div>'); }
      if (!el) el = U.el('<div></div>');
      el.removeAttribute('id');
      el.dataset.id = c.id;
      el.setAttribute('style', styleFor(c, f));
      if (c.locked) el.classList.add('locked');
      /* small tags on the design: pop-up, shared part, hidden at start */
      const marks = [];
      if (c.type === 'Panel' && c.props.popup) marks.push('Pop-up');
      if (c.type === 'Panel' && String(c.props.sharedPart || '').trim()) marks.push('Shared: ' + String(c.props.sharedPart).trim());
      if (c.props.visible === false && !(c.type === 'Panel' && c.props.popup)) marks.push('Hidden at start');
      if (c.props.autoHide && C.TYPES[c.type].container) marks.push('One at a time');
      if (marks.length && !/^(INPUT|IMG|SELECT|TEXTAREA|PROGRESS|BUTTON)$/.test(el.tagName)) el.dataset.mark = marks.join(' · ');
      else if (marks.length) el.title = marks.join(' · ');
      client.appendChild(el);
      if (c.props.showPage && C.TYPES[c.type].container) pageInside(el, c);
    });
    if (Ed.guides) client.appendChild(U.el(guidesHtml(f)));
    const trayEl = $('.ed-tray', stage);
    tray.forEach((c) => {
      const t = U.el('<button type="button" class="tray-item' + (Ed.sel.indexOf(c.id) >= 0 ? ' sel' : '') + '" data-id="' + c.id + '">' + icon(c.type, 16) + '<span></span></button>');
      t.querySelector('span').textContent = c.name;
      trayEl.appendChild(t);
    });
    if (!tray.length) trayEl.remove();
    Ed.renderSelection();
    bindCanvas(client, trayEl);
    $$('[data-goto]', stage).forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); if (a.dataset.goto !== f.id) Ed.openForm(a.dataset.goto); }));
  };

  /* A panel or div with "Show a page inside": a small live view of that page, so you see what the site shows */
  const pageDocs = {};
  function pageInside(el, c) {
    const p = Store.project, pf = p.forms.find((x) => x.name === c.props.showPage);
    if (!pf || pf === Ed.form) return;
    const key = pf.id;
    const sig = U.hash(JSON.stringify(pf) + '|' + p.theme + '|' + (p.brandColor || '') + '|' + (p.siteFont || '') + '|' + (p.commonCss || ''));
    if (!pageDocs[key] || pageDocs[key].sig !== sig) pageDocs[key] = { sig, html: WBGen.previewDoc(pf, p, { popup: 'in' }) };
    const dw = Math.max(601, pf.width || 600), dh = Math.max(40, pf.height || 400);
    const s = Math.max(0.05, Math.min(c.w / dw, c.h / dh));
    const fr = document.createElement('iframe');
    fr.className = 'ed-pagein';
    fr.setAttribute('sandbox', 'allow-scripts');
    fr.setAttribute('tabindex', '-1');
    fr.setAttribute('aria-hidden', 'true');
    fr.style.cssText = 'width:' + dw + 'px;height:' + dh + 'px;left:' + Math.max(0, (c.w - dw * s) / 2) + 'px;transform:scale(' + s + ')';
    fr.srcdoc = pageDocs[key].html;
    el.appendChild(fr);
  }

  /* Selection boxes and handles, drawn on top */
  Ed.renderSelection = function () {
    const client = $('.wb-client', Ed.el.stage);
    if (!client) return;
    $$('.sel-box,.handle,.form-handle', client).forEach((x) => x.remove());
    $$('.tray-item', Ed.el.stage).forEach((t) => t.classList.toggle('sel', Ed.sel.indexOf(t.dataset.id) >= 0));
    const sel = Ed.selected().filter((c) => !C.TYPES[c.type].nonVisual && !WBLayout.hiddenByTab(Ed.form, c, Ed.activePages));
    sel.forEach((c, i) => {
      const b = document.createElement('div');
      b.className = 'sel-box' + (i ? ' secondary' : '');
      b.style.cssText = 'left:' + c.x + 'px;top:' + c.y + 'px;width:' + c.w + 'px;height:' + c.h + 'px';
      client.appendChild(b);
    });
    if (sel.length === 1 && !sel[0].locked) {
      const c = sel[0];
      const hs = { nw: [0, 0], n: [0.5, 0], ne: [1, 0], e: [1, 0.5], se: [1, 1], s: [0.5, 1], sw: [0, 1], w: [0, 0.5] };
      const cur = { nw: 'nwse', se: 'nwse', ne: 'nesw', sw: 'nesw', n: 'ns', s: 'ns', e: 'ew', w: 'ew' };
      Object.keys(hs).forEach((k) => {
        const h = document.createElement('div');
        h.className = 'handle';
        h.dataset.h = k;
        const hw = matchMedia('(pointer:coarse)').matches ? 16 : 9;
        h.style.left = (c.x + hs[k][0] * c.w - hw / 2) + 'px';
        h.style.top = (c.y + hs[k][1] * c.h - hw / 2) + 'px';
        h.style.cursor = cur[k] + '-resize';
        client.appendChild(h);
      });
    }
    if (!sel.length) {
      const fh = document.createElement('div');
      fh.className = 'form-handle';
      fh.title = 'Drag to resize the form';
      client.appendChild(fh);
    }
  };

  Ed.updateEl = (c) => updateEl(c);
  function updateEl(c) {
    const el = $('.wb-client > [data-id="' + c.id + '"]', Ed.el.stage);
    if (el) el.setAttribute('style', styleFor(c, Ed.form));
  }

  function pointIn(client, e) {
    const r = client.getBoundingClientRect();
    /* getBoundingClientRect is in screen pixels; offsetWidth is not scaled by CSS zoom */
    const sx = (client.offsetWidth ? r.width / client.offsetWidth : Ed.zoom) || 1;
    return { x: (e.clientX - r.left) / sx, y: (e.clientY - r.top) / sx };
  }
  Ed.pointIn = pointIn;
  const snapV = (v, e) => (Ed.snap && !(e && e.altKey)) ? Math.round(v / GRID) * GRID : Math.round(v);

  /* ---------- snaplines: line up with other controls' edges and centers, and the form's ---------- */
  function snapTargets(skip) {
    const f = Ed.form;
    const xs = [0, Math.round(f.width / 2), f.width], ys = [0, Math.round(f.height / 2), f.height];
    f.controls.forEach((c) => {
      if (skip.has(c.id) || !WBLayout.isVisual(c) || WBLayout.hiddenByTab(f, c, Ed.activePages)) return;
      xs.push(c.x, c.x + Math.round(c.w / 2), c.x + c.w);
      ys.push(c.y, c.y + Math.round(c.h / 2), c.y + c.h);
    });
    return { xs, ys };
  }
  /* edges: list of candidate positions on one axis; returns the best shift and the line position */
  function bestSnap(edges, targets) {
    const TH = 6 / (Ed.zoom || 1);
    let best = null;
    edges.forEach((e) => targets.forEach((t) => {
      const d = t - e;
      if (Math.abs(d) <= TH && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, at: t };
    }));
    return best;
  }
  function drawSnaplines(lines) {
    const client = $('.wb-client', Ed.el.stage);
    if (!client) return;
    $$('.snapline', client).forEach((x) => x.remove());
    (lines || []).forEach((l) => {
      const d = document.createElement('div');
      d.className = 'snapline ' + l.axis;
      if (l.axis === 'v') d.style.cssText = 'left:' + l.at + 'px;top:0;bottom:0';
      else d.style.cssText = 'top:' + l.at + 'px;left:0;right:0';
      client.appendChild(d);
    });
  }
  Ed.snapTargets = snapTargets;
  Ed.bestSnap = bestSnap;

  function bindCanvas(client, trayEl) {
    client.onpointerdown = (e) => {
      if (e.button !== 0) return;
      const handle = e.target.closest('.handle');
      if (handle) { e.preventDefault(); startResize(e, client, handle.dataset.h); return; }
      if (e.target.closest('.form-handle')) { e.preventDefault(); startFormResize(e, client); return; }
      if (Ed.placing) { e.preventDefault(); const pt = pointIn(client, e); Ed.addControl(Ed.placing, snapV(pt.x), snapV(pt.y)); Ed.placing = null; renderBar(); return; }
      const ctlEl = e.target.closest('.wb-client > [data-id]');
      if (ctlEl) { e.preventDefault(); startMove(e, client, ctlEl.dataset.id); return; }
      /* one finger on an empty spot scrolls the canvas on phones (see touch.js) */
      if (e.pointerType === 'touch') return;
      e.preventDefault();
      startMarquee(e, client);
    };
    client.ondblclick = (e) => {
      const ctlEl = e.target.closest('.wb-client > [data-id]');
      if (ctlEl) Ed.addHandler(ctlEl.dataset.id);
    };
    if (window.WBTouch) { WBTouch.bind(client); WBTouch.bindPinch(Ed.el.canvas); }
    const tb = $('.wb-titlebar', Ed.el.stage);
    if (tb) {
      tb.onpointerdown = () => { Ed.sel = []; Ed.renderSelection(); Ed.renderRight(); Ed.renderStatus(); };
      tb.ondblclick = () => Ed.addHandler(null);
    }
    if (trayEl) {
      trayEl.onclick = (e) => {
        const t = e.target.closest('[data-id]');
        if (!t) return;
        Ed.select([t.dataset.id], e.shiftKey || e.ctrlKey || e.metaKey);
      };
      trayEl.ondblclick = (e) => { const t = e.target.closest('[data-id]'); if (t) Ed.addHandler(t.dataset.id); };
    }
  }

  Ed.select = function (ids, add) {
    if (add) {
      ids.forEach((id) => {
        const i = Ed.sel.indexOf(id);
        if (i >= 0) Ed.sel.splice(i, 1); else Ed.sel.unshift(id);
      });
    } else Ed.sel = ids.slice();
    Ed.renderSelection();
    Ed.renderRight();
    Ed.renderStatus();
    Ed.renderCodeSoon();
  };

  function track(e, onMove, onUp) {
    const target = e.target;
    try { target.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    const move = (ev) => { if (window.WBTouch && WBTouch.pinching) return; onMove(ev); };
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      onUp(ev);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  function startMove(e, client, id) {
    const add = e.shiftKey || e.ctrlKey || e.metaKey;
    if (add) { Ed.select([id], true); return; }
    const hit = Ed.form.controls.find((c) => c.id === id);
    if (hit && C.TYPES[hit.type].tabs) {
      /* clicking a tab's title shows that page */
      const el = $('.wb-client > [data-id="' + id + '"]', Ed.el.stage);
      const btns = el ? $$('.wb-tabhead button', el) : [];
      const k = btns.findIndex((b) => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
      if (k >= 0) { Ed.activePages[id] = k; Ed.sel = [id]; Ed.renderCanvas(); Ed.renderRight(); Ed.renderStatus(); return; }
    }
    if (Ed.sel.indexOf(id) < 0) Ed.select([id]);
    else if (Ed.sel[0] !== id) { Ed.sel.splice(Ed.sel.indexOf(id), 1); Ed.sel.unshift(id); Ed.renderSelection(); Ed.renderRight(); }
    const moving = Ed.selected().filter((c) => !c.locked);
    if (!moving.length) return;
    const extra = [];
    moving.filter((c) => C.TYPES[c.type].container).forEach((cont) => WBLayout.descendants(Ed.form, cont.id).forEach((ch) => { if (moving.indexOf(ch) < 0 && extra.indexOf(ch) < 0) extra.push(ch); }));
    const all = moving.concat(extra);
    const skip = new Set(all.map((c) => c.id));
    const targets = snapTargets(skip);
    const bx0 = Math.min.apply(null, moving.map((c) => c.x)), by0 = Math.min.apply(null, moving.map((c) => c.y));
    const bw = Math.max.apply(null, moving.map((c) => c.x + c.w)) - bx0, bh = Math.max.apply(null, moving.map((c) => c.y + c.h)) - by0;
    const start = all.map((c) => ({ c, x: c.x, y: c.y }));
    const p0 = pointIn(client, e);
    const prim = moving[0];
    const px = prim.x, py = prim.y;
    let moved = false;
    const pushed = Store.checkpoint(Ed.form);
    track(e, (ev) => {
      const pt = pointIn(client, ev);
      const dx0 = pt.x - p0.x, dy0 = pt.y - p0.y;
      if (!moved && Math.abs(dx0) < 3 && Math.abs(dy0) < 3) return;
      moved = true;
      const nx = snapV(px + dx0, ev), ny = snapV(py + dy0, ev);
      let dx = nx - px, dy = ny - py;
      const lines = [];
      if (!ev.altKey) {
        /* snaplines win over the grid when something lines up */
        const fx = bx0 + px + dx0 - px, fy = by0 + py + dy0 - py;
        const sx = bestSnap([fx, fx + bw / 2, fx + bw], targets.xs);
        const sy = bestSnap([fy, fy + bh / 2, fy + bh], targets.ys);
        if (sx) { dx = Math.round(fx + sx.d - bx0); lines.push({ axis: 'v', at: sx.at }); }
        if (sy) { dy = Math.round(fy + sy.d - by0); lines.push({ axis: 'h', at: sy.at }); }
      }
      start.forEach((s) => { s.c.x = s.x + dx; s.c.y = s.y + dy; updateEl(s.c); });
      drawSnaplines(lines);
      Ed.renderSelection();
      Ed.renderStatus();
    }, () => {
      drawSnaplines([]);
      if (!moved) { if (pushed) Store.dropCheckpoint(Ed.form); return; }
      /* dropped into (or out of) a container */
      moving.forEach((c) => WBLayout.assignParent(Ed.form, c, Ed.activePages));
      Store.save();
      Ed.refresh();
    });
  }

  function startResize(e, client, dir) {
    const c = Ed.primary();
    if (!c) return;
    const s = { x: c.x, y: c.y, w: c.w, h: c.h };
    const targets = snapTargets(new Set([c.id].concat(WBLayout.descendants(Ed.form, c.id).map((k) => k.id))));
    const isCont = WBLayout.isContainer(c);
    const p0 = pointIn(client, e);
    const pushed = Store.checkpoint(Ed.form);
    let moved = false;
    track(e, (ev) => {
      const pt = pointIn(client, ev);
      const dx = pt.x - p0.x, dy = pt.y - p0.y;
      moved = true;
      let x = s.x, y = s.y, w = s.w, h = s.h;
      if (dir.indexOf('e') >= 0) w = snapV(s.x + s.w + dx, ev) - s.x;
      if (dir.indexOf('s') >= 0) h = snapV(s.y + s.h + dy, ev) - s.y;
      if (dir.indexOf('w') >= 0) { x = snapV(s.x + dx, ev); w = s.x + s.w - x; }
      if (dir.indexOf('n') >= 0) { y = snapV(s.y + dy, ev); h = s.y + s.h - y; }
      const lines = [];
      if (!ev.altKey) {
        if (dir.indexOf('e') >= 0) { const b = bestSnap([x + w], targets.xs); if (b) { w += b.d; lines.push({ axis: 'v', at: b.at }); } }
        if (dir.indexOf('w') >= 0) { const b = bestSnap([x], targets.xs); if (b) { x += b.d; w -= b.d; lines.push({ axis: 'v', at: b.at }); } }
        if (dir.indexOf('s') >= 0) { const b = bestSnap([y + h], targets.ys); if (b) { h += b.d; lines.push({ axis: 'h', at: b.at }); } }
        if (dir.indexOf('n') >= 0) { const b = bestSnap([y], targets.ys); if (b) { y += b.d; h -= b.d; lines.push({ axis: 'h', at: b.at }); } }
      }
      if (w < 8) { if (dir.indexOf('w') >= 0) x = s.x + s.w - 8; w = 8; }
      if (h < 8) { if (dir.indexOf('n') >= 0) y = s.y + s.h - 8; h = 8; }
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      const ddx = x - c.x, ddy = y - c.y, ddw = w - c.w, ddh = h - c.h;
      c.x = x; c.y = y; c.w = w; c.h = h;
      if (isCont) {
        /* children keep their place inside, and follow their Anchor */
        if (ddx || ddy) WBLayout.moveWithChildren(Ed.form, c, ddx, ddy);
        if (ddw || ddh) WBLayout.containerResized(Ed.form, c, ddw, ddh);
        WBLayout.descendants(Ed.form, c.id).forEach(updateEl);
      }
      updateEl(c);
      drawSnaplines(lines);
      Ed.renderSelection();
      Ed.renderStatus();
    }, () => {
      drawSnaplines([]);
      if (!moved) { if (pushed) Store.dropCheckpoint(Ed.form); return; }
      Store.save();
      Ed.refresh();
    });
  }

  function startFormResize(e, client) {
    const f = Ed.form;
    const s = { w: f.width, h: f.height };
    const p0 = { x: e.clientX, y: e.clientY };
    const pushed = Store.checkpoint(f);
    let moved = false;
    const form = client.parentElement;
    track(e, (ev) => {
      moved = true;
      const z = (client.offsetWidth ? client.getBoundingClientRect().width / client.offsetWidth : Ed.zoom) || 1;
      const ow = f.width, oh = f.height;
      f.width = Math.max(120, snapV(s.w + (ev.clientX - p0.x) / z, ev));
      f.height = Math.max(80, snapV(s.h + (ev.clientY - p0.y) / z, ev));
      /* controls follow their Anchor and Dock, like resizing a window in WinForms */
      WBLayout.anchorResize(f, null, null, f.width - ow, f.height - oh);
      WBLayout.applyDocks(f);
      f.controls.forEach(updateEl);
      form.style.width = f.width + 'px';
      client.style.height = f.height + 'px';
      Ed.renderStatus();
    }, () => {
      if (!moved) { if (pushed) Store.dropCheckpoint(f); return; }
      Store.save();
      Ed.refresh();
    });
  }

  function startMarquee(e, client) {
    const p0 = pointIn(client, e);
    const add = e.shiftKey || e.ctrlKey || e.metaKey;
    const before = add ? Ed.sel.slice() : [];
    let box = null;
    track(e, (ev) => {
      const pt = pointIn(client, ev);
      const x = Math.min(p0.x, pt.x), y = Math.min(p0.y, pt.y), w = Math.abs(pt.x - p0.x), h = Math.abs(pt.y - p0.y);
      if (!box && w + h < 4) return;
      if (!box) { box = document.createElement('div'); box.className = 'marquee'; client.appendChild(box); }
      box.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px';
      const hit = Ed.form.controls.filter((c) => !C.TYPES[c.type].nonVisual && c.x < x + w && c.x + c.w > x && c.y < y + h && c.y + c.h > y).map((c) => c.id);
      Ed.sel = before.concat(hit.filter((id) => before.indexOf(id) < 0));
      Ed.renderSelection();
      if (box) client.appendChild(box);
    }, () => {
      if (box) box.remove();
      if (!box && !add) Ed.sel = [];
      Ed.renderSelection();
      Ed.renderRight();
      Ed.renderStatus();
      Ed.renderCodeSoon();
    });
  }

  /* ---------------- add / remove ---------------- */
  Ed.addControl = function (type, x, y, props) {
    const f = Ed.form;
    const tdef = C.TYPES[type] || {};
    /* page tags (<title>, <meta>…) open the page settings; parts (<li>, <td>…) add their parent */
    if (tdef.page) { Ed.pageTag(tdef.page); return null; }
    if (tdef.special === 'br') { Ed.lineBreak(); return null; }
    if (tdef.alias) {
      U.toast(tdef.note, 'ok');
      props = Object.assign({}, tdef.aliasProps || {}, props || {});
      type = tdef.alias;
    }
    let c;
    Ed.change(() => {
      c = C.create(type, x, y, f.controls.map((k) => k.name));
      if (props) Object.assign(c.props, props);
      const zs = f.controls.map((k) => k.z || 0);
      c.z = zs.length ? Math.max.apply(null, zs) + 1 : 0;
      if (C.TYPES[type].nonVisual) { c.x = 0; c.y = 0; }
      c.x = U.clamp(c.x, 0, Math.max(0, f.width - 16));
      c.y = U.clamp(c.y, 0, Math.max(0, f.height - 16));
      f.controls.push(c);
      WBLayout.assignParent(f, c, Ed.activePages);
      /* A menu or status bar docks to an edge: make room instead of covering what is there */
      const dock = c.props.dock;
      if (!c.parent && (dock === 'Top' || dock === 'Bottom')) {
        const others = f.controls.filter((k) => k !== c && !k.parent && WBLayout.isVisual(k));
        const used = others.filter((k) => k.props.dock === dock).reduce((n, k) => n + k.h, 0);
        if (dock === 'Top') {
          /* push everything down together so the layout stays the same */
          const free = others.filter((k) => !k.props.dock || k.props.dock === 'None');
          if (free.some((k) => k.y < used + c.h)) {
            free.forEach((k) => { k.y += c.h; WBLayout.moveWithChildren(f, k, 0, c.h); });
            f.height += c.h;
          }
        } else {
          f.height += c.h;
        }
      }
      Ed.sel = [c.id];
    });
    Ed.el.left.classList.remove('open');
    return c;
  };

  /* <br>: a new line in the selected text tag (or a new paragraph with two lines) */
  Ed.lineBreak = function () {
    const c = Ed.selected()[0];
    if (c && C.isTag(c.type) && c.props.content !== undefined && !C.TYPES[c.type].container) {
      Ed.change(() => { c.props.content = String(c.props.content || '') + '\n'; c.h += Math.round((c.props.fontSize || 9) * 1.6); });
      U.toast('Added a line break to ' + c.name + '. In Text, every Enter becomes a <br>.', 'ok');
      return;
    }
    const n = Ed.addControl('Tag_p', 24, 24, { content: 'First line\nSecond line' });
    U.toast('Added a <p> with a <br>. In Text, every Enter becomes a <br>.', 'ok');
    return n;
  };

  /* Page tags: they are written into every page, so they open this form's page settings */
  Ed.pageTag = function (kind) {
    const focusProp = (key) => {
      Ed.select([]);
      Ed.rightTab = 'props';
      Ed.renderRight();
      if (window.innerWidth < 900) { Ed.el.right.classList.add('open'); Ed.el.left.classList.remove('open'); }
      setTimeout(() => {
        const row = Ed.el.right.querySelector('.r[data-key="' + key + '"]');
        if (!row) return;
        row.scrollIntoView({ block: 'center' });
        const inp = row.querySelector('input,textarea,select');
        if (inp) inp.focus();
        row.classList.add('flash');
        setTimeout(() => row.classList.remove('flash'), 1200);
      }, 30);
    };
    const code = (tab, msg) => { Ed.codeOpen = true; Ed.codeTab = tab; Ed.codeScope = 'form'; Ed.renderCode(); if (Ed.codeCM) Ed.codeCM.focus(); U.toast(msg, 'ok'); };
    switch (kind) {
      case 'doctype': case 'head':
        U.toast('WebBasic writes <!DOCTYPE html>, <html>, <head> and <body> on every page for you. Your <head> settings are in the form\'s Properties, under Page (<head>).', 'ok');
        focusProp(kind === 'head' ? 'metaDescription' : 'lang');
        break;
      case 'html': focusProp('lang'); break;
      case 'title': focusProp('title'); U.toast('The <title> is the form\'s Text.', 'ok'); break;
      case 'body': focusProp('backColor'); U.toast('The <body> is this form. Its settings are in Properties.', 'ok'); break;
      case 'meta': focusProp('metaDescription'); break;
      case 'link': focusProp('headLinks'); break;
      case 'style': code('css', 'This is your <style>: CSS for this form. WebBasic saves it in ' + Ed.form.name + '.css.'); break;
      case 'script': code('js', 'This is your <script>: JavaScript for this form. To load a script file, add its address in Properties > <script src> files.'); break;
    }
  };

  Ed.deleteSelected = function () {
    const ids = Ed.sel.slice();
    if (!ids.length) return;
    ids.slice().forEach((id) => WBLayout.descendants(Ed.form, id).forEach((k) => { if (ids.indexOf(k.id) < 0) ids.push(k.id); }));
    Ed.change(() => { Ed.form.controls = Ed.form.controls.filter((c) => ids.indexOf(c.id) < 0); Ed.sel = []; });
    U.toast('Deleted ' + ids.length + ' control' + (ids.length > 1 ? 's' : '') + '. Ctrl+Z to undo.');
  };

  /* ---------------- shared parts: one panel used on many pages ----------------
     A panel with a Shared part name is the same on every page that has it: a change on one page
     (its size, look and everything inside it) is copied to the others. Each page keeps its own place for it. */
  Ed.partSigs = {};
  const partsIn = (f) => f.controls.filter((c) => c.type === 'Panel' && String(c.props.sharedPart || '').trim());
  const partName = (c) => String(c.props.sharedPart || '').trim();
  function partSig(f, pnl) {
    const kids = WBLayout.descendants(f, pnl.id);
    const idx = {}; idx[pnl.id] = 0;
    kids.forEach((k, i) => { idx[k.id] = i + 1; });
    return JSON.stringify([pnl.w, pnl.h, pnl.props, pnl.events || {}].concat(kids.map((k) => [k.type, k.name, k.x - pnl.x, k.y - pnl.y, k.w, k.h, k.z || 0, k.page || 0, idx[k.parent], k.props, k.events || {}])));
  }
  /* Copy a part's content (not its place) from one panel to another */
  function copyPart(srcF, src, dstF, dst) {
    const kids = WBLayout.descendants(srcF, src.id);
    const old = WBLayout.descendants(dstF, dst.id);
    dstF.controls = dstF.controls.filter((c) => old.indexOf(c) < 0);
    dst.w = src.w; dst.h = src.h;
    dst.props = U.clone(src.props);
    dst.events = U.clone(src.events || {});
    const dx = dst.x - src.x, dy = dst.y - src.y;
    const map = {}; map[src.id] = dst.id;
    kids.forEach((k) => { map[k.id] = U.uid(); });
    const taken = dstF.controls.map((c) => c.name);
    kids.forEach((k) => {
      const c = U.clone(k);
      c.id = map[k.id]; c.parent = map[k.parent] || dst.id;
      c.x = k.x + dx; c.y = k.y + dy;
      c.name = uniqueName(k.name, taken); taken.push(c.name);
      dstF.controls.push(c);
    });
  }
  Ed.rememberParts = function (f) {
    Ed.partSigs = {};
    if (f) partsIn(f).forEach((c) => { Ed.partSigs[partName(c)] = partSig(f, c); });
  };
  /* After a change on this page: copy changed parts to every other page that has them */
  Ed.syncParts = function (f) {
    const p = Store.project;
    if (!f || !p) return 0;
    let pages = 0;
    partsIn(f).forEach((src) => {
      const name = partName(src), sig = partSig(f, src);
      if (Ed.partSigs[name] === sig) return;
      Ed.partSigs[name] = sig;
      p.forms.forEach((g) => {
        const dsts = partsIn(g).filter((d) => d !== src && partName(d) === name && (g !== f || WBLayout.descendants(f, src.id).indexOf(d) < 0));
        dsts.forEach((d) => copyPart(f, src, g, d));
        if (dsts.length && g !== f) { g.updatedAt = new Date().toISOString(); pages++; }
      });
    });
    if (pages) Ed.partNote = 'Shared part copied to ' + pages + ' other page' + (pages > 1 ? 's' : '') + '.';
    return pages;
  };
  /* A panel just got a Shared part name: if another page has that part, take its content */
  Ed.partChanged = function (c) {
    const name = partName(c);
    if (!name) return;
    const f = Ed.form;
    let src = null, srcF = null;
    Store.project.forms.some((g) => { const d = partsIn(g).find((x) => x !== c && partName(x) === name); if (d) { src = d; srcF = g; } return !!d; });
    if (src) { copyPart(srcF, src, f, c); U.toast('This panel now shows the shared part ' + name + '.', 'ok'); }
    Ed.partSigs[name] = partSig(f, c);
  };
  /* Every shared part in the project, by name, with the panel to copy from */
  Ed.partList = function () {
    const out = [];
    const seen = {};
    const order = [Ed.form].concat(Store.project.forms.filter((g) => g !== Ed.form));
    order.forEach((g) => partsIn(g).forEach((c) => { const n = partName(c); if (!seen[n]) { seen[n] = 1; out.push({ name: n, form: g, panel: c }); } }));
    return out.sort((a, b) => a.name.localeCompare(b.name));
  };
  /* Toolbox > Shared parts: put a part on this page */
  Ed.addPart = function (name, x, y) {
    const it = Ed.partList().find((q) => q.name === name);
    if (!it) return;
    const f = Ed.form, src = it.panel, kids = WBLayout.descendants(it.form, src.id);
    Ed.change(() => {
      const taken = f.controls.map((c) => c.name);
      const pnl = U.clone(src);
      pnl.id = U.uid(); pnl.parent = null; pnl.page = 0; pnl.locked = false;
      pnl.name = uniqueName(src.name, taken); taken.push(pnl.name);
      pnl.x = U.clamp(Math.round(x), 0, Math.max(0, f.width - 16)); pnl.y = U.clamp(Math.round(y), 0, Math.max(0, f.height - 16));
      pnl.z = f.controls.reduce((m, c) => Math.max(m, c.z || 0), 0) + 1;
      f.controls.push(pnl);
      const map = {}; map[src.id] = pnl.id;
      kids.forEach((k) => { map[k.id] = U.uid(); });
      kids.forEach((k) => {
        const c = U.clone(k);
        c.id = map[k.id]; c.parent = map[k.parent] || pnl.id;
        c.x = k.x - src.x + pnl.x; c.y = k.y - src.y + pnl.y;
        c.name = uniqueName(k.name, taken); taken.push(c.name);
        f.controls.push(c);
      });
      WBLayout.assignParent(f, pnl, Ed.activePages);
      Ed.partSigs[name] = partSig(f, pnl);
      Ed.sel = [pnl.id];
    });
    Ed.el.left.classList.remove('open');
  };

  function uniqueName(base, taken) {
    const m = base.match(/^(.*?)(\d*)$/);
    const stem = m[1] || base;
    let n = m[2] ? +m[2] : 1;
    let name = base;
    while (taken.indexOf(name) >= 0) name = stem + (++n);
    return name;
  }

  Ed.pasteControls = function (list, offset) {
    if (!list || !list.length) return;
    const f = Ed.form;
    Ed.change(() => {
      const taken = f.controls.map((c) => c.name);
      let z = f.controls.reduce((m, c) => Math.max(m, c.z || 0), 0);
      const ids = [];
      const map = {};
      list.forEach((src) => { map[src.id] = U.uid(); });
      const added = [];
      list.forEach((src) => {
        if (!C.TYPES[src.type]) return;
        const c = U.clone(src);
        c.id = map[src.id];
        c.parent = src.parent && map[src.parent] ? map[src.parent] : src.parent;
        added.push({ c, root: !(src.parent && map[src.parent]) });
        c.name = uniqueName(src.name, taken);
        taken.push(c.name);
        c.x = U.clamp(src.x + offset, 0, f.width - 8);
        c.y = U.clamp(src.y + offset, 0, f.height - 8);
        c.z = ++z;
        c.events = {};
        c.locked = false;
        f.controls.push(c);
        if (!(src.parent && map[src.parent])) ids.push(c.id);
      });
      added.filter((a) => a.root).forEach((a) => WBLayout.assignParent(f, a.c, Ed.activePages));
      Ed.sel = ids;
    });
  };

  Ed.copy = function (cut) {
    const list = Ed.selected();
    if (!list.length) return;
    const all = list.slice();
    list.forEach((c) => WBLayout.descendants(Ed.form, c.id).forEach((k) => { if (all.indexOf(k) < 0) all.push(k); }));
    Ed.clipboard = U.clone(all);
    Ed.pasteCount = 0;
    const text = 'WEBBASIC:' + JSON.stringify(Ed.clipboard);
    try { navigator.clipboard.writeText(text).catch(() => {}); } catch (e) { /* not allowed */ }
    if (cut) { Ed.deleteSelected(); U.toast('Cut ' + list.length); } else U.toast('Copied ' + list.length);
  };
  Ed.paste = function (fromText) {
    let list = Ed.clipboard;
    if (fromText && fromText.indexOf('WEBBASIC:') === 0) { try { list = JSON.parse(fromText.slice(9)); } catch (e) { /* ignore */ } }
    if (!list) return;
    Ed.pasteCount++;
    Ed.pasteControls(list, GRID * 2 * Ed.pasteCount);
  };
  Ed.duplicate = function () {
    const list = Ed.selected();
    if (!list.length) return;
    const all = list.slice();
    list.forEach((c) => WBLayout.descendants(Ed.form, c.id).forEach((k) => { if (all.indexOf(k) < 0) all.push(k); }));
    Ed.pasteControls(U.clone(all), GRID * 2);
  };

  Ed.selectAll = function () { Ed.select(Ed.form.controls.map((c) => c.id)); };

  Ed.nudge = function (dx, dy, resize) {
    const list = Ed.selected().filter((c) => !c.locked);
    if (!list.length) return;
    Ed.change(() => list.forEach((c) => {
      if (resize) {
        const ow = c.w, oh = c.h;
        c.w = Math.max(8, c.w + dx); c.h = Math.max(8, c.h + dy);
        if (WBLayout.isContainer(c)) WBLayout.containerResized(Ed.form, c, c.w - ow, c.h - oh);
      } else { c.x += dx; c.y += dy; WBLayout.moveWithChildren(Ed.form, c, dx, dy); }
    }), { keepProps: false });
  };

  Ed.zOrder = function (how) {
    const f = Ed.form;
    const list = Ed.selected();
    if (!list.length) return;
    Ed.change(() => {
      const sorted = f.controls.slice().sort((a, b) => (a.z || 0) - (b.z || 0));
      list.forEach((c) => {
        const i = sorted.indexOf(c);
        sorted.splice(i, 1);
        if (how === 'front') sorted.push(c);
        else if (how === 'back') sorted.unshift(c);
        else if (how === 'forward') sorted.splice(Math.min(sorted.length, i + 1), 0, c);
        else sorted.splice(Math.max(0, i - 1), 0, c);
      });
      sorted.forEach((c, i) => { c.z = i; });
    });
  };

  Ed.align = function (how) {
    const list = Ed.selected().filter((c) => !C.TYPES[c.type].nonVisual);
    if (!list.length) return;
    const p = list[0];
    const f = Ed.form;
    Ed.change(() => list.forEach((c) => {
      const ox = c.x, oy = c.y;
      alignOne(c);
      if (c.x !== ox || c.y !== oy) WBLayout.moveWithChildren(f, c, c.x - ox, c.y - oy);
    }));
    function alignOne(c) {
      if (how === 'left') c.x = p.x;
      if (how === 'right') c.x = p.x + p.w - c.w;
      if (how === 'top') c.y = p.y;
      if (how === 'bottom') c.y = p.y + p.h - c.h;
      if (how === 'center') c.x = Math.round(p.x + p.w / 2 - c.w / 2);
      if (how === 'middle') c.y = Math.round(p.y + p.h / 2 - c.h / 2);
      if (how === 'width') c.w = p.w;
      if (how === 'height') c.h = p.h;
      if (how === 'size') { c.w = p.w; c.h = p.h; }
      if (how === 'hcenter') c.x = Math.round(f.width / 2 - c.w / 2);
    }
  };

  /* ---------------- events / code ---------------- */
  Ed.addHandler = function (id, evName) {
    const f = Ed.form;
    const c = id ? f.controls.find((k) => k.id === id) : null;
    const events = c ? C.TYPES[c.type].events : C.FORM_EVENTS;
    if (!events.length) { U.toast(c.type + ' has no events.'); return; }
    const ev = evName || events[0];
    const owner = c || f;
    owner.events = owner.events || {};
    let h = owner.events[ev];
    Ed.change(() => {
      if (!h) { h = (c ? c.name : 'Form') + '_' + ev; owner.events[ev] = h; }
      const re = new RegExp('function\\s+' + h + '\\s*\\(');
      if (!re.test(f.code || '')) {
        const isAsync = /Click|Load/.test(ev);
        f.code = (f.code ? f.code.replace(/\s*$/, '') + '\n\n' : '') + (isAsync ? 'async ' : '') + 'function ' + h + '(sender, e) {\n  \n}\n';
      }
    });
    Ed.codeOpen = true; U.pref.set('codeOpen', true);
    Ed.codeTab = 'js'; Ed.codeScope = 'form';
    Ed.renderCode();
    renderBar();
    Ed.focusHandler(h);
  };

  /* ---------------- status ---------------- */
  Ed.renderStatus = function () {
    const c = Ed.primary();
    const f = Ed.form;
    const st = Ed.el.status;
    const p = Store.project;
    const db = { none: 'Browser only', supabase: 'Supabase', firebase: 'Firebase', mariadb: 'MariaDB', xampp: 'XAMPP MySQL' }[p.db.provider] || p.db.provider;
    const sel = Ed.selected();
    st.innerHTML = '';
    const parts = c
      ? [sel.length > 1 ? sel.length + ' selected' : c.name + ' (' + (C.TYPES[c.type] && C.TYPES[c.type].label || c.type) + ')', 'X ' + c.x + '  Y ' + c.y, 'W ' + c.w + '  H ' + c.h]
      : [f.name + ' (Form)', 'Width ' + f.width, 'Height ' + f.height];
    parts.push((Ed.snap ? 'Snap ' + GRID + ' px' : 'Snap off') + ' · ' + Math.round(Ed.zoom * 100) + '%');
    parts.push('Database: ' + db);
    parts.forEach((t) => { const s = document.createElement('span'); s.textContent = t; st.appendChild(s); });
  };

  /* ---------------- keyboard ---------------- */
  document.addEventListener('keydown', (e) => {
    if (!Ed.active || !Ed.root || !document.body.contains(Ed.root)) return;
    if (document.querySelector('.modal-back, .pv-back')) return;
    const k = e.key;
    const mod = e.ctrlKey || e.metaKey;
    const typing = U.isTyping(e.target);
    if (mod && !e.shiftKey && k.toLowerCase() === 's') { e.preventDefault(); Ed.saveLocal(); return; }
    if (mod && e.shiftKey && k.toLowerCase() === 's') { e.preventDefault(); if (Store.project.repo) App.pushDialog(); else App.exportZip(); return; }
    if (k === 'F5' && !mod) { e.preventDefault(); if (e.shiftKey) Ed.preview(); else WBRun.start(Ed.form); return; }
    if (mod && e.shiftKey && k.toLowerCase() === 'm') { e.preventDefault(); Ed.preview('phone'); return; }
    if (k === 'F7' && !e.shiftKey) { e.preventDefault(); Ed.codeOpen = true; Ed.codeTab = 'js'; Ed.renderCode(); if (Ed.codeCM) Ed.codeCM.focus(); else { const ta = $('.ed-code textarea', Ed.root); if (ta) ta.focus(); } return; }
    if (k === 'F7' && e.shiftKey) { e.preventDefault(); if (document.activeElement) document.activeElement.blur(); Ed.el.canvas.focus(); return; }
    if (k === 'F4') { e.preventDefault(); Ed.el.right.classList.add('open'); const i = $('.pgrid input, .pgrid select', Ed.el.right); if (i) i.focus(); return; }
    if (mod && (k === '/' || k === '?')) { e.preventDefault(); Ed.showShortcuts(); return; }
    if ((mod || e.altKey) && k.toLowerCase() === 'n' && !typing) { e.preventDefault(); Ed.newForm(); return; }
    if (mod && k.toLowerCase() === 'o' && !typing) { e.preventDefault(); const s = $('#formPick'); if (s) s.focus(); return; }
    if (typing) { if (k === 'Escape') e.target.blur(); return; }
    if (mod && e.altKey && /^Digit[123]$/.test(e.code || '')) {
      e.preventDefault();
      const n = e.code.slice(-1);
      Ed.togglePanel(n === '1' ? 'left' : n === '2' ? 'right' : 'code');
      return;
    }
    if (mod && k.toLowerCase() === 'f') { e.preventDefault(); Ed.find(); return; }
    if (mod && !e.shiftKey && k.toLowerCase() === 'z') { e.preventDefault(); Ed.undo(); return; }
    if (mod && (k.toLowerCase() === 'y' || (e.shiftKey && k.toLowerCase() === 'z'))) { e.preventDefault(); Ed.redo(); return; }
    if (mod && k.toLowerCase() === 'c') { e.preventDefault(); Ed.copy(false); return; }
    if (mod && k.toLowerCase() === 'x') { e.preventDefault(); Ed.copy(true); return; }
    if (mod && k.toLowerCase() === 'v') { if (Ed.clipboard) { e.preventDefault(); Ed.paste(); } return; }
    if (mod && k.toLowerCase() === 'd') { e.preventDefault(); Ed.duplicate(); return; }
    if (mod && k.toLowerCase() === 'a') { e.preventDefault(); Ed.selectAll(); return; }
    if (mod && k.toLowerCase() === 'g') { e.preventDefault(); Ed.grid = !Ed.grid; U.pref.set('grid', Ed.grid); renderBar(); Ed.renderCanvas(); return; }
    if (mod && (k === '=' || k === '+')) { e.preventDefault(); Ed.setZoom(Ed.zoom + 0.25); return; }
    if (mod && k === '-') { e.preventDefault(); Ed.setZoom(Ed.zoom - 0.25); return; }
    if (mod && k === '0') { e.preventDefault(); Ed.setZoom(1); return; }
    if (mod && e.shiftKey && (k === ']' || k === '}')) { e.preventDefault(); Ed.zOrder('front'); return; }
    if (mod && e.shiftKey && (k === '[' || k === '{')) { e.preventDefault(); Ed.zOrder('back'); return; }
    if (mod && k === ']') { e.preventDefault(); Ed.zOrder('forward'); return; }
    if (mod && k === '[') { e.preventDefault(); Ed.zOrder('backward'); return; }
    if (k === 'Delete' || k === 'Backspace') { if (Ed.sel.length) { e.preventDefault(); Ed.deleteSelected(); } return; }
    if (k === 'Escape') {
      if (Ed.placing) { Ed.placing = null; renderBar(); Ed.renderCanvas(); Ed.renderLeft(); return; }
      Ed.select([]); return;
    }
    if (k === 'Tab' && Ed.el.stage.contains(document.activeElement) || (k === 'Tab' && document.activeElement === Ed.el.canvas)) {
      e.preventDefault();
      const order = Ed.form.controls.slice().sort((a, b) => (a.y - b.y) || (a.x - b.x));
      if (!order.length) return;
      const i = order.findIndex((c) => c.id === Ed.sel[0]);
      const n = e.shiftKey ? (i <= 0 ? order.length - 1 : i - 1) : (i + 1) % order.length;
      Ed.select([order[n].id]);
      return;
    }
    if ((k === 'Enter' || k === ' ') && e.target.closest && e.target.closest('button,a,select,summary')) return;
    if (k === 'Enter' && Ed.sel.length === 1) { e.preventDefault(); Ed.addHandler(Ed.sel[0]); return; }
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (arrows[k] && Ed.sel.length) {
      e.preventDefault();
      const step = mod ? GRID : 1;
      Ed.nudge(arrows[k][0] * step, arrows[k][1] * step, e.shiftKey);
    }
  });

  document.addEventListener('paste', (e) => {
    if (!Ed.active || U.isTyping(e.target) || document.querySelector('.modal-back')) return;
    const t = e.clipboardData && e.clipboardData.getData('text');
    if (t && t.indexOf('WEBBASIC:') === 0) { e.preventDefault(); Ed.paste(t); }
  });

  Ed.find = async function () {
    const q = await U.prompt('Find a control', 'Name or text');
    if (!q) return;
    const s = q.toLowerCase();
    const hits = Ed.form.controls.filter((c) => c.name.toLowerCase().indexOf(s) >= 0 || String(c.props.text || '').toLowerCase().indexOf(s) >= 0);
    if (!hits.length) { U.toast('Nothing found for "' + q + '"'); return; }
    Ed.select(hits.map((c) => c.id));
    U.toast(hits.length + ' found');
  };

  Ed.SHORTCUTS = [
    ['Edit', [['Copy', 'Ctrl+C'], ['Cut', 'Ctrl+X'], ['Paste', 'Ctrl+V'], ['Duplicate', 'Ctrl+D'], ['Undo', 'Ctrl+Z'], ['Redo', 'Ctrl+Y or Ctrl+Shift+Z'], ['Delete', 'Delete'], ['Write code for the control', 'Enter or double-click']]],
    ['Select and move', [['Select all', 'Ctrl+A'], ['Add to selection', 'Shift+Click or Ctrl+Click'], ['Select many', 'Drag on an empty spot'], ['Select the form', 'Esc'], ['Next / previous control', 'Tab / Shift+Tab'], ['Move 1 px', 'Arrow keys'], ['Move 8 px', 'Ctrl+Arrow'], ['Resize', 'Shift+Arrow'], ['Move without snapping', 'Hold Alt while dragging'], ['Bring to front / send to back', 'Ctrl+Shift+] / Ctrl+Shift+['], ['Forward / backward one', 'Ctrl+] / Ctrl+['], ['Find a control', 'Ctrl+F']]],
    ['Panels', [['Minimize or restore the toolbox', 'Ctrl+Alt+1'], ['Minimize or restore properties', 'Ctrl+Alt+2'], ['Minimize or restore the code panel', 'Ctrl+Alt+3'], ['Resize a panel', 'Drag its edge, or focus the edge and use the arrow keys'], ['Back to the normal size', 'Double-click the edge']]],
    ['View and run', [['Run in a browser tab', 'F5'], ['Preview inside WebBasic', 'Shift+F5'], ['Preview at phone size', 'Ctrl+Shift+M'], ['Code (JS)', 'F7'], ['Back to the designer', 'Shift+F7'], ['Properties', 'F4'], ['Grid on or off', 'Ctrl+G'], ['Zoom in / out / 100%', 'Ctrl+Plus / Ctrl+Minus / Ctrl+0']]],
    ['Files', [['Save on this device', 'Ctrl+S'], ['Save to GitHub', 'Ctrl+Shift+S'], ['New form', 'Ctrl+N (installed app) or Alt+N'], ['Switch form', 'Ctrl+O'], ['Show shortcuts', 'Ctrl+/']]]
  ];
  Ed.showShortcuts = function () {
    const html = Ed.SHORTCUTS.map((g) => '<h3 style="font-size:13px;margin:14px 0 4px;color:var(--muted)">' + g[0] + '</h3>' +
      g[1].map((r) => '<div class="row" style="justify-content:space-between;padding:4px 0;border-bottom:1px solid #f0f0f0"><span>' + U.esc(r[0]) + '</span><kbd>' + U.esc(r[1]) + '</kbd></div>').join('')).join('') +
      '<p class="hint" style="margin-top:12px">On a Mac, Ctrl is Cmd. Shortcuts pause while you type in a box. Some, like Ctrl+N, only work in the installed app because the browser keeps them.</p>';
    U.dialog({ title: 'Keyboard shortcuts', html, width: 520 });
  };

  /* ---------------- preview ---------------- */
  Ed.preview = function (device) {
    const p = Store.project;
    let f = Ed.form;
    let args = null;
    let user = Ed.previewUser || null;
    const canLive = p.db.provider === 'supabase' || p.db.provider === 'firebase';
    let live = false;
    device = device || (window.innerWidth < 700 ? 'phone' : 'desktop');
    const sizes = { desktop: '100%', tablet: '768px', phone: '390px' };
    const back = U.el(`<div class="pv-back" role="dialog" aria-modal="true" aria-label="Preview">
      <div class="pv-bar">
        <span class="t">Preview: ${U.esc(f.title || f.name)}</span>
        <div class="seg" role="group" aria-label="Screen size">
          <button type="button" data-d="desktop">Desktop</button><button type="button" data-d="tablet">Tablet 768</button><button type="button" data-d="phone">Phone 390</button>
        </div>
        ${canLive ? '<label class="check" style="margin:0 8px"><input type="checkbox" id="pvLive"><span>Use my real database</span></label>' : '<span class="muted small" style="margin:0 8px">Saves go to a test store in the preview.</span>'}
        <button type="button" class="btn" data-a="reload">Reload</button>
        <button type="button" class="btn primary" data-a="close">Close</button>
      </div>
      <div class="pv-stage"><iframe class="pv-frame" title="Form preview" sandbox="allow-scripts allow-modals allow-forms allow-popups"></iframe></div>
    </div>`);
    const frame = $('iframe', back);
    function load() {
      $('.pv-bar .t', back).textContent = 'Preview: ' + (f.title || f.name);
      frame.srcdoc = WBGen.previewDoc(f, p, { live, user, args });
    }
    /* Form.open() and sign-in inside the preview talk to us */
    function onMsg(e) {
      if (e.source !== frame.contentWindow || !e.data || !e.data.wb) return;
      if (e.data.wb === 'auth') { user = e.data.user || null; Ed.previewUser = user; }
      if (e.data.wb === 'popdoc') {
        const pf = p.forms.find((x) => x.name === e.data.name);
        const html = pf ? WBGen.previewDoc(pf, p, { live, user, args: e.data.args || null, popup: e.data.mode === 'in' ? 'in' : '1' }) : '';
        frame.contentWindow.postMessage({ wb: 'popdoc', rid: e.data.rid, name: e.data.name, html }, '*');
        if (!pf) U.toast('There is no form named ' + e.data.name, 'bad');
        return;
      }
      if (e.data.wb === 'open') {
        const next = p.forms.find((x) => x.name === e.data.name);
        if (!next) { U.toast('There is no form named ' + e.data.name, 'bad'); return; }
        f = next; args = e.data.args || null;
        load();
      }
    }
    window.addEventListener('message', onMsg);
    function setDevice(d) {
      device = d;
      frame.className = 'pv-frame ' + d;
      frame.style.width = sizes[d];
      frame.style.height = d === 'desktop' ? 'calc(100vh - 110px)' : d === 'tablet' ? 'min(1024px, calc(100vh - 110px))' : 'min(844px, calc(100vh - 110px))';
      $$('[data-d]', back).forEach((b) => b.setAttribute('aria-pressed', b.dataset.d === d ? 'true' : 'false'));
    }
    function close() { document.removeEventListener('keydown', onKey, true); window.removeEventListener('message', onMsg); back.remove(); }
    function onKey(e) { if (e.key === 'Escape' || e.key === 'F5') { e.preventDefault(); if (e.key === 'F5') load(); else close(); } }
    back.addEventListener('click', (e) => {
      const d = e.target.closest('[data-d]');
      if (d) setDevice(d.dataset.d);
      const a = e.target.closest('[data-a]');
      if (a && a.dataset.a === 'close') close();
      if (a && a.dataset.a === 'reload') load();
    });
    const lv = $('#pvLive', back);
    if (lv) lv.onchange = () => { live = lv.checked; load(); };
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(back);
    setDevice(device);
    load();
  };

  /* ---------------- toolbox drag ---------------- */
  Ed.bindTool = function (btn) {
    const type = btn.dataset.type;
    const part = btn.dataset.part || '';
    const add = (x, y) => (part ? Ed.addPart(part, x, y) : Ed.addControl(type, x, y));
    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const sx = e.clientX, sy = e.clientY;
      let ghost = null;
      track(e, (ev) => {
        if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        if (!ghost) { ghost = U.el('<div class="drag-ghost"></div>'); ghost.textContent = part || type; document.body.appendChild(ghost); Ed.el.left.classList.remove('open'); }
        ghost.style.left = (ev.clientX + 8) + 'px';
        ghost.style.top = (ev.clientY + 8) + 'px';
      }, (ev) => {
        if (!ghost && part) { const n = Ed.form.controls.length; add(16 + (n % 10) * GRID * 2, 16 + (n % 10) * GRID * 2); return; }
        if (!ghost) {
          Ed.placing = Ed.placing === type ? null : type;
          if (Ed.placing && window.innerWidth < 900) Ed.el.left.classList.remove('open');
          renderBar(); Ed.renderCanvas(); Ed.renderLeft();
          return;
        }
        ghost.remove();
        const client = $('.wb-client', Ed.el.stage);
        if (!client) { U.toast('Turn off Phone view to place controls.'); return; }
        const r = client.getBoundingClientRect();
        const over = document.elementFromPoint(ev.clientX, ev.clientY);
        if (C.TYPES[type].nonVisual && over && Ed.el.canvas.contains(over)) { Ed.addControl(type, 0, 0); return; }
        if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
          const pt = pointIn(client, ev);
          add(snapV(pt.x, ev), snapV(pt.y, ev));
        }
      });
    });
    btn.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      const n = Ed.form.controls.length;
      add(16 + (n % 10) * GRID * 2, 16 + (n % 10) * GRID * 2);
    });
  };
})();
