/* WebBasic - talks to GitHub: sign in, repos, commits, Pages */
(function () {
  'use strict';
  const API = 'https://api.github.com';

  const GH = { user: null };

  GH.token = () => U.pref.get('ghToken', '');
  GH.setToken = (t) => { if (t) U.pref.set('ghToken', t); else U.pref.del('ghToken'); GH.user = null; };
  GH.signedIn = () => !!GH.token();

  GH.api = async function (path, opts) {
    opts = opts || {};
    const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    const t = opts.token || GH.token();
    if (t) headers.Authorization = 'Bearer ' + t;
    if (opts.body) headers['Content-Type'] = 'application/json';
    let res;
    try {
      res = await fetch(path.indexOf('http') === 0 ? path : API + path, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined, cache: 'no-store' });
    } catch (e) {
      throw new Error('Could not reach GitHub. Check your internet connection.');
    }
    if (res.status === 204) return null;
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok) {
      const err = new Error(explain(res.status, data, path));
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  };

  function explain(status, data, path) {
    const msg = (data && data.message) || '';
    if (status === 401) return 'GitHub did not accept the sign-in. Sign in again.';
    if (status === 403 && /rate limit/i.test(msg)) return 'GitHub rate limit reached. Wait a few minutes and try again.';
    if (status === 403 || (status === 404 && /\/user\/repos|\/pages/.test(path))) return 'GitHub says this sign-in is not allowed to do that. Check the token\'s permissions.' + (msg ? ' (' + msg + ')' : '');
    if (status === 422 && /name already exists/i.test(JSON.stringify(data || {}))) return 'A repository with that name already exists.';
    return msg || ('GitHub error ' + status);
  }

  GH.me = async function (token) {
    const u = await GH.api('/user', { token });
    if (!token) GH.user = u;
    return u;
  };

  GH.repos = async function () {
    const all = [];
    for (let page = 1; page <= 3; page++) {
      const list = await GH.api('/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member&page=' + page);
      all.push.apply(all, list);
      if (list.length < 100) break;
    }
    return all;
  };

  GH.createRepo = function (o) {
    return GH.api('/user/repos', { method: 'POST', body: { name: o.name, description: o.description || '', private: !!o.private, auto_init: true } });
  };

  GH.branches = async function (owner, repo) {
    const list = await GH.api('/repos/' + owner + '/' + repo + '/branches?per_page=100');
    return list.map((b) => b.name);
  };

  GH.getRepo = (owner, repo) => GH.api('/repos/' + owner + '/' + repo);

  /* Read one file. Returns { text | base64, sha } or null when missing. */
  GH.getFile = async function (owner, repo, path, ref, asBase64) {
    try {
      const d = await GH.api('/repos/' + owner + '/' + repo + '/contents/' + encodeURI(path) + (ref ? '?ref=' + encodeURIComponent(ref) : ''));
      if (!d || Array.isArray(d)) return null;
      let b64 = d.content;
      if (!b64 && d.sha) { const blob = await GH.api('/repos/' + owner + '/' + repo + '/git/blobs/' + d.sha); b64 = blob.content; }
      b64 = (b64 || '').replace(/\s/g, '');
      return asBase64 ? { base64: b64, sha: d.sha } : { text: U.b64decode(b64), sha: d.sha };
    } catch (e) {
      if (e.status === 404) return null;
      throw e;
    }
  };

  async function pool(items, n, fn) {
    const out = new Array(items.length);
    let i = 0;
    async function worker() { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
    return out;
  }

  /* Commit many files (and deletions) as ONE commit */
  /* Every file path in a branch (or commit), with its blob sha. An empty repo gives an empty list. */
  GH.tree = async function (owner, repo, ref) {
    try {
      const t = await GH.api('/repos/' + owner + '/' + repo + '/git/trees/' + encodeURIComponent(ref) + '?recursive=1');
      const out = {};
      (t.tree || []).forEach((x) => { if (x.type === 'blob') out[x.path] = x.sha; });
      return { files: out, truncated: !!t.truncated };
    } catch (e) {
      if (e.status === 404 || e.status === 409) return { files: {}, truncated: false };
      throw e;
    }
  };

  GH.commit = async function (owner, repo, branch, files, deletes, message, onProgress) {
    const base = '/repos/' + owner + '/' + repo;
    let refSha;
    try {
      refSha = (await GH.api(base + '/git/ref/heads/' + encodeURIComponent(branch))).object.sha;
    } catch (e) {
      if (e.status !== 404 && e.status !== 409) throw e;
      /* Empty repository: make a first commit with the contents API, then continue */
      await GH.api(base + '/contents/README.md', { method: 'PUT', body: { message: 'Start repository', content: U.b64encode('# ' + repo + '\n'), branch } });
      refSha = (await GH.api(base + '/git/ref/heads/' + encodeURIComponent(branch))).object.sha;
    }
    const baseTree = (await GH.api(base + '/git/commits/' + refSha)).tree.sha;
    let done = 0;
    const tree = await pool(files, 4, async (f) => {
      const blob = await GH.api(base + '/git/blobs', { method: 'POST', body: { content: f.encoding === 'base64' ? f.content : U.b64encode(f.content), encoding: 'base64' } });
      done++;
      if (onProgress) onProgress(done, files.length);
      return { path: f.path, mode: '100644', type: 'blob', sha: blob.sha };
    });
    (deletes || []).forEach((p) => tree.push({ path: p, mode: '100644', type: 'blob', sha: null }));
    if (!tree.length) return { sha: refSha, nothing: true };
    const newTree = await GH.api(base + '/git/trees', { method: 'POST', body: { base_tree: baseTree, tree } });
    const commit = await GH.api(base + '/git/commits', { method: 'POST', body: { message, tree: newTree.sha, parents: [refSha] } });
    await GH.api(base + '/git/refs/heads/' + encodeURIComponent(branch), { method: 'PATCH', body: { sha: commit.sha } });
    return { sha: commit.sha, url: commit.html_url };
  };

  /* Commits that changed one file, newest first */
  GH.commits = async function (owner, repo, branch, path) {
    const list = await GH.api('/repos/' + owner + '/' + repo + '/commits?per_page=40&sha=' + encodeURIComponent(branch || 'main') + (path ? '&path=' + encodeURIComponent(path) : ''));
    return list.map((c) => ({ sha: c.sha, message: (c.commit.message || '').split('\n')[0], date: c.commit.author ? c.commit.author.date : '', author: c.author ? c.author.login : (c.commit.author ? c.commit.author.name : ''), url: c.html_url }));
  };

  GH.pages = async function (owner, repo) {
    try { return await GH.api('/repos/' + owner + '/' + repo + '/pages'); } catch (e) { if (e.status === 404) return null; throw e; }
  };
  GH.enablePages = async function (owner, repo, branch) {
    try {
      return await GH.api('/repos/' + owner + '/' + repo + '/pages', { method: 'POST', body: { source: { branch, path: '/' } } });
    } catch (e) {
      if (e.status === 409) return GH.pages(owner, repo);
      throw e;
    }
  };

  GH.collaborators = async function (owner, repo) {
    try { return await GH.api('/repos/' + owner + '/' + repo + '/collaborators?per_page=50'); } catch (e) { return null; }
  };

  /* ---------- Optional: "Sign in with GitHub" through Supabase Auth ---------- */
  /* This device's setting wins; otherwise the site-wide one in webbasic.config.js */
  GH.siteAuthConfig = () => { const s = (window.WEBBASIC_CONFIG && window.WEBBASIC_CONFIG.githubSignIn) || {}; return { url: String(s.supabaseUrl || '').trim(), key: String(s.supabaseKey || '').trim() }; };
  GH.authConfig = () => { const d = U.pref.get('authSupabase', { url: '', key: '' }); return d && d.url && d.key ? d : GH.siteAuthConfig(); };
  /* Ask Supabase whether GitHub sign-in is turned on (public settings, no secrets) */
  GH.checkAuthSetup = async function (c) {
    c = c || GH.authConfig();
    if (!/^https:\/\/[^/]+$/.test((c.url || '').replace(/\/$/, ''))) throw new Error('The Supabase URL should look like https://xxxx.supabase.co');
    let r;
    try { r = await fetch(c.url.replace(/\/$/, '') + '/auth/v1/settings', { headers: { apikey: c.key } }); } catch (e) { throw new Error('Could not reach Supabase. Check the URL and your internet connection.'); }
    if (r.status === 401 || r.status === 403) throw new Error('Supabase did not accept the key. Copy the publishable (anon) key again.');
    if (!r.ok) throw new Error('Supabase answered ' + r.status + '. Check the URL.');
    const j = await r.json().catch(() => ({}));
    return { github: !!(j.external && j.external.github) };
  };
  GH.setAuthConfig = (c) => U.pref.set('authSupabase', c);
  GH.oauthReady = () => { const c = GH.authConfig(); return !!(c.url && c.key); };

  function loadScript(src) {
    return new Promise((res, rej) => {
      if (window.supabase && window.supabase.createClient) return res();
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load the sign-in library. Check your internet connection.'));
      document.head.appendChild(s);
    });
  }
  async function sbClient() {
    const c = GH.authConfig();
    await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
    return window.supabase.createClient(c.url, c.key, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
  }
  GH.oauthStart = async function () {
    const sb = await sbClient();
    const { error } = await sb.auth.signInWithOAuth({ provider: 'github', options: { scopes: 'repo', redirectTo: location.origin + location.pathname } });
    if (error) throw new Error(error.message);
  };
  /* After GitHub sends the user back: pick up the GitHub token from the Supabase session */
  GH.oauthFinish = async function () {
    if (!GH.oauthReady()) return false;
    const err = location.href.match(/[?&#]error_description=([^&#]*)/);
    if (err) { history.replaceState(null, '', location.pathname + '#signin'); throw new Error('GitHub sign-in did not finish: ' + decodeURIComponent(err[1].replace(/\+/g, ' '))); }
    if (!/[?&#](code|access_token)=/.test(location.href)) return false;
    const sb = await sbClient();
    const { data } = await sb.auth.getSession();
    const tok = data && data.session && data.session.provider_token;
    history.replaceState(null, '', location.pathname + '#repo');
    if (!tok) return false;
    GH.setToken(tok);
    return true;
  };
  GH.signOut = async function () {
    GH.setToken('');
    if (GH.oauthReady()) { try { const sb = await sbClient(); await sb.auth.signOut(); } catch (e) { /* ignore */ } }
  };

  window.GH = GH;
})();
