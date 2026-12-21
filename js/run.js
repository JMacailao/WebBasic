/* WebBasic - Run: open the project in a real browser tab (Chrome, Edge, any browser).
   The service worker serves the generated files from a cache at …/run/, so forms, links and
   Form.open() work like a real site. The tab reloads by itself when you change something. */
(function () {
  'use strict';
  const CACHE = 'webbasic-run';
  const Run = { active: false, written: {}, testData: false };
  window.WBRun = Run;

  const MIME = {
    html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'application/javascript; charset=utf-8',
    json: 'application/json; charset=utf-8', webmanifest: 'application/manifest+json', md: 'text/plain; charset=utf-8',
    svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp'
  };

  let chan = null;
  try { chan = new BroadcastChannel('webbasic-run'); } catch (e) { chan = null; }

  Run.base = () => new URL('run/', location.href.split('#')[0].split('?')[0]).href;

  /* Is the service worker ready to serve …/run/? */
  Run.supported = async function () {
    if (!('serviceWorker' in navigator) || !window.caches) return false;
    try {
      const r = await fetch(Run.base() + '__ping', { cache: 'no-store' });
      return r.ok && (await r.text()) === 'webbasic-run';
    } catch (e) { return false; }
  };

  /* What runs in the tab. PHP can't run in a browser, so PHP projects run with test data here. */
  function variant(p) {
    const v = Store.normalize(U.clone(p));
    v.images = p.images;
    v.siteMenu = false; /* Run shows pages without the website menu bar */
    Run.testData = WBGen.isPhpDb(p);
    if (Run.testData) { v.db.provider = 'none'; v.exportMode = 'js'; }
    return v;
  }

  function liveJs() {
    return '/* WebBasic Run: reloads this tab when you change something in WebBasic */\n(function () {\n' +
      '  try { var ch = new BroadcastChannel("webbasic-run"); ch.onmessage = function (e) { if (e.data && e.data.type === "reload") location.reload(); }; } catch (e) { /* old browser */ }\n' +
      (Run.testData ? '  window.addEventListener("DOMContentLoaded", function () { var b = document.createElement("div"); b.textContent = "Test data: PHP runs on XAMPP, so saves stay in this browser"; b.style.cssText = "position:fixed;right:8px;bottom:8px;z-index:99999;background:#fff4ce;color:#6b3d00;border:1px solid #e8a33d;border-radius:6px;padding:4px 10px;font:12px Segoe UI,sans-serif"; document.body.appendChild(b); });\n' : '') +
      '})();\n';
  }

  function build(p) {
    const v = variant(p);
    const files = WBGen.files(v, { includeEnv: false }).filter((f) => !/\.(php|sql)$|^\.|^api\//.test(f.path) && f.path !== 'sw.js');
    const folder = WBGen.folder(v);
    const depth = folder ? folder.split('/').filter(Boolean).length : 0;
    files.forEach((f) => {
      if (!/\.html$/.test(f.path)) return;
      const rel = f.path.indexOf('/') >= 0 ? '../'.repeat(f.path.split('/').length - 1) : '';
      f.content = f.content.replace('</body>', '<script src="' + rel + '__live.js"></script>\n</body>')
        .replace(/<script>if \('serviceWorker' in navigator\)[^<]*<\/script>\n?/, '');
    });
    files.push({ path: '__live.js', content: liveJs(), encoding: 'utf-8' });
    return { files, folder, depth };
  }

  function body(f) {
    if (f.encoding !== 'base64') return f.content;
    const bin = atob(f.content);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  /* Put the files in the cache the service worker reads from. Only changed files are written. */
  Run.write = async function () {
    const p = Store.project;
    if (!p) return null;
    const b = build(p);
    const cache = await caches.open(CACHE);
    const base = Run.base();
    const now = {};
    await Promise.all(b.files.map(async (f) => {
      const h = U.hash(f.path + ':' + f.content);
      now[f.path] = h;
      if (Run.written[f.path] === h) return;
      const ext = (f.path.split('.').pop() || '').toLowerCase();
      await cache.put(new Request(base + f.path), new Response(body(f), { headers: { 'Content-Type': MIME[ext] || 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } }));
    }));
    await Promise.all(Object.keys(Run.written).filter((x) => !(x in now)).map((x) => cache.delete(base + x)));
    const changed = Object.keys(now).some((k) => Run.written[k] !== now[k]) || Object.keys(Run.written).length !== Object.keys(now).length;
    Run.written = now;
    return { folder: b.folder, changed };
  };

  /* Open a form in a real browser tab */
  Run.start = async function (form) {
    const p = Store.project;
    if (!p || !p.forms.length) return;
    form = form || p.forms[0];
    if (WBGen.isPhpDb(p)) {
      const choice = await phpChoice(p, form);
      if (!choice) return;
      if (choice === 'xampp') return;
    }
    /* open the tab right away (browsers allow pop-ups only straight after a click) */
    const win = window.open('', 'webbasic-run');
    await Store.saveNow();
    if (!(await Run.supported())) {
      serveDocs();
      const doc = WBGen.previewDoc(form, p, { live: true });
      const url = URL.createObjectURL(new Blob([doc], { type: 'text/html' }));
      if (win) win.location.href = url; else window.open(url, '_blank');
      U.toast('Opened this form only. To run the whole project in a tab, open WebBasic from GitHub Pages or localhost.', 'warn');
      return;
    }
    const res = await Run.write();
    const first = !Run.active;
    Run.active = true;
    const url = Run.base() + res.folder + form.name + '.html';
    if (win && !win.closed) { win.location.href = url; try { win.focus(); } catch (e) { /* ignore */ } }
    else if (!window.open(url, 'webbasic-run')) {
      U.dialog({ title: 'Allow pop-ups', html: '<p>Your browser blocked the new tab. Allow pop-ups for WebBasic, or open this link:</p><p><a href="' + U.esc(url) + '" target="webbasic-run" rel="noopener">' + U.esc(url) + '</a></p>' });
      return;
    }
    if (first) U.toast('Running in a browser tab. It reloads when you change something.', 'ok');
  };

  /* Run in a single tab: pages shown inside divs and pop-ups ask this editor for their HTML */
  function serveDocs() {
    if (Run.serving) return;
    Run.serving = true;
    window.addEventListener('message', (e) => {
      const d = e.data;
      if (!d || d.wb !== 'popdoc' || !e.source || e.source === window) return;
      const pv = document.querySelector('.pv-frame');
      if (pv && e.source === pv.contentWindow) return; /* the Preview answers its own */
      const p = Store.project;
      const pf = p && p.forms.find((x) => x.name === d.name);
      e.source.postMessage({ wb: 'popdoc', rid: d.rid, name: d.name, html: pf ? WBGen.previewDoc(pf, p, { live: true, args: d.args || null, popup: d.mode === 'in' ? 'in' : '1' }) : '' }, '*');
    });
  }

  async function phpChoice(p, form) {
    const ext = WBGen.nativeMode(p) ? '.php' : '.html';
    const saved = p.xamppUrl || ('http://localhost/' + (p.repo ? p.repo.name : p.name).replace(/[^A-Za-z0-9._-]+/g, '-') + '/');
    const node = U.el(`<div>
      <p>PHP runs on a server, not inside the browser. Pick how to run <b>${U.esc(form.name)}</b>:</p>
      <label class="radio-card" style="margin-bottom:8px"><input type="radio" name="rc" value="xampp" checked><span><b>Open on XAMPP</b> (real database)<br><span class="small muted">Download the zip and copy it into htdocs first, so XAMPP has the newest files.</span></span></label>
      <div class="field" style="margin:-2px 0 12px 30px"><label class="lbl" for="rcUrl">Project address on XAMPP</label><input id="rcUrl" class="fld" value="${U.esc(saved)}" spellcheck="false"></div>
      <label class="radio-card"><input type="radio" name="rc" value="test"><span><b>Run here with test data</b><br><span class="small muted">Opens in a browser tab right away. Saves stay in this browser.</span></span></label>
    </div>`);
    const res = await U.dialog({
      title: 'Run ' + form.name, node, width: 540,
      buttons: [{ label: 'XAMPP help', onClick: () => { App.xamppHelp(); return false; } }, { label: 'Download zip', onClick: () => { App.exportZip(); return false; } }, { label: 'Cancel', value: null }, {
        label: 'Run', primary: true,
        value: (b) => ({ how: b.querySelector('input[name=rc]:checked').value, url: b.querySelector('#rcUrl').value.trim() })
      }]
    });
    if (!res) return null;
    if (res.how === 'xampp') {
      let url = res.url;
      if (!/^https?:\/\//.test(url)) { U.toast('Type an address that starts with http://', 'bad'); return null; }
      if (!url.endsWith('/')) url += '/';
      p.xamppUrl = url;
      Store.save();
      const target = url + WBGen.folder(p) + form.name + ext;
      if (!window.open(target, 'webbasic-run')) U.dialog({ title: 'Allow pop-ups', html: '<p>Open this link:</p><p><a href="' + U.esc(target) + '" target="webbasic-run" rel="noopener">' + U.esc(target) + '</a></p>' });
      return 'xampp';
    }
    return 'test';
  }

  /* Live reload: after each save, update the files and tell open tabs to reload */
  const refresh = U.debounce(async () => {
    if (!Run.active || !Store.project) return;
    try {
      const r = await Run.write();
      if (r && r.changed && chan) chan.postMessage({ type: 'reload' });
    } catch (e) { /* cache unavailable */ }
  }, 500);
  Store.on((what) => { if (what === 'saved' || what === 'project') refresh(); });
})();
