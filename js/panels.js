/* WebBasic - editor side panels: toolbox, files, images, data, properties, events, code */
(function () {
  'use strict';
  const C = window.WBControls;
  const Ed = window.WBEditor;
  const $ = U.$, $$ = U.$$;
  const Panels = {};
  window.WBPanels = Panels;

  /* =============== LEFT =============== */
  const wide = () => window.innerWidth >= 900;

  Ed.renderLeft = function () {
    const L = Ed.el.left;
    if (wide() && Ed.layout && Ed.layout.leftMini) {
      L.innerHTML = '<button type="button" class="icon-btn panel-btn" data-min="left" aria-label="Restore the toolbox" title="Restore the toolbox (Ctrl+Alt+1)">&#187;</button><div class="mini-tools" aria-label="Toolbox">' +
        Object.keys(C.TYPES).map((t) => '<button type="button" class="tool mini" data-type="' + t + '" aria-label="' + t + '" title="' + t + ': drag onto the form" aria-pressed="' + (Ed.placing === t) + '">' + Ed.icon(t) + '</button>').join('') + '</div>';
      $$('.tool', L).forEach(Ed.bindTool);
      $('[data-min]', L).onclick = () => Ed.togglePanel('left', true);
      return;
    }
    const tabs = [['tools', 'Tools'], ['files', 'Files'], ['images', 'Images'], ['data', 'Data']];
    L.innerHTML = '<div class="tabs" role="tablist">' + tabs.map((t) => '<button type="button" role="tab" data-t="' + t[0] + '" aria-selected="' + (Ed.leftTab === t[0]) + '">' + t[1] + '</button>').join('') + '<button type="button" class="icon-btn panel-btn only-wide" data-min="left" aria-label="Minimize the toolbox" title="Minimize the toolbox (Ctrl+Alt+1)">&#171;</button></div><div class="side-body"></div>';
    $('.tabs', L).onclick = (e) => {
      if (e.target.closest('[data-min]')) { Ed.togglePanel('left', false); return; }
      const b = e.target.closest('[data-t]'); if (b) { Ed.leftTab = b.dataset.t; Ed.renderLeft(); }
    };
    const body = $('.side-body', L);
    if (Ed.leftTab === 'tools') toolsPanel(body);
    else if (Ed.leftTab === 'files') filesPanel(body);
    else if (Ed.leftTab === 'images') imagesPanel(body);
    else Panels.dbEditor(body, () => { Ed.renderCodeSoon(); Ed.renderStatus(); Ed.renderTop(); }, true);
  };

  /* Toolbox > Shared parts: panels with a Shared part name, ready to put on any page */
  function partsHtml() {
    const list = Ed.partList ? Ed.partList() : [];
    const shut = U.pref.get('toolsClosed', []).indexOf('Shared parts') >= 0;
    return '<details class="tool-sec" data-g="Shared parts"' + (shut ? '' : ' open') + '><summary class="tool-group">Shared parts <span class="n">' + list.length + '</span></summary>' +
      list.map((it) => '<button type="button" class="tool" data-type="Panel" data-part="' + U.esc(it.name) + '" data-find="' + U.esc((it.name + ' shared part panel').toLowerCase()) + '" title="' + U.esc('Shared part ' + it.name + ': drag onto the page, or click to add it. Changes copy to every page that has it') + '">' + Ed.icon('Panel') + '<span>' + U.esc(it.name) + '</span></button>').join('') +
      (list.length ? '' : '<p class="hint" style="margin:4px 8px 8px">Select a panel and give it a <b>Shared part name</b> (Properties), like Header. It shows here, ready to put on any page.</p>') + '</details>';
  }

  function toolsPanel(body) {
    const groups = {};
    Object.keys(C.TYPES).forEach((t) => { (groups[C.TYPES[t].group] = groups[C.TYPES[t].group] || []).push(t); });
    /* div: also in Common, so the plain box is easy to find */
    if (groups.Common && C.TYPES.Tag_div && groups.Common.indexOf('Tag_div') < 0) groups.Common.push('Tag_div');
    const shut = U.pref.get('toolsClosed', ['HTML page', 'HTML layout', 'HTML text', 'HTML lists and tables', 'HTML forms', 'HTML media']);
    const toolBtn = (t) => {
      const d = C.TYPES[t];
      const name = d.label || t;
      const tip = (d.tip ? d.tip + '. ' : '') + (d.page ? 'Opens the page settings' : 'Drag onto the form, or tap then tap the form');
      return '<button type="button" class="tool' + (d.label ? ' tag-tool' : '') + '" data-type="' + t + '" data-find="' + U.esc((name + ' ' + (d.tip || '') + ' ' + d.group).toLowerCase()) + '" aria-pressed="' + (Ed.placing === t) + '" title="' + U.esc(tip) + '">' + Ed.icon(t) + '<span>' + U.esc(name) + '</span></button>';
    };
    body.innerHTML = '<div class="tool-find"><label class="sr" for="toolFind">Find a tool</label><input id="toolFind" type="search" placeholder="Find a tool, like table or <h1>" autocomplete="off"></div>' +
      Object.keys(groups).map((g) => '<details class="tool-sec" data-g="' + U.esc(g) + '"' + (shut.indexOf(g) >= 0 ? '' : ' open') + '><summary class="tool-group">' + U.esc(g) + ' <span class="n">' + groups[g].length + '</span></summary>' +
        groups[g].map(toolBtn).join('') + '</details>').join('') +
      partsHtml() +
      '<p class="tool-none hint" hidden style="margin:8px">No tool matches.</p>' +
      '<p class="hint" style="margin:12px 8px">Drag a control onto the form. On a phone: tap a control, then tap the form. Press Enter on a control here to add it.</p>';
    $$('.tool', body).forEach((b) => {
      if (b.dataset.part) { Ed.bindTool(b); return; }
      const d = C.TYPES[b.dataset.type];
      if (d.page) b.addEventListener('click', () => Ed.pageTag(d.page));
      else if (d.special === 'br') b.addEventListener('click', () => Ed.lineBreak());
      else Ed.bindTool(b);
    });
    $$('.tool-sec', body).forEach((sec) => sec.addEventListener('toggle', () => {
      if ($('#toolFind', body).value) return;
      const closed = $$('.tool-sec', body).filter((x) => !x.open).map((x) => x.dataset.g);
      U.pref.set('toolsClosed', closed);
    }));
    const find = $('#toolFind', body);
    find.addEventListener('input', () => {
      const q = find.value.trim().toLowerCase().replace(/^<|>$/g, '');
      let any = false;
      $$('.tool-sec', body).forEach((sec) => {
        let hit = 0;
        $$('.tool', sec).forEach((b) => { const ok = !q || b.dataset.find.indexOf(q) >= 0; b.hidden = !ok; if (ok) hit++; });
        sec.hidden = q && !hit;
        if (q) sec.open = hit > 0; else sec.open = U.pref.get('toolsClosed', shut).indexOf(sec.dataset.g) < 0;
        if (hit) any = true;
      });
      $('.tool-none', body).hidden = any;
    });
  }

  function filesPanel(body) {
    const p = Store.project;
    const files = WBGen.files(p, { includeEnv: WBGen.isPhpDb(p) });
    const groups = {};
    files.forEach((f) => { const i = f.path.lastIndexOf('/'); const d = i < 0 ? '' : f.path.slice(0, i + 1); (groups[d] = groups[d] || []).push(f); });
    const changes = p.repo ? Sync.changes(p) : null;
    body.innerHTML = `<div class="row" style="padding:4px"><button type="button" class="btn sm" data-a="zip">Download zip</button>${p.repo ? '<button type="button" class="btn sm primary" data-a="push">Save to GitHub</button><button type="button" class="btn sm" data-a="history">History</button>' : ''}</div>
      ${changes ? '<p class="hint" style="margin:4px 8px">' + (changes.changed.length + changes.deletes.length ? (changes.changed.length + changes.deletes.length) + ' file(s) not on GitHub yet' : 'Everything is on GitHub') + '</p>' : ''}
      <div class="file-dir">${U.esc(p.repo ? p.repo.name : p.name)}/</div>` +
      Object.keys(groups).sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b))).map((d) =>
        (d ? '<div class="file-dir" style="padding-left:14px">' + U.esc(d) + '</div>' : '') +
        groups[d].map((f) => {
          const name = f.path.slice(d.length);
          const ext = (name.split('.').pop() || '').toLowerCase();
          const changed = changes && changes.changed.some((x) => x.path === f.path);
          const local = f.path === '.env';
          return '<button type="button" class="file-row" data-path="' + U.esc(f.path) + '" style="padding-left:' + (d ? 26 : 14) + 'px"><span class="ext ' + ext + '">' + U.esc(ext.slice(0, 4)) + '</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis">' + U.esc(name) + '</span>' +
            (local ? '<span class="chip bad" title="Only in the zip, never pushed">private</span>' : changed ? '<span class="chip warn">new</span>' : '') + '</button>';
        }).join('')).join('') +
      '<p class="hint" style="margin:10px 8px">Every form gets its own .html, .css and .js. .env stays private: it is in the zip, never on GitHub.</p>';
    body.onclick = (e) => {
      const a = e.target.closest('[data-a]');
      if (a && a.dataset.a === 'zip') App.exportZip();
      if (a && a.dataset.a === 'push') App.pushDialog();
      if (a && a.dataset.a === 'history') App.history();
      const r = e.target.closest('[data-path]');
      if (r) Panels.viewFile(files.find((f) => f.path === r.dataset.path));
    };
  }

  Panels.viewFile = function (f) {
    if (!f) return;
    if (f.encoding === 'base64') {
      const img = (Store.project.images || []).find((i) => 'images/' + i.name === f.path);
      U.dialog({ title: f.path, html: img ? '<img alt="" src="' + img.dataUrl + '" style="max-width:100%;display:block;margin:auto">' : '<p>Binary file</p>', width: 560 });
      return;
    }
    const node = U.el('<div><pre class="code-view"></pre></div>');
    node.querySelector('pre').textContent = f.content;
    U.dialog({ title: f.path, node, width: 860, buttons: [{ label: 'Copy', onClick: () => { U.copyText(f.content); return false; } }, { label: 'Close', primary: true, value: true }] });
  };

  /* ---------- images ---------- */
  function usage(name) {
    let n = 0;
    Store.project.forms.forEach((f) => f.controls.forEach((c) => { if (c.type === 'PictureBox' && c.props.image === name) n++; }));
    return n;
  }

  function imagesPanel(body) {
    const p = Store.project;
    body.innerHTML = `<label class="btn sm" style="width:100%;border-style:dashed;cursor:pointer">Upload image<input type="file" accept="image/*" multiple class="sr"></label>
      <div class="img-grid">${(p.images || []).map((img) => {
        const n = usage(img.name);
        return '<div class="img-card" data-name="' + U.esc(img.name) + '"><div class="thumb" style="background-image:url(\'' + img.dataUrl + '\')" role="img" aria-label="' + U.esc(img.name) + '"></div><div class="meta"><b title="' + U.esc(img.name) + '">' + U.esc(img.name) + '</b>' + U.bytes(img.bytes || 0) + ' · ' + (n ? 'used ' + n + 'x' : '<span style="color:var(--bad)">not used</span>') + '</div><div class="acts"><button type="button" data-a="use">Use</button><button type="button" data-a="del">Delete</button></div></div>';
      }).join('')}</div>
      ${(p.images || []).length ? '' : '<p class="hint" style="margin:10px 4px">No images yet.</p>'}
      <p class="hint" style="margin:10px 4px">Big photos are shrunk to 1600 px and saved as WebP. "Use" puts the image in the selected PictureBox, or adds a new one.</p>`;
    $('input[type=file]', body).onchange = async (e) => {
      const files = Array.from(e.target.files || []);
      for (const file of files) {
        try { await Panels.addImage(file); } catch (err) { U.toast(err.message, 'bad'); }
      }
      Ed.renderLeft();
    };
    body.onclick = async (e) => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const name = b.closest('[data-name]').dataset.name;
      if (b.dataset.a === 'use') Panels.useImage(name);
      if (b.dataset.a === 'del') {
        const n = usage(name);
        if (n && !(await U.confirm('Delete image', name + ' is used by ' + n + ' PictureBox' + (n > 1 ? 'es' : '') + '. Delete it anyway?', 'Delete', true))) return;
        Ed.change(() => {
          p.images = p.images.filter((i) => i.name !== name);
          p.forms.forEach((f) => f.controls.forEach((c) => { if (c.type === 'PictureBox' && c.props.image === name) c.props.image = ''; }));
        });
        Ed.renderLeft();
      }
    };
  }

  Panels.useImage = function (name) {
    const pic = Ed.selected().find((c) => c.type === 'PictureBox');
    if (pic) { Ed.change(() => { pic.props.image = name; if (!pic.props.alt) pic.props.alt = name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '); }); }
    else Ed.addControl('PictureBox', 16, 16, { image: name, alt: name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ') });
    Ed.renderLeft();
  };

  Panels.addImage = function (file) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error(file.name + ' is not an image.'));
      const p = Store.project;
      const base = (file.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'image').slice(0, 40);
      const unique = (ext) => { let n = base + '.' + ext, i = 1; while (p.images.some((x) => x.name === n)) n = base + '-' + (++i) + '.' + ext; return n; };
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read ' + file.name));
      reader.onload = () => {
        const src = reader.result;
        if (/svg|gif/.test(file.type)) {
          const ext = file.type.indexOf('svg') >= 0 ? 'svg' : 'gif';
          finish({ name: unique(ext), dataUrl: src, bytes: file.size });
          return;
        }
        const img = new Image();
        img.onerror = () => reject(new Error('Could not open ' + file.name));
        img.onload = () => {
          const max = 1600;
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const cv = document.createElement('canvas');
          cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          let url = cv.toDataURL('image/webp', 0.85);
          let ext = 'webp';
          if (url.indexOf('data:image/webp') !== 0) {
            if (file.type === 'image/png') { url = cv.toDataURL('image/png'); ext = 'png'; } else { url = cv.toDataURL('image/jpeg', 0.85); ext = 'jpg'; }
          }
          const bytes = Math.round((url.length - url.indexOf(',') - 1) * 0.75);
          finish({ name: unique(ext), dataUrl: url, bytes });
        };
        img.src = src;
      };
      function finish(rec) {
        rec.id = U.uid();
        if (rec.bytes > 4 * 1024 * 1024) return reject(new Error(file.name + ' is too big (over 4 MB) even after shrinking.'));
        p.images.push(rec);
        Store.log('Added image ' + rec.name);
        Store.save();
        resolve(rec);
      }
      reader.readAsDataURL(file);
    });
  };

  /* ---------- database settings (also used by the dashboard) ---------- */
  const PROVIDERS = [
    ['none', 'Browser only', 'No database yet. Saves stay in the browser. Good for testing.'],
    ['supabase', 'Supabase', 'PostgreSQL in the cloud. Works from the browser and GitHub Pages.'],
    ['firebase', 'Firebase', 'Firestore in the cloud. Works from the browser and GitHub Pages.'],
    ['mariadb', 'MariaDB', 'MySQL compatible. Uses generated PHP on any PHP host.'],
    ['xampp', 'XAMPP MySQL', 'MySQL on your PC with XAMPP. Uses generated PHP on localhost.']
  ];
  Panels.dbEditor = function (body, onChange, compact) {
    const p = Store.project;
    const d = p.db;
    const t = WBGen.tables(p);
    const tnames = Object.keys(t);
    const fld = (id, label, val, hint, type) => '<div class="field"><label class="lbl" for="' + id + '">' + label + '</label><input class="fld" id="' + id + '" type="' + (type || 'text') + '" value="' + U.esc(val || '') + '" autocomplete="off" spellcheck="false">' + (hint ? '<div class="hint">' + hint + '</div>' : '') + '</div>';
    let settings = '';
    if (d.provider === 'supabase') settings = fld('dbSbUrl', 'Project URL', d.supabaseUrl, 'Supabase > Project Settings > API') + fld('dbSbKey', 'Publishable (anon) key', d.supabaseKey, 'Safe in the browser when Row Level Security is on. Never paste the service_role key.');
    if (d.provider === 'firebase') settings = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'appId'].map((k) => fld('dbFb_' + k, k, d.firebase[k])).join('') + '<div class="hint" style="margin:-6px 0 12px">Firebase console > Project settings > Your apps > Web app config.</div>';
    if (d.provider === 'mariadb' || d.provider === 'xampp') {
      settings = '<div class="grid2">' + fld('dbHost', 'Host', d.mysql.host) + fld('dbPort', 'Port', d.mysql.port) + '</div>' + fld('dbName', 'Database name', d.mysql.name) + fld('dbUser', 'User', d.mysql.user, 'The password is never stored here. Type it in the .env file on your server.') +
        '<fieldset style="border:0;padding:0;margin:0 0 12px"><legend class="lbl">How forms talk to the database</legend>' +
        '<label class="radio-card" style="margin-bottom:6px"><input type="radio" name="dbMode" value="js"' + (p.exportMode !== 'php' ? ' checked' : '') + '><span><b>JS + API</b><br><span class="small muted">form.html + form.js call api/crud.php. No page reloads.</span></span></label>' +
        '<label class="radio-card"><input type="radio" name="dbMode" value="php"' + (p.exportMode === 'php' ? ' checked' : '') + '><span><b>Native PHP</b><br><span class="small muted">One form.php page that posts to itself. Works without JavaScript.</span></span></label></fieldset>';
    }
    body.innerHTML = (compact ? '<div class="tool-group" style="margin:4px 2px 8px">Database for this project</div>' : '') +
      PROVIDERS.map((x) => '<button type="button" class="db-card" data-p="' + x[0] + '" aria-pressed="' + (d.provider === x[0]) + '"><b>' + x[1] + '</b>' + (d.provider === x[0] ? ' <span class="chip ok" style="display:inline-flex">In use</span>' : '') + '<span>' + x[2] + '</span></button>').join('') +
      '<div style="margin-top:12px">' + settings + '</div>' +
      '<div class="tool-group" style="margin:12px 2px 6px">Tables from DataField</div>' +
      (tnames.length ? tnames.map((n) => '<div class="small" style="padding:4px 2px"><b>' + U.esc(n) + '</b>: ' + U.esc(Object.keys(t[n].columns).join(', ') || '(no columns yet)') + '</div>').join('') : '<p class="hint" style="margin:0 2px">Set DataField on a control, for example <code>customers.name</code>, and the table appears here.</p>') +
      (tnames.length && d.provider !== 'none' ? '<button type="button" class="btn sm" data-a="sql" style="margin-top:8px">' + (d.provider === 'firebase' ? 'Show security rules' : 'Show table SQL') + '</button>' : '') +
      '<div class="tool-group" style="margin:16px 2px 6px">Sign-in for your app</div>' +
      '<p class="hint" style="margin:0 2px 8px">' + ({ supabase: 'Uses Supabase Auth (email and password).', firebase: 'Uses Firebase Auth (email and password). Roles come from users/{uid}.role in Firestore.', mariadb: 'Uses PHP sessions and a users table. The first account becomes admin.', xampp: 'Uses PHP sessions and a users table. The first account becomes admin.', none: 'Browser only: any email and password works, for testing.' }[d.provider] || '') + '</p>' +
      '<div class="field"><label class="lbl" for="auLogin">Login form</label><select class="fld" id="auLogin">' + p.forms.map((f) => '<option' + (f.name === p.auth.loginForm ? ' selected' : '') + '>' + U.esc(f.name) + '</option>').join('') + (p.forms.some((f) => f.name === p.auth.loginForm) ? '' : '<option selected>' + U.esc(p.auth.loginForm) + ' (not made yet)</option>') + '</select></div>' +
      '<label class="check"><input type="checkbox" id="auSignUp"' + (p.auth.allowSignUp ? ' checked' : '') + '><span>Let people create their own account</span></label>' +
      (WBGen.isPhpDb(p) ? '<label class="check"><input type="checkbox" id="auProtect"' + (p.auth.protectApi ? ' checked' : '') + '><span>Only signed-in people can use the database API</span></label>' : '') +
      (p.forms.some((f) => f.name === p.auth.loginForm) ? '' : '<button type="button" class="btn sm primary" data-a="addlogin" style="margin-top:6px">Add a Login form</button>') +
      '<p class="hint" style="margin:8px 2px 0">To protect a form: select the form, then turn on <b>Requires sign-in</b> in its properties.</p>';
    body.onclick = (e) => {
      const b = e.target.closest('[data-p]');
      if (b) { d.provider = b.dataset.p; Store.log('Database set to ' + b.querySelector('b').textContent); Store.save(); Panels.dbEditor(body, onChange, compact); onChange && onChange(); return; }
      if (e.target.closest('[data-a="addlogin"]')) {
        const name = Store.project.forms.some((f) => f.name === p.auth.loginForm) ? Store.uniqueFormName('LoginForm') : p.auth.loginForm;
        const f = Store.addForm(name, 'login');
        p.auth.loginForm = f.name;
        Store.save();
        if (window.WBEditor && WBEditor.active) WBEditor.openForm(f.id); else App.go('#editor/' + f.id);
        return;
      }
      const a = e.target.closest('[data-a="sql"]');
      if (a) {
        const content = d.provider === 'supabase' ? WBGen.schemaSupabase(p) : d.provider === 'firebase' ? WBGen.firestoreRules(p) : WBGen.schemaMysql(p);
        Panels.viewFile({ path: d.provider === 'supabase' ? 'schema-supabase.sql' : d.provider === 'firebase' ? 'firestore.rules' : 'schema.sql', content });
      }
    };
    body.oninput = (e) => {
      const id = e.target.id;
      if (id === 'dbSbUrl') d.supabaseUrl = e.target.value.trim();
      else if (id === 'dbSbKey') {
        d.supabaseKey = e.target.value.trim();
        if (/service_role/i.test(d.supabaseKey) || /^sb_secret_/.test(d.supabaseKey)) U.toast('That looks like a secret key. Use the publishable (anon) key instead.', 'bad');
      }
      else if (id.indexOf('dbFb_') === 0) d.firebase[id.slice(5)] = e.target.value.trim();
      else if (id === 'dbHost') d.mysql.host = e.target.value.trim();
      else if (id === 'dbPort') d.mysql.port = e.target.value.trim();
      else if (id === 'dbName') d.mysql.name = e.target.value.trim();
      else if (id === 'dbUser') d.mysql.user = e.target.value.trim();
      else if (id === 'auLogin') p.auth.loginForm = e.target.value.replace(/ \(not made yet\)$/, '');
      else if (id === 'auSignUp') p.auth.allowSignUp = e.target.checked;
      else if (id === 'auProtect') p.auth.protectApi = e.target.checked;
      else if (e.target.name === 'dbMode') { p.exportMode = e.target.value; Store.log('Export mode set to ' + (p.exportMode === 'php' ? 'Native PHP' : 'JS + API')); }
      Store.save();
      onChange && onChange();
    };
  };

  /* =============== RIGHT: properties & events =============== */
  Ed.renderRight = function () {
    const R = Ed.el.right;
    /* Remember where the list was scrolled and which field had focus, so a redraw does not jump to the top */
    const oldBody = R.querySelector('.side-body');
    const keepScroll = oldBody ? oldBody.scrollTop : 0;
    const act = document.activeElement;
    const keepFocus = act && R.contains(act) && act.id ? act.id : null;
    Ed._rightRestore = () => {
      const nb = R.querySelector('.side-body');
      if (nb && keepScroll) nb.scrollTop = keepScroll;
      if (keepFocus) { const el = document.getElementById(keepFocus); if (el && R.contains(el)) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } } }
    };
    renderRightInner();
    Ed._rightRestore();
  };

  function renderRightInner() {
    const R = Ed.el.right;
    const f = Ed.form;
    const sel = Ed.selected();
    const prim = sel[0];
    if (wide() && Ed.layout && Ed.layout.rightMini) {
      R.innerHTML = '<button type="button" class="icon-btn panel-btn" data-min="right" aria-label="Restore properties" title="Restore properties (Ctrl+Alt+2)">&#171;</button><button type="button" class="mini-label" data-min="right">Properties: ' + U.esc(prim ? (sel.length > 1 ? sel.length + ' selected' : prim.name) : f.name) + '</button>';
      R.onclick = (e) => { if (e.target.closest('[data-min]')) Ed.togglePanel('right', true); };
      return;
    }
    R.onclick = null;
    const opts = '<option value="">' + U.esc(f.name) + ' (Form)</option>' + f.controls.slice().sort((a, b) => a.name.localeCompare(b.name)).map((c) => '<option value="' + c.id + '"' + (prim && prim.id === c.id && sel.length === 1 ? ' selected' : '') + '>' + U.esc(c.name) + ' — ' + U.esc(C.TYPES[c.type] && C.TYPES[c.type].label || c.type) + '</option>').join('') + (sel.length > 1 ? '<option selected disabled>' + sel.length + ' controls selected</option>' : '');
    R.innerHTML = `<div class="tabs" role="tablist"><button type="button" role="tab" data-t="props" aria-selected="${Ed.rightTab === 'props'}">Properties</button><button type="button" role="tab" data-t="events" aria-selected="${Ed.rightTab === 'events'}">Events</button><button type="button" class="icon-btn ed-only-small" data-a="close" aria-label="Close" style="margin-left:auto">&#10005;</button><button type="button" class="icon-btn panel-btn only-wide" data-a="min" aria-label="Minimize properties" title="Minimize properties (Ctrl+Alt+2)">&#187;</button></div>
      <div class="prop-target"><label class="sr" for="propTarget">Selected object</label><select id="propTarget">${opts}</select></div>
      <div class="side-body" style="padding:0"></div>
      <div class="prop-foot"></div>`;
    $('.tabs', R).onclick = (e) => {
      const b = e.target.closest('[data-t]');
      if (b) { Ed.rightTab = b.dataset.t; Ed.renderRight(); }
      if (e.target.closest('[data-a="close"]')) R.classList.remove('open');
      if (e.target.closest('[data-a="min"]')) Ed.togglePanel('right', false);
    };
    $('#propTarget', R).onchange = (e) => Ed.select(e.target.value ? [e.target.value] : []);
    const body = $('.side-body', R);
    const foot = $('.prop-foot', R);
    if (Ed.rightTab === 'events') { eventsGrid(body, prim, sel); foot.textContent = 'Double-click a control, or press Add, to write its code.'; return; }
    if (sel.length) body.appendChild(alignBar(sel));
    const grid = U.el('<div class="pgrid"></div>');
    body.appendChild(grid);
    if (!prim) formGrid(grid);
    else controlGrid(grid, sel);
    foot.textContent = prim && prim.props.dataField ? 'Bound to ' + prim.props.dataField : prim ? 'Changes show on the form right away.' : 'Nothing selected: these are the form\'s properties.';
  }

  function alignBar(sel) {
    const bar = U.el('<div class="align-bar" role="toolbar" aria-label="Arrange"></div>');
    const b = (a, l, t) => '<button type="button" class="btn" data-al="' + a + '" title="' + t + '">' + l + '</button>';
    bar.innerHTML = (sel.length > 1 ? b('left', 'Left', 'Align lefts') + b('center', 'Center', 'Align centers') + b('right', 'Right', 'Align rights') + b('top', 'Top', 'Align tops') + b('middle', 'Middle', 'Align middles') + b('bottom', 'Bottom', 'Align bottoms') + b('width', 'Same width', 'Same width') + b('height', 'Same height', 'Same height') : '') +
      b('hcenter', 'Center in form', 'Center horizontally in the form') + b('front', 'Front', 'Bring to front (Ctrl+Shift+])') + b('back', 'Back', 'Send to back (Ctrl+Shift+[)') + b('dup', 'Duplicate', 'Ctrl+D') + b('del', 'Delete', 'Delete');
    bar.onclick = (e) => {
      const t = e.target.closest('[data-al]');
      if (!t) return;
      const a = t.dataset.al;
      if (a === 'front' || a === 'back') Ed.zOrder(a);
      else if (a === 'dup') Ed.duplicate();
      else if (a === 'del') Ed.deleteSelected();
      else Ed.align(a);
    };
    return bar;
  }

  function editorFor(def, value, id) {
    const v = value == null ? '' : value;
    switch (def.type) {
      case 'bool': return '<input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + '>';
      case 'number': return '<input type="number" id="' + id + '" value="' + U.esc(v) + '"' + (def.min != null ? ' min="' + def.min + '"' : '') + (def.max != null ? ' max="' + def.max + '"' : '') + '>';
      case 'range': return '<input type="range" id="' + id + '" min="' + def.min + '" max="' + def.max + '" step="' + (def.step || 1) + '" value="' + U.esc(v === '' ? 100 : v) + '"><span class="small" style="width:38px;text-align:right">' + U.esc(v === '' ? 100 : v) + '%</span>';
      case 'color': return '<input type="color" id="' + id + '_c" value="' + (/^#[0-9a-f]{6}$/i.test(v) ? v : '#ffffff') + '" aria-label="' + def.label + ' picker"><input type="text" id="' + id + '" value="' + U.esc(v) + '" placeholder="default">';
      case 'select': return '<select id="' + id + '">' + def.options.map((o) => {
        const ov = Array.isArray(o) ? o[0] : o, ol = Array.isArray(o) ? o[1] : (o || '(default)');
        return '<option value="' + U.esc(ov) + '"' + (String(ov) === String(v) ? ' selected' : '') + '>' + U.esc(ol) + '</option>';
      }).join('') + '</select>';
      case 'list': return '<textarea id="' + id + '" rows="3">' + U.esc((Array.isArray(v) ? v : []).join('\n')) + '</textarea>';
      case 'columns':
      case 'cells': return '<div style="display:flex;flex-direction:column;gap:4px;width:100%;align-items:flex-start"><span class="small" style="line-height:1.4">' + U.esc(WBColEditor.summary(def.type, v, Ed.primary())) + '</span><button type="button" class="btn sm" id="' + id + '">' + (def.type === 'columns' ? 'Edit columns…' : 'Edit rows and columns…') + '</button></div>';
      case 'piclist': return '<div style="display:flex;flex-direction:column;gap:4px;width:100%"><textarea id="' + id + '" rows="4">' + U.esc((Array.isArray(v) ? v : []).join('\n')) + '</textarea><select id="' + id + '_add" aria-label="Add a picture"><option value="">Add a picture…</option>' + (Store.project.images || []).map((i) => '<option>' + U.esc(i.name) + '</option>').join('') + '<option value="__upload">Upload…</option></select></div>';
      case 'textarea': return '<textarea id="' + id + '" rows="4">' + U.esc(v) + '</textarea>';
      case 'anchor': {
        const a = String(v || '');
        return '<span id="' + id + '" class="anchor-ed" role="group" aria-label="Anchor">' + ['Top', 'Left', 'Right', 'Bottom'].map((n) =>
          '<label title="Stick to the ' + n.toLowerCase() + ' edge"><input type="checkbox" value="' + n + '"' + (a.indexOf(n) >= 0 ? ' checked' : '') + '>' + n[0] + '</label>').join('') + '</span>';
      }
      case 'image': return '<select id="' + id + '"><option value="">(none)</option>' + (Store.project.images || []).map((i) => '<option' + (i.name === v ? ' selected' : '') + '>' + U.esc(i.name) + '</option>').join('') + '<option value="__upload">Upload…</option></select>';
      default: return '<input type="text" id="' + id + '" value="' + U.esc(v) + '"' + (def.hint ? ' placeholder="' + U.esc(def.hint) + '"' : '') + ' spellcheck="false">';
    }
  }

  function readValue(def, el, old) {
    if (def.type === 'bool') return el.checked;
    if (def.type === 'number' || def.type === 'range') { const n = parseFloat(el.value); return isNaN(n) ? old : n; }
    if (def.type === 'list' || def.type === 'piclist') return el.value.split('\n').map((s) => s.trim()).filter((s) => s !== '');
    if (def.type === 'anchor') { const on = $$('input:checked', el).map((x) => x.value); return on.length ? on.join(', ') : 'None'; }
    return el.value;
  }

  function rowsHtml(defs, get, prefix) {
    let g = '';
    return defs.map((d, i) => {
      const head = d.group !== g ? '<div class="g">' + (g = d.group) + '</div>' : '';
      const id = prefix + i;
      return head + '<div class="r" data-key="' + U.esc(d.key) + '"><label for="' + id + '" title="' + U.esc(d.label) + '">' + U.esc(d.label) + '</label><div>' + editorFor(d, get(d), id) + '</div></div>';
    }).join('');
  }

  /* live(d, value): fast preview while a color is being dragged; commit(d): once when it is let go */
  function bindRows(grid, defs, prefix, apply, live, commit) {
    defs.forEach((d, i) => {
      const el = $('#' + prefix + i, grid);
      if (!el) return;
      if (d.type === 'columns' || d.type === 'cells') { el.addEventListener('click', () => WBColEditor[d.type](Ed.primary())); return; }
      const ev = (d.type === 'text' || d.type === 'list' || d.type === 'piclist' || d.type === 'textarea' || d.type === 'name' || d.type === 'color') ? 'change' : 'input';
      el.addEventListener(ev, () => {
        if (d.type === 'image' && el.value === '__upload') {
          const inp = U.el('<input type="file" accept="image/*" class="sr">');
          document.body.appendChild(inp);
          inp.onchange = async () => {
            const file = inp.files[0];
            inp.remove();
            if (!file) { Ed.renderRight(); return; }
            try { const rec = await Panels.addImage(file); apply(d, rec.name); } catch (err) { U.toast(err.message, 'bad'); Ed.renderRight(); }
          };
          inp.click();
          return;
        }
        apply(d, el.value === undefined ? null : el, el);
      });
      if (d.type === 'range') {
        el.addEventListener('pointerdown', () => Store.checkpoint(Ed.form));
        el.addEventListener('keydown', () => Store.checkpoint(Ed.form));
        el.addEventListener('change', () => Ed.renderCodeSoon());
      }
      const addPic = $('#' + prefix + i + '_add', grid);
      if (addPic) addPic.addEventListener('change', () => {
        const put = (name) => { el.value = (el.value.replace(/\s+$/, '') ? el.value.replace(/\s+$/, '') + '\n' : '') + name; el.dispatchEvent(new Event('change')); };
        if (addPic.value === '__upload') {
          const inp = U.el('<input type="file" accept="image/*" multiple class="sr">');
          document.body.appendChild(inp);
          inp.onchange = async () => {
            const files = Array.prototype.slice.call(inp.files || []);
            inp.remove();
            const names = [];
            for (const file of files) { try { names.push((await Panels.addImage(file)).name); } catch (err) { U.toast(err.message, 'bad'); } }
            if (names.length) put(names.join('\n')); else Ed.renderRight();
          };
          inp.click();
          return;
        }
        if (addPic.value) put(addPic.value);
      });
      const pick = $('#' + prefix + i + '_c', grid);
      if (pick) {
        /* Dragging in the color picker: one undo step, the canvas updates once per frame,
           and the panel is NOT redrawn (redrawing would close or reset the picker). */
        let started = false;
        pick.addEventListener('input', () => {
          if (!started) { Store.checkpoint(Ed.form); started = true; }
          el.value = pick.value;
          live(d, pick.value);
        });
        pick.addEventListener('change', () => {
          started = false;
          el.value = pick.value;
          live(d, pick.value);
          commit(d);
        });
      }
    });
  }

  const P = (key, label, group, type, extra) => Object.assign({ key, label, group, type }, extra || {});

  /* Redraw only what a color changes, at most once per animation frame */
  let liveFrame = 0, liveList = null;
  function liveCanvas(list) {
    liveList = list || null;
    if (liveFrame) return;
    liveFrame = requestAnimationFrame(() => {
      liveFrame = 0;
      if (liveList) liveList.forEach((c) => Ed.updateEl(c));
      else {
        const f = Ed.form, client = $('.ed-stage .wb-client', Ed.root);
        if (client) client.style.backgroundColor = f.backColor || '';
      }
    });
  }
  function commitLive() {
    if (Ed.syncParts) Ed.syncParts(Ed.form);
    Store.save();
    Ed.renderCodeSoon();
    Ed.renderStatus();
  }
  function validColor(v) {
    const s = new Option().style;
    s.color = '';
    s.color = v;
    return s.color !== '';
  }

  function formGrid(grid) {
    const f = Ed.form;
    const defs = C.FORM_PROPS;
    grid.innerHTML = rowsHtml(defs, (d) => f[d.key], 'fp');
    bindRows(grid, defs, 'fp', (d, el) => {
      const val = typeof el === 'string' ? el : readValue(d, el, f[d.key]);
      if (d.type === 'color' && val && !validColor(val)) { U.toast('Use a color like #0067c0, red or rgb(0,103,192).', 'bad'); Ed.renderRight(); return; }
      if (d.key === 'name') {
        const n = String(val).trim();
        if (n === f.name) return;
        if (!C.validName(n)) { U.toast('Form names use letters, numbers and _, starting with a letter.', 'bad'); Ed.renderRight(); return; }
        if (Store.project.forms.some((x) => x !== f && x.name === n)) { U.toast('Another form already has that name.', 'bad'); Ed.renderRight(); return; }
        Ed.change(() => { f.name = n; });
        Store.log('Renamed form to ' + n);
        return;
      }
      if (d.type === 'range') {
        f[d.key] = val;
        const v = $('#' + el.id, grid); if (v && v.nextElementSibling) v.nextElementSibling.textContent = val + '%';
        Store.save(); Ed.renderCanvas(); return;
      }
      Ed.change(() => { f[d.key] = val; }, { keepProps: d.type !== 'bool' && d.type !== 'select' });
    }, (d, v) => { f[d.key] = v; liveCanvas(); }, commitLive);
  }

  /* When clicked > Which one: the controls, pages or tables that fit the chosen action */
  /* The page whose panels and divs "Inside which panel or div" lists: this page, or the page a button goes to */
  function insideForm(c) { return c.props.action === 'gotoin' ? Store.project.forms.find((x) => x.name === c.props.target) || null : Ed.form; }
  function targetOptions(c, strict) {
    const f = Ed.form, a = c.props.action || 'none', v = c.props.target || '';
    let list;
    if (a === 'show' || a === 'hide' || a === 'toggle' || a === 'close') {
      const ctls = f.controls.filter((k) => k !== c && !C.TYPES[k.type].nonVisual);
      const rank = (k) => (k.type === 'Panel' && k.props.popup ? 0 : C.TYPES[k.type].container ? 1 : 2);
      ctls.sort((x, y) => rank(x) - rank(y) || x.name.localeCompare(y.name));
      list = [['', a === 'close' ? '(the pop-up it is in)' : '(pick one)']].concat(ctls.map((k) => [k.name, k.name + ' (' + (k.type === 'Panel' && k.props.popup ? 'pop-up' : (C.TYPES[k.type].label || k.type)) + ')']));
    } else if (a === 'refresh') {
      list = [['', '(every list on this page)']].concat(f.controls.filter((k) => k.type === 'DataGridView' || k.type === 'Chart').map((k) => [k.name, k.name + ' (' + k.type + ')']));
    } else if (a === 'nexttab' || a === 'prevtab') {
      list = [['', '(the first tab control)']].concat(f.controls.filter((k) => k.type === 'TabControl').map((k) => [k.name, k.name]));
    } else if (a === 'copy') {
      list = [['', '(pick one)']].concat(f.controls.filter((k) => k !== c && !C.TYPES[k.type].nonVisual && !C.TYPES[k.type].container).map((k) => [k.name, k.name + ' (' + (C.TYPES[k.type].label || k.type) + ')']));
    } else if (a === 'open' || a === 'openpop' || a === 'openin' || a === 'gotoin') {
      list = [['', '(pick a page)']].concat(Store.project.forms.filter((x) => x !== f).map((x) => [x.name, x.name + (x.title && x.title !== x.name ? ' (' + x.title + ')' : '')]));
    } else if (a === 'new' || a === 'save' || a === 'delete') {
      const ts = [];
      f.controls.forEach((k) => { const t = String(k.props.dataField || '').split('.')[0]; if (/^[A-Za-z_]\w*$/.test(t) && k.type !== 'DataGridView' && ts.indexOf(t) < 0) ts.push(t); });
      list = [['', '(the table of the boxes on this page)']].concat(ts.map((t) => [t, 'table ' + t]));
      if (a === 'new') f.controls.filter((k) => k.type === 'Panel' && k.props.popup).forEach((k) => list.push([k.name, 'open pop-up ' + k.name + ', empty']));
    } else if (a === 'none') {
      /* nothing picked yet: offer the controls and the pages, and pick When clicked from the choice */
      list = [['', '(pick a control or a page)']].concat(f.controls.filter((k) => k !== c && !C.TYPES[k.type].nonVisual).map((k) => ['@show:' + k.name, 'Show ' + k.name + ' (' + (k.type === 'Panel' && k.props.popup ? 'pop-up' : (C.TYPES[k.type].label || k.type)) + ')']));
    } else list = [['', '(not needed)']];
    /* Pages are always listed: picking one changes When clicked to open it */
    if (['none', 'show', 'hide', 'toggle'].indexOf(a) >= 0) {
      Store.project.forms.filter((x) => x !== f).forEach((x) => {
        const t = x.title && x.title !== x.name ? ' (' + x.title + ')' : '';
        list.push(['@open:' + x.name, 'Go to page ' + x.name + t]);
        list.push(['@pop:' + x.name, 'Open page ' + x.name + ' as a pop-up']);
      });
    }
    if (v && !strict && !list.some((o) => o[0] === v)) list.push([v, v + ' (not found)']);
    return list;
  }

  function controlGrid(grid, sel) {
    const prim = sel[0];
    const same = sel.every((c) => c.type === prim.type);
    let defs = same ? C.propsFor(prim.type) : C.PROPS._common.filter((d) => ['font', 'fontSize', 'bold', 'italic', 'foreColor', 'backColor', 'opacity', 'enabled', 'visible', 'cssClass'].indexOf(d.key) >= 0);
    const head = [];
    if (sel.length === 1) head.push(P('name', '(Name)', 'Design', 'name'));
    head.push(P('locked', 'Locked', 'Design', 'bool'));
    const layout = C.TYPES[prim.type].nonVisual ? [] : [P('x', 'X', 'Layout', 'number'), P('y', 'Y', 'Layout', 'number'), P('w', 'Width', 'Layout', 'number', { min: 8 }), P('h', 'Height', 'Layout', 'number', { min: 8 })];
    defs = head.concat(defs.filter((d) => d.group === 'Appearance'), layout, defs.filter((d) => d.group !== 'Appearance'));
    defs = defs.map((d) => (d.type === 'target' ? Object.assign({}, d, { type: 'select', options: targetOptions(prim) })
      : d.type === 'inside' ? Object.assign({}, d, { type: 'select', options: [['', prim.props.action === 'gotoin' && !insideForm(prim) ? '(pick the page first)' : '(pick a panel or div)']].concat((insideForm(prim) || { controls: [] }).controls.filter((k) => k !== prim && C.TYPES[k.type].container && !C.TYPES[k.type].tabs).map((k) => [k.name, k.name + ' (' + (C.TYPES[k.type].label || k.type) + ')'])).concat(prim.props[d.key] && !(insideForm(prim) || { controls: [] }).controls.some((k) => k.name === prim.props[d.key]) ? [[prim.props[d.key], prim.props[d.key] + ' (not found)']] : []) })
      : d.type === 'anypage' ? Object.assign({}, d, { type: 'select', options: [['', '(pick a page)']].concat(Store.project.forms.filter((x) => x.name !== prim.props.target).map((x) => [x.name, x.name + (x.title && x.title !== x.name ? ' (' + x.title + ')' : '')])).concat(prim.props[d.key] && !Store.project.forms.some((x) => x.name === prim.props[d.key]) ? [[prim.props[d.key], prim.props[d.key] + ' (not found)']] : []) })
      : d.type === 'pagepick' ? Object.assign({}, d, { type: 'select', options: [['', '(none)']].concat(Store.project.forms.filter((x) => x !== Ed.form).map((x) => [x.name, x.name + (x.title && x.title !== x.name ? ' (' + x.title + ')' : '')])).concat(prim.props[d.key] && !Store.project.forms.some((x) => x.name === prim.props[d.key]) ? [[prim.props[d.key], prim.props[d.key] + ' (not found)']] : []) })
      : d.type === 'gridpick' ? Object.assign({}, d, { type: 'select', options: [['', '(none)']].concat(Ed.form.controls.filter((k) => k.type === 'DataGridView').map((k) => [k.name, k.name])).concat(prim.props[d.key] && !Ed.form.controls.some((k) => k.name === prim.props[d.key]) ? [[prim.props[d.key], prim.props[d.key] + ' (not found)']] : []) })
      : d))
      .filter((d) => !(d.key === 'report' && prim.props.action !== 'report') && !(d.key === 'mailTo' && prim.props.action !== 'email') && !(d.key === 'inside' && prim.props.action !== 'openin' && prim.props.action !== 'gotoin') && !(d.key === 'innerPage' && prim.props.action !== 'gotoin'));
    const get = (d) => (d.key === 'name' || d.key === 'locked' || d.key === 'x' || d.key === 'y' || d.key === 'w' || d.key === 'h') ? prim[d.key] : prim.props[d.key];
    grid.innerHTML = rowsHtml(defs, get, 'cp');
    bindRows(grid, defs, 'cp', (d, el) => {
      const old = get(d);
      const val = typeof el === 'string' ? el : readValue(d, el, old);
      if (d.key === 'name') { renameControl(prim, String(val).trim()); return; }
      if (d.type === 'range') {
        sel.forEach((c) => { c.props[d.key] = val; });
        const v = $('#' + el.id, grid); if (v && v.nextElementSibling) v.nextElementSibling.textContent = val + '%';
        Store.save(); Ed.renderCanvas(); return;
      }
      if (d.type === 'color' && val && !validColor(val)) { U.toast('Use a color like #0067c0, red or rgb(0,103,192).', 'bad'); Ed.renderRight(); return; }
      if (d.key === 'dataField' && val && !/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)?$/.test(val)) { U.toast('DataField looks like table.column, for example customers.name', 'bad'); Ed.renderRight(); return; }
      Ed.change(() => sel.forEach((c) => {
        if (d.key === 'locked') c.locked = val;
        else if (d.key === 'x' || d.key === 'y' || d.key === 'w' || d.key === 'h') c[d.key] = Math.max(d.key === 'w' || d.key === 'h' ? 8 : -9999, Math.round(val));
        else if (c.props[d.key] !== undefined || C.propsFor(c.type).some((x) => x.key === d.key)) c.props[d.key] = val;
        /* a new action: keep Which one only if it still fits */
        if (d.key === 'action' && c.props.target && !targetOptions(c, true).some((o) => o[0] === c.props.target)) c.props.target = '';
        /* Which one: a page (or a control while When clicked is nothing) also sets When clicked */
        const pick = d.key === 'target' && String(val).match(/^@(open|pop|show):([A-Za-z_]\w*)$/);
        if (pick) { c.props.action = pick[1] === 'pop' ? 'openpop' : pick[1]; c.props.target = pick[2]; }
        if (d.key === 'sharedPart' && Ed.partChanged) Ed.partChanged(c);
      }), { keepProps: d.type === 'text' || d.type === 'number' || d.type === 'list' || d.type === 'textarea' || d.type === 'color' });
    }, (d, v) => { sel.forEach((c) => { c.props[d.key] = v; }); liveCanvas(sel); }, commitLive);
  }

  function renameControl(c, n) {
    if (n === c.name) return;
    const f = Ed.form;
    if (!C.validName(n)) { U.toast('Names use letters, numbers and _, starting with a letter.', 'bad'); Ed.renderRight(); return; }
    if (f.controls.some((x) => x !== c && x.name === n)) { U.toast('Another control already has that name.', 'bad'); Ed.renderRight(); return; }
    const old = c.name;
    Ed.change(() => {
      c.name = n;
      const re = new RegExp('\\b' + old + '\\b', 'g');
      Object.keys(c.events).forEach((ev) => { if (c.events[ev].indexOf(old + '_') === 0) c.events[ev] = n + c.events[ev].slice(old.length); });
      f.code = (f.code || '').replace(re, n);
    });
    U.toast('Renamed ' + old + ' to ' + n + ' here and in your code.');
  }

  function eventsGrid(body, prim, sel) {
    const f = Ed.form;
    if (sel.length > 1) { body.innerHTML = '<p class="empty">Select one control to see its events.</p>'; return; }
    const owner = prim || f;
    const events = prim ? C.TYPES[prim.type].events : C.FORM_EVENTS;
    if (!events.length) { body.innerHTML = '<p class="empty">' + prim.type + ' has no events.</p>'; return; }
    body.innerHTML = '<div class="pgrid"><div class="g">Events</div>' + events.map((ev, i) => {
      const h = (owner.events || {})[ev] || '';
      return '<div class="r"><label for="ev' + i + '">' + ev + '</label><div><input type="text" id="ev' + i + '" value="' + U.esc(h) + '" placeholder="(none)" spellcheck="false"><button type="button" class="btn ev-add" data-ev="' + ev + '">' + (h ? 'Open' : 'Add') + '</button></div></div>';
    }).join('') + '</div>';
    events.forEach((ev, i) => {
      $('#ev' + i, body).addEventListener('change', (e) => {
        const v = e.target.value.trim();
        if (v && !C.validName(v)) { U.toast('Handler names use letters, numbers and _.', 'bad'); Ed.renderRight(); return; }
        Ed.change(() => { owner.events = owner.events || {}; if (v) owner.events[ev] = v; else delete owner.events[ev]; });
      });
    });
    body.onclick = (e) => {
      const b = e.target.closest('[data-ev]');
      if (b) Ed.addHandler(prim ? prim.id : null, b.dataset.ev);
    };
  }

  /* =============== CODE PANEL =============== */
  let codeTimer = null;
  Ed.renderCodeSoon = function () { clearTimeout(codeTimer); codeTimer = setTimeout(() => { if (Ed.active) Ed.updateGenerated(); }, 250); };

  function codeModel() {
    const p = Store.project, f = Ed.form;
    const native = WBGen.nativeMode(p);
    const php = WBGen.isPhpDb(p);
    const all = Ed.codeScope === 'all';
    switch (Ed.codeTab) {
      case 'html': return {
        edit: { label: 'Your HTML: added above the form, kept when you save', get: () => f.customHtml, set: (v) => { f.customHtml = v; } },
        gen: () => native ? WBGen.formPhp(f, p) : WBGen.formHtml(f, p), where: WBGen.folder(p) + f.name + (native ? '.php' : '.html')
      };
      case 'css': return all
        ? { scope: true, edit: { label: 'Shared CSS for every form (common.css)', get: () => p.commonCss, set: (v) => { p.commonCss = v; } }, gen: () => WBGen.baseCss(), where: 'common.css' }
        : { scope: true, edit: { label: 'Your CSS for this form, kept when you save', get: () => f.customCss, set: (v) => { f.customCss = v; } }, gen: () => WBGen.formCss(f, p, WBGen.rel(p)), where: WBGen.folder(p) + f.name + '.css' };
      case 'php':
        if (native) return { mode: true, edit: { label: 'Your PHP: runs before the page is shown', get: () => f.phpCode, set: (v) => { f.phpCode = v; } }, gen: () => WBGen.formPhp(f, p), where: WBGen.folder(p) + f.name + '.php' };
        if (php) return { mode: true, gen: () => WBGen.crudPhp(p) + '\n' + WBGen.dbPhp(), where: 'api/crud.php + api/db.php', note: 'JS + API mode: your forms call these PHP files. Switch to Native PHP to get one form.php per form.' };
        return { gen: () => '// ' + ({ none: 'Browser only', supabase: 'Supabase', firebase: 'Firebase' }[p.db.provider]) + ' is reached straight from the browser, so this form needs no PHP.\n// Pick MariaDB or XAMPP MySQL in the Data tab and WebBasic writes the PHP for you.\n', where: 'No PHP needed' };
      case 'config': return {
        gen: () => {
          let s = '/* ===== config/config.js ===== */\n' + WBGen.configJs(p);
          if (php) s += '\n# ===== .env (stays on your server, never pushed to GitHub) =====\n' + WBGen.envFile(p, false) + '\n# ===== .env.example (safe to commit) =====\n' + WBGen.envFile(p, true) + '\n-- ===== schema.sql =====\n' + WBGen.schemaMysql(p);
          if (p.db.provider === 'supabase') s += '\n-- ===== schema-supabase.sql =====\n' + WBGen.schemaSupabase(p);
          if (p.db.provider === 'firebase') s += '\n// ===== firestore.rules =====\n' + WBGen.firestoreRules(p);
          s += '\n# ===== .gitignore =====\n.env\n';
          return s;
        }, where: 'config/ and database files'
      };
      default: return all
        ? { scope: true, edit: { label: 'Shared JS for every form (common.js)', get: () => p.commonJs, set: (v) => { p.commonJs = v; } }, gen: () => '/* common.js = the WebBasic runtime + your shared JS. Helpers you can use in every form:\n   MessageBox.show(text, title)       MessageBox.confirm(text, title)\n   data.list(t)  data.get(t, id)  data.insert(t, obj)  data.update(t, id, obj)  data.remove(t, id)\n   Form.getRecord(t)  Form.setRecord(row, t)  Form.save(t)  Form.remove(t)  Form.clear(t)\n   control.text  .value  .checked  .items  .enabled  .visible  .backColor  .image  .dataSource */', where: 'common.js' }
        : { scope: true, edit: { label: 'Your code: event handlers and helpers', get: () => f.code, set: (v) => { f.code = v; } }, gen: () => WBGen.formJs(f), where: WBGen.folder(p) + f.name + '.js' };
    }
  }

  Ed.renderCode = function () {
    const box = Ed.el.code;
    box.classList.toggle('collapsed', !Ed.codeOpen);
    const tabs = [['html', 'HTML'], ['css', 'CSS'], ['js', 'JS'], ['php', 'PHP'], ['config', 'Config']];
    const m = codeModel();
    box.innerHTML = `<div class="code-head">
        <h2>Code</h2>
        <div class="tabs" role="tablist">${tabs.map((t) => '<button type="button" role="tab" data-c="' + t[0] + '" aria-selected="' + (Ed.codeTab === t[0]) + '">' + t[1] + '</button>').join('')}</div>
        ${m.scope ? '<select id="codeScope" aria-label="Which file" style="min-height:30px;border:1px solid var(--line2);border-radius:4px"><option value="form"' + (Ed.codeScope === 'form' ? ' selected' : '') + '>This form</option><option value="all"' + (Ed.codeScope === 'all' ? ' selected' : '') + '>All forms</option></select>' : ''}
        <span class="where">${U.esc(m.where || '')}</span>
        <button type="button" class="btn sm" data-a="copy">Copy</button>
        <button type="button" class="icon-btn" data-a="toggle" aria-label="${Ed.codeOpen ? 'Minimize the code panel' : 'Restore the code panel'}" title="${Ed.codeOpen ? 'Minimize' : 'Restore'} (Ctrl+Alt+3)">${Ed.codeOpen ? '&#9662;' : '&#9652;'}</button>
      </div>
      ${m.mode && WBGen.isPhpDb(Store.project) ? '<div class="code-opts"><span>Export mode:</span><label class="check" style="margin:0"><input type="radio" name="xm" value="js"' + (Store.project.exportMode !== 'php' ? ' checked' : '') + '><span>JS + API</span></label><label class="check" style="margin:0"><input type="radio" name="xm" value="php"' + (Store.project.exportMode === 'php' ? ' checked' : '') + '><span>Native PHP</span></label>' + (m.note ? '<span class="muted small">' + U.esc(m.note) + '</span>' : '') + '</div>' : ''}
      <div class="code-body">
        ${m.edit ? '<div class="pane"><div class="pane-title">' + U.esc(m.edit.label) + '</div><textarea spellcheck="false" aria-label="' + U.esc(m.edit.label) + '"></textarea></div>' : ''}
        <div class="pane"><div class="pane-title">Generated file (read only)</div><pre class="gen"></pre></div>
      </div>`;
    const ta = $('textarea', box);
    const native = WBGen.nativeMode(Store.project);
    const mode = WBCode.modeFor(Ed.codeTab, native);
    Ed.codeCM = null;
    Ed.genCM = null;
    if (ta) {
      ta.value = m.edit.get() || '';
      const onChange = (v) => { m.edit.set(v); Store.save(); Ed.renderCodeSoon(); };
      if (Ed.codeOpen && WBCode.available()) {
        Ed.codeCM = WBCode.editor(ta, Ed.codeTab === 'html' ? 'htmlmixed' : mode, onChange);
      } else {
        ta.addEventListener('input', () => onChange(ta.value));
        ta.addEventListener('keydown', (e) => {
          if (e.key === 'Tab' && !e.shiftKey) {
            e.preventDefault();
            const s = ta.selectionStart, en = ta.selectionEnd;
            ta.setRangeText('  ', s, en, 'end');
            ta.dispatchEvent(new Event('input'));
          }
        });
      }
    }
    const pre = $('.gen', box);
    if (Ed.codeOpen && WBCode.available()) {
      Ed.genCM = WBCode.viewer(pre.parentElement, mode);
      pre.remove();
    }
    Ed.updateGenerated();
    if (Ed.applyLayout) Ed.applyLayout();
    box.onclick = (e) => {
      const t = e.target.closest('[data-c]');
      if (t) { Ed.codeTab = t.dataset.c; Ed.codeOpen = true; Ed.renderCode(); return; }
      const a = e.target.closest('[data-a]');
      if (!a) return;
      if (a.dataset.a === 'toggle') Ed.togglePanel('code');
      if (a.dataset.a === 'copy') U.copyText(Ed.codeCM && Ed.codeCM.hasFocus() ? Ed.codeCM.getValue() : Ed.genCM ? Ed.genCM.getValue() : ($('.gen', box) || {}).textContent || '');
    };
    const sc = $('#codeScope', box);
    if (sc) sc.onchange = () => { Ed.codeScope = sc.value; Ed.renderCode(); };
    $$('input[name=xm]', box).forEach((r) => { r.onchange = () => { Store.project.exportMode = r.value; Store.save(); Ed.renderCode(); }; });
  };

  Ed.updateGenerated = function () {
    if (!Ed.codeOpen) return;
    let text;
    try { text = codeModel().gen(); } catch (e) { text = 'Could not build this file: ' + e.message; }
    if (Ed.genCM && document.body.contains(Ed.genCM.getWrapperElement())) {
      if (Ed.genCM.getValue() !== text) {
        const sc = Ed.genCM.getScrollInfo();
        Ed.genCM.setValue(text);
        Ed.genCM.scrollTo(sc.left, sc.top);
      }
      return;
    }
    const pre = $('.ed-code .gen', Ed.root);
    if (pre) pre.textContent = text;
  };

  /* Put the cursor inside a handler (used by double-click and Events > Add) */
  Ed.focusHandler = function (name) {
    const re = new RegExp('function\\s+' + name + '\\s*\\(');
    if (Ed.codeCM) {
      const v = Ed.codeCM.getValue();
      const m = v.search(re);
      Ed.codeCM.focus();
      if (m >= 0) {
        const pos = Ed.codeCM.posFromIndex(v.indexOf('{', m) + 4);
        Ed.codeCM.setCursor(pos);
        Ed.codeCM.scrollIntoView(pos, 60);
      }
      return;
    }
    const ta = $('.ed-code textarea', Ed.root);
    if (!ta) return;
    const m = ta.value.search(re);
    if (m >= 0) { const pos = ta.value.indexOf('{', m) + 4; ta.focus(); ta.setSelectionRange(pos, pos); }
  };
})();
