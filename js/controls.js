/* WebBasic - control types, their properties and events, and the HTML each one becomes */
(function () {
  'use strict';
  const esc = (v) => U.esc(v);

  /* Each type: name prefix, default size, default props, events (first = double-click default) */
  const TYPES = {
    Button:         { group: 'Common', prefix: 'btn', w: 80, h: 28, props: { text: 'Button', action: 'none' }, events: ['Click', 'MouseEnter', 'MouseLeave'] },
    Label:          { group: 'Common', prefix: 'lbl', w: 100, h: 20, props: { text: 'Label', textAlign: 'left' }, events: ['Click', 'DoubleClick'] },
    TextBox:        { group: 'Common', prefix: 'txt', w: 160, h: 24, props: { text: '', placeholder: '', password: false, multiline: false, readOnly: false, maxLength: 0 }, events: ['TextChanged', 'KeyDown', 'Enter', 'Leave'] },
    CheckBox:       { group: 'Common', prefix: 'chk', w: 130, h: 22, props: { text: 'CheckBox', checked: false }, events: ['CheckedChanged', 'Click'] },
    RadioButton:    { group: 'Common', prefix: 'rdo', w: 130, h: 22, props: { text: 'RadioButton', checked: false, group: 'group1' }, events: ['CheckedChanged'] },
    ComboBox:       { group: 'Common', prefix: 'cbo', w: 160, h: 24, props: { items: ['Item 1', 'Item 2', 'Item 3'], selectedIndex: 0 }, events: ['SelectedIndexChanged'] },
    ListBox:        { group: 'Common', prefix: 'lst', w: 160, h: 96, props: { items: ['Item 1', 'Item 2', 'Item 3'], selectedIndex: -1 }, events: ['SelectedIndexChanged', 'DoubleClick'] },
    DateTimePicker: { group: 'Common', prefix: 'dtp', w: 160, h: 24, props: { value: '' }, events: ['ValueChanged'] },
    NumericUpDown:  { group: 'Common', prefix: 'num', w: 100, h: 24, props: { value: 0, min: 0, max: 100, step: 1 }, events: ['ValueChanged'] },
    LinkLabel:      { group: 'Common', prefix: 'lnk', w: 100, h: 20, props: { text: 'LinkLabel', href: '#' }, events: ['Click'] },
    PictureBox:     { group: 'Common', prefix: 'pic', w: 120, h: 100, props: { image: '', sizeMode: 'zoom', alt: '' }, events: ['Click'] },
    ProgressBar:    { group: 'Common', prefix: 'prg', w: 160, h: 20, props: { value: 40, max: 100 }, events: [] },
    HtmlBox:        { group: 'Common', prefix: 'html', w: 200, h: 80, props: { html: '<b>Your HTML</b>' }, events: [] },
    GroupBox:       { group: 'Containers', prefix: 'grp', w: 240, h: 120, container: true, props: { text: 'GroupBox' }, events: [] },
    Panel:          { group: 'Containers', prefix: 'pnl', w: 240, h: 120, container: true, props: { borderStyle: 'fixedSingle' }, events: ['Click'] },
    DataGridView:   { group: 'Data', prefix: 'dgv', w: 360, h: 150, props: { columns: ['id', 'name', 'email'], autoLoad: true }, events: ['CellClick', 'RowEnter'] },
    Timer:          { group: 'Components', prefix: 'tmr', w: 0, h: 0, nonVisual: true, props: { interval: 1000, enabledAtStart: false }, events: ['Tick'] }
  };

  const COMMON_PROPS = { font: '', fontSize: 9, bold: false, italic: false, foreColor: '', backColor: '', enabled: true, visible: true, opacity: 100, radius: 0, tabIndex: 0, tooltip: '', cssClass: '', dataField: '' };

  /* Property grid rows */
  const P = (key, label, group, type, extra) => Object.assign({ key, label, group, type }, extra || {});
  const PROPS = {
    _common: [
      P('text', 'Text', 'Appearance', 'text'),
      P('font', 'Font', 'Appearance', 'select', { options: ['', 'Segoe UI', 'Tahoma', 'Arial', 'Verdana', 'Georgia', 'Times New Roman', 'Courier New', 'Consolas'] }),
      P('fontSize', 'Font size (pt)', 'Appearance', 'number', { min: 6, max: 72 }),
      P('bold', 'Bold', 'Appearance', 'bool'),
      P('italic', 'Italic', 'Appearance', 'bool'),
      P('foreColor', 'ForeColor', 'Appearance', 'color'),
      P('backColor', 'BackColor', 'Appearance', 'color'),
      P('radius', 'BorderRadius (px)', 'Appearance', 'number', { min: 0, max: 999 }),
      P('opacity', 'Opacity (%)', 'Appearance', 'range', { min: 0, max: 100, step: 5 }),
      P('cssClass', 'CssClass', 'Appearance', 'text'),
      P('enabled', 'Enabled', 'Behavior', 'bool'),
      P('visible', 'Visible', 'Behavior', 'bool'),
      P('tabIndex', 'TabIndex', 'Behavior', 'number', { min: 0, max: 999 }),
      P('tooltip', 'ToolTip', 'Behavior', 'text'),
      P('dataField', 'DataField', 'Data', 'text', { hint: 'table.column, for example customers.name' })
    ],
    Button: [P('action', 'Action', 'Behavior', 'select', { options: ['none', 'submit', 'reset'] })],
    Label: [P('textAlign', 'TextAlign', 'Appearance', 'select', { options: ['left', 'center', 'right'] })],
    TextBox: [P('placeholder', 'Placeholder', 'Appearance', 'text'), P('password', 'Password', 'Behavior', 'bool'), P('multiline', 'Multiline', 'Behavior', 'bool'), P('readOnly', 'ReadOnly', 'Behavior', 'bool'), P('maxLength', 'MaxLength (0 = none)', 'Behavior', 'number', { min: 0, max: 100000 })],
    CheckBox: [P('checked', 'Checked', 'Behavior', 'bool')],
    RadioButton: [P('checked', 'Checked', 'Behavior', 'bool'), P('group', 'Group name', 'Behavior', 'text')],
    ComboBox: [P('items', 'Items (one per line)', 'Data', 'list'), P('selectedIndex', 'SelectedIndex', 'Data', 'number', { min: -1, max: 9999 })],
    ListBox: [P('items', 'Items (one per line)', 'Data', 'list'), P('selectedIndex', 'SelectedIndex', 'Data', 'number', { min: -1, max: 9999 })],
    DateTimePicker: [P('value', 'Value (YYYY-MM-DD)', 'Data', 'text')],
    NumericUpDown: [P('value', 'Value', 'Data', 'number'), P('min', 'Minimum', 'Data', 'number'), P('max', 'Maximum', 'Data', 'number'), P('step', 'Increment', 'Data', 'number')],
    LinkLabel: [P('href', 'Link (href)', 'Behavior', 'text')],
    PictureBox: [P('image', 'Image', 'Appearance', 'image'), P('sizeMode', 'SizeMode', 'Appearance', 'select', { options: ['normal', 'stretch', 'zoom', 'center', 'cover'] }), P('alt', 'AltText', 'Appearance', 'text')],
    ProgressBar: [P('value', 'Value', 'Data', 'number'), P('max', 'Maximum', 'Data', 'number')],
    HtmlBox: [P('html', 'HTML', 'Appearance', 'textarea')],
    Panel: [P('borderStyle', 'BorderStyle', 'Appearance', 'select', { options: ['none', 'fixedSingle'] })],
    DataGridView: [P('columns', 'Columns (one per line)', 'Data', 'list'), P('autoLoad', 'Load data at start', 'Data', 'bool')],
    Timer: [P('interval', 'Interval (ms)', 'Behavior', 'number', { min: 10, max: 3600000 }), P('enabledAtStart', 'Start automatically', 'Behavior', 'bool')]
  };
  /* Which common props make no sense per type */
  const HIDE = {
    TextBox: [], PictureBox: ['text', 'font', 'fontSize', 'bold', 'italic', 'foreColor'], ProgressBar: ['text', 'font', 'fontSize', 'bold', 'italic', 'foreColor'],
    HtmlBox: ['text'], Panel: ['text', 'dataField'], GroupBox: ['dataField'], DataGridView: ['text'],
    ComboBox: ['text'], ListBox: ['text'], DateTimePicker: ['text'], NumericUpDown: ['text'],
    Timer: ['text', 'font', 'fontSize', 'bold', 'italic', 'foreColor', 'backColor', 'radius', 'opacity', 'cssClass', 'enabled', 'visible', 'tabIndex', 'tooltip', 'dataField']
  };

  const FORM_PROPS = [
    P('name', '(Name)', 'Design', 'name'),
    P('title', 'Text (title bar)', 'Appearance', 'text'),
    P('showTitleBar', 'Show window frame', 'Appearance', 'bool'),
    P('backColor', 'BackColor', 'Appearance', 'color'),
    P('radius', 'BorderRadius (px)', 'Appearance', 'number', { min: 0, max: 60 }),
    P('font', 'Font', 'Appearance', 'select', { options: ['Segoe UI', 'Tahoma', 'Arial', 'Verdana', 'Georgia'] }),
    P('fontSize', 'Font size (pt)', 'Appearance', 'number', { min: 6, max: 24 }),
    P('opacity', 'Opacity (%)', 'Appearance', 'range', { min: 20, max: 100, step: 5 }),
    P('width', 'Width', 'Layout', 'number', { min: 120, max: 3000 }),
    P('height', 'Height', 'Layout', 'number', { min: 80, max: 4000 })
  ];
  const FORM_EVENTS = ['Load'];

  /* Map WinForms-style events to DOM events */
  const DOM_EVENT = {
    Click: 'click', DoubleClick: 'dblclick', MouseEnter: 'mouseenter', MouseLeave: 'mouseleave',
    TextChanged: 'input', KeyDown: 'keydown', Enter: 'focus', Leave: 'blur',
    CheckedChanged: 'change', SelectedIndexChanged: 'change', ValueChanged: 'change',
    CellClick: 'cellclick', RowEnter: 'rowenter', Tick: 'tick'
  };

  function propsFor(type) {
    const hide = HIDE[type] || [];
    const own = PROPS[type] || [];
    const ownKeys = own.map((p) => p.key);
    return PROPS._common.filter((p) => hide.indexOf(p.key) < 0 && ownKeys.indexOf(p.key) < 0).concat(own);
  }

  function create(type, x, y, existingNames) {
    const def = TYPES[type];
    let n = 1;
    while (existingNames.indexOf(def.prefix + n) >= 0) n++;
    const name = def.prefix + n;
    const props = Object.assign(U.clone(COMMON_PROPS), U.clone(def.props));
    if (props.text !== undefined && (type === 'Button' || type === 'Label' || type === 'CheckBox' || type === 'RadioButton' || type === 'GroupBox' || type === 'LinkLabel')) props.text = name;
    return { id: U.uid(), type, name, x: Math.round(x), y: Math.round(y), w: def.w, h: def.h, z: 0, props, events: {} };
  }

  /* ----- HTML for one control. opts.designer: inert preview; opts.images: name -> url; opts.native: PHP names ----- */
  function html(c, opts) {
    opts = opts || {};
    const p = c.props;
    const id = esc(c.name);
    const cls = (extra) => 'class="' + extra + (p.cssClass ? ' ' + esc(p.cssClass) : '') + '"';
    const dis = (!opts.designer && p.enabled === false) ? ' disabled' : '';
    const ti = (!opts.designer && p.tabIndex) ? ' tabindex="' + (+p.tabIndex) + '"' : '';
    const tip = p.tooltip ? ' title="' + esc(p.tooltip) + '"' : '';
    const inert = opts.designer ? ' tabindex="-1"' : '';
    const lastPart = p.dataField ? String(p.dataField).split('.').pop() : '';
    const col = /^[A-Za-z_][A-Za-z0-9_]*$/.test(lastPart) ? lastPart : '';
    const nm = opts.native && col ? ' name="' + esc(col) + '"' : (opts.native && opts.nameAll ? ' name="' + id + '"' : '');
    const phpVal = (fallback) => opts.native && col ? '<?= h($row[\'' + col.replace(/'/g, '') + '\'] ?? ' + phpStr(fallback) + ') ?>' : esc(fallback);
    const df = (!opts.designer && p.dataField && /^[A-Za-z_][\w]*\.[A-Za-z_][\w]*$/.test(p.dataField)) ? ' data-field="' + esc(p.dataField) + '"' : '';
    const base = ' id="' + id + '"' + tip + ti + dis + inert + df;
    const items = Array.isArray(p.items) ? p.items : [];
    switch (c.type) {
      case 'Button': {
        const t = p.action === 'submit' ? 'submit' : p.action === 'reset' ? 'reset' : 'button';
        return '<button' + base + ' ' + cls('wb-btn') + ' type="' + (opts.designer ? 'button' : t) + '"' + (opts.native ? ' name="' + id + '"' : '') + '>' + esc(p.text) + '</button>';
      }
      case 'Label':
        return '<label' + base + ' ' + cls('wb-lbl') + '>' + esc(p.text) + '</label>';
      case 'LinkLabel':
        return '<a' + base + ' ' + cls('wb-link') + ' href="' + esc(opts.designer ? '#' : (p.href || '#')) + '">' + esc(p.text) + '</a>';
      case 'TextBox':
        if (p.multiline) return '<textarea' + base + nm + ' ' + cls('wb-txt') + (p.placeholder ? ' placeholder="' + esc(p.placeholder) + '"' : '') + (p.readOnly || opts.designer ? ' readonly' : '') + (p.maxLength ? ' maxlength="' + (+p.maxLength) + '"' : '') + '>' + phpVal(p.text) + '</textarea>';
        return '<input' + base + nm + ' ' + cls('wb-txt') + ' type="' + (p.password ? 'password' : 'text') + '" value="' + phpVal(p.text) + '"' + (p.placeholder ? ' placeholder="' + esc(p.placeholder) + '"' : '') + (p.readOnly || opts.designer ? ' readonly' : '') + (p.maxLength ? ' maxlength="' + (+p.maxLength) + '"' : '') + '>';
      case 'CheckBox':
        return '<label' + base + ' ' + cls('wb-chk') + '><input type="checkbox"' + nm + (opts.native && col ? ' value="1"<?= !empty($row[\'' + col + '\']) ? \' checked\' : \'\' ?>' : (p.checked ? ' checked' : '')) +(opts.designer ? ' tabindex="-1"' : '') + '><span>' + esc(p.text) + '</span></label>';
      case 'RadioButton':
        return '<label' + base + ' ' + cls('wb-rdo') + '><input type="radio" name="' + esc(opts.native && col ? col : (p.group || 'group1')) + '"' + (opts.native && col ? ' value="' + esc(p.text) + '"' : '') + (p.checked ? ' checked' : '') + (opts.designer ? ' tabindex="-1"' : '') + '><span>' + esc(p.text) + '</span></label>';
      case 'ComboBox':
      case 'ListBox': {
        const sz = c.type === 'ListBox' ? ' size="' + Math.max(2, Math.floor((c.h - 4) / 17)) + '"' : '';
        const opt = items.map((it, i) => '<option' + (i === +p.selectedIndex ? ' selected' : '') + '>' + esc(it) + '</option>').join('');
        return '<select' + base + nm + ' ' + cls(c.type === 'ListBox' ? 'wb-lst' : 'wb-cbo') + sz + '>' + opt + '</select>';
      }
      case 'DateTimePicker':
        return '<input' + base + nm + ' ' + cls('wb-date') + ' type="date" value="' + esc(p.value || '') + '"' + (opts.designer ? ' readonly' : '') + '>';
      case 'NumericUpDown':
        return '<input' + base + nm + ' ' + cls('wb-num') + ' type="number" value="' + esc(p.value) + '" min="' + esc(p.min) + '" max="' + esc(p.max) + '" step="' + esc(p.step) + '"' + (opts.designer ? ' readonly' : '') + '>';
      case 'PictureBox': {
        const src = p.image && opts.images && opts.images[p.image] ? opts.images[p.image] : '';
        if (!src) return '<div' + base + ' ' + cls('wb-pic wb-pic-empty') + ' role="img" aria-label="' + esc(p.alt || 'Picture') + '"><span>' + (opts.designer ? 'PictureBox' : '') + '</span></div>';
        return '<img' + base + ' ' + cls('wb-pic fit-' + esc(p.sizeMode || 'zoom')) + ' src="' + esc(src) + '" alt="' + esc(p.alt || '') + '" draggable="false">';
      }
      case 'ProgressBar':
        return '<progress' + base + ' ' + cls('wb-prog') + ' value="' + esc(p.value) + '" max="' + esc(p.max || 100) + '"></progress>';
      case 'HtmlBox':
        return '<div' + base + ' ' + cls('wb-html') + '>' + (p.html || '') + '</div>';
      case 'GroupBox':
        return '<fieldset' + base + ' ' + cls('wb-grp') + '><legend>' + esc(p.text) + '</legend></fieldset>';
      case 'Panel':
        return '<div' + base + ' ' + cls('wb-pnl' + (p.borderStyle === 'none' ? ' no-border' : '')) + '></div>';
      case 'DataGridView': {
        const cols = Array.isArray(p.columns) && p.columns.length ? p.columns : ['Column1'];
        const head = '<thead><tr>' + cols.map((cn) => '<th>' + esc(cn) + '</th>').join('') + '</tr></thead>';
        let body = '';
        if (opts.designer) body = [1, 2, 3].map(() => '<tr>' + cols.map(() => '<td>&nbsp;</td>').join('') + '</tr>').join('');
        if (opts.native && opts.gridPhp) body = opts.gridPhp;
        return '<div' + base + ' ' + cls('wb-grid') + ' data-columns="' + esc(cols.join(',')) + '"><table>' + head + '<tbody>' + body + '</tbody></table></div>';
      }
      default:
        return '<div' + base + ' ' + cls('wb-unknown') + '></div>';
    }
  }

  function phpStr(s) { return "'" + String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"; }

  const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
  const RESERVED = ['Form', 'WB', 'data', 'api', 'MessageBox', 'window', 'document', 'form', 'this', 'class', 'function', 'var', 'let', 'const', 'return', 'new', 'delete', 'default', 'switch', 'case', 'if', 'else', 'for', 'while', 'do', 'in', 'of', 'try', 'catch', 'finally', 'throw', 'typeof', 'instanceof', 'void', 'yield', 'await', 'async', 'import', 'export', 'super', 'null', 'true', 'false', 'undefined', 'NaN', 'Infinity', 'eval', 'arguments'];
  function validName(n) { return NAME_RE.test(n) && RESERVED.indexOf(n) < 0; }

  window.WBControls = { TYPES, COMMON_PROPS, PROPS, FORM_PROPS, FORM_EVENTS, DOM_EVENT, propsFor, create, html, validName, phpStr };
})();
