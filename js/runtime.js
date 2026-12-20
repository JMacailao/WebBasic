/* WebBasic runtime. This function's source is copied into every exported project as common.js,
   and it also runs inside the Preview. Keep it free of outside dependencies. */
function WBRuntime() {
  'use strict';
  if (window.WB && window.WB.version) return;
  var CFG = window.WB_CONFIG || { provider: 'local' };

  /* ---------------- MessageBox ---------------- */
  function msgBox(text, title, buttons) {
    buttons = buttons || ['OK'];
    return new Promise(function (resolve) {
      var back = document.createElement('div');
      back.className = 'wb-mb-back';
      var box = document.createElement('div');
      box.className = 'wb-mb';
      box.setAttribute('role', 'alertdialog');
      box.setAttribute('aria-modal', 'true');
      var bar = document.createElement('div');
      bar.className = 'wb-mb-title';
      bar.textContent = title || document.title || 'Message';
      var body = document.createElement('div');
      body.className = 'wb-mb-text';
      body.textContent = text == null ? '' : String(text);
      var foot = document.createElement('div');
      foot.className = 'wb-mb-buttons';
      buttons.forEach(function (b, i) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wb-btn';
        btn.textContent = b;
        btn.onclick = function () { back.remove(); resolve(b); };
        foot.appendChild(btn);
        if (i === 0) setTimeout(function () { btn.focus(); }, 20);
      });
      box.appendChild(bar); box.appendChild(body); box.appendChild(foot);
      back.appendChild(box);
      back.addEventListener('keydown', function (e) { if (e.key === 'Escape') { back.remove(); resolve(buttons[buttons.length - 1]); } });
      document.body.appendChild(back);
    });
  }
  var MessageBox = {
    show: function (text, title, buttons) { return msgBox(text, title, buttons); },
    confirm: function (text, title) { return msgBox(text, title, ['Yes', 'No']).then(function (r) { return r === 'Yes'; }); }
  };

  /* ---------------- Data providers ---------------- */
  function localProvider() {
    var KEY = 'wb-local-db';
    var mem = null;
    function load() {
      if (mem) return mem;
      try { mem = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { mem = {}; }
      return mem;
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* storage blocked: keep in memory */ } }
    function tbl(t) { var d = load(); d[t] = d[t] || { next: 1, rows: [] }; return d[t]; }
    return {
      name: 'local',
      list: function (t) { return Promise.resolve(tbl(t).rows.slice().reverse()); },
      get: function (t, id) { return Promise.resolve(tbl(t).rows.filter(function (r) { return String(r.id) === String(id); })[0] || null); },
      insert: function (t, obj) { var T = tbl(t); var row = Object.assign({}, obj, { id: T.next++ }); T.rows.push(row); save(); return Promise.resolve(row); },
      update: function (t, id, obj) { var T = tbl(t); T.rows = T.rows.map(function (r) { return String(r.id) === String(id) ? Object.assign({}, r, obj, { id: r.id }) : r; }); save(); return Promise.resolve(true); },
      remove: function (t, id) { var T = tbl(t); T.rows = T.rows.filter(function (r) { return String(r.id) !== String(id); }); save(); return Promise.resolve(true); }
    };
  }

  function supabaseProvider() {
    var client = null;
    function c() {
      if (client) return client;
      if (!window.supabase || !window.supabase.createClient) throw new Error('Supabase library did not load. Check your internet connection.');
      client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey);
      return client;
    }
    function ok(r) { if (r.error) throw new Error(r.error.message); return r.data; }
    return {
      name: 'supabase',
      get client() { return c(); },
      list: function (t) { return c().from(t).select('*').order('id', { ascending: false }).limit(500).then(ok); },
      get: function (t, id) { return c().from(t).select('*').eq('id', id).maybeSingle().then(ok); },
      insert: function (t, obj) { return c().from(t).insert(obj).select().single().then(ok); },
      update: function (t, id, obj) { return c().from(t).update(obj).eq('id', id).then(ok).then(function () { return true; }); },
      remove: function (t, id) { return c().from(t).delete().eq('id', id).then(ok).then(function () { return true; }); }
    };
  }

  function firebaseProvider() {
    var fs = null;
    function c() {
      if (fs) return fs;
      if (!window.firebase || !window.firebase.initializeApp) throw new Error('Firebase library did not load. Check your internet connection.');
      if (!window.firebase.apps.length) window.firebase.initializeApp(CFG.firebase);
      fs = window.firebase.firestore();
      return fs;
    }
    function rows(snap) { var out = []; snap.forEach(function (d) { out.push(Object.assign({ id: d.id }, d.data())); }); return out; }
    return {
      name: 'firebase',
      get client() { return c(); },
      list: function (t) { return c().collection(t).limit(500).get().then(rows); },
      get: function (t, id) { return c().collection(t).doc(String(id)).get().then(function (d) { return d.exists ? Object.assign({ id: d.id }, d.data()) : null; }); },
      insert: function (t, obj) { var o = Object.assign({}, obj); delete o.id; return c().collection(t).add(o).then(function (ref) { return Object.assign({ id: ref.id }, o); }); },
      update: function (t, id, obj) { var o = Object.assign({}, obj); delete o.id; return c().collection(t).doc(String(id)).update(o).then(function () { return true; }); },
      remove: function (t, id) { return c().collection(t).doc(String(id)).delete().then(function () { return true; }); }
    };
  }

  function phpProvider() {
    var base = (CFG.apiBase || '../api').replace(/\/$/, '');
    function call(method, t, id, body) {
      var url = base + '/crud.php?table=' + encodeURIComponent(t) + (id != null ? '&id=' + encodeURIComponent(id) : '');
      return fetch(url, {
        method: method,
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined
      }).then(function (r) {
        return r.json().catch(function () { return { ok: false, error: 'The server did not answer with JSON (is PHP running?)' }; }).then(function (j) {
          if (!r.ok || (j && j.ok === false)) throw new Error((j && j.error) || ('Server error ' + r.status));
          return j;
        });
      });
    }
    return {
      name: 'php',
      list: function (t) { return call('GET', t); },
      get: function (t, id) { return call('GET', t, id); },
      insert: function (t, obj) { return call('POST', t, null, obj).then(function (j) { return Object.assign({}, obj, { id: j.id }); }); },
      update: function (t, id, obj) { return call('PUT', t, id, obj).then(function () { return true; }); },
      remove: function (t, id) { return call('DELETE', t, id).then(function () { return true; }); }
    };
  }

  var provider;
  try {
    provider = CFG.provider === 'supabase' ? supabaseProvider()
      : CFG.provider === 'firebase' ? firebaseProvider()
      : CFG.provider === 'php' ? phpProvider()
      : localProvider();
  } catch (e) { provider = localProvider(); }

  var data = {
    get provider() { return provider.name; },
    get client() { return provider.client; },
    list: function (t) { return provider.list(t); },
    get: function (t, id) { return provider.get(t, id); },
    insert: function (t, obj) { return provider.insert(t, obj); },
    update: function (t, id, obj) { return provider.update(t, id, obj); },
    remove: function (t, id) { return provider.remove(t, id); }
  };

  /* ---------------- Sign-in ---------------- */
  var auth = (function () {
    var user = null, loaded = false;
    var p = CFG.provider;
    function done(u) { user = u; loaded = true; if (window.WB_PREVIEW && window.parent !== window) window.parent.postMessage({ wb: 'auth', user: u }, '*'); return u; }
    function sb() { return data.client; }
    function phpCall(action, body) {
      return fetch((CFG.apiBase || '../api') + '/auth.php?action=' + action, { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
        .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'The server did not answer (is PHP running?)' }; }); })
        .then(function (j) { if (!j.ok) throw new Error(j.error || 'Sign-in failed'); return j.user || null; });
    }
    function fbAuth() { void data.client; return window.firebase.auth(); }
    function fbRole(u) {
      return data.client.collection('users').doc(u.uid).get().then(function (d) { return d.exists && d.data().role ? d.data().role : 'user'; }).catch(function () { return 'user'; });
    }
    var A = {
      get user() { return user; },
      get role() { return user ? user.role : null; },
      current: function () {
        if (loaded) return Promise.resolve(user);
        if (p === 'supabase') return sb().auth.getUser().then(function (r) { var u = r.data && r.data.user; return done(u ? { id: u.id, email: u.email, role: (u.app_metadata && u.app_metadata.role) || (u.user_metadata && u.user_metadata.role) || 'user' } : null); }).catch(function () { return done(null); });
        if (p === 'firebase') return new Promise(function (res) { var off = fbAuth().onAuthStateChanged(function (u) { off(); if (!u) return res(done(null)); fbRole(u).then(function (r) { res(done({ id: u.uid, email: u.email, role: r })); }); }); });
        if (p === 'php') return phpCall('me').then(done).catch(function () { return done(null); });
        if (window.WB_PREVIEW) return Promise.resolve(done(window.WB_PREVIEW_USER || null));
        try { return Promise.resolve(done(JSON.parse(sessionStorage.getItem('wb-user') || 'null'))); } catch (e) { return Promise.resolve(done(null)); }
      },
      signIn: function (email, password) {
        email = String(email || '').trim();
        if (!email || !password) return Promise.reject(new Error('Type your email and password.'));
        if (p === 'supabase') return sb().auth.signInWithPassword({ email: email, password: password }).then(function (r) { if (r.error) throw new Error(r.error.message); loaded = false; return A.current(); });
        if (p === 'firebase') return fbAuth().signInWithEmailAndPassword(email, password).then(function (c) { return fbRole(c.user).then(function (r) { return done({ id: c.user.uid, email: c.user.email, role: r }); }); });
        if (p === 'php') return phpCall('login', { email: email, password: password }).then(done);
        var u = { id: 1, email: email, role: 'admin' };
        try { sessionStorage.setItem('wb-user', JSON.stringify(u)); } catch (e) { /* storage off */ }
        return Promise.resolve(done(u));
      },
      signUp: function (email, password) {
        if (p === 'supabase') return sb().auth.signUp({ email: email, password: password }).then(function (r) { if (r.error) throw new Error(r.error.message); loaded = false; return A.current(); });
        if (p === 'firebase') return fbAuth().createUserWithEmailAndPassword(email, password).then(function (c) { return done({ id: c.user.uid, email: c.user.email, role: 'user' }); });
        if (p === 'php') return phpCall('register', { email: email, password: password }).then(done);
        return A.signIn(email, password);
      },
      signOut: function () {
        var after = function () { done(null); try { sessionStorage.removeItem('wb-user'); } catch (e) { /* ignore */ } };
        if (p === 'supabase') return sb().auth.signOut().then(after);
        if (p === 'firebase') return fbAuth().signOut().then(after);
        if (p === 'php') return phpCall('logout').catch(function () {}).then(after);
        after();
        return Promise.resolve();
      },
      /* For forms that need sign-in: false (and go to the login form) when not allowed */
      require: function (roles) {
        return A.current().then(function (u) {
          var here = (document.querySelector('.wb-form') || {}).id || '';
          if (!u) { openForm(CFG.loginForm || 'LoginForm', { next: here }); return false; }
          if (roles && roles.length && roles.indexOf(u.role) < 0) {
            return msgBox('You do not have access to this form.', 'Not allowed').then(function () { return false; });
          }
          return true;
        });
      }
    };
    return A;
  })();

  var api = {
    get: function (path) { return fetch((CFG.apiBase || '../api') + '/' + path).then(function (r) { return r.json(); }); },
    post: function (path, body) {
      return fetch((CFG.apiBase || '../api') + '/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json(); });
    }
  };

  /* ---------------- Controls ---------------- */
  function typeOf(el) {
    var c = el.classList;
    if (c.contains('wb-btn')) return 'Button';
    if (c.contains('wb-lbl')) return 'Label';
    if (c.contains('wb-txt')) return 'TextBox';
    if (c.contains('wb-chk')) return 'CheckBox';
    if (c.contains('wb-rdo')) return 'RadioButton';
    if (c.contains('wb-cbo')) return 'ComboBox';
    if (c.contains('wb-lst')) return 'ListBox';
    if (c.contains('wb-date')) return 'DateTimePicker';
    if (c.contains('wb-num')) return 'NumericUpDown';
    if (c.contains('wb-link')) return 'LinkLabel';
    if (c.contains('wb-pic')) return 'PictureBox';
    if (c.contains('wb-prog')) return 'ProgressBar';
    if (c.contains('wb-html')) return 'HtmlBox';
    if (c.contains('wb-grp')) return 'GroupBox';
    if (c.contains('wb-pnl')) return 'Panel';
    if (c.contains('wb-grid')) return 'DataGridView';
    if (c.contains('wb-tabs')) return 'TabControl';
    if (c.contains('wb-menu')) return 'MenuStrip';
    if (c.contains('wb-status')) return 'StatusStrip';
    if (c.contains('wb-rtb')) return 'RichTextBox';
    if (c.contains('wb-chart')) return 'Chart';
    return 'Control';
  }

  function wrap(el) {
    if (!el) return null;
    if (el.__wb) return el.__wb;
    var type = typeOf(el);
    var inner = (type === 'CheckBox' || type === 'RadioButton') ? el.querySelector('input') : null;
    var rtbBody = type === 'RichTextBox' ? el.querySelector('.wb-rtb-body') : null;
    var chartLabels = [], chartValues = [];
    try { chartLabels = JSON.parse(el.getAttribute('data-labels') || '[]'); chartValues = JSON.parse(el.getAttribute('data-values') || '[]'); } catch (e) { /* ignore */ }
    var gridRows = [];
    var gridSel = -1;
    var ctl = {
      el: el, type: type, name: el.id,
      get text() {
        if (type === 'TextBox' || type === 'DateTimePicker' || type === 'NumericUpDown') return el.value;
        if (type === 'RichTextBox') return rtbBody.innerText;
        if (type === 'StatusStrip') { var sp = el.querySelector('span'); return sp ? sp.textContent : ''; }
        if (type === 'TabControl') { var t = el.querySelector('.wb-tabhead [aria-selected="true"]'); return t ? t.textContent : ''; }
        if (type === 'ComboBox' || type === 'ListBox') return el.selectedIndex >= 0 ? el.options[el.selectedIndex].text : '';
        if (type === 'CheckBox' || type === 'RadioButton') return el.querySelector('span').textContent;
        if (type === 'GroupBox') return el.querySelector('legend').textContent;
        return el.textContent;
      },
      set text(v) {
        v = v == null ? '' : String(v);
        if (type === 'TextBox' || type === 'DateTimePicker' || type === 'NumericUpDown') { el.value = v; return; }
        if (type === 'RichTextBox') { rtbBody.textContent = v; return; }
        if (type === 'StatusStrip') { ctl.setPanel(0, v); return; }
        if (type === 'ComboBox' || type === 'ListBox') { for (var i = 0; i < el.options.length; i++) if (el.options[i].text === v) { el.selectedIndex = i; return; } return; }
        if (type === 'CheckBox' || type === 'RadioButton') { el.querySelector('span').textContent = v; return; }
        if (type === 'GroupBox') { el.querySelector('legend').textContent = v; return; }
        el.textContent = v;
      },
      get value() {
        if (type === 'NumericUpDown') return el.value === '' ? 0 : Number(el.value);
        if (type === 'CheckBox') return inner.checked;
        if (type === 'ProgressBar') return el.value;
        return ctl.text;
      },
      set value(v) {
        if (type === 'CheckBox') { inner.checked = !!v; return; }
        if (type === 'ProgressBar') { el.value = Number(v) || 0; return; }
        ctl.text = v;
      },
      get enabled() { return !(inner || el).disabled; },
      set enabled(v) { (inner || el).disabled = !v; el.classList.toggle('wb-disabled', !v); },
      get visible() { return el.style.display !== 'none'; },
      set visible(v) { el.style.display = v ? '' : 'none'; },
      get checked() { return inner ? inner.checked : false; },
      set checked(v) { if (inner) { inner.checked = !!v; inner.dispatchEvent(new Event('change', { bubbles: true })); } },
      get items() { return el.options ? Array.prototype.map.call(el.options, function (o) { return o.text; }) : []; },
      set items(arr) {
        if (!el.options) return;
        el.innerHTML = '';
        (arr || []).forEach(function (t) { var o = document.createElement('option'); o.textContent = t; el.appendChild(o); });
      },
      get selectedIndex() {
        if (type === 'TabControl') return Array.prototype.indexOf.call(el.querySelectorAll('.wb-tabhead button'), el.querySelector('.wb-tabhead [aria-selected="true"]'));
        return el.selectedIndex != null ? el.selectedIndex : gridSel;
      },
      set selectedIndex(i) { if (type === 'TabControl') { selectTab(el, i, true); return; } if (el.options) el.selectedIndex = i; else gridSel = i; },
      setPanel: function (i, text) { var sp = el.querySelectorAll('span')[i]; if (sp) sp.textContent = text; },
      setData: function (labels, values) { chartLabels = labels || []; chartValues = values || []; drawChart(); },
      redraw: function () { drawChart(); },
      get selectedItem() { return ctl.text; },
      get backColor() { return el.style.backgroundColor; },
      set backColor(v) { el.style.backgroundColor = v; },
      get foreColor() { return el.style.color; },
      set foreColor(v) { el.style.color = v; },
      get radius() { return parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0; },
      set radius(v) { el.style.borderRadius = (typeof v === 'number' ? v + 'px' : v); },
      get opacity() { return el.style.opacity === '' ? 1 : Number(el.style.opacity); },
      set opacity(v) { el.style.opacity = v; },
      get image() { return el.getAttribute('src') || ''; },
      set image(url) {
        if (type !== 'PictureBox') return;
        if (el.tagName !== 'IMG') {
          var img = document.createElement('img');
          img.id = el.id; img.className = el.className.replace('wb-pic-empty', '') + ' fit-zoom'; img.alt = el.getAttribute('aria-label') || '';
          el.replaceWith(img); el = img; ctl.el = img; img.__wb = ctl;
        }
        el.src = url;
      },
      get html() { return rtbBody ? rtbBody.innerHTML : el.innerHTML; },
      set html(v) { if (rtbBody) rtbBody.innerHTML = v; else el.innerHTML = v; },
      focus: function () { (inner || el).focus(); },
      on: function (evt, fn) { el.addEventListener(evt, fn); return ctl; },
      /* DataGridView */
      get rows() { return gridRows.slice(); },
      get selectedRow() { return gridRows[gridSel] || null; },
      get dataSource() { return gridRows.slice(); },
      set dataSource(arr) {
        if (type === 'Chart') {
          var rows = Array.isArray(arr) ? arr : [];
          var lf = el.getAttribute('data-label-field'), vf = el.getAttribute('data-value-field');
          var keys = rows[0] ? Object.keys(rows[0]) : [];
          lf = lf || keys.filter(function (k) { return k !== 'id'; })[0] || keys[0];
          vf = vf || keys.filter(function (k) { return k !== lf && k !== 'id' && !isNaN(Number(rows[0][k])); })[0];
          ctl.setData(rows.map(function (r) { return r[lf]; }), rows.map(function (r) { return Number(r[vf]) || 0; }));
          return;
        }
        gridRows = Array.isArray(arr) ? arr.slice() : []; gridSel = -1; renderGrid();
      },
      addRow: function (row) { gridRows.push(row); renderGrid(); },
      clearRows: function () { gridRows = []; gridSel = -1; renderGrid(); }
    };
    function drawChart() {
      if (type !== 'Chart' || !window.WBChartSvg) return;
      el.innerHTML = window.WBChartSvg(el.clientWidth || 300, el.clientHeight || 200, el.getAttribute('data-type'), chartLabels, chartValues, el.getAttribute('data-title'));
    }
    function gridCols() {
      var attr = el.getAttribute('data-columns');
      var cols = attr ? attr.split(',').filter(Boolean) : [];
      if (!cols.length && gridRows[0]) cols = Array.isArray(gridRows[0]) ? gridRows[0].map(function (_, i) { return 'Column' + (i + 1); }) : Object.keys(gridRows[0]);
      return cols;
    }
    function renderGrid() {
      if (type !== 'DataGridView') return;
      var cols = gridCols();
      var thead = el.querySelector('thead');
      thead.innerHTML = '<tr>' + cols.map(function (c) { return '<th>' + escH(c) + '</th>'; }).join('') + '</tr>';
      var tb = el.querySelector('tbody');
      tb.innerHTML = '';
      gridRows.forEach(function (r, i) {
        var tr = document.createElement('tr');
        if (i === gridSel) tr.className = 'wb-sel';
        cols.forEach(function (c, ci) {
          var td = document.createElement('td');
          var v = Array.isArray(r) ? r[ci] : r[c];
          td.textContent = v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v);
          tr.appendChild(td);
        });
        tb.appendChild(tr);
      });
    }
    if (type === 'DataGridView') {
      el.addEventListener('click', function (e) {
        var td = e.target.closest('td');
        if (!td) return;
        var tr = td.parentElement;
        var i = Array.prototype.indexOf.call(tr.parentElement.children, tr);
        var changed = i !== gridSel;
        gridSel = i;
        Array.prototype.forEach.call(tr.parentElement.children, function (x, j) { x.classList.toggle('wb-sel', j === i); });
        var detail = { rowIndex: i, columnIndex: td.cellIndex, row: gridRows[i], column: gridCols()[td.cellIndex] };
        if (changed) el.dispatchEvent(new CustomEvent('rowenter', { detail: detail }));
        el.dispatchEvent(new CustomEvent('cellclick', { detail: detail }));
      });
    }
    el.__wb = ctl;
    return ctl;
  }

  function escH(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function makeTimer(interval, enabled) {
    var h = null, ticks = [];
    var t = {
      type: 'Timer',
      interval: interval,
      get enabled() { return !!h; },
      set enabled(v) { if (v) t.start(); else t.stop(); },
      start: function () { t.stop(); h = setInterval(function () { ticks.forEach(function (f) { f({ type: 'tick' }); }); }, t.interval); },
      stop: function () { if (h) clearInterval(h); h = null; },
      on: function (evt, fn) { if (evt === 'tick') ticks.push(fn); return t; }
    };
    if (enabled) setTimeout(t.start, 0);
    return t;
  }

  /* ---------- tabs, menus, rich text ---------- */
  function selectTab(tabs, i, fire) {
    var btns = tabs.querySelectorAll(':scope > .wb-tabhead > button');
    var pages = tabs.querySelectorAll(':scope > .wb-tabpage');
    if (i < 0 || i >= btns.length) return;
    var before = Array.prototype.findIndex.call(btns, function (b) { return b.getAttribute('aria-selected') === 'true'; });
    Array.prototype.forEach.call(btns, function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); b.tabIndex = k === i ? 0 : -1; });
    Array.prototype.forEach.call(pages, function (pg, k) { pg.hidden = k !== i; });
    if (fire && before !== i) tabs.dispatchEvent(new Event('change'));
  }
  function initTabs(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.wb-tabs'), function (tabs) {
      tabs.querySelector('.wb-tabhead').addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        selectTab(tabs, Array.prototype.indexOf.call(b.parentElement.children, b), true);
      });
      tabs.querySelector('.wb-tabhead').addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        var i = wrap(tabs).selectedIndex + (e.key === 'ArrowRight' ? 1 : -1);
        var n = tabs.querySelectorAll(':scope > .wb-tabhead > button').length;
        selectTab(tabs, (i + n) % n, true);
        tabs.querySelector('.wb-tabhead [aria-selected="true"]').focus();
      });
    });
  }
  var openMenu = null;
  function closeMenu() { if (openMenu) { openMenu.drop.remove(); openMenu.btn.setAttribute('aria-expanded', 'false'); openMenu = null; } }
  document.addEventListener('mousedown', function (e) { if (openMenu && !openMenu.drop.contains(e.target) && e.target !== openMenu.btn) closeMenu(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && openMenu) { var b = openMenu.btn; closeMenu(); b.focus(); } });
  function initMenus(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.wb-menu'), function (nav) {
      var menus = [];
      try { menus = JSON.parse(nav.getAttribute('data-items') || '[]'); } catch (e) { menus = []; }
      Array.prototype.forEach.call(nav.querySelectorAll('.wb-menu-top'), function (btn, mi) {
        btn.setAttribute('aria-haspopup', 'true');
        btn.setAttribute('aria-expanded', 'false');
        btn.addEventListener('click', function () {
          var was = openMenu && openMenu.btn === btn;
          closeMenu();
          if (was) return;
          var drop = document.createElement('div');
          drop.className = 'wb-menu-drop';
          drop.setAttribute('role', 'menu');
          (menus[mi] ? menus[mi].items : []).forEach(function (it) {
            if (it.text === '-') { drop.appendChild(document.createElement('hr')); return; }
            var b = document.createElement('button');
            b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = it.text;
            b.addEventListener('click', function () {
              closeMenu();
              nav.dispatchEvent(new CustomEvent('itemclicked', { detail: { item: menus[mi].text + '/' + it.text, menu: menus[mi].text, text: it.text } }));
              if (it.form) openForm(it.form);
            });
            drop.appendChild(b);
          });
          var r = btn.getBoundingClientRect();
          drop.style.left = (r.left + window.scrollX) + 'px';
          drop.style.top = (r.bottom + window.scrollY) + 'px';
          document.body.appendChild(drop);
          btn.setAttribute('aria-expanded', 'true');
          openMenu = { btn: btn, drop: drop };
          var first = drop.querySelector('button');
          if (first) first.focus();
          drop.addEventListener('keydown', function (e) {
            var list = Array.prototype.slice.call(drop.querySelectorAll('button'));
            var k = list.indexOf(document.activeElement);
            if (e.key === 'ArrowDown') { e.preventDefault(); list[(k + 1) % list.length].focus(); }
            if (e.key === 'ArrowUp') { e.preventDefault(); list[(k - 1 + list.length) % list.length].focus(); }
          });
        });
      });
    });
  }
  function initRich(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.wb-rtb-bar'), function (bar) {
      bar.addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        try { document.execCommand(b.getAttribute('data-cmd'), false, null); } catch (err) { /* old browsers */ }
        bar.nextElementSibling.dispatchEvent(new Event('input', { bubbles: true }));
      });
    });
  }
  function initCharts(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.wb-chart'), function (c) {
      var w = wrap(c);
      w.redraw();
      if (window.ResizeObserver) { var ro = new ResizeObserver(function () { w.redraw(); }); ro.observe(c); }
    });
  }

  /* ---------- open another form ---------- */
  function openForm(name, args) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error('Form names use letters, numbers and _.');
    try { sessionStorage.setItem('wb-args', JSON.stringify({ name: name, args: args || null })); } catch (e) { /* storage off */ }
    if (window.WB_PREVIEW && window.parent !== window) { window.parent.postMessage({ wb: 'open', name: name, args: args || null }, '*'); return; }
    location.href = name + (CFG.ext || '.html');
  }
  function argsFor(name) {
    if (window.WB_PREVIEW) return window.WB_ARGS || null;
    try {
      var a = JSON.parse(sessionStorage.getItem('wb-args') || 'null');
      if (a && a.name === name) return a.args;
    } catch (e) { /* ignore */ }
    var q = {};
    location.search.replace(/^\?/, '').split('&').filter(Boolean).forEach(function (kv) { var p = kv.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); });
    return Object.keys(q).length ? q : null;
  }

  function makeForm(name) {
    var el = document.getElementById(name);
    if (!el) throw new Error('Form "' + name + '" was not found on this page.');
    initTabs(el); initMenus(el); initRich(el); initCharts(el);
    var f = {
      el: el, name: name, currentId: null,
      ctl: function (n) { return wrap(document.getElementById(n)); },
      args: argsFor(name),
      open: openForm,
      timer: function (n, interval, enabled) { return makeTimer(interval, enabled); },
      get title() { var t = el.querySelector('.wb-titlebar span'); return t ? t.textContent : document.title; },
      set title(v) { var t = el.querySelector('.wb-titlebar span'); if (t) t.textContent = v; document.title = v; },
      close: function () { if (history.length > 1) history.back(); else el.style.display = 'none'; },
      /* Records: every control with DataField "table.column" */
      fields: function (table) {
        return Array.prototype.filter.call(el.querySelectorAll('[data-field]'), function (x) { return !table || x.getAttribute('data-field').split('.')[0] === table; });
      },
      getRecord: function (table) {
        var rec = {};
        f.fields(table).forEach(function (x) {
          var c = wrap(x), col = x.getAttribute('data-field').split('.').pop();
          if (c.type === 'RadioButton') { if (c.checked) rec[col] = c.text; return; }
          if (c.type === 'CheckBox') { rec[col] = c.checked; return; }
          if (c.type === 'NumericUpDown') { rec[col] = c.value; return; }
          if (c.type === 'DataGridView' || c.type === 'PictureBox') return;
          rec[col] = c.text;
        });
        return rec;
      },
      setRecord: function (rec, table) {
        rec = rec || {};
        f.currentId = rec.id != null ? rec.id : null;
        f.fields(table).forEach(function (x) {
          var c = wrap(x), col = x.getAttribute('data-field').split('.').pop();
          if (!(col in rec)) return;
          if (c.type === 'RadioButton') { c.checked = String(rec[col]) === c.text; return; }
          if (c.type === 'CheckBox') { c.checked = !!rec[col] && rec[col] !== '0'; return; }
          if (c.type === 'DataGridView') return;
          if (c.type === 'PictureBox') { if (rec[col]) c.image = rec[col]; return; }
          c.text = rec[col];
        });
      },
      clear: function (table) {
        f.currentId = null;
        f.fields(table).forEach(function (x) {
          var c = wrap(x);
          if (c.type === 'CheckBox' || c.type === 'RadioButton') c.checked = false;
          else if (c.type === 'ComboBox' || c.type === 'ListBox') c.selectedIndex = -1;
          else if (c.type !== 'DataGridView' && c.type !== 'PictureBox') c.text = '';
        });
      },
      /* Save the record: insert when new, update when loaded from a row */
      save: function (table) {
        var rec = f.getRecord(table);
        if (f.currentId != null) return data.update(table, f.currentId, rec).then(function () { return Object.assign({ id: f.currentId }, rec); });
        return data.insert(table, rec).then(function (row) { f.currentId = row && row.id != null ? row.id : null; return row; });
      },
      remove: function (table) {
        if (f.currentId == null) return Promise.resolve(false);
        return data.remove(table, f.currentId).then(function () { f.clear(table); return true; });
      }
    };
    return f;
  }

  var CONTAINERS = { TabControl: 1, GroupBox: 1, Panel: 1 };
  function wire(ctl, evt, fn, domEvt) {
    if (!ctl || typeof fn !== 'function') return;
    ctl.on(domEvt, function (e) {
      /* events of controls inside a container are not the container's own events */
      if (CONTAINERS[ctl.type] && e && e.target && e.target.closest && e.target.closest('[id]') !== ctl.el) return;
      var arg = e && e.detail && typeof e.detail === 'object' ? Object.assign({ originalEvent: e }, e.detail) : e;
      try {
        var r = fn.call(ctl, ctl, arg);
        if (r && typeof r.catch === 'function') r.catch(report);
      } catch (err) { report(err); }
    });
  }
  function report(err) {
    console.error(err);
    msgBox(err && err.message ? err.message : String(err), 'Error');
  }
  function ready(fn) {
    if (typeof fn !== 'function') return;
    var run = function () {
      try { var r = fn(); if (r && typeof r.catch === 'function') r.catch(report); } catch (e) { report(e); }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else setTimeout(run, 0);
  }

  window.WB = { version: '1.1', form: makeForm, open: openForm, wrap: wrap, wire: wire, ready: ready, report: report, MessageBox: MessageBox, data: data, api: api, auth: auth };
  window.MessageBox = MessageBox;
  window.data = data;
  window.api = api;
  window.auth = auth;
}
if (typeof window !== 'undefined' && !window.WB_NO_AUTORUN) WBRuntime();
