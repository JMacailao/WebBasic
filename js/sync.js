/* WebBasic - keeps a project and its GitHub repo in step */
(function () {
  'use strict';

  const Sync = {};
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };

  function hashFile(f) { return U.hash(f.content); }

  /* Files WebBasic never replaces when you choose "Keep my files" */
  const KEEPABLE = ['index.html', 'README.md', '.gitignore'];

  /* The files WebBasic keeps in the repo: in its own folder if you picked one, minus files you chose to keep */
  Sync.files = function (p) {
    const base = p.repoFolder || '';
    const keep = p.keepRepoFiles || [];
    return WBGen.files(p).filter((f) => keep.indexOf(f.path) < 0).map((f) => Object.assign({}, f, { path: base + f.path }));
  };

  /* What would a push send? */
  Sync.changes = function (p) {
    const files = Sync.files(p);
    const old = (p.sync && p.sync.pushedHashes) || {};
    const changed = files.filter((f) => old[f.path] !== hashFile(f));
    const paths = files.map((f) => f.path);
    const deletes = Object.keys(old).filter((path) => paths.indexOf(path) < 0);
    return { files, changed, deletes };
  };

  /* Files WebBasic is about to write for the first time that are already in the repo (yours, not WebBasic's) */
  Sync.conflicts = async function (p, ch) {
    const old = (p.sync && p.sync.pushedHashes) || {};
    const fresh = ch.changed.filter((f) => !(f.path in old));
    if (!fresh.length) return [];
    const t = await GH.tree(p.repo.owner, p.repo.name, p.repo.branch || 'main');
    return fresh.map((f) => f.path).filter((path) => path in t.files);
  };

  /* Ask what to do when WebBasic would replace files that are already in the repo */
  Sync.askConflicts = async function (p, paths) {
    const base = p.repoFolder || '';
    const plain = paths.map((x) => x.slice(base.length));
    const canKeep = plain.every((x) => KEEPABLE.indexOf(x) >= 0);
    const list = paths.slice(0, 12).map((x) => '<li><code>' + U.esc(x) + '</code></li>').join('') + (paths.length > 12 ? '<li>and ' + (paths.length - 12) + ' more</li>' : '');
    const node = U.el(`<div>
      <p>These files are already in <b>${U.esc(p.repo.name)}</b>, and WebBasic would replace them:</p>
      <ul class="small" style="margin:0 0 12px">${list}</ul>
      <label class="radio-card" style="margin-bottom:8px"><input type="radio" name="cf" value="folder" checked><span><b>Put WebBasic's files in their own folder</b> (recommended)<br><span class="small muted">Your files stay exactly as they are.</span></span></label>
      <div class="field" style="margin:-2px 0 12px 30px"><label class="lbl" for="cfFolder">Folder name</label><input id="cfFolder" class="fld" value="webbasic" spellcheck="false" style="max-width:220px"></div>
      ${canKeep ? '<label class="radio-card" style="margin-bottom:8px"><input type="radio" name="cf" value="keep"><span><b>Keep my files</b><br><span class="small muted">WebBasic skips ' + plain.map(U.esc).join(', ') + '.' + (plain.indexOf('.gitignore') >= 0 ? ' Add the line <code>.env</code> to your .gitignore so passwords never reach GitHub.' : '') + '</span></span></label>' : ''}
      <label class="radio-card"><input type="radio" name="cf" value="replace"><span><b>Replace them</b><br><span class="small muted">GitHub keeps the old versions in its history.</span></span></label>
    </div>`);
    return U.dialog({
      title: 'Your files are already there', node, width: 520,
      buttons: [{ label: 'Cancel', value: null }, { label: 'Continue', primary: true, value: (b) => ({ how: b.querySelector('input[name=cf]:checked').value, folder: b.querySelector('#cfFolder').value }) }]
    });
  };

  Sync.push = async function (message, onProgress) {
    const p = Store.project;
    if (!p.repo) throw new Error('This project is not connected to a GitHub repo yet.');
    let ch = Sync.changes(p);
    if (!ch.changed.length && !ch.deletes.length) return { nothing: true };
    /* never replace someone's own files without asking */
    for (let round = 0; round < 3; round++) {
      const clash = await Sync.conflicts(p, ch);
      if (!clash.length) break;
      const pick = await Sync.askConflicts(p, clash);
      if (!pick) { const e = new Error('Nothing was saved. Your files in the repo were not changed.'); e.cancelled = true; throw e; }
      if (pick.how === 'replace') break;
      if (pick.how === 'keep') p.keepRepoFiles = (p.keepRepoFiles || []).concat(clash.map((x) => x.slice((p.repoFolder || '').length)));
      if (pick.how === 'folder') {
        const f = String(pick.folder || '').trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
        if (!/^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(f) || /(^|\/)\.\.?(\/|$)/.test(f)) throw new Error('Use only letters, numbers, - and _ in the folder name.');
        p.repoFolder = f + '/';
        Store.log('WebBasic files go in the ' + f + '/ folder of the repo');
      }
      ch = Sync.changes(p);
      if (round === 2) throw new Error('Those files are also in the repo. Pick another folder name.');
    }
    const res = await GH.commit(p.repo.owner, p.repo.name, p.repo.branch || 'main', ch.changed, ch.deletes, message || 'Update forms from WebBasic', onProgress);
    const hashes = {};
    ch.files.forEach((f) => { hashes[f.path] = hashFile(f); });
    p.sync.pushedHashes = hashes;
    p.sync.lastPushAt = new Date().toISOString();
    p.sync.lastCommit = res.sha;
    Store.log('Pushed ' + ch.changed.length + ' file' + (ch.changed.length === 1 ? '' : 's') + (ch.deletes.length ? ' and removed ' + ch.deletes.length : '') + ' to ' + p.repo.name + '/' + (p.repo.branch || 'main'));
    await Store.saveNow();
    return res;
  };

  /* Read webbasic.json (and its images) from a repo. Returns a project, or null when the repo has none. */
  /* Where is webbasic.json? At the top, or in a folder you picked (the one nearest the top). */
  Sync.find = async function (owner, name, branch) {
    if (await GH.getFile(owner, name, 'webbasic.json', branch)) return '';
    const t = await GH.tree(owner, name, branch);
    const hits = Object.keys(t.files).filter((x) => /(^|\/)webbasic\.json$/.test(x)).sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));
    return hits.length ? hits[0].slice(0, -'webbasic.json'.length) : null;
  };

  Sync.read = async function (owner, name, branch, folder) {
    if (folder == null) folder = await Sync.find(owner, name, branch);
    if (folder == null) return null;
    const f = await GH.getFile(owner, name, folder + 'webbasic.json', branch);
    if (!f) return null;
    let p;
    try { p = JSON.parse(f.text); } catch (e) { throw new Error('webbasic.json in this repo is not valid JSON.'); }
    p.repoFolder = folder;
    const imgs = await Promise.all((p.images || []).map(async (img) => {
      const file = await GH.getFile(owner, name, folder + 'images/' + img.name, branch, true);
      if (!file) return null;
      const ext = img.name.split('.').pop().toLowerCase();
      return { id: U.uid(), name: img.name, bytes: img.bytes || Math.round(file.base64.length * 0.75), dataUrl: 'data:' + (MIME[ext] || 'application/octet-stream') + ';base64,' + file.base64 };
    }));
    p.images = imgs.filter(Boolean);
    return p;
  };

  /* Pull the newest version from GitHub into the open project */
  Sync.pull = async function () {
    const cur = Store.project;
    const r = cur.repo;
    const p = await Sync.read(r.owner, r.name, r.branch || 'main', cur.repoFolder || '');
    if (!p) throw new Error('This repo has no webbasic.json yet. Push first.');
    p.repo = r;
    p.activity = cur.activity;
    const fresh = Store.normalize(p);
    const hashes = {};
    Sync.files(fresh).forEach((f) => { hashes[f.path] = hashFile(f); });
    fresh.sync = Object.assign({}, cur.sync, { pushedHashes: hashes, lastPullAt: new Date().toISOString() });
    await Store.use(fresh, Store.key);
    Store.log('Pulled the latest version from ' + r.name);
    return fresh;
  };

  /* Connect a repo: open its project if it has one, otherwise start one and push starter files */
  Sync.connect = async function (opts) {
    const repo = { owner: opts.owner, name: opts.name, branch: opts.branch || 'main' };
    const key = Store.keyFor(repo);
    const existing = await Sync.read(repo.owner, repo.name, repo.branch);
    let project;
    if (existing) {
      existing.repo = repo;
      project = Store.normalize(existing);
      const hashes = {};
      Sync.files(project).forEach((f) => { hashes[f.path] = hashFile(f); });
      project.sync.pushedHashes = hashes;
      project.sync.lastPullAt = new Date().toISOString();
      await Store.use(project, key);
      Store.log('Opened the WebBasic project in ' + repo.owner + '/' + repo.name);
      return { opened: true };
    }
    const local = await U.store.get('project:' + key);
    project = local ? Store.normalize(local) : Object.assign(Store.defaults(opts.projectName || repo.name), { theme: 'modern' });
    project.repo = repo;
    if (opts.formsFolder != null) project.formsFolder = opts.formsFolder;
    if (opts.provider) project.db.provider = opts.provider;
    if (opts.pwa != null) project.pwa = opts.pwa;
    project.sync = { pushedHashes: {}, lastPushAt: null, lastPullAt: null };
    await Store.use(project, key);
    if (!Store.project.forms.length) Store.addForm('CustomerEntry', true);
    await Sync.push('Set up WebBasic project', opts.onProgress);
    if (opts.pages) {
      try { const pg = await GH.enablePages(repo.owner, repo.name, repo.branch); if (pg && pg.html_url) { Store.project.repo.pagesUrl = pg.html_url; Store.save(); } }
      catch (e) { U.toast('GitHub Pages could not be turned on: ' + e.message, 'warn'); }
    }
    Store.log('Connected ' + repo.owner + '/' + repo.name);
    return { created: true };
  };

  window.Sync = Sync;
})();
