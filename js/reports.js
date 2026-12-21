/* WebBasic - Report designer: title, columns, groups, totals, paper size; live preview */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const R = {};
  window.WBReports = R;

  const FORMATS = [['text', 'Text'], ['number', 'Number (0.00)'], ['integer', 'Whole number'], ['money', 'Money'], ['date', 'Date'], ['datetime', 'Date and time'], ['yesno', 'Yes / No']];

  R.create = async function (preset) {
    const p = Store.project;
    const tables = Object.keys(WBGen.tables(p));
    let name = preset && preset.name;
    if (!name) {
      name = await U.prompt('New report', 'Report name (letters, numbers and _)', uniqueName('Report'));
      if (!name) return null;
    }
    if (!/^[A-Za-z_]\w*$/.test(name) || (p.reports || []).some((r) => r.name === name)) { U.toast('That name is not allowed or already used.', 'bad'); return null; }
    const r = Store.normalizeReport(Object.assign({ name, title: name.replace(/([a-z])([A-Z])/g, '$1 $2'), table: tables[0] || '' }, preset || {}));
    if (!r.columns.length && r.table) r.columns = columnsOf(r.table).map((c) => ({ field: c, label: label(c), format: 'text' }));
    p.reports = p.reports || [];
    p.reports.push(r);
    Store.log('Created report ' + r.name);
    await Store.saveNow();
    return r;
  };
  function uniqueName(base) { const p = Store.project; let i = 1; while ((p.reports || []).some((r) => r.name === base + i)) i++; return base + i; }
  function label(c) { return String(c).replace(/_/g, ' ').replace(/^./, (x) => x.toUpperCase()); }
  function columnsOf(t) { const tb = WBGen.tables(Store.project)[t]; return tb ? ['id'].concat(Object.keys(tb.columns)) : []; }

  /* Sample rows, so the preview shows something before there is real data */
  function sampleRows(r) {
    const groups = ['North', 'South', 'East'];
    const names = ['Ana Cruz', 'Ben Reyes', 'Carla Santos', 'Dan Lim', 'Ella Tan', 'Fred Go'];
    return names.map((n, i) => {
      const row = { id: i + 1 };
      (r.columns || []).forEach((c) => {
        const f = c.format;
        row[c.field] = f === 'money' || f === 'number' ? Math.round((150 + i * 87.5 + (i % 3) * 40.25) * 100) / 100
          : f === 'integer' ? (i + 1) * 3
            : f === 'date' || f === 'datetime' ? new Date(2026, 11, 1 + i * 3, 9 + i).toISOString()
              : f === 'yesno' ? i % 2 === 0
                : c.field === 'id' ? i + 1 : (/name/i.test(c.field) ? n : label(c.field) + ' ' + (i + 1));
      });
      if (r.groupBy && !(r.columns || []).some((c) => c.field === r.groupBy)) row[r.groupBy] = groups[i % 3];
      else if (r.groupBy) row[r.groupBy] = groups[i % 3];
      return row;
    });
  }
  /* Rows saved by "Run" or "Preview" in this browser (browser-only database) */
  function browserRows(t) {
    try { const db = JSON.parse(localStorage.getItem('wb-local-db') || '{}'); return db[t] ? db[t].rows.slice() : []; } catch (e) { return []; }
  }

  R.screen = function (root, id) {
    const p = Store.project;
    const r = (p.reports || []).find((x) => x.id === id);
    if (!r) { App.go('#dashboard'); return; }
    let useReal = false;
    const tables = WBGen.tables(p);
    root.innerHTML = `<div class="rpt">
      <header class="rpt-top">
        <a href="#dashboard" class="btn ghost" aria-label="Back to the dashboard">&#8592; Dashboard</a>
        <h1>Report: <span id="rpName">${U.esc(r.name)}</span></h1>
        <span class="muted small rpt-hint">In code: <code>Report.show('${U.esc(r.name)}')</code> or <code>Report.print('${U.esc(r.name)}', rows)</code></span>
        <button type="button" class="btn" data-a="print">Print / PDF</button>
        <button type="button" class="btn danger" data-a="delete">Delete</button>
      </header>
      <div class="rpt-body">
        <section class="rpt-side" aria-label="Report settings"></section>
        <section class="rpt-prev" aria-label="Preview">
          <div class="rpt-prev-bar"><b>Preview</b>
            <div class="seg" role="radiogroup" aria-label="Preview data"><button type="button" role="radio" data-d="sample" aria-checked="true">Sample data</button><button type="button" role="radio" data-d="real" aria-checked="false">Data in this browser</button></div>
          </div>
          <iframe id="rpFrame" title="Report preview"></iframe>
        </section>
      </div></div>`;
    const side = $('.rpt-side', root);
    const frame = $('#rpFrame', root);

    function rows() {
      if (!useReal) return sampleRows(r);
      return r.table ? browserRows(r.table) : [];
    }
    const preview = U.debounce(() => { frame.srcdoc = WBReportHtml(r, rows(), {}, { currency: p.currency }); }, 120);
    const save = U.debounce(() => Store.save(), 300);
    const changed = () => { preview(); save(); };

    function renderSide() {
      const cols = r.table ? columnsOf(r.table) : [];
      side.innerHTML = `
        <datalist id="rpCols">${cols.map((c) => '<option value="' + U.esc(c) + '">').join('')}</datalist>
        <div class="field"><label class="lbl" for="rpTitle">Title</label><input id="rpTitle" class="fld" value="${U.esc(r.title)}"></div>
        <div class="field"><label class="lbl" for="rpSub">Subtitle</label><textarea id="rpSub" class="fld" rows="2">${U.esc(r.subtitle)}</textarea><p class="hint">You can use {date}, {time}, {count}, {total:column}, and values you pass in code like {customer}.</p></div>
        <div class="grid2">
          <div class="field"><label class="lbl" for="rpTable">Table</label><select id="rpTable" class="fld"><option value="">(rows from code only)</option>${Object.keys(tables).concat(r.table && !tables[r.table] ? [r.table] : []).map((t) => '<option' + (t === r.table ? ' selected' : '') + '>' + U.esc(t) + '</option>').join('')}</select></div>
          <div class="field"><label class="lbl" for="rpPaper">Paper</label><select id="rpPaper" class="fld">${[['A4', 'A4'], ['Letter', 'Letter'], ['Receipt', 'Receipt (80 mm)']].map((o) => '<option value="' + o[0] + '"' + (o[0] === r.paper ? ' selected' : '') + '>' + o[1] + '</option>').join('')}</select></div>
          <div class="field"><label class="lbl" for="rpGroup">Group by</label><input id="rpGroup" class="fld" list="rpCols" value="${U.esc(r.groupBy)}" placeholder="(none)"></div>
          <div class="field"><label class="lbl" for="rpSort">Sort by</label><input id="rpSort" class="fld" list="rpCols" value="${U.esc(r.sortBy)}" placeholder="(as saved)"></div>
        </div>
        <div class="row" style="gap:16px;margin-bottom:12px;flex-wrap:wrap">
          <label class="row small" style="gap:6px"><input type="checkbox" id="rpDesc" ${r.sortDesc ? 'checked' : ''}> Sort newest/largest first</label>
          <label class="row small" style="gap:6px"><input type="checkbox" id="rpLand" ${r.landscape ? 'checked' : ''}> Landscape</label>
          <label class="row small" style="gap:6px"><input type="checkbox" id="rpDate" ${r.showDate !== false ? 'checked' : ''}> Show print date</label>
        </div>
        <div class="field"><label class="lbl" for="rpCur">Money sign</label><input id="rpCur" class="fld" style="max-width:120px" value="${U.esc(r.currency || p.currency || '')}" placeholder="for example ₱ or $"><p class="hint">Used by columns formatted as Money.</p></div>
        <h2 class="rpt-h">Columns</h2>
        <div class="rpt-cols" role="table" aria-label="Report columns">
          <div class="rpt-col head" role="row"><span role="columnheader">Column</span><span role="columnheader">Heading</span><span role="columnheader">Format</span><span role="columnheader">Total</span><span role="columnheader"><span class="sr">Move or remove</span></span></div>
          ${r.columns.map((c, i) => `<div class="rpt-col" role="row" data-i="${i}">
            <span role="cell"><label class="sr" for="cf${i}">Column ${i + 1}</label><input id="cf${i}" class="fld" list="rpCols" data-k="field" value="${U.esc(c.field)}"></span>
            <span role="cell"><label class="sr" for="cl${i}">Heading ${i + 1}</label><input id="cl${i}" class="fld" data-k="label" value="${U.esc(c.label)}"></span>
            <span role="cell"><label class="sr" for="cm${i}">Format ${i + 1}</label><select id="cm${i}" class="fld" data-k="format">${FORMATS.map((o) => '<option value="' + o[0] + '"' + (o[0] === c.format ? ' selected' : '') + '>' + o[1] + '</option>').join('')}</select></span>
            <span role="cell" style="text-align:center"><input type="checkbox" data-k="total" aria-label="Total for column ${i + 1}" ${c.total ? 'checked' : ''}></span>
            <span role="cell" class="acts"><button type="button" class="icon-btn" data-m="up" aria-label="Move column ${i + 1} up" ${i ? '' : 'disabled'}>&#8593;</button><button type="button" class="icon-btn" data-m="down" aria-label="Move column ${i + 1} down" ${i < r.columns.length - 1 ? '' : 'disabled'}>&#8595;</button><button type="button" class="icon-btn" data-m="del" aria-label="Remove column ${i + 1}">&#10005;</button></span>
          </div>`).join('')}
        </div>
        <div class="row" style="margin:8px 0 16px"><button type="button" class="btn sm" data-a="addcol">Add a column</button>${cols.length ? '<button type="button" class="btn sm" data-a="allcols">Use all columns of ' + U.esc(r.table) + '</button>' : ''}</div>
        <div class="field"><label class="lbl" for="rpFoot">Footer</label><textarea id="rpFoot" class="fld" rows="2" placeholder="for example Thank you for your purchase!">${U.esc(r.footer)}</textarea></div>
        <div class="field"><label class="lbl" for="rpNameIn">Report name (used in code)</label><input id="rpNameIn" class="fld" value="${U.esc(r.name)}"></div>`;
    }
    renderSide();
    preview();

    side.addEventListener('input', (e) => {
      const t = e.target;
      const row = t.closest('.rpt-col[data-i]');
      if (row && t.dataset.k) {
        const c = r.columns[+row.dataset.i];
        const old = c.field;
        c[t.dataset.k] = t.type === 'checkbox' ? t.checked : t.value;
        if (t.dataset.k === 'field' && (!c.label || c.label === label(old))) { c.label = label(t.value); const l = $('[data-k=label]', row); if (l) l.value = c.label; }
        changed();
        return;
      }
      const map = { rpTitle: 'title', rpSub: 'subtitle', rpGroup: 'groupBy', rpSort: 'sortBy', rpFoot: 'footer', rpCur: 'currency' };
      if (map[t.id]) { r[map[t.id]] = t.value.trim ? (t.id === 'rpSub' || t.id === 'rpFoot' ? t.value : t.value.trim()) : t.value; changed(); return; }
      if (t.id === 'rpDesc') { r.sortDesc = t.checked; changed(); }
      if (t.id === 'rpLand') { r.landscape = t.checked; changed(); }
      if (t.id === 'rpDate') { r.showDate = t.checked; changed(); }
    });
    side.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'rpTable') {
        r.table = t.value;
        if (r.table && !r.columns.length) r.columns = columnsOf(r.table).map((c) => ({ field: c, label: label(c), format: 'text', align: '', total: false }));
        renderSide(); changed();
      }
      if (t.id === 'rpPaper') { r.paper = t.value; changed(); }
      if (t.id === 'rpNameIn') {
        const n = t.value.trim();
        if (n === r.name) return;
        if (!/^[A-Za-z_]\w*$/.test(n) || p.reports.some((x) => x !== r && x.name === n)) { U.toast('That name is not allowed or already used.', 'bad'); t.value = r.name; return; }
        Store.log('Renamed report ' + r.name + ' to ' + n);
        r.name = n; $('#rpName', root).textContent = n; changed();
      }
      if (t.dataset && t.dataset.k === 'format') changed();
    });
    side.addEventListener('click', (e) => {
      const m = e.target.closest('[data-m]');
      if (m) {
        const i = +m.closest('[data-i]').dataset.i;
        if (m.dataset.m === 'del') r.columns.splice(i, 1);
        if (m.dataset.m === 'up' && i > 0) r.columns.splice(i - 1, 0, r.columns.splice(i, 1)[0]);
        if (m.dataset.m === 'down' && i < r.columns.length - 1) r.columns.splice(i + 1, 0, r.columns.splice(i, 1)[0]);
        renderSide(); changed();
        const again = $('.rpt-col[data-i="' + Math.max(0, Math.min(i, r.columns.length - 1)) + '"] [data-m="' + m.dataset.m + '"]', side);
        if (again && !again.disabled) again.focus();
        return;
      }
      const a = e.target.closest('[data-a]');
      if (!a) return;
      if (a.dataset.a === 'addcol') { r.columns.push({ field: '', label: '', format: 'text', align: '', total: false }); renderSide(); changed(); const ins = side.querySelectorAll('[data-k=field]'); if (ins.length) ins[ins.length - 1].focus(); }
      if (a.dataset.a === 'allcols') { r.columns = columnsOf(r.table).map((c) => ({ field: c, label: label(c), format: (r.columns.find((x) => x.field === c) || {}).format || 'text', align: '', total: false })); renderSide(); changed(); }
    });
    root.querySelector('.rpt-top').addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]');
      if (!a) return;
      if (a.dataset.a === 'print') { try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (err) { U.toast(err.message, 'bad'); } }
      if (a.dataset.a === 'delete') {
        if (!(await U.confirm('Delete report', 'Delete the report ' + r.name + '?', 'Delete', true))) return;
        p.reports = p.reports.filter((x) => x !== r);
        Store.log('Deleted report ' + r.name);
        await Store.saveNow();
        App.go('#dashboard');
      }
    });
    root.querySelector('.seg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-d]');
      if (!b) return;
      useReal = b.dataset.d === 'real';
      root.querySelectorAll('.seg [data-d]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      if (useReal && !rows().length) U.toast('No saved rows in this browser yet. Press Run on a form and save a few records first.', 'warn');
      preview();
    });
  };
})();
