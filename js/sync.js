/* WebBasic - keeps a project and its GitHub repo in step */
(function () {
  'use strict';

  const Sync = {};
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };

  function hashFile(f) { return U.hash(f.content); }

  /* What would a push send? */
  Sync.changes = function (p) {
    const files = WBGen.files(p);
    const old = (p.sync && p.sync.pushedHashes) || {};
    const changed = files.filter((f) => old[f.path] !== hashFile(f));
    const paths = files.map((f) => f.path);
    const deletes = Object.keys(old).filter((path) => paths.indexOf(path) < 0);
    return { files, changed, deletes };
  };

  Sync.push = async function (message, onProgress) {
    const p = Store.project;
    if (!p.repo) throw new Error('This project is not connected to a GitHub repo yet.');
    const ch = Sync.changes(p);
    if (!ch.changed.length && !ch.deletes.length) return { nothing: true };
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
  Sync.read = async function (owner, name, branch) {
    const f = await GH.getFile(owner, name, 'webbasic.json', branch);
    if (!f) return null;
    let p;
    try { p = JSON.parse(f.text); } catch (e) { throw new Error('webbasic.json in this repo is not valid JSON.'); }
    const imgs = await Promise.all((p.images || []).map(async (img) => {
      const file = await GH.getFile(owner, name, 'images/' + img.name, branch, true);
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
    const p = await Sync.read(r.owner, r.name, r.branch || 'main');
    if (!p) throw new Error('This repo has no webbasic.json yet. Push first.');
    p.repo = r;
    p.activity = cur.activity;
    const fresh = Store.normalize(p);
    const hashes = {};
    WBGen.files(fresh).forEach((f) => { hashes[f.path] = hashFile(f); });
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
      WBGen.files(project).forEach((f) => { hashes[f.path] = hashFile(f); });
      project.sync.pushedHashes = hashes;
      project.sync.lastPullAt = new Date().toISOString();
      await Store.use(project, key);
      Store.log('Opened the WebBasic project in ' + repo.owner + '/' + repo.name);
      return { opened: true };
    }
    const local = await U.store.get('project:' + key);
    project = local ? Store.normalize(local) : Store.defaults(opts.projectName || repo.name);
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
