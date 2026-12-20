/* WebBasic - editor panels: resize by dragging their edges, minimize and restore, remembered per device */
(function () {
  'use strict';
  const Ed = window.WBEditor;
  const $$ = U.$$;
  const DEF = { leftW: 236, rightW: 300, codeH: 280 };
  const LIM = { leftW: [160, 520], rightW: [220, 560], codeH: [120, 900] };
  const small = () => window.innerWidth < 900;

  function save() { U.pref.set('layout', Ed.layout); }

  /* Put the remembered sizes on the panels */
  Ed.applyLayout = function () {
    if (!Ed.el || !Ed.layout) return;
    const L = Ed.layout;
    const left = Ed.el.left, right = Ed.el.right, code = Ed.el.code;
    const splits = Ed.root ? $$('.ed-split, .ed-hsplit', Ed.root) : [];
    if (small()) {
      /* Phones and small tablets use slide-over panels instead */
      left.style.width = ''; right.style.width = ''; code.style.height = '';
      left.classList.remove('mini'); right.classList.remove('mini');
      splits.forEach((s) => { s.hidden = s.dataset.split !== 'code' || !Ed.codeOpen; });
      if (Ed.codeOpen) code.style.height = Math.min(L.codeH, Math.round(window.innerHeight * 0.45)) + 'px';
      return;
    }
    left.classList.toggle('mini', !!L.leftMini);
    right.classList.toggle('mini', !!L.rightMini);
    left.style.width = L.leftMini ? '' : clampW('leftW', L.leftW) + 'px';
    right.style.width = L.rightMini ? '' : clampW('rightW', L.rightW) + 'px';
    const maxH = Math.max(LIM.codeH[0], Math.round((Ed.el.code.parentElement.clientHeight || window.innerHeight) * 0.75));
    code.style.height = Ed.codeOpen ? Math.min(Math.max(L.codeH, LIM.codeH[0]), maxH) + 'px' : '';
    splits.forEach((s) => {
      const which = s.dataset.split;
      s.hidden = which === 'left' ? !!L.leftMini : which === 'right' ? !!L.rightMini : !Ed.codeOpen;
      const val = which === 'left' ? L.leftW : which === 'right' ? L.rightW : L.codeH;
      s.setAttribute('aria-valuenow', String(Math.round(val)));
      s.setAttribute('aria-valuemin', String(LIM[which === 'left' ? 'leftW' : which === 'right' ? 'rightW' : 'codeH'][0]));
      s.setAttribute('aria-valuemax', String(LIM[which === 'left' ? 'leftW' : which === 'right' ? 'rightW' : 'codeH'][1]));
    });
  };

  function clampW(key, v) { return U.clamp(Math.round(v), LIM[key][0], LIM[key][1]); }

  /* Minimize / restore a panel: 'left' (toolbox), 'right' (properties) or 'code' */
  Ed.togglePanel = function (which, force) {
    const L = Ed.layout;
    if (small()) {
      if (which === 'code') { Ed.codeOpen = force != null ? force : !Ed.codeOpen; U.pref.set('codeOpen', Ed.codeOpen); Ed.renderCode(); Ed.renderBar(); Ed.applyLayout(); return; }
      const el = which === 'left' ? Ed.el.left : Ed.el.right;
      el.classList.toggle('open', force != null ? force : !el.classList.contains('open'));
      return;
    }
    if (which === 'left') { L.leftMini = force != null ? !force : !L.leftMini; Ed.renderLeft(); }
    else if (which === 'right') { L.rightMini = force != null ? !force : !L.rightMini; Ed.renderRight(); }
    else { Ed.codeOpen = force != null ? force : !Ed.codeOpen; U.pref.set('codeOpen', Ed.codeOpen); Ed.renderCode(); Ed.renderBar(); }
    save();
    Ed.applyLayout();
    const name = which === 'left' ? 'Toolbox' : which === 'right' ? 'Properties' : 'Code panel';
    const shown = which === 'left' ? !L.leftMini : which === 'right' ? !L.rightMini : Ed.codeOpen;
    U.toast(name + (shown ? ' restored' : ' minimized'));
  };

  Ed.resetPanel = function (which) {
    const key = which === 'left' ? 'leftW' : which === 'right' ? 'rightW' : 'codeH';
    Ed.layout[key] = DEF[key];
    save();
    Ed.applyLayout();
  };

  Ed.bindSplitters = function (root) {
    $$('.ed-split, .ed-hsplit', root).forEach((sp) => {
      const which = sp.dataset.split;
      const key = which === 'left' ? 'leftW' : which === 'right' ? 'rightW' : 'codeH';
      sp.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const start = which === 'code' ? e.clientY : e.clientX;
        const startVal = which === 'left' ? Ed.el.left.offsetWidth : which === 'right' ? Ed.el.right.offsetWidth : Ed.el.code.offsetHeight;
        sp.classList.add('dragging');
        document.body.classList.add(which === 'code' ? 'resizing-v' : 'resizing-h');
        try { sp.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        const move = (ev) => {
          const d = (which === 'code' ? ev.clientY : ev.clientX) - start;
          const v = which === 'left' ? startVal + d : startVal - d;
          Ed.layout[key] = U.clamp(v, LIM[key][0], LIM[key][1]);
          /* Drag a side panel almost shut and it minimizes */
          if (which !== 'code' && v < LIM[key][0] - 60) { Ed.layout[key] = DEF[key]; Ed.layout[which === 'left' ? 'leftMini' : 'rightMini'] = true; up(); if (which === 'left') Ed.renderLeft(); else Ed.renderRight(); save(); Ed.applyLayout(); return; }
          Ed.applyLayout();
        };
        const up = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          window.removeEventListener('pointercancel', up);
          sp.classList.remove('dragging');
          document.body.classList.remove('resizing-v', 'resizing-h');
          save();
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
      });
      sp.addEventListener('dblclick', () => Ed.resetPanel(which));
      sp.addEventListener('keydown', (e) => {
        const step = e.shiftKey ? 48 : 16;
        let d = 0;
        if (which === 'code') { if (e.key === 'ArrowUp') d = step; if (e.key === 'ArrowDown') d = -step; }
        else if (which === 'left') { if (e.key === 'ArrowRight') d = step; if (e.key === 'ArrowLeft') d = -step; }
        else { if (e.key === 'ArrowLeft') d = step; if (e.key === 'ArrowRight') d = -step; }
        if (d) { e.preventDefault(); e.stopPropagation(); Ed.layout[key] = U.clamp(Ed.layout[key] + d, LIM[key][0], LIM[key][1]); save(); Ed.applyLayout(); return; }
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); Ed.togglePanel(which); }
        if (e.key === 'Home') { e.preventDefault(); e.stopPropagation(); Ed.resetPanel(which); }
      });
    });
  };

  let wasSmall = small();
  window.addEventListener('resize', U.debounce(() => {
    if (!Ed.active) return;
    const now = small();
    if (now !== wasSmall) { wasSmall = now; Ed.renderLeft(); Ed.renderRight(); }
    Ed.applyLayout();
  }, 120));
})();
