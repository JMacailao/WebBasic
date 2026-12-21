/* WebBasic - checker: finds small mistakes before the website is saved
   (a button that does nothing, a When clicked that points nowhere, pictures with no text, hard-to-read colors). */
(function () {
  'use strict';
  const C = window.WBControls;
  const NEEDS_CONTROL = ['show', 'hide', 'toggle', 'copy'];
  const NAMES = { show: 'Show', hide: 'Hide', toggle: 'Show or hide', copy: 'Copy', open: 'Open a page', openpop: 'Open a page as a pop-up', openin: 'Open a page inside', gotoin: 'Open a page inside a div on another page', email: 'Send by email', refresh: 'Refresh a list', nexttab: 'Next tab', prevtab: 'Previous tab', new: 'New record', save: 'Save', delete: 'Delete', close: 'Close' };

  function rgb(color) {
    const s = new Option().style;
    s.color = '';
    s.color = String(color || '');
    const m = s.color.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);
    if (!m || (m[4] != null && +m[4] < 1)) return null;
    return [+m[1], +m[2], +m[3]];
  }
  function lum(c) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  }
  function contrast(a, b) {
    const x = rgb(a), y = rgb(b);
    if (!x || !y) return 21;
    const l1 = lum(x), l2 = lum(y);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function hasFn(p, f, name) {
    const re = new RegExp('function\\s+' + name + '\\s*\\(|\\b' + name + '\\s*=\\s*(async\\s+)?(function|\\()');
    return re.test(f.code || '') || re.test(p.commonJs || '');
  }

  /* Every problem: { level: 'error' | 'warn', form, control, text } */
  function run(p) {
    const out = [];
    p.forms.forEach((f) => {
      const names = f.controls.map((c) => c.name);
      const put = (level, c, text) => out.push({ level, formId: f.id, form: f.name, controlId: c ? c.id : '', control: c ? c.name : '', text });
      const hasBoxes = f.controls.some((c) => c.type !== 'DataGridView' && c.type !== 'Chart' && c.type !== 'Gallery' && /^\w+\.\w+$/.test(String(c.props.dataField || '')));
      f.controls.forEach((c) => {
        const pr = c.props || {};
        const a = pr.action || 'none';
        const t = pr.target || '';
        /* When clicked */
        if (a !== 'none' && NAMES[a]) {
          if (NEEDS_CONTROL.indexOf(a) >= 0 && !t) put('error', c, 'When clicked is "' + NAMES[a] + '" but Which one is empty.');
          if ((a === 'open' || a === 'openpop' || a === 'openin' || a === 'gotoin') && !t) put('error', c, 'When clicked is "' + NAMES[a] + '" but no page is picked.');
          if (t && (a === 'open' || a === 'openpop' || a === 'openin' || a === 'gotoin') && !p.forms.some((x) => x.name === t)) put('error', c, 'Opens the page ' + t + ', but there is no page with that name.');
          if (t && a === 'openpop' && t === f.name) put('warn', c, 'Opens this same page as a pop-up.');
          if (a === 'openin' && !pr.inside) put('error', c, 'Open a page inside: pick the panel or div in "Inside which panel or div".');
          if (a === 'openin' && pr.inside && names.indexOf(pr.inside) < 0) put('error', c, 'Shows a page inside ' + pr.inside + ', which is not on this page.');
          if (a === 'gotoin') {
            const tf = p.forms.find((x) => x.name === t);
            if (!pr.inside) put('error', c, 'Open a page inside a div on another page: pick the panel or div.');
            else if (tf && !tf.controls.some((k) => k.name === pr.inside)) put('error', c, 'The page ' + t + ' has no panel or div named ' + pr.inside + '.');
            if (!pr.innerPage) put('error', c, 'Open a page inside a div on another page: pick which page to show in it.');
            else if (!p.forms.some((x) => x.name === pr.innerPage)) put('error', c, 'Shows the page ' + pr.innerPage + ', but there is no page with that name.');
          }
          if (t && a !== 'open' && a !== 'openpop' && a !== 'openin' && a !== 'gotoin' && ['new', 'save', 'delete'].indexOf(a) < 0 && names.indexOf(t) < 0) put('error', c, 'When clicked points to ' + t + ', which is not on this page.');
          if (t && a === 'new' && names.indexOf(t) < 0 && !f.controls.some((k) => String(k.props.dataField || '').split('.')[0] === t)) put('error', c, 'New record points to ' + t + ', which is not on this page.');
          if ((a === 'save' || a === 'delete' || a === 'new') && !hasBoxes) put('warn', c, NAMES[a] + ' needs boxes with a DataField (like customers.name) on this page.');
          if (a === 'email' && (!pr.mailTo || /you@example\.com/i.test(pr.mailTo))) put('warn', c, 'Send by email: put your email address in "Send to".');
          if (a === 'report' && !pr.report) put('error', c, 'Print a report: type the report name.');
        }
        /* Click code that is missing */
        Object.keys(c.events || {}).forEach((ev) => {
          const h = c.events[ev];
          if (h && !hasFn(p, f, h)) put('warn', c, 'The ' + ev + ' code (' + h + ') is missing, so nothing happens.');
        });
        /* A button that does nothing */
        if (c.type === 'Button' && a === 'none' && !(c.events && c.events.Click && hasFn(p, f, c.events.Click))) put('warn', c, 'This button does nothing when clicked. Set When clicked, or double-click it to write code.');
        /* Pictures with no words for screen readers and search engines */
        if (c.type === 'PictureBox' && pr.image && !String(pr.alt || '').trim()) put('warn', c, 'The picture has no AltText (words that describe it).');
        /* Lists that point nowhere */
        if (pr.showPage && !p.forms.some((x) => x.name === pr.showPage)) put('error', c, 'Shows the page ' + pr.showPage + ', but there is no page with that name.');
        if (pr.showPage && pr.showPage === f.name) put('error', c, 'Shows this same page inside itself.');
        if (pr.filterList && names.indexOf(pr.filterList) < 0) put('error', c, 'Searches the list ' + pr.filterList + ', which is not on this page.');
        if (c.type === 'DataGridView' && pr.masterControl && names.indexOf(pr.masterControl) < 0) put('error', c, 'Master ' + pr.masterControl + ' is not on this page.');
        /* Hard to read */
        if (pr.foreColor && pr.backColor && contrast(pr.foreColor, pr.backColor) < 3) put('warn', c, 'The text color is hard to read on its BackColor.');
        if (c.type === 'Panel' && pr.popup && !f.controls.some((k) => (['show', 'toggle', 'new'].indexOf(k.props.action) >= 0 && k.props.target === c.name) || (k.type === 'DataGridView' && C.gridColumns(k.props.columns).some((x) => x.kind === 'button' && x.target === c.name))) && !new RegExp('\\b' + c.name + '\\b').test((f.code || '') + (p.commonJs || ''))) put('warn', c, 'Nothing opens this pop-up. Give a button When clicked = Show, Which one = ' + c.name + '.');
      });
      if (f.pageFg && f.pageBg && contrast(f.pageFg, f.pageBg) < 4.5) put('warn', null, 'The page text color is hard to read on the page background.');
    });
    if (p.siteFg && p.siteBg && contrast(p.siteFg, p.siteBg) < 4.5) out.push({ level: 'warn', formId: '', form: 'Settings', control: '', text: 'The website text color is hard to read on the website background.' });
    return out;
  }

  /* Shows the list. gate = true: before saving, with "Save anyway". Resolves true to go on. */
  async function show(gate) {
    const p = Store.project;
    const list = run(p);
    if (!list.length) { if (!gate) U.toast('No problems found.', 'ok'); return true; }
    /* before saving: only problems, or things to look at that are new since you last said Save anyway */
    const sig = JSON.stringify(list.map((x) => x.form + x.control + x.text));
    const seenKey = 'checkSeen:' + (Store.key || '');
    if (gate && !list.some((x) => x.level === 'error') && U.pref.get(seenKey, '') === sig) return true;
    const errs = list.filter((x) => x.level === 'error').length;
    const node = U.el('<div><p>' + (errs ? errs + ' problem' + (errs > 1 ? 's' : '') + ' and ' : '') + (list.length - errs) + ' thing' + (list.length - errs === 1 ? '' : 's') + ' to look at. Click one to go there.</p><ul class="wb-check-list"></ul></div>');
    const ul = node.querySelector('ul');
    list.forEach((x) => {
      const li = U.el('<li><button type="button" class="wb-check-item"><span class="wb-check-dot ' + x.level + '" aria-hidden="true"></span><span><b></b><span class="small muted"></span><br><span class="t"></span></span></button></li>');
      li.querySelector('b').textContent = x.form + (x.control ? ' > ' + x.control : '');
      li.querySelector('.small').textContent = x.level === 'error' ? '  problem' : '  check';
      li.querySelector('.t').textContent = x.text;
      li.querySelector('button').onclick = () => {
        const close = node.closest('.modal') && node.closest('.modal').querySelector('.modal-head .icon-btn');
        if (close) close.click();
        if (!x.formId) { App.settings(); return; }
        if (!window.WBEditor || !WBEditor.active || !WBEditor.form || WBEditor.form.id !== x.formId) App.go('#editor/' + x.formId);
        setTimeout(() => { if (window.WBEditor && WBEditor.form && WBEditor.form.id === x.formId) { WBEditor.phoneView = false; WBEditor.sel = x.controlId ? [x.controlId] : []; WBEditor.renderAll(); } }, 400);
      };
      ul.appendChild(li);
    });
    const buttons = gate ? [{ label: 'Fix first', value: false }, { label: 'Save anyway', primary: !errs, value: true }] : [{ label: 'Close', primary: true, value: false }];
    const res = await U.dialog({ title: gate ? 'Before you save' : 'Check the website', node, width: 560, buttons });
    if (res && gate) U.pref.set(seenKey, sig);
    return !!res;
  }

  window.WBCheck = { run, show, contrast };
})();
