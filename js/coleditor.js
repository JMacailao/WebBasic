/* WebBasic - easy editors for grid columns and table rows and columns
   Grid: each column is Text, Checkbox, Button, Picture, Number, Money or Date. A button column edits, deletes or opens the row.
   Table (<table>): a small spreadsheet; each column can be Text, Checkbox or Button. */
(function () {
  'use strict';
  const C = window.WBControls;
  const $ = (s, r) => (r || document).querySelector(s);
  const opt = (v, label, cur) => '<option value="' + U.esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + U.esc(label) + '</option>';

  /* ---------- DataGridView columns ---------- */
  async function columns(c) {
    if (!c) return;
    const f = Ed().form;
    let list = C.gridColumns(c.props.columns).map((x) => Object.assign({}, x));
    const table = String(c.props.dataField || '').split('.')[0];
    let known = [];
    try { const t = WBGen.tables(Store.project)[table]; known = t ? ['id'].concat(Object.keys(t.columns)) : []; } catch (e) { known = []; }
    const shows = f.controls.filter((k) => k.type === 'Panel' && k.props.popup).map((k) => k.name);
    const pages = Store.project.forms.filter((x) => x !== f).map((x) => x.name);
    const node = U.el(`<div class="ce">
      <p class="small muted" style="margin:0 0 8px">${table ? 'Columns of the table <b>' + U.esc(table) + '</b>. ' : ''}Column = the name in the table. Header = what people see. A Button column does something with its row.</p>
      <div class="ce-scroll"><table class="ce-table"><thead><tr><th>Column</th><th>Header</th><th>Kind</th><th>Button does</th><th>Which one</th><th><span class="sr">Move or remove</span></th></tr></thead><tbody></tbody></table></div>
      <datalist id="ceKnown">${known.map((k) => '<option value="' + U.esc(k) + '">').join('')}</datalist>
      <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">
        <button type="button" class="btn sm" data-add="text">+ Column</button>
        <button type="button" class="btn sm" data-add="checkbox">+ Checkbox column</button>
        <button type="button" class="btn sm" data-add="button">+ Button column</button>
        <button type="button" class="btn sm" data-add="delete">+ Delete button</button>
      </div></div>`);
    const tb = $('tbody', node);
    const whichFor = (x) => {
      if (x.kind !== 'button') return '<span class="small muted">-</span>';
      if (x.does === 'edit') return '<select data-k="target" aria-label="Pop-up to open">' + opt('', '(only fill the boxes)', x.target) + shows.map((n) => opt(n, 'open pop-up ' + n, x.target)).join('') + '</select>';
      if (x.does === 'open' || x.does === 'openpop') return '<select data-k="target" aria-label="Page to open">' + opt('', '(pick a page)', x.target) + pages.map((n) => opt(n, n, x.target)).join('') + '</select>';
      return '<span class="small muted">-</span>';
    };
    const draw = () => {
      tb.innerHTML = list.map((x, i) => '<tr data-i="' + i + '">' +
        '<td><input data-k="field" list="ceKnown" value="' + U.esc(x.field) + '" placeholder="' + (x.kind === 'button' ? '(none)' : 'name') + '" aria-label="Column ' + (i + 1) + ' name" spellcheck="false"></td>' +
        '<td><input data-k="header" value="' + U.esc(x.header) + '" aria-label="Column ' + (i + 1) + ' header"></td>' +
        '<td><select data-k="kind" aria-label="Column ' + (i + 1) + ' kind">' + C.COL_KINDS.map((k) => opt(k[0], k[1], x.kind)).join('') + '</select></td>' +
        '<td>' + (x.kind === 'button' ? '<select data-k="does" aria-label="What the button does">' + C.COL_DOES.map((k) => opt(k[0], k[1], x.does)).join('') + '</select>' : '<span class="small muted">-</span>') + '</td>' +
        '<td>' + whichFor(x) + '</td>' +
        '<td class="ce-act"><button type="button" class="icon-btn" data-mv="-1" aria-label="Move up"' + (i ? '' : ' disabled') + '>&#8593;</button><button type="button" class="icon-btn" data-mv="1" aria-label="Move down"' + (i < list.length - 1 ? '' : ' disabled') + '>&#8595;</button><button type="button" class="icon-btn" data-del="1" aria-label="Remove column">&#10005;</button></td></tr>').join('') ||
        '<tr><td colspan="6" class="small muted">No columns yet. Add one below.</td></tr>';
    };
    node.addEventListener('input', (e) => {
      const tr = e.target.closest('tr[data-i]'); const k = e.target.dataset.k;
      if (!tr || !k) return;
      const x = list[+tr.dataset.i];
      x[k] = e.target.value;
      if (k === 'kind' || k === 'does') {
        if (k === 'kind' && x.kind === 'button' && !x.does) x.does = 'edit';
        if (k === 'kind' && x.kind === 'button' && (!x.header || x.header === x.field)) x.header = 'Edit';
        x.target = '';
        draw();
        const again = $('tr[data-i="' + tr.dataset.i + '"] [data-k="' + k + '"]', tb); if (again) again.focus();
      }
    });
    node.addEventListener('click', (e) => {
      const add = e.target.closest('[data-add]');
      if (add) {
        const a = add.dataset.add;
        const unused = known.find((k) => !list.some((x) => x.field === k)) || '';
        if (a === 'text') list.push({ field: unused, header: unused, kind: 'text', does: '', target: '' });
        if (a === 'checkbox') list.push({ field: '', header: 'Done', kind: 'checkbox', does: '', target: '' });
        if (a === 'button') list.push({ field: '', header: 'Edit', kind: 'button', does: 'edit', target: shows[0] || '' });
        if (a === 'delete') list.push({ field: '', header: 'Delete', kind: 'button', does: 'delete', target: '' });
        draw();
        const last = $('tbody tr:last-child input', node); if (last) last.focus();
        return;
      }
      const tr = e.target.closest('tr[data-i]');
      if (!tr) return;
      const i = +tr.dataset.i;
      const mv = e.target.closest('[data-mv]');
      if (mv) { const j = i + +mv.dataset.mv; if (j >= 0 && j < list.length) { const t = list[i]; list[i] = list[j]; list[j] = t; draw(); } return; }
      if (e.target.closest('[data-del]')) { list.splice(i, 1); draw(); }
    });
    draw();
    const ok = await U.dialog({ title: 'Columns of ' + c.name, node, width: 820, buttons: [{ label: 'Cancel', value: null }, { label: 'Save columns', primary: true, value: true }] });
    if (!ok) return;
    const bad = list.find((x) => x.kind !== 'button' && !/^[A-Za-z_]\w*$/.test(x.field));
    if (bad) U.toast('A column without a good name was left out: use letters, numbers and _.', 'warn');
    Ed().change(() => {
      c.props.columns = list.filter((x) => x.kind === 'button' || /^[A-Za-z_]\w*$/.test(x.field)).map((x) => C.columnLine({ field: x.field.trim(), header: String(x.header || '').replace(/\|/g, '/').trim(), kind: x.kind, does: x.does, target: x.target }));
    });
  }

  /* ---------- <table> rows and columns ---------- */
  async function cells(c) {
    if (!c) return;
    let rows = (c.props.rows || []).map((r) => String(r).split('|').map((x) => x.trim()));
    if (!rows.length) rows = [['Column 1', 'Column 2'], ['', '']];
    let n = Math.max(1, ...rows.map((r) => r.length));
    rows = rows.map((r) => r.concat(Array(n - r.length).fill('')));
    const kinds = (c.props.colKinds || []).slice();
    while (kinds.length < n) kinds.push('text');
    const node = U.el(`<div class="ce">
      <p class="small muted" style="margin:0 0 8px">Type in the cells. ${c.props.headerRow ? 'The first row is the header. ' : ''}A Checkbox column shows a box (type yes to tick it). A Button column shows a button with the cell's text.</p>
      <div class="ce-scroll"><table class="ce-table ce-cells"></table></div>
      <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">
        <button type="button" class="btn sm" data-add="row">+ Row</button>
        <button type="button" class="btn sm" data-add="col">+ Column</button>
        <button type="button" class="btn sm" data-add="checkbox">+ Checkbox column</button>
        <button type="button" class="btn sm" data-add="button">+ Button column</button>
      </div></div>`);
    const t = $('table', node);
    const draw = () => {
      const kindRow = '<tr class="ce-kinds"><th><span class="sr">Row</span></th>' + kinds.slice(0, n).map((k, j) => '<th><div class="row" style="gap:2px;flex-wrap:nowrap"><select data-kind="' + j + '" aria-label="Column ' + (j + 1) + ' kind">' + opt('text', 'Text', k) + opt('checkbox', 'Checkbox', k) + opt('button', 'Button', k) + '</select><button type="button" class="icon-btn" data-delcol="' + j + '" aria-label="Remove column ' + (j + 1) + '"' + (n > 1 ? '' : ' disabled') + '>&#10005;</button></div></th>').join('') + '<th></th></tr>';
      const body = rows.map((r, i) => '<tr data-r="' + i + '"><th class="small muted">' + (c.props.headerRow && i === 0 ? 'Header' : c.props.footerRow && i === rows.length - 1 && rows.length > 1 ? 'Footer' : i + (c.props.headerRow ? 0 : 1)) + '</th>' +
        r.map((x, j) => '<td><input data-c="' + j + '" value="' + U.esc(x) + '" aria-label="Row ' + (i + 1) + ' column ' + (j + 1) + '"' + (kinds[j] === 'checkbox' && !(c.props.headerRow && i === 0) ? ' placeholder="yes or empty"' : '') + '></td>').join('') +
        '<td class="ce-act"><button type="button" class="icon-btn" data-mv="-1" aria-label="Move row up"' + (i ? '' : ' disabled') + '>&#8593;</button><button type="button" class="icon-btn" data-mv="1" aria-label="Move row down"' + (i < rows.length - 1 ? '' : ' disabled') + '>&#8595;</button><button type="button" class="icon-btn" data-delrow="1" aria-label="Remove row"' + (rows.length > 1 ? '' : ' disabled') + '>&#10005;</button></td></tr>').join('');
      t.innerHTML = '<thead>' + kindRow + '</thead><tbody>' + body + '</tbody>';
    };
    node.addEventListener('input', (e) => {
      if (e.target.dataset.kind != null) { kinds[+e.target.dataset.kind] = e.target.value; draw(); return; }
      const tr = e.target.closest('tr[data-r]');
      if (tr && e.target.dataset.c != null) rows[+tr.dataset.r][+e.target.dataset.c] = e.target.value;
    });
    node.addEventListener('click', (e) => {
      const add = e.target.closest('[data-add]');
      if (add) {
        const a = add.dataset.add;
        if (a === 'row') { rows.push(Array(n).fill('')); draw(); const inp = $('tbody tr:last-child input', t); if (inp) inp.focus(); return; }
        const head = a === 'checkbox' ? 'Done' : a === 'button' ? 'Action' : 'Column ' + (n + 1);
        rows.forEach((r, i) => r.push(i === 0 && c.props.headerRow ? head : a === 'button' ? 'Open' : ''));
        kinds[n] = a === 'col' ? 'text' : a;
        n++;
        draw();
        return;
      }
      const dc = e.target.closest('[data-delcol]');
      if (dc && n > 1) { const j = +dc.dataset.delcol; rows.forEach((r) => r.splice(j, 1)); kinds.splice(j, 1); n--; draw(); return; }
      const tr = e.target.closest('tr[data-r]');
      if (!tr) return;
      const i = +tr.dataset.r;
      const mv = e.target.closest('[data-mv]');
      if (mv) { const j = i + +mv.dataset.mv; if (j >= 0 && j < rows.length) { const x = rows[i]; rows[i] = rows[j]; rows[j] = x; draw(); } return; }
      if (e.target.closest('[data-delrow]') && rows.length > 1) { rows.splice(i, 1); draw(); }
    });
    draw();
    const ok = await U.dialog({ title: 'Rows and columns of ' + c.name, node, width: Math.min(980, 220 + n * 150), buttons: [{ label: 'Cancel', value: null }, { label: 'Save table', primary: true, value: true }] });
    if (!ok) return;
    Ed().change(() => {
      c.props.rows = rows.map((r) => r.map((x) => String(x).replace(/\|/g, '/').trim()).join(' | '));
      c.props.colKinds = kinds.slice(0, n).map((k) => (k === 'checkbox' || k === 'button' ? k : 'text'));
      /* make the table tall enough for its rows */
      c.h = Math.max(c.h, 8 + rows.length * 26 + (c.props.caption ? 22 : 0));
    });
  }

  function Ed() { return window.WBEditor; }
  /* Short summary for the Properties row */
  function summary(type, v, c) {
    if (type === 'columns') { const l = C.gridColumns(v); return l.length ? l.map((x) => x.header + (x.kind !== 'text' ? ' (' + x.kind + ')' : '')).join(', ') : 'No columns'; }
    const rows = Array.isArray(v) ? v : [];
    const n = rows.reduce((m, r) => Math.max(m, String(r).split('|').length), 0);
    const k = (c && c.props.colKinds || []).filter((x) => x && x !== 'text').length;
    return rows.length + ' row' + (rows.length === 1 ? '' : 's') + ', ' + n + ' column' + (n === 1 ? '' : 's') + (k ? ' (' + k + ' checkbox or button)' : '');
  }

  window.WBColEditor = { columns, cells, summary };
})();
