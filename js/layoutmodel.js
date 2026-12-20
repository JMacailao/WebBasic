/* WebBasic - layout model shared by the designer and the code generator:
   which container a control belongs to, Dock and Anchor, and tab pages.
   Positions in the project are always kept relative to the form (absolute), so the designer
   stays simple; exported files nest controls inside their containers with relative positions. */
(function () {
  'use strict';
  const C = window.WBControls;
  const TAB_HEAD = 26;

  const L = { TAB_HEAD };
  const T = (c) => C.TYPES[c.type] || {};
  L.isContainer = (c) => !!T(c).container;
  L.isVisual = (c) => !T(c).nonVisual;
  L.byId = (f, id) => f.controls.find((c) => c.id === id) || null;
  L.parentOf = (f, c) => (c.parent ? L.byId(f, c.parent) : null);

  /* The area children of a container (or of the form) are laid out in */
  L.area = function (f, cont) {
    if (!cont) return { x: 0, y: 0, w: f.width, h: f.height };
    if (T(cont).tabs) return { x: cont.x, y: cont.y + TAB_HEAD, w: cont.w, h: Math.max(0, cont.h - TAB_HEAD) };
    return { x: cont.x, y: cont.y, w: cont.w, h: cont.h };
  };

  L.children = function (f, parentId, page) {
    return f.controls.filter((c) => L.isVisual(c) && (c.parent || null) === (parentId || null) &&
      (page == null || (+c.page || 0) === page)).sort((a, b) => (a.z || 0) - (b.z || 0));
  };

  L.descendants = function (f, id) {
    const out = [];
    const walk = (pid) => f.controls.forEach((c) => { if (c.parent === pid) { out.push(c); walk(c.id); } });
    walk(id);
    return out;
  };

  L.depth = function (f, c) {
    let d = 0, p = L.parentOf(f, c);
    while (p && d < 20) { d++; p = L.parentOf(f, p); }
    return d;
  };

  /* Is the control on a tab page that is not showing in the designer? */
  L.hiddenByTab = function (f, c, activePages) {
    let k = c, guard = 0;
    while (k && k.parent && guard++ < 20) {
      const p = L.byId(f, k.parent);
      if (!p) return false;
      if (T(p).tabs) {
        const act = activePages && activePages[p.id] != null ? activePages[p.id] : (+p.props.selectedIndex || 0);
        if ((+k.page || 0) !== act) return true;
      }
      k = p;
    }
    return false;
  };

  /* Pick the container a control now sits in: the deepest container (not itself or inside itself)
     whose area holds the control's center. Tab controls take the page that is showing. */
  L.assignParent = function (f, c, activePages) {
    if (!L.isVisual(c)) { c.parent = null; return; }
    const mine = new Set(L.descendants(f, c.id).map((k) => k.id).concat([c.id]));
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    let best = null, bestDepth = -1;
    f.controls.forEach((k) => {
      if (!L.isContainer(k) || mine.has(k.id) || L.hiddenByTab(f, k, activePages)) return;
      const a = L.area(f, k);
      if (cx < a.x || cx > a.x + a.w || cy < a.y || cy > a.y + a.h) return;
      const d = L.depth(f, k);
      if (d > bestDepth || (d === bestDepth && (k.z || 0) > (best.z || 0))) { best = k; bestDepth = d; }
    });
    c.parent = best ? best.id : null;
    if (best && T(best).tabs) c.page = activePages && activePages[best.id] != null ? activePages[best.id] : (+best.props.selectedIndex || 0);
    else delete c.page;
    /* children draw above their container */
    if (best && (c.z || 0) <= (best.z || 0)) c.z = (best.z || 0) + 1;
  };

  L.moveWithChildren = function (f, c, dx, dy) {
    L.descendants(f, c.id).forEach((k) => { k.x += dx; k.y += dy; });
  };

  const anchorSet = (c) => {
    const a = String(c.props.anchor == null ? 'Top, Left' : c.props.anchor);
    return { t: /Top/.test(a), l: /Left/.test(a), r: /Right/.test(a), b: /Bottom/.test(a) };
  };
  L.anchorSet = anchorSet;

  /* A parent area changed size by dw, dh: move or stretch its children the way WinForms Anchor does */
  L.anchorResize = function (f, parentId, page, dw, dh) {
    if (!dw && !dh) return;
    L.children(f, parentId, page).forEach((c) => {
      if (c.props.dock && c.props.dock !== 'None') return;
      const a = anchorSet(c);
      const ox = c.x, oy = c.y, ow = c.w, oh = c.h;
      if (a.l && a.r) c.w = Math.max(8, c.w + dw); else if (a.r && !a.l) c.x += dw; else if (!a.l && !a.r) c.x += Math.round(dw / 2);
      if (a.t && a.b) c.h = Math.max(8, c.h + dh); else if (a.b && !a.t) c.y += dh; else if (!a.t && !a.b) c.y += Math.round(dh / 2);
      if (c.x !== ox || c.y !== oy) L.moveWithChildren(f, c, c.x - ox, c.y - oy);
      if (L.isContainer(c) && (c.w !== ow || c.h !== oh)) L.containerResized(f, c, c.w - ow, c.h - oh);
    });
  };
  L.containerResized = function (f, c, dw, dh) {
    if (T(c).tabs) (c.props.tabs || ['']).forEach((_, i) => L.anchorResize(f, c.id, i, dw, dh));
    else L.anchorResize(f, c.id, null, dw, dh);
  };

  /* Lay out docked controls in every area, back to front, like WinForms */
  L.applyDocks = function (f) {
    const doArea = (parentId, page, a) => {
      const area = { x: a.x, y: a.y, w: a.w, h: a.h };
      const kids = L.children(f, parentId, page);
      kids.filter((c) => c.props.dock && c.props.dock !== 'None').forEach((c) => {
        const ox = c.x, oy = c.y, ow = c.w, oh = c.h;
        const d = c.props.dock;
        if (d === 'Top') { c.x = area.x; c.y = area.y; c.w = area.w; area.y += c.h; area.h -= c.h; }
        else if (d === 'Bottom') { c.x = area.x; c.y = area.y + area.h - c.h; c.w = area.w; area.h -= c.h; }
        else if (d === 'Left') { c.x = area.x; c.y = area.y; c.h = area.h; area.x += c.w; area.w -= c.w; }
        else if (d === 'Right') { c.x = area.x + area.w - c.w; c.y = area.y; c.h = area.h; area.w -= c.w; }
        else if (d === 'Fill') { c.x = area.x; c.y = area.y; c.w = Math.max(8, area.w); c.h = Math.max(8, area.h); }
        area.w = Math.max(0, area.w); area.h = Math.max(0, area.h);
        if (c.x !== ox || c.y !== oy) L.moveWithChildren(f, c, c.x - ox, c.y - oy);
        if (L.isContainer(c) && (c.w !== ow || c.h !== oh)) L.containerResized(f, c, c.w - ow, c.h - oh);
      });
      kids.filter(L.isContainer).forEach((k) => {
        if (T(k).tabs) (k.props.tabs || ['']).forEach((_, i) => doArea(k.id, i, L.area(f, k)));
        else doArea(k.id, null, L.area(f, k));
      });
    };
    doArea(null, null, L.area(f, null));
  };

  /* CSS position for a control inside its parent: Dock and Anchor become left/right/top/bottom */
  L.rectCss = function (f, c) {
    const a = L.area(f, L.parentOf(f, c));
    const x = c.x - a.x, y = c.y - a.y, r = a.w - (x + c.w), b = a.h - (y + c.h);
    const d = c.props.dock || 'None';
    const px = (n) => Math.round(n) + 'px';
    if (d === 'Top') return ['left:' + px(x), 'right:' + px(r), 'top:' + px(y), 'height:' + px(c.h)];
    if (d === 'Bottom') return ['left:' + px(x), 'right:' + px(r), 'bottom:' + px(b), 'height:' + px(c.h)];
    if (d === 'Left') return ['left:' + px(x), 'top:' + px(y), 'bottom:' + px(b), 'width:' + px(c.w)];
    if (d === 'Right') return ['right:' + px(r), 'top:' + px(y), 'bottom:' + px(b), 'width:' + px(c.w)];
    if (d === 'Fill') return ['left:' + px(x), 'right:' + px(r), 'top:' + px(y), 'bottom:' + px(b)];
    const an = anchorSet(c);
    const out = [];
    /* No anchor on a side: stay centered the way it was placed, like WinForms */
    const mid = (off) => 'calc(50% ' + (off < 0 ? '- ' : '+ ') + Math.abs(Math.round(off)) + 'px)';
    if (an.l && an.r) out.push('left:' + px(x), 'right:' + px(r));
    else if (an.r) out.push('right:' + px(r), 'width:' + px(c.w));
    else if (an.l) out.push('left:' + px(x), 'width:' + px(c.w));
    else out.push('left:' + mid(x - a.w / 2), 'width:' + px(c.w));
    if (an.t && an.b) out.push('top:' + px(y), 'bottom:' + px(b));
    else if (an.b) out.push('bottom:' + px(b), 'height:' + px(c.h));
    else if (an.t) out.push('top:' + px(y), 'height:' + px(c.h));
    else out.push('top:' + mid(y - a.h / 2), 'height:' + px(c.h));
    return out;
  };

  /* Older projects: give every control a parent from where it sits */
  L.migrate = function (f) {
    if (f.layoutVersion >= 2) return;
    const sorted = f.controls.slice().sort((a, b) => (b.w * b.h) - (a.w * a.h));
    sorted.forEach((c) => { if (c.parent === undefined) L.assignParent(f, c, null); });
    f.layoutVersion = 2;
  };

  window.WBLayout = L;
})();
