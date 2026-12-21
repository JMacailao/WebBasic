/* WebBasic - phones and tablets: pinch to zoom the designer, press and hold (or right-click) for a menu */
(function () {
  'use strict';
  const Ed = window.WBEditor;
  const $ = (s, r) => (r || document).querySelector(s);
  const T = {};
  window.WBTouch = T;

  /* ---------- the menu ---------- */
  let menu = null;
  T.closeMenu = function () {
    if (!menu) return;
    menu.remove(); menu = null;
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', onKey, true);
  };
  function outside(e) { if (menu && !menu.contains(e.target)) T.closeMenu(); }
  function onKey(e) {
    if (!menu) return;
    const items = Array.from(menu.querySelectorAll('button'));
    const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); T.closeMenu(); if (Ed.el && Ed.el.canvas) Ed.el.canvas.focus(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  }
  T.showMenu = function (x, y, entries) {
    T.closeMenu();
    menu = document.createElement('div');
    menu.className = 'ctx-menu';
    menu.setAttribute('role', 'menu');
    entries.forEach((en) => {
      if (en === '-') { menu.appendChild(document.createElement('hr')); return; }
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = en.label;
      b.addEventListener('click', () => { T.closeMenu(); en.run(); });
      menu.appendChild(b);
    });
    document.body.appendChild(menu);
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.max(6, Math.min(x, innerWidth - r.width - 6)) + 'px';
    menu.style.top = Math.max(6, Math.min(y, innerHeight - r.height - 6)) + 'px';
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', onKey, true);
    const first = menu.querySelector('button');
    if (first) first.focus();
  };

  function controlMenu(id) {
    const c = Ed.form.controls.find((k) => k.id === id);
    const def = c && WBControls.TYPES[c.type];
    const firstEvent = def && def.events && def.events[0];
    return [
      firstEvent ? { label: 'Write code (' + firstEvent + ')', run: () => Ed.addHandler(id) } : null,
      { label: 'Properties', run: () => { Ed.el.right.classList.add('open'); Ed.el.left.classList.remove('open'); } },
      '-',
      { label: 'Cut', run: () => Ed.copy(true) },
      { label: 'Copy', run: () => Ed.copy(false) },
      Ed.clipboard ? { label: 'Paste', run: () => Ed.paste() } : null,
      { label: 'Duplicate', run: () => Ed.duplicate() },
      '-',
      { label: 'Bring to front', run: () => Ed.zOrder('front') },
      { label: 'Send to back', run: () => Ed.zOrder('back') },
      '-',
      { label: 'Delete', run: () => Ed.deleteSelected() }
    ].filter(Boolean);
  }
  function formMenu() {
    return [
      Ed.clipboard ? { label: 'Paste', run: () => Ed.paste() } : null,
      { label: 'Select all', run: () => Ed.select(Ed.form.controls.filter((c) => !c.parent || true).map((c) => c.id)) },
      { label: 'Form code (Load)', run: () => Ed.addHandler(null) },
      { label: 'Form properties', run: () => { Ed.select([]); Ed.el.right.classList.add('open'); Ed.el.left.classList.remove('open'); } },
      '-',
      { label: 'Run', run: () => WBRun.start(Ed.form) },
      { label: 'Preview at phone size', run: () => Ed.preview('phone') }
    ].filter(Boolean);
  }
  function openAt(x, y, target) {
    const ctlEl = target && target.closest ? target.closest('.wb-client > [data-id]') : null;
    if (ctlEl) {
      const id = ctlEl.dataset.id;
      if (Ed.sel.indexOf(id) < 0) Ed.select([id]);
      T.showMenu(x, y, controlMenu(id));
    } else T.showMenu(x, y, formMenu());
  }

  /* ---------- wire up the canvas (called after each canvas render) ---------- */
  T.bind = function (client) {
    let timer = null, start = null, fired = false;
    const cancel = () => { clearTimeout(timer); timer = null; };
    client.addEventListener('pointerdown', (e) => {
      fired = false;
      if (e.pointerType !== 'touch' || T.pinching) return;
      start = { x: e.clientX, y: e.clientY, target: e.target };
      cancel();
      timer = setTimeout(() => {
        timer = null; fired = true;
        if (T.pinching) return;
        if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) { /* ignore */ } }
        openAt(start.x, start.y, start.target);
      }, 550);
    });
    client.addEventListener('pointermove', (e) => { if (timer && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) cancel(); });
    client.addEventListener('pointerup', cancel);
    client.addEventListener('pointercancel', cancel);
    client.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      cancel();
      if (fired) { fired = false; return; }
      openAt(e.clientX, e.clientY, e.target);
    });
  };

  /* ---------- pinch to zoom ---------- */
  let pinchUp = null;
  T.bindPinch = function (canvas) {
    if (canvas.__pinch) return;
    canvas.__pinch = true;
    const pts = new Map();
    let startDist = 0, startZoom = 1, raf = 0, pending = 0;
    const dist = () => { const p = Array.from(pts.values()); return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); };
    let pan = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      /* one finger on an empty spot: scroll the canvas */
      const onThing = e.target.closest && e.target.closest('.wb-client > [data-id], .handle, .form-handle, .ed-tray [data-id], .ctx-menu');
      pan = pts.size === 1 && !onThing ? { id: e.pointerId, x: e.clientX, y: e.clientY, l: canvas.scrollLeft, t: canvas.scrollTop } : null;
      if (pts.size === 2) { pan = null; T.pinching = true; T.closeMenu(); startDist = dist() || 1; startZoom = Ed.zoom; }
    }, true);
    canvas.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pan && pan.id === e.pointerId) { canvas.scrollLeft = pan.l - (e.clientX - pan.x); canvas.scrollTop = pan.t - (e.clientY - pan.y); return; }
      if (pts.size !== 2 || !T.pinching) return;
      pending = Math.round(Math.min(3, Math.max(0.25, startZoom * dist() / startDist)) * 20) / 20;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (pending && pending !== Ed.zoom) Ed.setZoom(pending); });
    }, true);
    const up = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pan && pan.id === e.pointerId) {
        /* a tap (not a scroll) on an empty spot selects the form, like a click */
        if (e.type === 'pointerup' && Math.hypot(e.clientX - pan.x, e.clientY - pan.y) < 8 && !menu && e.target.closest && e.target.closest('.wb-client')) Ed.select([]);
        pan = null;
      }
      if (pts.size < 2 && T.pinching) setTimeout(() => { if (pts.size < 2) T.pinching = false; }, 60);
    };
    /* finger lifts are watched on the window; only the newest canvas listens */
    if (pinchUp) { window.removeEventListener('pointerup', pinchUp, true); window.removeEventListener('pointercancel', pinchUp, true); }
    pinchUp = up;
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  };
})();
