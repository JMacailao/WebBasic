/* WebBasic - control types, their properties and events, and the HTML each one becomes */
(function () {
  'use strict';
  const esc = (v) => U.esc(v);

  /* Each type: name prefix, default size, default props, events (first = double-click default) */
  const TYPES = {
    Button:         { group: 'Common', prefix: 'btn', w: 80, h: 28, props: { text: 'Button', action: 'none', target: '', report: '' }, events: ['Click', 'MouseEnter', 'MouseLeave'] },
    Label:          { group: 'Common', prefix: 'lbl', w: 100, h: 20, props: { text: 'Label', textAlign: 'left' }, events: ['Click', 'DoubleClick'] },
    TextBox:        { group: 'Common', prefix: 'txt', w: 160, h: 24, props: { text: '', placeholder: '', password: false, multiline: false, readOnly: false, maxLength: 0, required: false, validate: 'none', pattern: '', minValue: '', maxValue: '', errorText: '' }, events: ['TextChanged', 'KeyDown', 'Enter', 'Leave'] },
    CheckBox:       { group: 'Common', prefix: 'chk', w: 130, h: 22, props: { text: 'CheckBox', checked: false, required: false, errorText: '' }, events: ['CheckedChanged', 'Click'] },
    RadioButton:    { group: 'Common', prefix: 'rdo', w: 130, h: 22, props: { text: 'RadioButton', checked: false, group: 'group1' }, events: ['CheckedChanged'] },
    ComboBox:       { group: 'Common', prefix: 'cbo', w: 160, h: 24, props: { items: ['Item 1', 'Item 2', 'Item 3'], selectedIndex: 0, listSource: '', valueMember: '', required: false, errorText: '' }, events: ['SelectedIndexChanged'] },
    ListBox:        { group: 'Common', prefix: 'lst', w: 160, h: 96, props: { items: ['Item 1', 'Item 2', 'Item 3'], selectedIndex: -1, listSource: '', valueMember: '', required: false, errorText: '' }, events: ['SelectedIndexChanged', 'DoubleClick'] },
    DateTimePicker: { group: 'Common', prefix: 'dtp', w: 160, h: 24, props: { value: '', required: false, minValue: '', maxValue: '', errorText: '' }, events: ['ValueChanged'] },
    NumericUpDown:  { group: 'Common', prefix: 'num', w: 100, h: 24, props: { value: 0, min: 0, max: 100, step: 1, required: false, errorText: '' }, events: ['ValueChanged'] },
    LinkLabel:      { group: 'Common', prefix: 'lnk', w: 100, h: 20, props: { text: 'LinkLabel', href: '#' }, events: ['Click'] },
    PictureBox:     { group: 'Common', prefix: 'pic', w: 120, h: 100, props: { image: '', sizeMode: 'zoom', alt: '' }, events: ['Click'] },
    ProgressBar:    { group: 'Common', prefix: 'prg', w: 160, h: 20, props: { value: 40, max: 100 }, events: [] },
    HtmlBox:        { group: 'Common', prefix: 'html', w: 200, h: 80, props: { html: '<b>Your HTML</b>' }, events: [] },
    RichTextBox:    { group: 'Common', prefix: 'rtb', w: 260, h: 120, props: { html: '', toolbar: true, readOnly: false, required: false, errorText: '' }, events: ['TextChanged'] },
    FileUpload:     { group: 'Common', prefix: 'upl', w: 260, h: 32, props: { text: 'Upload file', accept: 'image', multiple: false, maxSizeKB: 1024, shrinkImages: true, required: false, errorText: '' }, events: ['FileChosen'] },
    MenuStrip:      { group: 'Menus & toolbars', prefix: 'mnu', w: 300, h: 26, props: { items: ['File: New, Open, -, Exit', 'Help: About'], dock: 'Top' }, events: ['ItemClicked'] },
    StatusStrip:    { group: 'Menus & toolbars', prefix: 'sts', w: 300, h: 24, props: { items: ['Ready'], dock: 'Bottom' }, events: ['Click'] },
    GroupBox:       { group: 'Containers', prefix: 'grp', w: 240, h: 120, container: true, props: { text: 'GroupBox' }, events: [] },
    Panel:          { group: 'Containers', prefix: 'pnl', w: 240, h: 120, container: true, props: { borderStyle: 'fixedSingle', popup: false, popupClose: true, closeOutside: true, sharedPart: '' }, events: ['Click'] },
    TabControl:     { group: 'Containers', prefix: 'tab', w: 320, h: 200, container: true, tabs: true, props: { tabs: ['Page 1', 'Page 2'], selectedIndex: 0 }, events: ['SelectedIndexChanged'] },
    DataGridView:   { group: 'Data', prefix: 'dgv', w: 360, h: 150, props: { columns: ['id', 'name', 'email'], autoLoad: true, fillForm: true, exportButtons: false, masterControl: '', detailKey: '' }, events: ['CellClick', 'RowEnter'] },
    Chart:          { group: 'Data', prefix: 'cht', w: 320, h: 200, props: { chartType: 'bar', title: '', labels: ['Jan', 'Feb', 'Mar', 'Apr'], values: ['12', '19', '7', '15'], labelField: '', valueField: '', autoLoad: false }, events: ['Click'] },
    Timer:          { group: 'Components', prefix: 'tmr', w: 0, h: 0, nonVisual: true, props: { interval: 1000, enabledAtStart: false }, events: ['Tick'] }
  };

  const COMMON_PROPS = { icon: '', iconPos: 'before', iconSize: 16, font: '', fontSize: 9, bold: false, italic: false, foreColor: '', backColor: '', enabled: true, visible: true, showEffect: 'none', opacity: 100, radius: 0, tabIndex: 0, tooltip: '', cssClass: '', dataField: '', dock: 'None', anchor: 'Top, Left' };

  /* Property grid rows */
  const P = (key, label, group, type, extra) => Object.assign({ key, label, group, type }, extra || {});
  const REQ = (label) => P('required', label || 'Required', 'Validation', 'bool');
  const ERR = P('errorText', 'Error message', 'Validation', 'text', { hint: 'Empty = a standard message' });
  const LOOKUP = [
    P('listSource', 'ListSource (table.column)', 'Data', 'text', { hint: 'Fill the list from a table, for example categories.name' }),
    P('valueMember', 'ValueMember (column to save)', 'Data', 'text', { hint: 'Empty = save the shown text. id = save the row id' })
  ];
  /* When clicked: what a button does without code. Which one: a control, a page or a table, by the action. */
  const ACTIONS = [['none', '(nothing: use code)'], ['show', 'Show a control or panel'], ['hide', 'Hide a control or panel'], ['toggle', 'Show or hide (each click)'], ['open', 'Open a page'],
    ['new', 'New record (clear the boxes)'], ['save', 'Save the record'], ['delete', 'Delete the record'], ['close', 'Close the pop-up it is in'], ['print', 'Print this page'], ['report', 'Print a report'], ['submit', 'Submit (PHP pages)'], ['reset', 'Clear the boxes (no checks)']];
  const ACT_LABEL = ACTIONS.slice(0, 9);
  const WHEN = P('action', 'When clicked', 'When clicked', 'select', { options: ACTIONS, hint: 'Works with no code. Your Click code still runs too' });
  const WHEN_SHORT = P('action', 'When clicked', 'When clicked', 'select', { options: ACT_LABEL });
  const TARGET = P('target', 'Which one', 'When clicked', 'target', { hint: 'The control, page or table the action is for' });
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
      P('icon', 'Icon (picture)', 'Icon', 'image', { hint: 'A picture from Images. Upload… adds a new one.' }),
      P('iconPos', 'Icon place', 'Icon', 'select', { options: ['before', 'after', 'top', 'background'] }),
      P('iconSize', 'Icon size (px)', 'Icon', 'number', { min: 8, max: 256 }),
      P('dock', 'Dock', 'Layout', 'select', { options: ['None', 'Top', 'Bottom', 'Left', 'Right', 'Fill'] }),
      P('anchor', 'Anchor', 'Layout', 'anchor'),
      P('enabled', 'Enabled', 'Behavior', 'bool'),
      P('visible', 'Visible (shown when the page opens)', 'Behavior', 'bool', { hint: 'Off = hidden at the start. Show it with a button (When clicked = Show) or code: pnl1.visible = true' }),
      P('showEffect', 'Show effect', 'Behavior', 'select', { options: [['none', 'none'], ['fade', 'Fade in'], ['slide-down', 'Slide down'], ['slide-up', 'Slide up'], ['slide-left', 'Slide from the right'], ['slide-right', 'Slide from the left'], ['zoom', 'Zoom in']], hint: 'How it appears when it is shown' }),
      P('tabIndex', 'TabIndex', 'Behavior', 'number', { min: 0, max: 999 }),
      P('tooltip', 'ToolTip', 'Behavior', 'text'),
      P('dataField', 'DataField', 'Data', 'text', { hint: 'table.column, for example customers.name' })
    ],
    Button: [P('hoverBackColor', 'Hover BackColor', 'Appearance', 'color', { hint: 'Color when the mouse is over it' }), P('hoverForeColor', 'Hover ForeColor (text)', 'Appearance', 'color'), WHEN, TARGET, P('report', 'Report to print', 'When clicked', 'text', { hint: 'Report name, for example SalesReport' })],
    Label: [P('hoverBackColor', 'Hover BackColor', 'Appearance', 'color', { hint: 'Color when the mouse is over it' }), P('hoverForeColor', 'Hover ForeColor (text)', 'Appearance', 'color'), P('textAlign', 'TextAlign', 'Appearance', 'select', { options: ['left', 'center', 'right'] }), WHEN_SHORT, TARGET],
    TextBox: [P('hoverBackColor', 'Hover BackColor', 'Appearance', 'color', { hint: 'Color when the mouse is over it' }), P('hoverForeColor', 'Hover ForeColor (text)', 'Appearance', 'color'), P('placeholder', 'Placeholder', 'Appearance', 'text'), P('password', 'Password', 'Behavior', 'bool'), P('multiline', 'Multiline', 'Behavior', 'bool'), P('readOnly', 'ReadOnly', 'Behavior', 'bool'), P('maxLength', 'MaxLength (0 = none)', 'Behavior', 'number', { min: 0, max: 100000 }),
      REQ(), P('validate', 'Must be', 'Validation', 'select', { options: ['none', 'email', 'phone', 'number', 'integer', 'date', 'url', 'pattern'] }),
      P('pattern', 'Pattern (regular expression)', 'Validation', 'text', { hint: 'Used when Must be = pattern, for example ^[A-Z]{3}-\\d{4}$' }),
      P('minValue', 'Min (length, or value for numbers)', 'Validation', 'text'), P('maxValue', 'Max (length, or value for numbers)', 'Validation', 'text'), ERR],
    CheckBox: [P('checked', 'Checked', 'Behavior', 'bool'), REQ('Must be checked'), ERR],
    RadioButton: [P('checked', 'Checked', 'Behavior', 'bool'), P('group', 'Group name', 'Behavior', 'text')],
    ComboBox: [P('items', 'Items (one per line)', 'Data', 'list'), P('selectedIndex', 'SelectedIndex', 'Data', 'number', { min: -1, max: 9999 })].concat(LOOKUP, [REQ('Required (must pick one)'), ERR]),
    ListBox: [P('items', 'Items (one per line)', 'Data', 'list'), P('selectedIndex', 'SelectedIndex', 'Data', 'number', { min: -1, max: 9999 })].concat(LOOKUP, [REQ('Required (must pick one)'), ERR]),
    FileUpload: [P('accept', 'Files allowed', 'Behavior', 'select', { options: ['image', 'pdf', 'document', 'any'], hint: 'image = pictures. document = PDF, Word, Excel, text' }), P('multiple', 'Choose more than one', 'Behavior', 'bool'), P('maxSizeKB', 'Largest file (KB)', 'Behavior', 'number', { min: 10, max: 20480, hint: 'Files are saved with the record, so keep them small. 1024 KB = 1 MB' }), P('shrinkImages', 'Make big photos smaller', 'Behavior', 'bool', { hint: 'Photos wider or taller than 1600 px are made smaller before saving' }), REQ('Required (a file must be chosen)'), ERR],
    DateTimePicker: [P('value', 'Value (YYYY-MM-DD)', 'Data', 'text'), REQ(), P('minValue', 'Earliest date (YYYY-MM-DD or today)', 'Validation', 'text'), P('maxValue', 'Latest date (YYYY-MM-DD or today)', 'Validation', 'text'), ERR],
    NumericUpDown: [P('value', 'Value', 'Data', 'number'), P('min', 'Minimum', 'Data', 'number'), P('max', 'Maximum', 'Data', 'number'), P('step', 'Increment', 'Data', 'number'), REQ(), ERR],
    LinkLabel: [P('href', 'Link (href)', 'Behavior', 'text')],
    PictureBox: [P('image', 'Image', 'Appearance', 'image'), P('sizeMode', 'SizeMode', 'Appearance', 'select', { options: ['normal', 'stretch', 'zoom', 'center', 'cover'] }), P('alt', 'AltText', 'Appearance', 'text'), WHEN_SHORT, TARGET],
    ProgressBar: [P('value', 'Value', 'Data', 'number'), P('max', 'Maximum', 'Data', 'number')],
    HtmlBox: [P('html', 'HTML', 'Appearance', 'textarea')],
    RichTextBox: [P('html', 'Text (HTML)', 'Appearance', 'textarea'), P('toolbar', 'Show toolbar', 'Appearance', 'bool'), P('readOnly', 'ReadOnly', 'Behavior', 'bool'), REQ(), ERR],
    MenuStrip: [P('items', 'Menus (one per line: Menu: Item, Item)', 'Data', 'list', { hint: 'Item => FormName opens that form' })],
    StatusStrip: [P('items', 'Panels (one per line)', 'Data', 'list')],
    TabControl: [P('tabs', 'Tab pages (one per line)', 'Data', 'list'), P('selectedIndex', 'SelectedIndex', 'Behavior', 'number', { min: 0, max: 50 })],
    Chart: [P('chartType', 'ChartType', 'Appearance', 'select', { options: ['bar', 'line', 'pie', 'doughnut'] }), P('title', 'Title', 'Appearance', 'text'), P('labels', 'Labels (one per line)', 'Data', 'list'), P('values', 'Values (one per line)', 'Data', 'list'), P('labelField', 'LabelField (from DataField table)', 'Data', 'text'), P('valueField', 'ValueField', 'Data', 'text'), P('autoLoad', 'Load data at start', 'Data', 'bool')],
    Panel: [P('borderStyle', 'BorderStyle', 'Appearance', 'select', { options: ['none', 'fixedSingle'] }),
      P('popup', 'Show as a pop-up', 'Pop-up', 'bool', { hint: 'Opens in the middle of the screen with the page dimmed behind it. Hidden until a button shows it' }),
      P('popupClose', 'Show a close button (X)', 'Pop-up', 'bool'),
      P('closeOutside', 'Close by clicking outside or Esc', 'Pop-up', 'bool'),
      P('sharedPart', 'Shared part name', 'Shared part', 'text', { hint: 'Give it a name, like Header, to use it on other pages from the toolbox. A change copies to every page that has it' })],
    DataGridView: [P('columns', 'Columns (one per line)', 'Data', 'list'), P('autoLoad', 'Load data at start', 'Data', 'bool'), P('fillForm', 'Clicking a row fills the boxes', 'Data', 'bool', { hint: 'Shows the row in the boxes with the same table, ready for Save or Delete' }),
      P('exportButtons', 'Show Print, CSV and Excel buttons', 'Appearance', 'bool'),
      P('masterControl', 'Master (grid or list name)', 'Master-detail', 'text', { hint: 'Show only rows that belong to the row picked there, for example dgvCustomers' }),
      P('detailKey', 'DetailKey (column with the master id)', 'Master-detail', 'text', { hint: 'For example customer_id' })],
    Timer: [P('interval', 'Interval (ms)', 'Behavior', 'number', { min: 10, max: 3600000 }), P('enabledAtStart', 'Start automatically', 'Behavior', 'bool')]
  };
  /* Which common props make no sense per type */
  const HIDE = {
    TextBox: [], PictureBox: ['text', 'font', 'fontSize', 'bold', 'italic', 'foreColor', 'icon', 'iconPos', 'iconSize'], ProgressBar: ['text', 'font', 'fontSize', 'bold', 'italic', 'foreColor'],
    HtmlBox: ['text'], Panel: ['text', 'dataField'], GroupBox: ['dataField'], DataGridView: ['text'],
    RichTextBox: ['text'], MenuStrip: ['text', 'dataField'], StatusStrip: ['text', 'dataField'], TabControl: ['text', 'dataField'], Chart: ['text'],
    ComboBox: ['text'], ListBox: ['text'], DateTimePicker: ['text'], NumericUpDown: ['text'],
    Timer: ['icon', 'iconPos', 'iconSize', 'dock', 'anchor', 'text', 'font', 'fontSize', 'bold', 'italic', 'foreColor', 'backColor', 'radius', 'opacity', 'cssClass', 'enabled', 'visible', 'showEffect', 'tabIndex', 'tooltip', 'dataField']
  };

  const FORM_PROPS = [
    P('name', '(Name)', 'Design', 'name'),
    P('title', 'Text (title bar)', 'Appearance', 'text'),
    P('showTitleBar', 'Show window frame', 'Appearance', 'bool'),
    P('backColor', 'BackColor', 'Appearance', 'color'),
    P('pageBg', 'Page background color (whole window)', 'Appearance', 'color'),
    P('pageFg', 'Page text color', 'Appearance', 'color'),
    P('radius', 'BorderRadius (px)', 'Appearance', 'number', { min: 0, max: 60 }),
    P('font', 'Font', 'Appearance', 'select', { options: ['Segoe UI', 'Tahoma', 'Arial', 'Verdana', 'Georgia'] }),
    P('fontSize', 'Font size (pt)', 'Appearance', 'number', { min: 6, max: 24 }),
    P('opacity', 'Opacity (%)', 'Appearance', 'range', { min: 20, max: 100, step: 5 }),
    P('width', 'Width', 'Layout', 'number', { min: 120, max: 3000 }),
    P('height', 'Height', 'Layout', 'number', { min: 80, max: 4000 }),
    P('fillWindow', 'Fill the browser window', 'Layout', 'bool'),
    P('requireSignIn', 'Requires sign-in', 'Security', 'bool'),
    P('roles', 'Allowed roles (empty = any)', 'Security', 'text', { hint: 'admin, staff' }),
    P('lang', '<html lang> (language)', 'Page (<head>)', 'text', { hint: 'en, fil, es…' }),
    P('metaDescription', '<meta> description', 'Page (<head>)', 'textarea', { hint: 'Shown by search engines' }),
    P('metaKeywords', '<meta> keywords', 'Page (<head>)', 'text'),
    P('metaAuthor', '<meta> author', 'Page (<head>)', 'text'),
    P('themeColor', '<meta> theme-color', 'Page (<head>)', 'color'),
    P('headLinks', '<link> stylesheets, fonts and icons (one URL per line)', 'Page (<head>)', 'list', { hint: 'A .css address becomes a stylesheet; .ico, .png or .svg becomes the tab icon' }),
    P('headScripts', '<script src> files (one URL per line)', 'Page (<head>)', 'list', { hint: 'Loaded before your code, for example a chart library' }),
    P('headExtra', 'More <head> tags (meta, link)', 'Page (<head>)', 'textarea', { hint: 'Only <meta> and <link> tags are kept' })
  ];
  const FORM_EVENTS = ['Load'];

  /* Map WinForms-style events to DOM events */
  const DOM_EVENT = {
    Click: 'click', DoubleClick: 'dblclick', MouseEnter: 'mouseenter', MouseLeave: 'mouseleave',
    TextChanged: 'input', KeyDown: 'keydown', Enter: 'focus', Leave: 'blur',
    CheckedChanged: 'change', SelectedIndexChanged: 'change', ValueChanged: 'change',
    CellClick: 'cellclick', RowEnter: 'rowenter', FileChosen: 'filechosen', Tick: 'tick', ItemClicked: 'itemclicked'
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
    /* hidden when the page opens (a class, so .visible = true can show it again); pop-ups always start hidden */
    const popup = c.type === 'Panel' && !!p.popup;
    const hideCls = !opts.designer && (p.visible === false || popup) ? ' wb-hide' : '';
    const cls = (extra) => 'class="' + extra + hideCls + (p.cssClass ? ' ' + esc(p.cssClass) : '') + '"';
    const dis = (!opts.designer && p.enabled === false) ? ' disabled' : '';
    const ti = (!opts.designer && p.tabIndex) ? ' tabindex="' + (+p.tabIndex) + '"' : '';
    const tip = p.tooltip ? ' title="' + esc(p.tooltip) + '"' : '';
    const inert = opts.designer ? ' tabindex="-1"' : '';
    const lastPart = p.dataField ? String(p.dataField).split('.').pop() : '';
    const col = /^[A-Za-z_][A-Za-z0-9_]*$/.test(lastPart) ? lastPart : '';
    const nm = opts.native && col ? ' name="' + esc(col) + '"' : (opts.native && opts.nameAll ? ' name="' + id + '"' : '');
    const phpVal = (fallback) => opts.native && col ? '<?= h($row[\'' + col.replace(/'/g, '') + '\'] ?? ' + phpStr(fallback) + ') ?>' : esc(fallback);
    const df = (!opts.designer && p.dataField && /^[A-Za-z_][\w]*\.[A-Za-z_][\w]*$/.test(p.dataField)) ? ' data-field="' + esc(p.dataField) + '"' : '';
    /* validation and data hints, read by the runtime (not in the designer) */
    let vd = '';
    if (!opts.designer) {
      if (p.required) vd += ' data-required="1"';
      if (p.validate && p.validate !== 'none') vd += ' data-validate="' + esc(p.validate) + '"';
      if (p.validate === 'pattern' && p.pattern) vd += ' data-pattern="' + esc(p.pattern) + '"';
      if (p.minValue !== undefined && String(p.minValue).trim() !== '') vd += ' data-min="' + esc(String(p.minValue).trim()) + '"';
      if (p.maxValue !== undefined && String(p.maxValue).trim() !== '') vd += ' data-max="' + esc(String(p.maxValue).trim()) + '"';
      if (vd && p.errorText) vd += ' data-error="' + esc(p.errorText) + '"';
      if (p.listSource && /^[A-Za-z_]\w*\.[A-Za-z_]\w*$/.test(p.listSource)) vd += ' data-list-source="' + esc(p.listSource) + '"' + (p.valueMember && /^[A-Za-z_]\w*$/.test(p.valueMember) ? ' data-value-member="' + esc(p.valueMember) + '"' : '');
      if (p.action && p.action !== 'none' && p.action !== 'submit' && p.action !== 'reset' && ACTIONS.some((a) => a[0] === p.action)) {
        vd += ' data-action="' + p.action + '"' + (p.report ? ' data-report="' + esc(p.report) + '"' : '') + (p.target && /^[A-Za-z_][\w]*$/.test(p.target) ? ' data-target="' + esc(p.target) + '"' : '');
      }
      if (p.showEffect && p.showEffect !== 'none') vd += ' data-effect="' + esc(p.showEffect) + '"';
      if (c.type === 'DataGridView' && p.fillForm) vd += ' data-fill-form="1"';
      if (c.type === 'DataGridView') {
        const t = String(p.dataField || '').split('.')[0];
        if (/^[A-Za-z_]\w*$/.test(t)) vd += ' data-table="' + esc(t) + '"';
        if (p.exportButtons) vd += ' data-export="1"';
        if (p.masterControl && /^[A-Za-z_]\w*$/.test(p.masterControl)) vd += ' data-master="' + esc(p.masterControl) + '"' + (p.detailKey && /^[A-Za-z_]\w*$/.test(p.detailKey) ? ' data-detail-key="' + esc(p.detailKey) + '"' : '');
      }
    }
    const base = ' id="' + id + '"' + tip + ti + dis + inert + df + vd;
    const items = Array.isArray(p.items) ? p.items : [];
    switch (c.type) {
      case 'Button': {
        const t = p.action === 'submit' || (opts.native && p.action === 'save') ? 'submit' : p.action === 'reset' ? 'reset' : 'button';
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
      case 'FileUpload': {
        const acc = { image: 'image/*', pdf: 'application/pdf,.pdf', document: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.rtf,.odt,.ods' }[p.accept] || '';
        const kb = Math.max(10, Math.round(+p.maxSizeKB || 1024));
        const extra = opts.designer ? '' : ' data-max-kb="' + kb + '"' + (p.multiple ? ' data-multiple="1"' : '') + (p.shrinkImages !== false ? ' data-shrink="1"' : '');
        const file = opts.designer ? '' : '<input type="file" class="wb-upl-input"' + (acc ? ' accept="' + acc + '"' : '') + (p.multiple ? ' multiple' : '') + (dis ? ' disabled' : '') + '>';
        const keep = opts.native && col ? '<input type="hidden"' + nm + ' value="' + phpVal('') + '">' : '';
        return '<div' + base + ' ' + cls('wb-upl') + extra + '><label class="wb-btn wb-upl-btn">' + file + '<span>' + esc(p.text || 'Upload file') + '</span></label><img class="wb-upl-thumb" alt="" hidden><span class="wb-upl-name" data-empty="No file chosen">No file chosen</span>' + keep + '</div>';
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
        return '<div' + base + ' ' + cls('wb-html') + '>' + (opts.designer && window.WBControls.safeHtml ? window.WBControls.safeHtml(p.html || '') : (p.html || '')) + '</div>';
      case 'RichTextBox':
        return '<div' + base + ' ' + cls('wb-rtb') + '>' + (p.toolbar ? '<div class="wb-rtb-bar" role="toolbar"><button type="button" data-cmd="bold" title="Bold"><b>B</b></button><button type="button" data-cmd="italic" title="Italic"><i>I</i></button><button type="button" data-cmd="underline" title="Underline"><u>U</u></button><button type="button" data-cmd="insertUnorderedList" title="Bullets">&#8226;</button></div>' : '') +
          '<div class="wb-rtb-body"' + (opts.designer || p.readOnly ? '' : ' contenteditable="true"') + ' role="textbox" aria-multiline="true">' + (opts.designer && window.WBControls.safeHtml ? window.WBControls.safeHtml(p.html || '') : (p.html || '')) + '</div></div>';
      case 'MenuStrip': {
        const menus = parseMenus(p.items);
        return '<nav' + base + ' ' + cls('wb-menu') + ' data-items="' + esc(JSON.stringify(menus)) + '">' + menus.map((m) => '<button type="button" class="wb-menu-top"' + (opts.designer ? ' tabindex="-1"' : '') + '>' + esc(m.text) + '</button>').join('') + '</nav>';
      }
      case 'StatusStrip':
        return '<div' + base + ' ' + cls('wb-status') + ' role="status">' + items.map((t) => '<span>' + esc(t) + '</span>').join('') + '</div>';
      case 'GroupBox':
        return '<div' + base + ' ' + cls('wb-grp') + ' role="group" aria-label="' + esc(p.text) + '"><span class="wb-grp-title">' + esc(p.text) + '</span>' + (opts.inner || '') + '</div>';
      case 'Panel': {
        if (!popup) return '<div' + base + ' ' + cls('wb-pnl' + (p.borderStyle === 'none' ? ' no-border' : '')) + '>' + (opts.inner || '') + '</div>';
        if (opts.designer) return '<div' + base + ' ' + cls('wb-pnl wb-popup-design' + (p.borderStyle === 'none' ? ' no-border' : '')) + '>' + (opts.inner || '') + '</div>';
        const x = p.popupClose !== false ? '<button type="button" class="wb-popup-x" aria-label="Close" title="Close">&#10005;</button>' : '';
        return '<div' + base + ' ' + cls('wb-pnl wb-popup' + (p.borderStyle === 'none' ? ' no-border' : '')) + ' role="dialog" aria-modal="true"' + (p.closeOutside !== false ? ' data-close-outside="1"' : '') + '>' + x + (opts.inner || '') + '</div>';
      }
      case 'TabControl': {
        const tabs = Array.isArray(p.tabs) && p.tabs.length ? p.tabs : ['Page 1'];
        const act = opts.activePage != null ? opts.activePage : Math.min(+p.selectedIndex || 0, tabs.length - 1);
        return '<div' + base + ' ' + cls('wb-tabs') + '><div class="wb-tabhead" role="tablist">' +
          tabs.map((t, i) => '<button type="button" role="tab" data-page="' + i + '" aria-selected="' + (i === act) + '"' + (opts.designer ? ' tabindex="-1"' : '') + '>' + esc(t) + '</button>').join('') + '</div>' +
          tabs.map((t, i) => '<div class="wb-tabpage" role="tabpanel" data-page="' + i + '"' + (i === act ? '' : ' hidden') + '>' + ((opts.pages && opts.pages[i]) || '') + '</div>').join('') + '</div>';
      }
      case 'Chart':
        return '<div' + base + ' ' + cls('wb-chart') + ' data-type="' + esc(p.chartType || 'bar') + '" data-title="' + esc(p.title || '') + '" data-labels="' + esc(JSON.stringify(p.labels || [])) + '" data-values="' + esc(JSON.stringify(p.values || [])) + '"' + (p.labelField ? ' data-label-field="' + esc(p.labelField) + '"' : '') + (p.valueField ? ' data-value-field="' + esc(p.valueField) + '"' : '') + ' role="img" aria-label="' + esc(p.title || 'Chart') + '">' + chartSvg(c.w, c.h, p.chartType, p.labels, p.values, p.title) + '</div>';
      case 'DataGridView': {
        const cols = Array.isArray(p.columns) && p.columns.length ? p.columns : ['Column1'];
        const head = '<thead><tr>' + cols.map((cn) => '<th>' + esc(cn) + '</th>').join('') + '</tr></thead>';
        let body = '';
        if (opts.designer) body = [1, 2, 3].map(() => '<tr>' + cols.map(() => '<td>&nbsp;</td>').join('') + '</tr>').join('');
        if (opts.native && opts.gridPhp) body = opts.gridPhp;
        const bar = p.exportButtons ? '<div class="wb-grid-bar"><button type="button" data-x="print"' + (opts.designer ? ' tabindex="-1"' : '') + '>Print</button><button type="button" data-x="csv"' + (opts.designer ? ' tabindex="-1"' : '') + '>CSV</button><button type="button" data-x="xlsx"' + (opts.designer ? ' tabindex="-1"' : '') + '>Excel</button></div>' : '';
        return '<div' + base + ' ' + cls('wb-grid' + (p.exportButtons ? ' has-bar' : '')) + ' data-columns="' + esc(cols.join(',')) + '">' + bar + '<table>' + head + '<tbody>' + body + '</tbody></table></div>';
      }
      default:
        if (window.WBControls.renderTag && String(c.type).indexOf('Tag_') === 0 && TYPES[c.type] && TYPES[c.type].tag) return window.WBControls.renderTag(c, opts, { base, cls, nm });
        return '<div' + base + ' ' + cls('wb-unknown') + '></div>';
    }
  }

  /* "File: New, Open, -, Exit" -> { text: 'File', items: [{ text: 'New' }, ...] }; "Orders => OrdersForm" opens a form */
  function parseMenus(lines) {
    return (Array.isArray(lines) ? lines : []).map((line) => {
      const i = String(line).indexOf(':');
      const top = (i < 0 ? line : line.slice(0, i)).trim();
      const rest = i < 0 ? '' : line.slice(i + 1);
      return {
        text: top,
        items: rest.split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
          const m = s.split('=>');
          return { text: m[0].trim(), form: m[1] ? m[1].trim() : '' };
        })
      };
    }).filter((m) => m.text);
  }

  /* A small SVG chart. Self-contained so it can also be copied into exported projects. */
  function chartSvg(w, h, type, labels, values, title) {
    var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var C = ['#0067c0', '#e8a33d', '#0f7b0f', '#c42b1c', '#5b3fa8', '#038387', '#ca5010', '#8764b8'];
    labels = labels || []; values = (values || []).map(function (v) { return Number(v) || 0; });
    var n = Math.max(labels.length, values.length);
    var top = title ? 26 : 10, left = 36, bottom = 24, right = 10;
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" style="display:block">';
    s += '<rect width="' + w + '" height="' + h + '" fill="#fff"/>';
    if (title) s += '<text x="' + (w / 2) + '" y="17" text-anchor="middle" font-size="12" font-weight="600" fill="#1b1b1b">' + E(title) + '</text>';
    if (!n) return s + '<text x="' + (w / 2) + '" y="' + (h / 2) + '" text-anchor="middle" font-size="11" fill="#777">No data</text></svg>';
    if (type === 'pie' || type === 'doughnut') {
      var tot = values.reduce(function (a, b) { return a + Math.max(0, b); }, 0) || 1, cx = w / 2 - 40, cy = (h + top) / 2, r = Math.max(10, Math.min(w - 120, h - top - 10) / 2), a0 = -Math.PI / 2;
      values.forEach(function (v, i) {
        var a1 = a0 + Math.max(0, v) / tot * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0;
        if (v > 0) s += '<path d="M' + cx + ' ' + cy + ' L' + (cx + r * Math.cos(a0)) + ' ' + (cy + r * Math.sin(a0)) + ' A' + r + ' ' + r + ' 0 ' + big + ' 1 ' + (cx + r * Math.cos(a1)) + ' ' + (cy + r * Math.sin(a1)) + ' Z" fill="' + C[i % C.length] + '" stroke="#fff"/>';
        a0 = a1;
      });
      if (type === 'doughnut') s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.55) + '" fill="#fff"/>';
      labels.forEach(function (l, i) { s += '<rect x="' + (cx + r + 16) + '" y="' + (top + 4 + i * 16) + '" width="10" height="10" fill="' + C[i % C.length] + '"/><text x="' + (cx + r + 30) + '" y="' + (top + 13 + i * 16) + '" font-size="11" fill="#1b1b1b">' + E(l) + '</text>'; });
      return s + '</svg>';
    }
    var max = Math.max.apply(null, values.concat([0])) || 1, ph = h - top - bottom, pw = w - left - right, step = pw / n;
    for (var g = 0; g <= 4; g++) {
      var gy = top + ph - ph * g / 4;
      s += '<line x1="' + left + '" x2="' + (w - right) + '" y1="' + gy + '" y2="' + gy + '" stroke="#e5e5e5"/><text x="' + (left - 4) + '" y="' + (gy + 4) + '" text-anchor="end" font-size="10" fill="#5f5f5f">' + Math.round(max * g / 4 * 10) / 10 + '</text>';
    }
    if (type === 'line') {
      var pts = values.map(function (v, i) { return (left + step * i + step / 2) + ',' + (top + ph - ph * Math.max(0, v) / max); });
      s += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + C[0] + '" stroke-width="2"/>';
      pts.forEach(function (p) { var xy = p.split(','); s += '<circle cx="' + xy[0] + '" cy="' + xy[1] + '" r="3" fill="' + C[0] + '"/>'; });
    } else {
      values.forEach(function (v, i) { var bh = ph * Math.max(0, v) / max; s += '<rect x="' + (left + step * i + step * 0.18) + '" y="' + (top + ph - bh) + '" width="' + (step * 0.64) + '" height="' + bh + '" fill="' + C[0] + '" rx="2"/>'; });
    }
    labels.forEach(function (l, i) { s += '<text x="' + (left + step * i + step / 2) + '" y="' + (h - 8) + '" text-anchor="middle" font-size="10" fill="#3b3b3b">' + E(l) + '</text>'; });
    return s + '</svg>';
  }

  function phpStr(s) { return "'" + String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"; }

  const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
  const RESERVED = ['Form', 'WB', 'data', 'api', 'MessageBox', 'window', 'document', 'form', 'this', 'class', 'function', 'var', 'let', 'const', 'return', 'new', 'delete', 'default', 'switch', 'case', 'if', 'else', 'for', 'while', 'do', 'in', 'of', 'try', 'catch', 'finally', 'throw', 'typeof', 'instanceof', 'void', 'yield', 'await', 'async', 'import', 'export', 'super', 'null', 'true', 'false', 'undefined', 'NaN', 'Infinity', 'eval', 'arguments'];
  function validName(n) { return NAME_RE.test(n) && RESERVED.indexOf(n) < 0; }

  window.WBControls = { ACTIONS, parseMenus, chartSvg, TYPES, COMMON_PROPS, PROPS, HIDE, FORM_PROPS, FORM_EVENTS, DOM_EVENT, propsFor, create, html, validName, phpStr };
})();
