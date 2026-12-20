# WebBasic

**Make it simple and easy.** A drag and drop, Windows Forms style designer for the web. Draw a form, write its events, connect a database, and save every change to your own GitHub repo.

It's plain HTML, CSS and JavaScript with no build step. It runs from GitHub Pages, from XAMPP, or from any web server, and it installs as an app (PWA).

## What it does

**Designer**
- Toolbox: Button, Label, TextBox, CheckBox, RadioButton, ComboBox, ListBox, DateTimePicker, NumericUpDown, LinkLabel, PictureBox, ProgressBar, HtmlBox, RichTextBox, MenuStrip, StatusStrip, GroupBox, Panel, TabControl, DataGridView, Chart, Timer
- Real containers: controls dropped in a GroupBox, Panel or tab page belong to it and move with it
- Anchor and Dock, like WinForms: stretch with the window, stick to an edge, or fill. New forms fill the browser window.
- Snaplines: blue guides when a control lines up with another control or the form
- Drag from the toolbox, or tap then tap the form on a phone
- Move with an 8 px snap grid (hold Alt to move freely), resize with 8 handles, select many with a drag box
- Align and same-size tools, bring to front / send to back, lock
- Properties and Events, like Visual Studio. Double-click a control to write its handler.
- Opacity, colors, fonts, CSS classes and tooltips
- Undo and redo, copy, cut, paste, duplicate, plus keyboard shortcuts for everything (press `Ctrl+/`)

**Code**
- HTML, CSS, JS, PHP and Config tabs in a real code editor: colors, line numbers, brackets, and autocomplete for your controls and their properties (Ctrl+Space)
- Every form gets its own `Name.html`, `Name.css` and `Name.js`, created automatically
- Your own HTML, CSS and JS are kept when WebBasic rewrites the generated parts
- Shared `common.css` and `common.js` for all forms

**Run and preview**
- **Run (F5)** opens your form in a real browser tab (Chrome, Edge or any browser) at an address like `…/run/forms/CustomerEntry.html`
  - Links, menus and `Form.open()` move between forms like a real website
  - The tab reloads by itself every time you change something in WebBasic
  - Use the browser's DevTools (F12) to inspect elements and debug your JS
  - Supabase and Firebase projects use your real database
  - PHP projects (MariaDB/XAMPP) ask first: **Open on XAMPP** (your `http://localhost/...` address, remembered) or **Run here with test data**
  - Needs WebBasic opened from `https://` or `localhost`. Opened as a plain file, Run opens just the current form
- **Preview (Shift+F5)** runs the form inside WebBasic at Desktop, Tablet (768) and Phone (390) sizes
- On phones, controls stack into one column automatically

**Data**
- Supabase, Firebase, MariaDB or XAMPP MySQL, or browser-only storage for testing
- Bind a control with `DataField` (for example `customers.name`), then use `Form.save('customers')`, `Form.setRecord(row)`, `data.list('customers')` and friends
- For MySQL and MariaDB, pick **JS + API** (`api/crud.php`) or **Native PHP** (one `form.php` page that posts to itself)
- Generates `config/config.js`, `.env`, `.env.example`, `.gitignore`, `.htaccess`, `schema.sql`, `schema-supabase.sql` and `firestore.rules`
- `.env` is never pushed to GitHub

**Forms that work together**
- **Form from a table:** type `products: name, price:number, category:list(Food|Drinks), active:bool`, and you get fields, a searchable list, and New / Save / Delete with working code.
- **Form.open('OrdersForm', { id: 5 })** opens another form; the other form reads `Form.args`. MenuStrip items can open a form directly: `Orders => OrdersForm`.
- **Sign-in:** a ready Login form. Set *Requires sign-in* and *Allowed roles* on any form.
  - Supabase Auth or Firebase Auth from the browser
  - PHP sessions for MariaDB and XAMPP; the first account becomes admin
  - Browser only: any email works, for testing

**Images.** Upload once and reuse anywhere. Big photos are shrunk and saved as WebP.

**GitHub**
- Create a new repo or use an existing one; starter files go in as one commit
- Save to GitHub pushes only changed files as one commit, and deleted forms are removed
- Pull latest, and turn on GitHub Pages with one click
- History: see every save and restore the whole project, or just one form, from any version

## Use it

### On GitHub Pages
1. In this repo: **Settings > Pages > Deploy from a branch**, pick `main` and `/ (root)`.
2. Open the link GitHub gives you, then use your browser's **Install app** to add it to your PC or phone.

### On your PC
- **XAMPP:** copy this folder into `htdocs`, then open `http://localhost/WebBasic/`.
- **Python:** run `python -m http.server` in this folder, then open `http://localhost:8000/`.

Opening `index.html` by double-clicking also works, but installing as an app and working offline need `https://` or `localhost`.

## Signing in to GitHub

**For now: a personal access token.** On the sign-in screen, choose *Use a personal access token*. The link opens GitHub with the `repo` scope already ticked. Fine-grained tokens also work if you give them Contents, Administration and Pages, all set to "Read and write".

The token stays in that browser only (local storage), so use WebBasic on your own device, and use **Sign out** to remove it.

**Later: one-click "Continue with GitHub"** through Supabase Auth, with no server of your own:
1. On GitHub: Settings > Developer settings > OAuth Apps > New. Callback URL: `https://YOUR-PROJECT.supabase.co/auth/v1/callback`
2. In Supabase: Authentication > Providers > GitHub. Paste the Client ID and secret.
3. In Supabase: Authentication > URL Configuration. Add your WebBasic address, for example `https://jmacailao.github.io/WebBasic/`.
4. In WebBasic, on the sign-in screen, choose **Set up "Continue with GitHub"** and paste the Supabase URL and publishable key.

You can also choose **Work offline**. Projects are then saved in the browser, and you can download a zip at any time.

## Keyboard shortcuts

| Action | Keys |
|---|---|
| Copy / Cut / Paste / Duplicate | Ctrl+C / Ctrl+X / Ctrl+V / Ctrl+D |
| Undo / Redo | Ctrl+Z / Ctrl+Y |
| Select all / Delete | Ctrl+A / Delete |
| Move 1 px / 8 px / Resize | Arrows / Ctrl+Arrows / Shift+Arrows |
| Bring to front / Send to back | Ctrl+Shift+] / Ctrl+Shift+[ |
| Run in a browser tab | F5 |
| Preview inside WebBasic / Phone preview | Shift+F5 / Ctrl+Shift+M |
| Code / Properties | F7 / F4 |
| Save / Save to GitHub | Ctrl+S / Ctrl+Shift+S |
| Grid / Zoom | Ctrl+G / Ctrl+Plus, Ctrl+Minus, Ctrl+0 |
| Minimize toolbox / properties / code | Ctrl+Alt+1 / 2 / 3 |
| Autocomplete in the code editor | Ctrl+Space |
| All shortcuts | Ctrl+/ |

## Code you can use in a form

```js
async function btnSave_Click(sender, e) {
  if (txtName.text.trim() === '') {
    await MessageBox.show('Please type the name.', 'Missing info');
    return;
  }
  await Form.save('customers');                        // insert, or update a loaded row
  dgvCustomers.dataSource = await data.list('customers');
}

function dgvCustomers_CellClick(sender, e) {
  Form.setRecord(e.row, 'customers');                  // load the clicked row into the form
}
```

- **Controls:** `.text`, `.value`, `.checked`, `.items`, `.selectedIndex`, `.enabled`, `.visible`, `.backColor`, `.foreColor`, `.opacity`, `.image`, `.focus()`
- **Grid:** `.dataSource`, `.addRow()`, `.clearRows()`, `.selectedRow`
- **Data:** `data.list`, `data.get`, `data.insert`, `data.update`, `data.remove`
- **Form:** `Form.getRecord`, `Form.setRecord`, `Form.save`, `Form.remove`, `Form.clear`, `Form.title`, `Form.close()`
- **MessageBox:** `MessageBox.show(text, title)`, `MessageBox.confirm(text, title)`
- **Forms:** `Form.open(name, args)`, `Form.args`
- **Sign-in:** `auth.signIn(email, password)`, `auth.signUp(email, password)`, `auth.signOut()`, `auth.user`, `auth.role`, `auth.require(['admin'])`
- **More controls:**
  - TabControl: `.selectedIndex`
  - MenuStrip: `ItemClicked` event, `e.item`
  - StatusStrip: `.text`, `.setPanel(i, text)`
  - RichTextBox: `.html`
  - Chart: `.setData(labels, values)`, `.dataSource`

## Files in this repo

```
index.html          the app
css/app.css         app styles
js/util.js          helpers, storage, dialogs
js/controls.js      control types, properties, events
js/layoutmodel.js   containers, Anchor and Dock
js/codeeditor.js    code editor setup and autocomplete
js/wizard.js        new form templates and Form from a table
js/run.js           Run: serves the project to a real browser tab, live reload
js/runtime.js       the runtime shipped to every exported project as common.js
js/generate.js      turns a project into HTML, CSS, JS, PHP and config files
js/store.js         project data, autosave, undo/redo
js/github.js        GitHub API: repos, commits, Pages, sign-in
js/sync.js          push, pull, connect a repo
js/editor.js        the designer surface
js/panels.js        toolbox, files, images, data, properties, events, code
js/screens.js       sign in, choose repo, dashboard
js/app.js           routes and shared actions
sw.js, manifest.json  offline and install support; sw.js also serves run/
vendor/jszip.min.js   zip export (MIT, see vendor/jszip-LICENSE.md)
vendor/codemirror/    code editor (MIT, see vendor/codemirror/LICENSE)
```

When you change app files, bump `VERSION` in `sw.js` so installed copies update.
