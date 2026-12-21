/* WebBasic runtime. This function's source is copied into every exported project as common.js,
   and it also runs inside the Preview. Keep it free of outside dependencies. */
function WBRuntime() {
  'use strict';
  if (window.WB && window.WB.version) return;
  var CFG = window.WB_CONFIG || { provider: 'local' };
  /* This page is shown inside "Open a page as a pop-up" on another page: it talks to that page */
  /* '1' = in a pop-up box, 'in' = inside a panel or div, '' = a normal page */
  var IN_POP = window.parent !== window ? (window.WB_IN_POP ? String(window.WB_IN_POP) : ((location.search.match(/[?&]wbpop=(1|in)(&|$)/) || [])[1] || '')) : '';
  function toHost(m) { m.wb = 'pop'; try { window.parent.postMessage(m, '*'); } catch (e) { /* ignore */ } }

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
    var mem = null, memOnly = false;
    /* Read the store each time: a page in a pop-up (or another tab) may have saved to it */
    function load() {
      if (memOnly && mem) return mem;
      try { var raw = localStorage.getItem(KEY); mem = JSON.parse(raw || '{}') || {}; } catch (e) { mem = mem || {}; memOnly = true; }
      return mem;
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { memOnly = true; /* storage blocked or full: keep in memory */ } }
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
  /* Preview: a page in a pop-up uses the test store of the page under it */
  if (IN_POP && window.WB_PREVIEW && provider.name === 'local') provider = hostProvider();
  function hostProvider() {
    var waiting = {}, n = 0;
    window.addEventListener('message', function (e) {
      var d = e.data;
      if (e.source !== window.parent || !d || d.wb !== 'popdata' || !waiting[d.id]) return;
      var w = waiting[d.id]; delete waiting[d.id];
      if (d.ok) w[0](d.v); else w[1](new Error(d.err || 'Could not reach the data.'));
    });
    function call(op) {
      return function () {
        var args = Array.prototype.slice.call(arguments), id = ++n;
        return new Promise(function (ok, bad) { waiting[id] = [ok, bad]; toHost({ ev: 'data', id: id, op: op, args: args }); });
      };
    }
    return { name: 'local', list: call('list'), get: call('get'), insert: call('insert'), update: call('update'), remove: call('remove') };
  }

  var data = {
    get provider() { return provider.name; },
    get client() { return provider.client; },
    list: function (t) { return provider.list(t); },
    get: function (t, id) { return provider.get(t, id); },
    insert: function (t, obj) { return provider.insert(t, obj); },
    update: function (t, id, obj) { return provider.update(t, id, obj); },
    remove: function (t, id) { return provider.remove(t, id); },
    /* rows whose column equals the value (filtered after loading, works with every database) */
    where: function (t, col, val) { return provider.list(t).then(function (rows) { return (rows || []).filter(function (r) { return r && String(r[col]) === String(val); }); }); }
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
    if (el.hasAttribute && el.hasAttribute('data-wbtag')) return 'Tag_' + el.getAttribute('data-wbtag');
    var c = el.classList;
    if (c.contains('wb-btn')) return 'Button';
    if (c.contains('wb-lbl')) return 'Label';
    if (c.contains('wb-txt')) return 'TextBox';
    if (c.contains('wb-chk')) return 'CheckBox';
    if (c.contains('wb-rdo')) return 'RadioButton';
    if (c.contains('wb-cbo')) return 'ComboBox';
    if (c.contains('wb-lst')) return 'ListBox';
    if (c.contains('wb-date')) return 'DateTimePicker';
    if (c.contains('wb-upl')) return 'FileUpload';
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
    if (c.contains('wb-gal')) return 'Gallery';
    return 'Control';
  }

  /* ---------------- Upload control ---------------- */
  function uplValue(el) {
    var f = el.__wbFiles || [];
    if (!f.length) return '';
    if (el.hasAttribute('data-multiple')) return JSON.stringify(f.map(function (x) { return { name: x.name, url: x.url }; }));
    return f[0].url;
  }
  function uplShow(el, files) {
    el.__wbFiles = files;
    var name = files.map(function (x) { return x.name; }).join(', ');
    el.setAttribute('data-name', name);
    var n = el.querySelector('.wb-upl-name');
    if (n) n.textContent = name || n.getAttribute('data-empty') || '';
    var th = el.querySelector('.wb-upl-thumb'), first = files[0];
    if (th) {
      if (first && /^data:image\/|\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(first.url)) { th.src = first.url; th.hidden = false; }
      else { th.hidden = true; th.removeAttribute('src'); }
    }
    var h = el.querySelector('input[type=hidden]');
    if (h) h.value = uplValue(el);
  }
  function uplSet(el, v) {
    var files = [];
    if (Array.isArray(v)) files = v;
    else if (v) {
      var s = String(v);
      if (s.charAt(0) === '[') { try { files = JSON.parse(s); } catch (e) { files = []; } }
      else files = [s];
    }
    files = files.map(function (x) {
      if (typeof x === 'string') return { name: x.indexOf('data:') === 0 ? 'Saved file' : decodeURIComponent(x.split('/').pop().split('?')[0]), url: x };
      return { name: x.name || 'file', url: x.url || '' };
    });
    uplShow(el, files);
  }
  function uplRead(file, shrink) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onerror = function () { reject(new Error('Could not read ' + file.name)); };
      r.onload = function () {
        var url = r.result;
        if (!shrink || !/^image\/(jpeg|png|webp)$/.test(file.type)) { resolve(url); return; }
        var img = new Image();
        img.onerror = function () { resolve(url); };
        img.onload = function () {
          var max = 1600, w = img.naturalWidth, h = img.naturalHeight;
          if (w <= max && h <= max) { resolve(url); return; }
          var k = Math.min(max / w, max / h), cv = document.createElement('canvas');
          cv.width = Math.round(w * k); cv.height = Math.round(h * k);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          var out = file.type === 'image/png' ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.85);
          resolve(out.length < url.length ? out : url);
        };
        img.src = url;
      };
      r.readAsDataURL(file);
    });
  }
  function uplInit(el) {
    if (el.__wbUpl) return;
    el.__wbUpl = true;
    var h = el.querySelector('input[type=hidden]');
    if (h && h.value) uplSet(el, h.value);
    var inp = el.querySelector('.wb-upl-input');
    if (!inp) return;
    var maxKb = Number(el.getAttribute('data-max-kb')) || 0, shrink = el.hasAttribute('data-shrink');
    inp.addEventListener('change', function () {
      var list = Array.prototype.slice.call(inp.files || []);
      inp.value = '';
      if (!list.length) return;
      Promise.all(list.map(function (f) { return uplRead(f, shrink).then(function (url) { return { name: f.name, url: url }; }); })).then(function (files) {
        var big = files.filter(function (x) { return maxKb && x.url.length * 0.75 / 1024 > maxKb; });
        if (big.length) { MessageBox.show(big[0].name + ' is too big. The largest file allowed is ' + maxKb + ' KB.', 'Upload'); return; }
        uplShow(el, files);
        el.classList.remove('wb-invalid');
        el.dispatchEvent(new CustomEvent('filechosen', { bubbles: true }));
      }).catch(function (e) { MessageBox.show(e.message, 'Upload'); });
    });
  }
  (function () {
    function all() { Array.prototype.forEach.call(document.querySelectorAll('.wb-upl'), function (el) { uplInit(el); }); }
    if (document.readyState !== 'loading') all(); else document.addEventListener('DOMContentLoaded', all);
  })();

  /* ---------- show and hide: Visible, show effects and pop-ups ---------- */
  var FX = {
    fade: [{ opacity: 0 }, { opacity: 1 }],
    'slide-down': [{ opacity: 0, transform: 'translateY(-28px)' }, { opacity: 1, transform: 'none' }],
    'slide-up': [{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }],
    'slide-left': [{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }],
    'slide-right': [{ opacity: 0, transform: 'translateX(-40px)' }, { opacity: 1, transform: 'none' }],
    zoom: [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }]
  };
  var popStack = [];
  function calm() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function isShown(el) { return !el.classList.contains('wb-hide') && el.style.display !== 'none'; }
  function play(el, frames, ms, back, done) {
    if (el.__wbAnim) { try { el.__wbAnim.cancel(); } catch (e) { /* ignore */ } el.__wbAnim = null; }
    if (!frames || calm() || !el.animate) { if (done) done(); return; }
    var a = el.animate(back ? frames.slice().reverse() : frames, { duration: ms, easing: back ? 'ease-in' : 'ease-out' });
    el.__wbAnim = a;
    a.onfinish = function () { el.__wbAnim = null; if (done) done(); };
  }
  function setVisible(el, v) {
    if (!el) return;
    v = !!v;
    var was = isShown(el), pop = el.classList.contains('wb-popup');
    var fx = FX[el.getAttribute('data-effect')] || (pop ? FX.zoom : null);
    if (v) {
      hideOthers(el);
      if (el.__wbAnim) { try { el.__wbAnim.cancel(); } catch (e) { /* ignore */ } el.__wbAnim = null; }
      el.classList.remove('wb-hide');
      el.style.display = '';
      if (was) return;
      if (pop) popOpened(el);
      play(el, fx, 220, false);
      el.dispatchEvent(new CustomEvent('shown'));
      return;
    }
    if (!was) { el.classList.add('wb-hide'); return; }
    if (pop) popClosing(el);
    play(el, fx, 150, true, function () {
      el.classList.add('wb-hide');
      el.style.display = '';
      if (pop) popClosed(el);
      el.dispatchEvent(new CustomEvent('hidden'));
    });
  }
  /* "Hide when another one opens": showing one of these boxes hides the others (not the ones it sits in or holds) */
  function hideOthers(el) {
    if (!el || !el.hasAttribute || !el.hasAttribute('data-auto-hide')) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-auto-hide]'), function (x) {
      if (x === el || x.contains(el) || el.contains(x) || !isShown(x)) return;
      setVisible(x, false);
    });
  }
  function popOpened(el) {
    var bg = document.createElement('div');
    bg.className = 'wb-popup-bg';
    bg.setAttribute('aria-hidden', 'true');
    el.parentNode.insertBefore(bg, el);
    bg.addEventListener('click', function () { if (el.hasAttribute('data-close-outside')) setVisible(el, false); });
    play(bg, FX.fade, 200, false);
    el.__wbBg = bg;
    el.__wbFocus = document.activeElement;
    popStack = popStack.filter(function (x) { return x !== el; }).concat([el]);
    document.body.classList.add('wb-popup-open');
    var first = el.querySelector('input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),[contenteditable="true"],button:not(.wb-popup-x):not([disabled]),a[href]') || el.querySelector('.wb-popup-x');
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    try { (first || el).focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
  function popClosing(el) {
    var bg = el.__wbBg;
    el.__wbBg = null;
    if (bg) play(bg, FX.fade, 150, true, function () { bg.remove(); });
  }
  function popClosed(el) {
    popStack = popStack.filter(function (x) { return x !== el; });
    if (!popStack.length) document.body.classList.remove('wb-popup-open');
    var back = el.__wbFocus;
    el.__wbFocus = null;
    if (back && back.focus && document.contains(back)) { try { back.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !popStack.length) return;
      var top = popStack[popStack.length - 1];
      if (top.hasAttribute('data-close-outside')) { e.preventDefault(); setVisible(top, false); }
    });
    document.addEventListener('click', function (e) {
      var x = e.target.closest && e.target.closest('.wb-popup-x');
      if (x) setVisible(x.closest('.wb-popup'), false);
    });
  }
  function copyOld(txt) {
    var ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { /* ignore */ } ta.remove();
  }
  /* The words next to a box: its label on the same line, its placeholder, or its name */
  function fieldLabel(x) {
    if (x.classList.contains('wb-chk') || x.classList.contains('wb-rdo')) { var sp = x.querySelector('span'); return sp ? sp.textContent : x.id; }
    var r = x.getBoundingClientRect(), best = null, bd = 1e9;
    Array.prototype.forEach.call(document.querySelectorAll('.wb-lbl'), function (l) {
      var q = l.getBoundingClientRect();
      if (!q.width || q.right > r.left + 4 || Math.abs((q.top + q.bottom) / 2 - (r.top + r.bottom) / 2) > Math.max(12, r.height / 2)) return;
      var d = r.left - q.right; if (d < bd) { bd = d; best = l; }
    });
    var t = best ? best.textContent.replace(/[:\s]+$/, '') : (x.getAttribute('placeholder') || x.id);
    return t || x.id;
  }
  /* ---------- Gallery: slideshow with arrows, dots and auto play; grid opens a big picture ---------- */
  function galList(el) {
    return Array.prototype.map.call(el.querySelectorAll('.wb-gal-item'), function (fg) {
      var im = fg.querySelector('img'), cap = fg.querySelector('figcaption');
      return { src: im ? im.getAttribute('src') : '', caption: cap ? cap.textContent : '' };
    });
  }
  function galInit(el) {
    if (el.__gal) return el.__gal;
    var g = el.__gal = { i: 0, timer: 0, paused: false };
    var grid = el.classList.contains('wb-gal-grid');
    el.addEventListener('click', function (e) {
      if (e.target.closest('.wb-gal-prev')) { galGo(el, g.i - 1); galPlay(el); return; }
      if (e.target.closest('.wb-gal-next')) { galGo(el, g.i + 1); galPlay(el); return; }
      var d = e.target.closest('.wb-gal-dots button');
      if (d) { galGo(el, Array.prototype.indexOf.call(d.parentNode.children, d)); galPlay(el); return; }
      var it = e.target.closest('.wb-gal-item');
      if (it && grid) lightbox(galList(el), Number(it.getAttribute('data-i')) || 0);
    });
    if (grid) {
      Array.prototype.forEach.call(el.querySelectorAll('.wb-gal-item'), function (it) { it.tabIndex = 0; it.setAttribute('role', 'button'); });
      el.addEventListener('keydown', function (e) { var it = e.target.closest('.wb-gal-item'); if (it && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); lightbox(galList(el), Number(it.getAttribute('data-i')) || 0); } });
    } else {
      el.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') { galGo(el, g.i - 1); galPlay(el); } if (e.key === 'ArrowRight') { galGo(el, g.i + 1); galPlay(el); } });
      el.addEventListener('mouseenter', function () { g.paused = true; });
      el.addEventListener('mouseleave', function () { g.paused = false; });
      el.addEventListener('focusin', function () { g.paused = true; });
      el.addEventListener('focusout', function () { g.paused = false; });
      galPlay(el);
    }
    return g;
  }
  function galPlay(el) {
    var g = el.__gal, sec = Number(el.getAttribute('data-auto')) || 0;
    if (g.timer) clearInterval(g.timer);
    g.timer = 0;
    if (!sec || calm() || el.classList.contains('wb-gal-grid')) return;
    g.timer = setInterval(function () { if (!g.paused && !document.hidden && el.getClientRects().length) galGo(el, g.i + 1); }, sec * 1000);
  }
  function galGo(el, i) {
    var g = galInit(el);
    var items = el.querySelectorAll('.wb-gal-item');
    if (!items.length) return;
    var n = items.length, k = ((i % n) + n) % n;
    var changed = k !== g.i;
    g.i = k;
    Array.prototype.forEach.call(items, function (x, j) { x.classList.toggle('on', j === k); x.setAttribute('aria-hidden', j === k || el.classList.contains('wb-gal-grid') ? 'false' : 'true'); });
    Array.prototype.forEach.call(el.querySelectorAll('.wb-gal-dots button'), function (d, j) { if (j === k) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    if (changed) el.dispatchEvent(new CustomEvent('picturechanged', { detail: { index: k, picture: galList(el)[k] } }));
  }
  function galSet(el, list) {
    var grid = el.classList.contains('wb-gal-grid');
    var track = el.querySelector('.wb-gal-track');
    track.innerHTML = '';
    list.forEach(function (x, i) {
      var fg = document.createElement('figure'); fg.className = 'wb-gal-item' + (i === 0 ? ' on' : ''); fg.setAttribute('data-i', i);
      if (grid) { fg.tabIndex = 0; fg.setAttribute('role', 'button'); }
      var im = document.createElement('img'); im.src = x.src; im.alt = x.caption || ''; im.draggable = false; if (i > 1) im.loading = 'lazy'; fg.appendChild(im);
      if (x.caption) { var fc = document.createElement('figcaption'); fc.textContent = x.caption; fg.appendChild(fc); }
      track.appendChild(fg);
    });
    var empty = el.querySelector('.wb-gal-empty'); if (empty) empty.hidden = list.length > 0;
    var dots = el.querySelector('.wb-gal-dots');
    if (dots) { dots.innerHTML = ''; list.forEach(function (x, i) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Picture ' + (i + 1)); if (!i) b.setAttribute('aria-current', 'true'); dots.appendChild(b); }); }
    var g = galInit(el); g.i = 0; galPlay(el);
  }
  function lightbox(list, i) {
    if (!list.length) return;
    var back = document.activeElement;
    var lb = document.createElement('div');
    lb.className = 'wb-lightbox'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Picture');
    lb.innerHTML = '<figure><img alt=""><figcaption></figcaption></figure><button type="button" class="wb-lb-x" aria-label="Close">&#10005;</button>' + (list.length > 1 ? '<button type="button" class="wb-lb-prev" aria-label="Previous picture">&#8249;</button><button type="button" class="wb-lb-next" aria-label="Next picture">&#8250;</button>' : '');
    var show = function () { i = ((i % list.length) + list.length) % list.length; lb.querySelector('img').src = list[i].src; lb.querySelector('img').alt = list[i].caption || ''; lb.querySelector('figcaption').textContent = list[i].caption || ''; };
    var close = function () { document.removeEventListener('keydown', key, true); lb.remove(); if (back && back.focus) try { back.focus(); } catch (e) { /* ignore */ } };
    var key = function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === 'ArrowLeft') { i--; show(); } else if (e.key === 'ArrowRight') { i++; show(); } };
    lb.addEventListener('click', function (e) {
      if (e.target.closest('.wb-lb-x') || e.target === lb) close();
      else if (e.target.closest('.wb-lb-prev')) { i--; show(); } else if (e.target.closest('.wb-lb-next')) { i++; show(); }
    });
    document.addEventListener('keydown', key, true);
    show();
    document.body.appendChild(lb);
    lb.querySelector('.wb-lb-x').focus();
  }
  /* A short notice at the bottom of the screen, like Saved. */
  function toast(text) {
    var t = document.createElement('div');
    t.className = 'wb-toast';
    t.setAttribute('role', 'status');
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; setTimeout(function () { t.remove(); }, 350); }, 1800);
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
    /* search and pages (Properties > Search and pages) */
    var gridQuery = '', gridPage = 0;
    var gridSize = Math.max(0, parseInt(el.getAttribute('data-page-size') || '0', 10) || 0);
    /* column kinds: text, checkbox, button, picture, number, money, date */
    var colSpec = null;
    try { colSpec = JSON.parse(el.getAttribute('data-colspec') || 'null'); } catch (e) { colSpec = null; }
    var ctl = {
      el: el, type: type, name: el.id,
      get text() {
        if (type === 'FileUpload') return el.getAttribute('data-name') || '';
        if (type === 'TextBox' || type === 'DateTimePicker' || type === 'NumericUpDown') return el.value;
        if (type === 'RichTextBox') return rtbBody.innerText;
        if (type === 'StatusStrip') { var sp = el.querySelector('span'); return sp ? sp.textContent : ''; }
        if (type === 'TabControl') { var t = el.querySelector('.wb-tabhead [aria-selected="true"]'); return t ? t.textContent : ''; }
        if (type === 'ComboBox' || type === 'ListBox') return el.selectedIndex >= 0 ? el.options[el.selectedIndex].text : '';
        if (type === 'CheckBox' || type === 'RadioButton') return el.querySelector('span').textContent;
        if (type === 'GroupBox') return el.querySelector('.wb-grp-title').textContent;
        return el.textContent;
      },
      set text(v) {
        if (type === 'FileUpload') { uplInit(el); uplSet(el, v); return; }
        v = v == null ? '' : String(v);
        if (type === 'TextBox' || type === 'DateTimePicker' || type === 'NumericUpDown') { el.value = v; return; }
        if (type === 'RichTextBox') { rtbBody.textContent = v; return; }
        if (type === 'StatusStrip') { ctl.setPanel(0, v); return; }
        if (type === 'ComboBox' || type === 'ListBox') { for (var i = 0; i < el.options.length; i++) if (el.options[i].text === v) { el.selectedIndex = i; return; } return; }
        if (type === 'CheckBox' || type === 'RadioButton') { el.querySelector('span').textContent = v; return; }
        if (type === 'GroupBox') { el.querySelector('.wb-grp-title').textContent = v; el.setAttribute('aria-label', v); return; }
        el.textContent = v;
      },
      /* Upload: the chosen files, each { name, url } (url is the file itself, as a data: address) */
      get files() { return type === 'FileUpload' ? (el.__wbFiles || []).slice() : []; },
      get value() {
        if (type === 'FileUpload') return uplValue(el);
        if ((type === 'ComboBox' || type === 'ListBox') && el.hasAttribute('data-value-member')) return ctl.selectedValue;
        if (type === 'NumericUpDown') return el.value === '' ? 0 : Number(el.value);
        if (type === 'CheckBox') return inner.checked;
        if (type === 'ProgressBar') return el.value;
        return ctl.text;
      },
      set value(v) {
        if (type === 'FileUpload') { uplInit(el); uplSet(el, v); return; }
        if ((type === 'ComboBox' || type === 'ListBox') && el.hasAttribute('data-value-member')) { ctl.selectedValue = v; return; }
        if (type === 'CheckBox') { inner.checked = !!v; return; }
        if (type === 'ProgressBar') { el.value = Number(v) || 0; return; }
        ctl.text = v;
      },
      get enabled() { return !(inner || el).disabled; },
      set enabled(v) { (inner || el).disabled = !v; el.classList.toggle('wb-disabled', !v); },
      get visible() { return isShown(el); },
      set visible(v) { setVisible(el, v); },
      /* show(), hide() and toggle(): the same as visible = true / false, easier to read */
      show: function () { setVisible(el, true); return ctl; },
      hide: function () { setVisible(el, false); return ctl; },
      toggle: function () { setVisible(el, !isShown(el)); return ctl; },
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
      /* the saved value of the picked item: the ValueMember column (for example the id) or the text */
      get selectedValue() { if (!el.options || el.selectedIndex < 0) return el.getAttribute('data-pending') || ''; return el.options[el.selectedIndex].value; },
      set selectedValue(v) {
        if (!el.options) return;
        v = v == null ? '' : String(v);
        for (var i = 0; i < el.options.length; i++) if (el.options[i].value === v || (!el.hasAttribute('data-value-member') && el.options[i].text === v)) { el.selectedIndex = i; el.removeAttribute('data-pending'); return; }
        el.selectedIndex = -1;
        if (v !== '') el.setAttribute('data-pending', v); else el.removeAttribute('data-pending');
      },
      /* ListSource: fill the list from a table */
      loadItems: function () {
        var src = el.getAttribute('data-list-source');
        if (!src || !el.options) return Promise.resolve(ctl.items);
        var t = src.split('.')[0], col = src.split('.')[1], vm = el.getAttribute('data-value-member') || col;
        var keep = ctl.selectedValue;
        return data.list(t).then(function (rows) {
          rows = (rows || []).filter(function (r) { return r && r[col] != null && r[col] !== ''; });
          rows.sort(function (a, b) { return String(a[col]).localeCompare(String(b[col])); });
          el.innerHTML = '';
          rows.forEach(function (r) { var o = document.createElement('option'); o.textContent = r[col]; o.value = r[vm] == null ? r[col] : r[vm]; el.appendChild(o); });
          ctl.selectedValue = keep;
          return ctl.items;
        });
      },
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
      /* Gallery: the pictures as [{ src, caption }], the one showing, next() and prev() */
      get pictures() { return type === 'Gallery' ? galList(el) : []; },
      set pictures(list) { if (type === 'Gallery') galSet(el, (list || []).map(function (x) { return typeof x === 'string' ? { src: x, caption: '' } : { src: x.src || x.url || '', caption: x.caption || '' }; })); },
      get index() { return type === 'Gallery' ? galInit(el).i : -1; },
      set index(i) { if (type === 'Gallery') galGo(el, i); },
      next: function () { if (type === 'Gallery') galGo(el, galInit(el).i + 1); },
      prev: function () { if (type === 'Gallery') galGo(el, galInit(el).i - 1); },
      get selectedRow() { return gridRows[gridSel] || null; },
      get dataSource() { return gridRows.slice(); },
      set dataSource(arr) {
        if (type === 'Gallery') {
          var gcol = (el.getAttribute('data-field') || '').split('.')[1], cf = el.getAttribute('data-caption-field');
          galSet(el, (Array.isArray(arr) ? arr : []).map(function (r) {
            var v = r && gcol ? r[gcol] : r;
            if (typeof v === 'string' && v.charAt(0) === '[') { try { v = (JSON.parse(v)[0] || {}).url; } catch (e) { v = ''; } }
            return { src: v || '', caption: r && cf ? String(r[cf] == null ? '' : r[cf]) : '' };
          }).filter(function (x) { return x.src; }));
          return;
        }
        if (type === 'Chart') {
          var rows = Array.isArray(arr) ? arr : [];
          var lf = el.getAttribute('data-label-field'), vf = el.getAttribute('data-value-field');
          var keys = rows[0] ? Object.keys(rows[0]) : [];
          lf = lf || keys.filter(function (k) { return k !== 'id'; })[0] || keys[0];
          vf = vf || keys.filter(function (k) { return k !== lf && k !== 'id' && !isNaN(Number(rows[0][k])); })[0];
          ctl.setData(rows.map(function (r) { return r[lf]; }), rows.map(function (r) { return Number(r[vf]) || 0; }));
          return;
        }
        gridRows = Array.isArray(arr) ? arr.slice() : []; gridSel = -1; gridPage = 0; renderGrid();
        el.dispatchEvent(new CustomEvent('wbdata'));
      },
      get columns() { return gridCols(); },
      /* Export and print the rows shown in the grid */
      toCsv: function () { return toCsv(gridCols(), gridRows); },
      exportCsv: function (file) { download(fileName(file, ctl.name, 'csv'), new Blob(['\ufeff' + toCsv(gridCols(), gridRows)], { type: 'text/csv;charset=utf-8' })); },
      exportExcel: function (file) { download(fileName(file, ctl.name, 'xlsx'), xlsxBlob(gridCols(), gridRows, ctl.name)); },
      print: function (title) { printHtml(title || document.title, '<h1>' + escH(title || document.title) + '</h1>' + tableHtml(gridCols(), gridRows)); },
      /* Master-detail: load the rows that belong to the master's picked row */
      loadDetail: function () {
        var t = el.getAttribute('data-table'), key = el.getAttribute('data-detail-key'), mEl = document.getElementById(el.getAttribute('data-master') || '');
        if (!t || !key || !mEl) return Promise.resolve([]);
        var m = wrap(mEl), id = m.type === 'DataGridView' ? (m.selectedRow ? m.selectedRow.id : null) : m.selectedValue;
        if (id == null || id === '') { ctl.dataSource = []; return Promise.resolve([]); }
        return data.where(t, key, id).then(function (rows) { ctl.dataSource = rows; return rows; });
      },
      addRow: function (row) { gridRows.push(row); renderGrid(); },
      removeRow: function (i) { if (i == null) i = gridSel; if (i < 0 || i >= gridRows.length) return; gridRows.splice(i, 1); gridSel = -1; renderGrid(); },
      sum: function (col) { return gridRows.reduce(function (a, r) { return a + (Number(Array.isArray(r) ? r[gridCols().indexOf(col)] : r[col]) || 0); }, 0); },
      clearRows: function () { gridRows = []; gridSel = -1; renderGrid(); },
      /* Search: show only rows with this text in any column ('' shows all) */
      search: function (text) {
        gridQuery = String(text == null ? '' : text).trim().toLowerCase(); gridPage = 0;
        var box = el.querySelector('.wb-grid-find'); if (box && box.value !== String(text == null ? '' : text)) box.value = text == null ? '' : text;
        renderGrid();
      },
      get searchText() { return gridQuery; },
      /* Rows shown now (after the search), and the page */
      get shownRows() { return gridView().map(function (i) { return gridRows[i]; }); },
      get page() { return gridPage + 1; },
      set page(n) { gridPage = Math.max(0, (parseInt(n, 10) || 1) - 1); renderGrid(); },
      get pageSize() { return gridSize; },
      set pageSize(n) { gridSize = Math.max(0, parseInt(n, 10) || 0); gridPage = 0; renderGrid(); }
    };
    function drawChart() {
      if (type !== 'Chart' || !window.WBChartSvg) return;
      el.innerHTML = window.WBChartSvg(el.clientWidth || 300, el.clientHeight || 200, el.getAttribute('data-type'), chartLabels, chartValues, el.getAttribute('data-title'));
    }
    function gridCols() {
      if (colSpec) return colSpec.map(function (c) { return c.field; });
      var attr = el.getAttribute('data-columns');
      var cols = attr ? attr.split(',').filter(Boolean) : [];
      if (!cols.length && gridRows[0]) cols = Array.isArray(gridRows[0]) ? gridRows[0].map(function (_, i) { return 'Column' + (i + 1); }) : Object.keys(gridRows[0]);
      return cols;
    }
    function renderGrid() {
      if (type !== 'DataGridView') return;
      var cols = gridCols();
      var thead = el.querySelector('thead');
      thead.innerHTML = '<tr>' + (colSpec || cols.map(function (c) { return { field: c, header: c, kind: 'text' }; })).map(function (c) {
        var k = c.kind === 'checkbox' || c.kind === 'button' ? ' class="wb-col-' + c.kind + '"' : c.kind === 'number' || c.kind === 'money' ? ' class="wb-col-num"' : '';
        return '<th' + k + '>' + escH(c.header) + '</th>';
      }).join('') + '</tr>';
      var tb = el.querySelector('tbody');
      tb.innerHTML = '';
      var view = gridView();
      var pages = gridSize ? Math.max(1, Math.ceil(view.length / gridSize)) : 1;
      if (gridPage >= pages) gridPage = pages - 1;
      var part = gridSize ? view.slice(gridPage * gridSize, gridPage * gridSize + gridSize) : view;
      part.forEach(function (i) {
        var r = gridRows[i];
        var tr = document.createElement('tr');
        tr.setAttribute('data-i', i);
        if (i === gridSel) tr.className = 'wb-sel';
        cols.forEach(function (c, ci) {
          var td = document.createElement('td');
          var v = Array.isArray(r) ? r[ci] : r[c];
          var sp = colSpec && colSpec[ci];
          if (sp && sp.kind !== 'text' && cellKind(td, sp, v)) { tr.appendChild(td); return; }
          /* Uploaded files: a small picture, or the word File, never the whole file as text */
          var sv = typeof v === 'string' ? v : '';
          if (/^data:image\//.test(sv)) { var im = document.createElement('img'); im.src = sv; im.alt = ''; im.style.cssText = 'height:24px;width:auto;display:block;border-radius:2px'; td.appendChild(im); }
          else if (/^data:/.test(sv)) td.textContent = 'File';
          else if (/^\[\{"name"/.test(sv)) { try { td.textContent = JSON.parse(sv).map(function (x) { return x.name; }).join(', '); } catch (e) { td.textContent = 'Files'; } }
          else td.textContent = v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v);
          tr.appendChild(td);
        });
        tb.appendChild(tr);
      });
      if (gridQuery && !view.length && gridRows.length) {
        var none = document.createElement('tr'), ntd = document.createElement('td');
        ntd.colSpan = Math.max(1, cols.length); ntd.className = 'wb-grid-none'; ntd.textContent = 'No rows match "' + gridQuery + '".';
        none.appendChild(ntd); tb.appendChild(none);
      }
      drawPager(view.length, pages);
    }
    /* A cell of a special column; false = draw it as text */
    function cellKind(td, sp, v) {
      if (sp.kind === 'checkbox') {
        td.className = 'wb-col-checkbox';
        var cb = document.createElement('input'); cb.type = 'checkbox';
        cb.checked = v === true || v === 1 || /^(1|true|yes|y|on|x)$/i.test(String(v == null ? '' : v));
        cb.setAttribute('aria-label', sp.header);
        td.appendChild(cb); return true;
      }
      if (sp.kind === 'button') {
        td.className = 'wb-col-button';
        var b = document.createElement('button'); b.type = 'button'; b.className = 'wb-cellbtn' + (sp.does === 'delete' ? ' wb-danger' : '');
        b.textContent = sp.header; td.appendChild(b); return true;
      }
      if (sp.kind === 'picture') {
        var src = typeof v === 'string' ? v : '';
        if (src.charAt(0) === '[') { try { src = (JSON.parse(src)[0] || {}).url || ''; } catch (e) { src = ''; } }
        if (src) { var im = document.createElement('img'); im.src = src; im.alt = ''; im.style.cssText = 'height:32px;width:auto;max-width:64px;object-fit:cover;display:block;border-radius:3px'; td.appendChild(im); }
        return true;
      }
      if ((sp.kind === 'number' || sp.kind === 'money') && v !== '' && v != null && !isNaN(Number(v))) {
        td.className = 'wb-col-num';
        var n = Number(v);
        td.textContent = sp.kind === 'money' ? (CFG.currency || '') + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : n.toLocaleString();
        return true;
      }
      if (sp.kind === 'date' && v) {
        var d = new Date(String(v).length === 10 ? v + 'T00:00:00' : v);
        if (!isNaN(d)) { td.textContent = d.toLocaleDateString(); return true; }
      }
      return false;
    }
    /* Which rows (their numbers in gridRows) pass the search */
    function gridView() {
      var out = [];
      var cols = gridCols();
      gridRows.forEach(function (r, i) {
        if (gridQuery) {
          var hay = (Array.isArray(r) ? r : cols.map(function (c) { return r[c]; })).map(function (v) {
            var sv = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
            return /^data:/.test(sv) ? '' : sv;
          }).join('\u0001').toLowerCase();
          if (hay.indexOf(gridQuery) < 0) return;
        }
        out.push(i);
      });
      return out;
    }
    function drawPager(count, pages) {
      var pg = el.querySelector('.wb-grid-pager');
      if (!pg) return;
      pg.innerHTML = '';
      var info = document.createElement('span');
      info.className = 'wb-grid-count';
      info.textContent = count + (count === 1 ? ' row' : ' rows');
      pg.appendChild(info);
      if (pages <= 1) return;
      var btn = function (label, page, opts) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = label;
        if (opts && opts.aria) b.setAttribute('aria-label', opts.aria);
        if (page === gridPage) { b.setAttribute('aria-current', 'page'); }
        if (page < 0 || page >= pages || (opts && opts.off)) b.disabled = true;
        b.setAttribute('data-page', page);
        pg.appendChild(b);
      };
      btn('\u2039', gridPage - 1, { aria: 'Previous page' });
      var nums = [];
      for (var n = 0; n < pages; n++) if (n === 0 || n === pages - 1 || Math.abs(n - gridPage) <= 1) nums.push(n);
      nums.forEach(function (n, k) {
        if (k && n - nums[k - 1] > 1) { var gap = document.createElement('span'); gap.textContent = '\u2026'; gap.className = 'wb-grid-gap'; pg.appendChild(gap); }
        btn(String(n + 1), n, { aria: 'Page ' + (n + 1) });
      });
      btn('\u203a', gridPage + 1, { aria: 'Next page' });
    }
    if (type === 'DataGridView') {
      el.addEventListener('click', function (e) {
        var xb = e.target.closest('.wb-grid-bar button');
        if (xb) { var x = xb.getAttribute('data-x'); if (x === 'csv') ctl.exportCsv(); else if (x === 'xlsx') ctl.exportExcel(); else ctl.print(); return; }
        if (e.target.closest('td.wb-col-checkbox input')) return;
        var cbtn = e.target.closest('.wb-cellbtn');
        if (cbtn) {
          var btr = cbtn.closest('tr'), bi = Number(btr.getAttribute('data-i')), bci = cbtn.closest('td').cellIndex;
          var bsp = (colSpec && colSpec[bci]) || {};
          gridSel = bi;
          Array.prototype.forEach.call(btr.parentElement.children, function (x) { x.classList.toggle('wb-sel', x === btr); });
          var bdet = { rowIndex: bi, columnIndex: bci, row: gridRows[bi], column: bsp.header, does: bsp.does, target: bsp.target };
          el.dispatchEvent(new CustomEvent('cellbutton', { detail: bdet }));
          el.dispatchEvent(new CustomEvent('cellbuttonclick', { detail: bdet }));
          return;
        }
        var pb = e.target.closest('.wb-grid-pager button[data-page]');
        if (pb) { gridPage = Number(pb.getAttribute('data-page')) || 0; renderGrid(); var sc = el.querySelector('.wb-grid-pager button[aria-current]'); if (sc) sc.focus(); el.scrollTop = 0; return; }
        var td = e.target.closest('td');
        if (!td || td.classList.contains('wb-grid-none')) return;
        var tr = td.parentElement;
        var i = tr.hasAttribute('data-i') ? Number(tr.getAttribute('data-i')) : Array.prototype.indexOf.call(tr.parentElement.children, tr);
        var changed = i !== gridSel;
        gridSel = i;
        Array.prototype.forEach.call(tr.parentElement.children, function (x) { x.classList.toggle('wb-sel', x === tr); });
        var detail = { rowIndex: i, columnIndex: td.cellIndex, row: gridRows[i], column: gridCols()[td.cellIndex] };
        if (changed) el.dispatchEvent(new CustomEvent('rowenter', { detail: detail }));
        el.dispatchEvent(new CustomEvent('cellclick', { detail: detail }));
      });
      /* Checkbox columns: the row changes, and a grid with a table saves it */
      el.addEventListener('change', function (e) {
        var cb = e.target.closest && e.target.closest('td.wb-col-checkbox input');
        if (!cb) return;
        var ctr = cb.closest('tr'), ci2 = cb.closest('td').cellIndex, ri = Number(ctr.getAttribute('data-i'));
        var csp = colSpec && colSpec[ci2], row = gridRows[ri];
        if (!csp || !row || Array.isArray(row)) return;
        row[csp.field] = cb.checked;
        el.dispatchEvent(new CustomEvent('cellvaluechanged', { detail: { rowIndex: ri, row: row, column: csp.field, value: cb.checked } }));
        var tbl = el.getAttribute('data-table');
        if (tbl && row.id != null) { var upd = {}; upd[csp.field] = cb.checked; data.update(tbl, row.id, upd).then(function () { toast('Saved.'); }).catch(report); }
      });
      var findBox = el.querySelector('.wb-grid-find');
      if (findBox) findBox.addEventListener('input', function () { ctl.search(findBox.value); });
      /* PHP pages: the rows come from the server; search hides the rows that do not match */
      if (el.closest('form.wb-post')) {
        var pgr = el.querySelector('.wb-grid-pager'); if (pgr) pgr.hidden = true;
        ctl.search = function (text) {
          var q = String(text == null ? '' : text).trim().toLowerCase();
          Array.prototype.forEach.call(el.querySelectorAll('tbody tr'), function (tr) { tr.hidden = !!q && tr.textContent.toLowerCase().indexOf(q) < 0; });
        };
      }
    }
    if (type.indexOf('Tag_') === 0) tagExtras(ctl, el, type.slice(4));
    el.__wb = ctl;
    return ctl;
  }

  function escH(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------------- Export, print ---------------- */
  function cellVal(r, cols, c, i) { var v = Array.isArray(r) ? r[i] : r[c]; return v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v); }
  function toCsv(cols, rows) {
    var q = function (v) { v = String(v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return [cols.map(q).join(',')].concat(rows.map(function (r) { return cols.map(function (c, i) { return q(cellVal(r, cols, c, i)); }).join(','); })).join('\r\n');
  }
  function fileName(file, base, ext) { file = String(file || base || 'export').replace(/[\\/:*?"<>|]+/g, '-'); return /\.\w+$/.test(file) ? file : file + '.' + ext; }
  function download(name, blob) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  /* A real .xlsx file (Excel, Google Sheets, LibreOffice) made without any library */
  var CRC = null;
  function crc32(b) {
    if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
    var x = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) x = CRC[(x ^ b[i]) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStore(files) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    var u16 = function (v) { return [v & 255, (v >>> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
      var head = [].concat(u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(33), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(head), name, data);
      central.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(33), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), name);
      off += head.length + name.length + data.length;
    });
    var csize = central.reduce(function (a, b) { return a + b.length; }, 0);
    return parts.concat(central, [new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(csize), u32(off), u16(0)))]);
  }
  function xlsxBlob(cols, rows, sheet) {
    var X = function (v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); };
    var colName = function (i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
    var cell = function (v, r, c, bold) {
      var ref = colName(c) + r;
      if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"><v>' + v + '</v></c>';
      if (typeof v === 'boolean') return '<c r="' + ref + '" t="b"><v>' + (v ? 1 : 0) + '</v></c>';
      return '<c r="' + ref + '" t="inlineStr"' + (bold ? ' s="1"' : '') + '><is><t xml:space="preserve">' + X(v) + '</t></is></c>';
    };
    var xmlRows = ['<row r="1">' + cols.map(function (c, i) { return cell(c, 1, i, true); }).join('') + '</row>'];
    rows.forEach(function (r, ri) { xmlRows.push('<row r="' + (ri + 2) + '">' + cols.map(function (c, i) { var v = Array.isArray(r) ? r[i] : r[c]; return v == null ? '' : cell(typeof v === 'object' ? JSON.stringify(v) : v, ri + 2, i); }).join('') + '</row>'); });
    var name = X(String(sheet || 'Sheet1').replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31) || 'Sheet1');
    var files = [
      { name: '[Content_Types].xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { name: '_rels/.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + name + '" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
      { name: 'xl/worksheets/sheet1.xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + xmlRows.join('') + '</sheetData></worksheet>' }
    ];
    return new Blob(zipStore(files), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function tableHtml(cols, rows) {
    return '<table><thead><tr>' + cols.map(function (c) { return '<th>' + escH(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + cols.map(function (c, i) { return '<td>' + escH(cellVal(r, cols, c, i)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  /* Print some HTML on its own page (the browser's print window also offers "Save as PDF") */
  var PRINT_CSS = 'body{font:10pt "Segoe UI",Arial,sans-serif;color:#000;margin:16px}h1{font-size:15pt;margin:0 0 10px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left}th{background:#eee}';
  function printHtml(title, html, css) {
    var fr = document.createElement('iframe');
    fr.setAttribute('aria-hidden', 'true');
    fr.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
    document.body.appendChild(fr);
    var d = fr.contentWindow.document;
    d.open(); d.write(/^<!DOCTYPE/i.test(html) ? html : '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + escH(title) + '</title><style>' + (css || PRINT_CSS) + '</style></head><body>' + html + '</body></html>'); d.close();
    setTimeout(function () {
      try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { report(e); }
      setTimeout(function () { fr.remove(); }, 60000);
    }, 250);
    return fr;
  }

  /* ---------------- Validation ---------------- */
  var VMSG = { required: 'This field is required.', pick: 'Please choose one.', check: 'Please tick this box.', email: 'Enter a valid email address.', phone: 'Enter a valid phone number.', number: 'Enter a number.', integer: 'Enter a whole number.', date: 'Enter a valid date.', url: 'Enter a web address that starts with https://', pattern: 'This is not in the right format.' };
  function isoToday() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function fieldError(el) {
    var c = wrap(el), t = c.type, custom = el.getAttribute('data-error');
    var req = el.hasAttribute('data-required'), kind = el.getAttribute('data-validate') || '';
    var min = el.getAttribute('data-min'), max = el.getAttribute('data-max');
    var fail = function (m) { return custom || m; };
    if (t === 'CheckBox') return req && !c.checked ? fail(VMSG.check) : '';
    if (t === 'FileUpload') return req && !c.value ? fail('Please choose a file.') : '';
    if (t === 'ComboBox' || t === 'ListBox') return req && (el.selectedIndex < 0 || c.text === '') ? fail(VMSG.pick) : '';
    var v = String(t === 'RichTextBox' ? c.text : (el.value == null ? '' : el.value)).trim();
    if (v === '') return req ? fail(VMSG.required) : '';
    if (t === 'DateTimePicker') kind = 'date';
    if (t === 'NumericUpDown') kind = 'number';
    var numeric = kind === 'number' || kind === 'integer';
    if (kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return fail(VMSG.email);
    if (kind === 'phone' && !(/^\+?[\d\s().-]+$/.test(v) && v.replace(/\D/g, '').length >= 7 && v.replace(/\D/g, '').length <= 15)) return fail(VMSG.phone);
    if (kind === 'number' && !(v !== '' && isFinite(Number(v)))) return fail(VMSG.number);
    if (kind === 'integer' && !/^-?\d+$/.test(v)) return fail(VMSG.integer);
    if (kind === 'date' && isNaN(Date.parse(v))) return fail(VMSG.date);
    if (kind === 'url' && !/^https?:\/\/[^\s/.]+\.[^\s]+$/i.test(v)) return fail(VMSG.url);
    if (kind === 'pattern') { var re = null; try { re = new RegExp(el.getAttribute('data-pattern') || ''); } catch (e) { re = null; } if (re && !re.test(v)) return fail(VMSG.pattern); }
    if (kind === 'date') {
      var dmin = min === 'today' ? isoToday() : min, dmax = max === 'today' ? isoToday() : max;
      if (dmin && v < dmin) return fail('Pick ' + dmin + ' or later.');
      if (dmax && v > dmax) return fail('Pick ' + dmax + ' or earlier.');
      return '';
    }
    if (numeric) {
      if (min !== null && min !== '' && Number(v) < Number(min)) return fail('Must be ' + min + ' or more.');
      if (max !== null && max !== '' && Number(v) > Number(max)) return fail('Must be ' + max + ' or less.');
      return '';
    }
    if (min && v.length < Number(min)) return fail('Type at least ' + min + ' characters.');
    if (max && v.length > Number(max)) return fail('Type at most ' + max + ' characters.');
    return '';
  }
  function showError(el, msg) {
    var hint = document.getElementById(el.id + '-err');
    if (!msg) {
      el.classList.remove('wb-invalid'); el.removeAttribute('aria-invalid');
      if (hint) hint.remove();
      return;
    }
    el.classList.add('wb-invalid'); el.setAttribute('aria-invalid', 'true');
    if (!hint) {
      hint = document.createElement('div');
      hint.id = el.id + '-err'; hint.className = 'wb-err'; hint.setAttribute('role', 'alert');
      el.insertAdjacentElement('afterend', hint);
      var focusable = el.matches('input,select,textarea') ? el : el.querySelector('input,[contenteditable]');
      if (focusable) focusable.setAttribute('aria-describedby', hint.id);
    }
    hint.textContent = msg;
    hint.style.left = el.offsetLeft + 'px';
    hint.style.top = (el.offsetTop + el.offsetHeight + 1) + 'px';
    hint.style.order = getComputedStyle(el).order;
  }
  function validationError() { var e = new Error('Please fix the fields marked in red.'); e.wbValidation = true; return e; }
  document.addEventListener('input', recheck, true);
  document.addEventListener('change', recheck, true);
  function recheck(e) {
    var el = e.target && e.target.closest ? e.target.closest('.wb-invalid') : null;
    if (el) showError(el, fieldError(el));
  }

  /* ---------------- Reports ---------------- */
  var Report = {
    get list() { return Object.keys(window.WB_REPORTS || {}); },
    def: function (name) { var d = (window.WB_REPORTS || {})[name]; if (!d) throw new Error('Report "' + name + '" was not found.'); return d; },
    /* rows: an array, or { column: value } to pick rows from the report's table, or nothing for all rows */
    rows: function (name, rows) {
      var d = Report.def(name);
      if (Array.isArray(rows)) return Promise.resolve(rows);
      if (!d.table) return Promise.resolve([]);
      return data.list(d.table).then(function (all) {
        if (!rows || typeof rows !== 'object') return all || [];
        return (all || []).filter(function (r) { return Object.keys(rows).every(function (k) { return String(r[k]) === String(rows[k]); }); });
      });
    },
    html: function (name, rows, vars) { return Report.rows(name, rows).then(function (r) { return window.WBReportHtml(Report.def(name), r, vars || {}, { currency: CFG.currency }); }); },
    print: function (name, rows, vars) { return Report.html(name, rows, vars).then(function (h) { printHtml(Report.def(name).title || name, h); }); },
    show: function (name, rows, vars) {
      return Report.html(name, rows, vars).then(function (h) {
        var back = document.createElement('div');
        back.className = 'wb-mb-back wb-report-back';
        back.innerHTML = '<div class="wb-report-win" role="dialog" aria-modal="true" aria-label="' + escH(Report.def(name).title || name) + '"><div class="wb-report-bar"><b>' + escH(Report.def(name).title || name) + '</b><button type="button" class="wb-btn" data-r="print">Print / Save as PDF</button><button type="button" class="wb-btn" data-r="close">Close</button></div><iframe title="Report"></iframe></div>';
        document.body.appendChild(back);
        var fr = back.querySelector('iframe');
        fr.srcdoc = h;
        back.addEventListener('click', function (e) {
          var b = e.target.closest('[data-r]');
          if (!b) return;
          if (b.getAttribute('data-r') === 'print') { fr.contentWindow.focus(); fr.contentWindow.print(); } else back.remove();
        });
        back.querySelector('[data-r=close]').focus();
      });
    }
  };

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
    if (IN_POP) { toHost({ ev: 'open', name: name, args: args || null }); return; }
    try { sessionStorage.setItem('wb-args', JSON.stringify({ name: name, args: args || null })); } catch (e) { /* storage off */ }
    if (window.WB_PREVIEW && window.parent !== window) { window.parent.postMessage({ wb: 'open', name: name, args: args || null }, '*'); return; }
    location.href = name + (CFG.ext || '.html');
  }
  /* Another page shown on this page: in a pop-up box (pagePop) or inside a panel or div (pageIn).
     The page in the frame talks to this one with messages, so it works the same on a website and in the Preview. */
  var docWait = {}, docN = 0;
  /* Preview: ask the editor (through every page under this one) for the page's HTML */
  function askDoc(name, args, mode, cb) {
    var rid = 'd' + (++docN) + '_' + Math.random().toString(36).slice(2, 8);
    docWait[rid] = cb;
    if (IN_POP) toHost({ ev: 'popdoc', rid: rid, name: name, args: args || null, mode: mode });
    else if (docHost()) docHost().postMessage({ wb: 'popdoc', rid: rid, name: name, args: args || null, mode: mode }, '*');
  }
  /* Who makes the page HTML in the Preview: the editor around this frame, or (Run in a single tab) the editor that opened it */
  function docHost() { return window.parent !== window ? window.parent : (window.opener && !window.opener.closed ? window.opener : null); }
  if (typeof window !== 'undefined') {
    window.addEventListener('message', function (e) {
      var d = e.data;
      if ((e.source !== window.parent && e.source !== window.opener) || !d || d.wb !== 'popdoc' || !docWait[d.rid]) return;
      var cb = docWait[d.rid]; delete docWait[d.rid]; cb(d.html || '');
    });
  }
  function loadPage(fr, name, args, mode) {
    if (window.WB_PREVIEW && docHost()) { askDoc(name, args, mode, function (html) { fr.srcdoc = html; }); return; }
    fr.src = name + (CFG.ext || '.html') + '?wbpop=' + mode + (args ? '&wbargs=' + encodeURIComponent(JSON.stringify(args)) : '');
  }
  /* Messages every framed page may send: data in the Preview, toasts, pop-ups, page HTML */
  function serveFrame(e, d) {
    var src = e.source;
    if (d.ev === 'toast') { toast(String(d.text || '')); return true; }
    if (d.ev === 'popup') { pagePop(d.name, d.args); return true; }
    if (d.ev === 'popdoc') { askDoc(d.name, d.args, d.mode, function (html) { src.postMessage({ wb: 'popdoc', rid: d.rid, html: html }, '*'); }); return true; }
    if (d.ev === 'data' && /^(list|get|insert|update|remove)$/.test(d.op)) {
      Promise.resolve().then(function () { return provider[d.op].apply(provider, d.args || []); })
        .then(function (v) { src.postMessage({ wb: 'popdata', id: d.id, ok: true, v: v }, '*'); },
          function (err) { src.postMessage({ wb: 'popdata', id: d.id, ok: false, err: String(err && err.message || err) }, '*'); });
      return true;
    }
    return false;
  }
  function pageSaved(m, name) {
    if (m.msg) toast(m.msg);
    var detail = { table: m.table || '', page: name };
    document.dispatchEvent(new CustomEvent('wb-pagepop-saved', { detail: detail }));
    /* pages shown inside panels or divs refresh their lists too */
    Array.prototype.forEach.call(document.querySelectorAll('iframe.wb-pagein'), function (fr) {
      try { fr.contentWindow.postMessage({ wb: 'popsaved', detail: detail }, '*'); } catch (e) { /* ignore */ }
    });
  }
  if (IN_POP && typeof window !== 'undefined') {
    window.addEventListener('message', function (e) {
      var d = e.data;
      if (e.source !== window.parent || !d || d.wb !== 'popsaved') return;
      pageSaved({ table: d.detail && d.detail.table }, d.detail && d.detail.page);
    });
  }
  var pagePops = [];
  function pagePop(name, args) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error('Page names use letters, numbers and _.');
    if (IN_POP) { toHost({ ev: 'popup', name: name, args: args || null }); return; }
    var bg = document.createElement('div');
    bg.className = 'wb-pagepop-bg';
    var box = document.createElement('div');
    box.className = 'wb-pagepop-box wb-loading';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', name); box.tabIndex = -1;
    var x = document.createElement('button');
    x.type = 'button'; x.className = 'wb-popup-x'; x.setAttribute('aria-label', 'Close'); x.textContent = '\u2715';
    var fr = document.createElement('iframe');
    fr.title = name;
    box.appendChild(x); box.appendChild(fr); bg.appendChild(box);
    var st = { dirty: false, closed: false, shown: false, focus: document.activeElement };
    var me = { name: name, close: close };
    function close(m) {
      m = m || {};
      if (st.closed) return;
      if (st.dirty && !m.saved && !m.force) {
        MessageBox.confirm('Close without saving your changes?', 'Close').then(function (y) { if (y) { st.dirty = false; close(m); } });
        return;
      }
      st.closed = true;
      window.removeEventListener('message', onMsg);
      document.removeEventListener('keydown', onKey, true);
      pagePops = pagePops.filter(function (p) { return p !== me; });
      play(bg, FX.fade, 150, true, function () { bg.remove(); });
      if (!pagePops.length && !popStack.length) document.body.classList.remove('wb-popup-open');
      var back = st.focus;
      if (back && back.focus && document.contains(back)) { try { back.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
      if (m.saved) pageSaved(m, name);
      if (m.open) openForm(m.open, m.args);
    }
    function size(d) {
      /* 601 or wider: at 600 and less the page would switch to its phone layout */
      var w = Math.max(601, Math.ceil(Number(d.w) || 0)), h = Math.max(60, Math.ceil(Number(d.h) || 0));
      fr.style.width = 'min(' + w + 'px, calc(100vw - 24px))';
      fr.style.height = 'min(' + h + 'px, calc(100vh - 24px))';
      if (d.title) box.setAttribute('aria-label', d.title);
      if (!st.shown) { st.shown = true; box.classList.remove('wb-loading'); play(box, FX.zoom, 220, false); }
    }
    function onMsg(e) {
      var d = e.data;
      if (e.source !== fr.contentWindow || !d || d.wb !== 'pop') return;
      if (d.ev === 'size') size(d);
      else if (d.ev === 'dirty') st.dirty = !!d.v;
      else if (d.ev === 'close') close(d);
      else if (d.ev === 'saved') pageSaved(d, name);
      else if (d.ev === 'open') close({ force: true, open: d.name, args: d.args });
      else serveFrame(e, d);
    }
    function onKey(e) {
      if (e.key !== 'Escape' || pagePops[pagePops.length - 1] !== me || document.querySelector('.wb-mb-back')) return;
      e.preventDefault(); e.stopPropagation(); close();
    }
    pagePops.push(me);
    window.addEventListener('message', onMsg);
    document.addEventListener('keydown', onKey, true);
    x.addEventListener('click', function () { close(); });
    bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
    fr.addEventListener('load', function () { try { fr.contentWindow.focus(); } catch (e) { /* ignore */ } });
    document.body.appendChild(bg);
    document.body.classList.add('wb-popup-open');
    play(bg, FX.fade, 200, false);
    try { box.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    loadPage(fr, name, args, '1');
    setTimeout(function () { if (!st.shown && !st.closed) size({ w: 720, h: 420 }); }, 4000);
    return me;
  }
  /* Show a page inside a panel or div, shrunk or grown to fit it. Another button can change the page. */
  function pageIn(host, name, args) {
    if (typeof host === 'string') host = document.getElementById(host);
    if (!host) throw new Error('Open a page inside: pick the panel or div (Properties > Inside which panel or div).');
    if (name && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error('Page names use letters, numbers and _.');
    var old = host.__wbPage;
    if (old && old.dirty && !old.force) {
      return MessageBox.confirm('Leave this page without saving your changes?', 'Open').then(function (y) { if (y) { old.force = true; return pageIn(host, name, args); } });
    }
    if (old) old.stop();
    if (!name) { host.classList.remove('wb-has-page'); return Promise.resolve(); }
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.classList.add('wb-has-page');
    var fr = document.createElement('iframe');
    fr.className = 'wb-pagein';
    fr.title = name;
    host.appendChild(fr);
    var me = { name: name, dirty: false, dw: 0, dh: 0, frame: fr };
    function fit() {
      if (!me.dw || !me.dh) return;
      var W = host.clientWidth, H = host.clientHeight;
      /* Phones: the page uses the full width and its own phone layout, and the box grows to its height */
      if (window.innerWidth <= 600) {
        fr.style.width = W + 'px'; fr.style.height = me.dh + 'px'; fr.style.left = '0px'; fr.style.transform = 'none';
        host.style.setProperty('--wb-page-h', me.dh + 'px');
        fr.style.visibility = 'visible';
        return;
      }
      var s = W / me.dw;
      if (H > 20) s = Math.min(s, H / me.dh);
      s = Math.max(0.05, s);
      fr.style.width = me.dw + 'px'; fr.style.height = me.dh + 'px';
      fr.style.left = Math.max(0, (W - me.dw * s) / 2) + 'px';
      fr.style.transform = 'scale(' + (Math.round(s * 10000) / 10000) + ')';
      fr.style.visibility = 'visible';
    }
    var ro = window.ResizeObserver ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(host); else window.addEventListener('resize', fit);
    function onMsg(e) {
      var d = e.data;
      if (e.source !== fr.contentWindow || !d || d.wb !== 'pop') return;
      if (d.ev === 'size') { me.dw = Math.max(601, Number(d.w) || 0); me.dh = Math.max(40, Number(d.h) || 0); fit(); }
      else if (d.ev === 'dirty') me.dirty = !!d.v;
      else if (d.ev === 'saved') pageSaved(d, name);
      else if (d.ev === 'close') { if (d.saved) pageSaved(d, name); me.force = true; pageIn(host, ''); }
      else if (d.ev === 'open') { me.force = true; pageIn(host, d.name, d.args); }
      else serveFrame(e, d);
    }
    me.stop = function () {
      window.removeEventListener('message', onMsg);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', fit);
      fr.remove();
      host.__wbPage = null;
    };
    window.addEventListener('message', onMsg);
    host.__wbPage = me;
    loadPage(fr, name, args, 'in');
    return Promise.resolve();
  }
  /* The page inside a frame: tell the page under it how big it is; in a pop-up, Esc closes it */
  if (IN_POP && typeof document !== 'undefined') {
    document.documentElement.classList.add('wb-in-pagepop');
    if (IN_POP === 'in') document.documentElement.classList.add('wb-in-pagein');
    var popSize = function () {
      var b = document.body;
      if (!b) return;
      b.classList.remove('wb-scale', 'wb-noscroll', 'wb-overflow');
      var fm = document.querySelector('.wb-form');
      if (!fm) return;
      var cs = getComputedStyle(fm);
      var w = parseFloat(cs.getPropertyValue('--wb-dw')) || fm.offsetWidth;
      var r = fm.getBoundingClientRect(), sy = (document.scrollingElement || document.documentElement).scrollTop;
      var h = IN_POP === 'in' ? (fm.offsetHeight || parseFloat(cs.getPropertyValue('--wb-dh'))) : r.bottom + sy;
      toHost({ ev: 'size', w: w, h: h, title: document.title });
    };
    var popStart = function () {
      popSize();
      if (window.ResizeObserver) { var fm = document.querySelector('.wb-form'); if (fm) new ResizeObserver(popSize).observe(fm); }
      addEventListener('load', popSize);
      setTimeout(popSize, 300);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', popStart); else popStart();
    document.addEventListener('keydown', function (e) {
      if (IN_POP === 'in' || e.key !== 'Escape' || popStack.length || document.querySelector('.wb-mb-back,.wb-lightbox,.wb-report-win')) return;
      e.preventDefault(); toHost({ ev: 'close' });
    });
  }
  function argsFor(name) {
    if (window.WB_PREVIEW) return window.WB_ARGS || null;
    var wa = location.search.match(/[?&]wbargs=([^&]*)/);
    if (wa) { try { return JSON.parse(decodeURIComponent(wa[1])); } catch (e) { /* ignore */ } }
    if (IN_POP) return null;
    try {
      var a = JSON.parse(sessionStorage.getItem('wb-args') || 'null');
      /* Used once: opening the page again later starts it plain; Reload and Back keep what it was opened with */
      if (a && a.name === name) {
        var nav = window.performance && performance.getEntriesByType ? (performance.getEntriesByType('navigation')[0] || {}).type : '';
        if (!a.used) { a.used = true; sessionStorage.setItem('wb-args', JSON.stringify(a)); return a.args; }
        if (nav === 'reload' || nav === 'back_forward') return a.args;
      }
    } catch (e) { /* ignore */ }
    var q = {};
    location.search.replace(/^\?/, '').split('&').filter(Boolean).forEach(function (kv) { var p = kv.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); });
    return Object.keys(q).length ? q : null;
  }

  function makeForm(name) {
    var el = document.getElementById(name);
    if (!el) throw new Error('Form "' + name + '" was not found on this page.');
    initTabs(el); initMenus(el); initRich(el); initCharts(el);
    Array.prototype.forEach.call(el.querySelectorAll('.wb-gal'), function (g) { galInit(g); });
    var f = {
      el: el, name: name, currentId: null,
      ctl: function (n) { return wrap(document.getElementById(n)); },
      args: argsFor(name),
      open: openForm,
      timer: function (n, interval, enabled) { return makeTimer(interval, enabled); },
      get title() { var t = el.querySelector('.wb-titlebar span'); return t ? t.textContent : document.title; },
      set title(v) { var t = el.querySelector('.wb-titlebar span'); if (t) t.textContent = v; document.title = v; },
      popup: pagePop,
      showPage: function (box, page, args) { return pageIn(box, page, args); },
      close: function () { if (IN_POP) { toHost({ ev: 'close' }); return; } if (history.length > 1) history.back(); else el.style.display = 'none'; },
      /* Records: every control with DataField "table.column" */
      /* root: only the boxes inside it (a pop-up), else the whole page */
      fields: function (table, root) {
        return Array.prototype.filter.call((root || el).querySelectorAll('[data-field]'), function (x) { return !table || x.getAttribute('data-field').split('.')[0] === table; });
      },
      /* Validation: marks wrong fields in red and returns true when every field is right */
      validate: function (table, root) {
        var bad = null;
        Array.prototype.forEach.call((root || el).querySelectorAll('[data-required],[data-validate],[data-min],[data-max]'), function (x) {
          if (table && (x.getAttribute('data-field') || '').split('.')[0] !== table) return;
          if (x.disabled || !x.getClientRects().length) { showError(x, ''); return; }
          var m = fieldError(x);
          showError(x, m);
          if (m && !bad) bad = x;
        });
        if (bad) {
          var page = bad.closest('.wb-tabpage[hidden]');
          if (page) { var tabs = page.closest('.wb-tabs'); selectTab(tabs, Number(page.getAttribute('data-page')), true); }
          var fx = bad.matches('input,select,textarea') ? bad : (bad.querySelector('input,[contenteditable]') || bad);
          try { fx.focus(); } catch (e) { /* ignore */ }
        }
        return !bad;
      },
      clearErrors: function () { Array.prototype.forEach.call(el.querySelectorAll('.wb-invalid'), function (x) { showError(x, ''); }); },
      /* ListSource: fill every list that reads from a table */
      loadLists: function () { return Promise.all(Array.prototype.map.call(el.querySelectorAll('[data-list-source]'), function (x) { return wrap(x).loadItems(); })); },
      print: function () { window.print(); },
      getRecord: function (table, root) {
        var rec = {};
        f.fields(table, root).forEach(function (x) {
          var c = wrap(x), col = x.getAttribute('data-field').split('.').pop();
          if (c.type === 'RadioButton') { if (c.checked) rec[col] = c.text; return; }
          if (c.type === 'CheckBox') { rec[col] = c.checked; return; }
          if (c.type === 'NumericUpDown' || c.type === 'FileUpload') { rec[col] = c.value; return; }
          if (c.type === 'ComboBox' || c.type === 'ListBox') { rec[col] = c.selectedValue; return; }
          if (c.type === 'DataGridView' || c.type === 'PictureBox' || c.type === 'Chart' || c.type === 'Gallery') return;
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
          if (c.type === 'DataGridView' || c.type === 'Chart' || c.type === 'Gallery') return;
          if (c.type === 'ComboBox' || c.type === 'ListBox') { c.selectedValue = rec[col]; return; }
          if (c.type === 'PictureBox') { if (rec[col]) c.image = rec[col]; return; }
          if (c.type === 'FileUpload') { c.value = rec[col]; return; }
          c.text = rec[col];
        });
      },
      clear: function (table, root) {
        f.currentId = null;
        f.clearErrors();
        f.fields(table, root).forEach(function (x) {
          var c = wrap(x);
          if (c.type === 'CheckBox' || c.type === 'RadioButton') c.checked = false;
          else if (c.type === 'ComboBox' || c.type === 'ListBox') c.selectedIndex = -1;
          else if (c.type !== 'DataGridView' && c.type !== 'PictureBox' && c.type !== 'Chart' && c.type !== 'Gallery') c.text = '';
        });
      },
      /* Save the record: insert when new, update when loaded from a row */
      save: function (table, root) {
        if (!f.validate(table, root)) return Promise.reject(validationError());
        var rec = f.getRecord(table, root);
        if (f.currentId != null) return data.update(table, f.currentId, rec).then(function () { return Object.assign({ id: f.currentId }, rec); });
        return data.insert(table, rec).then(function (row) { f.currentId = row && row.id != null ? row.id : null; return row; });
      },
      remove: function (table) {
        if (f.currentId == null) return Promise.resolve(false);
        return data.remove(table, f.currentId).then(function () { f.clear(table); return true; });
      }
    };
    /* Unsaved changes: typing in a box marks the page changed; Save, New, Delete and loading a row clear it */
    var dirty = false, watching = false;
    f.watchChanges = function (on) { watching = on !== false; };
    Object.defineProperty(f, 'changed', { get: function () { return dirty; }, set: function (v) { dirty = !!v; } });
    var markDirty = function (e) {
      if (!e.isTrusted) return;
      var x = e.target.closest && e.target.closest('[data-field]');
      if (x && !x.classList.contains('wb-grid') && !x.classList.contains('wb-chart') && !x.classList.contains('wb-gal')) { if (!dirty && IN_POP && watching) toHost({ ev: 'dirty', v: true }); dirty = true; }
    };
    el.addEventListener('input', markDirty, true);
    el.addEventListener('change', markDirty, true);
    window.addEventListener('beforeunload', function (e) {
      if (!watching || !dirty || window.WB_PREVIEW) return;
      e.preventDefault(); e.returnValue = '';
    });
    var keepSetRecord = f.setRecord, keepClear = f.clear, keepSave = f.save, keepRemove = f.remove;
    var clean = function () { if (dirty && IN_POP) toHost({ ev: 'dirty', v: false }); dirty = false; };
    f.setRecord = function () { var r = keepSetRecord.apply(f, arguments); clean(); return r; };
    f.clear = function () { var r = keepClear.apply(f, arguments); clean(); return r; };
    f.save = function () { return keepSave.apply(f, arguments).then(function (r) { clean(); return r; }); };
    f.remove = function () { return keepRemove.apply(f, arguments).then(function (r) { clean(); return r; }); };
    /* Master-detail grids follow their master */
    Array.prototype.forEach.call(el.querySelectorAll('.wb-grid[data-master]'), function (g) {
      var m = document.getElementById(g.getAttribute('data-master'));
      if (!m) return;
      var detail = wrap(g), master = wrap(m);
      var go = function () { detail.loadDetail().catch(report); };
      master.on(master.type === 'DataGridView' ? 'rowenter' : 'change', go);
      if (master.type === 'DataGridView') master.on('wbdata', function () { detail.dataSource = []; });
    });
    /* The table a record action is for: the one named, or the first table of the boxes on this page */
    var tableOf = function (t) {
      if (t) return t;
      var x = el.querySelector('[data-field]:not(.wb-grid):not(.wb-gal):not(.wb-chart)');
      return x ? x.getAttribute('data-field').split('.')[0] : '';
    };
    var postForm = el.tagName === 'FORM' ? el : el.querySelector('form.wb-post');
    var reloadGrids = function (t) {
      var lists = Array.prototype.slice.call(el.querySelectorAll('.wb-grid[data-table="' + t + '"],.wb-gal[data-field^="' + t + '."],.wb-chart[data-field="' + t + '"],.wb-chart[data-field^="' + t + '."]'));
      return Promise.all(lists.map(function (g) {
        var w = wrap(g);
        if (g.hasAttribute('data-master')) return w.loadDetail();
        return data.list(t).then(function (rows) { w.dataSource = rows; });
      }));
    };
    f.reloadGrids = reloadGrids;
    /* Panels and divs with "Show a page inside" */
    Array.prototype.forEach.call(el.querySelectorAll('[data-show-page]'), function (h) {
      try { pageIn(h, h.getAttribute('data-show-page')); } catch (e) { report(e); }
    });
    /* Opened by "Open a page inside a div on another page": show that page in that box */
    if (f.args && f.args.showIn && f.args.showPage && /^[A-Za-z_]\w*$/.test(f.args.showPage)) {
      var inBox = document.getElementById(f.args.showIn);
      if (inBox) { if (!isShown(inBox)) setVisible(inBox, true); else hideOthers(inBox); try { pageIn(inBox, f.args.showPage); } catch (e) { report(e); } }
    }
    document.addEventListener('wb-pagepop-saved', function (e) {
      var t = e.detail && e.detail.table;
      if (t) { reloadGrids(t).catch(report); return; }
      var ts = [];
      Array.prototype.forEach.call(el.querySelectorAll('.wb-grid[data-table]'), function (g) { var x = g.getAttribute('data-table'); if (ts.indexOf(x) < 0) ts.push(x); });
      Promise.all(ts.map(reloadGrids)).catch(report);
    });
    /* When clicked (Properties): show, hide, open a page, new, save, delete, close, print, report - no code needed */
    f.runAction = function (b) {
      var a = b.getAttribute('data-action'), target = b.getAttribute('data-target') || '';
      var tEl = target ? document.getElementById(target) : null;
      var inPop = b.closest('.wb-popup');
      if (a === 'print') { f.print(); return Promise.resolve(); }
      if (a === 'report') { var r = b.getAttribute('data-report'); return r ? Report.show(r) : Promise.resolve(); }
      if (a === 'show' || a === 'hide' || a === 'toggle') {
        if (!tEl) return Promise.reject(new Error('When clicked: pick which control to ' + a + ' (Properties > Which one).'));
        setVisible(tEl, a === 'show' ? true : a === 'hide' ? false : !isShown(tEl));
        return Promise.resolve();
      }
      if (a === 'close') { if (inPop) setVisible(inPop, false); else if (tEl) setVisible(tEl, false); else if (IN_POP) toHost({ ev: 'close' }); return Promise.resolve(); }
      if (a === 'back') { if (IN_POP) toHost({ ev: 'close' }); else if (history.length > 1) history.back(); return Promise.resolve(); }
      if (a === 'nexttab' || a === 'prevtab') {
        var tabs = tEl || el.querySelector('.wb-tabs');
        if (!tabs) return Promise.resolve();
        var n = tabs.querySelectorAll(':scope > .wb-tabhead [role=tab]').length;
        var curB = tabs.querySelector(':scope > .wb-tabhead [aria-selected="true"]');
        var cur = curB ? Number(curB.getAttribute('data-page')) || 0 : 0;
        var nx = a === 'nexttab' ? Math.min(n - 1, cur + 1) : Math.max(0, cur - 1);
        if (nx !== cur) selectTab(tabs, nx, true);
        return Promise.resolve();
      }
      if (a === 'copy') {
        if (!tEl) return Promise.reject(new Error('When clicked: pick which control to copy (Properties > Which one).'));
        var txt = String(wrap(tEl).text == null ? '' : wrap(tEl).text);
        var done = function () { toast('Copied.'); };
        if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(txt).then(done, function () { copyOld(txt); done(); });
        copyOld(txt); done();
        return Promise.resolve();
      }
      if (a === 'email') {
        var scope = inPop || el;
        if (!f.validate('', scope)) return Promise.reject(validationError());
        var lines = [];
        Array.prototype.forEach.call(scope.querySelectorAll('.wb-txt,.wb-cbo,.wb-lst,.wb-date,.wb-num,.wb-chk,.wb-rdo,.wb-rtb'), function (x) {
          if (!x.getClientRects().length) return;
          var w = wrap(x), v;
          if (w.type === 'CheckBox') v = w.checked ? 'Yes' : 'No';
          else if (w.type === 'RadioButton') { if (!w.checked) return; v = w.text; }
          else v = w.type === 'RichTextBox' ? w.text : w.text;
          lines.push(fieldLabel(x) + ': ' + v);
        });
        var to = b.getAttribute('data-mail-to') || '';
        location.href = 'mailto:' + encodeURIComponent(to).replace(/%40/g, '@') + '?subject=' + encodeURIComponent(document.title) + '&body=' + encodeURIComponent(lines.join('\n'));
        return Promise.resolve();
      }
      if (a === 'signout') {
        return auth.signOut().then(function () { openForm(CFG.loginForm || 'LoginForm'); });
      }
      if (a === 'refresh') {
        var lists = tEl ? [tEl] : Array.prototype.slice.call(el.querySelectorAll('.wb-grid[data-table],.wb-chart[data-field]'));
        return Promise.all(lists.map(function (g) {
          var w = wrap(g), tb = g.getAttribute('data-table') || (g.getAttribute('data-field') || '').split('.')[0];
          if (g.hasAttribute('data-master')) return w.loadDetail();
          if (!tb) return null;
          return data.list(tb).then(function (rows) { w.dataSource = rows; });
        })).then(function () { toast('Refreshed.'); });
      }
      if (a === 'open') {
        if (!target) return Promise.reject(new Error('When clicked: pick the page to open (Properties > Which one).'));
        openForm(target);
        return Promise.resolve();
      }
      if (a === 'openin') {
        var host = document.getElementById(b.getAttribute('data-inside') || '');
        if (!target) return Promise.reject(new Error('When clicked: pick the page to show (Properties > Which one).'));
        if (!host) return Promise.reject(new Error('When clicked: pick the panel or div to show the page in (Properties > Inside which panel or div).'));
        if (!isShown(host)) setVisible(host, true); else hideOthers(host);
        return pageIn(host, target);
      }
      if (a === 'gotoin') {
        var inner = b.getAttribute('data-inner-page') || '', box = b.getAttribute('data-inside') || '';
        if (!target || !box || !inner) return Promise.reject(new Error('When clicked: pick the page to go to, the panel or div on it, and the page to show inside (Properties > When clicked).'));
        if (target === name && document.getElementById(box)) return pageIn(document.getElementById(box), inner);
        openForm(target, { showIn: box, showPage: inner });
        return Promise.resolve();
      }
      if (a === 'openpop') {
        if (!target) return Promise.reject(new Error('When clicked: pick the page to open as a pop-up (Properties > Which one).'));
        pagePop(target);
        return Promise.resolve();
      }
      /* New record with a pop-up as Which one: open it empty */
      if (a === 'new' && tEl && tEl.classList.contains('wb-popup')) {
        var pf = tEl.querySelector('[data-field]:not(.wb-grid)');
        f.clear(pf ? pf.getAttribute('data-field').split('.')[0] : '', tEl);
        setVisible(tEl, true);
        return Promise.resolve();
      }
      var t = tableOf(tEl ? '' : target);
      if (inPop && !target) { var pf2 = inPop.querySelector('[data-field]:not(.wb-grid)'); if (pf2) t = pf2.getAttribute('data-field').split('.')[0]; }
      if (a === 'new') {
        if (postForm) { location.href = location.pathname; return Promise.resolve(); }
        f.clear(t);
        var g0 = el.querySelector('.wb-grid[data-table="' + t + '"] tr.wb-sel'); if (g0) g0.classList.remove('wb-sel');
        var first = el.querySelector('[data-field^="' + t + '."]:not(.wb-grid) input,[data-field^="' + t + '."]:not(.wb-grid)');
        if (first && first.focus && first.getClientRects().length) { try { first.focus(); } catch (e) { /* ignore */ } }
        return Promise.resolve();
      }
      if (!t) return Promise.reject(new Error('When clicked: no boxes on this page have a DataField, so there is nothing to ' + a + '.'));
      if (a === 'save') {
        return f.save(t, inPop && inPop.querySelector('[data-field]') ? inPop : null).then(function () {
          if (!inPop && IN_POP) { toHost({ ev: IN_POP === 'in' ? 'saved' : 'close', saved: true, table: t, msg: 'Saved.' }); if (IN_POP === 'in') return reloadGrids(t); return; }
          toast('Saved.');
          if (inPop) setVisible(inPop, false);
          return reloadGrids(t);
        });
      }
      if (a === 'delete') {
        var id = f.currentId;
        if (postForm) { var hid = postForm.querySelector('input[name="id"]'); id = hid && hid.value ? hid.value : null; }
        if (id == null || id === '') return MessageBox.show('Pick a record first (click a row in the list).', 'Delete');
        return MessageBox.confirm('Delete this record?', 'Delete').then(function (yes) {
          if (!yes) return;
          if (postForm) return data.remove(t, id).then(function () { location.href = location.pathname; });
          return f.remove(t).then(function () { if (!inPop && IN_POP) { toHost({ ev: IN_POP === 'in' ? 'saved' : 'close', saved: true, table: t, msg: 'Deleted.' }); if (IN_POP === 'in') return reloadGrids(t); return; } toast('Deleted.'); if (inPop) setVisible(inPop, false); return reloadGrids(t); });
        });
      }
      return Promise.resolve();
    };
    Array.prototype.forEach.call(el.querySelectorAll('[data-action]'), function (b) {
      b.addEventListener('click', function (e) {
        if (b.tagName === 'A') e.preventDefault();
        f.runAction(b).catch(report);
      });
    });
    /* Opened with a row (a grid button "Open a page with the row", or Form.open(name, { id: 5 })): show that record */
    if (f.args && f.args.id != null && !postForm) {
      var t0 = tableOf('');
      if (t0) ready(function () { return data.get(t0, f.args.id).then(function (r) { if (r) f.setRecord(r, t0); }); });
    }
    /* Button columns in grids: edit, delete or open the row */
    Array.prototype.forEach.call(el.querySelectorAll('.wb-grid'), function (g) {
      g.addEventListener('cellbutton', function (e) {
        var d = e.detail || {}, row = d.row, t = g.getAttribute('data-table') || '', w = wrap(g);
        if (!row) return;
        if (d.does === 'edit') {
          f.clearErrors();
          if (!Array.isArray(row)) f.setRecord(row, t || undefined);
          var pop = d.target && document.getElementById(d.target);
          if (pop) setVisible(pop, true);
          return;
        }
        if (d.does === 'delete') {
          MessageBox.confirm('Delete this row?', 'Delete').then(function (yes) {
            if (!yes) return;
            if (t && row.id != null) return data.remove(t, row.id).then(function () { if (String(f.currentId) === String(row.id)) f.clear(t); toast('Deleted.'); return reloadGrids(t); });
            w.removeRow(d.rowIndex);
          }).catch(report);
          return;
        }
        if (d.does === 'open' && d.target) openForm(d.target, row.id != null ? { id: row.id } : row);
        if (d.does === 'openpop' && d.target) pagePop(d.target, row.id != null ? { id: row.id } : row);
      });
    });
    /* Text boxes with "Searches the list" */
    Array.prototype.forEach.call(el.querySelectorAll('[data-filter-list]'), function (x) {
      var g = document.getElementById(x.getAttribute('data-filter-list'));
      if (!g) return;
      x.addEventListener('input', function () { wrap(g).search(x.value); });
    });
    /* Grids with "Clicking a row fills the boxes" */
    Array.prototype.forEach.call(el.querySelectorAll('.wb-grid[data-fill-form][data-table]'), function (g) {
      g.addEventListener('cellclick', function (e) {
        if (!e.detail || !e.detail.row || Array.isArray(e.detail.row)) return;
        f.clearErrors();
        f.setRecord(e.detail.row, g.getAttribute('data-table'));
      });
    });
    /* Native PHP pages: check the fields before the form is sent (Delete, New and Cancel buttons skip the check) */
    var postEl = postForm;
    if (postEl) {
      postEl.setAttribute('novalidate', '');
      postEl.addEventListener('submit', function (e) {
        var sb = e.submitter;
        if (sb && (sb.hasAttribute('formnovalidate') || /delete|remove|cancel|new|clear|search|logout/i.test((sb.name || '') + ' ' + (sb.id || '')))) { dirty = false; return; }
        if (!f.validate()) e.preventDefault(); else dirty = false;
      });
    }
    return f;
  }

  var CONTAINERS = { TabControl: 1, GroupBox: 1, Panel: 1 };
  /* Plain HTML tags: .text, .value, .html and the element's own abilities */
  var FIELDS = { input: 1, textarea: 1, select: 1 };
  function tagExtras(ctl, el, tag) {
    var part = function () {
      if (tag === 'figure') return el.querySelector('figcaption');
      if (tag === 'details') return el.querySelector('summary');
      if (tag === 'fieldset') return el.querySelector('legend');
      if (el.classList.contains('wb-tagbox')) { var s = el.querySelector(':scope > .wb-tag-text'); if (!s) { s = document.createElement('span'); s.className = 'wb-tag-text'; el.insertBefore(s, el.firstChild); } return s; }
      return el;
    };
    var def = function (name, get, set) { Object.defineProperty(ctl, name, { configurable: true, enumerable: true, get: get, set: set }); };
    def('tag', function () { return tag; });
    def('text', function () {
      if (FIELDS[tag]) return el.type === 'checkbox' || el.type === 'radio' ? (el.checked ? el.value : '') : el.value;
      return part().textContent;
    }, function (v) {
      v = v == null ? '' : String(v);
      if (FIELDS[tag]) { el.value = v; return; }
      if (tag === 'img') { el.alt = v; return; }
      var t = part();
      if (t === el && (tag === 'p' || tag === 'address' || tag === 'blockquote')) { t.textContent = ''; v.split('\n').forEach(function (line, i) { if (i) t.appendChild(document.createElement('br')); t.appendChild(document.createTextNode(line)); }); }
      else t.textContent = v;
    });
    def('html', function () { return tag === 'template' ? el.innerHTML : part().innerHTML; }, function (v) { if (el.classList.contains('wb-tagbox') && tag !== 'template') part().innerHTML = v; else el.innerHTML = v; });
    def('value', function () {
      if (tag === 'progress' || tag === 'meter') return Number(el.value);
      if (tag === 'input' && (el.type === 'number' || el.type === 'range')) return el.value === '' ? 0 : Number(el.value);
      if (tag === 'input' && (el.type === 'checkbox' || el.type === 'radio')) return el.checked;
      if (tag === 'select' && el.multiple) return Array.prototype.filter.call(el.options, function (o) { return o.selected; }).map(function (o) { return o.value; });
      return 'value' in el ? el.value : ctl.text;
    }, function (v) {
      if (tag === 'input' && (el.type === 'checkbox' || el.type === 'radio')) { el.checked = !!v; return; }
      if (tag === 'select' && el.multiple && Array.isArray(v)) { Array.prototype.forEach.call(el.options, function (o) { o.selected = v.indexOf(o.value) >= 0; }); return; }
      if ('value' in el) el.value = v; else ctl.text = v;
    });
    def('checked', function () { return !!el.checked; }, function (v) { el.checked = !!v; });
    def('items', function () { if (tag === 'select') return Array.prototype.map.call(el.options, function (o) { return o.text; }); return Array.prototype.map.call(el.querySelectorAll(':scope > li, :scope > dt'), function (x) { return x.textContent; }); },
      function (list) {
        list = Array.isArray(list) ? list : [];
        el.innerHTML = '';
        list.forEach(function (x) { var n = document.createElement(tag === 'select' ? 'option' : tag === 'dl' ? 'dt' : 'li'); n.textContent = tag === 'dl' ? String(x).split(':')[0] : x; el.appendChild(n); if (tag === 'dl') { var d = document.createElement('dd'); d.textContent = String(x).indexOf(':') < 0 ? '' : String(x).slice(String(x).indexOf(':') + 1).trim(); el.appendChild(d); } });
      });
    ['src', 'href', 'open', 'currentTime', 'paused', 'duration', 'volume', 'muted', 'loop', 'max', 'min', 'placeholder'].forEach(function (k) {
      if (!(k in el)) return;
      def(k, function () { return el[k]; }, function (v) { el[k] = v; });
    });
    ['play', 'pause', 'load', 'show', 'showModal', 'close', 'getContext', 'toDataURL', 'reset', 'submit', 'requestSubmit', 'select'].forEach(function (k) {
      if (typeof el[k] === 'function') ctl[k] = function () { return el[k].apply(el, arguments); };
    });
    ctl.attr = function (name, value) { if (arguments.length < 2) return el.getAttribute(name); if (value == null || value === false) el.removeAttribute(name); else el.setAttribute(name, value === true ? '' : value); return ctl; };
    /* tables: rows as arrays of cell text; set to an array of arrays or objects */
    if (tag === 'table') {
      var cellVal = function (c) { var cb = c.querySelector('input[type=checkbox]'); return cb ? (cb.checked ? 'yes' : '') : c.textContent; };
      /* Button and checkbox columns: CellButtonClick and CheckChanged events */
      el.addEventListener('click', function (e) {
        var b = e.target.closest('.wb-cellbtn'); if (!b) return;
        var tr = b.closest('tr'), td = b.closest('td');
        var head = el.querySelector('thead tr');
        el.dispatchEvent(new CustomEvent('cellbuttonclick', { detail: { rowIndex: Array.prototype.indexOf.call(tr.parentElement.children, tr), columnIndex: td.cellIndex, row: Array.prototype.map.call(tr.cells, cellVal), column: head && head.cells[td.cellIndex] ? head.cells[td.cellIndex].textContent : '' } }));
      });
      el.addEventListener('change', function (e) {
        var cb = e.target.closest('td input[type=checkbox]'); if (!cb) return;
        var tr = cb.closest('tr'), td = cb.closest('td');
        el.dispatchEvent(new CustomEvent('checkchanged', { detail: { rowIndex: Array.prototype.indexOf.call(tr.parentElement.children, tr), columnIndex: td.cellIndex, checked: cb.checked, row: Array.prototype.map.call(tr.cells, cellVal) } }));
      });
      def('rows', function () { return Array.prototype.map.call(el.querySelectorAll('tbody tr'), function (tr) { return Array.prototype.map.call(tr.cells, cellVal); }); },
        function (rows) {
          var tb = el.tBodies[0] || el.appendChild(document.createElement('tbody'));
          tb.innerHTML = '';
          (rows || []).forEach(function (r) { var tr = tb.insertRow(); (Array.isArray(r) ? r : Object.keys(r).map(function (k) { return r[k]; })).forEach(function (v) { tr.insertCell().textContent = v == null ? '' : v; }); });
        });
    }
    /* a <form> with no Action stays on the page and runs its Submit event */
    if (tag === 'form' && el.tagName === 'FORM' && !el.getAttribute('action')) el.addEventListener('submit', function (e) { e.preventDefault(); });
  }

  function wire(ctl, evt, fn, domEvt) {
    if (!ctl || typeof fn !== 'function') return;
    ctl.on(domEvt, function (e) {
      /* events of controls inside a container are not the container's own events */
      if ((CONTAINERS[ctl.type] || (ctl.el && ctl.el.classList.contains('wb-tagbox'))) && e && e.target && e.target.closest && e.target.closest('[id]') !== ctl.el) return;
      var arg = e && e.detail && typeof e.detail === 'object' ? Object.assign({ originalEvent: e }, e.detail) : e;
      try {
        var r = fn.call(ctl, ctl, arg);
        if (r && typeof r.catch === 'function') r.catch(report);
      } catch (err) { report(err); }
    });
  }
  function report(err) {
    if (err && err.wbValidation) { console.info(err.message); return; }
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

  /* Scale pages to fit the window (Settings): the whole page zooms, text included, to the window width;
     with scrolling off it also fits the height. Phones (600px or less) keep the stacked layout. */
  (function(){
    function scale(){
      var b=document.body;if(!b||!b.classList.contains('wb-scale'))return;
      Array.prototype.forEach.call(document.querySelectorAll('.wb-form'),function(f){
        f.style.zoom='';
        if(innerWidth<=600)return;
        var main=f.parentElement,cs=getComputedStyle(main);
        var aw=main.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
        var w=f.offsetWidth,h=f.offsetHeight;if(!w||!h)return;
        var z=aw/w;
        if(b.classList.contains('wb-noscroll')){var top=f.getBoundingClientRect().top+(document.scrollingElement||document.documentElement).scrollTop;var ah=innerHeight-top-parseFloat(cs.paddingBottom);if(ah>80)z=Math.min(z,ah/h);}
        z=Math.max(0.3,Math.min(4,z));
        if(Math.abs(z-1)>0.01)f.style.zoom=String(Math.round(z*1000)/1000);
      });
    }
    addEventListener('resize',scale);addEventListener('load',scale);
    if(document.readyState!=='loading')scale();else document.addEventListener('DOMContentLoaded',scale);
  })();
  /* Pages that do not scroll: when zoomed in and the page no longer fits the window, let it scroll */
  (function(){function fit(){var b=document.body;if(!b||!b.classList.contains('wb-noscroll'))return;b.classList.remove('wb-overflow');if(b.scrollHeight>b.clientHeight+1||b.scrollWidth>b.clientWidth+1)b.classList.add('wb-overflow');}addEventListener('resize',fit);addEventListener('load',fit);if(document.readyState!=='loading')fit();else document.addEventListener('DOMContentLoaded',fit);})();

  window.WB = { version: '1.3', show: function (n) { setVisible(document.getElementById(n), true); }, hide: function (n) { setVisible(document.getElementById(n), false); }, toast: toast, form: makeForm, open: openForm, popup: pagePop, pageIn: pageIn, wrap: wrap, wire: wire, ready: ready, report: report, MessageBox: MessageBox, data: data, api: api, auth: auth, Report: Report, download: download, printHtml: printHtml };
  window.Report = Report;
  window.MessageBox = MessageBox;
  window.data = data;
  window.api = api;
  window.auth = auth;
}
if (typeof window !== 'undefined' && !window.WB_NO_AUTORUN) WBRuntime();
