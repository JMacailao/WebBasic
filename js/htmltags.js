/* WebBasic - plain HTML tags as tools: drop <section>, <h1>, <video>, <table> and the rest on a form.
   Adds types named Tag_<tag> to WBControls. Loaded right after controls.js. */
(function () {
  'use strict';
  const C = window.WBControls;
  const P = (key, label, group, type, extra) => Object.assign({ key, label, group, type }, extra || {});
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  /* ---------- making designer previews safe: never run scripts or load pages there ---------- */
  const DROP = ['script', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'frame', 'frameset', 'foreignobject', 'noscript', 'template', 'form', 'style'];
  C.safeHtml = function (html) {
    if (!html) return '';
    const doc = new DOMParser().parseFromString('<!DOCTYPE html><body>' + html, 'text/html');
    doc.body.querySelectorAll('*').forEach((el) => {
      if (DROP.indexOf(el.tagName.toLowerCase()) >= 0) { el.remove(); return; }
      Array.from(el.attributes).forEach((a) => {
        const n = a.name.toLowerCase(), v = a.value.replace(/[\s\u0000-\u001f]+/g, '').toLowerCase();
        if (n.indexOf('on') === 0 || n === 'srcdoc' || n === 'formaction' || n === 'action' || n === 'autofocus' || n === 'id') el.removeAttribute(a.name);
        else if (/^(href|src|xlink:href|poster|data|background|action)$/.test(n) && (/^(javascript|vbscript|data:text\/html)/.test(v) || /^data:image\/svg/.test(v))) el.removeAttribute(a.name);
      });
    });
    return doc.body.innerHTML;
  };
  const okUrl = (u) => { u = String(u || '').trim(); return /^(https?:)?\/\//i.test(u) || /^(mailto:|tel:|#|\.{0,2}\/|[\w-]+(\.[\w-]+)*(\/|\?|#|$))/i.test(u) && !/^\s*(javascript|vbscript|data):/i.test(u) ? u : ''; };
  C.okUrl = okUrl;

  /* ---------- the catalog ---------- */
  const TAGS = {};
  const TEXT = P('content', 'Text (Enter = new line)', 'Appearance', 'textarea');
  const HTMLON = P('allowHtml', 'Text is HTML (<b>, <a>…)', 'Appearance', 'bool');
  const ATTRS = P('attrs', 'Other attributes (name=value, one per line)', 'HTML', 'list', { hint: 'For example role=note or aria-label=Main menu or data-id=5' });
  const NOTEXT = ['text', 'dataField'];
  function tag(t, o) { TAGS[t] = o; }
  const box = (w, h) => ({ w, h });

  /* layout boxes: hold other controls */
  [['header', 'Top part of a page or section', 900, 80], ['nav', 'Links to move around', 900, 44], ['main', 'The main content', 900, 400], ['section', 'A part with its own heading', 400, 200],
    ['article', 'A stand-alone piece, like a post', 400, 220], ['aside', 'Side content', 240, 300], ['footer', 'Bottom part', 900, 60], ['div', 'A plain box', 240, 120]].forEach((x) => {
    tag(x[0], { group: 'HTML layout', tip: x[1], container: true, size: box(x[2], x[3]), props: { content: '' }, own: [TEXT, HTMLON, C.SHOWPAGE, C.AUTOHIDE] });
  });
  tag('form', { group: 'HTML layout', tip: 'Groups inputs; fires Submit', container: true, size: box(400, 240), props: { content: '', action: '', method: 'post' }, own: [TEXT, P('action', 'Action (URL; empty = stay here and run Submit)', 'Behavior', 'text'), P('method', 'Method', 'Behavior', 'select', { options: ['post', 'get'] })], events: ['Submit'] });
  tag('fieldset', { group: 'HTML layout', tip: 'A framed group with a <legend>', container: true, size: box(300, 160), props: { legend: 'Details' }, own: [P('legend', 'Legend (title)', 'Appearance', 'text')] });
  tag('details', { group: 'HTML layout', tip: 'Opens and closes when you click its <summary>', container: true, size: box(320, 160), props: { summary: 'More details', open: true }, own: [P('summary', 'Summary (always shown)', 'Appearance', 'text'), P('open', 'Open at start', 'Behavior', 'bool')], events: ['Toggle'] });
  TAGS.summary = { group: 'HTML layout', tip: 'The title of <details>', alias: 'Tag_details', note: 'A <summary> is the always-shown title of a <details>, so WebBasic added one. Change it in Properties > Summary.' };
  tag('dialog', { group: 'HTML layout', tip: 'A pop-up box: open it in code with .showModal()', container: true, size: box(320, 180), props: { content: '', openAtStart: false }, own: [TEXT, P('openAtStart', 'Open at start', 'Behavior', 'bool', { hint: 'Otherwise open it in code: dlg1.showModal()' })], events: ['Close'] });

  /* text */
  ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].forEach((h, i) => tag(h, { group: 'HTML text', tip: 'Heading level ' + (i + 1), size: box(300, [44, 36, 30, 26, 22, 20][i]), props: { content: 'Heading ' + (i + 1) }, own: [TEXT, HTMLON], prefix: h + '_' }));
  tag('p', { group: 'HTML text', tip: 'A paragraph', size: box(300, 60), props: { content: 'A paragraph of text.' }, own: [TEXT, HTMLON] });
  tag('span', { group: 'HTML text', tip: 'A bit of text', size: box(120, 20), props: { content: 'Text' }, own: [TEXT, HTMLON] });
  tag('a', { group: 'HTML text', tip: 'A link', size: box(120, 20), props: { content: 'Link', href: 'https://example.com', target: '_self' }, own: [TEXT, P('href', 'Href (address)', 'Behavior', 'text', { hint: 'A web address, a form like OrdersForm.html, mailto: or #' }), P('target', 'Open in', 'Behavior', 'select', { options: ['_self', '_blank'] })] });
  [['b', 'Bold'], ['strong', 'Important (bold)'], ['i', 'Italic'], ['em', 'Stressed (italic)'], ['u', 'Underlined'], ['small', 'Small print'], ['mark', 'Highlighted'], ['sub', 'Below the line, like H₂O'], ['sup', 'Above the line, like x²'], ['code', 'Computer code']].forEach((x) =>
    tag(x[0], { group: 'HTML text', tip: x[1], size: box(120, 20), props: { content: x[1].split(' ')[0] }, own: [TEXT] }));
  tag('blockquote', { group: 'HTML text', tip: 'A quotation', size: box(320, 70), props: { content: 'A quote.', cite: '' }, own: [TEXT, P('cite', 'Source address (cite)', 'Behavior', 'text')] });
  tag('pre', { group: 'HTML text', tip: 'Text that keeps its spaces', size: box(320, 90), props: { content: 'line 1\n  line 2' }, own: [TEXT] });
  tag('address', { group: 'HTML text', tip: 'Contact details', size: box(240, 70), props: { content: 'Shop name\nStreet\nCity' }, own: [TEXT] });
  tag('time', { group: 'HTML text', tip: 'A date or time', size: box(140, 20), props: { content: 'December 21, 2026', datetime: '2026-12-21' }, own: [TEXT, P('datetime', 'Datetime (2026-12-21 or 14:30)', 'Behavior', 'text')] });
  tag('hr', { group: 'HTML text', tip: 'A line between parts', size: box(300, 4), props: {}, own: [], hide: ['font', 'fontSize', 'bold', 'italic'] });
  TAGS.br = { group: 'HTML text', tip: 'New line', special: 'br' };

  /* lists and tables */
  tag('ul', { group: 'HTML lists and tables', tip: 'A bulleted list of <li>', size: box(200, 80), props: { items: ['First', 'Second', 'Third'] }, own: [P('items', 'Items, one <li> per line', 'Data', 'list')] });
  tag('ol', { group: 'HTML lists and tables', tip: 'A numbered list of <li>', size: box(200, 80), props: { items: ['First', 'Second', 'Third'], start: 1 }, own: [P('items', 'Items, one <li> per line', 'Data', 'list'), P('start', 'Start at', 'Data', 'number', { min: -9999, max: 99999 })] });
  TAGS.li = { group: 'HTML lists and tables', tip: 'An item: lives in <ul> or <ol>', alias: 'Tag_ul', note: 'An <li> lives inside a list, so WebBasic added a <ul>. Each line of Items is one <li>.' };
  tag('dl', { group: 'HTML lists and tables', tip: 'Terms and what they mean', size: box(260, 90), props: { items: ['HTML: the page', 'CSS: the look'] }, own: [P('items', 'Term: meaning (one per line)', 'Data', 'list')] });
  TAGS.dt = { group: 'HTML lists and tables', tip: 'A term: lives in <dl>', alias: 'Tag_dl', note: 'A <dt> lives inside a <dl>, so WebBasic added one. Write each line as Term: meaning.' };
  TAGS.dd = { group: 'HTML lists and tables', tip: 'A meaning: lives in <dl>', alias: 'Tag_dl', note: 'A <dd> lives inside a <dl>, so WebBasic added one. Write each line as Term: meaning.' };
  tag('table', { group: 'HTML lists and tables', tip: 'Rows and columns', size: box(360, 120), props: { rows: ['Name | Qty | Price', 'Cola | 2 | 25', 'Chips | 1 | 15', 'Total | 3 | 65'], headerRow: true, footerRow: false, caption: '', colKinds: [] }, events: ['CellButtonClick', 'CheckChanged'],
    own: [P('rows', 'Rows (cells split by |)', 'Data', 'cells', { hint: 'Click Edit rows and columns to change them like a spreadsheet' }), P('headerRow', 'First row is the header (<thead>, <th>)', 'Data', 'bool'), P('footerRow', 'Last row is the footer (<tfoot>)', 'Data', 'bool'), P('caption', 'Caption', 'Appearance', 'text')] });
  ['thead', 'tbody', 'tfoot', 'tr', 'th', 'td'].forEach((t) => {
    TAGS[t] = { group: 'HTML lists and tables', tip: 'Part of a <table>', alias: 'Tag_table', aliasProps: t === 'tfoot' ? { footerRow: true } : null, note: 'A <' + t + '> lives inside a <table>, so WebBasic added one. Edit its Rows: cells are split by |' + (t === 'thead' || t === 'th' ? ', and the first row is the header.' : t === 'tfoot' ? ', and the last row is the footer.' : '.') };
  });

  /* form parts */
  tag('button', { group: 'HTML forms', tip: 'A plain <button>', size: box(90, 28), props: { content: 'Button', buttonType: 'button' }, own: [TEXT, P('hoverBackColor', 'Hover BackColor', 'Appearance', 'color', { hint: 'Color when the mouse is over it' }), P('hoverForeColor', 'Hover ForeColor (text)', 'Appearance', 'color'), P('buttonType', 'Type', 'Behavior', 'select', { options: ['button', 'submit', 'reset'] })] });
  tag('input', { group: 'HTML forms', tip: 'Any kind of <input>', size: box(160, 26), props: { inputType: 'text', value: '', placeholder: '', min: '', max: '', step: '', checked: false, required: false, errorText: '' }, keepData: true,
    own: [P('inputType', 'Type', 'Behavior', 'select', { options: ['text', 'email', 'password', 'number', 'tel', 'url', 'search', 'date', 'time', 'datetime-local', 'month', 'week', 'color', 'range', 'checkbox', 'radio', 'file', 'hidden'] }),
      P('value', 'Value', 'Data', 'text'), P('placeholder', 'Placeholder', 'Appearance', 'text'), P('min', 'Min', 'Behavior', 'text'), P('max', 'Max', 'Behavior', 'text'), P('step', 'Step', 'Behavior', 'text'), P('checked', 'Checked (checkbox, radio)', 'Behavior', 'bool'),
      P('required', 'Required', 'Validation', 'bool'), P('errorText', 'Error message', 'Validation', 'text')], events: ['TextChanged', 'ValueChanged', 'Enter', 'Leave', 'KeyDown'] });
  tag('label', { group: 'HTML forms', tip: 'A caption tied to an input', size: box(120, 20), props: { content: 'Label', forControl: '' }, own: [TEXT, P('forControl', 'For (control name)', 'Behavior', 'text', { hint: 'The name of the input it describes, for example input1' })] });
  tag('textarea', { group: 'HTML forms', tip: 'Many lines of text', size: box(240, 80), props: { value: '', placeholder: '', required: false, errorText: '' }, keepData: true, own: [P('value', 'Value', 'Data', 'textarea'), P('placeholder', 'Placeholder', 'Appearance', 'text'), P('required', 'Required', 'Validation', 'bool'), P('errorText', 'Error message', 'Validation', 'text')], events: ['TextChanged', 'Enter', 'Leave', 'KeyDown'] });
  tag('select', { group: 'HTML forms', tip: 'A drop-down of <option>', size: box(160, 26), props: { items: ['Option 1', 'Option 2'], multiple: false, required: false, errorText: '' }, keepData: true, own: [P('items', 'Options, one <option> per line', 'Data', 'list'), P('multiple', 'Pick more than one', 'Behavior', 'bool'), P('required', 'Required', 'Validation', 'bool'), P('errorText', 'Error message', 'Validation', 'text')], events: ['SelectedIndexChanged', 'Enter', 'Leave'] });
  TAGS.option = { group: 'HTML forms', tip: 'A choice: lives in <select>', alias: 'Tag_select', note: 'An <option> lives inside a <select>, so WebBasic added one. Each line of Options is one <option>.' };
  TAGS.legend = { group: 'HTML forms', tip: 'A title: lives in <fieldset>', alias: 'Tag_fieldset', note: 'A <legend> is the title of a <fieldset>, so WebBasic added one. Change it in Properties > Legend.' };
  tag('progress', { group: 'HTML forms', tip: 'How far along something is', size: box(200, 18), props: { value: 40, max: 100 }, own: [P('value', 'Value', 'Data', 'number'), P('max', 'Max', 'Data', 'number')], hide: ['font', 'fontSize', 'bold', 'italic', 'foreColor'] });
  tag('meter', { group: 'HTML forms', tip: 'A level, like battery or storage', size: box(200, 18), props: { value: 0.6, min: 0, max: 1, low: 0.25, high: 0.75, optimum: 0.9 }, own: ['value', 'min', 'max', 'low', 'high', 'optimum'].map((k) => P(k, k[0].toUpperCase() + k.slice(1), 'Data', 'number')), hide: ['font', 'fontSize', 'bold', 'italic', 'foreColor'] });

  /* media */
  tag('img', { group: 'HTML media', tip: 'A picture', size: box(160, 120), props: { image: '', src: '', alt: '', fit: 'cover' }, own: [P('image', 'Image (from your Images)', 'Appearance', 'image'), P('src', 'Or an address (URL)', 'Appearance', 'text'), P('alt', 'Alt text (for screen readers)', 'Appearance', 'text'), P('fit', 'Fit', 'Appearance', 'select', { options: ['cover', 'contain', 'fill', 'none'] })], hide: ['font', 'fontSize', 'bold', 'italic', 'foreColor'] });
  tag('figure', { group: 'HTML media', tip: 'A picture with a <figcaption>', size: box(220, 180), props: { image: '', src: '', alt: '', caption: 'Caption' }, own: [P('image', 'Image (from your Images)', 'Appearance', 'image'), P('src', 'Or an address (URL)', 'Appearance', 'text'), P('alt', 'Alt text', 'Appearance', 'text'), P('caption', 'Caption (<figcaption>)', 'Appearance', 'text')] });
  TAGS.figcaption = { group: 'HTML media', tip: 'A caption: lives in <figure>', alias: 'Tag_figure', note: 'A <figcaption> is the caption of a <figure>, so WebBasic added one. Change it in Properties > Caption.' };
  const MEDIA = [P('src', 'Address (URL) of the file', 'Appearance', 'text'), P('sources', 'More <source> files (one URL per line)', 'Appearance', 'list', { hint: 'Browsers use the first one they can play' }),
    P('controls', 'Show controls', 'Behavior', 'bool'), P('autoplay', 'Play at start (needs Muted)', 'Behavior', 'bool'), P('loop', 'Loop', 'Behavior', 'bool'), P('muted', 'Muted', 'Behavior', 'bool')];
  tag('video', { group: 'HTML media', tip: 'A video', size: box(320, 180), props: { src: '', sources: [], poster: '', controls: true, autoplay: false, loop: false, muted: false }, own: MEDIA.concat([P('poster', 'Poster image (from your Images)', 'Appearance', 'image')]), events: ['Play', 'Pause', 'Ended'], hide: ['font', 'fontSize', 'bold', 'italic', 'foreColor'] });
  tag('audio', { group: 'HTML media', tip: 'Sound', size: box(300, 40), props: { src: '', sources: [], controls: true, autoplay: false, loop: false, muted: false }, own: MEDIA, events: ['Play', 'Pause', 'Ended'], hide: ['font', 'fontSize', 'bold', 'italic', 'foreColor'] });
  TAGS.source = { group: 'HTML media', tip: 'A media file: lives in <video> or <audio>', alias: 'Tag_video', note: 'A <source> lives inside a <video> or <audio>, so WebBasic added a <video>. Put each file address in More <source> files.' };
  tag('iframe', { group: 'HTML media', tip: 'Another page inside this one', size: box(360, 220), props: { src: 'https://example.com', title: 'Embedded page', allowFullscreen: false }, own: [P('src', 'Address (URL)', 'Appearance', 'text'), P('title', 'Title (for screen readers)', 'Appearance', 'text'), P('allowFullscreen', 'Allow full screen', 'Behavior', 'bool')], hide: ['font', 'fontSize', 'bold', 'italic', 'foreColor'] });
  tag('canvas', { group: 'HTML media', tip: 'Draw with code: .getContext("2d")', size: box(300, 150), props: { content: 'Your browser cannot show this drawing.' }, own: [P('content', 'Text if it cannot be drawn', 'Appearance', 'text')] });
  tag('svg', { group: 'HTML media', tip: 'A vector drawing', size: box(120, 120), props: { svg: '<circle cx="50" cy="50" r="40" fill="#0067c0"/>', viewBox: '0 0 100 100', label: '' }, own: [P('svg', 'SVG code (inside <svg>)', 'Appearance', 'textarea'), P('viewBox', 'viewBox', 'Appearance', 'text'), P('label', 'Description (for screen readers)', 'Appearance', 'text')], hide: ['font', 'fontSize', 'bold', 'italic'] });

  /* special page parts */
  tag('noscript', { group: 'HTML page', tip: 'Shown only when JavaScript is off', size: box(300, 40), props: { content: 'Please turn on JavaScript to use this page.' }, own: [TEXT] });
  tag('template', { group: 'HTML page', tip: 'HTML that is not shown; code copies it', size: box(240, 60), props: { html: '<li>New item</li>' }, own: [P('html', 'HTML inside', 'Appearance', 'textarea')] });
  [['!DOCTYPE html', 'doctype', 'Written at the top of every page'], ['html', 'html', 'The whole page: set its language'], ['head', 'head', 'Page settings: title, meta, links'], ['title', 'title', 'The name in the browser tab'],
    ['body', 'body', 'What you see: this form'], ['meta', 'meta', 'Description, keywords, author'], ['link', 'link', 'Stylesheets and fonts'], ['style', 'style', 'Your CSS'], ['script', 'script', 'Your JavaScript and script files']].forEach((x) => {
    TAGS[x[1] === 'doctype' ? 'doctype' : x[1]] = { group: 'HTML page', tip: x[2], page: x[1], label: '<' + x[0] + '>' };
  });

  /* ---------- register as control types ---------- */
  const COMMON_EVENTS = ['Click', 'DoubleClick', 'MouseEnter', 'MouseLeave'];
  C.TAG_ORDER = [];
  Object.keys(TAGS).forEach((t) => {
    const d = TAGS[t];
    const type = 'Tag_' + t;
    C.TAG_ORDER.push(type);
    if (d.alias || d.page || d.special) {
      C.TYPES[type] = { group: d.group, label: d.label || '<' + t + '>', tip: d.tip, tool: true, alias: d.alias, aliasProps: d.aliasProps, note: d.note, page: d.page, special: d.special, prefix: t, w: 0, h: 0, props: {}, events: [] };
      return;
    }
    C.TYPES[type] = { group: d.group, label: '<' + t + '>', tip: d.tip, tag: t, prefix: d.prefix || t, w: d.size.w, h: d.size.h, container: !!d.container, props: Object.assign({ attrs: [] }, d.props), events: COMMON_EVENTS.concat(d.events || []).filter((e, i, a) => a.indexOf(e) === i) };
    C.PROPS[type] = (d.own || []).concat([ATTRS]);
    C.HIDE[type] = NOTEXT.filter((k) => !(d.keepData && k === 'dataField')).concat(d.hide || []);
  });
  C.TYPES.Tag_noscript.events = []; C.TYPES.Tag_template.events = [];
  Object.assign(C.DOM_EVENT, { Submit: 'submit', Toggle: 'toggle', Close: 'close', Play: 'play', Pause: 'pause', Ended: 'ended' });
  C.isTag = (type) => String(type).indexOf('Tag_') === 0;

  /* ---------- drawing a tag ---------- */
  const attrList = (p, designer) => (Array.isArray(p.attrs) ? p.attrs : []).map((line) => {
    const m = String(line).match(/^\s*([A-Za-z_:][\w:.-]*)\s*(?:=\s*(.*))?$/);
    if (!m) return '';
    const n = m[1].toLowerCase();
    if (n === 'id' || n === 'class' || n === 'style') return '';
    if (designer && (n.indexOf('on') === 0 || n === 'href' || n === 'src' || n === 'autofocus')) return '';
    if (!designer && /^(href|src|action|formaction)$/.test(n) && !okUrl((m[2] || '').replace(/^["']|["']$/g, ''))) return '';
    const v = m[2] == null ? '' : m[2].trim().replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
    return ' ' + esc(m[1]) + (m[2] == null ? '' : '="' + esc(v) + '"');
  }).join('');
  const textOf = (p, designer) => {
    const t = p.content == null ? '' : String(p.content);
    if (p.allowHtml) return designer ? C.safeHtml(t) : t;
    return esc(t).replace(/\r?\n/g, '<br>');
  };

  C.renderTag = function (c, opts, h) {
    const p = c.props, d = C.TYPES[c.type], t = d.tag, des = !!opts.designer;
    const cls = h.cls('wb-tag wb-tag-' + t + (d.container ? ' wb-tagbox' : ''));
    const a = h.base + ' data-wbtag="' + t + '"' + attrList(p, des);
    const inner = opts.inner || '';
    const img = (name, url) => (name && opts.images && opts.images[name]) || okUrl(url);
    const span = (x) => x ? '<span class="wb-tag-text">' + x + '</span>' : '';
    switch (t) {
      case 'form':
        if (opts.native || des) return '<div role="form"' + a + ' ' + cls + '>' + span(textOf(p, des)) + inner + '</div>';
        return '<form' + a + ' ' + cls + (p.action && okUrl(p.action) ? ' action="' + esc(okUrl(p.action)) + '"' : '') + ' method="' + (p.method === 'get' ? 'get' : 'post') + '">' + span(textOf(p, des)) + inner + '</form>';
      case 'fieldset':
        return (des ? '<div role="group"' : '<fieldset') + a + ' ' + cls + '>' + (des ? '<span class="wb-legend">' : '<legend>') + esc(p.legend) + (des ? '</span>' : '</legend>') + inner + (des ? '</div>' : '</fieldset>');
      case 'details':
        return '<details' + a + ' ' + cls + (p.open || des ? ' open' : '') + '><summary>' + esc(p.summary) + '</summary>' + inner + '</details>';
      case 'dialog':
        if (des) return '<div' + a + ' ' + h.cls('wb-tag wb-tag-dialog wb-tagbox wb-dialog-design') + '>' + span(textOf(p, des)) + inner + '</div>';
        return '<dialog' + a + ' ' + cls + (p.openAtStart ? ' open' : '') + '>' + span(textOf(p, des)) + inner + '</dialog>';
      case 'ul': case 'ol':
        return '<' + t + a + ' ' + cls + (t === 'ol' && +p.start && +p.start !== 1 ? ' start="' + (+p.start) + '"' : '') + '>' + (p.items || []).map((x) => '<li>' + esc(x) + '</li>').join('') + '</' + t + '>';
      case 'dl':
        return '<dl' + a + ' ' + cls + '>' + (p.items || []).map((x) => { const i = String(x).indexOf(':'); return '<dt>' + esc(i < 0 ? x : x.slice(0, i).trim()) + '</dt><dd>' + esc(i < 0 ? '' : x.slice(i + 1).trim()) + '</dd>'; }).join('') + '</dl>';
      case 'table': {
        const rows = (p.rows || []).map((r) => String(r).split('|').map((x) => x.trim()));
        const head = p.headerRow && rows.length ? rows.shift() : null;
        const foot = p.footerRow && rows.length ? rows.pop() : null;
        const kinds = Array.isArray(p.colKinds) ? p.colKinds : [];
        const ti = des ? ' tabindex="-1"' : '';
        const td = (x, i) => {
          const k = kinds[i];
          if (k === 'checkbox') return '<td class="wb-col-checkbox"><input type="checkbox"' + (/^(1|true|yes|y|x|on|checked)$/i.test(x) ? ' checked' : '') + (head && head[i] ? ' aria-label="' + esc(head[i]) + '"' : '') + ti + (des ? ' disabled' : '') + '></td>';
          if (k === 'button') return '<td class="wb-col-button"><button type="button" class="wb-cellbtn"' + ti + '>' + esc(x || (head && head[i]) || 'Button') + '</button></td>';
          return '<td>' + esc(x) + '</td>';
        };
        const tr = (r, cell) => '<tr>' + r.map((x, i) => (cell === 'td' ? td(x, i) : '<' + cell + (cell === 'th' ? ' scope="col"' : '') + '>' + esc(x) + '</' + cell + '>')).join('') + '</tr>';
        return '<table' + a + ' ' + cls + '>' + (p.caption ? '<caption>' + esc(p.caption) + '</caption>' : '') + (head ? '<thead>' + tr(head, 'th') + '</thead>' : '') + '<tbody>' + rows.map((r) => tr(r, 'td')).join('') + '</tbody>' + (foot ? '<tfoot>' + tr(foot, 'td') + '</tfoot>' : '') + '</table>';
      }
      case 'a': {
        const href = okUrl(p.href);
        return '<a' + a + ' ' + cls + (href && !des ? ' href="' + esc(href) + '"' : des ? '' : '') + (p.target === '_blank' && !des ? ' target="_blank" rel="noopener"' : '') + '>' + textOf(p, des) + '</a>';
      }
      case 'blockquote': return '<blockquote' + a + ' ' + cls + (okUrl(p.cite) ? ' cite="' + esc(okUrl(p.cite)) + '"' : '') + '>' + textOf(p, des) + '</blockquote>';
      case 'pre': return '<pre' + a + ' ' + cls + '>' + esc(p.content) + '</pre>';
      case 'time': return '<time' + a + ' ' + cls + (p.datetime ? ' datetime="' + esc(p.datetime) + '"' : '') + '>' + textOf(p, des) + '</time>';
      case 'hr': return '<hr' + a + ' ' + cls + '>';
      case 'button': return '<button' + a + ' ' + cls + ' type="' + (/^(submit|reset)$/.test(p.buttonType) && !des ? p.buttonType : 'button') + '">' + textOf(p, des) + '</button>';
      case 'label': return '<label' + a + ' ' + cls + (p.forControl && /^[A-Za-z_]\w*$/.test(p.forControl) ? ' for="' + esc(p.forControl) + '"' : '') + '>' + textOf(p, des) + '</label>';
      case 'input': {
        const it = p.inputType || 'text';
        const val = it === 'checkbox' || it === 'radio' ? '' : ' value="' + esc(p.value) + '"';
        const extra = ['min', 'max', 'step'].map((k) => String(p[k] == null ? '' : p[k]).trim() ? ' ' + k + '="' + esc(p[k]) + '"' : '').join('');
        return '<input' + a + h.nm + ' ' + cls + ' type="' + esc(it === 'file' && des ? 'text' : it) + '"' + val + (p.placeholder ? ' placeholder="' + esc(p.placeholder) + '"' : '') + extra + (p.checked ? ' checked' : '') + (des ? ' readonly' : '') + '>';
      }
      case 'textarea': return '<textarea' + a + h.nm + ' ' + cls + (p.placeholder ? ' placeholder="' + esc(p.placeholder) + '"' : '') + (des ? ' readonly' : '') + '>' + esc(p.value) + '</textarea>';
      case 'select': return '<select' + a + h.nm + ' ' + cls + (p.multiple ? ' multiple' : '') + '>' + (p.items || []).map((x) => '<option>' + esc(x) + '</option>').join('') + '</select>';
      case 'progress': return '<progress' + a + ' ' + cls + ' value="' + esc(p.value) + '" max="' + esc(p.max || 100) + '"></progress>';
      case 'meter': return '<meter' + a + ' ' + cls + ['value', 'min', 'max', 'low', 'high', 'optimum'].map((k) => p[k] !== '' && p[k] != null ? ' ' + k + '="' + esc(p[k]) + '"' : '').join('') + '></meter>';
      case 'img': {
        const src = img(p.image, p.src);
        return '<img' + a + ' ' + cls + ' src="' + esc(src) + '" alt="' + esc(p.alt) + '" style="object-fit:' + esc(p.fit || 'cover') + '"' + (des ? ' draggable="false"' : ' loading="lazy"') + '>';
      }
      case 'figure': {
        const src = img(p.image, p.src);
        return '<figure' + a + ' ' + cls + '>' + (src ? '<img src="' + esc(src) + '" alt="' + esc(p.alt) + '"' + (des ? ' draggable="false"' : '') + '>' : '<div class="wb-fig-empty">' + (des ? 'Pick an image' : '') + '</div>') + '<figcaption>' + esc(p.caption) + '</figcaption></figure>';
      }
      case 'video': case 'audio': {
        const srcs = [p.src].concat(p.sources || []).map(okUrl).filter(Boolean);
        const poster = t === 'video' ? img(p.poster, '') : '';
        const flags = (p.controls ? ' controls' : '') + (!des && p.autoplay ? ' autoplay playsinline' : '') + (p.loop ? ' loop' : '') + (p.muted || (p.autoplay && !des) ? ' muted' : '');
        return '<' + t + a + ' ' + cls + flags + (poster ? ' poster="' + esc(poster) + '"' : '') + ' preload="' + (des ? 'none' : 'metadata') + '">' + srcs.map((s) => '<source src="' + esc(s) + '">').join('') + 'Your browser cannot play this ' + t + '.</' + t + '>';
      }
      case 'iframe':
        if (des) return '<div' + a + ' ' + h.cls('wb-tag wb-tag-iframe wb-iframe-design') + '><span>&lt;iframe&gt; ' + esc(okUrl(p.src) || '(no address)') + '</span></div>';
        return '<iframe' + a + ' ' + cls + ' src="' + esc(okUrl(p.src)) + '" title="' + esc(p.title || 'Embedded page') + '" loading="lazy"' + (p.allowFullscreen ? ' allowfullscreen' : '') + '></iframe>';
      case 'canvas': return '<canvas' + a + ' ' + cls + ' width="' + c.w + '" height="' + c.h + '">' + esc(p.content) + '</canvas>';
      case 'svg': {
        const body = des ? C.safeHtml('<svg>' + (p.svg || '') + '</svg>').replace(/^<svg>|<\/svg>$/g, '') : (p.svg || '');
        return '<svg' + a + ' ' + cls + ' xmlns="http://www.w3.org/2000/svg" viewBox="' + esc(p.viewBox || '0 0 100 100') + '"' + (p.label ? ' role="img" aria-label="' + esc(p.label) + '"' : ' aria-hidden="true"') + '>' + body + '</svg>';
      }
      case 'noscript':
        if (des) return '<div' + a + ' ' + h.cls('wb-tag wb-tag-noscript wb-hidden-design') + '><b>&lt;noscript&gt;</b> ' + textOf(p, des) + '</div>';
        return '<noscript><div' + a + ' ' + cls + '>' + textOf(p, des) + '</div></noscript>';
      case 'template':
        if (des) return '<div' + a + ' ' + h.cls('wb-tag wb-tag-template wb-hidden-design') + '><b>&lt;template&gt;</b> not shown on the page</div>';
        return '<template' + a + ' ' + cls + '>' + (p.html || '') + '</template>';
      default:
        if (d.container) return '<' + t + a + ' ' + cls + '>' + span(textOf(p, des)) + inner + '</' + t + '>';
        return '<' + t + a + ' ' + cls + '>' + textOf(p, des) + '</' + t + '>';
    }
  };
})();
