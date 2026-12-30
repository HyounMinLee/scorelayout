'use strict';
/* ===== 대화상자 (테마에 맞춘 자체 구현) ===== */

const Dialogs = {
  stack: [],

  open({ title, content, buttons = [{ label: '닫기' }], size = '', danger = false, onClose, closeOnBackdrop = false, footClass = '' }) {
    const back = el('div', { class: 'modal-back' });
    const m = el('div', { class: `modal ${size}`, role: 'dialog', 'aria-modal': 'true' });
    const closeBtn = el('button', { class: 'ib', type: 'button', title: '닫기', html: icon('close') });
    const head = el('div', { class: 'modal-head' }, el('span', { class: 'dot' + (danger ? ' danger' : '') }), el('div', { class: 'mt' }, title), el('div', { class: 'spacer' }), closeBtn);
    const body = el('div', { class: 'modal-body' });
    if (typeof content === 'string') body.append(el('p', null, content)); else if (content) body.append(content);
    const foot = el('div', { class: 'modal-foot' + (footClass ? ' ' + footClass : '') });
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      back.remove();
      this.stack = this.stack.filter(x => x !== api);
      document.removeEventListener('keydown', onKey, true);
      onClose?.();
    };
    const onKey = e => {
      if (this.stack[this.stack.length - 1] !== api) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    };
    for (const b of buttons) {
      const be = el('button', { class: `btn ${b.kind || 'outline'}`, type: 'button' });
      setBtn(be, b.icon || '', b.label);
      if (!b.icon) be.innerHTML = `<span>${b.label}</span>`;
      be.onclick = async () => {
        const r = b.action ? await b.action() : undefined;
        if (r !== false && !b.keepOpen) close();
      };
      foot.append(be);
    }
    closeBtn.onclick = close;
    if (closeOnBackdrop) back.addEventListener('pointerdown', e => { if (e.target === back) close(); });
    m.append(head, body);
    if (buttons.length) m.append(foot);
    back.append(m);
    $('#modalRoot').append(back);
    document.addEventListener('keydown', onKey, true);
    const api = { close, body, el: m };
    this.stack.push(api);
    return api;
  },

  alert(title, msg) {
    return new Promise(res => this.open({ title, content: msg, buttons: [{ label: '확인', kind: 'accent' }], onClose: res, closeOnBackdrop: true }));
  },

  confirm(title, msg, okLabel = '확인', danger = false) {
    return new Promise(res => {
      let ok = false;
      this.open({
        title, content: msg, danger,
        buttons: [{ label: '취소' }, { label: okLabel, kind: danger ? 'accent danger-fill' : 'accent', action: () => { ok = true; } }],
        onClose: () => res(ok),
      });
    });
  },

  prompt(title, label, value) {
    return new Promise(res => {
      let out = null;
      const inp = el('input', { class: 'text-input', value: value || '', style: { width: '100%' } });
      const d = this.open({
        title, content: el('div', { class: 'form' }, el('div', { class: 'muted' }, label), inp),
        buttons: [{ label: '취소' }, { label: '확인', kind: 'accent', action: () => { out = inp.value; } }],
        onClose: () => res(out),
      });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { out = inp.value; d.close(); } });
      setTimeout(() => { inp.focus(); inp.select(); }, 30);
    });
  },

  /* ===== 자르기 · 분할 ===== */
  async crop(id) {
    const it = App.item(id);
    if (!it || it.kind !== 'image') return;
    await ImageCache.ensure(it.imageID);
    const lib = Library.images.get(it.imageID);
    const src = ImageCache.display.get(it.imageID);
    const gray = ImageCache.grayOf(it.imageID);
    if (!lib || !src) { this.alert('자르기', '이미지를 불러오지 못했습니다.'); return; }

    const st = { crop: { ...it.crop }, splits: [], snap: true };
    const stage = el('div', { class: 'crop-stage' });
    const cv = el('canvas');
    stage.append(cv);
    const info = el('div', { class: 'info-box' });
    const snapSw = el('input', { type: 'checkbox' });
    snapSw.checked = true;
    snapSw.onchange = () => { st.snap = snapSw.checked; };
    const nSel = el('select', null, ...[2, 3, 4, 5, 6, 8].map(n => el('option', { value: n }, `${n}조각`)));
    const side = el('div', { class: 'crop-side' },
      info,
      el('label', { class: 'switch' }, snapSw, el('span', { class: 'track' }), '분할선을 오선 사이 빈 줄에 맞춤'),
      btn('crop', '자동 여백 제거', () => {
        if (!gray) return;
        const b = gray.inkBounds(st.crop);
        if (!b) return;
        const pad = Math.round(Math.max(lib.w, lib.h) * 0.004);
        const x = Math.max(st.crop.x, b.x - pad), y = Math.max(st.crop.y, b.y - pad);
        st.crop = { x, y, w: Math.min(st.crop.x + st.crop.w, b.x + b.w + pad) - x, h: Math.min(st.crop.y + st.crop.h, b.y + b.h + pad) - y };
        clampSplits();
        draw();
      }),
      el('div', { class: 'prop' }, nSel, btn('minus', '균등 분할', () => {
        const n = +nSel.value;
        st.splits = [];
        for (let i = 1; i < n; i++) st.splits.push(snapY(st.crop.y + st.crop.h * i / n));
        clampSplits();
        draw();
      })),
      btn('trash', '분할선 모두 지우기', () => { st.splits = []; draw(); }),
      btn('restore', '전체 이미지로', () => { st.crop = { x: 0, y: 0, w: lib.w, h: lib.h }; clampSplits(); draw(); }),
      el('div', { class: 'hint', html:
        '· 모서리/가장자리 손잡이: 자르기<br>· 영역 안쪽 끌기: 이동<br>· <b>두 번 클릭/탭</b>: 그 높이에 분할선 추가<br>' +
        '· 빨간 분할선 끌기: 이동, <b>×</b>: 삭제<br>· 분할하면 조각마다 따로 배치·이동할 수 있습니다.' }),
    );
    const d = this.open({
      title: `자르기 · 분할 — ${it.title}`, size: 'wide',
      content: el('div', { class: 'crop-wrap' }, stage, side),
      buttons: [
        { label: '취소' },
        {
          label: '적용', kind: 'accent', icon: 'crop', action: () => {
            const ys = [...st.splits].sort((a, b) => a - b);
            const bounds = [st.crop.y, ...ys, st.crop.y + st.crop.h];
            const pieces = [];
            for (let i = 0; i < bounds.length - 1; i++) {
              const h = Math.round(bounds[i + 1]) - Math.round(bounds[i]);
              if (h >= 4) pieces.push({ x: Math.round(st.crop.x), y: Math.round(bounds[i]), w: Math.round(st.crop.w), h });
            }
            App.applyCrop(id, pieces);
          },
        },
      ],
    });
    d.body.style.overflow = 'hidden';

    let v = 0, dpr = 1;
    const fit = () => {
      const sw = stage.clientWidth - 24, sh = stage.clientHeight - 24;
      if (sw < 20 || sh < 20) return;
      v = Math.min(sw / lib.w, sh / lib.h);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(lib.w * v * dpr);
      cv.height = Math.round(lib.h * v * dpr);
      cv.style.width = lib.w * v + 'px';
      cv.style.height = lib.h * v + 'px';
      draw();
    };
    const snapY = y => {
      if (!st.snap || !gray) return Math.round(y);
      const win = Math.max(8, st.crop.h * 0.04);
      const r = gray.findBlankRow(y - win, y + win, st.crop.x, st.crop.x + st.crop.w, y);
      return r >= 0 ? r : Math.round(y);
    };
    const clampSplits = () => {
      st.splits = st.splits.filter(y => y > st.crop.y + 4 && y < st.crop.y + st.crop.h - 4);
    };
    const handles = () => {
      const { x, y, w, h } = st.crop;
      return [
        ['nw', x, y], ['n', x + w / 2, y], ['ne', x + w, y], ['e', x + w, y + h / 2],
        ['se', x + w, y + h], ['s', x + w / 2, y + h], ['sw', x, y + h], ['w', x, y + h / 2],
      ];
    };
    const delPos = y => ({ x: st.crop.x + st.crop.w - 16 / v, y });
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#6C8CFF';

    function draw() {
      if (!(v > 0)) return;
      const g = cv.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      g.setTransform(v * dpr, 0, 0, v * dpr, 0, 0);
      g.drawImage(src, 0, 0, lib.w, lib.h);
      const { x, y, w, h } = st.crop;
      g.fillStyle = 'rgba(8,10,20,.58)';
      g.fillRect(0, 0, lib.w, y);
      g.fillRect(0, y + h, lib.w, lib.h - y - h);
      g.fillRect(0, y, x, h);
      g.fillRect(x + w, y, lib.w - x - w, h);
      g.strokeStyle = accent;
      g.lineWidth = 2 / v;
      g.strokeRect(x, y, w, h);
      const hs = 10 / v;
      g.fillStyle = '#fff';
      for (const [, hx, hy] of handles()) {
        g.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
        g.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
      }
      const ys = [...st.splits].sort((a, b) => a - b);
      for (const sy of ys) {
        g.strokeStyle = '#FF5A6E';
        g.lineWidth = 2.5 / v;
        g.setLineDash([8 / v, 5 / v]);
        g.beginPath();
        g.moveTo(x, sy);
        g.lineTo(x + w, sy);
        g.stroke();
        g.setLineDash([]);
        const p = delPos(sy);
        g.fillStyle = '#FF5A6E';
        g.beginPath();
        g.arc(p.x, p.y, 10 / v, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#fff';
        g.lineWidth = 2 / v;
        const a = 4 / v;
        g.beginPath();
        g.moveTo(p.x - a, p.y - a); g.lineTo(p.x + a, p.y + a);
        g.moveTo(p.x + a, p.y - a); g.lineTo(p.x - a, p.y + a);
        g.stroke();
      }
      const bounds = [y, ...ys, y + h];
      g.font = `bold ${13 / v}px sans-serif`;
      for (let i = 0; i < bounds.length - 1; i++) {
        const ty = bounds[i] + 6 / v;
        g.fillStyle = accent;
        g.fillRect(x + 4 / v, ty, 22 / v, 18 / v);
        g.fillStyle = '#fff';
        g.fillText(String(i + 1), x + 10 / v, ty + 14 / v);
      }
      info.innerHTML = `원본 <b>${lib.w}×${lib.h}</b>px<br>자르기 <b>${Math.round(w)}×${Math.round(h)}</b>px<br>조각 <b>${ys.length + 1}</b>개`;
    }

    const toImg = e => {
      const r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) / v, y: (e.clientY - r.top) / v };
    };
    const MIN = 20;
    let drag = null, lastTap = 0;
    cv.addEventListener('pointerdown', e => {
      e.preventDefault();
      const p = toImg(e);
      const tol = (e.pointerType === 'touch' ? 20 : 11) / v;
      const { x, y, w, h } = st.crop;
      // 분할선 삭제(×)
      for (let i = 0; i < st.splits.length; i++) {
        const q = delPos(st.splits[i]);
        if (Math.hypot(p.x - q.x, p.y - q.y) <= tol) { st.splits.splice(i, 1); draw(); return; }
      }
      const hd = handles().find(([, hx, hy]) => Math.abs(p.x - hx) <= tol && Math.abs(p.y - hy) <= tol);
      if (hd) drag = { type: 'handle', key: hd[0], start: p, crop: { ...st.crop } };
      else {
        const si = st.splits.findIndex(sy => Math.abs(p.y - sy) <= tol && p.x >= x - tol && p.x <= x + w + tol);
        if (si >= 0) drag = { type: 'split', index: si };
        else if (p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h) {
          const now = performance.now();
          if (now - lastTap < 380) {
            lastTap = 0;
            st.splits.push(snapY(p.y));
            clampSplits();
            draw();
            return;
          }
          lastTap = now;
          drag = { type: 'move', start: p, crop: { ...st.crop }, splits: [...st.splits] };
        }
      }
      if (drag) cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', e => {
      const p = toImg(e);
      if (!drag) {
        const tol = 11 / v;
        const { x, y, w, h } = st.crop;
        const hd = handles().find(([, hx, hy]) => Math.abs(p.x - hx) <= tol && Math.abs(p.y - hy) <= tol);
        const onSplit = st.splits.some(sy => Math.abs(p.y - sy) <= tol && p.x >= x && p.x <= x + w);
        cv.style.cursor = hd ? ({ n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize' }[hd[0]])
          : onSplit ? 'row-resize' : (p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h) ? 'move' : 'default';
        return;
      }
      if (drag.type === 'split') {
        st.splits[drag.index] = clamp(p.y, st.crop.y + 5, st.crop.y + st.crop.h - 5);
      } else if (drag.type === 'move') {
        const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
        const nx = clamp(drag.crop.x + dx, 0, lib.w - drag.crop.w), ny = clamp(drag.crop.y + dy, 0, lib.h - drag.crop.h);
        st.crop = { ...drag.crop, x: nx, y: ny };
        st.splits = drag.splits.map(sy => sy + (ny - drag.crop.y));
      } else {
        let { x, y, w, h } = drag.crop;
        let x2 = x + w, y2 = y + h;
        const k = drag.key;
        if (k.includes('w')) x = clamp(p.x, 0, x2 - MIN);
        if (k.includes('e')) x2 = clamp(p.x, x + MIN, lib.w);
        if (k.includes('n')) y = clamp(p.y, 0, y2 - MIN);
        if (k.includes('s')) y2 = clamp(p.y, y + MIN, lib.h);
        st.crop = { x, y, w: x2 - x, h: y2 - y };
        clampSplits();
      }
      draw();
    });
    const endDrag = () => {
      if (drag?.type === 'split') st.splits[drag.index] = snapY(st.splits[drag.index]);
      if (drag?.type === 'handle' || drag?.type === 'move') {
        st.crop = { x: Math.round(st.crop.x), y: Math.round(st.crop.y), w: Math.round(st.crop.w), h: Math.round(st.crop.h) };
      }
      drag = null;
      clampSplits();
      draw();
    };
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);
    cv.addEventListener('dblclick', e => e.preventDefault());
    const ro = new ResizeObserver(() => fit());
    ro.observe(stage);
    requestAnimationFrame(fit);
  },

  /* ===== 이미지 품질 개선 ===== */
  async enhance(id) {
    const it = App.item(id);
    if (!it || it.kind !== 'image') return;
    await ImageCache.ensure(it.imageID);
    const base0 = ImageCache.piece({ ...it, enhance: null });
    if (!base0) { this.alert('품질 개선', '이미지를 불러오지 못했습니다.'); return; }
    const kk = Math.min(1, 1400 / Math.max(base0.width, base0.height));
    const base = makeCanvas(base0.width * kk, base0.height * kk);
    base.getContext('2d').drawImage(base0, 0, 0, base.width, base.height);
    let o = deepCopy(it.enhance || ENHANCE_PRESETS.auto);

    const before = el('canvas');
    before.width = base.width; before.height = base.height;
    before.getContext('2d').drawImage(base, 0, 0);
    const afterBox = el('div', { class: 'box' });
    const prev = el('div', { class: 'enh-prev' },
      el('div', null, el('div', { class: 'cap' }, '원본'), el('div', { class: 'box' }, before)),
      el('div', null, el('div', { class: 'cap' }, '개선 후 (미리보기)'), afterBox));
    const update = debounce(() => {
      const c = Enhancer.apply(base, o, false);
      afterBox.innerHTML = '';
      afterBox.append(c);
    }, 120);

    const controls = el('div', { class: 'enh-side' });
    const presetPills = el('div', { class: 'pills small' });
    const presets = [['none', '원본'], ['auto', '자동'], ['sharp', '선명하게'], ['printBW', '인쇄용 흑백']];
    const build = () => {
      controls.innerHTML = '';
      presetPills.innerHTML = '';
      for (const [k, label] of presets) {
        const on = enhanceKey(ENHANCE_PRESETS[k]) === enhanceKey(o);
        presetPills.append(el('button', { class: 'pill' + (on ? ' on' : ''), type: 'button', onclick: () => { o = deepCopy(ENHANCE_PRESETS[k]); build(); update(); } }, label));
      }
      const sw = (key, label) => {
        const inp = el('input', { type: 'checkbox' });
        inp.checked = !!o[key];
        inp.onchange = () => { o[key] = inp.checked; build(); update(); };
        return el('label', { class: 'switch' }, inp, el('span', { class: 'track' }), label);
      };
      const sl = (key, label, min, max, step = 1) => {
        const valSpan = el('span', null, String(o[key]));
        const r = el('input', { type: 'range', min, max, step, value: o[key] });
        r.oninput = () => { o[key] = +r.value; valSpan.textContent = key === 'binarizeThreshold' && !o[key] ? '자동' : r.value; update(); };
        r.onchange = () => build();
        if (key === 'binarizeThreshold' && !o[key]) valSpan.textContent = '자동';
        return el('div', { class: 'slider' }, el('span', null, label), r, valSpan);
      };
      controls.append(
        el('div', { class: 'section-title' }, '빠른 설정'), presetPills,
        el('div', { class: 'section-title' }, '보정'),
        sw('grayscale', '흑백(회색조)'), sw('autoLevels', '자동 레벨(종이 하얗게·잉크 진하게)'),
        sl('brightness', '밝기', -100, 100), sl('contrast', '대비', -100, 100),
        sl('whitenBackground', '배경 정리', 0, 100), sl('sharpen', '선명도', 0, 200, 5),
        sw('binarize', '완전 흑백(이진화)'),
        o.binarize ? sl('binarizeThreshold', '기준값', 0, 254) : null,
        sw('despeckle', '잡티 제거'),
        sw('upscale2x', '2배 확대(저해상도 이미지용, 출력 때 적용)'),
        el('div', { class: 'section-title' }, '적용 범위'), scope,
        el('div', { class: 'hint' }, '원본 파일은 바뀌지 않습니다. 화면과 PDF·HWPX 출력에 적용됩니다.'),
      );
    };
    const scope = el('select', null,
      el('option', { value: 'piece' }, '이 조각만'),
      el('option', { value: 'group' }, '같은 이미지의 모든 조각'),
      el('option', { value: 'all' }, '문서의 모든 이미지'));
    scope.value = it.pieceCount > 1 ? 'group' : 'piece';
    build();
    update();
    this.open({
      title: `이미지 품질 개선 — ${it.title}`, size: 'wide',
      content: el('div', { class: 'enh-wrap' }, prev, controls),
      buttons: [
        { label: '보정 해제', action: () => App.applyEnhance(id, null, scope.value) },
        { label: '취소' },
        { label: '적용', kind: 'accent', icon: 'spark', action: () => App.applyEnhance(id, o, scope.value) },
      ],
    });
  },

  /* ===== 사진 보관함에서 가져오기: 이름 붙이기 ===== */
  photoImport(files) {
    files = files.filter(f => f.type.startsWith('image/') || IMAGE_EXT.test(f.name || ''));
    if (!files.length) { this.alert('사진', '이미지 파일이 없습니다.'); return; }
    const q = $('#q').value.trim();
    const camName = /^(img|image|photo|dsc|dcim|pxl|screenshot|스크린샷|사진)[\s_\-]*[\d_\-\s]*$/i;
    const urls = [];
    const rows = files.map((f, i) => {
      const base = baseName(f.name || '');
      let title = base && !camName.test(base) ? base : '';
      if (!title && q) title = files.length > 1 ? `${q} ${i + 1}` : q;
      const url = URL.createObjectURL(f);
      urls.push(url);
      const inp = el('input', { class: 'text-input', value: title, placeholder: `곡 이름 (비우면 '사진 악보 ${i + 1}')`, enterkeyhint: 'next', style: { height: '38px', fontSize: '16px', width: '100%' } });
      return { f, inp, i, node: el('div', { class: 'list-row' },
        el('img', { src: url, alt: '', style: { width: '56px', height: '72px', objectFit: 'contain', background: '#fff', borderRadius: '4px', flex: 'none' } }),
        el('div', { class: 'grow', style: { display: 'flex', flexDirection: 'column', gap: '4px', whiteSpace: 'normal' } },
          inp, el('span', { class: 'muted', style: { fontSize: '11px' } }, `${base || '사진'} · ${fmtSize(f.size)}`))) };
    });
    rows.forEach((r, i) => r.inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); (rows[i + 1]?.inp || r.inp).focus(); }
    }));
    let opts = { place: true, enhance: false };
    try { opts = Object.assign(opts, JSON.parse(localStorage.getItem('sl.photoOpts') || '{}')); } catch { /* 기본값 */ }
    const sw = (key, label) => {
      const c = el('input', { type: 'checkbox' });
      c.checked = !!opts[key];
      c.onchange = () => { opts[key] = c.checked; };
      return el('label', { class: 'switch' }, c, el('span', { class: 'track' }), label);
    };
    const collect = () => {
      const stamp = new Date().toTimeString().slice(0, 5).replace(':', '');
      return rows.map(r => ({ file: r.f, title: r.inp.value.trim() || `사진 악보 ${stamp}-${r.i + 1}` }));
    };
    const run = place => {
      localStorage.setItem('sl.photoOpts', JSON.stringify(opts));
      const entries = collect();
      setTimeout(() => App.importPhotos(entries, { place, enhance: opts.enhance }), 0);
    };
    this.open({
      title: `사진 ${files.length}장 가져오기`, size: 'mid',
      content: el('div', { class: 'form' },
        el('div', { class: 'hint' }, '사진 파일 이름(IMG_1234 등)으로는 나중에 찾기 어렵습니다. 곡 이름을 넣어 두면 보관함 검색으로 다시 쓸 수 있습니다.'),
        el('div', { class: 'list-box', style: { maxHeight: '50vh' } }, rows.map(r => r.node)),
        sw('enhance', "종이 악보 사진이면 '자동' 품질 개선 적용(배치할 때)"),
      ),
      buttons: [
        { label: '취소' },
        { label: '보관함에만 저장', icon: 'folder', action: () => run(false) },
        { label: '추가하고 배치', icon: 'plus', kind: 'accent', action: () => run(true) },
      ],
      onClose: () => setTimeout(() => urls.forEach(u => URL.revokeObjectURL(u)), 5000),
    });
    setTimeout(() => rows.find(r => !r.inp.value)?.inp.focus(), 50);
  },

  /* ===== 내보내기: A3 배치 / A4 낱장 ===== */
  exportDialog(kind) {
    if (!App.project.items.length) { this.alert('내보내기', '배치된 항목이 없습니다. 이미지나 글상자를 먼저 추가하세요.'); return; }
    const o = App.exportOpts();
    const a3Pages = pageCount(App.project);
    const box = el('div', { class: 'form' });
    const svgA3 = '<svg viewBox="0 0 64 80" aria-hidden="true"><rect x="10" y="4" width="44" height="62" rx="3" class="fm-paper"/><rect x="15" y="10" width="16" height="10" rx="1.5" class="fm-text"/><rect x="15" y="23" width="16" height="38" rx="1.5" class="fm-img"/><rect x="33" y="10" width="16" height="30" rx="1.5" class="fm-img"/><rect x="33" y="43" width="16" height="18" rx="1.5" class="fm-img"/></svg>';
    const svgA4 = '<svg viewBox="0 0 64 80" aria-hidden="true"><rect x="22" y="2" width="34" height="48" rx="3" class="fm-paper back"/><rect x="15" y="10" width="34" height="48" rx="3" class="fm-paper back"/><rect x="8" y="18" width="34" height="48" rx="3" class="fm-paper"/><rect x="12" y="22" width="26" height="36" rx="1.5" class="fm-img"/></svg>';
    const render = () => {
      box.innerHTML = '';
      const doc = o.format === 'A4' ? SheetLayout.a4(App.project, o) : null;
      const a4Pages = (doc || SheetLayout.a4(App.project, o)).minPages;
      const card = (fmt, svg, title, desc) => el('button', {
        class: 'fmt' + (o.format === fmt ? ' on' : ''), type: 'button', 'aria-pressed': String(o.format === fmt),
        onclick: () => { o.format = fmt; render(); },
      }, el('span', { class: 'fmt-art', html: svg }), el('span', { class: 'fmt-t' }, title), el('span', { class: 'fmt-d' }, desc));
      box.append(el('div', { class: 'fmt-grid' },
        card('A3', svgA3, 'A3 배치', `지금 화면 그대로 · ${a3Pages}쪽`),
        card('A4', svgA4, 'A4 낱장', `글상자·이미지를 한 장에 하나씩 · ${a4Pages}쪽`)));
      if (o.format !== 'A4') return;
      const sw = (key, label) => {
        const c = el('input', { type: 'checkbox' });
        c.checked = !!o[key];
        c.onchange = () => { o[key] = c.checked; render(); };
        return el('label', { class: 'switch' }, c, el('span', { class: 'track' }), label);
      };
      const seg = (key, opts) => {
        const w = el('div', { class: 'pills seg' });
        for (const [v, l] of opts) w.append(el('button', { class: 'pill' + (o[key] === v ? ' on' : ''), type: 'button', onclick: () => { o[key] = v; render(); } }, l));
        return w;
      };
      const margin = el('input', { class: 'num', type: 'number', step: '1', min: '0', max: '40', value: o.marginMm, inputmode: 'decimal' });
      margin.onchange = () => { const v = parseFloat(margin.value); if (Number.isFinite(v)) { o.marginMm = clamp(v, 0, 40); render(); } };
      box.append(
        sw('merge', '나뉜 조각을 한 곡으로 이어 붙이기'),
        el('div', { class: 'row' }, el('span', { class: 'k' }, '여백'), el('span', { class: 'mini' }, margin, el('span', { class: 'muted' }, 'mm'))),
        el('div', { class: 'row' }, el('span', { class: 'k' }, '세로 위치'), seg('vAlign', [['top', '위에 붙여서'], ['middle', '가운데']])),
        el('div', { class: 'row' }, el('span', { class: 'k' }, '글상자 크기'), seg('textScale', [['fit', '용지에 맞게'], ['keep', '원래 크기']])),
      );
      // 쪽 미리보기
      const prev = el('div', { class: 'sheet-prev' });
      const n = Math.min(doc.minPages, 24);
      for (let pg = 0; pg < n; pg++) {
        const c = makeCanvas(84 * 2, 119 * 2);
        c.style.width = '84px';
        const g = c.getContext('2d');
        const k = c.width / 210;
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        for (const it of doc.items.filter(i => i.page === pg)) {
          if (it.kind === 'image') {
            const piece = ImageCache.piece(it);
            if (piece) g.drawImage(piece, it.x * k, it.y * k, it.w * k, it.h * k);
            else { g.fillStyle = '#E6E6E3'; g.fillRect(it.x * k, it.y * k, it.w * k, it.h * k); }
          } else {
            g.save();
            g.translate(it.x * k, it.y * k);
            TextRenderer.draw(g, it, k);
            g.restore();
          }
        }
        const u = doc._units[pg];
        prev.append(el('div', { class: 'sp' }, c, el('span', null, `${pg + 1}. ${u.name}`)));
      }
      if (doc.minPages > n) prev.append(el('div', { class: 'sp more' }, `외 ${doc.minPages - n}쪽`));
      box.append(el('div', { class: 'section-title' }, `미리보기 · A4 ${doc.minPages}쪽`), prev);
    };
    render();
    const other = kind === 'pdf' ? 'hwpx' : 'pdf';
    const go = k => { App.saveExportOpts(o); setTimeout(() => App.export(k, { ...o }), 0); };
    this.open({
      title: '내보내기', size: 'mid',
      content: box,
      buttons: [
        { label: '취소' },
        { label: `${other === 'pdf' ? 'PDF' : 'HWPX'}로 저장`, icon: 'download', action: () => go(other) },
        { label: `${kind === 'pdf' ? 'PDF' : 'HWPX'}로 저장`, icon: 'download', kind: 'accent', action: () => go(kind) },
      ],
    });
  },

  /* ===== 문서 ===== */
  async documents() {
    const box = el('div', { class: 'list-box', style: { maxHeight: '55vh' } });
    const refresh = async () => {
      const list = await App.listProjects();
      box.innerHTML = '';
      if (!list.length) box.append(el('div', { class: 'empty' }, '저장된 문서가 없습니다.'));
      for (const p of list) {
        const imgs = (p.items || []).filter(i => i.kind === 'image').length;
        const when = new Date(p.modified || Date.now()).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' });
        const row = el('div', { class: 'list-row' + (p.id === App.project.id ? ' cur' : '') },
          el('div', { class: 'grow' }, el('b', null, p.name), el('div', { class: 'muted', style: { fontSize: '11.5px' } }, `${when} · ${pageCount({ ...p, items: p.items || [] })}페이지 · 이미지 ${imgs}개`)));
        row.append(
          btn('doc', '열기', async () => { await App.openDocument(p.id); d.close(); }, 'outline sm'),
          btn('text', '이름', async () => {
            const n = await this.prompt('문서 이름 바꾸기', '새 이름', p.name);
            if (n === null) return;
            if (p.id === App.project.id) App.renameDocument(n);
            else { p.name = n.trim() || p.name; await DB.put('projects', p.id, p); }
            refresh();
          }, 'outline sm'),
          btn('trash', '', async () => {
            if (await this.confirm('문서 삭제', `'${p.name}' 문서를 삭제합니다. 되돌릴 수 없습니다.\n(보관함 이미지는 남습니다)`, '삭제', true)) {
              await App.deleteDocument(p.id);
              refresh();
            }
          }, 'outline sm danger'),
        );
        box.append(row);
      }
    };
    const fileIn = el('input', { type: 'file', accept: '.slbackup,.zip', hidden: true });
    fileIn.onchange = async () => { const f = fileIn.files[0]; fileIn.value = ''; if (f) { await App.importBackup(f); d.close(); } };
    const d = this.open({
      title: '문서', size: 'mid',
      content: el('div', { class: 'form' }, box, fileIn,
        el('div', { class: 'hint' }, '문서와 이미지는 이 브라우저 안에 저장됩니다. 다른 기기로 옮기거나 보관하려면 백업 파일(.slbackup)을 만드세요.')),
      buttons: [
        { label: '백업 불러오기', icon: 'folder', keepOpen: true, action: () => fileIn.click() },
        { label: '이 문서 백업', icon: 'download', keepOpen: true, action: () => App.exportBackup(false) },
        { label: '새 문서', icon: 'plus', kind: 'accent', action: () => App.newDocument() },
      ],
    });
    refresh();
  },

  /* ===== 설정 ===== */
  async settings() {
    const s = deepCopy(App.settings);
    const lay = Object.assign(defaultProjectSettings(), deepCopy(App.ps));
    let applyToDoc = false;
    const tabs = [['view', '화면'], ['search', '검색'], ['text', '글상자'], ['layout', '배치·출력'], ['data', '데이터']];
    let cur = 'view';
    const tabBar = el('div', { class: 'tabs' });
    const pane = el('div', { class: 'form', style: { padding: '14px 16px' } });

    const row = (k, ...c) => el('div', { class: 'row' }, el('span', { class: 'k' }, k), ...c);
    const sw = (label, get, set) => {
      const inp = el('input', { type: 'checkbox' });
      inp.checked = !!get();
      inp.onchange = () => set(inp.checked);
      return el('label', { class: 'switch' }, inp, el('span', { class: 'track' }), label);
    };
    const num = (get, set, step, min, max) => {
      const inp = el('input', { class: 'num', type: 'number', step, min, max, value: get() });
      inp.onchange = () => { const v = parseFloat(inp.value); if (Number.isFinite(v)) set(clamp(v, min, max)); };
      return inp;
    };
    const text = (get, set, ph, type = 'text') => {
      const inp = el('input', { class: 'text-input', type, placeholder: ph || '', value: get() || '', autocomplete: 'off', spellcheck: 'false' });
      inp.oninput = () => set(inp.value.trim());
      return inp;
    };
    const pills = (opts, get, set) => {
      const p = el('div', { class: 'pills' });
      const draw = () => {
        p.innerHTML = '';
        for (const [v, l] of opts) p.append(el('button', { class: 'pill' + (get() === v ? ' on' : ''), type: 'button', onclick: () => { set(v); draw(); } }, l));
      };
      draw();
      return p;
    };

    const views = {
      view: () => {
        const sws = el('div', { class: 'swatches' });
        const colors = ['#2B62F0', '#0B8F4F', '#F0522B', '#7A4CE0', '#D6336C', '#111111'];
        const drawSw = () => {
          sws.innerHTML = '';
          for (const c of colors) sws.append(el('button', { class: 'swatch' + (normalizeHex(s.accentHex) === c ? ' on' : ''), style: { background: c }, type: 'button', title: c, onclick: () => { s.accentHex = c; drawSw(); } }));
          const custom = el('input', { type: 'color', value: normalizeHex(s.accentHex).toLowerCase(), title: '직접 고르기' });
          custom.oninput = () => { s.accentHex = custom.value.toUpperCase(); };
          sws.append(custom);
        };
        drawSw();
        return [
          row('테마', pills([['system', '시스템'], ['light', '라이트'], ['dark', '다크']], () => s.theme, v => { s.theme = v; })),
          row('강조색', sws),
          el('div', { class: 'hint' }, '선택한 단추·스위치·선택 표시에 쓰입니다. 어두운 화면에서는 글자로 쓰일 때 자동으로 밝게 보정됩니다.'),
        ];
      },
      search: () => {
        const flist = el('div', { class: 'list-box' });
        const drawFolders = () => {
          flist.innerHTML = '';
          if (!Folders.list.length) flist.append(el('div', { class: 'empty' }, '등록된 폴더가 없습니다.'));
          for (const f of Folders.list) {
            const count = Folders.index.filter(e => e.folderId === f.id).length;
            const state = f.kind === 'session' ? '이번 세션만' : f.granted ? `이미지 ${count}개` : '권한 필요(검색 시 요청)';
            flist.append(el('div', { class: 'list-row' },
              el('span', { class: 'ic', html: icon('folder') }),
              el('div', { class: 'grow' }, el('b', null, f.name), el('div', { class: 'muted', style: { fontSize: '11.5px' } }, state)),
              f.kind === 'handle' ? btn('refresh', '다시 읽기', async () => {
                if (await Folders.permit(f, true)) { await Folders.scanOne(f); drawFolders(); UI.renderSearch(); }
              }, 'outline sm') : null,
              btn('trash', '', async () => { await Folders.remove(f.id); drawFolders(); UI.renderSearch(); }, 'outline sm danger')));
          }
        };
        drawFolders();
        const dirIn = el('input', { type: 'file', hidden: true, multiple: true, webkitdirectory: true });
        dirIn.onchange = () => { if (dirIn.files.length) { Folders.addSession(dirIn.files); drawFolders(); UI.renderSearch(); } dirIn.value = ''; };
        const addBtn = btn('plus', '폴더 추가', async () => {
          if (Folders.canPick) {
            try { await Folders.pick(); drawFolders(); UI.renderSearch(); } catch (e) { if (e.name !== 'AbortError') this.alert('폴더 추가 실패', e.message); }
          } else dirIn.click();
        }, 'accent');
        return [
          el('div', { class: 'section-title' }, '악보 폴더'),
          flist, el('div', { class: 'row' }, addBtn, dirIn),
          el('div', { class: 'hint', html: Folders.canPick
            ? '이 브라우저는 폴더를 기억합니다. 다시 열면 첫 검색 때 읽기 권한을 한 번 더 묻습니다.'
            : '이 브라우저는 폴더를 기억하지 못해 <b>열 때마다 다시 선택</b>해야 합니다(Safari·Firefox). 자주 쓰는 악보는 보관함에 넣어 두면 계속 검색됩니다.' }),
          el('div', { class: 'section-title' }, '카카오(다음) 이미지 검색'),
          row('REST API 키', text(() => s.kakaoRestKey, v => { s.kakaoRestKey = v; }, '카카오 디벨로퍼스 앱의 REST API 키', 'password')),
          el('div', { class: 'hint', html: '<a href="https://developers.kakao.com/console/app" target="_blank" rel="noopener">카카오 디벨로퍼스</a>에서 앱을 만들고 REST API 키를 넣으세요. ' +
            '앱 설정 &gt; 플랫폼 &gt; Web에 이 사이트 주소를 등록해야 할 수 있습니다(확인 필요). 키는 이 브라우저에만 평문으로 저장됩니다.' }),
          el('div', { class: 'section-title' }, '고급: 이미지 내려받기 프록시'),
          row('프록시 주소', text(() => s.corsProxy, v => { s.corsProxy = v; }, '예: https://내-프록시/?url={url}')),
          el('div', { class: 'hint' }, '대부분의 사이트는 다른 사이트에서 이미지를 직접 내려받는 것을 막습니다. 직접 운영하는 프록시가 있을 때만 입력하세요. 없으면 미리보기 크기 이미지가 대신 쓰이거나, 복사·붙여넣기로 추가하면 됩니다.'),
        ];
      },
      text: () => {
        const fonts = [...new Set([...DEFAULT_FONTS, ...(s.customFonts || []), s.defaultFont])];
        const fsel = el('select', null, ...fonts.map(f => el('option', { value: f }, f)));
        fsel.value = s.defaultFont;
        fsel.onchange = () => { s.defaultFont = fsel.value; };
        return [
          el('div', { class: 'hint' }, '새로 만드는 글상자에 적용됩니다.'),
          row('글꼴', fsel),
          row('크기(pt)', num(() => s.defaultFontSize, v => { s.defaultFontSize = v; }, 0.5, 4, 200)),
          row('줄 간격(배)', num(() => s.defaultLineSpacing, v => { s.defaultLineSpacing = v; }, 0.05, 0.8, 4)),
          row('', sw('굵게', () => s.defaultBold, v => { s.defaultBold = v; })),
          row('기본 모양', (() => {
            const cur = s.defaultTextStyle ? TextStyle.presetOf(s.defaultTextStyle) : 'basic';
            const opts = Object.entries(TEXT_PRESETS).map(([k, p]) => [k, p.label]);
            if (!cur) opts.push(['custom', '직접 저장한 모양']);
            const e = el('select', null, ...opts.map(([v, l]) => el('option', { value: v }, l)));
            e.value = cur || 'custom';
            e.onchange = () => { if (TEXT_PRESETS[e.value]) { s.defaultTextStyle = { ...TEXT_PRESETS[e.value].style }; delete s.defaultShowBorder; delete s.defaultWhiteBackground; } };
            return e;
          })()),
          el('div', { class: 'hint' }, "글상자의 속성에서 모양을 다듬은 뒤 '이 모양을 기본으로'를 누르면 그 모양이 기본이 됩니다."),
          el('div', { class: 'hint' }, 'HWPX에서는 PC에 같은 이름의 글꼴이 있어야 같은 모양으로 보입니다. 없으면 한글이 다른 글꼴로 바꿔 보여 줍니다.'),
        ];
      },
      layout: () => {
        const dpiSel = el('select', null, ...[200, 300, 400, 600].map(v => el('option', { value: v }, `${v} dpi`)));
        dpiSel.value = String(lay.maxExportDpi);
        dpiSel.onchange = () => { lay.maxExportDpi = +dpiSel.value; };
        return [
          el('div', { class: 'hint' }, '새 문서의 기본값입니다. 아래 스위치를 켜면 지금 문서에도 적용합니다.'),
          row('용지', pills([[false, 'A3 세로'], [true, 'A3 가로']], () => lay.landscape, v => { lay.landscape = v; })),
          row('단 수', pills([[1, '1'], [2, '2'], [3, '3'], [4, '4']], () => lay.columns, v => { lay.columns = v; })),
          row('여백(mm)', num(() => lay.marginMm, v => { lay.marginMm = v; }, 0.5, 0, 60)),
          row('단 간격(mm)', num(() => lay.columnGapMm, v => { lay.columnGapMm = v; }, 0.5, 0, 40)),
          row('항목 간격(mm)', num(() => lay.itemGapMm, v => { lay.itemGapMm = v; }, 0.5, 0, 40)),
          row('', sw('자동 분할', () => lay.autoSplit, v => { lay.autoSplit = v; })),
          row('최소 분할 높이(mm)', num(() => lay.minSplitHeightMm, v => { lay.minSplitHeightMm = v; }, 1, 5, 200)),
          el('div', { class: 'section-title' }, '출력'),
          row('최대 해상도', dpiSel),
          row('', sw('HWPX에서 글상자를 그림으로 넣기(글꼴 차이 방지)', () => lay.hwpxTextAsImage, v => { lay.hwpxTextAsImage = v; })),
          el('div', { class: 'row' }, sw('현재 문서에도 적용', () => applyToDoc, v => { applyToDoc = v; })),
        ];
      },
      data: () => {
        const usage = el('div', { class: 'info-box' }, '저장 공간 확인 중…');
        (async () => {
          let txt = `보관함 이미지 <b>${Library.images.size}</b>개`;
          if (navigator.storage?.estimate) {
            const e = await navigator.storage.estimate();
            txt += `<br>사용 <b>${((e.usage || 0) / 1048576).toFixed(1)} MB</b> / 허용 약 ${((e.quota || 0) / 1073741824).toFixed(1)} GB`;
          }
          if (navigator.storage?.persisted) {
            const p = await navigator.storage.persisted();
            txt += `<br>영구 저장: <b>${p ? '허용됨' : '허용 안 됨'}</b>`;
          }
          const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
          txt += `<br>실행 방식: <b>${standalone ? '홈 화면 앱' : '브라우저 탭'}</b>`;
          usage.innerHTML = txt;
        })();
        const fileIn = el('input', { type: 'file', accept: '.slbackup,.zip', hidden: true });
        fileIn.onchange = () => { const f = fileIn.files[0]; fileIn.value = ''; if (f) App.importBackup(f); };
        return [
          usage,
          el('div', { class: 'hint', html: 'Safari(iPad·Mac)에서는 브라우저 탭으로 쓰다가 <b>7일 동안 방문하지 않으면</b> 저장된 데이터가 지워질 수 있습니다. ' +
            '<b>홈 화면에 추가</b>해서 쓰거나, 백업 파일을 만들어 두세요.' }),
          el('div', { class: 'btn-grid' },
            btn('download', '전체 백업', () => App.exportBackup(true)),
            btn('folder', '백업 불러오기', () => fileIn.click()),
            btn('trash', '안 쓰는 이미지 정리', async () => {
              const used = new Set();
              for (const p of await App.listProjects()) for (const i of p.items || []) if (i.kind === 'image') used.add(i.imageID);
              for (const i of App.project.items) if (i.kind === 'image') used.add(i.imageID);
              const unused = [...Library.images.keys()].filter(id => !used.has(id));
              if (!unused.length) { this.alert('정리', '모든 보관함 이미지가 문서에서 쓰이고 있습니다.'); return; }
              if (await this.confirm('보관함 정리', `어느 문서에서도 쓰지 않는 이미지 ${unused.length}개를 보관함에서 지웁니다.`, '지우기', true)) {
                for (const id of unused) await Library.remove(id);
                App.runSearch($('#q').value, UI.src);
                this.alert('정리', `${unused.length}개를 지웠습니다.`);
              }
            }, 'outline danger'),
            fileIn),
        ];
      },
    };

    const draw = () => {
      tabBar.innerHTML = '';
      for (const [k, l] of tabs) tabBar.append(el('button', { class: 'tab' + (k === cur ? ' on' : ''), type: 'button', onclick: () => { cur = k; draw(); } }, l));
      pane.innerHTML = '';
      pane.append(...views[cur]().filter(Boolean));
    };
    draw();
    const d = this.open({
      title: '설정', size: 'mid',
      content: el('div', null, tabBar, pane),
      buttons: [
        { label: '취소' },
        {
          label: '저장', kind: 'accent', action: () => {
            s.defaultProject = Object.assign(defaultProjectSettings(), lay, { layoutMode: 'auto' });
            App.settings = s;
            App.saveSettings();
            if (applyToDoc) App.setProjectSettings(deepCopy(lay));
            else UI.render();
            App.setStatus('설정을 저장했습니다.');
          },
        },
      ],
    });
    d.body.style.padding = '0';
  },
};
