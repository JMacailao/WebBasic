/* WebBasic - turns a report design and some rows into a printable page.
   Self-contained so it can be copied into exported projects (common.js) and used by the report designer. */
function WBReportHtml(def, rows, vars, opts) {
  'use strict';
  def = def || {}; rows = Array.isArray(rows) ? rows.slice() : []; vars = vars || {}; opts = opts || {};
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var cols = (def.columns || []).filter(function (c) { return c && c.field; });
  if (!cols.length && rows[0]) cols = Object.keys(rows[0]).map(function (k) { return { field: k, label: k }; });
  var cur = def.currency != null && def.currency !== '' ? def.currency : (opts.currency || '');
  var num = function (v) { var n = Number(v); return isFinite(n) ? n : 0; };
  var two = function (n) { return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var fmt = function (v, f) {
    if (v == null || v === '') return '';
    if (f === 'number') return two(num(v));
    if (f === 'integer') return Math.round(num(v)).toLocaleString();
    if (f === 'money') return (cur ? cur : '') + two(num(v));
    if (f === 'date' || f === 'datetime') { var d = new Date(v); if (isNaN(d)) return String(v); return f === 'date' ? d.toLocaleDateString() : d.toLocaleString(); }
    if (f === 'yesno') return v === true || v === 1 || v === '1' || v === 'true' ? 'Yes' : 'No';
    return String(v);
  };
  var sum = function (list, field) { return list.reduce(function (a, r) { return a + num(r[field]); }, 0); };
  var colFmt = function (field) { for (var i = 0; i < cols.length; i++) if (cols[i].field === field) return cols[i].format; return 'number'; };
  var now = new Date();
  var fill = function (text) {
    return E(text || '').replace(/\{(\w+)(?::(\w+))?\}/g, function (m, k, f) {
      if (k === 'date') return E(now.toLocaleDateString());
      if (k === 'time') return E(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      if (k === 'count') return String(rows.length);
      if (k === 'total' && f) return E(fmt(sum(rows, f), colFmt(f) === 'money' ? 'money' : 'number'));
      if (Object.prototype.hasOwnProperty.call(vars, k)) return E(f ? fmt(vars[k], f) : vars[k]);
      return m;
    });
  };
  if (def.sortBy) {
    var sb = def.sortBy, dir = def.sortDesc ? -1 : 1;
    rows.sort(function (a, b) {
      var x = a[sb], y = b[sb];
      if (isFinite(Number(x)) && isFinite(Number(y)) && x !== '' && y !== '') return (Number(x) - Number(y)) * dir;
      return String(x == null ? '' : x).localeCompare(String(y == null ? '' : y)) * dir;
    });
  }
  var receipt = def.paper === 'Receipt';
  var align = function (c) { var a = c.align || (/^(number|integer|money)$/.test(c.format) ? 'right' : 'left'); return a === 'right' ? ' class="r"' : a === 'center' ? ' class="c"' : ''; };
  var totals = cols.some(function (c) { return c.total; });
  var totalRow = function (list, label, cls) {
    return '<tr class="' + cls + '">' + cols.map(function (c, i) {
      if (c.total) return '<td' + align(c) + '>' + E(fmt(sum(list, c.field), c.format === 'money' ? 'money' : (c.format === 'integer' ? 'integer' : 'number'))) + '</td>';
      return '<td>' + (i === 0 ? E(label) : '') + '</td>';
    }).join('') + '</tr>';
  };
  var body = '';
  var rowHtml = function (r) { return '<tr>' + cols.map(function (c) { return '<td' + align(c) + '>' + E(fmt(r[c.field], c.format)) + '</td>'; }).join('') + '</tr>'; };
  if (def.groupBy) {
    var groups = {}, order = [];
    rows.forEach(function (r) { var k = r[def.groupBy] == null || r[def.groupBy] === '' ? '(none)' : String(r[def.groupBy]); if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(r); });
    order.forEach(function (k) {
      body += '<tr class="grp"><td colspan="' + cols.length + '">' + E(k) + ' <span class="n">(' + groups[k].length + ')</span></td></tr>';
      body += groups[k].map(rowHtml).join('');
      if (totals) body += totalRow(groups[k], 'Subtotal', 'subt');
    });
  } else body = rows.map(rowHtml).join('');
  if (!rows.length) body = '<tr><td colspan="' + cols.length + '" class="empty">No records</td></tr>';
  var foot = totals && rows.length ? '<tfoot>' + totalRow(rows, 'Total', 'tot') + '</tfoot>' : '';
  var size = receipt ? '80mm auto' : (def.paper === 'Letter' ? 'letter' : 'A4') + (def.landscape ? ' landscape' : ' portrait');
  var screenW = receipt ? '80mm' : (def.landscape ? (def.paper === 'Letter' ? '11in' : '297mm') : (def.paper === 'Letter' ? '8.5in' : '210mm'));
  var css = '@page{size:' + size + ';margin:' + (receipt ? '4mm' : '14mm') + '}' +
    'body{margin:0;color:#111;font:' + (receipt ? '9pt Consolas,"Courier New",monospace' : '10pt "Segoe UI",Arial,sans-serif') + ';-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.rp-head{' + (receipt ? 'text-align:center;border-bottom:1px dashed #111' : 'display:flex;justify-content:space-between;align-items:flex-end;gap:16px;border-bottom:2px solid #111') + ';padding-bottom:6px;margin-bottom:8px}' +
    'h1{font-size:' + (receipt ? '12pt' : '16pt') + ';margin:0}.sub{color:#444;margin-top:2px;white-space:pre-wrap}.meta{font-size:9pt;color:#444;' + (receipt ? '' : 'text-align:right;white-space:nowrap') + '}' +
    'table{width:100%;border-collapse:collapse}thead{display:table-header-group}tr{page-break-inside:avoid}' +
    'th{text-align:left;border-bottom:1px ' + (receipt ? 'dashed' : 'solid') + ' #111;padding:' + (receipt ? '2px 2px' : '4px 6px') + ';font-weight:600}' +
    'td{padding:' + (receipt ? '2px 2px' : '3px 6px') + ';' + (receipt ? '' : 'border-bottom:1px solid #ddd') + ';vertical-align:top}' +
    'th.r,td.r{text-align:right}th.c,td.c{text-align:center}' +
    'tr.grp td{font-weight:600;background:#f0f0f0;border-bottom:1px solid #bbb}tr.grp .n{font-weight:400;color:#555}' +
    'tr.subt td{font-style:italic;border-top:1px solid #999;border-bottom:1px solid #999}' +
    'tr.tot td{font-weight:700;border-top:' + (receipt ? '1px dashed' : '2px solid') + ' #111;border-bottom:0;font-size:' + (receipt ? '10pt' : '10.5pt') + '}' +
    'td.empty{text-align:center;color:#666;padding:16px}' +
    '.foot{margin-top:12px;color:#333;font-size:9pt;white-space:pre-wrap;' + (receipt ? 'text-align:center;border-top:1px dashed #111;padding-top:6px' : '') + '}' +
    '@media screen{html{background:#e9e9e9}.rp{background:#fff;box-sizing:border-box;width:' + screenW + ';max-width:100%;margin:16px auto;padding:' + (receipt ? '4mm' : '14mm') + ';box-shadow:0 2px 10px rgba(0,0,0,.15);min-height:' + (receipt ? '0' : '60vh') + '}}';
  var showDate = def.showDate !== false;
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + fill(def.title || def.name || 'Report') + '</title><style>' + css + '</style></head><body><div class="rp">' +
    '<div class="rp-head"><div><h1>' + fill(def.title || def.name || 'Report') + '</h1>' + (def.subtitle ? '<div class="sub">' + fill(def.subtitle) + '</div>' : '') + '</div>' +
    (showDate ? '<div class="meta">' + E(now.toLocaleDateString()) + ' ' + E(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })) + (receipt ? '' : '<br>' + rows.length + ' record' + (rows.length === 1 ? '' : 's')) + '</div>' : '') + '</div>' +
    '<table><thead><tr>' + cols.map(function (c) { return '<th' + align(c) + '>' + E(c.label || c.field) + '</th>'; }).join('') + '</tr></thead><tbody>' + body + '</tbody>' + foot + '</table>' +
    (def.footer ? '<div class="foot">' + fill(def.footer) + '</div>' : '') +
    '</div></body></html>';
}
if (typeof window !== 'undefined') window.WBReportHtml = WBReportHtml;
