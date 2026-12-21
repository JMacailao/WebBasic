/* WebBasic - screens: 1 Sign in, 2 Choose repo, 3 Dashboard */
(function () {
  'use strict';
  const $ = U.$, $$ = U.$$;
  const S = {};
  window.WBScreens = S;

  const LOGO = '<span class="brand-mark"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 8h18M7 12h6M7 16h10"/></svg></span>';
  const CHECK = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0f7b0f" stroke-width="2.2"><path d="M5 12l5 5 9-10"/></svg>';
  const GIT = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 7v10M18 10c0 4-6 3-11.5 7"/></svg>';
  S.LOGO = LOGO;

  function avatar() {
    const u = GH.user;
    if (u && u.avatar_url) return '<span class="avatar"><img alt="" src="' + U.esc(u.avatar_url + (u.avatar_url.indexOf('?') >= 0 ? '&' : '?') + 's=64') + '"></span>';
    const n = (u && (u.name || u.login)) || 'Me';
    return '<span class="avatar">' + U.esc(n.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase()) + '</span>';
  }

  /* =============== 1. SIGN IN =============== */
  S.signin = async function (root) {
    const recent = await Store.list();
    root.innerHTML = `<div class="signin">
      <section class="signin-hero">
        <div class="row">${LOGO}<span><span style="display:block;font-size:20px;font-weight:600">WebBasic</span><span style="display:block;font-size:13px;color:#e6f0fa">Make it simple and easy</span></span></div>
        <div>
          <h1>Design Windows-style forms for the web.</h1>
          <p>Drag controls onto a form, write the events, connect Supabase, Firebase, MariaDB or XAMPP, and save every change to your own GitHub repo.</p>
        </div>
        <div class="mini-form" aria-hidden="true">
          <div style="display:flex;align-items:center;height:28px;padding-left:10px;background:#fff;border-bottom:1px solid #dcdcdc"><span style="flex:1">Customer entry</span><span style="width:36px;text-align:center">&#8211;</span><span style="width:36px;text-align:center">&#9633;</span><span style="width:36px;line-height:28px;text-align:center;background:#c42b1c;color:#fff">&#10005;</span></div>
          <div style="position:relative;height:150px;background-image:radial-gradient(#b8b8b8 1px,transparent 1px);background-size:8px 8px">
            <span style="position:absolute;left:14px;top:20px">Customer name:</span><span style="position:absolute;left:120px;top:16px;width:46%;height:22px;background:#fff;border:1px solid #7a7a7a"></span>
            <span style="position:absolute;left:14px;top:54px">Email:</span><span style="position:absolute;left:120px;top:50px;width:46%;height:22px;background:#fff;border:1px solid #7a7a7a"></span>
            <span style="position:absolute;right:14px;bottom:16px;width:76px;height:24px;background:#e1e1e1;border:1px solid #adadad;display:flex;align-items:center;justify-content:center;outline:1px dashed #000;outline-offset:2px">Save</span>
          </div>
        </div>
      </section>
      <section class="signin-side" aria-labelledby="si-h">
        <div class="signin-box">
          <ol class="steps" aria-label="Setup steps"><li class="on">1 Sign in</li><li>2 Choose repo</li><li>3 Start designing</li></ol>
          <h2 id="si-h" style="margin:0;font-size:28px;font-weight:600">Sign in to get started</h2>
          <p class="muted" style="margin:8px 0 22px;font-size:15px">WebBasic saves your forms to GitHub, so it needs your permission first.</p>
          <button type="button" class="btn dark big" style="width:100%" data-a="github">${GIT}Continue with GitHub</button>
          ${GH.oauthReady() ? '<p class="small muted" style="margin:6px 0 0">One tap: GitHub asks you to allow WebBasic, then you come right back.</p>' : ''}
          <div class="row" style="justify-content:space-between;margin-top:10px">
            <button type="button" class="btn ghost sm" data-a="token">Use a personal access token</button>
            <button type="button" class="btn ghost sm" data-a="offline">Work offline (no GitHub)</button>
          </div>
          <div class="card" style="margin-top:20px;padding:16px 18px">
            <div style="font-weight:600;margin-bottom:8px">GitHub will ask you to allow:</div>
            <div class="perm">${CHECK}<span>Create new repositories for your forms</span></div>
            <div class="perm">${CHECK}<span>Read and write files in the repos you choose</span></div>
            <div class="perm">${CHECK}<span>Turn on GitHub Pages to publish forms</span></div>
            <div class="small muted" style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)">You type your password on github.com, never here. You can remove access any time in GitHub settings.</div>
          </div>
          ${recent.length ? '<div style="margin-top:22px"><div class="lbl">Open a project on this device</div>' + recent.slice(0, 5).map((r) => '<button type="button" class="repo-item" style="margin-bottom:6px" data-open="' + U.esc(r.key) + '"><span style="flex:1"><b>' + U.esc(r.name) + '</b><span class="small muted" style="display:block">' + (r.repo ? U.esc(r.repo.owner + '/' + r.repo.name) : 'On this device only') + ' · ' + U.timeAgo(r.updatedAt) + '</span></span></button>').join('') + '</div>' : ''}
          <p class="small muted" style="margin-top:18px"><a href="#" data-a="install" class="hidden" id="installLink">Install WebBasic as an app</a> <a href="#" data-a="auth">Set up "Continue with GitHub"</a></p>
        </div>
      </section>
    </div>`;
    if (App.installPrompt) $('#installLink', root).classList.remove('hidden');
    root.onclick = async (e) => {
      const o = e.target.closest('[data-open]');
      if (o) { if (await Store.open(o.dataset.open)) App.go('#dashboard'); return; }
      const b = e.target.closest('[data-a]');
      if (!b) return;
      e.preventDefault();
      const a = b.dataset.a;
      if (a === 'github') {
        if (GH.oauthReady()) { try { await GH.oauthStart(); } catch (err) { U.toast(err.message, 'bad'); } }
        else S.tokenDialog(true);
      }
      if (a === 'token') S.tokenDialog(false);
      if (a === 'offline') App.startOffline();
      if (a === 'auth') S.authSetup();
      if (a === 'install') App.install();
    };
  };

  S.tokenDialog = async function (fromButton) {
    const node = U.el(`<div>
      ${fromButton ? '<p class="small" style="background:var(--warn-bg);color:var(--warn);padding:8px 10px;border-radius:6px">One-click "Continue with GitHub" is not set up yet. For now, sign in with a GitHub token. It takes a minute.</p>' : ''}
      <ol style="padding-left:20px;margin:0 0 14px">
        <li>Open <a href="https://github.com/settings/tokens/new?scopes=repo&description=WebBasic" target="_blank" rel="noopener">GitHub > New token</a> (the <b>repo</b> box is already ticked).</li>
        <li>Pick an expiry date, then press <b>Generate token</b>.</li>
        <li>Copy the token and paste it here.</li>
      </ol>
      <div class="field"><label class="lbl" for="tokIn">GitHub token</label><input id="tokIn" class="fld" type="password" autocomplete="off" spellcheck="false" placeholder="ghp_... or github_pat_..."></div>
      <p class="hint">The token stays in this browser only, so use WebBasic on your own device. Remove it any time with Sign out. Fine-grained tokens work too: give them Contents, Administration and Pages, all "Read and write".</p>
    </div>`);
    const ok = await U.dialog({
      title: 'Sign in with a GitHub token', node, width: 520,
      buttons: [{ label: 'Cancel', value: false }, {
        label: 'Sign in', primary: true,
        onClick: async (body) => {
          const t = $('#tokIn', body).value.trim();
          if (!t) { U.toast('Paste your token first.', 'bad'); return false; }
          try { const u = await GH.me(t); GH.setToken(t); GH.user = u; return true; }
          catch (err) { U.toast(err.message, 'bad'); return false; }
        }, value: true
      }]
    });
    if (ok) { U.toast('Signed in as ' + GH.user.login, 'ok'); App.go('#repo'); }
  };

  S.authSetup = async function () {
    const mine = U.pref.get('authSupabase', { url: '', key: '' }) || { url: '', key: '' };
    const site = GH.siteAuthConfig();
    const here = location.origin + location.pathname;
    const cb = (u) => (u ? u.replace(/\/$/, '') : 'https://YOUR-PROJECT.supabase.co') + '/auth/v1/callback';
    const node = U.el(`<div class="auth-guide">
      <p>"Continue with GitHub" signs people in with one tap. It uses <b>Supabase Auth</b>, so you need no server of your own. Set it up once (about 5 minutes):</p>
      <ol class="guide">
        <li><b>Supabase:</b> make a free project at <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">supabase.com</a> (or use one you have). Copy its <b>Project URL</b> and <b>publishable (anon) key</b> from Project Settings &gt; API into the boxes below.</li>
        <li><b>GitHub:</b> open <a href="https://github.com/settings/applications/new" target="_blank" rel="noopener">New OAuth App</a>.
          <div class="copyrow"><span>Homepage URL</span><code>${U.esc(here)}</code><button type="button" class="btn sm" data-copy="${U.esc(here)}">Copy</button></div>
          <div class="copyrow"><span>Callback URL</span><code id="cbUrl">${U.esc(cb(mine.url || site.url))}</code><button type="button" class="btn sm" data-copy-id="cbUrl">Copy</button></div>
          Press <b>Register application</b>, then <b>Generate a new client secret</b>.</li>
        <li><b>Supabase:</b> Authentication &gt; Sign In / Providers &gt; <b>GitHub</b>: turn it on and paste the GitHub Client ID and Client secret. The secret stays in Supabase, never in WebBasic.</li>
        <li><b>Supabase:</b> Authentication &gt; URL Configuration &gt; Redirect URLs: add
          <div class="copyrow"><code>${U.esc(here)}</code><button type="button" class="btn sm" data-copy="${U.esc(here)}">Copy</button></div></li>
        <li>Press <b>Check setup</b> below.</li>
      </ol>
      <div class="field"><label class="lbl" for="auUrl">Supabase Project URL</label><input id="auUrl" class="fld" value="${U.esc(mine.url)}" placeholder="${U.esc(site.url || 'https://xxxx.supabase.co')}" spellcheck="false"></div>
      <div class="field"><label class="lbl" for="auKey">Publishable (anon) key</label><input id="auKey" class="fld" value="${U.esc(mine.key)}" placeholder="${site.key ? 'Using the key in webbasic.config.js' : 'eyJ... or sb_publishable_...'}" spellcheck="false"></div>
      <div class="row"><button type="button" class="btn" data-a="check">Check setup</button><span id="auResult" class="small" role="status"></span></div>
      <details style="margin-top:14px"><summary>One-tap for everyone who opens this WebBasic</summary>
        <p class="small">These boxes save the setting on this device only. To turn it on for everyone, put the same two values in <code>webbasic.config.js</code> in your WebBasic repo:</p>
        <pre class="code-view" id="auCfg"></pre>
        <button type="button" class="btn sm" data-copy-id="auCfg">Copy</button>
      </details>
      ${site.url ? '<p class="hint">This copy of WebBasic already has GitHub sign-in set up in webbasic.config.js. Leave the boxes empty to use it.</p>' : '<p class="hint">Leave both boxes empty to keep signing in with a token.</p>'}
    </div>`);
    const val = () => ({ url: node.querySelector('#auUrl').value.trim().replace(/\/$/, ''), key: node.querySelector('#auKey').value.trim() });
    const showCfg = () => {
      const v = val();
      node.querySelector('#auCfg').textContent = "window.WEBBASIC_CONFIG = {\n  githubSignIn: {\n    supabaseUrl: '" + (v.url || site.url) + "',\n    supabaseKey: '" + (v.key || site.key) + "'\n  }\n};";
      node.querySelector('#cbUrl').textContent = cb(v.url || site.url);
    };
    showCfg();
    node.addEventListener('input', showCfg);
    node.addEventListener('click', async (e) => {
      const cp = e.target.closest('[data-copy],[data-copy-id]');
      if (cp) { U.copyText(cp.dataset.copy || node.querySelector('#' + cp.dataset.copyId).textContent); return; }
      if (e.target.closest('[data-a=check]')) {
        const out = node.querySelector('#auResult');
        const v = val();
        const c = v.url && v.key ? v : site;
        if (!c.url || !c.key) { out.textContent = 'Fill in the URL and key first.'; out.style.color = 'var(--bad)'; return; }
        out.textContent = 'Checking…'; out.style.color = '';
        try {
          const r = await GH.checkAuthSetup(c);
          out.textContent = r.github ? 'Ready: Supabase has GitHub sign-in turned on.' : 'Supabase answered, but the GitHub provider is off. Do step 3.';
          out.style.color = r.github ? 'var(--ok)' : 'var(--warn)';
        } catch (err) { out.textContent = err.message; out.style.color = 'var(--bad)'; }
      }
    });
    const res = await U.dialog({ title: 'Set up "Continue with GitHub"', node, width: 640, buttons: [{ label: 'Cancel', value: null }, { label: 'Save', primary: true, value: () => val() }] });
    if (!res) return;
    if ((res.url && !res.key) || (!res.url && res.key)) { U.toast('Fill in both the URL and the key, or leave both empty.', 'bad'); return; }
    GH.setAuthConfig(res);
    U.toast(GH.oauthReady() ? 'Saved. "Continue with GitHub" now signs in with one tap.' : 'Cleared. Sign in with a token.', 'ok');
    if ((location.hash || '#signin') === '#signin') App.route();
  };

  /* =============== 2. CHOOSE REPO =============== */
  S.repo = async function (root) {
    if (!GH.signedIn()) { App.go('#signin'); return; }
    if (!GH.user) { try { await GH.me(); } catch (e) { U.toast(e.message, 'bad'); GH.setToken(''); App.go('#signin'); return; } }
    let mode = 'new';
    let repos = null;
    let pick = null;
    root.innerHTML = `<header class="topbar"><span class="name">${LOGO}<span>WebBasic <span class="muted small" style="font-weight:400">Make it simple and easy</span></span></span>
        <span class="row small">${avatar()}${U.esc(GH.user.login)}</span>${Store.project ? '<a href="#dashboard" class="btn sm">Back to dashboard</a>' : ''}<button type="button" class="btn sm ghost" data-a="signout">Sign out</button></header>
      <main class="page">
        <ol class="steps" style="max-width:520px"><li class="done">1 Signed in</li><li class="on">2 Choose repo</li><li>3 Start designing</li></ol>
        <h1>Where should your forms live?</h1>
        <p class="muted" style="margin:8px 0 22px;font-size:16px">Every "Save to GitHub" becomes a commit in this repository. You can switch repos later.</p>
        <div class="seg" role="group" aria-label="Repository choice" style="margin-bottom:18px"><button type="button" data-m="new" aria-pressed="true">Create new repo</button><button type="button" data-m="old" aria-pressed="false">Use existing repo</button></div>
        <div class="panels"><section class="card panel" id="repoBox" style="flex:999 1 480px;padding:22px"></section>
        <aside class="tree" style="flex:1 1 280px" aria-label="What gets added">
          <div style="font:600 14px var(--font);color:#fff;margin-bottom:6px">What gets added</div>
          <div>your-repo/</div>
          <div style="padding-left:16px">forms/ <span class="c">each form: .html .css .js</span></div>
          <div style="padding-left:16px">images/</div>
          <div style="padding-left:16px">config/config.js</div>
          <div style="padding-left:16px">common.css, common.js</div>
          <div style="padding-left:16px">index.html <span class="c">list of forms</span></div>
          <div style="padding-left:16px">manifest + sw.js <span class="c">install as app</span></div>
          <div style="padding-left:16px">api/, .env.example <span class="c">PHP databases</span></div>
          <div style="padding-left:16px">.gitignore <span class="c">keeps .env private</span></div>
          <div style="padding-left:16px">webbasic.json <span class="c">project file</span></div>
          <div style="padding-left:16px">README.md</div>
          <p style="font:13px/1.5 var(--font);color:#c9d1d9;margin:12px 0 0">In an existing repo, WebBasic never replaces your files without asking you first.</p>
        </aside></div>
      </main>`;
    const box = $('#repoBox', root);
    const dbSel = '<div class="field"><label class="lbl" for="rpDb">Database</label><select id="rpDb" class="fld"><option value="none">Choose later (browser only)</option><option value="supabase">Supabase</option><option value="firebase">Firebase</option><option value="mariadb">MariaDB</option><option value="xampp">XAMPP MySQL</option></select></div>';
    function renderNew() {
      box.innerHTML = `<div class="grid2">
          <div class="field"><label class="lbl" for="rpOwner">Owner</label><select id="rpOwner" class="fld"><option>${U.esc(GH.user.login)}</option></select></div>
          <div class="field"><label class="lbl" for="rpName">Repository name</label><input id="rpName" class="fld" value="forms-app" spellcheck="false"></div>
        </div>
        <div class="field"><label class="lbl" for="rpDesc">Description (optional)</label><input id="rpDesc" class="fld" value="Forms made with WebBasic"></div>
        <fieldset style="border:0;margin:0 0 14px;padding:0"><legend class="lbl">Who can see it</legend><div class="grid2">
          <label class="radio-card"><input type="radio" name="vis" value="private" checked><span><b>Private</b><br><span class="small muted">Only you and people you invite</span></span></label>
          <label class="radio-card"><input type="radio" name="vis" value="public"><span><b>Public</b><br><span class="small muted">Anyone can see the code</span></span></label></div></fieldset>
        <label class="check"><input type="checkbox" id="rpPages"><span>Turn on GitHub Pages so forms get a live link <span class="small muted">(free for public repos)</span></span></label>
        <label class="check"><input type="checkbox" id="rpPwa" checked><span>Make the forms installable as an app (PWA)</span></label>
        <div style="margin-top:14px">${dbSel}</div>
        <div class="row"><button type="button" class="btn primary big" data-a="create">Create repository</button><span class="small muted" id="rpWhere"></span></div>`;
      const upd = () => { $('#rpWhere', box).textContent = 'Creates github.com/' + GH.user.login + '/' + ($('#rpName', box).value.trim() || '...'); };
      $('#rpName', box).oninput = upd; upd();
      $$('input[name=vis]', box).forEach((r) => { r.onchange = () => { $('#rpPages', box).checked = r.value === 'public' && r.checked; }; });
    }
    async function renderOld() {
      box.innerHTML = '<label class="lbl" for="rpSearch">Search your repositories</label><input id="rpSearch" class="fld" type="search" placeholder="Type a repo name"><div class="repo-list" style="margin-top:10px" id="rpList"><p class="empty">Loading your repos…</p></div><div id="rpPick"></div>';
      if (!repos) { try { repos = await GH.repos(); } catch (e) { $('#rpList', box).innerHTML = '<p class="empty">' + U.esc(e.message) + '</p>'; return; } }
      const draw = () => {
        const q = ($('#rpSearch', box).value || '').toLowerCase();
        const list = repos.filter((r) => r.permissions && r.permissions.push && r.full_name.toLowerCase().indexOf(q) >= 0).slice(0, 60);
        $('#rpList', box).innerHTML = list.length ? list.map((r) => '<button type="button" class="repo-item" data-r="' + U.esc(r.full_name) + '" aria-pressed="' + (pick && pick.full_name === r.full_name) + '"><span style="flex:1 1 200px"><b>' + U.esc(r.full_name) + '</b><span class="small muted" style="display:block">' + (r.private ? 'Private' : 'Public') + (r.language ? ' · ' + U.esc(r.language) : '') + ' · updated ' + U.timeAgo(r.pushed_at) + '</span></span></button>').join('') : '<p class="empty">No repos match.</p>';
      };
      $('#rpSearch', box).oninput = draw;
      draw();
      $('#rpList', box).onclick = async (e) => {
        const b = e.target.closest('[data-r]');
        if (!b) return;
        pick = repos.find((r) => r.full_name === b.dataset.r);
        draw();
        const pk = $('#rpPick', box);
        pk.innerHTML = '<p class="small muted" style="margin:12px 0">Checking ' + U.esc(pick.full_name) + '…</p>';
        let branches = [pick.default_branch || 'main'];
        let has = false, found = null, mine = [];
        try {
          branches = await GH.branches(pick.owner.login, pick.name);
          found = await Sync.find(pick.owner.login, pick.name, pick.default_branch);
          has = found != null;
          if (!has) {
            /* files of yours that WebBasic would otherwise write over */
            const t = await GH.tree(pick.owner.login, pick.name, pick.default_branch);
            const ours = ['index.html', 'README.md', '.gitignore', 'common.js', 'common.css', 'config/config.js', 'sw.js', 'manifest.webmanifest', '.htaccess', 'schema.sql', 'api/crud.php', 'api/db.php', 'api/auth.php'];
            mine = Object.keys(t.files).filter((x) => ours.indexOf(x) >= 0 || /^forms\//.test(x));
          }
        } catch (err) { /* empty repo or no access */ }
        if (!branches.length) branches = [pick.default_branch || 'main'];
        const shown = mine.slice(0, 5).map((x) => '<code>' + U.esc(x) + '</code>').join(', ') + (mine.length > 5 ? ' and ' + (mine.length - 5) + ' more' : '');
        const note = has ? 'This repo already has a WebBasic project' + (found ? ' in the <code>' + U.esc(found) + '</code> folder' : '') + '. Your forms open as they are.'
          : mine.length ? 'This repo already has ' + shown + '. WebBasic will not replace your files: before the first save it asks whether to put its files in their own folder or keep yours.'
            : 'This repo has no WebBasic project yet. WebBasic adds its files in one commit and leaves your other files alone.';
        pk.innerHTML = `<div style="margin-top:14px;padding:10px 12px;border-radius:6px;background:${has || !mine.length ? 'var(--ok-bg)' : 'var(--warn-bg)'};color:${has || !mine.length ? 'var(--ok)' : 'var(--warn)'};font-size:13.5px">${note}</div>
          <div class="grid2" style="margin-top:12px"><div class="field"><label class="lbl" for="rpBranch">Branch</label><select id="rpBranch" class="fld">${branches.map((x) => '<option' + (x === pick.default_branch ? ' selected' : '') + '>' + U.esc(x) + '</option>').join('')}</select></div>
          <div class="field"><label class="lbl" for="rpFolder">Folder for forms</label><input id="rpFolder" class="fld" value="forms/"${has ? ' disabled' : ''}></div></div>
          ${has ? '' : dbSel + '<label class="check"><input type="checkbox" id="rpPages"><span>Turn on GitHub Pages</span></label>'}
          <button type="button" class="btn primary big" data-a="use" style="margin-top:8px">Use ${U.esc(pick.name)}</button>`;
      };
    }
    renderNew();
    root.onclick = async (e) => {
      const m = e.target.closest('[data-m]');
      if (m) { mode = m.dataset.m; $$('[data-m]', root).forEach((x) => x.setAttribute('aria-pressed', x.dataset.m === mode)); if (mode === 'new') renderNew(); else renderOld(); return; }
      const b = e.target.closest('[data-a]');
      if (!b) return;
      if (b.dataset.a === 'signout') { await GH.signOut(); App.go('#signin'); return; }
      if (b.dataset.a === 'create') {
        const name = $('#rpName', box).value.trim();
        if (!/^[A-Za-z0-9._-]{1,100}$/.test(name)) { U.toast('Repo names use letters, numbers, - _ and . only.', 'bad'); return; }
        b.disabled = true; b.textContent = 'Creating…';
        try {
          const r = await GH.createRepo({ name, description: $('#rpDesc', box).value, private: $('input[name=vis]:checked', box).value === 'private' });
          await new Promise((res) => setTimeout(res, 1500));
          await Sync.connect({ owner: r.owner.login, name: r.name, branch: r.default_branch || 'main', provider: $('#rpDb', box).value, pages: $('#rpPages', box).checked, pwa: $('#rpPwa', box).checked, projectName: r.name, onProgress: (d, t) => { b.textContent = 'Adding files ' + d + '/' + t + '…'; } });
          U.toast('Created ' + r.full_name, 'ok');
          App.go('#dashboard');
        } catch (err) { U.toast(err.message, 'bad'); b.disabled = false; b.textContent = 'Create repository'; }
      }
      if (b.dataset.a === 'use' && pick) {
        b.disabled = true; b.textContent = 'Connecting…';
        try {
          const db = $('#rpDb', box);
          const pg = $('#rpPages', box);
          const res = await Sync.connect({ owner: pick.owner.login, name: pick.name, branch: $('#rpBranch', box).value, formsFolder: $('#rpFolder', box).value, provider: db ? db.value : null, pages: pg ? pg.checked : false, projectName: pick.name, onProgress: (d, t) => { b.textContent = 'Adding files ' + d + '/' + t + '…'; } });
          U.toast(res.opened ? 'Opened ' + pick.full_name : 'Connected ' + pick.full_name, 'ok');
          App.go('#dashboard');
        } catch (err) { U.toast(err.message, 'bad'); b.disabled = false; b.textContent = 'Use ' + pick.name; }
      }
    };
  };

  /* =============== 3. DASHBOARD =============== */
  S.dashboard = function (root) {
    const p = Store.project;
    if (!p) { App.go('#signin'); return; }
    const ch = p.repo ? Sync.changes(p) : null;
    const pending = ch ? ch.changed.length + ch.deletes.length : 0;
    const ctrlCount = p.forms.reduce((n, f) => n + f.controls.length, 0);
    const dbName = { none: 'Browser only', supabase: 'Supabase', firebase: 'Firebase', mariadb: 'MariaDB', xampp: 'XAMPP MySQL' }[p.db.provider];
    const ext = WBGen.nativeMode(p) ? '.php' : '.html';
    root.innerHTML = `<div class="dash">
      <nav class="dash-nav" aria-label="Main">
        <div class="row" style="padding:2px 10px 16px">${LOGO}<span><b style="display:block;font-size:15px">WebBasic</b><span class="small muted">Make it simple and easy</span></span></div>
        <a href="#dashboard" class="on" aria-current="page">Dashboard</a>
        <button type="button" data-a="new">New form</button>
        <button type="button" data-go="forms">Forms</button>
        <button type="button" data-go="reports">Reports</button>
        <button type="button" data-go="data">Data sources</button>
        <button type="button" data-go="github">GitHub sync</button>
        <button type="button" data-go="activity">Activity</button>
        ${p.repo ? '<button type="button" data-a="history">History</button>' : ''}
        <button type="button" data-a="settings">Settings</button>
        <button type="button" data-a="darkmode" aria-pressed="${document.documentElement.getAttribute('data-theme') === 'dark'}">Dark mode</button>
        <div class="who" style="margin-top:14px;padding:12px 10px;border-top:1px solid var(--line);display:flex;gap:10px;align-items:center">${avatar()}<span class="small"><b style="display:block">${U.esc(GH.user ? GH.user.login : (GH.signedIn() ? 'Signed in' : 'Offline'))}</b><span class="muted">${p.repo ? U.esc(p.repo.name + ' · ' + (p.repo.branch || 'main')) : 'This device only'}</span></span></div>
        ${GH.signedIn() ? '<a href="#repo">Switch repo</a>' : '<a href="#signin">Connect GitHub</a>'}
        <button type="button" data-a="signout">${GH.signedIn() ? 'Sign out' : 'Close project'}</button>
      </nav>
      <main class="dash-main">
        <header class="row" style="justify-content:space-between">
          <div><h1 style="margin:0;font-size:30px;font-weight:600">${U.esc(p.name)}</h1><p class="muted" style="margin:4px 0 0">${p.repo ? 'github.com/' + U.esc(p.repo.owner + '/' + p.repo.name) : 'Saved on this device only'} · ${p.forms.length} form${p.forms.length === 1 ? '' : 's'}</p></div>
          <div class="row"><button type="button" class="btn" data-a="zip">Download zip</button>${p.repo ? '<button type="button" class="btn" data-a="pull">Pull latest</button>' : ''}<button type="button" class="btn" data-a="template">Add a ready-made app</button><button type="button" class="btn primary" data-a="new">New form</button></div>
        </header>
        <section class="stats" aria-label="Summary">
          <div class="card stat"><div class="k">Forms</div><div class="v">${p.forms.length}</div><div class="d muted">${ctrlCount} controls in all</div></div>
          <div class="card stat"><div class="k">Not on GitHub yet</div><div class="v">${p.repo ? pending : '–'}</div><div class="d" style="color:${pending ? 'var(--warn)' : 'var(--ok)'}">${p.repo ? (pending ? 'file' + (pending === 1 ? '' : 's') + ' to push' : 'Everything is pushed') : 'Not connected'}</div></div>
          <div class="card stat"><div class="k">Database</div><div class="v" style="font-size:24px;padding:4px 0">${dbName}</div><div class="d muted">${WBGen.isPhpDb(p) ? (WBGen.nativeMode(p) ? 'Native PHP pages' : 'JS + PHP API') : p.db.provider === 'none' ? 'Pick one in Data sources' : 'Straight from the browser'}</div></div>
          <div class="card stat"><div class="k">Images</div><div class="v">${(p.images || []).length}</div><div class="d muted">${U.bytes((p.images || []).reduce((n, i) => n + (i.bytes || 0), 0))}</div></div>
        </section>
        <div class="panels">
          <section class="card" id="forms" style="flex:999 1 520px" aria-labelledby="forms-h">
            <div class="panel-head" style="padding:16px 18px 0"><h2 id="forms-h" style="margin:0;font-size:18px">Forms</h2><span class="small muted">Each form: ${U.esc(WBGen.folder(p))}Name${ext}, .css, .js</span></div>
            ${p.forms.length ? `<div class="tbl-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th scope="col" style="width:32%">Form</th><th scope="col" style="width:16%">Controls</th><th scope="col" style="width:20%">Edited</th><th scope="col" style="width:32%"><span class="sr">Actions</span></th></tr></thead><tbody>
              ${p.forms.map((f) => '<tr><th scope="row" style="text-align:left;padding:10px 12px;border-bottom:1px solid var(--line)"><a href="#editor/' + f.id + '" style="font-weight:600">' + U.esc(f.name) + '</a><div class="small muted" style="font-weight:400">' + U.esc(f.title || '') + '</div></th><td>' + f.controls.length + '</td><td class="muted">' + U.timeAgo(f.updatedAt || p.updatedAt) + '</td><td><div class="acts"><a class="btn sm primary" href="#editor/' + f.id + '">Open</a><button type="button" class="btn sm" data-f="rename" data-id="' + f.id + '">Rename</button><button type="button" class="btn sm" data-f="dup" data-id="' + f.id + '">Duplicate</button><button type="button" class="btn sm" data-f="del" data-id="' + f.id + '">Delete</button></div></td></tr>').join('')}
            </tbody></table></div>` : '<p class="empty">No forms yet. <button type="button" class="btn primary sm" data-a="new">Make your first form</button></p>'}
          </section>
          <section class="card panel" id="github" style="flex:1 1 300px" aria-labelledby="gh-h"></section>
        </div>
        <div class="panels">
          <section class="card panel" id="reports" style="flex:1 1 100%" aria-labelledby="rp-h"><div class="panel-head"><h2 id="rp-h">Reports</h2><button type="button" class="btn sm" data-a="newreport">New report</button></div>
            ${(p.reports || []).length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th scope="col">Report</th><th scope="col">Table</th><th scope="col">Paper</th><th scope="col"><span class="sr">Actions</span></th></tr></thead><tbody>' +
              p.reports.map((r) => '<tr><th scope="row" style="text-align:left;padding:10px 12px;border-bottom:1px solid var(--line)"><a href="#report/' + r.id + '" style="font-weight:600">' + U.esc(r.name) + '</a><div class="small muted" style="font-weight:400">' + U.esc(r.title || '') + '</div></th><td>' + U.esc(r.table || '(from code)') + '</td><td class="muted">' + U.esc(r.paper === 'Receipt' ? 'Receipt' : r.paper + (r.landscape ? ' landscape' : '')) + '</td><td><div class="acts"><a class="btn sm primary" href="#report/' + r.id + '">Design</a></div></td></tr>').join('') + '</tbody></table></div>'
              : '<p class="muted" style="margin:0">Printable lists, summaries and receipts with headers, groups and totals. Print them from a button or with <code>Report.show(\'Name\')</code>.</p>'}
          </section>
        </div>
        <div class="panels">
          <section class="card panel" id="data" style="flex:1 1 420px" aria-labelledby="db-h"><div class="panel-head"><h2 id="db-h">Data sources</h2></div><div id="dbBox"></div></section>
          <section class="card panel" id="activity" style="flex:1 1 320px" aria-labelledby="act-h"><div class="panel-head"><h2 id="act-h">Recent activity</h2></div>
            ${(p.activity || []).slice(0, 10).map((a) => '<div class="list-row"><span class="muted" style="flex:none;width:76px">' + U.timeAgo(a.at) + '</span><span>' + U.esc(a.text) + '</span></div>').join('') || '<p class="empty">Nothing yet.</p>'}</section>
        </div>
      </main></div>`;
    githubPanel($('#github', root), p, ch, pending);
    WBPanels.dbEditor($('#dbBox', root), () => {}, false);
    root.onclick = async (e) => {
      const g = e.target.closest('[data-go]');
      if (g) { const t = $('#' + g.dataset.go, root); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const fb = e.target.closest('[data-f]');
      if (fb) { formAction(fb.dataset.f, fb.dataset.id); return; }
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      if (a === 'new') { const f = await WBEditor.newFormDialog(); if (f) App.go('#editor/' + f.id); }
      if (a === 'template') { if (await WBTemplates.dialog()) App.route(); }
      if (a === 'newreport') { const r = await WBReports.create(); if (r) App.go('#report/' + r.id); }
      if (a === 'zip') App.exportZip();
      if (a === 'pull') App.pull();
      if (a === 'push') App.pushDialog();
      if (a === 'pages') App.enablePages();
      if (a === 'settings') App.settings();
      if (a === 'darkmode') { App.setAppTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); b.setAttribute('aria-pressed', String(document.documentElement.getAttribute('data-theme') === 'dark')); }
      if (a === 'history') App.history();
      if (a === 'signout') {
        if (GH.signedIn()) { if (!(await U.confirm('Sign out', 'Sign out of GitHub on this device? Your projects stay saved here.', 'Sign out'))) return; await GH.signOut(); }
        Store.project = null; U.pref.del('lastProject'); App.go('#signin');
      }
    };
  };

  function githubPanel(box, p, ch, pending) {
    if (!p.repo) {
      box.innerHTML = '<div class="panel-head"><h2 id="gh-h">GitHub sync</h2><span class="chip">Not connected</span></div><p class="muted">This project is only on this device. Connect a repo to keep every change on GitHub.</p><div class="row"><a class="btn primary" href="' + (GH.signedIn() ? '#repo' : '#signin') + '">Connect GitHub</a><button type="button" class="btn" data-a="zip">Download zip</button></div>';
      return;
    }
    const r = p.repo;
    box.innerHTML = `<div class="panel-head"><h2 id="gh-h">GitHub sync</h2><span class="chip ${GH.signedIn() ? 'ok' : 'warn'}">${GH.signedIn() ? 'Connected' : 'Signed out'}</span></div>
      <div class="grid2 small" style="margin-bottom:12px">
        <div><div class="muted">Repository</div><a href="https://github.com/${U.esc(r.owner + '/' + r.name)}" target="_blank" rel="noopener" style="font-weight:600;overflow-wrap:anywhere">${U.esc(r.owner + '/' + r.name)}</a></div>
        <div><div class="muted">Branch</div><b>${U.esc(r.branch || 'main')}</b></div>
        <div><div class="muted">Last push</div><b>${U.timeAgo(p.sync.lastPushAt)}</b></div>
        <div><div class="muted">GitHub Pages</div>${r.pagesUrl ? '<a href="' + U.esc(r.pagesUrl.replace(/\/?$/, '/') + (p.repoFolder || '')) + '" target="_blank" rel="noopener">Open site</a>' : '<button type="button" class="btn sm" data-a="pages">Turn on</button>'}</div>
      </div>
      <div style="background:var(--panel2);border-radius:6px;padding:10px 12px;font-size:13px;margin-bottom:12px">
        <b>${pending ? pending + ' file' + (pending === 1 ? '' : 's') + ' waiting to push' : 'Everything is on GitHub'}</b>
        ${ch.changed.slice(0, 6).map((f) => '<div class="muted" style="overflow-wrap:anywhere">' + U.esc(f.path) + '</div>').join('')}${ch.deletes.slice(0, 3).map((x) => '<div style="color:var(--bad)">removed ' + U.esc(x) + '</div>').join('')}${pending > 9 ? '<div class="muted">and more…</div>' : ''}
      </div>
      <div class="row"><button type="button" class="btn primary" data-a="push" ${pending ? '' : 'disabled'}>Save to GitHub</button><button type="button" class="btn" data-a="pull">Pull latest</button><button type="button" class="btn" data-a="history">History</button></div>`;
  }

  async function formAction(act, id) {
    const p = Store.project;
    const f = Store.form(id);
    if (!f) return;
    if (act === 'rename') {
      const n = await U.prompt('Rename form', 'New name (letters, numbers and _)', f.name);
      if (!n || n === f.name) return;
      if (!WBControls.validName(n) || p.forms.some((x) => x.name === n)) { U.toast('That name is not allowed or already used.', 'bad'); return; }
      Store.log('Renamed form ' + f.name + ' to ' + n);
      f.name = n;
    }
    if (act === 'dup') {
      const c = U.clone(f);
      c.id = U.uid();
      c.name = Store.uniqueFormName(f.name + 'Copy');
      c.controls.forEach((k) => { k.id = U.uid(); });
      p.forms.push(c);
      Store.log('Duplicated ' + f.name + ' as ' + c.name);
    }
    if (act === 'del') {
      if (!(await U.confirm('Delete form', 'Delete ' + f.name + ' and its files? If the project is on GitHub, the files are removed on the next push.', 'Delete', true))) return;
      p.forms = p.forms.filter((x) => x.id !== id);
      Store.log('Deleted form ' + f.name);
    }
    await Store.saveNow();
    App.route();
  }
})();
