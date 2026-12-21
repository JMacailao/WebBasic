/* WebBasic - ready-made pages: Contact us, Products, Dashboard, About / team, Price list.
   Each one is a normal form with normal controls: change the text and pictures, move things, add code. */
(function () {
  'use strict';
  const C = window.WBControls;

  const LIST = [
    { key: 'contact', page: 'Contact', name: 'Contact us', text: 'Name, email and message boxes, a Send button and your address' },
    { key: 'products', page: 'Products', name: 'Product list with pictures', text: 'Pictures from the products table, search, and an Add product pop-up' },
    { key: 'dashboard', page: 'Dashboard', name: 'Dashboard', text: 'Number cards, a chart and the latest records' },
    { key: 'about', page: 'About', name: 'About / team', text: 'Your story and three team members with photos' },
    { key: 'prices', page: 'Prices', name: 'Price list', text: 'Three plans side by side with a Choose button' }
  ];

  /* A small builder: add(type, name, x, y, w, h, props, events) */
  function builder(f) {
    let z = 0;
    const add = (type, name, x, y, w, h, props, events) => {
      const c = C.create(type, x, y, f.controls.map((k) => k.name));
      c.name = name; c.w = w; c.h = h; c.z = z++;
      Object.assign(c.props, props || {});
      c.events = events || {};
      f.controls.push(c);
      return c;
    };
    const inside = (child, parent) => { child.parent = parent.id; return child; };
    return { add, inside };
  }
  const H1 = { fontSize: 20, bold: true, backColor: 'transparent' };
  const MUTE = { foreColor: '#5f6368', backColor: 'transparent' };

  function contact(f) {
    const { add, inside } = builder(f);
    f.title = 'Contact us'; f.width = 900; f.height = 520;
    add('Label', 'lblTitle', 24, 16, 500, 36, Object.assign({ text: 'Contact us' }, H1));
    add('Label', 'lblIntro', 24, 56, 520, 22, Object.assign({ text: 'Send us a message and we will answer within one day.' }, MUTE));
    add('Label', 'lblName', 24, 100, 120, 22, { text: 'Your name' });
    add('TextBox', 'txtName', 24, 124, 420, 30, { required: true, placeholder: 'Full name' });
    add('Label', 'lblEmail', 24, 168, 120, 22, { text: 'Email' });
    add('TextBox', 'txtEmail', 24, 192, 420, 30, { required: true, validate: 'email', placeholder: 'you@example.com' });
    add('Label', 'lblMessage', 24, 236, 120, 22, { text: 'Message' });
    add('TextBox', 'txtMessage', 24, 260, 420, 140, { required: true, multiline: true, placeholder: 'How can we help?' });
    add('Button', 'btnSend', 24, 416, 140, 36, { text: 'Send message', action: 'email', mailTo: 'you@example.com', bold: true, radius: 6 });
    const pnl = add('Panel', 'pnlInfo', 488, 100, 380, 220, { borderStyle: 'none', backColor: '#f3f6f9', radius: 10 });
    inside(add('Label', 'lblVisit', 508, 120, 300, 24, { text: 'Visit or call us', bold: true, fontSize: 12, backColor: 'transparent' }), pnl);
    inside(add('HtmlBox', 'htmlAddress', 508, 152, 340, 150, { html: '<p style="margin:0 0 8px">123 Main Street<br>Your City</p><p style="margin:0 0 8px">Phone: 0912 345 6789</p><p style="margin:0">Open Monday to Saturday, 9 to 6</p>' }), pnl);
  }

  function products(f) {
    const { add, inside } = builder(f);
    f.title = 'Products'; f.width = 960; f.height = 620;
    add('Label', 'lblTitle', 24, 16, 400, 36, Object.assign({ text: 'Our products' }, H1));
    add('TextBox', 'txtSearch', 24, 64, 300, 30, { placeholder: 'Search products', filterList: 'dgvProducts' });
    add('Button', 'btnAdd', 816, 64, 120, 30, { text: '+ Add product', action: 'new', target: 'pnlProduct', radius: 6 });
    add('Gallery', 'galProducts', 24, 108, 912, 300, { mode: 'grid', fit: 'cover', dataField: 'products.photo', captionField: 'name', autoLoad: true, autoPlay: 0 });
    add('DataGridView', 'dgvProducts', 24, 424, 912, 176, { dataField: 'products', columns: ['id', 'name', 'price', 'photo'], autoLoad: true, pageSize: 5 });
    const pop = add('Panel', 'pnlProduct', 280, 150, 400, 300, { popup: true, borderStyle: 'none' });
    inside(add('Label', 'lblPopTitle', 304, 170, 300, 28, { text: 'Product', bold: true, fontSize: 13, backColor: 'transparent' }), pop);
    inside(add('Label', 'lblPName', 304, 210, 80, 22, { text: 'Name' }), pop);
    inside(add('TextBox', 'txtPName', 384, 208, 272, 28, { dataField: 'products.name', required: true }), pop);
    inside(add('Label', 'lblPPrice', 304, 250, 80, 22, { text: 'Price' }), pop);
    inside(add('TextBox', 'txtPPrice', 384, 248, 140, 28, { dataField: 'products.price', validate: 'number' }), pop);
    inside(add('Label', 'lblPPhoto', 304, 292, 80, 22, { text: 'Picture' }), pop);
    inside(add('FileUpload', 'uplPhoto', 384, 288, 272, 32, { dataField: 'products.photo', text: 'Choose picture' }), pop);
    inside(add('Button', 'btnPSave', 456, 400, 96, 32, { text: 'Save', action: 'save', bold: true, radius: 6 }), pop);
    inside(add('Button', 'btnPCancel', 560, 400, 96, 32, { text: 'Cancel', action: 'close', radius: 6, backColor: '#e1e1e1', foreColor: '#1b1b1b' }), pop);
  }

  function dashboard(f) {
    const { add, inside } = builder(f);
    f.title = 'Dashboard'; f.width = 960; f.height = 600;
    add('Label', 'lblTitle', 24, 16, 400, 36, Object.assign({ text: 'Dashboard' }, H1));
    add('Button', 'btnRefresh', 816, 20, 120, 30, { text: 'Refresh', action: 'refresh', radius: 6 });
    const cards = [['Customers', 'customers', '#e8f0fe'], ['Orders', 'orders', '#e6f4ea'], ['Products', 'products', '#fef7e0']];
    cards.forEach((cd, i) => {
      const x = 24 + i * 308;
      const p = add('Panel', 'pnl' + cd[0], x, 68, 292, 104, { borderStyle: 'none', backColor: cd[2], radius: 10 });
      inside(add('Label', 'lbl' + cd[0] + 'Count', x + 20, 84, 250, 44, { text: '0', fontSize: 24, bold: true, backColor: 'transparent' }), p);
      inside(add('Label', 'lbl' + cd[0] + 'Text', x + 20, 132, 250, 22, Object.assign({ text: cd[0] }, MUTE)), p);
    });
    add('Chart', 'chtSales', 24, 192, 448, 384, { chartType: 'bar', title: 'Sales per month', labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'], values: ['12', '19', '7', '15', '22', '18'] });
    add('Label', 'lblLatest', 492, 192, 300, 24, { text: 'Latest orders', bold: true, backColor: 'transparent' });
    add('DataGridView', 'dgvOrders', 492, 220, 444, 356, { dataField: 'orders', columns: ['id', 'customer', 'total'], autoLoad: true, searchBox: false, pageSize: 8, fillForm: false });
    f.events = { Load: 'Form_Load' };
    f.code = [
      '/* Count the rows of each table for the number cards */',
      'async function Form_Load(sender, e) {',
      "  lblCustomersCount.text = (await data.list('customers')).length;",
      "  lblOrdersCount.text = (await data.list('orders')).length;",
      "  lblProductsCount.text = (await data.list('products')).length;",
      '}'
    ].join('\n');
  }

  function about(f) {
    const { add, inside } = builder(f);
    f.title = 'About us'; f.width = 960; f.height = 600;
    add('Label', 'lblTitle', 24, 16, 400, 36, Object.assign({ text: 'About us' }, H1));
    add('HtmlBox', 'htmlStory', 24, 64, 912, 120, { html: '<p style="margin:0 0 10px;font-size:15px;line-height:1.6">We started in 2020 with one small shop and a big idea: good products, fair prices and friendly service.</p><p style="margin:0;font-size:15px;line-height:1.6">Today our team helps hundreds of customers every week. Write your own story here.</p>' });
    add('Label', 'lblTeam', 24, 204, 400, 28, { text: 'Our team', bold: true, fontSize: 14, backColor: 'transparent' });
    [['Maria Santos', 'Founder'], ['Jose Reyes', 'Sales'], ['Ana Cruz', 'Support']].forEach((m, i) => {
      const x = 24 + i * 308;
      const p = add('Panel', 'pnlMember' + (i + 1), x, 244, 292, 330, { borderStyle: 'none', backColor: '#f3f6f9', radius: 10 });
      inside(add('PictureBox', 'picMember' + (i + 1), x + 16, 260, 260, 200, { sizeMode: 'cover', alt: m[0], radius: 8 }), p);
      inside(add('Label', 'lblMember' + (i + 1), x + 16, 472, 260, 26, { text: m[0], bold: true, fontSize: 12, backColor: 'transparent' }), p);
      inside(add('Label', 'lblRole' + (i + 1), x + 16, 502, 260, 22, Object.assign({ text: m[1] }, MUTE)), p);
    });
  }

  function prices(f) {
    const { add, inside } = builder(f);
    f.title = 'Prices'; f.width = 960; f.height = 560;
    add('Label', 'lblTitle', 24, 16, 912, 36, Object.assign({ text: 'Prices' }, H1, { textAlign: 'center' }));
    add('Label', 'lblIntro', 24, 56, 912, 22, Object.assign({ text: 'Pick the plan that fits you. Change any time.', textAlign: 'center' }, MUTE));
    const contactPage = (Store.project && Store.project.forms.find((x) => /contact/i.test(x.name))) || null;
    [['Basic', '₱499', '/ month', 'Up to 100 customers\nEmail support\n1 user', '#f3f6f9'],
      ['Business', '₱1,499', '/ month', 'Up to 2,000 customers\nPhone and email support\n5 users\nReports', '#e8f0fe'],
      ['Pro', '₱2,999', '/ month', 'No limits\nSupport any time\n20 users\nReports and backups', '#f3f6f9']].forEach((pl, i) => {
      const x = 24 + i * 308;
      const p = add('Panel', 'pnlPlan' + (i + 1), x, 100, 292, 430, { borderStyle: 'none', backColor: pl[4], radius: 12 });
      inside(add('Label', 'lblPlan' + (i + 1), x + 24, 124, 244, 28, { text: pl[0], bold: true, fontSize: 13, backColor: 'transparent' }), p);
      inside(add('Label', 'lblPrice' + (i + 1), x + 24, 160, 180, 48, { text: pl[1], bold: true, fontSize: 26, backColor: 'transparent' }), p);
      inside(add('Label', 'lblPer' + (i + 1), x + 24, 210, 180, 22, Object.assign({ text: pl[2] }, MUTE)), p);
      inside(add('HtmlBox', 'htmlPlan' + (i + 1), x + 24, 246, 244, 190, { html: '<ul style="margin:0;padding-left:18px;line-height:1.9">' + pl[3].split('\n').map((t) => '<li>' + U.esc(t) + '</li>').join('') + '</ul>' }), p);
      inside(add('Button', 'btnChoose' + (i + 1), x + 24, 466, 244, 40, contactPage ? { text: 'Choose ' + pl[0], action: 'open', target: contactPage.name, bold: true, radius: 6 } : { text: 'Choose ' + pl[0], bold: true, radius: 6 }), p);
    });
  }

  const BUILD = { contact, products, dashboard, about, prices };

  /* A new form (not yet in the project) for Store.addForm(name, form) */
  function build(key, name) {
    const f = Store.normalizeForm({ name, title: name, width: 960, height: 600, layoutVersion: 2, controls: [] });
    f.controls = [];
    BUILD[key](f);
    return Store.normalizeForm(f);
  }

  window.WBPageTemplates = { LIST, build };
})();
