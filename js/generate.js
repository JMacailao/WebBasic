/* WebBasic - turns a project into real files: HTML, CSS, JS, PHP, config */
(function () {
  'use strict';
  const C = window.WBControls;
  const esc = U.esc;
  const HEX = /^#[0-9a-fA-F]{6}$/; /* a #rrggbb color */
  /* any color CSS accepts (#0067c0, red, rgb(0,103,192)), and nothing that could break out of the rule */
  function cssColor(v) { v = String(v || '').trim(); if (!v || /[;{}<>\\]/.test(v)) return ''; const st = new Option().style; st.color = v; return st.color ? v : ''; }
  const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

  const CDN = {
    supabase: '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>',
    firebase: '<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js"></script>\n<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js"></script>',
    firebaseAuth: '<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js"></script>'
  };

  function authOn(p) { return !!(p.forms && p.forms.some((f) => f.requireSignIn)); }
  function auth(p) { return Object.assign({ loginForm: 'LoginForm', allowSignUp: false, protectApi: true }, p.auth || {}); }
  function themeClass(p) { return p && p.theme && p.theme !== 'classic' ? 'wb-theme-' + p.theme : ''; }
  function siteOn(p) { return !!p && p.siteLook !== false; }
  function bodyClass(f, p) { const t = themeClass(p); return 'wb-page' + (siteOn(p) ? ' wb-site' : '') + (p && p.pageScroll ? '' : ' wb-noscroll') + (p && p.scalePages !== false ? ' wb-scale' : '') + (f.fillWindow ? ' wb-fill' : '') + (t ? ' ' + t : ''); }
  function formClass(f) { return 'wb-form' + (f.showTitleBar === false ? ' no-frame' : '') + (f.requireSignIn ? ' wb-locked' : ''); }
  function cdnFor(p, prov) {
    if (prov === 'supabase') return CDN.supabase + '\n';
    if (prov === 'firebase') return CDN.firebase + '\n' + (authOn(p) || p.forms.some((f) => f.name === auth(p).loginForm) ? CDN.firebaseAuth + '\n' : '');
    return '';
  }
  function isPhpDb(p) { return p.db && (p.db.provider === 'mariadb' || p.db.provider === 'xampp'); }
  function nativeMode(p) { return isPhpDb(p) && p.exportMode === 'php'; }
  function folder(p) { let f = (p.formsFolder == null ? 'forms/' : p.formsFolder).trim().replace(/^\/+/, ''); if (f && !f.endsWith('/')) f += '/'; return f; }
  function rel(p) { const f = folder(p); return f ? '../'.repeat(f.split('/').filter(Boolean).length) : ''; }
  function sortedControls(form) { return form.controls.slice().sort((a, b) => (a.z || 0) - (b.z || 0)); }
  function visualControls(form) { return sortedControls(form).filter((c) => !C.TYPES[c.type].nonVisual); }

  /* ---------- tables and columns from DataField bindings ---------- */
  function tables(p) {
    const out = {};
    const add = (t, col, kind) => {
      if (!IDENT.test(t) || (col && !IDENT.test(col))) return;
      out[t] = out[t] || { columns: {}, forms: [] };
      /* first type wins, but a real type (file, number, date…) replaces a plain text guess from a grid column */
      if (col && col !== 'id' && (!out[t].columns[col] || (out[t].columns[col] === 'text' && kind && kind !== 'text'))) out[t].columns[col] = kind;
    };
    p.forms.forEach((f) => f.controls.forEach((c) => {
      const df = (c.props.dataField || '').trim();
      if (!df) return;
      if (c.type === 'DataGridView') {
        const t = df.split('.')[0];
        add(t, null);
        C.gridColumns(c.props.columns).forEach((col) => { if (col.field && col.kind !== 'button') add(t, col.field, { checkbox: 'bool', number: 'number', money: 'number', date: 'date', picture: 'file' }[col.kind] || 'text'); });
      } else if (df.indexOf('.') > 0) {
        const parts = df.split('.');
        const kind = c.type === 'CheckBox' ? 'bool' : c.type === 'NumericUpDown' ? 'number' : c.type === 'DateTimePicker' ? 'date' : c.type === 'FileUpload' || c.type === 'Gallery' ? 'file' : c.type === 'TextBox' && c.props.multiline ? 'longtext' : 'text';
        add(parts[0], parts[1], kind);
      }
      if (out[df.split('.')[0]] && out[df.split('.')[0]].forms.indexOf(f.name) < 0) out[df.split('.')[0]].forms.push(f.name);
    }));
    p.forms.forEach((f) => f.controls.forEach((c) => {
      const ls = String(c.props.listSource || '').trim();
      if (/^\w+\.\w+$/.test(ls)) { add(ls.split('.')[0], ls.split('.')[1], 'text'); if (c.props.valueMember) add(ls.split('.')[0], c.props.valueMember, 'text'); }
      if (c.type === 'DataGridView' && c.props.detailKey) add(String(c.props.dataField || '').split('.')[0], c.props.detailKey, 'number');
    }));
    Object.keys(p.extraTables || {}).forEach((t) => { add(t, null); Object.keys(p.extraTables[t] || {}).forEach((col) => add(t, col, p.extraTables[t][col])); });
    (p.reports || []).forEach((r) => { if (r.table) { add(r.table, null); (r.columns || []).forEach((c) => add(r.table, c.field, /^(number|integer|money)$/.test(c.format) ? 'number' : c.format === 'date' ? 'date' : 'text')); } });
    return out;
  }

  /* <head> extras from the form's Page settings: lang, meta, link, script */
  function langOf(f) { return /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(f.lang || '') ? f.lang : 'en'; }
  function headExtras(f) {
    const ok = C.okUrl || ((u) => u);
    const out = [];
    if (f.metaDescription) out.push('<meta name="description" content="' + esc(String(f.metaDescription).replace(/\s+/g, ' ').trim()) + '">');
    if (f.metaKeywords) out.push('<meta name="keywords" content="' + esc(f.metaKeywords) + '">');
    if (f.metaAuthor) out.push('<meta name="author" content="' + esc(f.metaAuthor) + '">');
    if (/^#[0-9a-f]{3,8}$/i.test(f.themeColor || '')) out.push('<meta name="theme-color" content="' + f.themeColor + '">');
    (f.headLinks || []).map(ok).filter(Boolean).forEach((u) => {
      const path = u.split(/[?#]/)[0].toLowerCase();
      out.push(/\.(ico|png|svg|webp|gif|jpe?g)$/.test(path) ? '<link rel="icon" href="' + esc(u) + '">' : '<link rel="stylesheet" href="' + esc(u) + '">');
    });
    String(f.headExtra || '').match(/<(meta|link)\b[^<>]*>/gi)?.forEach((tag) => { if (!/\son\w+\s*=|javascript:/i.test(tag)) out.push(tag); });
    return out.length ? out.join('\n') + '\n' : '';
  }
  function headScripts(f) {
    const ok = C.okUrl || ((u) => u);
    return (f.headScripts || []).map(ok).filter(Boolean).map((u) => '<script src="' + esc(u) + '" defer></script>\n').join('');
  }

  /* Reports: the designs (by name) and the function that draws them */
  function reportsJs(p) {
    const defs = {};
    (p.reports || []).forEach((r) => { if (r && IDENT.test(r.name || '')) defs[r.name] = r; });
    return 'window.WB_REPORTS = ' + JSON.stringify(defs) + ';\nwindow.WBReportHtml = ' + WBReportHtml.toString() + ';\n';
  }

  /* ---------- common.css ---------- */
  function baseCss() {
    return `/* common.css - made by WebBasic. Shared by every form. Edit "commonCss" in WebBasic to add your own. */
.wb-page{margin:0;min-height:100vh;box-sizing:border-box;padding:24px;background:#e9e9e9;display:flex;align-items:flex-start;justify-content:center}
.wb-form{position:relative;box-sizing:border-box;background:#f0f0f0;color:#000;border:1px solid #6e6e6e;box-shadow:0 8px 24px rgba(0,0,0,.18);font:9pt "Segoe UI",Tahoma,Arial,sans-serif;margin:0}
.wb-form.no-frame{border:0;box-shadow:none}
.wb-titlebar{height:30px;display:flex;align-items:center;padding-left:10px;background:#fff;border-bottom:1px solid #dcdcdc;user-select:none}
.wb-titlebar span{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.wb-titlebar i{width:44px;height:30px;line-height:30px;text-align:center;font-style:normal}
.wb-titlebar i:last-child:hover{background:#c42b1c;color:#fff}
.wb-client{position:relative;overflow:hidden}
.wb-client>*,.wb-grp>[id],.wb-pnl>[id],.wb-tabpage>[id],.wb-tagbox>[id]{position:absolute;box-sizing:border-box;margin:0;font:inherit;color:inherit}
.wb-btn{background:#e1e1e1;border:1px solid #adadad;padding:0 6px;cursor:pointer;font:inherit;color:#000}
.wb-btn:hover{background:#e5f1fb;border-color:#0078d7}
.wb-btn:active{background:#cce4f7;border-color:#005499}
.wb-btn:focus-visible,.wb-txt:focus,.wb-cbo:focus,.wb-lst:focus,.wb-date:focus,.wb-num:focus{outline:none;border-color:#0078d7;box-shadow:0 0 0 1px #0078d7}
.wb-lbl{display:flex;align-items:center;white-space:nowrap;overflow:hidden}
.wb-txt,.wb-cbo,.wb-lst,.wb-date,.wb-num{background:#fff;border:1px solid #7a7a7a;padding:2px 4px;font:inherit;color:#000;border-radius:0}
textarea.wb-txt{resize:none}
.wb-chk,.wb-rdo{display:flex;align-items:center;gap:5px;white-space:nowrap;cursor:default}
.wb-chk input,.wb-rdo input{margin:0;width:13px;height:13px;accent-color:#0078d7}
.wb-cbo{padding:1px 2px}
.wb-lst{padding:0}
.wb-link{color:#0066cc;display:flex;align-items:center}
.wb-pic{display:block;background:transparent}
.wb-pic.fit-normal{object-fit:none;object-position:0 0}.wb-pic.fit-stretch{object-fit:fill}.wb-pic.fit-zoom{object-fit:contain}.wb-pic.fit-center{object-fit:none}.wb-pic.fit-cover{object-fit:cover}
.wb-pic-empty{border:1px dashed #a0a0a0;display:flex;align-items:center;justify-content:center;color:#6e6e6e;background:#fafafa}
.wb-prog{accent-color:#06b025}
.wb-html{overflow:auto}
.wb-grp{border:1px solid #c8c8c8;padding:0;min-width:0}
.wb-grp legend{margin-left:6px;padding:0 3px}
.wb-pnl{border:1px solid #a0a0a0}.wb-pnl.no-border{border:0}
.wb-grid{background:#fff;border:1px solid #7a7a7a;overflow:auto}
.wb-grid table{border-collapse:collapse;width:100%}
.wb-grid th{position:sticky;top:0;background:#f5f5f5;border:1px solid #d0d0d0;font-weight:normal;text-align:left;padding:3px 6px;white-space:nowrap}
.wb-grid td{border:1px solid #e5e5e5;padding:3px 6px;white-space:nowrap}
.wb-grid tbody tr:hover td{background:#e5f3ff}
.wb-grid tr.wb-sel td{background:#cce8ff}
.wb-disabled,[disabled]{opacity:.55}
.wb-msg{position:absolute;left:12px;right:12px;bottom:8px;padding:6px 10px;background:#dff6dd;border:1px solid #9fd89f;color:#0f5f0f}
.wb-mb-back{position:fixed;inset:0;background:rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px}
.wb-mb{background:#fff;border:1px solid #6e6e6e;box-shadow:0 12px 32px rgba(0,0,0,.3);min-width:260px;max-width:440px;font:9pt "Segoe UI",Tahoma,Arial,sans-serif;color:#000}
.wb-mb-title{padding:8px 12px;border-bottom:1px solid #dcdcdc}
.wb-mb-text{padding:18px 16px;white-space:pre-wrap;word-break:break-word}
.wb-mb-buttons{display:flex;justify-content:flex-end;gap:8px;padding:10px 12px;background:#f0f0f0}
.wb-mb-buttons .wb-btn{min-width:75px;height:26px}
.wb-grp{border:0;background:transparent}
.wb-grp::before{content:"";position:absolute;inset:7px 0 0 0;border:1px solid #c8c8c8;pointer-events:none;border-radius:inherit}
.wb-grp-title{position:absolute;left:8px;top:0;padding:0 3px;line-height:14px;background:var(--wb-bg,#f0f0f0);z-index:1;white-space:nowrap}
.wb-pnl{border:0;box-shadow:inset 0 0 0 1px #a0a0a0}.wb-pnl.no-border{box-shadow:none}
.wb-tabs{background:transparent}
.wb-tabhead{position:absolute;left:0;right:0;top:0;height:26px;display:flex;gap:2px;align-items:flex-end;overflow:hidden}
.wb-tabhead button{height:24px;padding:0 12px;border:1px solid #c8c8c8;border-bottom:0;background:#e9e9e9;font:inherit;color:inherit;cursor:pointer;white-space:nowrap}
.wb-tabhead button[aria-selected="true"]{height:26px;background:var(--wb-bg,#f0f0f0);position:relative;top:1px}
.wb-tabpage{position:absolute;left:0;right:0;top:26px;bottom:0;box-shadow:inset 0 0 0 1px #c8c8c8}
.wb-tabpage[hidden]{display:none}
.wb-menu{display:flex;align-items:stretch;background:#f9f9f9;border-bottom:1px solid #e0e0e0;padding:0 2px;z-index:50;overflow:visible}
.wb-menu-top{border:0;background:transparent;padding:0 10px;font:inherit;color:inherit;cursor:default}
.wb-menu-top:hover,.wb-menu-top[aria-expanded="true"]{background:#cce8ff}
.wb-menu-drop{position:absolute;min-width:180px;background:#fff;border:1px solid #c8c8c8;box-shadow:0 6px 18px rgba(0,0,0,.18);padding:3px 0;z-index:9000}
.wb-menu-drop button{display:block;width:100%;text-align:left;border:0;background:transparent;padding:5px 24px;font:inherit;color:#000;cursor:default}
.wb-menu-drop button:hover,.wb-menu-drop button:focus{background:#cce8ff;outline:none}
.wb-menu-drop hr{border:0;border-top:1px solid #e0e0e0;margin:3px 2px}
.wb-status{display:flex;align-items:center;gap:0;background:#f0f0f0;border-top:1px solid #d6d6d6;font-size:8.5pt;overflow:hidden}
.wb-status span{padding:0 10px;border-right:1px solid #d6d6d6;white-space:nowrap}
.wb-status span:last-child{border-right:0;flex:1}
.wb-rtb{display:flex;flex-direction:column;background:#fff;border:1px solid #7a7a7a}
.wb-rtb-bar{display:flex;gap:2px;padding:2px;border-bottom:1px solid #e0e0e0;background:#f7f7f7}
.wb-rtb-bar button{min-width:26px;height:22px;border:1px solid transparent;background:transparent;font:inherit;cursor:pointer}
.wb-rtb-bar button:hover{border-color:#c8c8c8;background:#fff}
.wb-rtb-body{flex:1;overflow:auto;padding:4px 6px;outline:none}
.wb-chart{background:#fff;border:1px solid #d6d6d6;overflow:hidden}
.wb-chart svg{width:100%;height:100%}
.wb-form.wb-locked .wb-client{visibility:hidden}
.wb-fill{padding:0;display:block;background:#f0f0f0}
.wb-fill .wb-form{width:auto!important;min-height:100vh;border:0;box-shadow:none;display:flex;flex-direction:column}
.wb-fill .wb-titlebar i{display:none}
.wb-fill .wb-client{flex:1;height:auto!important}
/* HTML tags dropped from the toolbox */
/* Upload control */
.wb-upl{display:flex;align-items:center;gap:8px;overflow:hidden}
.wb-upl-btn{position:relative;height:100%;min-height:24px;display:inline-flex;align-items:center;gap:6px;padding:0 12px;flex:none;box-sizing:border-box;cursor:pointer;white-space:nowrap}
.wb-upl-input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
.wb-upl-btn:focus-within{outline:2px solid #0078d7;outline-offset:1px}
.wb-upl-thumb{height:100%;max-height:100%;width:auto;max-width:30%;object-fit:cover;border-radius:3px;flex:none}
.wb-upl-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.75}
/* Gallery: slideshow or a grid of pictures */
.wb-gal{position:relative;overflow:hidden;background:#111;color:#fff;border-radius:inherit}
.wb-gal-track{position:absolute;inset:0}
.wb-gal-item{margin:0;position:absolute;inset:0}
.wb-gal-item img{width:100%;height:100%;display:block;object-fit:cover}
.wb-gal.fit-contain .wb-gal-item img{object-fit:contain}
.wb-gal-item figcaption{position:absolute;left:0;right:0;bottom:0;padding:22px 14px 10px;background:linear-gradient(transparent,rgba(0,0,0,.65));color:#fff;font-size:1.1em}
.wb-gal-slides .wb-gal-item{opacity:0;visibility:hidden;transition:opacity .45s,visibility .45s}
.wb-gal-slides .wb-gal-item.on{opacity:1;visibility:visible}
.wb-gal-prev,.wb-gal-next{position:absolute;top:50%;z-index:2;width:36px;height:36px;margin-top:-18px;padding:0;border:0;border-radius:50%;background:rgba(0,0,0,.45);color:#fff;font-size:24px;line-height:34px;cursor:pointer}
.wb-gal-prev{left:8px}.wb-gal-next{right:8px}
.wb-gal-prev:hover,.wb-gal-next:hover{background:rgba(0,0,0,.7)}
.wb-gal-prev:focus-visible,.wb-gal-next:focus-visible,.wb-gal-dots button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.wb-gal-dots{position:absolute;left:0;right:0;bottom:8px;z-index:2;display:flex;justify-content:center;gap:6px}
.wb-gal-dots button{width:9px;height:9px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.5);cursor:pointer}
.wb-gal-dots button[aria-current]{background:#fff}
.wb-gal-slides:has(figcaption) .wb-gal-dots{bottom:auto;top:8px}
.wb-gal-grid{background:transparent;color:inherit}
.wb-gal-grid .wb-gal-track{position:static;height:100%;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));grid-auto-rows:130px;gap:8px;align-content:start}
.wb-gal-grid .wb-gal-item{position:relative;inset:auto;cursor:zoom-in;border-radius:6px;overflow:hidden;background:#111}
.wb-gal-grid .wb-gal-item figcaption{padding:16px 8px 6px;font-size:.95em}
.wb-gal-empty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:8px;text-align:center;color:#aaa;font-size:12px;border:1px dashed #888}
.wb-gal-grid .wb-gal-empty{color:#777}
/* big picture over the page */
.wb-lightbox{position:fixed;inset:0;z-index:3000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.88)}
.wb-lightbox figure{margin:0;max-width:92vw;max-height:88vh;display:flex;flex-direction:column;align-items:center;gap:8px}
.wb-lightbox img{max-width:92vw;max-height:80vh;object-fit:contain;display:block}
.wb-lightbox figcaption{color:#fff;font:15px "Segoe UI",system-ui,sans-serif}
.wb-lightbox button{position:absolute;border:0;background:rgba(255,255,255,.12);color:#fff;cursor:pointer;border-radius:50%;width:44px;height:44px;font-size:26px;line-height:42px;padding:0}
.wb-lightbox button:hover{background:rgba(255,255,255,.25)}.wb-lightbox button:focus-visible{outline:2px solid #fff}
.wb-lightbox .wb-lb-x{top:14px;right:14px;font-size:20px}.wb-lightbox .wb-lb-prev{left:14px;top:50%;margin-top:-22px}.wb-lightbox .wb-lb-next{right:14px;top:50%;margin-top:-22px}
@media print{.wb-gal-prev,.wb-gal-next,.wb-gal-dots,.wb-lightbox{display:none!important}}
.wb-tag{overflow:hidden}
.wb-tagbox{overflow:visible}
.wb-tagbox>.wb-tag-text{display:block;padding:4px 6px}
.wb-tag-h1,.wb-tag-h2,.wb-tag-h3,.wb-tag-h4,.wb-tag-h5,.wb-tag-h6{font-weight:600;line-height:1.2}
.wb-tag-h1{font-size:24pt}.wb-tag-h2{font-size:18pt}.wb-tag-h3{font-size:14pt}.wb-tag-h4{font-size:12pt}.wb-tag-h5{font-size:10pt}.wb-tag-h6{font-size:9pt}
.wb-tag-p,.wb-tag-address,.wb-tag-blockquote{line-height:1.45}
.wb-tag-b,.wb-tag-strong{font-weight:700}.wb-tag-i,.wb-tag-em{font-style:italic}.wb-tag-u{text-decoration:underline}.wb-tag-small{font-size:80%}
.wb-tag-mark{background:#fff59d;color:#000}.wb-tag-sub{vertical-align:baseline;font-size:75%;padding-top:.5em}.wb-tag-sup{vertical-align:baseline;font-size:75%}
.wb-tag-code,.wb-tag-pre{font-family:Consolas,"Courier New",monospace}.wb-tag-pre{white-space:pre;overflow:auto;background:#f5f5f5;border:1px solid #ddd;padding:6px}
.wb-tag-blockquote{border-left:4px solid #c8c8c8;padding:2px 10px;color:#3b3b3b}
.wb-tag-a{color:#0067c0;text-decoration:underline;cursor:pointer}
.wb-tag-hr{border:0;border-top:1px solid #a0a0a0;height:0!important}
.wb-tag-ul,.wb-tag-ol{padding-left:22px;overflow:auto}.wb-tag-dl{overflow:auto}.wb-tag-dl dt{font-weight:600}.wb-tag-dl dd{margin:0 0 4px 16px}
.wb-tag-table{border-collapse:collapse;display:table;overflow:visible;height:auto!important}.wb-tag-table th,.wb-tag-table td{border:1px solid #c8c8c8;padding:3px 6px;text-align:left}.wb-tag-table th{background:#f0f0f0}.wb-tag-table caption{text-align:left;font-weight:600;padding:2px 0}.wb-tag-table tfoot td{font-weight:700}
.wb-tag-button{border:1px solid #adadad;background:#e1e1e1;cursor:pointer}
.wb-tag-input,.wb-tag-textarea,.wb-tag-select{border:1px solid #7a7a7a;background:#fff;padding:2px 4px}
.wb-tag-input[type=checkbox],.wb-tag-input[type=radio],.wb-tag-input[type=range],.wb-tag-input[type=color]{padding:0;border:0;background:none}
.wb-tag-img{display:block}.wb-tag-figure{margin:0;display:flex;flex-direction:column}.wb-tag-figure img{flex:1;min-height:0;width:100%;object-fit:cover}.wb-tag-figure figcaption{padding:4px 2px;font-size:90%;color:#3b3b3b}
.wb-fig-empty{flex:1;background:#f3f3f3;border:1px dashed #b4b4b4}
.wb-tag-video,.wb-tag-iframe,.wb-tag-canvas{display:block;border:0;background:#000}.wb-tag-canvas{background:transparent}
.wb-tag-fieldset{border:1px solid #c8c8c8;padding:0;margin:0;min-width:0}.wb-tag-fieldset>legend,.wb-legend{padding:0 4px;margin-left:8px;font-weight:600}
.wb-legend{position:absolute;top:-8px;left:0;background:var(--wb-bg,#f0f0f0)}
.wb-tag-details>summary{cursor:pointer;padding:4px 6px;font-weight:600}
dialog.wb-tag{position:absolute;margin:0;padding:0;border:1px solid #6e6e6e;box-shadow:0 12px 32px rgba(0,0,0,.25);background:var(--wb-bg,#fff);color:inherit}
.wb-client>dialog.wb-tag:modal,dialog.wb-tag:modal{position:fixed!important;left:50%!important;top:50%!important;transform:translate(-50%,-50%)}
dialog.wb-tag::backdrop{background:rgba(0,0,0,.35)}
.wb-dialog-design{border:1px solid #6e6e6e;box-shadow:0 6px 18px rgba(0,0,0,.2);background:#fff}
.wb-iframe-design{background:repeating-linear-gradient(45deg,#f3f3f3 0 10px,#e9e9e9 10px 20px);border:1px solid #c8c8c8;display:flex;align-items:center;justify-content:center;font-size:8pt;color:#5f5f5f;text-align:center;padding:4px}
.wb-hidden-design{border:1px dashed #b4b4b4;color:#5f5f5f;padding:4px 6px;font-size:8pt;background:rgba(255,255,255,.6)}
/* Validation */
.wb-invalid{border-color:#c42b1c!important;box-shadow:0 0 0 1px #c42b1c!important}
.wb-chk.wb-invalid,.wb-rtb.wb-invalid{box-shadow:none!important}.wb-chk.wb-invalid span{color:#c42b1c}
.wb-err{position:absolute;color:#c42b1c;font-size:8pt;line-height:1.25;white-space:nowrap;pointer-events:none;z-index:40}
/* Grid buttons: Print, CSV, Excel */
.wb-grid-bar{position:sticky;top:0;left:0;z-index:3;display:flex;justify-content:flex-end;gap:4px;padding:3px 4px;background:#f5f5f5;border-bottom:1px solid #d0d0d0}
.wb-grid-bar button{height:22px;padding:0 10px;border:1px solid #adadad;background:#e1e1e1;font:inherit;color:inherit;cursor:pointer}
.wb-grid-bar button:hover{background:#e5f1fb;border-color:#0078d7}
.wb-grid.has-bar th{top:29px}
.wb-grid-bar .wb-grid-find{flex:1;min-width:60px;max-width:260px;height:22px;margin-right:auto;padding:0 6px;border:1px solid #adadad;background:#fff;font:inherit;color:inherit;box-sizing:border-box}
.wb-grid-bar .wb-grid-find:focus{outline:none;border-color:#0078d7;box-shadow:0 0 0 1px #0078d7}
.wb-grid-x{display:flex;gap:4px;margin-left:auto}
.wb-grid.has-pager{display:flex;flex-direction:column}.wb-grid.has-pager>table{flex:none}
.wb-grid-pager{position:sticky;bottom:0;left:0;z-index:3;margin-top:auto;display:flex;align-items:center;justify-content:flex-end;gap:3px;padding:3px 6px;background:#f5f5f5;border-top:1px solid #d0d0d0}
.wb-grid-pager .wb-grid-count{margin-right:auto;opacity:.75}
.wb-grid-pager button{min-width:24px;height:22px;padding:0 6px;border:1px solid #adadad;background:#e1e1e1;font:inherit;color:inherit;cursor:pointer}
.wb-grid-pager button[aria-current]{background:#0078d7;border-color:#0078d7;color:#fff}
.wb-grid-pager button:disabled{opacity:.45;cursor:default}
.wb-grid-gap{padding:0 2px;opacity:.6}
.wb-grid .wb-col-checkbox,.wb-grid .wb-col-button{text-align:center;width:1%}
.wb-grid .wb-col-num{text-align:right}
.wb-grid td.wb-col-checkbox input{margin:0;vertical-align:middle;cursor:pointer}
.wb-cellbtn{height:22px;padding:0 10px;border:1px solid #adadad;border-radius:3px;background:#e1e1e1;color:inherit;font:inherit;cursor:pointer;white-space:nowrap}
.wb-cellbtn:hover{border-color:#0078d7;background:#e5f1fb}
.wb-cellbtn.wb-danger{color:#c42b1c}
.wb-theme-dark .wb-cellbtn{background:#373737;border-color:#4d4d4d;color:#f0f0f0}
.wb-tag-table td>input[type=checkbox]{margin:0;vertical-align:middle}
.wb-grid td.wb-grid-none{white-space:normal;text-align:center;padding:12px;opacity:.7}
/* Report preview window */
.wb-report-win{background:#fff;width:min(960px,96vw);height:min(90vh,1100px);display:flex;flex-direction:column;box-shadow:0 12px 32px rgba(0,0,0,.3);font:9pt "Segoe UI",Tahoma,Arial,sans-serif;color:#000}
.wb-report-bar{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid #dcdcdc}
.wb-report-bar b{flex:1}.wb-report-bar .wb-btn{height:28px;padding:0 12px}
.wb-report-win iframe{flex:1;border:0;width:100%;background:#e9e9e9}
/* Printing a form */
@media print{
  .wb-page,.wb-fill{background:#fff!important;padding:0!important}
  .wb-form{box-shadow:none!important;border:0!important}
  .wb-titlebar i,.wb-btn,.wb-grid-bar,.wb-menu,.wb-err,.wb-mb-back{display:none!important}
  .wb-grid{overflow:visible!important}
}
/* ===== Theme: Windows 11 ===== */
.wb-theme-win11.wb-page,.wb-theme-win11 .wb-page{background:#e8eef4}
.wb-theme-win11 .wb-form{background:#f3f3f3;border:1px solid #c8c8c8;border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.14);font-family:"Segoe UI Variable","Segoe UI",system-ui,sans-serif;--wb-bg:#f3f3f3}
.wb-theme-win11 .wb-titlebar{background:#f3f3f3;border-bottom:0;border-radius:8px 8px 0 0;height:32px}
.wb-theme-win11 .wb-client{border-radius:0 0 8px 8px}
.wb-theme-win11 .wb-btn{background:#fbfbfb;border:1px solid #d1d1d1;border-bottom-color:#b8b8b8;border-radius:4px}
.wb-theme-win11 .wb-btn:hover{background:#f6f6f6;border-color:#c8c8c8}
.wb-theme-win11 .wb-btn:active{background:#f0f0f0;color:#5d5d5d}
.wb-theme-win11 .wb-txt,.wb-theme-win11 .wb-cbo,.wb-theme-win11 .wb-lst,.wb-theme-win11 .wb-date,.wb-theme-win11 .wb-num,.wb-theme-win11 .wb-rtb{background:#fff;border:1px solid #e0e0e0;border-bottom:1px solid #8a8a8a;border-radius:4px}
.wb-theme-win11 .wb-txt:focus,.wb-theme-win11 .wb-cbo:focus,.wb-theme-win11 .wb-date:focus,.wb-theme-win11 .wb-num:focus{border-bottom:2px solid #005fb8;box-shadow:none}
.wb-theme-win11 .wb-chk input,.wb-theme-win11 .wb-rdo input{accent-color:#005fb8;width:16px;height:16px}
.wb-theme-win11 .wb-grid{border:1px solid #e0e0e0;border-radius:6px}
.wb-theme-win11 .wb-grid th{background:#fafafa;border:0;border-bottom:1px solid #e0e0e0;font-weight:600}
.wb-theme-win11 .wb-grid td{border:0;border-bottom:1px solid #f0f0f0}
.wb-theme-win11 .wb-grid tr.wb-sel td{background:#e0eefa}
.wb-theme-win11 .wb-grp::before{border-color:#e0e0e0;border-radius:6px}
.wb-theme-win11 .wb-pnl{box-shadow:inset 0 0 0 1px #e0e0e0;border-radius:6px}
.wb-theme-win11 .wb-tabhead button{border:0;background:transparent;border-radius:4px 4px 0 0}
.wb-theme-win11 .wb-tabhead button[aria-selected="true"]{background:#fff;box-shadow:inset 0 -2px 0 #005fb8}
.wb-theme-win11 .wb-tabpage{box-shadow:inset 0 0 0 1px #e0e0e0;background:#fff;border-radius:0 6px 6px 6px}
.wb-theme-win11 .wb-menu{background:#f3f3f3;border-bottom:0}
.wb-theme-win11 .wb-menu-top{border-radius:4px;margin:2px 0}
.wb-theme-win11 .wb-menu-drop{border-radius:8px;border-color:#e0e0e0;padding:4px}
.wb-theme-win11 .wb-menu-drop button{border-radius:4px}
.wb-theme-win11 .wb-status{background:#f3f3f3;border-top:1px solid #e5e5e5}
.wb-theme-win11 .wb-chart{border-color:#e0e0e0;border-radius:6px}
.wb-theme-win11 .wb-prog{accent-color:#005fb8}
.wb-theme-win11 .wb-mb{border-radius:8px;border-color:#c8c8c8;overflow:hidden}
.wb-theme-win11 .wb-grid-bar{background:#fafafa;border-bottom-color:#e0e0e0}
.wb-theme-win11 .wb-grid-bar button{background:#fbfbfb;border-color:#d1d1d1;border-radius:4px}
/* ===== Theme: Dark ===== */
.wb-theme-dark.wb-page,.wb-theme-dark .wb-page,.wb-theme-dark.wb-fill{background:#181818}
.wb-theme-dark .wb-form{background:#202020;color:#f0f0f0;border-color:#3c3c3c;box-shadow:0 12px 32px rgba(0,0,0,.5);--wb-bg:#202020}
.wb-theme-dark .wb-titlebar{background:#2b2b2b;border-bottom-color:#3c3c3c}
.wb-theme-dark .wb-btn{background:#373737;border-color:#4d4d4d;color:#f0f0f0}
.wb-theme-dark .wb-btn:hover{background:#3d4a57;border-color:#4ca0e0}
.wb-theme-dark .wb-btn:active{background:#2a3b4c}
.wb-theme-dark .wb-txt,.wb-theme-dark .wb-cbo,.wb-theme-dark .wb-lst,.wb-theme-dark .wb-date,.wb-theme-dark .wb-num,.wb-theme-dark .wb-rtb{background:#2b2b2b;border-color:#5a5a5a;color:#f0f0f0;color-scheme:dark}
.wb-theme-dark .wb-rtb-bar{background:#333;border-bottom-color:#444}.wb-theme-dark .wb-rtb-bar button{color:#f0f0f0}
.wb-theme-dark .wb-chk input,.wb-theme-dark .wb-rdo input{accent-color:#4ca0e0;color-scheme:dark}
.wb-theme-dark .wb-link{color:#6cb8ff}
.wb-theme-dark .wb-grid{background:#252525;border-color:#4d4d4d}
.wb-theme-dark .wb-grid th{background:#2f2f2f;border-color:#444}
.wb-theme-dark .wb-grid td{border-color:#383838}
.wb-theme-dark .wb-grid tbody tr:hover td{background:#2f3a44}
.wb-theme-dark .wb-grid tr.wb-sel td{background:#264f78}
.wb-theme-dark .wb-grid-bar{background:#2f2f2f;border-bottom-color:#444}
.wb-theme-dark .wb-grid-bar button{background:#373737;border-color:#4d4d4d;color:#f0f0f0}
.wb-theme-dark .wb-grid-pager{background:#2f2f2f;border-top-color:#444}
.wb-theme-dark .wb-grid-pager button,.wb-theme-dark .wb-grid-find{background:#373737;border-color:#4d4d4d;color:#f0f0f0}
.wb-theme-win11 .wb-grid-pager{background:#fafafa;border-top-color:#e0e0e0}
.wb-theme-win11 .wb-grid-pager button,.wb-theme-win11 .wb-grid-find{border-color:#d1d1d1;border-radius:4px}
.wb-theme-dark .wb-grp::before{border-color:#4d4d4d}
.wb-theme-dark .wb-pnl{box-shadow:inset 0 0 0 1px #4d4d4d}
.wb-theme-dark .wb-tabhead button{background:#2b2b2b;border-color:#4d4d4d}
.wb-theme-dark .wb-tabpage{box-shadow:inset 0 0 0 1px #4d4d4d}
.wb-theme-dark .wb-menu{background:#2b2b2b;border-bottom-color:#3c3c3c}
.wb-theme-dark .wb-menu-top:hover,.wb-theme-dark .wb-menu-top[aria-expanded="true"]{background:#3d4a57}
.wb-theme-dark .wb-menu-drop{background:#2b2b2b;border-color:#4d4d4d}
.wb-theme-dark .wb-menu-drop button{color:#f0f0f0}
.wb-theme-dark .wb-menu-drop button:hover,.wb-theme-dark .wb-menu-drop button:focus{background:#3d4a57}
.wb-theme-dark .wb-menu-drop hr{border-top-color:#444}
.wb-theme-dark .wb-status{background:#2b2b2b;border-top-color:#3c3c3c}
.wb-theme-dark .wb-status span{border-right-color:#444}
.wb-theme-dark .wb-pic-empty{background:#252525;border-color:#555;color:#999}
.wb-theme-dark .wb-mb{background:#2b2b2b;color:#f0f0f0;border-color:#4d4d4d}
.wb-theme-dark .wb-mb-title{border-bottom-color:#3c3c3c}.wb-theme-dark .wb-mb-buttons{background:#202020}
.wb-theme-dark .wb-msg{background:#1e3a1e;border-color:#2f6b2f;color:#b8f0b8}
.wb-theme-dark .wb-invalid{border-color:#ff99a4!important;box-shadow:0 0 0 1px #ff99a4!important}
.wb-theme-dark .wb-err,.wb-theme-dark .wb-chk.wb-invalid span{color:#ff99a4}
.wb-theme-dark .wb-chart{border-color:#4d4d4d}
.wb-theme-dark .wb-tag-table th{background:#2f2f2f}.wb-theme-dark .wb-tag-table th,.wb-theme-dark .wb-tag-table td{border-color:#4d4d4d}
.wb-theme-dark .wb-tag-input,.wb-theme-dark .wb-tag-textarea,.wb-theme-dark .wb-tag-select{background:#2b2b2b;border-color:#5a5a5a;color:#f0f0f0;color-scheme:dark}
.wb-theme-dark .wb-tag-button{background:#373737;border-color:#4d4d4d;color:#f0f0f0}
.wb-theme-dark .wb-tag-pre{background:#252525;border-color:#444}.wb-theme-dark .wb-tag-blockquote{color:#cfcfcf;border-left-color:#5a5a5a}
.wb-theme-dark .wb-tag-a{color:#6cb8ff}.wb-theme-dark .wb-tag-figure figcaption{color:#cfcfcf}
.wb-theme-dark dialog.wb-tag,.wb-theme-dark .wb-dialog-design{background:#2b2b2b;color:#f0f0f0;border-color:#5a5a5a}
@media (max-width:600px){
  .wb-page{padding:0;display:block;background:#f0f0f0}
  .wb-form{width:auto!important;border:0;box-shadow:none;font-size:16px}
  .wb-titlebar i{display:none}
  .wb-client{display:flex;flex-direction:column;gap:10px;padding:16px;height:auto!important;overflow:visible}
  .wb-client .wb-err,.wb-client>.wb-err{position:static!important;min-height:0!important;height:auto!important;margin-top:-8px;white-space:normal}
  .wb-grid.has-bar th{top:31px}
  .wb-client>*,.wb-grp>[id],.wb-pnl>[id],.wb-tabpage>[id],.wb-tagbox>[id]{position:static!important;width:100%!important;height:auto!important;min-height:44px}
  .wb-lbl{min-height:0!important;white-space:normal;margin-bottom:-6px;font-weight:600}
  .wb-grp,.wb-pnl,.wb-tabs,.wb-tabpage{display:flex;flex-direction:column;gap:10px;min-height:0!important;box-shadow:none}
  .wb-grp{border-top:1px solid #c8c8c8;padding-top:6px}
  .wb-grp::before{display:none}
  .wb-grp-title,.wb-tabhead,.wb-tabpage{position:static!important}
  .wb-grp-title{font-weight:600}
  .wb-tabhead{height:auto;flex-wrap:wrap}
  .wb-tabpage[hidden]{display:none}
  .wb-menu{flex-wrap:wrap;min-height:40px}
  .wb-menu-drop{position:fixed!important;left:8px!important;right:8px;min-width:0}
  .wb-fill .wb-form{min-height:100vh}
  .wb-lst{min-height:120px!important}.wb-grid{min-height:160px!important;max-height:60vh}
  .wb-pic{min-height:160px!important}
  .wb-txt,.wb-cbo,.wb-lst,.wb-date,.wb-num{font-size:16px}
  .wb-msg{position:static}
}

/* ===== Website look: a header with a menu, plain pages, a footer ===== */
.wb-site{--s-bg:#fff;--s-soft:#f6f7f9;--s-fg:#1b1b1b;--s-mute:#5f6368;--s-line:#e6e8eb;--s-acc:#0067c0;padding:0;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;background:var(--s-bg);color:var(--s-fg);font:16px/1.5 "Segoe UI",system-ui,-apple-system,sans-serif}
.wb-page.wb-site,.wb-page.wb-site.wb-fill{background:var(--s-bg)}
.wb-site-head{position:sticky;top:0;z-index:100;background:var(--s-bg);border-bottom:1px solid var(--s-line)}
.wb-site-bar{box-sizing:border-box;max-width:1248px;margin:0 auto;padding:0 24px;min-height:60px;display:flex;align-items:center;gap:24px}
.wb-site-brand{font-weight:700;font-size:19px;color:var(--s-fg);text-decoration:none;white-space:nowrap}
.wb-site-nav{display:flex;gap:4px;margin-left:auto;overflow-x:auto;scrollbar-width:none}
.wb-site-nav a{padding:8px 12px;border-radius:6px;color:var(--s-mute);text-decoration:none;white-space:nowrap;font-size:15px}
.wb-site-nav a:hover{color:var(--s-fg);background:var(--s-soft)}
.wb-site-nav a[aria-current="page"]{color:var(--s-acc);font-weight:600}
.wb-site-nav .wb-site-signin{border:1px solid var(--s-line);margin-left:8px}
.wb-site-main{flex:1;width:100%;box-sizing:border-box;max-width:1248px;margin:0 auto;padding:32px 24px 48px;display:flex;flex-direction:column;align-items:center}
.wb-site-title{align-self:stretch;margin:0 0 20px;font-size:28px;line-height:1.2;font-weight:700}
.wb-site .wb-form{background:transparent;color:inherit;border:0;box-shadow:none;border-radius:0;max-width:100%;--wb-bg:var(--s-bg)}
.wb-site .wb-titlebar{display:none}
.wb-site .wb-client{border-radius:0}
.wb-site .wb-post{display:contents}
.wb-site.wb-fill{background:var(--s-bg)}
.wb-site.wb-fill .wb-site-main{max-width:none;align-items:stretch;padding-left:max(24px,calc((100% - 1200px) / 2));padding-right:max(24px,calc((100% - 1200px) / 2))}
.wb-site.wb-fill .wb-form{min-height:0;align-self:stretch}
.wb-home .wb-site-main,.wb-home.wb-site .wb-site-main{max-width:none;padding:0;align-items:stretch}
.wb-site-start{padding-top:24px}
/* No scrolling unless Settings > Let pages scroll is on. Phones still scroll: their controls stack top to bottom. */
@media (min-width:601px){.wb-noscroll{height:100vh;overflow:hidden}}
/* Zoomed in (or a small window) and the page no longer fits: it may scroll, so nothing is cut off */
.wb-noscroll.wb-overflow{overflow:auto}
/* Scale pages to fit the window: the page keeps its design size and zooms as one piece */
@media (min-width:601px){.wb-scale .wb-form,.wb-scale.wb-fill .wb-form,.wb-scale.wb-site.wb-fill .wb-form{width:var(--wb-dw)!important;min-width:0!important;max-width:none!important;min-height:0!important;align-self:center!important;flex:none!important}.wb-scale .wb-client,.wb-scale.wb-fill .wb-client{height:var(--wb-dh)!important;min-height:0!important;flex:none!important}.wb-scale .wb-site-main,.wb-scale.wb-site.wb-fill .wb-site-main{max-width:none;align-items:center;padding-left:24px;padding-right:24px}.wb-scale .wb-site-bar{max-width:none}}
.wb-site-hero{max-width:1248px;width:100%;box-sizing:border-box;margin:0 auto;padding:72px 24px 40px}
.wb-site-hero-title{font-weight:700;margin:0 0 12px;font-size:clamp(32px,5vw,52px);line-height:1.1;letter-spacing:-.02em}
.wb-site-hero-text{margin:0 0 28px;font-size:19px;color:var(--s-mute);max-width:620px}
.wb-site-cta{display:inline-block;padding:12px 22px;border-radius:8px;background:var(--s-acc);color:#fff;text-decoration:none;font-weight:600}
.wb-site-cta:hover{filter:brightness(1.1)}
.wb-site-cards{max-width:1248px;width:100%;box-sizing:border-box;margin:0 auto;padding:0 24px 64px;display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));flex:1;align-content:start}
.wb-site-card{display:flex;flex-direction:column;gap:6px;padding:20px;border:1px solid var(--s-line);border-radius:10px;background:var(--s-bg);color:var(--s-fg);text-decoration:none;transition:border-color .15s,box-shadow .15s}
.wb-site-card:hover{border-color:var(--s-acc);box-shadow:0 4px 16px rgba(0,0,0,.06)}
.wb-site-card b{font-size:17px}.wb-site-card span{color:var(--s-mute);font-size:14px}
.wb-site-card i{margin-top:auto;padding-top:8px;font-style:normal;color:var(--s-acc);font-size:14px;font-weight:600}
.wb-theme-dark.wb-site{--s-bg:#181818;--s-soft:#262626;--s-fg:#f0f0f0;--s-mute:#a8a8a8;--s-line:#333;--s-acc:#4ca0e0}
.wb-theme-win11.wb-site{--s-soft:#f3f6f9;--s-acc:#005fb8}
@media (max-width:600px){.wb-site-bar{padding:0 16px;gap:12px}.wb-site-main,.wb-site.wb-fill .wb-site-main{padding:20px 16px 32px}.wb-site-hero{padding:40px 16px 28px}.wb-site-cards{padding:0 16px 40px}}
@media print{.wb-site-head{display:none!important}}
/* ===== Modern theme: white cards, rounded corners, soft shadows, blue buttons ===== */
.wb-theme-modern.wb-page,.wb-theme-modern .wb-page{background:#f1f5f9}
.wb-theme-modern .wb-form{background:#fff;color:#0f172a;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 1px 2px rgba(15,23,42,.04),0 12px 32px rgba(15,23,42,.08);font:13px/1.4 Inter,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;--wb-bg:#fff}
.wb-theme-modern .wb-form.no-frame{border:0;box-shadow:none}
.wb-theme-modern .wb-titlebar{background:#fff;border-bottom:1px solid #eef2f6;border-radius:14px 14px 0 0;height:40px;padding-left:16px;font-weight:600}
.wb-theme-modern .wb-client{border-radius:0 0 14px 14px}
.wb-theme-modern .wb-form.no-frame .wb-client{border-radius:14px}
.wb-theme-modern .wb-btn{background:#2563eb;color:#fff;border:0;border-radius:8px;padding:0 14px;font-weight:600;box-shadow:0 1px 2px rgba(15,23,42,.14);transition:background-color .15s,box-shadow .15s,transform .05s}
.wb-theme-modern .wb-btn:hover{background:#1d4ed8;border:0;box-shadow:0 4px 12px rgba(37,99,235,.28)}
.wb-theme-modern .wb-btn:active{background:#1e40af;transform:translateY(1px)}
.wb-theme-modern .wb-btn:focus-visible{outline:2px solid #93c5fd;outline-offset:2px;box-shadow:none}
.wb-theme-modern .wb-txt,.wb-theme-modern .wb-cbo,.wb-theme-modern .wb-lst,.wb-theme-modern .wb-date,.wb-theme-modern .wb-num,.wb-theme-modern .wb-rtb{background:#fff;color:#0f172a;border:1px solid #cbd5e1;border-radius:8px;transition:border-color .15s,box-shadow .15s}
.wb-theme-modern .wb-txt,.wb-theme-modern .wb-date,.wb-theme-modern .wb-num{padding:0 10px}
.wb-theme-modern textarea.wb-txt{padding:8px 10px}
.wb-theme-modern .wb-cbo{padding:0 6px}
.wb-theme-modern .wb-lst{padding:4px}
.wb-theme-modern .wb-txt:hover,.wb-theme-modern .wb-cbo:hover,.wb-theme-modern .wb-date:hover,.wb-theme-modern .wb-num:hover{border-color:#94a3b8}
.wb-theme-modern .wb-txt:focus,.wb-theme-modern .wb-cbo:focus,.wb-theme-modern .wb-lst:focus,.wb-theme-modern .wb-date:focus,.wb-theme-modern .wb-num:focus{border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.18)}
.wb-theme-modern .wb-txt::placeholder{color:#94a3b8}
.wb-theme-modern .wb-lbl{color:#334155}
.wb-theme-modern .wb-chk input,.wb-theme-modern .wb-rdo input{accent-color:#2563eb;width:16px;height:16px}
.wb-theme-modern .wb-link{color:#2563eb}
.wb-theme-modern .wb-prog{accent-color:#2563eb}
.wb-theme-modern .wb-pic-empty{border:1px dashed #cbd5e1;border-radius:10px;background:#f8fafc;color:#94a3b8}
.wb-theme-modern .wb-grid{background:#fff;border:1px solid #e2e8f0;border-radius:10px}
.wb-theme-modern .wb-grid th{background:#f8fafc;border:0;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;padding:8px 12px}
.wb-theme-modern .wb-grid td{border:0;border-bottom:1px solid #f1f5f9;padding:8px 12px}
.wb-theme-modern .wb-grid tbody tr:hover td{background:#f8fafc}
.wb-theme-modern .wb-grid tr.wb-sel td{background:#eff6ff}
.wb-theme-modern .wb-grid-bar{background:#fff;border-bottom-color:#eef2f6;padding:6px 8px}
.wb-theme-modern .wb-grid-bar button{background:#fff;border:1px solid #e2e8f0;border-radius:6px;color:#0f172a}
.wb-theme-modern .wb-grid-pager{background:#fff;border-top-color:#eef2f6;padding:6px 8px}
.wb-theme-modern .wb-grid-pager button,.wb-theme-modern .wb-grid-find{background:#fff;border:1px solid #e2e8f0;border-radius:6px;color:#0f172a}
.wb-theme-modern .wb-grid-bar .wb-grid-find{height:28px;padding:0 10px}
.wb-theme-modern .wb-grid-pager button[aria-current]{background:#2563eb;border-color:#2563eb;color:#fff}
.wb-theme-modern .wb-cellbtn{background:#f1f5f9;border:1px solid #e2e8f0;border-radius:6px;color:#0f172a}
.wb-theme-modern .wb-cellbtn:hover{background:#e2e8f0}
.wb-theme-modern .wb-cellbtn.wb-danger{color:#dc2626}
.wb-theme-modern .wb-grp::before{border-color:#e2e8f0;border-radius:12px}
.wb-theme-modern .wb-grp-title{color:#475569;font-weight:600}
.wb-theme-modern .wb-pnl{box-shadow:inset 0 0 0 1px #e2e8f0;border-radius:12px}
.wb-theme-modern .wb-pnl.no-border{box-shadow:none}
.wb-theme-modern .wb-tabhead button{border:0;background:transparent;color:#64748b;border-radius:6px 6px 0 0;font-weight:500}
.wb-theme-modern .wb-tabhead button:hover{color:#0f172a;background:#f8fafc}
.wb-theme-modern .wb-tabhead button[aria-selected="true"]{color:#0f172a;background:transparent;box-shadow:inset 0 -2px 0 #2563eb}
.wb-theme-modern .wb-tabpage{box-shadow:inset 0 0 0 1px #e2e8f0;background:#fff;border-radius:0 12px 12px 12px}
.wb-theme-modern .wb-menu{background:#fff;border-bottom:1px solid #eef2f6}
.wb-theme-modern .wb-menu-top{border-radius:6px;margin:2px 0}
.wb-theme-modern .wb-menu-drop{border-radius:10px;border-color:#e2e8f0;padding:4px;box-shadow:0 12px 32px rgba(15,23,42,.12)}
.wb-theme-modern .wb-menu-drop button{border-radius:6px}
.wb-theme-modern .wb-status{background:#f8fafc;border-top:1px solid #eef2f6;color:#64748b}
.wb-theme-modern .wb-chart{border-color:#e2e8f0;border-radius:12px}
.wb-theme-modern .wb-mb{border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;box-shadow:0 24px 48px rgba(15,23,42,.18);font:14px Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0f172a}
.wb-theme-modern .wb-mb-title{font-weight:600;border-bottom-color:#eef2f6}
.wb-theme-modern .wb-mb-buttons{background:#f8fafc}
.wb-theme-modern .wb-msg{background:#ecfdf5;border-color:#a7f3d0;color:#065f46;border-radius:8px}
.wb-theme-modern .wb-tag-table th{background:#f8fafc}.wb-theme-modern .wb-tag-table th,.wb-theme-modern .wb-tag-table td{border-color:#e2e8f0}
.wb-theme-modern .wb-tag-input,.wb-theme-modern .wb-tag-textarea,.wb-theme-modern .wb-tag-select{border:1px solid #cbd5e1;border-radius:8px}
.wb-theme-modern .wb-tag-button{background:#2563eb;color:#fff;border:0;border-radius:8px;font-weight:600}
.wb-theme-modern .wb-client .wb-popup.wb-popup,.wb-theme-modern .wb-pagepop-box{border-radius:14px}
.wb-theme-modern.wb-site{--s-bg:#fff;--s-soft:#f8fafc;--s-fg:#0f172a;--s-mute:#64748b;--s-line:#e2e8f0;--s-acc:#2563eb;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
/* Hidden when the page opens (Visible off); .visible = true shows it again */
.wb-hide,.wb-client .wb-hide.wb-hide{display:none!important}
/* Pop-up panels: in the middle of the screen, the page dimmed behind */
.wb-client .wb-popup.wb-popup{position:fixed!important;left:0!important;top:0!important;right:0!important;bottom:0!important;margin:auto!important;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);overflow:auto;z-index:1001!important;background-color:#fff;border-radius:8px;box-shadow:0 16px 48px rgba(0,0,0,.28)}
.wb-theme-dark .wb-client .wb-popup.wb-popup{background-color:#2b2b2b}
.wb-client .wb-popup-bg.wb-popup-bg{position:fixed!important;left:0!important;top:0!important;width:100vw!important;height:100vh!important;min-height:0!important;margin:0!important;z-index:1000!important;background:rgba(0,0,0,.42);border:0}
.wb-popup-x{position:absolute;top:4px;right:4px;z-index:5;width:30px;height:30px;padding:0;border:0;border-radius:6px;background:transparent;color:inherit;font-size:15px;line-height:30px;cursor:pointer;opacity:.7}
.wb-popup-x:hover{opacity:1;background:rgba(127,127,127,.18)}.wb-popup-x:focus-visible{outline:2px solid #0078d7;opacity:1}
body.wb-popup-open{overflow:hidden}
/* Open a page as a pop-up: the other page in a box over this one */
.wb-pagepop-bg{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:1002;background:rgba(0,0,0,.42);display:flex;align-items:center;justify-content:center}
.wb-pagepop-box{position:relative;background:#fff;border-radius:8px;box-shadow:0 16px 48px rgba(0,0,0,.28);overflow:hidden;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px)}
.wb-theme-dark .wb-pagepop-box{background:#2b2b2b}
.wb-pagepop-box iframe{display:block;border:0;width:min(720px,calc(100vw - 24px));height:120px;max-height:calc(100vh - 24px);background:transparent}
.wb-pagepop-box .wb-popup-x{z-index:6}
.wb-pagepop-box.wb-loading iframe{opacity:0}
/* The page inside such a pop-up: no menu bar, no outside space, no scaling */
html.wb-in-pagepop,html.wb-in-pagepop body{height:auto!important;min-height:0!important;overflow:auto!important}
html.wb-in-pagepop body{margin:0!important}
html.wb-in-pagepop .wb-site-head,html.wb-in-pagepop .wb-site-foot{display:none!important}
html.wb-in-pagepop .wb-site-main{padding:0!important;min-height:0!important;max-width:none!important}
html.wb-in-pagepop .wb-form{margin:0 auto!important;zoom:1!important;box-shadow:none!important}
html.wb-in-pagein,html.wb-in-pagein body{overflow:hidden!important}
html.wb-in-pagepop,html.wb-in-pagepop body,html.wb-in-pagepop .wb-page,html.wb-in-pagepop .wb-site-main{background:transparent!important}
html.wb-in-pagepop .wb-form,html.wb-in-pagepop .wb-client{border-radius:0!important}
/* Show a page inside a panel or div: it is shrunk or grown to fit the box */
.wb-pagein{position:absolute;top:0;left:0;border:0;transform-origin:0 0;z-index:5;visibility:hidden;background:transparent}
.wb-has-page{overflow:hidden}
.wb-has-page::after{content:"";position:absolute;left:0;top:0;right:0;bottom:0;box-shadow:inherit;border-radius:inherit;pointer-events:none;z-index:6}
@media (max-width:600px){.wb-client .wb-has-page.wb-has-page{position:relative!important;left:auto!important;top:auto!important;height:var(--wb-page-h,auto)!important;min-height:60px!important}}
@media (max-width:600px){.wb-client .wb-popup.wb-popup{width:calc(100vw - 24px)!important;height:fit-content!important;max-height:calc(100vh - 24px);padding:44px 16px 16px;box-sizing:border-box}}
/* Short notices, like Saved. */
.wb-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2000;padding:10px 18px;border-radius:8px;background:#1f1f1f;color:#fff;font:14px "Segoe UI",system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25);transition:opacity .3s}
@media print{.wb-popup-bg,.wb-toast,.wb-grid-pager,.wb-grid-find{display:none!important}}
`;
  }

  function fontCss(c, formFont) {
    const p = c.props;
    const out = [];
    if (p.font && p.font !== formFont) out.push('font-family:"' + p.font.replace(/"/g, '') + '",sans-serif');
    if (p.fontSize && +p.fontSize !== 9) out.push('font-size:' + (+p.fontSize) + 'pt');
    if (p.bold) out.push('font-weight:bold');
    if (p.italic) out.push('font-style:italic');
    if (p.foreColor) out.push('color:' + p.foreColor);
    if (p.backColor) out.push('background-color:' + p.backColor);
    if (+p.radius > 0) out.push('border-radius:' + Math.round(+p.radius) + 'px');
    if (p.opacity != null && +p.opacity < 100) out.push('opacity:' + (Math.round(+p.opacity) / 100));
    if (c.type === 'Label' && p.textAlign && p.textAlign !== 'left') out.push('justify-content:' + (p.textAlign === 'center' ? 'center' : 'flex-end'));
    return out;
  }

  /* Phone order: controls on the same line (a label and its box) stay together, left to right.
     Containers sort by their top edge so they come before what is inside them. */
  /* Your own phone order (editor > Phone view) comes first; controls you did not order follow in the automatic order */
  function phoneOrder(list) {
    const auto = autoPhoneOrder(list);
    const set = (c) => Number.isFinite(c.phoneIdx);
    if (!list.some(set)) return auto;
    return auto.filter(set).sort((a, b) => a.phoneIdx - b.phoneIdx).concat(auto.filter((c) => !set(c)));
  }
  function autoPhoneOrder(list) {
    const key = (c) => (C.TYPES[c.type].container ? c.y : c.y + c.h / 2);
    const byKey = list.slice().sort((a, b) => key(a) - key(b));
    const rows = [];
    byKey.forEach((c) => {
      const k = key(c);
      const row = rows[rows.length - 1];
      if (row && !C.TYPES[c.type].container && !row.container && Math.abs(k - row.k) <= 12) row.items.push(c);
      else rows.push({ k, items: [c], container: !!C.TYPES[c.type].container });
    });
    return rows.reduce((out, r) => out.concat(r.items.sort((a, b) => a.x - b.x)), []);
  }

  /* Rounded form corners: round the frame, the title bar's top and the client's bottom (no overflow:hidden, so nothing gets cut) */
  function formRadiusCss(f, sel) {
    const r = Math.round(+f.radius || 0);
    if (r <= 0) return [];
    const top = f.showTitleBar === false;
    return [
      sel + '{border-radius:' + r + 'px}',
      sel + ' .wb-titlebar{border-radius:' + r + 'px ' + r + 'px 0 0}',
      sel + ' .wb-client{border-radius:' + (top ? r + 'px ' + r + 'px ' : '0 0 ') + r + 'px ' + r + 'px}'
    ];
  }

  /* ---------- per-form CSS ---------- */
  /* Icon on a control (Properties > Icon): a picture before, after or on top of the text, or as the background */
  function iconCss(c, url) {
    const p = c.props;
    if (!url) return [];
    const z = Math.max(8, Math.min(256, Math.round(+p.iconSize || 16)));
    const out = ['background-image:url("' + String(url).replace(/["\\\n\r]/g, '') + '")', 'background-repeat:no-repeat'];
    const pos = p.iconPos || 'before';
    if (pos === 'background') return out.concat(['background-size:cover', 'background-position:center']);
    out.push('background-size:' + z + 'px ' + z + 'px');
    if (pos === 'after') return out.concat(['background-position:right 6px center', 'padding-right:' + (z + 12) + 'px']);
    if (pos === 'top') return out.concat(['background-position:center 4px', 'padding-top:' + (z + 8) + 'px']);
    return out.concat(['background-position:left 6px center', 'padding-left:' + (z + 12) + 'px']);
  }
  /* Where a project image is: prefix null = inside the page (preview), otherwise a path to images/ */
  function imageUrl(p, name, prefix) {
    const img = (p && p.images || []).find((i) => i.name === name);
    if (!img) return '';
    return prefix == null ? img.dataUrl : prefix + 'images/' + img.name;
  }

  function formCss(f, p, imgPrefix) {
    const L = window.WBLayout;
    const sel = '#' + f.name;
    const bg = f.backColor || '';
    const lines = [
      '/* ' + f.name + '.css - made by WebBasic */',
      '/* ===== GENERATED: rewritten by WebBasic on every save. Positions and styles from the designer. ===== */',
      sel + '{width:' + f.width + 'px;' + (f.font && f.font !== 'Segoe UI' ? 'font-family:"' + f.font + '",sans-serif;' : '') + (f.fontSize && +f.fontSize !== 9 ? 'font-size:' + f.fontSize + 'pt;' : '') + (f.opacity && +f.opacity < 100 ? 'opacity:' + (f.opacity / 100) + ';' : '') + (bg ? '--wb-bg:' + bg + ';' : '') + '}',
      sel + ' .wb-client{height:' + f.height + 'px;' + (bg ? 'background-color:' + bg + ';' : '') + '}'
    ].concat(formRadiusCss(f, sel));
    /* Properties > Page background / text color: this page's whole window (wins over Settings) */
    const pv = [];
    const pbg = cssColor(f.pageBg), pfg = cssColor(f.pageFg);
    if (pbg) pv.push('--s-bg:' + pbg, 'background-color:' + pbg);
    if (pfg) pv.push('--s-fg:' + pfg, 'color:' + pfg);
    if (pv.length) lines.push('body.wb-page,body.wb-page.wb-site{' + pv.join(';') + '}');
    lines.push('/* Design size: kept while the page scales to the window (Settings > Scale pages) */', sel + '{--wb-dw:' + f.width + 'px;--wb-dh:' + f.height + 'px}');
    if (f.fillWindow) {
      lines.push('/* Fills the browser window; the designer size is the smallest it gets */');
      lines.push(sel + '{min-width:' + f.width + 'px}', sel + ' .wb-client{min-height:' + f.height + 'px}');
    }
    const groups = {};
    visualControls(f).forEach((c) => { const k = (c.parent || '') + '|' + (c.page == null ? '' : c.page); (groups[k] = groups[k] || []).push(c); });
    Object.keys(groups).forEach((k) => groups[k].forEach((c, i) => {
      const s = L.rectCss(f, c).concat(['z-index:' + (i + 1)], fontCss(c, f.font), c.props.icon && p ? iconCss(c, imageUrl(p, c.props.icon, imgPrefix)) : []);
      if (L.isContainer(c) && c.props.backColor) s.push('--wb-bg:' + c.props.backColor);
      lines.push(sel + ' #' + c.name + '{' + s.join(';') + '}');
      /* Button hover colors (Properties > Hover BackColor / Hover ForeColor) */
      const hb = cssColor(c.props.hoverBackColor), hf = cssColor(c.props.hoverForeColor);
      if (hb || hf) {
        lines[lines.length - 1] = lines[lines.length - 1].replace(/}$/, ';transition:background-color .15s,color .15s,border-color .15s}');
        lines.push(sel + ' #' + c.name + ':hover:not([disabled]){' + (hb ? 'background-color:' + hb + ';' + (c.type === 'Button' || c.type === 'Tag_button' ? 'border-color:' + hb + ';' : '') : '') + (hf ? 'color:' + hf + ';' : '') + '}');
      }
    }));
    lines.push('', '/* Phone: controls stack top to bottom, left to right */', '@media (max-width:600px){');
    if (f.fillWindow) lines.push('  ' + sel + '{min-width:0}', '  ' + sel + ' .wb-client{min-height:0}');
    Object.keys(groups).forEach((k) => phoneOrder(groups[k]).forEach((c, i) => lines.push('  ' + sel + ' #' + c.name + '{order:' + (i + 1) + '}')));
    lines.push('}', '', '/* ===== YOUR CSS: kept exactly as you write it ===== */', f.customCss || '');
    return lines.join('\n') + '\n';
  }

  function bodyControls(f, p, opts) {
    const L = window.WBLayout;
    const one = (c, pad) => {
      const o = Object.assign({ images: opts.images }, opts.ctlOpts || {}, opts.gridPhp && c.type === 'DataGridView' ? { gridPhp: opts.gridPhp[c.name] } : {});
      if (C.TYPES[c.type].tabs) o.pages = (c.props.tabs || ['']).map((_, i) => '\n' + level(c.id, i, pad + '  ') + '\n' + pad);
      else if (C.TYPES[c.type].container) { const inner = level(c.id, null, pad + '  '); o.inner = inner ? '\n' + inner + '\n' + pad : ''; }
      return pad + C.html(c, o);
    };
    const level = (pid, page, pad) => L.children(f, pid, page).map((c) => one(c, pad)).join('\n');
    return level(null, null, '    ');
  }

  function titleBar(f, p) {
    if (siteOn(p)) return f.showTitleBar === false || isStart(p, f) ? '' : '  <div class="wb-site-title">' + esc(f.title || f.name) + '</div>\n';
    return f.showTitleBar === false ? '' : '  <div class="wb-titlebar"><span>' + esc(f.title || f.name) + '</span><i aria-hidden="true">&#8211;</i><i aria-hidden="true">&#9633;</i><i aria-hidden="true">&#10005;</i></div>\n';
  }

  function imageMap(p, prefix) {
    const m = {};
    (p.images || []).forEach((img) => { m[img.name] = prefix == null ? img.dataUrl : prefix + 'images/' + img.name; });
    return m;
  }

  /* ---------- website look: a header with a menu of every page, and a footer ---------- */
  /* Website colors from Settings (empty = the theme's own) */
  function siteColorsCss(p) {
    const v = [];
    if (HEX.test(p.siteBg || '')) v.push('--s-bg:' + p.siteBg);
    if (HEX.test(p.siteFg || '')) v.push('--s-fg:' + p.siteFg);
    return v.length ? '\n/* Website colors (Settings) */\nbody.wb-page.wb-site{' + v.join(';') + '}\n' : '';
  }
  /* ---------- brand color and font (Settings): buttons, links, lists, tabs and focus use them ---------- */
  const WEB_FONTS = ['Inter', 'Roboto', 'Open Sans', 'Lato', 'Poppins', 'Montserrat', 'Nunito', 'Merriweather'];
  const SAFE_FONTS = ['Segoe UI', 'Arial', 'Verdana', 'Tahoma', 'Georgia', 'Times New Roman', 'Trebuchet MS'];
  const SITE_FONTS = [''].concat(SAFE_FONTS.slice(1), WEB_FONTS);
  function fontLink(p) {
    const fnt = p && p.siteFont;
    if (WEB_FONTS.indexOf(fnt) < 0) return '';
    return '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=' + fnt.replace(/ /g, '+') + ':ital,wght@0,400;0,600;0,700;1,400&display=swap">\n';
  }
  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mixHex(h, to, k) { const a = hexRgb(h), b = hexRgb(to); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join(''); }
  /* scope: body.wb-page on the website; the design area passes its own */
  function brandCss(p, scope) {
    scope = scope || 'body.wb-page';
    const out = [];
    const b = HEX.test(p.brandColor || '') ? p.brandColor : '';
    const fnt = SITE_FONTS.indexOf(p.siteFont) > 0 ? p.siteFont : '';
    if (fnt) out.push(scope + ',' + scope + ' .wb-form{font-family:"' + fnt + '",system-ui,sans-serif}');
    if (b) {
      const rgb = hexRgb(b), lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
      const on = lum > 0.6 ? '#1b1b1b' : '#ffffff', dark = mixHex(b, '#000000', 0.14), tint = 'rgba(' + rgb.join(',') + ',.16)';
      const S = (sel) => sel.split(',').map((x) => scope + ' ' + x.trim()).join(',');
      out.push(
        scope + '{--wb-brand:' + b + ';--s-acc:' + b + '}',
        S('.wb-btn') + '{background-color:' + b + ';border-color:' + b + ';color:' + on + '}',
        S('.wb-btn:hover:not([disabled])') + '{background-color:' + dark + ';border-color:' + dark + '}',
        S('.wb-btn:focus-visible') + '{outline:2px solid ' + b + ';outline-offset:2px;box-shadow:none}',
        S('.wb-link,.wb-site-nav a[aria-current],.wb-tag-a') + '{color:' + b + '}',
        S('.wb-txt:focus,.wb-cbo:focus,.wb-lst:focus,.wb-date:focus,.wb-num:focus,.wb-grid-find:focus') + '{border-color:' + b + ';box-shadow:0 0 0 1px ' + b + '}',
        S('.wb-chk input,.wb-rdo input,.wb-prog,progress') + '{accent-color:' + b + '}',
        S('.wb-grid tr.wb-sel td') + '{background:' + tint + '}',
        S('.wb-grid-pager button[aria-current]') + '{background:' + b + ';border-color:' + b + ';color:' + on + '}',
        S('.wb-tabhead [aria-selected="true"]') + '{box-shadow:inset 0 -2px 0 ' + b + '}',
        S('.wb-popup,.wb-pagepop-box') + '{border-top:4px solid ' + b + '}',
        S('.wb-gal-dots button[aria-current]') + '{background:' + b + '}'
      );
    }
    return out.length ? '\n/* Brand color and font (Settings) */\n' + out.join('\n') + '\n' : '';
  }
  /* The page index.html opens, when one is chosen in Settings (kept by id, so renaming the page keeps it) */
  function startForm(p) { return (p.startPage && p.forms.find((f) => f.id === p.startPage)) || null; }
  function menuForms(p) { const login = auth(p).loginForm; return p.forms.filter((f) => f.name !== login); }
  /* The start page shows only your own content: no menu bar, heading or footer */
  function isStart(p, f) { const s = startForm(p); return !!(s && f && s.id === f.id); }
  function siteHead(p, f, r, ext, home) {
    if (!siteOn(p)) return '';
    /* No menu bar unless Settings > Show a menu bar is on (and never on the start page, Preview or Run) */
    if (p.menuBar !== true || isStart(p, f) || p.siteMenu === false) return '<div class="wb-site-main wb-site-start">\n';
    const fdir = home ? folder(p) : '';
    const login = auth(p).loginForm;
    const links = menuForms(p).map((x) => '<a href="' + esc(fdir + x.name + ext) + '"' + (f && x.name === f.name ? ' aria-current="page"' : '') + '>' + esc(x.title || x.name) + '</a>').join('');
    const signIn = authOn(p) && p.forms.some((x) => x.name === login) ? '<a class="wb-site-signin" href="' + esc(fdir + login + ext) + '"' + (f && f.name === login ? ' aria-current="page"' : '') + '>Sign in</a>' : '';
    return '<div class="wb-site-head"><div class="wb-site-bar"><a class="wb-site-brand" href="' + r + 'index.html">' + esc(p.name) + '</a><div class="wb-site-nav" role="navigation" aria-label="Pages">' + links + signIn + '</div></div></div>\n<div class="wb-site-main">\n';
  }
  /* Closes the page area. No footer: the website pages end with your own content. */
  function siteFoot(p) {
    return siteOn(p) ? '</div>\n' : '';
  }

  /* ---------- per-form HTML (JS + API mode) ---------- */
  function formHtml(f, p) {
    const r = rel(p);
    const prov = p.db && p.db.provider;
    const cdn = cdnFor(p, prov);
    return `<!DOCTYPE html>
<html lang="${langOf(f)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(f.title || f.name)}</title>
${headExtras(f)}${fontLink(p)}<link rel="stylesheet" href="${r}common.css">
<link rel="stylesheet" href="${esc(f.name)}.css">
${cdn}${headScripts(f)}<script src="${r}config/config.js"></script>
<script src="${r}common.js" defer></script>
<script src="${esc(f.name)}.js" defer></script>
</head>
<body class="${bodyClass(f, p)}">
${siteHead(p, f, r, '.html')}<!-- ===== YOUR HTML (top): kept exactly as you write it ===== -->
${f.customHtml || ''}
<!-- ===== GENERATED: rewritten by WebBasic on every save ===== -->
<div id="${esc(f.name)}" class="${formClass(f)}">
${titleBar(f, p)}  <div class="wb-client">
${bodyControls(f, p, { images: imageMap(p, r) })}
  </div>
</div>
${siteFoot(p)}</body>
</html>
`;
  }

  /* ---------- per-form JS ---------- */
  function formJs(f) {
    const vis = sortedControls(f);
    const decl = vis.map((c) => C.TYPES[c.type].nonVisual
      ? '  var ' + c.name + ' = Form.timer(\'' + c.name + '\', ' + (+c.props.interval || 1000) + ', ' + (!!c.props.enabledAtStart) + ');'
      : '  var ' + c.name + ' = Form.ctl(\'' + c.name + '\');').join('\n');
    const wiring = [];
    vis.forEach((c) => {
      Object.keys(c.events || {}).forEach((ev) => {
        const h = c.events[ev];
        if (!h || !IDENT.test(h)) return;
        wiring.push('  WB.wire(' + c.name + ', \'' + ev + '\', typeof ' + h + ' === \'function\' ? ' + h + ' : null, \'' + (C.DOM_EVENT[ev] || ev.toLowerCase()) + '\');');
      });
    });
    const lists = vis.some((c) => /^\w+\.\w+$/.test(String(c.props.listSource || '').trim()));
    const loads = vis.filter((c) => (c.type === 'DataGridView' || c.type === 'Chart' || (c.type === 'Gallery' && /^\w+\.\w+$/.test(c.props.dataField || ''))) && c.props.autoLoad && c.props.dataField && IDENT.test(c.props.dataField.split('.')[0]) && !(c.type === 'DataGridView' && c.props.masterControl))
      .map((c) => '    ' + c.name + '.dataSource = await data.list(\'' + c.props.dataField.split('.')[0] + '\');');
    const loadH = (f.events && f.events.Load && IDENT.test(f.events.Load)) ? f.events.Load : null;
    const ready = [];
    /* Warn when leaving with unsaved changes (page Properties) */
    const watch = f.warnUnsaved !== false && vis.some((c) => c.type !== 'DataGridView' && c.type !== 'Chart' && c.type !== 'Gallery' && /^\w+\.\w+$/.test(String(c.props.dataField || '')));
    if (watch) ready.push('  Form.watchChanges(true);');
    if (loads.length || loadH || f.requireSignIn || lists) {
      ready.push('  WB.ready(async function () {');
      if (f.requireSignIn) {
        const roles = String(f.roles || '').split(',').map((r) => r.trim()).filter((r) => /^[\w-]+$/.test(r));
        ready.push('    if (!(await auth.require(' + JSON.stringify(roles) + '))) return;');
        ready.push('    Form.el.classList.remove(\'wb-locked\');');
      }
      if (lists) ready.push('    await Form.loadLists();');
      loads.forEach((l) => ready.push(l));
      if (loadH) ready.push('    if (typeof ' + loadH + ' === \'function\') await ' + loadH + '(Form, {});');
      ready.push('  });');
    }
    return `/* ${f.name}.js - made by WebBasic */
/* ===== GENERATED: rewritten by WebBasic on every save ===== */
(function () {
  'use strict';
  var Form = WB.form('${f.name}');
${decl}

  /* ===== YOUR CODE: kept exactly as you write it ===== */
${indent(f.code || '', '  ')}

  /* ===== EVENT WIRING (generated) ===== */
${wiring.join('\n')}
${ready.join('\n')}
})();
`;
  }
  function indent(s, pad) { return s.split('\n').map((l) => (l.trim() ? pad + l : l)).join('\n'); }

  /* ---------- native PHP page ---------- */
  function formPhp(f, p) {
    const r = rel(p);
    const binds = f.controls.filter((c) => c.type !== 'DataGridView' && /^[A-Za-z_]\w*\.[A-Za-z_]\w*$/.test(c.props.dataField || ''));
    const table = binds.length ? binds[0].props.dataField.split('.')[0] : '';
    const cols = []; const bools = [];
    binds.filter((c) => c.props.dataField.split('.')[0] === table).forEach((c) => {
      const col = c.props.dataField.split('.')[1];
      if (col === 'id') return;
      if (cols.indexOf(col) < 0) cols.push(col);
      if (c.type === 'CheckBox' && bools.indexOf(col) < 0) bools.push(col);
    });
    const grids = f.controls.filter((c) => c.type === 'DataGridView' && IDENT.test((c.props.dataField || '').split('.')[0] || ''));
    const gridPhp = {};
    grids.forEach((g) => {
      const gc = C.gridColumns(g.props.columns);
      const cell = (x) => x.kind === 'button' ? '<td class="wb-col-button"></td>' : x.kind === 'checkbox' ? '<td class="wb-col-checkbox"><?= !empty($r[\'' + x.field + '\']) ? \'&#10003;\' : \'\' ?></td>' : '<td><?= h($r[\'' + x.field + '\'] ?? \'\') ?></td>';
      gridPhp[g.name] = '<?php foreach ($grid_' + g.name + ' as $r): ?><tr onclick="location.href=\'?id=<?= (int)($r[\'id\'] ?? 0) ?>\'">' + gc.map(cell).join('') + '</tr><?php endforeach; ?>';
    });
    const q = (s) => '`' + s + '`';
    const php = [];
    php.push('<?php');
    php.push('/* ' + f.name + '.php - made by WebBasic (native PHP mode). Runs on XAMPP or any PHP host. */');
    php.push('/* ===== GENERATED: rewritten by WebBasic on every save ===== */');
    php.push("require __DIR__ . '/" + r + "api/db.php';");
    php.push('session_start();');
    if (f.requireSignIn) {
      const roles = String(f.roles || '').split(',').map((x) => x.trim()).filter((x) => /^[\w-]+$/.test(x));
      php.push("if (empty($_SESSION['user'])) { header('Location: " + auth(p).loginForm + ".php?next=" + f.name + "'); exit; }");
      if (roles.length) php.push("if (!in_array($_SESSION['user']['role'] ?? '', [" + roles.map((x) => "'" + x + "'").join(', ') + "], true)) { http_response_code(403); exit('You do not have access to this page.'); }");
    }
    php.push("if (empty($_SESSION['csrf'])) { $_SESSION['csrf'] = bin2hex(random_bytes(16)); }");
    php.push("function h($v) { return htmlspecialchars((string)$v, ENT_QUOTES, 'UTF-8'); }");
    php.push("$msg = '';");
    php.push('$row = [];');
    if (table && cols.length) {
      php.push("$cols = ['" + cols.join("', '") + "'];");
      php.push("$boolCols = [" + bools.map((b) => "'" + b + "'").join(', ') + '];');
      php.push("if ($_SERVER['REQUEST_METHOD'] === 'POST') {");
      php.push("  if (!hash_equals($_SESSION['csrf'], $_POST['csrf'] ?? '')) { http_response_code(400); exit('Invalid request. Reload the page and try again.'); }");
      php.push('  $vals = [];');
      php.push("  foreach ($cols as $c) { $vals[$c] = in_array($c, $boolCols, true) ? (isset($_POST[$c]) ? 1 : 0) : ($_POST[$c] ?? null); }");
      php.push("  $id = (isset($_POST['id']) && $_POST['id'] !== '') ? (int)$_POST['id'] : null;");
      php.push('  try {');
      php.push('    if ($id) {');
      php.push("      $set = implode(', ', array_map(fn($c) => \"`$c` = ?\", $cols));");
      php.push("      $st = $pdo->prepare(\"UPDATE " + q(table) + " SET $set WHERE id = ?\");");
      php.push('      $st->execute([...array_values($vals), $id]);');
      php.push('    } else {');
      php.push("      $st = $pdo->prepare('INSERT INTO " + q(table) + ' (' + cols.map(q).join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ")');");
      php.push('      $st->execute(array_values($vals));');
      php.push('      $id = (int)$pdo->lastInsertId();');
      php.push('    }');
      php.push("    $msg = 'Saved.';");
      php.push("    $row = $vals + ['id' => $id];");
      php.push('  } catch (PDOException $e) {');
      php.push("    $msg = 'Could not save. Check the database table and .env.';");
      php.push('    $row = $vals;');
      php.push('  }');
      php.push("} elseif (isset($_GET['id'])) {");
      php.push("  $st = $pdo->prepare('SELECT * FROM " + q(table) + " WHERE id = ?');");
      php.push("  $st->execute([(int)$_GET['id']]);");
      php.push('  $row = $st->fetch() ?: [];');
      php.push('}');
    }
    grids.forEach((g) => {
      const t = g.props.dataField.split('.')[0];
      php.push('$grid_' + g.name + " = $pdo->query('SELECT * FROM " + q(t) + " ORDER BY id DESC LIMIT 200')->fetchAll();");
    });
    php.push('');
    php.push('/* ===== YOUR PHP: kept exactly as you write it ===== */');
    php.push(f.phpCode || '');
    php.push('?>');
    const head = `<!DOCTYPE html>
<html lang="${langOf(f)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(f.title || f.name)}</title>
${headExtras(f)}${fontLink(p)}<link rel="stylesheet" href="${r}common.css">
<link rel="stylesheet" href="${esc(f.name)}.css">
${headScripts(f)}<script>window.WB_CONFIG = { provider: 'php', apiBase: '${r}api', ext: '.php', loginForm: '${auth(p).loginForm}' };</script>
<script src="${r}common.js" defer></script>
<script src="${esc(f.name)}.js" defer></script>
</head>
<body class="${bodyClass(f, p)}">
${siteHead(p, f, r, '.php')}<!-- ===== YOUR HTML (top) ===== -->
${f.customHtml || ''}
<div id="${esc(f.name)}" class="${formClass(f)}">
<form class="wb-post" method="post" action="">
  <input type="hidden" name="csrf" value="<?= h($_SESSION['csrf']) ?>">
  <input type="hidden" name="id" value="<?= h($row['id'] ?? '') ?>">
${titleBar(f, p)}  <div class="wb-client">
${bodyControls(f, p, { images: imageMap(p, r), ctlOpts: { native: true }, gridPhp })}
<?php if ($msg): ?>    <div class="wb-msg" role="status"><?= h($msg) ?></div>
<?php endif; ?>  </div>
</form>
</div>
${siteFoot(p)}</body>
</html>
`;
    return php.join('\n') + '\n' + head;
  }

  /* ---------- database / config files ---------- */
  function configJs(p) {
    const d = p.db || {};
    const r = rel(p);
    let cfg;
    if (d.provider === 'supabase') cfg = { provider: 'supabase', supabaseUrl: d.supabaseUrl || 'https://YOUR-PROJECT.supabase.co', supabaseKey: d.supabaseKey || 'YOUR-PUBLISHABLE-KEY' };
    else if (d.provider === 'firebase') cfg = { provider: 'firebase', firebase: Object.assign({ apiKey: 'YOUR-API-KEY', authDomain: 'your-app.firebaseapp.com', projectId: 'your-app', storageBucket: 'your-app.appspot.com', appId: 'YOUR-APP-ID' }, d.firebase || {}) };
    else if (isPhpDb(p)) cfg = { provider: 'php', apiBase: r + 'api' };
    else cfg = { provider: 'local' };
    cfg.ext = nativeMode(p) ? '.php' : '.html';
    cfg.loginForm = auth(p).loginForm;
    cfg.allowSignUp = !!auth(p).allowSignUp;
    if (p.currency) cfg.currency = p.currency;
    const note = d.provider === 'supabase'
      ? '/* Safe in the browser: the publishable (anon) key only works with Row Level Security turned on.\n   NEVER put the service_role key here. */\n'
      : d.provider === 'firebase'
        ? '/* Safe in the browser: Firestore security rules decide who can read and write (see firestore.rules). */\n'
        : isPhpDb(p) ? '/* The database password is NOT here. It lives in .env on the server and only PHP reads it. */\n'
          : '/* No database chosen: forms save into this browser only (handy for testing). */\n';
    return '/* config/config.js - made by WebBasic */\n' + note + 'window.WB_CONFIG = ' + JSON.stringify(cfg, null, 2) + ';\n';
  }

  function envFile(p, example) {
    const m = (p.db && p.db.mysql) || {};
    const xampp = p.db.provider === 'xampp';
    return [
      example ? '# .env.example - copy this file to .env and fill in your values. Safe to commit.' : '# .env - made by WebBasic. Keep this file on the server. It is in .gitignore so it never goes to GitHub.',
      'DB_HOST=' + (example ? 'localhost' : (m.host || (xampp ? 'localhost' : 'localhost'))),
      'DB_PORT=' + (m.port || '3306'),
      'DB_NAME=' + (example ? 'your_database' : (m.name || 'webbasic')),
      'DB_USER=' + (example ? 'your_user' : (m.user || (xampp ? 'root' : ''))),
      'DB_PASS=' + (example ? 'your_password' : ''),
      example ? '' : (xampp ? '# XAMPP default: user root with an empty password.' : '# Type the password above on your server.'),
      'APP_ENV=' + (xampp ? 'local' : 'production'),
      ''
    ].join('\n');
  }

  function dbPhp() {
    return `<?php
/* api/db.php - made by WebBasic. Connects to MySQL / MariaDB with the values in .env */
$envFile = __DIR__ . '/../.env';
if (!is_file($envFile)) {
  http_response_code(500);
  exit('WebBasic: the .env file is missing. Copy .env.example to .env and fill in your database settings.');
}
$env = parse_ini_file($envFile, false, INI_SCANNER_RAW) ?: [];
$dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
  $env['DB_HOST'] ?? 'localhost', $env['DB_PORT'] ?? '3306', $env['DB_NAME'] ?? '');
try {
  $pdo = new PDO($dsn, $env['DB_USER'] ?? 'root', $env['DB_PASS'] ?? '', [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
  ]);
} catch (PDOException $e) {
  http_response_code(500);
  exit('WebBasic: could not connect to the database. Check the values in .env and that MySQL is running.');
}
`;
  }

  function crudPhp(p) {
    const t = tables(p);
    const allowed = Object.keys(t).map((name) => "  '" + name + "' => [" + Object.keys(t[name].columns).map((c) => "'" + c + "'").join(', ') + '],').join('\n');
    return `<?php
/* api/crud.php - made by WebBasic. A small JSON API used by the forms (JS + API mode).
   Only the tables and columns listed below can be touched. Every query uses prepared statements. */
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/db.php';
${authOn(p) && auth(p).protectApi ? "session_start();\nif (empty($_SESSION['user'])) { http_response_code(401); echo json_encode(['ok' => false, 'error' => 'Please sign in first.']); exit; }\n" : ''}
$allowed = [
${allowed}
];

function out($data, $code = 200) { http_response_code($code); echo json_encode($data); exit; }

$table = $_GET['table'] ?? '';
if (!isset($allowed[$table])) out(['ok' => false, 'error' => 'Unknown table'], 400);
$cols = $allowed[$table];
$id = isset($_GET['id']) ? (int)$_GET['id'] : null;
$method = $_SERVER['REQUEST_METHOD'];
$in = json_decode(file_get_contents('php://input'), true) ?: [];
$vals = array_intersect_key($in, array_flip($cols));
foreach ($vals as $k => $v) { if (is_bool($v)) $vals[$k] = $v ? 1 : 0; }

try {
  if ($method === 'GET' && $id) {
    $st = $pdo->prepare("SELECT * FROM \`$table\` WHERE id = ?");
    $st->execute([$id]);
    out($st->fetch() ?: null);
  }
  if ($method === 'GET') {
    out($pdo->query("SELECT * FROM \`$table\` ORDER BY id DESC LIMIT 500")->fetchAll());
  }
  if ($method === 'POST') {
    if (!$vals) out(['ok' => false, 'error' => 'Nothing to save'], 400);
    $names = implode(', ', array_map(fn($c) => "\`$c\`", array_keys($vals)));
    $marks = implode(', ', array_fill(0, count($vals), '?'));
    $st = $pdo->prepare("INSERT INTO \`$table\` ($names) VALUES ($marks)");
    $st->execute(array_values($vals));
    out(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
  }
  if ($method === 'PUT' && $id) {
    if (!$vals) out(['ok' => false, 'error' => 'Nothing to save'], 400);
    $set = implode(', ', array_map(fn($c) => "\`$c\` = ?", array_keys($vals)));
    $st = $pdo->prepare("UPDATE \`$table\` SET $set WHERE id = ?");
    $st->execute([...array_values($vals), $id]);
    out(['ok' => true]);
  }
  if ($method === 'DELETE' && $id) {
    $st = $pdo->prepare("DELETE FROM \`$table\` WHERE id = ?");
    $st->execute([$id]);
    out(['ok' => true]);
  }
  out(['ok' => false, 'error' => 'Method not allowed'], 405);
} catch (PDOException $e) {
  out(['ok' => false, 'error' => 'Database error. Check that the table exists (see schema.sql).'], 500);
}
`;
  }

  function authPhp(p) {
    return `<?php
/* api/auth.php - made by WebBasic. Email + password sign-in with PHP sessions.
   The first account created becomes admin. Passwords are stored with password_hash(). */
header('Content-Type: application/json; charset=utf-8');
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
session_start();
require __DIR__ . '/db.php';
const ALLOW_SIGN_UP = ${auth(p).allowSignUp ? 'true' : 'false'};

function out($data, $code = 200) { http_response_code($code); echo json_encode($data); exit; }
$action = $_GET['action'] ?? '';
$in = json_decode(file_get_contents('php://input'), true) ?: [];

try {
  if ($action === 'me') out(['ok' => true, 'user' => $_SESSION['user'] ?? null]);
  if ($action === 'logout') { $_SESSION = []; session_destroy(); out(['ok' => true]); }
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(['ok' => false, 'error' => 'Use POST'], 405);
  $email = strtolower(trim((string)($in['email'] ?? '')));
  $pass = (string)($in['password'] ?? '');
  if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($pass) < 6) out(['ok' => false, 'error' => 'Type a valid email and a password of at least 6 characters.'], 400);
  if ($action === 'login') {
    $st = $pdo->prepare('SELECT id, email, password_hash, role FROM users WHERE email = ?');
    $st->execute([$email]);
    $u = $st->fetch();
    if (!$u || !password_verify($pass, $u['password_hash'])) { usleep(300000); out(['ok' => false, 'error' => 'Wrong email or password.'], 401); }
    session_regenerate_id(true);
    $_SESSION['user'] = ['id' => (int)$u['id'], 'email' => $u['email'], 'role' => $u['role']];
    out(['ok' => true, 'user' => $_SESSION['user']]);
  }
  if ($action === 'register') {
    $count = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($count > 0 && !ALLOW_SIGN_UP) out(['ok' => false, 'error' => 'Sign up is turned off. Ask an admin for an account.'], 403);
    $role = $count === 0 ? 'admin' : 'user';
    $st = $pdo->prepare('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)');
    $st->execute([$email, password_hash($pass, PASSWORD_DEFAULT), $role]);
    session_regenerate_id(true);
    $_SESSION['user'] = ['id' => (int)$pdo->lastInsertId(), 'email' => $email, 'role' => $role];
    out(['ok' => true, 'user' => $_SESSION['user']]);
  }
  out(['ok' => false, 'error' => 'Unknown action'], 400);
} catch (PDOException $e) {
  out(['ok' => false, 'error' => 'Database error. Check that the users table exists (see schema.sql).'], 500);
}
`;
  }

  function mysqlType(kind) { return kind === 'file' ? 'MEDIUMTEXT NULL' : kind === 'bool' ? 'TINYINT(1) NOT NULL DEFAULT 0' : kind === 'number' ? 'DECIMAL(12,2) NULL' : kind === 'date' ? 'DATE NULL' : kind === 'longtext' ? 'TEXT NULL' : 'VARCHAR(255) NULL'; }
  function pgType(kind) { return kind === 'bool' ? 'boolean not null default false' : kind === 'number' ? 'numeric' : kind === 'date' ? 'date' : 'text'; }

  function schemaMysql(p) {
    const t = tables(p);
    const names = Object.keys(t).filter((n) => n !== 'users' || !authOn(p));
    const users = authOn(p) || p.forms.some((f) => f.name === auth(p).loginForm)
      ? '\n-- Sign-in: the FIRST account created becomes admin. Others get the role "user" (change it here).\nCREATE TABLE IF NOT EXISTS `users` (\n  `id` INT AUTO_INCREMENT PRIMARY KEY,\n  `email` VARCHAR(190) NOT NULL UNIQUE,\n  `password_hash` VARCHAR(255) NOT NULL,\n  `role` VARCHAR(40) NOT NULL DEFAULT \'user\',\n  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n' : '';
    if (users && !names.length) return '-- schema.sql - made by WebBasic. Run it once in phpMyAdmin (XAMPP) or your MariaDB/MySQL client.' + users;
    if (!names.length) return '-- schema.sql - made by WebBasic\n-- No tables yet. Set DataField on a control (for example customers.name) and save again.\n';
    return '-- schema.sql - made by WebBasic. Run it once in phpMyAdmin (XAMPP) or your MariaDB/MySQL client.\n' + names.map((n) => {
      const cols = Object.keys(t[n].columns).map((c) => '  `' + c + '` ' + mysqlType(t[n].columns[c]) + ',');
      return 'CREATE TABLE IF NOT EXISTS `' + n + '` (\n  `id` INT AUTO_INCREMENT PRIMARY KEY,\n' + cols.join('\n') + (cols.length ? '\n' : '') + '  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n';
    }).join('\n') + users;
  }

  function schemaSupabase(p) {
    const t = tables(p);
    const names = Object.keys(t);
    if (!names.length) return '-- schema-supabase.sql - made by WebBasic\n-- No tables yet. Set DataField on a control (for example customers.name) and save again.\n';
    const roleNote = authOn(p) ? '-- Sign-in uses Supabase Auth (email + password). Give someone a role with:\n--   update auth.users set raw_app_meta_data = raw_app_meta_data || \'{"role":"admin"}\' where email = \'you@example.com\';\n' : '';
    return '-- schema-supabase.sql - made by WebBasic. Paste into Supabase > SQL Editor and run once.\n' + roleNote + '-- Row Level Security is turned ON. The sample policies below let anyone read and add rows:\n-- change them before real use (for example, only signed-in users).\n' + names.map((n) => {
      const cols = Object.keys(t[n].columns).map((c) => '  ' + c + ' ' + pgType(t[n].columns[c]) + ',');
      return 'create table if not exists public.' + n + ' (\n  id bigint generated always as identity primary key,\n' + cols.join('\n') + (cols.length ? '\n' : '') + '  created_at timestamptz default now()\n);\nalter table public.' + n + ' enable row level security;\n' +
        'create policy "' + n + ' read" on public.' + n + ' for select using (true);\n' +
        'create policy "' + n + ' insert" on public.' + n + ' for insert with check (true);\n';
    }).join('\n');
  }

  function firestoreRules(p) {
    const names = Object.keys(tables(p));
    return `rules_version = '2';
// firestore.rules - made by WebBasic. Paste into Firebase console > Firestore > Rules.
// These sample rules let signed-in users read and write the form collections. Adjust before real use.
service cloud.firestore {
  match /databases/{database}/documents {
${names.map((n) => '    match /' + n + '/{doc} {\n      allow read, write: if request.auth != null;\n    }').join('\n') || '    // No collections yet.'}
    // Roles: users/{uid} holds { role: "admin" }. Each person may read only their own.
    match /users/{uid} {
      allow read: if request.auth != null && request.auth.uid == uid;
    }
  }
}
`;
  }

  function htaccess() {
    return `# .htaccess - made by WebBasic (Apache / XAMPP)
# Never serve the .env file or the project file.
<FilesMatch "^(\\.env.*|webbasic\\.json|schema.*\\.sql)$">
  Require all denied
</FilesMatch>
Options -Indexes
`;
  }

  function gitignore() {
    return '# .gitignore - made by WebBasic\n.env\n.env.local\n*.log\n.DS_Store\nThumbs.db\n';
  }

  function projectIndex(p) {
    const ext = nativeMode(p) ? '.php' : '.html';
    const pwa = p.pwa ? '<link rel="manifest" href="manifest.webmanifest">\n<meta name="theme-color" content="#0067c0">\n' : '';
    const sw = p.pwa ? "<script>if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');</script>\n" : '';
    const start = startForm(p);
    if (start) {
      /* Start page chosen: index.html only opens that page */
      const url = esc(folder(p) + start.name + ext);
      return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.name)}</title>
${pwa}<meta http-equiv="refresh" content="0; url=${url}">
<script>location.replace(${JSON.stringify(folder(p) + start.name + ext).replace(/</g, '\\u003c')});</script>
</head>
<body>
<div><a href="${url}">${esc(start.title || start.name)}</a></div>
${sw}</body>
</html>
`;
    }
    if (siteOn(p)) {
      const t = themeClass(p);
      const list = menuForms(p);
      const desc = (f) => esc(String(f.metaDescription || '').replace(/\s+/g, ' ').trim());
      const cards = list.map((f) => '    <a class="wb-site-card" href="' + esc(folder(p) + f.name + ext) + '"><b>' + esc(f.title || f.name) + '</b>' + (f.metaDescription ? '<span>' + desc(f) + '</span>' : '') + '<i aria-hidden="true">Open &rarr;</i></a>').join('\n');
      const first = list[0];
      return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.name)}</title>
${pwa}${fontLink(p)}<link rel="stylesheet" href="common.css">
</head>
<body class="wb-page wb-site wb-home${p.pageScroll ? '' : ' wb-noscroll'}${t ? ' ' + t : ''}">
${siteHead(p, null, '', ext, true)}<div class="wb-site-hero">
  <div class="wb-site-hero-title">${esc(p.name)}</div>
  <div class="wb-site-hero-text">Welcome! Pick a page below to get started.</div>
${first ? '  <a class="wb-site-cta" href="' + esc(folder(p) + first.name + ext) + '">' + esc(first.title || first.name) + ' &rarr;</a>\n' : ''}</div>
<div class="wb-site-cards">
${cards}
</div>
${siteFoot(p)}<script>(function(){function fit(){var b=document.body;if(!b||!b.classList.contains('wb-noscroll'))return;b.classList.remove('wb-overflow');if(b.scrollHeight>b.clientHeight+1||b.scrollWidth>b.clientWidth+1)b.classList.add('wb-overflow');}addEventListener('resize',fit);addEventListener('load',fit);if(document.readyState!=='loading')fit();else document.addEventListener('DOMContentLoaded',fit);})();</script>
${sw}</body>
</html>
`;
    }
    const list = p.forms.map((f) => '    <li><a href="' + esc(folder(p) + f.name + ext) + '">' + esc(f.title || f.name) + '</a></li>').join('\n');
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.name)}</title>
${pwa}<style>
body{margin:0;font:16px/1.5 "Segoe UI",system-ui,sans-serif;background:#f3f3f3;color:#1b1b1b}
main{max-width:720px;margin:0 auto;padding:40px 20px}
h1{font-size:32px;margin:0 0 8px}
ul{list-style:none;padding:0;display:grid;gap:10px}
a{display:block;padding:14px 16px;background:#fff;border:1px solid #e0e0e0;border-radius:8px;color:#0067c0;text-decoration:none;font-weight:600}
a:hover{border-color:#0067c0}
p{color:#5f5f5f}
</style>
</head>
<body>
<main>
  <h1>${esc(p.name)}</h1>
  <p>Forms made with WebBasic.</p>
  <ul>
${list}
  </ul>
</main>
${sw}</body>
</html>
`;
  }

  function projectManifest(p) {
    return JSON.stringify({ name: p.name, short_name: p.name.slice(0, 12), start_url: './', display: 'standalone', background_color: '#f3f3f3', theme_color: '#0067c0' }, null, 2) + '\n';
  }

  function projectSw(p, outFiles) {
    const paths = outFiles.map((x) => x.path);
    const version = U.hash(outFiles.map((x) => x.path + ':' + x.content.length + ':' + U.hash(x.content.slice(0, 20000))).join('|'));
    const list = paths.filter((x) => !/\.php$|^api\/|^\.|\.sql$|webbasic\.json|firestore\.rules|README/.test(x));
    return `/* sw.js - made by WebBasic. Lets the pages open offline; online it always gets the newest version. */
const CACHE = 'wb-${version}';
const FILES = ${JSON.stringify(['./'].concat(list), null, 2)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
/* Newest version first, so a save shows at once; the saved copy only when offline */
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((res) => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./'))));
});
`;
  }

  function projectReadme(p) {
    const prov = (p.db && p.db.provider) || 'none';
    const dbHelp = {
      supabase: '1. In Supabase, open SQL Editor and run `schema-supabase.sql`.\n2. Put your project URL and publishable key in WebBasic (Data tab). They end up in `config/config.js`.\n3. Never use the service_role key in a form.',
      firebase: '1. In Firebase, create a Firestore database.\n2. Paste `firestore.rules` into Firestore > Rules.\n3. Put your Firebase web config in WebBasic (Data tab). It ends up in `config/config.js`.',
      mariadb: '1. Run `schema.sql` on your MariaDB/MySQL server.\n2. Copy `.env.example` to `.env` on the server and fill in the database values.\n3. Upload the whole folder to a PHP host. `.htaccess` keeps `.env` private.',
      xampp: '1. Copy this folder into `xampp/htdocs/`.\n2. Start Apache and MySQL in the XAMPP Control Panel.\n3. In phpMyAdmin, create the database named in `.env`, then run `schema.sql`.\n4. Open `http://localhost/<folder>/`.',
      none: 'No database chosen yet. Forms save into the browser only. Pick a database in WebBasic (Data tab) when you are ready.'
    }[prov] || '';
    return `# ${p.name}

Made with **WebBasic** - Make it simple and easy.

## Files

- \`${folder(p)}\` - one set of files per form (\`.html\`, \`.css\`, \`.js\`${nativeMode(p) ? ', \`.php\`' : ''})
- \`common.css\`, \`common.js\` - shared by every form
- \`config/config.js\` - database settings safe for the browser
- \`images/\` - pictures used by the forms
- \`webbasic.json\` - the WebBasic project file (open it again in WebBasic to keep designing)
${isPhpDb(p) ? '- `api/` - PHP files that talk to the database\n- `.env.example` - copy to `.env` on your server (never commit `.env`)\n- `schema.sql` - creates the tables\n' : ''}${prov === 'supabase' ? '- `schema-supabase.sql` - creates the tables in Supabase\n' : ''}${prov === 'firebase' ? '- `firestore.rules` - sample security rules\n' : ''}
## Database: ${prov}

${dbHelp}

## Publish

${isPhpDb(p) ? 'PHP files need a PHP server (XAMPP or a PHP host). GitHub Pages cannot run PHP.' : 'Turn on GitHub Pages (Settings > Pages > Deploy from branch) and open the link it gives you.'}
`;
  }

  /* ---------- all files of a project ---------- */
  function files(p, opts) {
    opts = opts || {};
    const out = [];
    const add = (path, content, encoding) => out.push({ path, content, encoding: encoding || 'utf-8' });
    const fdir = folder(p);
    const native = nativeMode(p);
    add('index.html', projectIndex(p));
    add('common.css', baseCss() + siteColorsCss(p) + brandCss(p) + (p.commonCss ? '\n/* ===== YOUR SHARED CSS ===== */\n' + p.commonCss + '\n' : ''));
    add('common.js', '/* common.js - made by WebBasic. The WebBasic runtime: controls, MessageBox, data, sign-in, reports. */\nwindow.WBChartSvg = ' + C.chartSvg.toString() + ';\n' + reportsJs(p) + '(' + WBRuntime.toString() + ')();\n' + (p.commonJs ? '\n/* ===== YOUR SHARED JS ===== */\n' + p.commonJs + '\n' : ''));
    add('config/config.js', configJs(p));
    p.forms.forEach((f) => {
      if (native) add(fdir + f.name + '.php', formPhp(f, p));
      else add(fdir + f.name + '.html', formHtml(f, p));
      add(fdir + f.name + '.css', formCss(f, p, rel(p)));
      add(fdir + f.name + '.js', formJs(f));
    });
    (p.images || []).forEach((img) => add('images/' + img.name, img.dataUrl.split(',')[1], 'base64'));
    if (isPhpDb(p)) {
      add('api/db.php', dbPhp());
      add('api/crud.php', crudPhp(p));
      if (authOn(p) || p.forms.some((f) => f.name === auth(p).loginForm)) add('api/auth.php', authPhp(p));
      add('.env.example', envFile(p, true));
      if (opts.includeEnv) add('.env', envFile(p, false));
      add('.htaccess', htaccess());
      add('schema.sql', schemaMysql(p));
    }
    if (p.db && p.db.provider === 'supabase') add('schema-supabase.sql', schemaSupabase(p));
    if (p.db && p.db.provider === 'firebase') add('firestore.rules', firestoreRules(p));
    add('.gitignore', gitignore());
    add('README.md', projectReadme(p));
    if (p.pwa) {
      add('manifest.webmanifest', projectManifest(p));
      add('sw.js', projectSw(p, out));
    }
    add('webbasic.json', JSON.stringify(projectFile(p), null, 2) + '\n');
    return out;
  }

  /* The saved project: images are kept as separate files, so only their names go in the JSON */
  function projectFile(p) {
    const c = U.clone(p);
    c.images = (c.images || []).map((i) => ({ name: i.name, bytes: i.bytes }));
    delete c.activity;
    delete c.sync;
    delete c.updatedAt;
    delete c.repo;
    delete c.xamppUrl;
    delete c.phoneUrl;
    return c;
  }

  /* ---------- live preview: one self-contained page ---------- */
  function previewDoc(f, p, opts) {
    opts = opts || {};
    p = Object.assign({}, p, { siteMenu: false }); /* Preview and Run: no website menu bar */
    const prov = p.db && p.db.provider;
    const live = opts.live && (prov === 'supabase' || prov === 'firebase');
    const extra = { ext: '.html', loginForm: auth(p).loginForm, allowSignUp: true, currency: p.currency || '' };
    const cfg = (live ? configJs(p) : 'window.WB_CONFIG = { provider: "local" };') +
      '\nwindow.WB_CONFIG = Object.assign(window.WB_CONFIG || {}, ' + JSON.stringify(extra) + ');' +
      '\nwindow.WB_PREVIEW = true; window.WB_PREVIEW_USER = ' + JSON.stringify(opts.user || null) + '; window.WB_ARGS = ' + JSON.stringify(opts.args || null) + ';' + (opts.popup ? ' window.WB_IN_POP = ' + JSON.stringify(String(opts.popup)) + ';' : '');
    const cdn = live ? cdnFor(p, prov) : '';
    const js = formJs(f).replace(/<\/script/gi, '<\\/script');
    return `<!DOCTYPE html><html lang="${langOf(f)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(f.title || f.name)}</title>${headExtras(f)}${headScripts(f)}
${fontLink(p)}<style>${baseCss()}${siteColorsCss(p)}${brandCss(p)}\n${p.commonCss || ''}\n${formCss(f, p, null)}</style>
${cdn}<script>${cfg}<\/script>
<script>window.WBChartSvg = ${C.chartSvg.toString()};\n${reportsJs(p).replace(/<\/script/gi, '<\\/script')}${'(' + WBRuntime.toString() + ')();'}\n${(p.commonJs || '').replace(/<\/script/gi, '<\\/script')}<\/script>
</head><body class="${bodyClass(f, p)}">
${siteHead(p, f, '', '.html')}${f.customHtml || ''}
<div id="${esc(f.name)}" class="${formClass(f)}">
${titleBar(f, p)}  <div class="wb-client">
${bodyControls(f, p, { images: imageMap(p, null) })}
  </div>
</div>
${siteFoot(p)}${siteOn(p) ? '<script>document.addEventListener("click",function(e){var a=e.target.closest(".wb-site-head a");if(!a)return;e.preventDefault();var m=(a.getAttribute("href")||"").match(/([A-Za-z_][A-Za-z0-9_]*)\\.html$/);if(m&&m[1]!=="index"&&window.WB)WB.open(m[1]);});<\/script>\n' : ''}<script>${js}<\/script>
</body></html>`;
  }

  window.WBGen = { phoneOrder, brandCss, fontLink, SITE_FONTS, iconCss, imageUrl, rel, themeClass, reportsJs, authOn, auth, authPhp, formRadiusCss, ctlStyle: fontCss, baseCss, formCss, formHtml, formJs, formPhp, configJs, envFile, dbPhp, crudPhp, schemaMysql, schemaSupabase, firestoreRules, files, previewDoc, tables, folder, nativeMode, isPhpDb, projectFile };
})();
