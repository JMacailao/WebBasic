/* WebBasic - app start, routes, and shared actions (push, pull, zip, settings) */
(function () {
  'use strict';
  const $ = U.$;
  const App = { installPrompt: null };
  window.App = App;
  const root = () => document.getElementById('app');

  App.go = function (hash) {
    if (location.hash === hash) App.route(); else location.hash = hash;
  };

  App.route = async function () {
    const h = location.hash || '';
    const el = root();
    WBEditor.unmount();
    window.scrollTo(0, 0);
    if (h.indexOf('#editor') === 0) {
      if (!Store.project) { App.go('#signin'); return; }
      const id = h.split('/')[1];
      if (!Store.project.forms.length) Store.addForm('Form1', false);
      document.title = 'WebBasic - Editor';
      WBEditor.mount(el, id);
      return;
    }
    if (h.indexOf('#report/') === 0) {
      if (!Store.project) { App.go('#signin'); return; }
      document.title = 'WebBasic - Report';
      WBReports.screen(el, h.split('/')[1]);
      return;
    }
    if (h === '#repo') { document.title = 'WebBasic - Choose repo'; await WBScreens.repo(el); return; }
    if (h === '#dashboard') {
      if (!Store.project) { App.go('#signin'); return; }
      document.title = 'WebBasic - ' + Store.project.name;
      WBScreens.dashboard(el);
      return;
    }
    document.title = 'WebBasic - Make it simple and easy';
    await WBScreens.signin(el);
  };

  App.startOffline = async function () {
    const node = U.el('<div><div class="field"><label class="lbl" for="npName">Project name</label><input id="npName" class="fld" value="My forms"></div><div class="field"><label class="lbl" for="npTpl">Start with</label>' + WBTemplates.selectHtml('npTpl', 'sample') + '</div></div>');
    const res = await U.dialog({ title: 'Work offline', node, width: 560, buttons: [{ label: 'Cancel', value: null }, { label: 'Create', primary: true, value: (b) => ({ name: b.querySelector('#npName').value.trim(), tpl: b.querySelector('#npTpl').value }) }] });
    if (!res || !res.name) return;
    const name = res.name;
    const p = Store.defaults(name);
    p.theme = 'modern'; /* new projects start with the Modern look */
    await Store.use(p, Store.keyFor(null));
    WBTemplates.apply(res.tpl);
    Store.log('Started project ' + name + ' on this device');
    await Store.saveNow();
    App.go('#dashboard');
  };

  /* ---------- zip ---------- */
  App.exportZip = async function () {
    const p = Store.project;
    if (!p) return;
    if (typeof JSZip === 'undefined') { U.toast('The zip tool did not load. Reload the page and try again.', 'bad'); return; }
    if (window.WBCheck && !(await WBCheck.show(true))) return;
    const zip = new JSZip();
    const dir = (p.repo ? p.repo.name : p.name).replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'webbasic-project';
    const folder = zip.folder(dir);
    WBGen.files(p, { includeEnv: true }).forEach((f) => folder.file(f.path, f.content, f.encoding === 'base64' ? { base64: true } : undefined));
    const blob = await zip.generateAsync({ type: 'blob' });
    U.download(blob, dir + '.zip');
    Store.log('Downloaded ' + dir + '.zip');
    U.toast('Downloaded ' + dir + '.zip', 'ok');
  };

  /* ---------- push ---------- */
  App.pushDialog = async function () {
    const p = Store.project;
    if (!p.repo) { U.toast('Connect a GitHub repo first.', 'warn'); App.go(GH.signedIn() ? '#repo' : '#signin'); return; }
    if (!GH.signedIn()) { U.toast('Sign in to GitHub first.', 'warn'); App.go('#signin'); return; }
    await Store.saveNow();
    if (window.WBCheck && !(await WBCheck.show(true))) return;
    const ch = Sync.changes(p);
    const n = ch.changed.length + ch.deletes.length;
    if (!n) { U.toast('Everything is already on GitHub.', 'ok'); return; }
    const node = U.el(`<div>
      <p>${n} file${n === 1 ? '' : 's'} will go to <b>${U.esc(p.repo.owner + '/' + p.repo.name)}</b> on branch <b>${U.esc(p.repo.branch || 'main')}</b> as one commit.</p>
      <div style="max-height:180px;overflow:auto;background:var(--panel2);border-radius:6px;padding:8px 10px;font:12.5px/1.6 var(--mono);margin-bottom:12px">${ch.changed.map((f) => U.esc(f.path)).join('<br>')}${ch.deletes.map((x) => '<br><span style="color:var(--bad)">removed ' + U.esc(x) + '</span>').join('')}</div>
      <label class="lbl" for="cmMsg">Commit message</label><input id="cmMsg" class="fld" value="Update forms from WebBasic">
      <p class="hint">.env never goes to GitHub.</p></div>`);
    const msg = await U.dialog({ title: 'Save to GitHub', node, buttons: [{ label: 'Cancel', value: null }, { label: 'Push to GitHub', primary: true, value: (b) => $('#cmMsg', b).value.trim() || 'Update forms from WebBasic' }] });
    if (!msg) return;
    U.toast('Pushing…');
    try {
      const res = await Sync.push(msg, null);
      U.toast(res.nothing ? 'Nothing to push.' : 'Pushed to GitHub.', 'ok');
      App.refreshCurrent();
    } catch (e) { U.toast(e.message, 'bad'); }
  };

  App.pull = async function () {
    const p = Store.project;
    if (!p.repo || !GH.signedIn()) { U.toast('Sign in to GitHub first.', 'warn'); return; }
    const ch = Sync.changes(p);
    if (ch.changed.length && !(await U.confirm('Pull latest', 'You have ' + ch.changed.length + ' change(s) that are not on GitHub. Pulling replaces them with the GitHub version.', 'Pull anyway', true))) return;
    try { await Sync.pull(); U.toast('Up to date with GitHub.', 'ok'); App.route(); } catch (e) { U.toast(e.message, 'bad'); }
  };

  /* ---------- version history (GitHub) ---------- */
  App.history = async function () {
    const p = Store.project;
    if (!p.repo) { U.toast('History comes from GitHub. Connect a repo first.', 'warn'); return; }
    if (!GH.signedIn()) { U.toast('Sign in to GitHub first.', 'warn'); App.go('#signin'); return; }
    const node = U.el('<div><p class="muted">Loading saves from GitHub…</p></div>');
    let list = [];
    const draw = () => {
      node.innerHTML = list.length ? '<p class="hint" style="margin-top:0">Each "Save to GitHub" is a version. Restoring puts that version on this device; press Save to GitHub afterwards to keep it there too.</p>' +
        list.map((c, i) => '<div class="list-row" style="align-items:center;flex-wrap:wrap"><span style="flex:1 1 220px"><b>' + U.esc(c.message) + '</b><span class="small muted" style="display:block">' + U.esc(c.author) + ' · ' + U.timeAgo(c.date) + ' · <a href="' + U.esc(c.url) + '" target="_blank" rel="noopener">' + c.sha.slice(0, 7) + '</a>' + (i === 0 ? ' · newest' : '') + '</span></span>' +
          '<span class="row"><button type="button" class="btn sm" data-h="form" data-sha="' + c.sha + '">Restore a form…</button><button type="button" class="btn sm" data-h="all" data-sha="' + c.sha + '">Restore everything</button></span></div>').join('')
        : '<p class="empty">No saves yet.</p>';
    };
    node.onclick = async (e) => {
      const b = e.target.closest('[data-h]');
      if (!b) return;
      b.disabled = true;
      try {
        const old = await Sync.read(p.repo.owner, p.repo.name, b.dataset.sha, p.repoFolder || '');
        if (!old) throw new Error('That version has no webbasic.json.');
        if (b.dataset.h === 'all') {
          if (!(await U.confirm('Restore everything', 'Replace all forms on this device with this version? Your current forms are replaced, but GitHub keeps every version, so you can come back.', 'Restore', true))) { b.disabled = false; return; }
          await App.restoreProject(old, b.dataset.sha);
        } else {
          const pick = await U.dialog({
            title: 'Restore a form', width: 420,
            html: '<p>Pick a form from this version. If a form with the same name exists now, it is replaced.</p>' + old.forms.map((f, i) => '<label class="radio-card" style="margin-bottom:6px"><input type="radio" name="hf" value="' + i + '"' + (i ? '' : ' checked') + '><span><b>' + U.esc(f.name) + '</b> <span class="small muted">' + (f.controls || []).length + ' controls</span></span></label>').join(''),
            buttons: [{ label: 'Cancel', value: null }, { label: 'Restore', primary: true, value: (bd) => +bd.querySelector('input[name=hf]:checked').value }]
          });
          if (pick == null) { b.disabled = false; return; }
          App.restoreForm(old, pick, b.dataset.sha);
        }
        document.querySelectorAll('.modal-back').forEach((m) => m.remove());
        App.refreshCurrent();
      } catch (err) { U.toast(err.message, 'bad'); b.disabled = false; }
    };
    U.dialog({ title: 'History', node, width: 640, buttons: [{ label: 'Close', value: true, primary: true }] });
    try { list = await GH.commits(p.repo.owner, p.repo.name, p.repo.branch || 'main', (p.repoFolder || '') + 'webbasic.json'); draw(); }
    catch (err) { node.innerHTML = '<p class="empty">' + U.esc(err.message) + '</p>'; }
  };

  App.restoreProject = async function (old, sha) {
    const cur = Store.project;
    old.repo = cur.repo;
    old.activity = cur.activity;
    const fresh = Store.normalize(old);
    fresh.sync = cur.sync;
    await Store.use(fresh, Store.key);
    Store.log('Restored everything from version ' + sha.slice(0, 7));
    U.toast('Restored. Press Save to GitHub to keep this version there too.', 'ok');
  };

  App.restoreForm = function (old, index, sha) {
    const p = Store.project;
    const f = Store.normalizeForm(U.clone(old.forms[index]));
    const i = p.forms.findIndex((x) => x.name === f.name);
    if (i >= 0) { f.id = p.forms[i].id; p.forms[i] = f; } else p.forms.push(f);
    const names = new Set(p.images.map((x) => x.name));
    (old.images || []).forEach((img) => { if (!names.has(img.name)) p.images.push(img); });
    Store.log('Restored form ' + f.name + ' from version ' + sha.slice(0, 7));
    Store.save();
    U.toast('Restored ' + f.name + '. Press Save to GitHub to keep it there too.', 'ok');
  };

  App.enablePages = async function () {
    const r = Store.project.repo;
    try {
      const pg = await GH.enablePages(r.owner, r.name, r.branch || 'main');
      if (pg && pg.html_url) { r.pagesUrl = pg.html_url; Store.log('GitHub Pages turned on'); await Store.saveNow(); }
      U.toast('GitHub Pages is on. The site can take a minute to appear.', 'ok');
      App.route();
    } catch (e) { U.toast(e.message + (/private/i.test(e.message) ? '' : ' Pages on private repos needs a paid GitHub plan.'), 'bad'); }
  };

  App.refreshCurrent = function () {
    if ((location.hash || '').indexOf('#editor') === 0 && WBEditor.active) { WBEditor.renderAll(); return; }
    App.route();
  };

  /* ---------- XAMPP help ---------- */
  App.xamppHelp = function () {
    const p = Store.project;
    const dir = (p.repo ? p.repo.name : p.name).replace(/[^A-Za-z0-9._-]+/g, '-');
    U.dialog({
      title: 'Run on XAMPP', width: 560,
      html: `<ol style="padding-left:20px;line-height:1.7">
        <li>Download the zip and unzip it into <code>C:\\xampp\\htdocs\\</code> (Mac: <code>/Applications/XAMPP/htdocs/</code>).</li>
        <li>Open the XAMPP Control Panel and start <b>Apache</b> and <b>MySQL</b>.</li>
        <li>Open <a href="http://localhost/phpmyadmin" target="_blank" rel="noopener">localhost/phpmyadmin</a>, create a database named <b>${U.esc(p.db.mysql.name)}</b>, then run <code>schema.sql</code> in its SQL tab.</li>
        <li>Check the <code>.env</code> file (user <b>root</b>, empty password is the XAMPP default).</li>
        <li>Open <a href="http://localhost/${U.esc(dir)}/" target="_blank" rel="noopener">localhost/${U.esc(dir)}/</a>.</li></ol>
        <p class="hint">Mode: ${WBGen.nativeMode(p) ? 'Native PHP (one .php page per form)' : 'JS + API (forms call api/crud.php)'}. Change it in the Data tab.</p>`,
      buttons: [{ label: 'Close', value: false }, { label: 'Download zip', primary: true, value: true, onClick: () => { App.exportZip(); } }]
    });
  };

  /* ---------- settings ---------- */
  App.settings = async function () {
    const p = Store.project;
    const node = U.el(`<div>
      <div class="field"><label class="lbl" for="stName">Project name</label><input id="stName" class="fld" value="${U.esc(p.name)}"></div>
      <div class="field"><label class="lbl" for="stFolder">Folder for forms</label><input id="stFolder" class="fld" value="${U.esc(p.formsFolder)}"><div class="hint">Usually forms/. Leave empty to put forms at the top of the repo.</div></div>
      <label class="check"><input type="checkbox" id="stPwa"${p.pwa ? ' checked' : ''}><span>Make the exported forms installable as an app (PWA)</span></label>
      <label class="check"><input type="checkbox" id="stSite"${p.siteLook !== false ? ' checked' : ''}><span>Show the pages as a website (home page, website colors, no window frame)</span></label>
      <label class="check"><input type="checkbox" id="stMenu"${p.menuBar ? ' checked' : ''}><span>Show a menu bar on top of every page (project name and links to your pages)</span></label>
      <label class="check"><input type="checkbox" id="stScroll"${p.pageScroll ? ' checked' : ''}><span>Let pages scroll (off: each page stays fixed to the window; phones still scroll)</span></label>
      <label class="check"><input type="checkbox" id="stScale"${p.scalePages !== false ? ' checked' : ''}><span>Scale pages to fit the window (the whole page grows and shrinks with the window, text included)</span></label>
      <div class="field" style="margin-top:14px"><span class="lbl">Website colors</span>
        <div class="row" style="gap:16px;flex-wrap:wrap">
          ${[['stBg', 'Background color', p.siteBg, '#ffffff'], ['stFg', 'Text color', p.siteFg, '#1b1b1b']].map((c) => '<span class="row" style="gap:6px"><input type="color" id="' + c[0] + '" value="' + U.esc(c[2] || c[3]) + '" data-set="' + (c[2] ? '1' : '') + '" data-def="' + c[3] + '" style="width:40px;height:30px;padding:0;border:1px solid var(--line2);border-radius:4px;cursor:pointer"><label for="' + c[0] + '">' + c[1] + '</label><button type="button" class="btn sm ghost" data-a="colordef" data-for="' + c[0] + '">Default</button><span class="small muted" data-note="' + c[0] + '">' + (c[2] ? '' : '(default)') + '</span></span>').join('')}
        </div><div class="hint">For every page and the home page. Default uses the theme's own colors.</div></div>
      <div class="field" style="margin-top:14px"><span class="lbl">Brand color and font</span>
        <div class="row" style="gap:16px;flex-wrap:wrap;align-items:center">
          <span class="row" style="gap:6px"><input type="color" id="stBrand" value="${U.esc(p.brandColor || '#0067c0')}" data-set="${p.brandColor ? '1' : ''}" data-def="#0067c0" style="width:40px;height:30px;padding:0;border:1px solid var(--line2);border-radius:4px;cursor:pointer"><label for="stBrand">Main color</label><button type="button" class="btn sm ghost" data-a="colordef" data-for="stBrand">Default</button><span class="small muted" data-note="stBrand">${p.brandColor ? '' : '(default)'}</span></span>
          <span class="row" style="gap:6px"><label for="stFont">Font</label><select id="stFont" class="fld" style="max-width:200px">${WBGen.SITE_FONTS.map((x) => '<option value="' + U.esc(x) + '"' + ((p.siteFont || '') === x ? ' selected' : '') + '>' + U.esc(x || 'Default (Segoe UI)') + '</option>').join('')}</select></span>
        </div><div class="hint">Buttons, links, picked rows, page buttons, tabs and pop-ups use the main color. A button with its own BackColor keeps it. Inter, Roboto and the other web fonts load from Google Fonts.</div></div>
      <div class="field" style="margin-top:14px"><label class="lbl" for="stStart">Start page (what the site opens first)</label><select id="stStart" class="fld" style="max-width:320px"><option value="">Home page with a link to every page</option>${p.forms.map((f) => '<option value="' + U.esc(f.id) + '"' + (f.id === p.startPage ? ' selected' : '') + '>' + U.esc(f.title && f.title !== f.name ? f.title + ' (' + f.name + ')' : f.name) + '</option>').join('')}</select><div class="hint">Pick a page and index.html opens straight to it. That page shows only your own content: no menu bar or title.</div></div>
      <div class="field" style="margin-top:14px"><label class="lbl" for="stCur">Money sign for your app</label><input id="stCur" class="fld" style="max-width:140px" value="${U.esc(p.currency || '')}" placeholder="for example ₱, $ or €"><div class="hint">Used by reports and the POS template. Leave empty for none.</div></div>
      <h3 style="font-size:14px;margin:18px 0 6px">WebBasic look</h3>
      <div class="field"><label class="lbl" for="stTheme">Appearance</label><select id="stTheme" class="fld" style="max-width:240px">${[['light', 'Light'], ['dark', 'Dark'], ['auto', 'Match my device']].map((o) => '<option value="' + o[0] + '"' + (App.appTheme() === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('')}</select></div>
      <h3 style="font-size:14px;margin:18px 0 6px">GitHub sign-in</h3>
      <p class="small">${GH.signedIn() ? 'Signed in' + (GH.user ? ' as <b>' + U.esc(GH.user.login) + '</b>' : '') + '.' : 'Not signed in.'} ${GH.oauthReady() ? '"Continue with GitHub" uses Supabase Auth.' : '"Continue with GitHub" is not set up yet, so sign-in uses a token.'}</p>
      <div class="row"><button type="button" class="btn sm" data-a="auth">Set up "Continue with GitHub"</button>${p.repo ? '<a class="btn sm" href="#repo">Switch repo</a>' : ''}</div>
      <h3 style="font-size:14px;margin:18px 0 6px">This device</h3>
      <button type="button" class="btn sm" data-a="remove" style="color:var(--bad)">Remove this project from this device</button>
      <p class="hint">Files on GitHub are not touched.</p></div>`);
    node.addEventListener('input', (e) => { if (e.target.type === 'color') { e.target.dataset.set = '1'; const n = $('[data-note="' + e.target.id + '"]', node); if (n) n.textContent = ''; } });
    node.onclick = async (e) => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      if (b.dataset.a === 'colordef') { const i = $('#' + b.dataset.for, node); i.value = i.dataset.def; i.dataset.set = ''; $('[data-note="' + b.dataset.for + '"]', node).textContent = '(default)'; }
      if (b.dataset.a === 'auth') WBScreens.authSetup();
      if (b.dataset.a === 'remove') {
        if (!(await U.confirm('Remove project', 'Remove ' + p.name + ' from this device?' + (p.repo ? ' It stays on GitHub.' : ' It is not on GitHub, so download a zip first if you want to keep it.'), 'Remove', true))) return;
        await Store.removeProject(Store.key);
        Store.project = null; U.pref.del('lastProject');
        document.querySelectorAll('.modal-back').forEach((m) => m.remove());
        App.go('#signin');
      }
    };
    const res = await U.dialog({ title: 'Settings', node, width: 520, buttons: [{ label: 'Cancel', value: null }, { label: 'Save', primary: true, value: (b) => ({ name: $('#stName', b).value.trim(), folder: $('#stFolder', b).value.trim(), pwa: $('#stPwa', b).checked, site: $('#stSite', b).checked, menu: $('#stMenu', b).checked, start: $('#stStart', b).value, scroll: $('#stScroll', b).checked, scale: $('#stScale', b).checked, bg: $('#stBg', b).dataset.set ? $('#stBg', b).value : '', fg: $('#stFg', b).dataset.set ? $('#stFg', b).value : '', brand: $('#stBrand', b).dataset.set ? $('#stBrand', b).value : '', font: $('#stFont', b).value, currency: $('#stCur', b).value.trim(), theme: $('#stTheme', b).value }) }] });
    if (!res || !Store.project) return;
    p.name = res.name || p.name;
    p.formsFolder = res.folder;
    p.pwa = res.pwa;
    p.siteLook = res.site;
    p.menuBar = res.menu;
    p.startPage = res.start;
    p.pageScroll = res.scroll;
    p.scalePages = res.scale;
    p.siteBg = res.bg;
    p.siteFg = res.fg;
    p.brandColor = res.brand;
    p.siteFont = WBGen.SITE_FONTS.indexOf(res.font) >= 0 ? res.font : '';
    p.currency = res.currency.slice(0, 6);
    App.setAppTheme(res.theme);
    await Store.saveNow();
    App.route();
  };

  /* ---------- install (PWA) ---------- */
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); App.installPrompt = e; const l = document.getElementById('installLink'); if (l) l.classList.remove('hidden'); });
  App.install = async function () {
    if (!App.installPrompt) { U.toast('Use your browser menu: Install app / Add to Home Screen.'); return; }
    App.installPrompt.prompt();
    await App.installPrompt.userChoice;
    App.installPrompt = null;
  };

  /* ---------- dark mode for WebBasic itself: light, dark, or match the device ---------- */
  App.appTheme = () => U.pref.get('appTheme', 'light');
  App.applyAppTheme = function () {
    const t = App.appTheme();
    const dark = t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme');
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.setAttribute('content', dark ? '#1b1b1f' : '#0067c0');
  };
  App.setAppTheme = function (t) { U.pref.set('appTheme', t); App.applyAppTheme(); };
  if (window.matchMedia) { try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (App.appTheme() === 'auto') App.applyAppTheme(); }); } catch (e) { /* old browser */ } }

  /* ---------- start ---------- */
  async function boot() {
    try {
      if (await GH.oauthFinish()) { try { await GH.me(); } catch (e) { /* ignore */ } }
    } catch (e) { U.toast(e.message, 'bad'); }
    if (GH.signedIn() && !GH.user) { GH.me().catch(() => {}); }
    const last = U.pref.get('lastProject', '');
    if (last) await Store.open(last);
    if (!location.hash && Store.project) location.hash = '#dashboard';
    window.addEventListener('hashchange', App.route);
    await App.route();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }
  window.addEventListener('error', (e) => { if (e && e.message && !/ResizeObserver/.test(e.message)) console.error(e.error || e.message); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
