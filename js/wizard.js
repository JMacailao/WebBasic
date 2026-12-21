/* WebBasic - new form templates and the "Form from a table" wizard */
(function () {
  'use strict';
  const C = window.WBControls;
  const $ = U.$;
  const W = {};
  window.WBWizard = W;

  /* "name, email, type:list(Retail|Wholesale), vip:bool, born:date, qty:number, notes:longtext" */
  W.parseColumns = function (text) {
    return String(text || '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean).map((s) => {
      const m = s.match(/^([A-Za-z_]\w*)\s*(?::\s*([A-Za-z]+)\s*(?:\(([^)]*)\))?)?$/);
      if (!m) return { error: s };
      const kind = (m[2] || 'text').toLowerCase();
      return {
        name: m[1],
        kind: ['text', 'longtext', 'number', 'date', 'bool', 'list', 'email', 'password'].indexOf(kind) >= 0 ? kind : 'text',
        options: m[3] ? m[3].split('|').map((x) => x.trim()).filter(Boolean) : []
      };
    }).filter((c) => c.error || c.name.toLowerCase() !== 'id');
  };

  const label = (n) => n.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
  const cap = (n) => n.replace(/(^|_)([a-z])/g, (m, a, b) => b.toUpperCase());

  /* Build a working CRUD form for a table */
  W.buildCrudForm = function (name, table, cols, opts) {
    opts = opts || {};
    const f = Store.normalizeForm({ name, title: label(table), width: 960, height: 600, layoutVersion: 2, fillWindow: true });
    const taken = [];
    const mk = (type, nm, x, y, w, h, props, events) => {
      const c = C.create(type, x, y, taken);
      c.name = nm; c.w = w; c.h = h; taken.push(nm);
      Object.assign(c.props, props || {});
      c.events = events || {};
      f.controls.push(c);
      return c;
    };
    const twoCols = cols.length > 6;
    const perCol = twoCols ? Math.ceil(cols.length / 2) : cols.length;
    const colW = 440;
    let y0 = 16;
    if (opts.search) {
      mk('Label', 'lblSearch', 16, y0 + 4, 60, 20, { text: 'Search:' });
      mk('TextBox', 'txtSearch', 80, y0, 300, 26, { placeholder: 'Type to filter the list' }, { TextChanged: 'txtSearch_TextChanged' });
      y0 += 44;
    }
    const first = [];
    cols.forEach((col, i) => {
      const cx = 16 + (twoCols && i >= perCol ? colW + 24 : 0);
      const cy = y0 + (twoCols && i >= perCol ? i - perCol : i) * 36;
      const field = table + '.' + col.name;
      const base = cap(col.name);
      const lx = cx, ix = cx + 136, iw = colW - 136;
      if (col.kind === 'bool') {
        const c = mk('CheckBox', 'chk' + base, ix, cy + 2, iw, 22, { text: label(col.name), dataField: field });
        first.push(c);
        return;
      }
      mk('Label', 'lbl' + base, lx, cy + 4, 128, 20, { text: label(col.name) + ':' });
      let c;
      if (col.kind === 'list') c = mk('ComboBox', 'cbo' + base, ix, cy, Math.min(iw, 220), 26, { items: col.options.length ? col.options : ['Option 1', 'Option 2'], selectedIndex: 0, dataField: field });
      else if (col.kind === 'date') c = mk('DateTimePicker', 'dtp' + base, ix, cy, 180, 26, { dataField: field });
      else if (col.kind === 'number') c = mk('NumericUpDown', 'num' + base, ix, cy, 140, 26, { dataField: field, max: 1000000000, step: 1 });
      else c = mk('TextBox', 'txt' + base, ix, cy, iw, col.kind === 'longtext' ? 26 : 26, { dataField: field, password: col.kind === 'password', placeholder: col.kind === 'email' ? 'name@example.com' : '' });
      first.push(c);
    });
    const formBottom = y0 + perCol * 36 + 8;
    let gridName = null;
    if (opts.grid) {
      gridName = 'dgv' + cap(table);
      mk('DataGridView', gridName, 16, formBottom, 928, Math.max(120, 600 - formBottom - 60), { columns: ['id'].concat(cols.map((c) => c.name)), dataField: table, autoLoad: false, anchor: 'Top, Bottom, Left, Right' }, { CellClick: gridName + '_CellClick' });
    }
    const by = 600 - 44;
    mk('Button', 'btnNew', 676, by, 80, 30, { text: 'New', anchor: 'Bottom, Right' }, { Click: 'btnNew_Click' });
    mk('Button', 'btnSave', 768, by, 80, 30, { text: 'Save', anchor: 'Bottom, Right', bold: true }, { Click: 'btnSave_Click' });
    mk('Button', 'btnDelete', 860, by, 84, 30, { text: 'Delete', anchor: 'Bottom, Right' }, { Click: 'btnDelete_Click' });
    if (opts.search) f.controls.find((c) => c.name === 'txtSearch').props.anchor = 'Top, Left, Right';
    f.controls.forEach((c, i) => { c.z = i; });
    WBLayout.migrate(f);
    const firstText = first.find((c) => c.type === 'TextBox') || first[0];
    const code = [];
    code.push('/* ' + label(table) + ': list, add, edit and delete records. Made by WebBasic\'s "Form from a table". */');
    code.push('let allRows = [];');
    code.push('');
    code.push('async function Form_Load(sender, e) {');
    code.push('  await loadRows();');
    if (firstText) code.push('  ' + firstText.name + '.focus();');
    code.push('}');
    code.push('');
    code.push('async function loadRows() {');
    code.push("  allRows = await data.list('" + table + "');");
    code.push('  showRows();');
    code.push('}');
    code.push('');
    code.push('function showRows() {');
    if (gridName) {
      if (opts.search) {
        code.push('  const q = txtSearch.text.trim().toLowerCase();');
        code.push('  ' + gridName + '.dataSource = !q ? allRows : allRows.filter((row) =>');
        code.push("    Object.values(row).some((v) => String(v == null ? '' : v).toLowerCase().includes(q)));");
      } else code.push('  ' + gridName + '.dataSource = allRows;');
    }
    code.push('}');
    if (opts.search) code.push('', 'function txtSearch_TextChanged(sender, e) {', '  showRows();', '}');
    code.push('');
    code.push('function btnNew_Click(sender, e) {');
    code.push("  Form.clear('" + table + "');");
    if (firstText) code.push('  ' + firstText.name + '.focus();');
    code.push('}');
    code.push('');
    code.push('async function btnSave_Click(sender, e) {');
    if (firstText && firstText.type === 'TextBox') {
      code.push('  if (' + firstText.name + ".text.trim() === '') {");
      code.push("    await MessageBox.show('Please fill in " + label(firstText.props.dataField.split('.')[1]).toLowerCase() + ".', 'Missing info');");
      code.push('    ' + firstText.name + '.focus();');
      code.push('    return;');
      code.push('  }');
    }
    code.push("  await Form.save('" + table + "');");
    code.push('  await loadRows();');
    code.push("  MessageBox.show('Saved.', 'Save');");
    code.push('}');
    code.push('');
    code.push('async function btnDelete_Click(sender, e) {');
    code.push("  if (Form.currentId == null) { await MessageBox.show('Pick a record in the list first.', 'Delete'); return; }");
    code.push("  if (!(await MessageBox.confirm('Delete this record?', 'Delete'))) return;");
    code.push("  await Form.remove('" + table + "');");
    code.push('  await loadRows();');
    code.push('}');
    if (gridName) code.push('', 'function ' + gridName + '_CellClick(sender, e) {', "  Form.setRecord(e.row, '" + table + "');", '}');
    f.code = code.join('\n');
    f.events = { Load: 'Form_Load' };
    return f;
  };

  W.tableDialog = async function () {
    const p = Store.project;
    const known = WBGen.tables(p);
    const kinds = { text: 'text', longtext: 'longtext', number: 'number', date: 'date', bool: 'bool' };
    const existing = Object.keys(known).map((t) => ({ t, cols: Object.keys(known[t].columns).map((c) => c + (known[t].columns[c] !== 'text' ? ':' + kinds[known[t].columns[c]] : '')).join(', ') }));
    const node = U.el(`<div>
      <div class="grid2">
        <div class="field"><label class="lbl" for="wzTable">Table name</label><input id="wzTable" class="fld" list="wzTables" value="${U.esc(existing[0] ? existing[0].t : 'customers')}" spellcheck="false"><datalist id="wzTables">${existing.map((x) => '<option value="' + U.esc(x.t) + '">').join('')}</datalist></div>
        <div class="field"><label class="lbl" for="wzForm">Form name</label><input id="wzForm" class="fld" value="" spellcheck="false"></div>
      </div>
      <div class="field"><label class="lbl" for="wzCols">Columns</label><textarea id="wzCols" class="fld" rows="5" spellcheck="false">${U.esc(existing[0] ? existing[0].cols : 'name, email:email, phone, type:list(Retail|Wholesale|Online), vip:bool, birthday:date, notes:longtext')}</textarea>
        <div class="hint">Separate with commas. Types: text, longtext, number, date, bool, email, password, list(A|B|C). <code>id</code> is added for you.</div></div>
      <label class="check"><input type="checkbox" id="wzGrid" checked><span>Show a list (grid) of all records</span></label>
      <label class="check"><input type="checkbox" id="wzSearch" checked><span>Add a search box</span></label>
      <p class="hint" id="wzErr" style="color:var(--bad)"></p>
    </div>`);
    const tIn = $('#wzTable', node), fIn = $('#wzForm', node), cIn = $('#wzCols', node);
    const syncName = () => { if (!fIn.dataset.touched) fIn.value = Store.uniqueFormName(cap(tIn.value.trim() || 'Table') + 'Form'); };
    syncName();
    fIn.addEventListener('input', () => { fIn.dataset.touched = '1'; });
    tIn.addEventListener('input', () => {
      syncName();
      const ex = existing.find((x) => x.t === tIn.value.trim());
      if (ex) cIn.value = ex.cols;
    });
    const res = await U.dialog({
      title: 'Form from a table', node, width: 620,
      buttons: [{ label: 'Cancel', value: null }, {
        label: 'Make the form', primary: true,
        onClick: (body) => {
          const err = $('#wzErr', body);
          const t = $('#wzTable', body).value.trim();
          const n = $('#wzForm', body).value.trim();
          const cols = W.parseColumns($('#wzCols', body).value);
          const bad = cols.filter((c) => c.error);
          if (!/^[A-Za-z_]\w*$/.test(t)) { err.textContent = 'Table names use letters, numbers and _.'; return false; }
          if (!C.validName(n) || p.forms.some((f) => f.name === n)) { err.textContent = 'Pick a form name that is not used yet (letters, numbers and _).'; return false; }
          if (bad.length) { err.textContent = 'Not understood: ' + bad.map((b) => b.error).join(', '); return false; }
          if (!cols.length) { err.textContent = 'Add at least one column.'; return false; }
          return true;
        },
        value: (body) => ({ table: $('#wzTable', body).value.trim(), name: $('#wzForm', body).value.trim(), cols: W.parseColumns($('#wzCols', body).value), grid: $('#wzGrid', body).checked, search: $('#wzSearch', body).checked })
      }]
    });
    if (!res) return null;
    const f = W.buildCrudForm(res.name, res.table, res.cols, { grid: res.grid, search: res.search && res.grid });
    const made = Store.addForm(res.name, f);
    Store.log('Made form ' + res.name + ' from table ' + res.table);
    return made;
  };

  /* The New form dialog: pick a template */
  W.newFormDialog = async function () {
    const p = Store.project;
    const node = U.el(`<div>
      <div class="field"><label class="lbl" for="nfName">Form name</label><input id="nfName" class="fld" type="text" value="${U.esc(Store.uniqueFormName('Form'))}" spellcheck="false"><div class="hint">Letters, numbers and _ only. It becomes the file names: Name.html, Name.css, Name.js</div></div>
      <fieldset style="border:0;padding:0;margin:0"><legend class="lbl">Start from</legend>
        <label class="radio-card" style="margin-bottom:6px"><input type="radio" name="nfT" value="blank" checked><span><b>Blank form</b><br><span class="small muted">Fills the browser window when opened</span></span></label>
        <label class="radio-card" style="margin-bottom:6px"><input type="radio" name="nfT" value="table"><span><b>Form from a table</b><br><span class="small muted">Fields, a list and New / Save / Delete, with working code</span></span></label>
        <label class="radio-card" style="margin-bottom:6px"><input type="radio" name="nfT" value="login"><span><b>Login form</b><br><span class="small muted">Email and password sign-in for your app</span></span></label>
        <label class="radio-card" style="margin-bottom:6px"><input type="radio" name="nfT" value="sample"><span><b>Sample: Customer entry</b><br><span class="small muted">A finished example to learn from</span></span></label>
        <div class="lbl" style="margin:10px 0 6px">Ready-made pages</div>
        ${WBPageTemplates.LIST.map((t) => '<label class="radio-card" style="margin-bottom:6px"><input type="radio" name="nfT" value="page:' + t.key + '" data-name="' + U.esc(t.page) + '"><span><b>' + U.esc(t.name) + '</b><br><span class="small muted">' + U.esc(t.text) + '</span></span></label>').join('')}
      </fieldset></div>`);
    const nameIn = $('#nfName', node);
    node.addEventListener('change', (e) => {
      if (e.target.name !== 'nfT') return;
      if (e.target.value === 'login' && /^Form\d*$/.test(nameIn.value)) nameIn.value = Store.uniqueFormName(p.auth.loginForm || 'LoginForm');
      if (e.target.dataset.name && (/^Form\d*$/.test(nameIn.value) || nameIn.dataset.auto === '1')) { nameIn.value = Store.uniqueFormName(e.target.dataset.name); nameIn.dataset.auto = '1'; }
      nameIn.disabled = e.target.value === 'table';
    });
    const res = await U.dialog({
      title: 'New form', node, width: 520,
      buttons: [{ label: 'Cancel', value: null }, {
        label: 'Next', primary: true,
        onClick: (body) => {
          const t = $('input[name=nfT]:checked', body).value;
          if (t === 'table') return true;
          const n = $('#nfName', body).value.trim();
          if (!C.validName(n)) { U.toast('Use letters, numbers and _ only, starting with a letter.', 'bad'); return false; }
          if (p.forms.some((x) => x.name === n)) { U.toast('There is already a form with that name.', 'bad'); return false; }
          return true;
        },
        value: (body) => ({ name: $('#nfName', body).value.trim(), template: $('input[name=nfT]:checked', body).value })
      }]
    });
    if (!res) return null;
    if (res.template === 'table') return W.tableDialog();
    const size = W.screenSize();
    const pageKey = String(res.template).indexOf('page:') === 0 ? res.template.slice(5) : '';
    const f = pageKey ? Store.addForm(res.name, WBPageTemplates.build(pageKey, res.name)) : Store.addForm(res.name, res.template, size);
    if (res.template === 'login') { p.auth.loginForm = f.name; Store.save(); }
    return f;
  };

  /* Blank forms start at the size of the visible design area, so they look like the browser window */
  W.screenSize = function () {
    const cv = document.querySelector('.ed-canvas');
    const w = cv ? cv.clientWidth - 72 : window.innerWidth - 120;
    const h = cv ? cv.clientHeight - 110 : window.innerHeight - 200;
    const snap = (v) => Math.round(v / 8) * 8;
    return { width: Math.max(480, Math.min(1600, snap(w))), height: Math.max(360, Math.min(1000, snap(h))) };
  };
})();
