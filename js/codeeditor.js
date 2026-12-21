/* WebBasic - code editor (CodeMirror 5): colors, line numbers, brackets, and autocomplete
   for the form's controls, their properties, and WebBasic helpers. */
(function () {
  'use strict';
  const C = window.WBControls;
  const CE = {};
  window.WBCode = CE;

  const COMMON = ['text', 'value', 'enabled', 'visible', 'backColor', 'foreColor', 'opacity', 'radius', 'focus()', 'on(event, handler)', 'el', 'name'];
  const BY_TYPE = {
    CheckBox: ['checked'], RadioButton: ['checked'],
    ComboBox: ['items', 'selectedIndex', 'selectedItem', 'selectedValue', 'loadItems()'], ListBox: ['items', 'selectedIndex', 'selectedItem', 'selectedValue', 'loadItems()'],
    DataGridView: ['dataSource', 'rows', 'selectedRow', 'selectedIndex', 'columns', 'addRow(row)', 'removeRow(index)', 'clearRows()', 'sum(column)', 'exportCsv(fileName)', 'exportExcel(fileName)', 'print(title)', 'toCsv()', 'loadDetail()'],
    PictureBox: ['image'], RichTextBox: ['html'], HtmlBox: ['html'], ProgressBar: ['value'],
    TabControl: ['selectedIndex'], StatusStrip: ['setPanel(index, text)'],
    Chart: ['setData(labels, values)', 'dataSource', 'redraw()'],
    Timer: ['start()', 'stop()', 'interval', 'enabled']
  };
  const OBJ = {
    Form: ['getRecord(table)', 'setRecord(row, table)', 'save(table)', 'remove(table)', 'clear(table)', 'validate(table)', 'clearErrors()', 'loadLists()', 'print()', 'currentId', 'title', 'args', 'open(formName, args)', 'close()', 'ctl(name)', 'el'],
    data: ['list(table)', 'get(table, id)', 'where(table, column, value)', 'insert(table, record)', 'update(table, id, record)', 'remove(table, id)', 'client', 'provider'],
    Report: ['show(name, rows, values)', 'print(name, rows, values)', 'html(name, rows, values)', 'rows(name, filter)', 'list'],
    auth: ['signIn(email, password)', 'signUp(email, password)', 'signOut()', 'current()', 'require(roles)', 'user', 'role'],
    MessageBox: ['show(text, title)', 'confirm(text, title)'],
    WB: ['open(formName, args)', 'form(name)', 'MessageBox', 'data', 'auth', 'Report', 'download(fileName, blob)'],
    e: ['row', 'rowIndex', 'column', 'key', 'item', 'text', 'preventDefault()', 'target']
  };
  const KEYWORDS = ['async', 'await', 'function', 'const', 'let', 'var', 'if', 'else', 'for', 'of', 'in', 'while', 'return', 'try', 'catch', 'finally', 'true', 'false', 'null', 'new', 'typeof'];
  const GLOBALS = ['Form', 'data', 'auth', 'MessageBox', 'Report', 'WB', 'sender', 'e', 'console.log()', 'JSON', 'Math', 'Number', 'String', 'Date', 'setTimeout()'];

  function insertText(item) {
    const i = item.indexOf('(');
    if (i < 0) return item;
    return item.slice(i + 1, i + 2) === ')' ? item : item.slice(0, i + 1);
  }

  /* members of plain HTML tags */
  function tagMembers(t) {
    const m = ['tag', 'html', 'attr(name, value)'];
    if (/^(input|textarea|select)$/.test(t)) m.push('value', 'checked', 'placeholder');
    if (t === 'select' || t === 'ul' || t === 'ol' || t === 'dl') m.push('items');
    if (t === 'table') m.push('rows');
    if (t === 'progress' || t === 'meter') m.push('value', 'max');
    if (t === 'a') m.push('href');
    if (t === 'img' || t === 'iframe' || t === 'video' || t === 'audio') m.push('src');
    if (t === 'video' || t === 'audio') m.push('play()', 'pause()', 'currentTime', 'paused', 'duration', 'volume', 'muted', 'loop');
    if (t === 'dialog') m.push('showModal()', 'show()', 'close()', 'open');
    if (t === 'details') m.push('open');
    if (t === 'canvas') m.push("getContext('2d')", 'toDataURL()');
    if (t === 'form') m.push('reset()', 'requestSubmit()');
    return m;
  }

  function hint(cm) {
    const cur = cm.getCursor();
    const line = cm.getLine(cur.line).slice(0, cur.ch);
    const m = line.match(/([A-Za-z_$][\w$]*)\.([\w$]*)$/);
    const f = window.WBEditor && WBEditor.form;
    let list, word, start;
    if (m) {
      word = m[2];
      start = cur.ch - word.length;
      const obj = m[1];
      const ctl = f && f.controls.find((c) => c.name === obj);
      list = ctl ? COMMON.concat(BY_TYPE[ctl.type] || (String(ctl.type).indexOf('Tag_') === 0 ? tagMembers(C.TYPES[ctl.type].tag) : [])) : (OBJ[obj] || []);
      if (ctl && C.TYPES[ctl.type].nonVisual) list = BY_TYPE[ctl.type] || [];
    } else {
      const w = line.match(/[A-Za-z_$][\w$]*$/);
      word = w ? w[0] : '';
      start = cur.ch - word.length;
      if (!word) return null;
      const names = f ? f.controls.map((c) => c.name) : [];
      list = names.concat(GLOBALS, KEYWORDS);
    }
    const low = word.toLowerCase();
    const items = list.filter((x) => x.toLowerCase().indexOf(low) === 0 && x !== word)
      .map((x) => ({ text: insertText(x), displayText: x }));
    if (!items.length) return null;
    return { list: items, from: CodeMirror.Pos(cur.line, start), to: CodeMirror.Pos(cur.line, cur.ch) };
  }

  CE.modeFor = function (tab, native) {
    if (tab === 'html') return native ? 'application/x-httpd-php' : 'htmlmixed';
    if (tab === 'css') return 'css';
    if (tab === 'php') return 'application/x-httpd-php';
    return 'javascript';
  };

  CE.available = () => typeof window.CodeMirror === 'function';

  /* Turn a textarea into an editor. onChange(value) fires as you type. */
  CE.editor = function (textarea, mode, onChange) {
    if (!CE.available()) return null;
    const cm = CodeMirror.fromTextArea(textarea, {
      mode, lineNumbers: true, tabSize: 2, indentUnit: 2, indentWithTabs: false,
      matchBrackets: true, autoCloseBrackets: true, styleActiveLine: true, lineWrapping: false,
      extraKeys: {
        'Ctrl-Space': 'autocomplete',
        'Tab': (c) => { if (c.somethingSelected()) c.indentSelection('add'); else c.replaceSelection('  '); },
        'Shift-Tab': (c) => c.indentSelection('subtract'),
        'Ctrl-/': 'toggleComment', 'Cmd-/': 'toggleComment'
      },
      hintOptions: { hint, completeSingle: false }
    });
    cm.on('change', () => onChange(cm.getValue()));
    if (mode === 'javascript') {
      cm.on('inputRead', (c, ch) => {
        if (ch.origin !== '+input') return;
        const t = ch.text[0];
        if (t === '.' || /^[A-Za-z]$/.test(t)) c.showHint({ hint, completeSingle: false });
      });
    }
    return cm;
  };

  CE.viewer = function (host, mode) {
    if (!CE.available()) return null;
    return CodeMirror(host, { mode, readOnly: true, lineNumbers: true, tabSize: 2, lineWrapping: false, cursorBlinkRate: -1 });
  };

  CE.hint = hint;
})();
