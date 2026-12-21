/* WebBasic - the project in memory, saved automatically, with undo and redo */
(function () {
  'use strict';
  const C = window.WBControls;

  const Store = {
    project: null,
    key: null,
    history: {},          /* formId -> { past: [], future: [] } */
    listeners: [],
    saving: false
  };

  Store.on = (fn) => Store.listeners.push(fn);
  Store.emit = (what) => Store.listeners.forEach((fn) => { try { fn(what); } catch (e) { console.error(e); } });

  Store.defaults = function (name) {
    const now = new Date().toISOString();
    return {
      version: 1,
      name: name || 'My forms',
      formsFolder: 'forms/',
      exportMode: 'js',
      pwa: true,
      siteLook: true,
      startPage: '',
      pageScroll: false,
      scalePages: true,
      menuBar: false,
      siteBg: '',
      plainPages: true,
      siteFg: '',
      brandColor: '',
      siteFont: '',
      db: { provider: 'none', supabaseUrl: '', supabaseKey: '', firebase: { apiKey: '', authDomain: '', projectId: '', storageBucket: '', appId: '' }, mysql: { host: 'localhost', port: '3306', name: 'webbasic', user: 'root' } },
      repo: null,
      forms: [],
      images: [],
      commonCss: '',
      commonJs: '',
      activity: [],
      sync: { pushedHashes: {}, lastPushAt: null, lastPullAt: null },
      createdAt: now,
      updatedAt: now
    };
  };

  /* Fill in anything missing (older files, files from GitHub) */
  Store.normalize = function (p) {
    const d = Store.defaults(p.name);
    const out = Object.assign(d, p);
    out.db = Object.assign(d.db, p.db || {});
    out.db.firebase = Object.assign({}, Store.defaults().db.firebase, (p.db && p.db.firebase) || {});
    out.db.mysql = Object.assign({}, Store.defaults().db.mysql, (p.db && p.db.mysql) || {});
    out.sync = Object.assign({ pushedHashes: {}, lastPushAt: null, lastPullAt: null }, p.sync || {});
    out.activity = p.activity || [];
    out.images = (p.images || []).filter((i) => i && i.name);
    out.forms = (p.forms || []).map(Store.normalizeForm);
    /* One time per project: old pages lose the window frame, like new pages. Show window frame in Properties brings it back. */
    if (!p.plainPages) {
      out.forms.forEach((f) => { f.showTitleBar = false; });
      out.plainPages = true;
    }
    out.auth = Object.assign({ loginForm: 'LoginForm', allowSignUp: false, protectApi: true }, p.auth || {});
    out.theme = ['classic', 'win11', 'dark', 'modern'].indexOf(p.theme) >= 0 ? p.theme : 'classic';
    out.siteLook = p.siteLook !== false;
    out.startPage = typeof p.startPage === 'string' ? p.startPage : '';
    out.pageScroll = p.pageScroll === true;
    out.scalePages = p.scalePages !== false;
    out.menuBar = p.menuBar === true;
    out.siteBg = /^#[0-9a-fA-F]{6}$/.test(p.siteBg || '') ? p.siteBg : '';
    out.siteFg = /^#[0-9a-fA-F]{6}$/.test(p.siteFg || '') ? p.siteFg : '';
    out.brandColor = /^#[0-9a-fA-F]{6}$/.test(p.brandColor || '') ? p.brandColor : '';
    out.siteFont = typeof p.siteFont === 'string' ? p.siteFont : '';
    out.currency = typeof p.currency === 'string' ? p.currency : '';
    out.extraTables = p.extraTables && typeof p.extraTables === 'object' ? p.extraTables : {};
    out.reports = (Array.isArray(p.reports) ? p.reports : []).map(Store.normalizeReport);
    /* where WebBasic's files live in the repo, and repo files it must not replace */
    out.repoFolder = typeof p.repoFolder === 'string' && /^([A-Za-z0-9._-]+\/)*$/.test(p.repoFolder) && !/(^|\/)\.\.?\//.test(p.repoFolder) ? p.repoFolder : '';
    out.keepRepoFiles = Array.isArray(p.keepRepoFiles) ? p.keepRepoFiles.filter((x) => ['index.html', 'README.md', '.gitignore'].indexOf(x) >= 0) : [];
    return out;
  };

  Store.normalizeReport = function (r) {
    const out = Object.assign({ id: U.uid(), name: 'Report1', title: 'Report', subtitle: '', table: '', columns: [], groupBy: '', sortBy: '', sortDesc: false, paper: 'A4', landscape: false, footer: '', showDate: true, currency: '' }, r || {});
    out.columns = (out.columns || []).filter((c) => c && c.field).map((c) => Object.assign({ field: '', label: '', align: '', format: 'text', total: false }, c));
    return out;
  };

  Store.normalizeForm = function (f) {
    const form = Object.assign({ id: U.uid(), name: 'Form1', title: 'Form1', width: 540, height: 400, backColor: '', pageBg: '', pageFg: '', font: 'Segoe UI', fontSize: 9, opacity: 100, radius: 0, showTitleBar: true, fillWindow: false, warnUnsaved: true, requireSignIn: false, roles: '', controls: [], events: {}, customHtml: '', customCss: '', code: '', phpCode: '' }, f);
    form.controls = (form.controls || []).map((c) => {
      const def = C.TYPES[c.type];
      if (!def) return null;
      c.props = Object.assign(U.clone(C.COMMON_PROPS), U.clone(def.props), c.props || {});
      c.events = c.events || {};
      c.id = c.id || U.uid();
      return c;
    }).filter(Boolean);
    if (window.WBLayout) WBLayout.migrate(form);
    return form;
  };

  Store.keyFor = (repo) => repo ? 'gh:' + repo.owner.toLowerCase() + '/' + repo.name.toLowerCase() : 'local:' + U.uid();

  Store.open = async function (key) {
    const p = await U.store.get('project:' + key);
    if (!p) return null;
    Store.project = Store.normalize(p);
    Store.key = key;
    Store.history = {};
    U.pref.set('lastProject', key);
    Store.emit('project');
    return Store.project;
  };

  Store.use = async function (project, key) {
    Store.project = Store.normalize(project);
    Store.key = key;
    Store.history = {};
    U.pref.set('lastProject', key);
    await Store.saveNow();
    Store.emit('project');
    return Store.project;
  };

  Store.list = async function () {
    return (await U.store.get('projects')) || [];
  };

  Store.saveNow = async function () {
    if (!Store.project) return;
    Store.project.updatedAt = new Date().toISOString();
    await U.store.set('project:' + Store.key, Store.project);
    const list = (await Store.list()).filter((x) => x.key !== Store.key);
    list.unshift({ key: Store.key, name: Store.project.name, repo: Store.project.repo, updatedAt: Store.project.updatedAt });
    await U.store.set('projects', list.slice(0, 50));
    Store.emit('saved');
  };
  Store.save = U.debounce(() => Store.saveNow(), 400);

  Store.removeProject = async function (key) {
    await U.store.del('project:' + key);
    await U.store.set('projects', (await Store.list()).filter((x) => x.key !== key));
  };

  Store.log = function (text) {
    if (!Store.project) return;
    Store.project.activity.unshift({ at: new Date().toISOString(), text });
    Store.project.activity = Store.project.activity.slice(0, 60);
    Store.save();
  };

  Store.form = (id) => Store.project && Store.project.forms.find((f) => f.id === id);

  /* ---------- forms ---------- */
  Store.uniqueFormName = function (base) {
    const names = Store.project.forms.map((f) => f.name);
    let n = base, i = 1;
    while (names.indexOf(n) >= 0) n = base + (++i);
    return n;
  };

  /* template: 'blank' | 'sample' | 'login' | a ready form object (from the table wizard) */
  Store.addForm = function (name, template, size) {
    if (template === true) template = 'sample';
    size = size || {};
    let f;
    if (template && typeof template === 'object') f = Store.normalizeForm(template);
    else if (template === 'sample') f = sampleForm(name);
    else if (template === 'login') f = loginForm(name);
    else f = Store.normalizeForm({ name, title: name, width: size.width || 960, height: size.height || 600, layoutVersion: 2 });
    f.fillWindow = true;
    f.showTitleBar = false; /* new pages start as a plain page, not a window with a title bar */
    f.name = name;
    Store.project.forms.push(f);
    Store.log('Created form ' + name);
    Store.save();
    return f;
  };

  /* ---------- undo / redo ---------- */
  function h(formId) { return (Store.history[formId] = Store.history[formId] || { past: [], future: [] }); }
  function snap(f) { return JSON.stringify({ controls: f.controls, width: f.width, height: f.height, title: f.title, backColor: f.backColor, font: f.font, fontSize: f.fontSize, opacity: f.opacity, radius: f.radius, showTitleBar: f.showTitleBar, fillWindow: f.fillWindow, requireSignIn: f.requireSignIn, roles: f.roles, events: f.events, name: f.name }); }
  /* Call BEFORE changing a form */
  Store.checkpoint = function (f) {
    const st = h(f.id);
    const s = snap(f);
    if (st.past[st.past.length - 1] === s) return false;
    st.past.push(s);
    if (st.past.length > 150) st.past.shift();
    st.future = [];
    return true;
  };
  /* Take back a checkpoint when nothing changed after all */
  Store.dropCheckpoint = function (f) { h(f.id).past.pop(); };
  function restore(f, s) {
    const o = JSON.parse(s);
    Object.assign(f, o);
  }
  Store.undo = function (f) {
    const st = h(f.id);
    if (!st.past.length) return false;
    st.future.push(snap(f));
    restore(f, st.past.pop());
    Store.save();
    return true;
  };
  Store.redo = function (f) {
    const st = h(f.id);
    if (!st.future.length) return false;
    st.past.push(snap(f));
    restore(f, st.future.pop());
    Store.save();
    return true;
  };
  Store.canUndo = (f) => !!h(f.id).past.length;
  Store.canRedo = (f) => !!h(f.id).future.length;

  /* ---------- sample form (Customer entry) ---------- */
  function sampleForm(name) {
    const f = Store.normalizeForm({ name, title: 'Customer entry', width: 540, height: 420 });
    const mk = (type, nm, x, y, w, h, props, events) => {
      const c = C.create(type, x, y, []);
      c.name = nm; c.w = w; c.h = h;
      Object.assign(c.props, props || {});
      c.events = events || {};
      return c;
    };
    let z = 0;
    const list = [
      mk('GroupBox', 'grpOptions', 16, 132, 380, 74, { text: 'Options' }),
      mk('Label', 'lblName', 16, 22, 104, 20, { text: 'Customer name:' }),
      mk('TextBox', 'txtName', 136, 20, 260, 24, { dataField: 'customers.name', placeholder: 'Full name' }),
      mk('Label', 'lblEmail', 16, 58, 104, 20, { text: 'Email:' }),
      mk('TextBox', 'txtEmail', 136, 56, 260, 24, { dataField: 'customers.email' }),
      mk('Label', 'lblType', 16, 94, 104, 20, { text: 'Customer type:' }),
      mk('ComboBox', 'cboType', 136, 92, 160, 24, { items: ['Retail', 'Wholesale', 'Online'], selectedIndex: 0, dataField: 'customers.type' }),
      mk('CheckBox', 'chkNewsletter', 32, 152, 160, 20, { text: 'Send newsletter', dataField: 'customers.newsletter' }),
      mk('CheckBox', 'chkVip', 32, 176, 160, 20, { text: 'VIP customer', dataField: 'customers.vip' }),
      mk('PictureBox', 'picCustomer', 412, 20, 110, 96, { alt: 'Customer photo' }),
      mk('DataGridView', 'dgvCustomers', 16, 220, 506, 140, { columns: ['id', 'name', 'email', 'type'], dataField: 'customers', autoLoad: true, anchor: 'Top, Bottom, Left, Right' }, { CellClick: 'dgvCustomers_CellClick' }),
      mk('Button', 'btnNew', 262, 376, 80, 28, { text: 'New', anchor: 'Bottom, Right' }, { Click: 'btnNew_Click' }),
      mk('Button', 'btnSave', 352, 376, 80, 28, { text: 'Save', anchor: 'Bottom, Right' }, { Click: 'btnSave_Click' }),
      mk('Button', 'btnDelete', 442, 376, 80, 28, { text: 'Delete', anchor: 'Bottom, Right' }, { Click: 'btnDelete_Click' })
    ];
    list.forEach((c) => { c.z = z++; });
    f.controls = list;
    f.layoutVersion = 1;
    WBLayout.migrate(f);
    f.events = { Load: 'Form_Load' };
    f.code = [
      'async function Form_Load(sender, e) {',
      '  txtName.focus();',
      '}',
      '',
      'async function btnSave_Click(sender, e) {',
      "  if (txtName.text.trim() === '') {",
      "    await MessageBox.show('Please type the customer name.', 'Missing info');",
      '    return;',
      '  }',
      "  await Form.save('customers');",
      "  dgvCustomers.dataSource = await data.list('customers');",
      "  MessageBox.show('Customer saved.', 'Save');",
      '}',
      '',
      'function btnNew_Click(sender, e) {',
      "  Form.clear('customers');",
      '  txtName.focus();',
      '}',
      '',
      'async function btnDelete_Click(sender, e) {',
      "  if (!(await MessageBox.confirm('Delete this customer?', 'Delete'))) return;",
      "  await Form.remove('customers');",
      "  dgvCustomers.dataSource = await data.list('customers');",
      '}',
      '',
      'function dgvCustomers_CellClick(sender, e) {',
      "  Form.setRecord(e.row, 'customers');",
      '}'
    ].join('\n');
    return f;
  }
  Store.sampleForm = sampleForm;

  /* ---------- Login form template ---------- */
  function loginForm(name) {
    const f = Store.normalizeForm({ name, title: 'Sign in', width: 960, height: 600, showTitleBar: false, backColor: '#f3f3f3', layoutVersion: 2 });
    const mk = (type, nm, x, y, w, h, props, events) => {
      const c = C.create(type, x, y, []);
      c.name = nm; c.w = w; c.h = h;
      Object.assign(c.props, { anchor: 'None' }, props || {});
      c.events = events || {};
      return c;
    };
    const px = 300, py = 140;
    const pnl = mk('Panel', 'pnlSignIn', px, py, 360, 300, { backColor: '#ffffff', radius: 8 });
    const list = [
      pnl,
      mk('Label', 'lblTitle', px + 32, py + 24, 296, 32, { text: 'Sign in', fontSize: 16, bold: true }),
      mk('Label', 'lblEmail', px + 32, py + 72, 296, 20, { text: 'Email' }),
      mk('TextBox', 'txtEmail', px + 32, py + 94, 296, 28, { placeholder: 'you@example.com' }, { KeyDown: 'txtEmail_KeyDown' }),
      mk('Label', 'lblPassword', px + 32, py + 132, 296, 20, { text: 'Password' }),
      mk('TextBox', 'txtPassword', px + 32, py + 154, 296, 28, { password: true }, { KeyDown: 'txtEmail_KeyDown' }),
      mk('Button', 'btnSignIn', px + 32, py + 200, 296, 32, { text: 'Sign in', backColor: '#0067c0', foreColor: '#ffffff', bold: true, radius: 4 }, { Click: 'btnSignIn_Click' }),
      mk('LinkLabel', 'lnkSignUp', px + 32, py + 244, 160, 20, { text: 'Create an account' }, { Click: 'lnkSignUp_Click' }),
      mk('Label', 'lblMessage', px + 32, py + 268, 296, 20, { text: '', foreColor: '#c42b1c' })
    ];
    list.forEach((c, i) => { c.z = i; c.parent = i ? pnl.id : null; });
    f.controls = list;
    const others = (Store.project ? Store.project.forms : []).filter((x) => x.name !== name);
    const first = others.length ? others[0].name : 'Form1';
    f.events = { Load: 'Form_Load' };
    f.code = [
      '/* Sign-in works with your database: Supabase Auth, Firebase Auth, or PHP sessions (MariaDB/XAMPP).',
      '   With no database it accepts any email and password, for testing. */',
      'function Form_Load(sender, e) {',
      '  txtEmail.focus();',
      '}',
      '',
      'function nextForm() {',
      "  return (Form.args && Form.args.next) || '" + first + "';",
      '}',
      '',
      'async function btnSignIn_Click(sender, e) {',
      "  lblMessage.text = '';",
      '  try {',
      '    await auth.signIn(txtEmail.text, txtPassword.text);',
      '    Form.open(nextForm());',
      '  } catch (err) {',
      '    lblMessage.text = err.message;',
      '  }',
      '}',
      '',
      'async function lnkSignUp_Click(sender, e) {',
      '  e.preventDefault();',
      "  lblMessage.text = '';",
      '  try {',
      '    await auth.signUp(txtEmail.text, txtPassword.text);',
      '    Form.open(nextForm());',
      '  } catch (err) {',
      '    lblMessage.text = err.message;',
      '  }',
      '}',
      '',
      'function txtEmail_KeyDown(sender, e) {',
      "  if (e.key === 'Enter') btnSignIn_Click();",
      '}'
    ].join('\n');
    return f;
  }
  Store.loginForm = loginForm;

  window.Store = Store;
})();
