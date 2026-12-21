/* WebBasic - ready-made apps: POS, Inventory, Payroll, Attendance.
   Each one adds forms (with sign-in and roles), tables and reports to the open project. */
(function () {
  'use strict';
  const C = window.WBControls;
  const T = {};
  window.WBTemplates = T;

  T.list = [
    { key: 'sample', name: 'Sample form', text: 'One customer form to play with' },
    { key: 'blank', name: 'Blank', text: 'Start with an empty form' },
    { key: 'system', name: 'Web system (side menu)', text: 'Sign-in, a Dashboard with a side menu, screens that show inside it, and add / edit pop-ups (a clinic example: patients, appointments, doctors)' },
    { key: 'pos', name: 'Point of Sale (POS)', text: 'Products, categories, a cash register with receipts, and sales history' },
    { key: 'inventory', name: 'Inventory', text: 'Products, categories, suppliers, stock in and out, and a stock report' },
    { key: 'payroll', name: 'Payroll', text: 'Employees, pay computation, payslips and a payroll report' },
    { key: 'attendance', name: 'Attendance', text: 'A time clock with Time in and Time out, and an attendance report' }
  ];

  /* ---------- small builders ---------- */
  function form(name, title, code, opts) {
    const f = Store.normalizeForm(Object.assign({ name, title, width: 960, height: 600, layoutVersion: 2, fillWindow: true, requireSignIn: true, roles: '' }, opts || {}));
    f.code = Array.isArray(code) ? code.join('\n') : (code || '');
    return f;
  }
  function add(f, type, name, x, y, w, h, props, events) {
    const c = C.create(type, x, y, f.controls.map((k) => k.name));
    c.name = name; c.w = w; c.h = h;
    Object.assign(c.props, props || {});
    c.events = events || {};
    c.z = f.controls.length;
    f.controls.push(c);
    return c;
  }
  function done(f) { WBLayout.migrate(f); return f; }
  function crud(name, table, spec, opts) {
    const f = WBWizard.buildCrudForm(name, table, WBWizard.parseColumns(spec), { grid: true, search: true });
    f.requireSignIn = true;
    f.roles = (opts && opts.roles) || '';
    f.title = (opts && opts.title) || f.title;
    f.fillWindow = true;
    /* the wizard's "please fill in" check is replaced by validation */
    f.code = f.code.replace(/  if \(\w+\.text\.trim\(\) === ''\) \{\n    await MessageBox\.show\([^\n]*\n    \w+\.focus\(\);\n    return;\n  \}\n/, '');
    return f;
  }
  const ctl = (f, name) => f.controls.find((c) => c.name === name);
  function require(f, names) { names.forEach((n) => { const c = ctl(f, n); if (c) c.props.required = true; }); }
  /* Turn a ComboBox into a lookup that lists the rows of another table */
  function lookup(f, name, source, valueMember) {
    const c = ctl(f, name);
    if (!c) return;
    c.props.listSource = source; c.props.valueMember = valueMember || ''; c.props.items = []; c.props.selectedIndex = -1; c.props.required = true;
    c.w = Math.max(c.w, 260);
  }
  function backToMenu(f) {
    add(f, 'Button', 'btnMenu', 16, 556, 110, 30, { text: '← Main menu', anchor: 'Bottom, Left' }, { Click: 'btnMenu_Click' });
    f.code += "\n\nfunction btnMenu_Click(sender, e) {\n  Form.open('MainMenu');\n}";
  }

  /* Main menu: big buttons for each part of the app */
  function mainMenu(title, tiles) {
    const menuLine = 'Go: ' + tiles.map((t) => t.text + ' => ' + t.form).join(', ');
    const f = form('MainMenu', title, [
      '/* Main menu: the first form after signing in */',
      'async function Form_Load(sender, e) {',
      '  const u = await auth.current();',
      "  lblUser.text = u ? 'Signed in as ' + u.email + (u.role ? ' (' + u.role + ')' : '') : '';",
      '}',
      '',
      'async function btnSignOut_Click(sender, e) {',
      '  await auth.signOut();',
      "  Form.open('LoginForm');",
      '}',
      '',
      'function mnuMain_ItemClicked(sender, e) {',
      "  if (e.text === 'Sign out') btnSignOut_Click(sender, e);",
      '}'
    ].concat(tiles.map((t) => '\nfunction ' + t.btn + "_Click(sender, e) {\n  Form.open('" + t.form + "');\n}")));
    f.events = { Load: 'Form_Load' };
    add(f, 'MenuStrip', 'mnuMain', 0, 0, 960, 26, { items: [menuLine, 'Account: Sign out'], dock: 'Top' }, { ItemClicked: 'mnuMain_ItemClicked' });
    add(f, 'Label', 'lblTitle', 40, 56, 600, 40, { text: title, fontSize: 20, bold: true });
    add(f, 'Label', 'lblUser', 40, 100, 600, 22, { text: '', foreColor: '#5f5f5f' });
    tiles.forEach((t, i) => {
      const x = 40 + (i % 3) * 230, y = 150 + Math.floor(i / 3) * 120;
      add(f, 'Button', t.btn, x, y, 210, 100, { text: t.text, fontSize: 13, bold: true, radius: 6, backColor: i === 0 ? '#0067c0' : '', foreColor: i === 0 ? '#ffffff' : '' }, { Click: t.btn + '_Click' });
    });
    add(f, 'Button', 'btnSignOut', 824, 552, 110, 30, { text: 'Sign out', anchor: 'Bottom, Right' }, { Click: 'btnSignOut_Click' });
    add(f, 'StatusStrip', 'stsMain', 0, 576, 960, 24, { items: ['Ready'], dock: 'Bottom' });
    return done(f);
  }

  /* ---------- POS ---------- */
  function pos() {
    const forms = [];
    forms.push(mainMenu('Point of Sale', [
      { btn: 'btnSale', text: 'New sale', form: 'SalesForm' },
      { btn: 'btnProducts', text: 'Products', form: 'ProductsForm' },
      { btn: 'btnCategories', text: 'Categories', form: 'CategoriesForm' },
      { btn: 'btnHistory', text: 'Sales history', form: 'SalesHistory' }
    ]));
    const cat = crud('CategoriesForm', 'categories', 'name', { roles: 'admin', title: 'Categories' });
    require(cat, ['txtName']); backToMenu(cat); forms.push(cat);
    const prod = crud('ProductsForm', 'products', 'name, sku, category:list, price:number, stock:number', { roles: 'admin', title: 'Products' });
    lookup(prod, 'cboCategory', 'categories.name');
    require(prod, ['txtName', 'numPrice']);
    ctl(prod, 'numPrice').props.step = 0.01;
    backToMenu(prod); forms.push(prod);

    const s = form('SalesForm', 'New sale', [
      '/* A simple cash register. The cart lives in memory until Checkout saves it. */',
      'let products = [];',
      'let cart = [];',
      "const money = (n) => (WB_CONFIG.currency || '') + Number(n || 0).toFixed(2);",
      '',
      'async function Form_Load(sender, e) {',
      "  products = await data.list('products');",
      '  showCart();',
      '}',
      '',
      'function total() {',
      '  return cart.reduce((sum, line) => sum + line.amount, 0);',
      '}',
      '',
      'function showCart() {',
      '  dgvCart.dataSource = cart.map((l) => ({ product: l.product, qty: l.qty, price: money(l.price), amount: money(l.amount) }));',
      "  lblTotal.text = 'Total: ' + money(total());",
      '}',
      '',
      'function btnAdd_Click(sender, e) {',
      '  if (!Form.validate()) return;',
      '  const p = products.find((x) => String(x.id) === String(cboProduct.selectedValue));',
      '  if (!p) return;',
      '  const qty = Math.max(1, numQty.value);',
      '  const price = Number(p.price) || 0;',
      '  const line = cart.find((l) => l.product_id === p.id);',
      '  if (line) { line.qty += qty; line.amount = line.qty * line.price; }',
      '  else cart.push({ product_id: p.id, product: p.name, qty: qty, price: price, amount: qty * price });',
      '  numQty.value = 1;',
      '  showCart();',
      '}',
      '',
      'async function btnRemove_Click(sender, e) {',
      '  const i = dgvCart.selectedIndex;',
      "  if (i < 0) { await MessageBox.show('Pick a line in the cart first.', 'Remove'); return; }",
      '  cart.splice(i, 1);',
      '  showCart();',
      '}',
      '',
      'async function btnCheckout_Click(sender, e) {',
      "  if (!cart.length) { await MessageBox.show('The cart is empty.', 'Checkout'); return; }",
      "  const customer = txtCustomer.text.trim() || 'Walk-in';",
      '  const sale = await data.insert(\'sales\', { sale_date: new Date().toISOString().slice(0, 10), customer: customer, total: total(), items: cart.length });',
      '  for (const l of cart) {',
      "    await data.insert('sale_items', { sale_id: sale.id, product: l.product, qty: l.qty, price: l.price, amount: l.amount });",
      '    const p = products.find((x) => x.id === l.product_id);',
      "    if (p) { p.stock = (Number(p.stock) || 0) - l.qty; await data.update('products', p.id, { stock: p.stock }); }",
      '  }',
      "  await Report.show('Receipt', cart, { sale: sale.id, customer: customer });",
      '  cart = [];',
      "  txtCustomer.text = '';",
      '  showCart();',
      '}',
      '',
      'function btnMenu_Click(sender, e) {',
      "  Form.open('MainMenu');",
      '}'
    ]);
    s.events = { Load: 'Form_Load' };
    add(s, 'Label', 'lblProduct', 16, 20, 80, 20, { text: 'Product:' });
    add(s, 'ComboBox', 'cboProduct', 100, 16, 320, 28, { items: [], selectedIndex: -1, listSource: 'products.name', valueMember: 'id', required: true, errorText: 'Pick a product.' });
    add(s, 'Label', 'lblQty', 436, 20, 40, 20, { text: 'Qty:' });
    add(s, 'NumericUpDown', 'numQty', 476, 16, 80, 28, { value: 1, min: 1, max: 9999 });
    add(s, 'Button', 'btnAdd', 572, 16, 120, 28, { text: 'Add to cart', bold: true }, { Click: 'btnAdd_Click' });
    add(s, 'DataGridView', 'dgvCart', 16, 60, 928, 400, { columns: ['product', 'qty', 'price', 'amount'], dataField: '', autoLoad: false, anchor: 'Top, Bottom, Left, Right' });
    add(s, 'Label', 'lblTotal', 560, 470, 384, 40, { text: 'Total: 0.00', fontSize: 18, bold: true, textAlign: 'right', anchor: 'Bottom, Right' });
    add(s, 'Label', 'lblCustomer', 16, 480, 80, 20, { text: 'Customer:', anchor: 'Bottom, Left' });
    add(s, 'TextBox', 'txtCustomer', 100, 476, 300, 28, { placeholder: 'Walk-in', anchor: 'Bottom, Left' });
    add(s, 'Button', 'btnMenu', 16, 556, 110, 30, { text: '← Main menu', anchor: 'Bottom, Left' }, { Click: 'btnMenu_Click' });
    add(s, 'Button', 'btnRemove', 676, 552, 120, 34, { text: 'Remove line', anchor: 'Bottom, Right' }, { Click: 'btnRemove_Click' });
    add(s, 'Button', 'btnCheckout', 808, 552, 136, 34, { text: 'Checkout', bold: true, backColor: '#0f7b0f', foreColor: '#ffffff', anchor: 'Bottom, Right' }, { Click: 'btnCheckout_Click' });
    forms.push(done(s));

    const h = form('SalesHistory', 'Sales history', [
      '/* Pick a sale on the left to see its items on the right (master-detail, no code needed). */',
      'function btnMenu_Click(sender, e) {',
      "  Form.open('MainMenu');",
      '}'
    ], { roles: 'admin' });
    add(h, 'Label', 'lblSales', 16, 12, 200, 20, { text: 'Sales', bold: true });
    add(h, 'DataGridView', 'dgvSales', 16, 36, 456, 500, { columns: ['id', 'sale_date', 'customer', 'total'], dataField: 'sales', autoLoad: true, exportButtons: true, anchor: 'Top, Bottom, Left' });
    add(h, 'Label', 'lblItems', 488, 12, 200, 20, { text: 'Items in the sale', bold: true });
    add(h, 'DataGridView', 'dgvItems', 488, 36, 456, 500, { columns: ['product', 'qty', 'price', 'amount'], dataField: 'sale_items', autoLoad: false, exportButtons: true, masterControl: 'dgvSales', detailKey: 'sale_id', anchor: 'Top, Bottom, Left, Right' });
    add(h, 'Button', 'btnMenu', 16, 556, 110, 30, { text: '← Main menu', anchor: 'Bottom, Left' }, { Click: 'btnMenu_Click' });
    add(h, 'Button', 'btnReport', 804, 552, 140, 34, { text: 'Sales report', action: 'report', report: 'SalesReport', anchor: 'Bottom, Right' });
    forms.push(done(h));

    return {
      forms,
      tables: { sales: { sale_date: 'date', customer: 'text', total: 'number', items: 'number' }, sale_items: { sale_id: 'number', product: 'text', qty: 'number', price: 'number', amount: 'number' } },
      reports: [
        { name: 'Receipt', title: 'Receipt', subtitle: 'Sale #{sale}\nCustomer: {customer}', paper: 'Receipt', columns: [{ field: 'product', label: 'Item' }, { field: 'qty', label: 'Qty', format: 'integer' }, { field: 'amount', label: 'Amount', format: 'money', total: true }], footer: 'Thank you for your purchase!' },
        { name: 'SalesReport', title: 'Sales report', subtitle: '{count} sales', table: 'sales', sortBy: 'id', sortDesc: true, columns: [{ field: 'id', label: 'Sale #', format: 'integer' }, { field: 'sale_date', label: 'Date', format: 'date' }, { field: 'customer', label: 'Customer' }, { field: 'items', label: 'Lines', format: 'integer' }, { field: 'total', label: 'Total', format: 'money', total: true }] }
      ]
    };
  }

  /* ---------- Inventory ---------- */
  function inventory() {
    const forms = [];
    forms.push(mainMenu('Inventory', [
      { btn: 'btnProducts', text: 'Products', form: 'ProductsForm' },
      { btn: 'btnStock', text: 'Stock in / out', form: 'StockForm' },
      { btn: 'btnCategories', text: 'Categories', form: 'CategoriesForm' },
      { btn: 'btnSuppliers', text: 'Suppliers', form: 'SuppliersForm' },
      { btn: 'btnReport', text: 'Stock report', form: 'StockReportForm' }
    ]));
    const cat = crud('CategoriesForm', 'categories', 'name', { title: 'Categories' });
    require(cat, ['txtName']); backToMenu(cat); forms.push(cat);
    const sup = crud('SuppliersForm', 'suppliers', 'name, contact_person, phone, email', { title: 'Suppliers' });
    require(sup, ['txtName']);
    ctl(sup, 'txtPhone').props.validate = 'phone';
    ctl(sup, 'txtEmail').props.validate = 'email';
    backToMenu(sup); forms.push(sup);
    const prod = crud('ProductsForm', 'products', 'name, sku, category:list, supplier:list, cost:number, price:number, stock:number, reorder_level:number', { title: 'Products' });
    lookup(prod, 'cboCategory', 'categories.name');
    lookup(prod, 'cboSupplier', 'suppliers.name');
    ctl(prod, 'cboSupplier').props.required = false;
    require(prod, ['txtName', 'txtSku']);
    ['numCost', 'numPrice'].forEach((n) => { ctl(prod, n).props.step = 0.01; });
    backToMenu(prod); forms.push(prod);

    const st = crud('StockForm', 'stock_moves', 'move_date:date, product:list, kind:list(In|Out), qty:number, note', { title: 'Stock in and out' });
    lookup(st, 'cboProduct', 'products.name');
    require(st, ['dtpMoveDate', 'numQty']);
    ctl(st, 'numQty').props.min = 1;
    ctl(st, 'numQty').props.minValue = '1';
    st.code = st.code.replace("  await Form.save('stock_moves');", [
      '  const isNew = Form.currentId == null;',
      "  const rec = await Form.save('stock_moves');",
      '  /* new moves change the product\'s stock */',
      '  if (isNew) {',
      "    const products = await data.list('products');",
      '    const p = products.find((x) => x.name === rec.product);',
      "    if (p) await data.update('products', p.id, { stock: (Number(p.stock) || 0) + (rec.kind === 'Out' ? -rec.qty : rec.qty) });",
      '  }'
    ].join('\n'));
    backToMenu(st); forms.push(st);

    const rf = form('StockReportForm', 'Stock report', [
      'async function Form_Load(sender, e) {',
      "  const rows = await data.list('products');",
      '  dgvLow.dataSource = rows.filter((p) => (Number(p.stock) || 0) <= (Number(p.reorder_level) || 0));',
      "  chtStock.setData(rows.map((p) => p.name), rows.map((p) => Number(p.stock) || 0));",
      '}',
      '',
      'function btnMenu_Click(sender, e) {',
      "  Form.open('MainMenu');",
      '}'
    ]);
    rf.events = { Load: 'Form_Load' };
    add(rf, 'Label', 'lblLow', 16, 12, 400, 20, { text: 'Low stock (at or below the reorder level)', bold: true });
    add(rf, 'DataGridView', 'dgvLow', 16, 36, 456, 500, { columns: ['name', 'sku', 'stock', 'reorder_level', 'supplier'], dataField: '', autoLoad: false, exportButtons: true, anchor: 'Top, Bottom, Left' });
    add(rf, 'Chart', 'chtStock', 488, 36, 456, 500, { chartType: 'bar', title: 'Stock on hand', labels: [], values: [], anchor: 'Top, Bottom, Left, Right' });
    add(rf, 'Button', 'btnMenu', 16, 556, 110, 30, { text: '← Main menu', anchor: 'Bottom, Left' }, { Click: 'btnMenu_Click' });
    add(rf, 'Button', 'btnPrint', 784, 552, 160, 34, { text: 'Print stock report', action: 'report', report: 'StockReport', anchor: 'Bottom, Right' });
    forms.push(done(rf));
    return {
      forms, tables: {},
      reports: [{ name: 'StockReport', title: 'Stock report', subtitle: '{count} products', table: 'products', groupBy: 'category', sortBy: 'name', columns: [{ field: 'name', label: 'Product' }, { field: 'sku', label: 'SKU' }, { field: 'stock', label: 'Stock', format: 'integer', total: true }, { field: 'reorder_level', label: 'Reorder at', format: 'integer' }, { field: 'price', label: 'Price', format: 'money' }] }]
    };
  }

  /* ---------- Payroll ---------- */
  function payroll() {
    const forms = [];
    forms.push(mainMenu('Payroll', [
      { btn: 'btnPayroll', text: 'Compute pay', form: 'PayrollForm' },
      { btn: 'btnEmployees', text: 'Employees', form: 'EmployeesForm' }
    ]));
    const emp = crud('EmployeesForm', 'employees', 'name, position, email, daily_rate:number, hired:date', { roles: 'admin', title: 'Employees' });
    require(emp, ['txtName', 'numDailyRate']);
    ctl(emp, 'txtEmail').props.validate = 'email';
    ctl(emp, 'numDailyRate').props.step = 0.01;
    backToMenu(emp); forms.push(emp);

    const pay = crud('PayrollForm', 'payroll', 'employee:list, period_start:date, period_end:date, days_worked:number, daily_rate:number, gross:number, deductions:number, net:number', { roles: 'admin', title: 'Payroll' });
    lookup(pay, 'cboEmployee', 'employees.name');
    require(pay, ['dtpPeriodStart', 'dtpPeriodEnd', 'numDaysWorked']);
    ['numDailyRate', 'numGross', 'numDeductions', 'numNet'].forEach((n) => { ctl(pay, n).props.step = 0.01; ctl(pay, n).props.max = 100000000; });
    ['numGross', 'numNet'].forEach((n) => { ctl(pay, n).props.readOnly = true; ctl(pay, n).props.backColor = '#f3f3f3'; });
    ctl(pay, 'cboEmployee').events = { SelectedIndexChanged: 'cboEmployee_SelectedIndexChanged' };
    ['numDaysWorked', 'numDailyRate', 'numDeductions'].forEach((n) => { ctl(pay, n).events = { ValueChanged: 'compute' }; });
    add(pay, 'Button', 'btnPayslip', 540, 556, 120, 30, { text: 'Payslip', anchor: 'Bottom, Right' }, { Click: 'btnPayslip_Click' });
    add(pay, 'Button', 'btnReport', 400, 556, 130, 30, { text: 'Payroll report', action: 'report', report: 'PayrollReport', anchor: 'Bottom, Right' });
    pay.code = pay.code.replace("  await Form.save('payroll');", '  compute();\n  await Form.save(\'payroll\');') + [
      '',
      '',
      '/* Gross = days worked x daily rate. Net = gross - deductions. */',
      'function compute() {',
      '  const gross = Math.round(numDaysWorked.value * numDailyRate.value * 100) / 100;',
      '  numGross.value = gross;',
      '  numNet.value = Math.round((gross - numDeductions.value) * 100) / 100;',
      '}',
      '',
      'async function cboEmployee_SelectedIndexChanged(sender, e) {',
      "  const list = await data.list('employees');",
      '  const emp = list.find((x) => x.name === cboEmployee.text);',
      '  if (emp) numDailyRate.value = Number(emp.daily_rate) || 0;',
      '  compute();',
      '}',
      '',
      'async function btnPayslip_Click(sender, e) {',
      '  if (!Form.validate()) return;',
      '  compute();',
      "  await Report.show('Payslip', [",
      "    { item: 'Basic pay (' + numDaysWorked.value + ' days x ' + numDailyRate.value + ')', amount: numGross.value },",
      "    { item: 'Deductions', amount: -numDeductions.value }",
      "  ], { employee: cboEmployee.text, start: dtpPeriodStart.text, end: dtpPeriodEnd.text });",
      '}'
    ].join('\n');
    backToMenu(pay); forms.push(pay);
    return {
      forms, tables: {},
      reports: [
        { name: 'Payslip', title: 'Payslip', subtitle: '{employee}\nPeriod: {start} to {end}', columns: [{ field: 'item', label: 'Item' }, { field: 'amount', label: 'Amount', format: 'money', total: true }], footer: 'Net pay is the total above.' },
        { name: 'PayrollReport', title: 'Payroll report', table: 'payroll', groupBy: 'period_end', sortBy: 'employee', landscape: true, columns: [{ field: 'employee', label: 'Employee' }, { field: 'period_start', label: 'From', format: 'date' }, { field: 'period_end', label: 'To', format: 'date' }, { field: 'days_worked', label: 'Days', format: 'number' }, { field: 'gross', label: 'Gross', format: 'money', total: true }, { field: 'deductions', label: 'Deductions', format: 'money', total: true }, { field: 'net', label: 'Net pay', format: 'money', total: true }] }
      ]
    };
  }

  /* ---------- Attendance ---------- */
  function attendance() {
    const forms = [];
    forms.push(mainMenu('Attendance', [
      { btn: 'btnClock', text: 'Time clock', form: 'TimeClockForm' },
      { btn: 'btnLog', text: 'Attendance log', form: 'AttendanceForm' },
      { btn: 'btnEmployees', text: 'Employees', form: 'EmployeesForm' }
    ]));
    const emp = crud('EmployeesForm', 'employees', 'name, department:list(Office|Sales|Warehouse), email', { roles: 'admin', title: 'Employees' });
    require(emp, ['txtName']);
    ctl(emp, 'txtEmail').props.validate = 'email';
    backToMenu(emp); forms.push(emp);

    const tc = form('TimeClockForm', 'Time clock', [
      '/* Time in and Time out. Each day gets one row per employee in the attendance table. */',
      "const pad = (n) => String(n).padStart(2, '0');",
      'const today = () => { const d = new Date(); return d.getFullYear() + \'-\' + pad(d.getMonth() + 1) + \'-\' + pad(d.getDate()); };',
      "const nowTime = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };",
      '',
      'async function Form_Load(sender, e) {',
      '  tmrClock_Tick();',
      '  tmrClock.start();',
      '  await showToday();',
      '}',
      '',
      'function tmrClock_Tick(sender, e) {',
      "  lblClock.text = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });",
      '}',
      '',
      'async function todayRows() {',
      "  return (await data.list('attendance')).filter((r) => r.work_date === today());",
      '}',
      '',
      'async function showToday() {',
      '  dgvToday.dataSource = await todayRows();',
      '}',
      '',
      'async function btnTimeIn_Click(sender, e) {',
      '  if (!Form.validate()) return;',
      '  const open = (await todayRows()).find((r) => String(r.employee_id) === String(cboEmployee.selectedValue) && !r.time_out);',
      "  if (open) { await MessageBox.show(cboEmployee.text + ' already timed in at ' + open.time_in + '.', 'Time in'); return; }",
      "  await data.insert('attendance', { employee_id: cboEmployee.selectedValue, employee: cboEmployee.text, work_date: today(), time_in: nowTime(), time_out: '', hours: 0 });",
      "  lblMessage.text = cboEmployee.text + ' timed in at ' + nowTime() + '.';",
      '  await showToday();',
      '}',
      '',
      'async function btnTimeOut_Click(sender, e) {',
      '  if (!Form.validate()) return;',
      '  const open = (await todayRows()).find((r) => String(r.employee_id) === String(cboEmployee.selectedValue) && !r.time_out);',
      "  if (!open) { await MessageBox.show(cboEmployee.text + ' has not timed in today.', 'Time out'); return; }",
      '  const out = nowTime();',
      "  const mins = (h) => Number(h.split(':')[0]) * 60 + Number(h.split(':')[1]);",
      '  const hours = Math.max(0, Math.round((mins(out) - mins(open.time_in)) / 60 * 100) / 100);',
      "  await data.update('attendance', open.id, { time_out: out, hours: hours });",
      "  lblMessage.text = cboEmployee.text + ' timed out at ' + out + ' (' + hours + ' hours).';",
      '  await showToday();',
      '}',
      '',
      'function btnMenu_Click(sender, e) {',
      "  Form.open('MainMenu');",
      '}'
    ]);
    tc.events = { Load: 'Form_Load' };
    add(tc, 'Label', 'lblClock', 16, 16, 400, 56, { text: '00:00:00', fontSize: 30, bold: true });
    add(tc, 'Label', 'lblEmp', 16, 92, 90, 20, { text: 'Employee:' });
    add(tc, 'ComboBox', 'cboEmployee', 110, 88, 320, 28, { items: [], selectedIndex: -1, listSource: 'employees.name', valueMember: 'id', required: true, errorText: 'Pick your name first.' });
    add(tc, 'Button', 'btnTimeIn', 446, 80, 150, 44, { text: 'Time in', fontSize: 12, bold: true, backColor: '#0f7b0f', foreColor: '#ffffff', radius: 4 }, { Click: 'btnTimeIn_Click' });
    add(tc, 'Button', 'btnTimeOut', 606, 80, 150, 44, { text: 'Time out', fontSize: 12, bold: true, backColor: '#c42b1c', foreColor: '#ffffff', radius: 4 }, { Click: 'btnTimeOut_Click' });
    add(tc, 'Label', 'lblMessage', 16, 136, 740, 22, { text: '', foreColor: '#0f7b0f' });
    add(tc, 'Label', 'lblToday', 16, 170, 300, 20, { text: 'Today', bold: true });
    add(tc, 'DataGridView', 'dgvToday', 16, 194, 928, 340, { columns: ['employee', 'time_in', 'time_out', 'hours'], dataField: '', autoLoad: false, anchor: 'Top, Bottom, Left, Right' });
    add(tc, 'Timer', 'tmrClock', 0, 0, 0, 0, { interval: 1000, enabledAtStart: false }, { Tick: 'tmrClock_Tick' });
    add(tc, 'Button', 'btnMenu', 16, 556, 110, 30, { text: '← Main menu', anchor: 'Bottom, Left' }, { Click: 'btnMenu_Click' });
    forms.push(done(tc));

    const log = form('AttendanceForm', 'Attendance log', [
      '/* Pick an employee to see their attendance (master-detail, no code needed). */',
      'function btnMenu_Click(sender, e) {',
      "  Form.open('MainMenu');",
      '}'
    ], { roles: 'admin' });
    add(log, 'Label', 'lblEmps', 16, 12, 200, 20, { text: 'Employees', bold: true });
    add(log, 'DataGridView', 'dgvEmployees', 16, 36, 320, 500, { columns: ['id', 'name', 'department'], dataField: 'employees', autoLoad: true, anchor: 'Top, Bottom, Left' });
    add(log, 'Label', 'lblDays', 352, 12, 300, 20, { text: 'Attendance', bold: true });
    add(log, 'DataGridView', 'dgvAttendance', 352, 36, 592, 500, { columns: ['work_date', 'time_in', 'time_out', 'hours'], dataField: 'attendance', autoLoad: false, exportButtons: true, masterControl: 'dgvEmployees', detailKey: 'employee_id', anchor: 'Top, Bottom, Left, Right' });
    add(log, 'Button', 'btnMenu', 16, 556, 110, 30, { text: '← Main menu', anchor: 'Bottom, Left' }, { Click: 'btnMenu_Click' });
    add(log, 'Button', 'btnReport', 784, 552, 160, 34, { text: 'Attendance report', action: 'report', report: 'AttendanceReport', anchor: 'Bottom, Right' });
    forms.push(done(log));
    return {
      forms,
      tables: { attendance: { employee_id: 'number', employee: 'text', work_date: 'date', time_in: 'text', time_out: 'text', hours: 'number' } },
      reports: [{ name: 'AttendanceReport', title: 'Attendance report', subtitle: '{count} records', table: 'attendance', groupBy: 'employee', sortBy: 'work_date', columns: [{ field: 'work_date', label: 'Date', format: 'date' }, { field: 'time_in', label: 'Time in' }, { field: 'time_out', label: 'Time out' }, { field: 'hours', label: 'Hours', format: 'number', total: true }] }]
    };
  }

  /* ---------- Web system: one Dashboard with a side menu; screens show inside it, add and edit in pop-ups ---------- */
  function system() {
    const forms = [];
    const W = 1200, H = 760, SW = 220;
    const place = (f) => { f.controls.slice().sort((a, b) => (b.w * b.h) - (a.w * a.h)).forEach((c) => WBLayout.assignParent(f, c, null)); return f; };
    const screens = [
      { btn: 'btnNavHome', text: '🏠  Home', page: 'HomeScreen' },
      { btn: 'btnNavPatients', text: '🧑  Patients', page: 'PatientsScreen' },
      { btn: 'btnNavAppointments', text: '📅  Appointments', page: 'AppointmentsScreen' },
      { btn: 'btnNavDoctors', text: '🩺  Doctors', page: 'DoctorsScreen' }
    ];
    /* Dashboard: the page people stay on */
    const d = form('Dashboard', 'Clinic system', [
      '/* Dashboard: the side menu buttons show each screen inside divMain (Properties > When clicked).',
      '   To add a screen: make a page, copy a menu button and set its Which one to the new page. */',
      'async function Form_Load(sender, e) {',
      '  const u = await auth.current();',
      "  lblUser.text = u ? u.email : '';",
      '}'
    ], { width: W, height: H, showTitleBar: false });
    d.events = { Load: 'Form_Load' };
    add(d, 'Panel', 'pnlSide', 0, 0, SW, H, { borderStyle: 'none', backColor: '#0f172a', sharedPart: 'SideMenu', anchor: 'Top, Bottom, Left' });
    add(d, 'Label', 'lblApp', 20, 22, SW - 40, 32, { text: 'Clinic', fontSize: 16, bold: true, foreColor: '#ffffff' });
    add(d, 'Label', 'lblUser', 20, 54, SW - 40, 20, { text: '', foreColor: '#94a3b8' });
    screens.forEach((s, i) => add(d, 'Button', s.btn, 12, 100 + i * 48, SW - 24, 40, { text: s.text, action: 'openin', target: s.page, inside: 'divMain', backColor: '#1e293b', foreColor: '#e2e8f0', hoverBackColor: '#334155', hoverForeColor: '#ffffff', radius: 8 }));
    add(d, 'Button', 'btnSignOut', 12, H - 56, SW - 24, 40, { text: '↩  Sign out', action: 'signout', backColor: 'transparent', foreColor: '#94a3b8', hoverBackColor: '#1e293b', hoverForeColor: '#ffffff', radius: 8, anchor: 'Bottom, Left' });
    add(d, 'Tag_div', 'divMain', SW + 20, 20, W - SW - 40, H - 40, { showPage: 'HomeScreen', anchor: 'Top, Bottom, Left, Right' });
    forms.push(place(d));

    const SWD = 920, SHD = 700;
    /* Home: a few numbers */
    const home = form('HomeScreen', 'Home', [
      '/* Home screen: counts the rows of each table */',
      'async function Form_Load(sender, e) {',
      "  lblPatientsN.text = (await data.list('patients')).length;",
      "  lblAppointmentsN.text = (await data.list('appointments')).length;",
      "  lblDoctorsN.text = (await data.list('doctors')).length;",
      '}'
    ], { width: SWD, height: SHD, fillWindow: false, showTitleBar: false });
    home.events = { Load: 'Form_Load' };
    add(home, 'Label', 'lblTitle', 0, 0, 600, 40, { text: 'Welcome', fontSize: 20, bold: true, foreColor: '#0f172a' });
    add(home, 'Label', 'lblSub', 0, 40, 600, 24, { text: 'Pick a screen on the left. Here is what is in the system today.', foreColor: '#64748b' });
    [['Patients', 'lblPatientsN'], ['Appointments', 'lblAppointmentsN'], ['Doctors', 'lblDoctorsN']].forEach((x, i) => {
      const X = i * 300;
      add(home, 'Panel', 'pnlCard' + (i + 1), X, 90, 280, 130, { borderStyle: 'fixedSingle', backColor: '#ffffff' });
      add(home, 'Label', 'lblCard' + (i + 1), X + 20, 106, 240, 24, { text: x[0], foreColor: '#64748b' });
      add(home, 'Label', x[1], X + 20, 140, 240, 56, { text: '0', fontSize: 28, bold: true, foreColor: '#0f172a' });
    });
    forms.push(place(home));

    /* A list screen: title, search, Add (pop-up), a list with Edit and Delete buttons */
    function listScreen(name, title, table, cols, editPage, addText) {
      const f = form(name, title, '', { width: SWD, height: SHD, fillWindow: false, showTitleBar: false });
      add(f, 'Label', 'lblTitle', 0, 0, 500, 40, { text: title, fontSize: 20, bold: true, foreColor: '#0f172a' });
      add(f, 'TextBox', 'txtFind', 0, 56, 320, 38, { placeholder: 'Search ' + title.toLowerCase() + '…', filterList: 'dgvList' });
      add(f, 'Button', 'btnAdd', SWD - 170, 56, 170, 38, { text: '＋  ' + addText, action: 'openpop', target: editPage });
      add(f, 'Button', 'btnRefresh', SWD - 290, 56, 110, 38, { text: 'Refresh', action: 'refresh', target: 'dgvList', backColor: '#ffffff', foreColor: '#0f172a' });
      add(f, 'DataGridView', 'dgvList', 0, 110, SWD, SHD - 110, { dataField: table, autoLoad: true, searchBox: false, pageSize: 15, fillForm: false, columns: cols.concat(['id | Edit | button | openpop | ' + editPage, 'id | Delete | button | delete']) });
      return place(f);
    }
    /* An add / edit page that opens as a pop-up */
    function editPage(name, title, table, fields) {
      const h = 90 + fields.length * 64 + 70;
      const f = form(name, title, '', { width: 560, height: h, fillWindow: false, showTitleBar: false });
      add(f, 'Label', 'lblTitle', 28, 24, 400, 32, { text: title, fontSize: 16, bold: true, foreColor: '#0f172a' });
      fields.forEach((x, i) => {
        const y = 80 + i * 64;
        add(f, 'Label', 'lbl' + x.n, 28, y, 500, 20, { text: x.label, foreColor: '#334155' });
        const props = Object.assign({ dataField: table + '.' + x.col }, x.props || {});
        add(f, x.type || 'TextBox', x.n, 28, y + 22, x.w || 504, 36, props);
      });
      const by = 80 + fields.length * 64 + 16;
      add(f, 'Button', 'btnSave', 28, by, 120, 40, { text: 'Save', action: 'save' });
      add(f, 'Button', 'btnCancel', 158, by, 120, 40, { text: 'Cancel', action: 'close', backColor: '#ffffff', foreColor: '#0f172a' });
      return place(f);
    }
    forms.push(listScreen('PatientsScreen', 'Patients', 'patients', ['name | Name', 'phone | Phone', 'birthday | Birthday | date'], 'PatientForm', 'Add patient'));
    forms.push(editPage('PatientForm', 'Patient', 'patients', [
      { n: 'txtName', col: 'name', label: 'Full name', props: { required: true, placeholder: 'Juan Dela Cruz' } },
      { n: 'txtPhone', col: 'phone', label: 'Phone', props: { validate: 'phone' } },
      { n: 'dtpBirthday', col: 'birthday', label: 'Birthday', type: 'DateTimePicker', w: 240 },
      { n: 'txtNotes', col: 'notes', label: 'Notes' }
    ]));
    forms.push(listScreen('AppointmentsScreen', 'Appointments', 'appointments', ['appt_date | Date | date', 'appt_time | Time', 'patient | Patient', 'doctor | Doctor', 'status | Status'], 'AppointmentForm', 'New appointment'));
    forms.push(editPage('AppointmentForm', 'Appointment', 'appointments', [
      { n: 'cboPatient', col: 'patient', label: 'Patient', type: 'ComboBox', props: { listSource: 'patients.name', items: [], selectedIndex: -1, required: true } },
      { n: 'cboDoctor', col: 'doctor', label: 'Doctor', type: 'ComboBox', props: { listSource: 'doctors.name', items: [], selectedIndex: -1, required: true } },
      { n: 'dtpDate', col: 'appt_date', label: 'Date', type: 'DateTimePicker', w: 240, props: { required: true } },
      { n: 'txtTime', col: 'appt_time', label: 'Time', w: 240, props: { placeholder: '9:30 AM' } },
      { n: 'cboStatus', col: 'status', label: 'Status', type: 'ComboBox', w: 240, props: { items: ['Booked', 'Done', 'Cancelled'], selectedIndex: 0 } }
    ]));
    forms.push(listScreen('DoctorsScreen', 'Doctors', 'doctors', ['name | Name', 'specialty | Specialty', 'phone | Phone'], 'DoctorForm', 'Add doctor'));
    forms.push(editPage('DoctorForm', 'Doctor', 'doctors', [
      { n: 'txtName', col: 'name', label: 'Name', props: { required: true, placeholder: 'Dr. Maria Santos' } },
      { n: 'txtSpecialty', col: 'specialty', label: 'Specialty', props: { placeholder: 'Pediatrics' } },
      { n: 'txtPhone', col: 'phone', label: 'Phone', props: { validate: 'phone' } }
    ]));
    return { forms, tables: {}, reports: [], home: 'Dashboard' };
  }

  const BUILD = { system, pos, inventory, payroll, attendance };

  /* Add a template to the open project. Returns false when a name is already taken. */
  T.apply = function (key) {
    const p = Store.project;
    if (key === 'sample') { Store.addForm(Store.uniqueFormName('CustomerEntry'), 'sample'); return true; }
    if (key === 'blank') { Store.addForm(Store.uniqueFormName('Form1'), 'blank'); return true; }
    const build = BUILD[key];
    if (!build) return false;
    const t = build();
    const names = t.forms.map((f) => f.name).concat(['LoginForm']);
    const clash = names.find((n) => p.forms.some((f) => f.name === n)) || (t.reports || []).map((r) => r.name).find((n) => (p.reports || []).some((r) => r.name === n));
    if (clash) { U.toast('This project already has ' + clash + '. Start a new project for this template.', 'bad'); return false; }
    t.forms.forEach((f) => p.forms.push(f));
    /* the sign-in form goes to MainMenu after signing in */
    Store.addForm('LoginForm', 'login');
    const login = p.forms.find((f) => f.name === 'LoginForm');
    login.code = login.code.replace(/return \(Form\.args && Form\.args\.next\) \|\| '[^']*';/, "return (Form.args && Form.args.next) || '" + (t.home || 'MainMenu') + "';");
    /* the site opens at the system's main page (it asks to sign in first) */
    if (t.home && !p.startPage) { const hf = p.forms.find((f) => f.name === t.home); if (hf) p.startPage = hf.id; }
    p.extraTables = Object.assign({}, p.extraTables || {}, t.tables || {});
    p.reports = (p.reports || []).concat((t.reports || []).map(Store.normalizeReport));
    p.auth = Object.assign({}, p.auth, { loginForm: 'LoginForm' });
    if (!p.theme || p.theme === 'classic') p.theme = 'modern';
    Store.log('Added the ' + T.list.find((x) => x.key === key).name + ' template');
    return true;
  };

  /* <select> of templates, for the new project and dashboard dialogs */
  T.selectHtml = function (id, value) {
    return '<select id="' + id + '" class="fld">' + T.list.map((t) => '<option value="' + t.key + '"' + (t.key === (value || 'sample') ? ' selected' : '') + '>' + U.esc(t.name) + ' - ' + U.esc(t.text) + '</option>').join('') + '</select>';
  };

  /* Dashboard: add a ready-made app to this project */
  T.dialog = async function () {
    const node = U.el('<div><div class="field"><label class="lbl" for="tplPick">App</label>' + T.selectHtml('tplPick', 'pos') + '</div><p class="hint">Adds forms, tables and reports to this project, with a sign-in form and a main menu. Change anything afterwards.</p></div>');
    const key = await U.dialog({ title: 'Add a ready-made app', node, width: 560, buttons: [{ label: 'Cancel', value: null }, { label: 'Add', primary: true, value: (b) => b.querySelector('#tplPick').value }] });
    if (!key) return false;
    const ok = T.apply(key);
    if (ok) await Store.saveNow();
    return ok;
  };
})();
