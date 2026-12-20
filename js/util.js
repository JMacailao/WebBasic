/* WebBasic - small shared helpers (DOM, storage, dialogs, toasts) */
(function () {
  'use strict';

  const U = {};

  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  U.esc = function (v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  U.uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  U.clone = (o) => JSON.parse(JSON.stringify(o));
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  U.debounce = function (fn, ms) {
    let t;
    return function () {
      const args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(() => fn.apply(self, args), ms);
    };
  };

  U.el = function (html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };

  U.timeAgo = function (iso) {
    if (!iso) return 'never';
    const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 45) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' hr ago';
    const d = Math.round(s / 86400);
    return d === 1 ? 'yesterday' : d + ' days ago';
  };

  U.bytes = function (n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
    return (n / 1024 / 1024).toFixed(1) + ' MB';
  };

  /* UTF-8 safe base64 */
  U.b64encode = function (str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  };
  U.b64decode = function (b64) {
    const bin = atob(String(b64).replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  };

  /* Simple string hash (for change detection) */
  U.hash = function (str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  };

  /* ---------- key/value storage: IndexedDB with localStorage fallback ---------- */
  let dbp = null;
  function openDb() {
    if (dbp) return dbp;
    dbp = new Promise((resolve) => {
      try {
        const req = indexedDB.open('webbasic', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('kv');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
    return dbp;
  }
  U.store = {
    async get(key) {
      const db = await openDb();
      if (!db) { try { const v = localStorage.getItem('wb:' + key); return v ? JSON.parse(v) : undefined; } catch (e) { return undefined; } }
      return new Promise((res) => {
        const r = db.transaction('kv').objectStore('kv').get(key);
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(undefined);
      });
    },
    async set(key, val) {
      const db = await openDb();
      if (!db) { try { localStorage.setItem('wb:' + key, JSON.stringify(val)); } catch (e) { /* full */ } return; }
      return new Promise((res) => {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(val, key);
        tx.oncomplete = () => res();
        tx.onerror = () => res();
      });
    },
    async del(key) {
      const db = await openDb();
      if (!db) { try { localStorage.removeItem('wb:' + key); } catch (e) { /* ignore */ } return; }
      return new Promise((res) => {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').delete(key);
        tx.oncomplete = () => res();
      });
    }
  };

  /* Small synchronous settings (never project data) */
  U.pref = {
    get(k, d) { try { const v = localStorage.getItem('wbp:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('wbp:' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
    del(k) { try { localStorage.removeItem('wbp:' + k); } catch (e) { /* ignore */ } }
  };

  /* ---------- toast ---------- */
  U.toast = function (msg, kind) {
    let box = U.$('#toasts');
    if (!box) { box = U.el('<div id="toasts" aria-live="polite"></div>'); document.body.appendChild(box); }
    const t = U.el('<div class="toast ' + (kind || '') + '"></div>');
    t.textContent = msg;
    box.appendChild(t);
    while (box.children.length > 3) box.firstElementChild.remove();
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3700);
  };

  /* ---------- modal dialog ---------- */
  U.dialog = function (opts) {
    return new Promise((resolve) => {
      const wrap = U.el('<div class="modal-back" role="presentation"><div class="modal" role="dialog" aria-modal="true"></div></div>');
      const box = wrap.firstElementChild;
      box.style.maxWidth = (opts.width || 480) + 'px';
      const head = U.el('<div class="modal-head"><h2></h2><button type="button" class="icon-btn" aria-label="Close">&#10005;</button></div>');
      head.querySelector('h2').textContent = opts.title || '';
      box.appendChild(head);
      const body = U.el('<div class="modal-body"></div>');
      if (opts.html) body.innerHTML = opts.html;
      if (opts.text) { const p = document.createElement('p'); p.textContent = opts.text; body.appendChild(p); }
      if (opts.node) body.appendChild(opts.node);
      box.appendChild(body);
      const foot = U.el('<div class="modal-foot"></div>');
      (opts.buttons || [{ label: 'OK', value: true, primary: true }]).forEach((b) => {
        const btn = U.el('<button type="button" class="btn"></button>');
        if (b.primary) btn.classList.add('primary');
        if (b.danger) btn.classList.add('danger');
        btn.textContent = b.label;
        btn.addEventListener('click', async () => {
          if (b.onClick) { const keep = await b.onClick(body); if (keep === false) return; }
          close(typeof b.value === 'function' ? b.value(body) : b.value);
        });
        foot.appendChild(btn);
      });
      box.appendChild(foot);
      function close(v) {
        document.removeEventListener('keydown', onKey, true);
        wrap.remove();
        resolve(v);
      }
      function onKey(e) {
        if (e.key === 'Escape') { e.stopPropagation(); close(undefined); }
      }
      head.querySelector('button').addEventListener('click', () => close(undefined));
      wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(undefined); });
      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(wrap);
      const first = body.querySelector('input,select,textarea') || foot.querySelector('.primary') || foot.querySelector('button');
      if (first) setTimeout(() => first.focus(), 30);
      if (opts.onOpen) opts.onOpen(body, close);
    });
  };

  U.confirm = (title, text, okLabel, danger) => U.dialog({
    title, text,
    buttons: [{ label: 'Cancel', value: false }, { label: okLabel || 'OK', value: true, primary: !danger, danger: !!danger }]
  });

  U.prompt = (title, label, value) => {
    const node = U.el('<div><label class="lbl"></label><input class="fld" type="text"></div>');
    node.querySelector('label').textContent = label;
    const inp = node.querySelector('input');
    inp.value = value || '';
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') node.closest('.modal').querySelector('.primary').click(); });
    return U.dialog({
      title, node,
      buttons: [{ label: 'Cancel', value: undefined }, { label: 'OK', value: () => inp.value.trim(), primary: true }]
    });
  };

  U.copyText = async function (text) {
    try { await navigator.clipboard.writeText(text); U.toast('Copied'); return true; }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      ta.remove();
      U.toast(ok ? 'Copied' : 'Could not copy. Select the text and copy it yourself.');
      return ok;
    }
  };

  U.download = function (blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };

  U.isTyping = function (el) {
    el = el || document.activeElement;
    if (!el) return false;
    const t = el.tagName;
    return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || el.isContentEditable;
  };

  window.U = U;
})();
