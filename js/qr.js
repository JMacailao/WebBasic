/* WebBasic - open your app on a phone with a QR code */
(function () {
  'use strict';
  const QR = {};
  window.WBQR = QR;

  /* SVG of a QR code for some text (vendor/qrcode.js, MIT) */
  QR.svg = function (text, cell) {
    if (typeof window.qrcode !== 'function') return '';
    const q = window.qrcode(0, 'M');
    q.addData(text, 'Byte');
    q.make();
    return q.createSvgTag({ cellSize: cell || 5, margin: 3, scalable: true, alt: 'QR code', title: text });
  };

  QR.pagesUrl = function (p, form) {
    if (!p.repo || !p.repo.pagesUrl || WBGen.isPhpDb(p)) return '';
    let base = p.repo.pagesUrl;
    if (!base.endsWith('/')) base += '/';
    return base + (p.repoFolder || '') + WBGen.folder(p) + form.name + '.html';
  };

  QR.dialog = async function (form) {
    const p = Store.project;
    form = form || p.forms[0];
    if (!form) return;
    const ext = WBGen.nativeMode(p) ? '.php' : '.html';
    const pages = QR.pagesUrl(p, form);
    const guess = p.phoneUrl || (p.xamppUrl ? p.xamppUrl.replace('//localhost', '//192.168.1.5') : 'http://192.168.1.5/' + (p.repo ? p.repo.name : p.name).replace(/[^A-Za-z0-9._-]+/g, '-') + '/');
    const node = U.el(`<div class="qr-dlg">
      <div class="seg" role="radiogroup" aria-label="Where your phone opens the app">
        <button type="button" role="radio" data-s="pages" aria-checked="${pages ? 'true' : 'false'}" ${pages ? '' : 'disabled'}>GitHub Pages</button>
        <button type="button" role="radio" data-s="lan" aria-checked="${pages ? 'false' : 'true'}">Your computer (Wi-Fi)</button>
      </div>
      <div class="qr-lan" ${pages ? 'hidden' : ''}>
        <div class="field"><label class="lbl" for="qrBase">Project address on your network</label><input id="qrBase" class="fld" value="${U.esc(guess)}" spellcheck="false"></div>
        <p class="hint">Your phone must be on the same Wi-Fi. Use your computer's address instead of localhost: on Windows run <code>ipconfig</code> and use the IPv4 Address, for example <code>http://192.168.1.5/myshop/</code>. Copy the newest zip into XAMPP's htdocs first.</p>
      </div>
      <p class="hint qr-pages" ${pages ? '' : 'hidden'}>Save to GitHub first so your phone gets the newest version. GitHub Pages can take a minute to update.</p>
      ${!pages ? '<p class="hint">' + (WBGen.isPhpDb(p) ? 'PHP projects run on XAMPP or a PHP host, not GitHub Pages.' : p.repo ? 'Turn on GitHub Pages on the dashboard to get a link that works anywhere.' : 'Connect a GitHub repo and turn on Pages to get a link that works anywhere.') + '</p>' : ''}
      <div class="qr-box" aria-live="polite"></div>
      <p class="qr-url small"></p>
    </div>`);
    let src = pages ? 'pages' : 'lan';
    const url = () => {
      if (src === 'pages') return pages;
      let b = node.querySelector('#qrBase').value.trim();
      if (!/^https?:\/\//.test(b)) return '';
      if (!b.endsWith('/')) b += '/';
      return b + WBGen.folder(p) + form.name + ext;
    };
    const draw = () => {
      const u = url();
      node.querySelector('.qr-lan').hidden = src !== 'lan';
      node.querySelector('.qr-pages').hidden = src !== 'pages';
      node.querySelector('.qr-box').innerHTML = u ? QR.svg(u) : '<p class="muted">Type an address that starts with http://</p>';
      node.querySelector('.qr-url').innerHTML = u ? '<a href="' + U.esc(u) + '" target="_blank" rel="noopener">' + U.esc(u) + '</a>' : '';
    };
    node.querySelector('.seg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-s]');
      if (!b || b.disabled) return;
      src = b.dataset.s;
      node.querySelectorAll('.seg [data-s]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      draw();
    });
    node.querySelector('#qrBase').addEventListener('input', U.debounce(draw, 150));
    draw();
    await U.dialog({
      title: 'Open ' + form.name + ' on your phone', node, width: 460,
      buttons: [{ label: 'Copy link', onClick: () => { const u = url(); if (u) U.copyText(u); return false; } }, { label: 'Done', primary: true, value: true }]
    });
    if (src === 'lan') {
      const b = node.querySelector('#qrBase').value.trim();
      if (/^https?:\/\//.test(b) && b !== p.phoneUrl) { p.phoneUrl = b; Store.save(); }
    }
  };
})();
