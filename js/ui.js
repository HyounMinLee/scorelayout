'use strict';
/* ===== 화면 ===== */

const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  text: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  panelL: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  panelR: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
  spark: '<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M19 15l.8 1.7 1.7.8-1.7.8L19 20l-.8-1.7-1.7-.8 1.7-.8z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  pin: '<path d="M12 17v5M9 3h6l-1 6 3 3H7l3-3z"/>',
  ext: '<path d="M14 3h7v7M21 3l-9 9M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  aspect: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10v4M17 10v4"/>',
  restore: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  photos: '<rect x="6" y="6" width="15" height="15" rx="2"/><path d="M3 16V5a2 2 0 0 1 2-2h11"/><circle cx="11" cy="11" r="1.6"/><path d="m21 17-4-4-7 8"/>',
};
const icon = name => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
function setBtn(e, ic, text) { e.innerHTML = icon(ic) + (text ? `<span>${text}</span>` : ''); }
function btn(ic, text, onClick, cls = 'outline') {
  const b = el('button', { class: `btn ${cls}`, type: 'button' });
  setBtn(b, ic, text);
  b.addEventListener('click', onClick);
  return b;
}

const UI = {
  basePx: 2.4,
  itemEls: new Map(),
  pageEls: [],
  lastTap: { id: null, time: 0 },
  src: { library: true, folders: true, web: false },
  inspectorFor: undefined,

  get k() { return this.basePx * App.zoom; },

  async boot() {
    try { Object.assign(this.src, JSON.parse(localStorage.getItem('sl.src') || '{}')); } catch { /* 기본값 */ }
    this.applyTheme();
    this.wireStatic();
    this.initPanels();
    try {
      await App.init();
    } catch (e) {
      console.error(e);
      Dialogs.alert('시작 실패', '브라우저 저장소(IndexedDB)를 열 수 없습니다. 개인정보 보호(시크릿) 모드이거나 저장 공간이 차단된 경우입니다.\n\n' + e.message);
      return;
    }
    this.renderSearch();
    App.runSearch('', this.src);
  },

  /* --- 테마 --- */
  applyTheme() {
    const t = App.settings.theme;
    const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    const root = document.documentElement;
    root.dataset.theme = dark ? 'dark' : 'light';
    const acc = normalizeHex(App.settings.accentHex || '#2B62F0');
    const c = hexToRgb(acc);
    const lum = (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
    // 글자로 쓰는 강조색: 밝은 화면은 조금 진하게, 어두운 화면은 흰색을 섞어 밝게
    const mixTo = (t2, f) => '#' + [c.r, c.g, c.b].map(v => Math.round(v + (t2 - v) * f).toString(16).padStart(2, '0')).join('');
    root.style.setProperty('--accent', acc);
    root.style.setProperty('--accent-text', dark ? mixTo(255, 0.45) : (lum > 0.55 ? mixTo(0, 0.45) : mixTo(0, 0.1)));
    root.style.setProperty('--on-accent', lum > 0.6 ? '#111111' : '#FFFFFF');
    for (const meta of $$('meta[name=theme-color]')) meta.content = dark ? '#141414' : '#FFFFFF';
    const tb = $('#btnTheme');
    if (tb) tb.innerHTML = icon(dark ? 'sun' : 'moon');
  },

  updateDrawerTop() {
    const m = $('#main');
    if (m) document.documentElement.style.setProperty('--drawer-top', Math.round(m.getBoundingClientRect().top) + 'px');
  },

  initPanels() {
    this.updateDrawerTop();
    const narrow = innerWidth <= 1000;
    const st = JSON.parse(localStorage.getItem('sl.panels') || 'null');
    const left = narrow ? false : (st ? st.left : true);
    const right = narrow ? false : (st ? st.right : true);
    $('#main').classList.toggle('no-left', !left);
    $('#main').classList.toggle('no-right', !right);
    this.updatePanelButtons();
  },
  async chooseLayoutMode(mode) {
    const cur = App.ps.layoutMode === 'free' ? 'free' : 'auto';
    if (mode === cur) return;
    if (mode === 'free') { App.setLayoutMode('free'); return; }
    let how = null;
    Dialogs.open({
      title: '자동 배치로 돌아가기',
      content: el('div', { class: 'form' },
        el('p', null, '지금 놓여 있는 이미지를 어떻게 할까요?'),
        el('div', { class: 'hint', html: '<b>지금 자리에 고정</b>: 놓아 둔 위치를 그대로 두고(📌 고정), 새로 넣는 이미지만 빈 곳에 자동으로 채웁니다.<br><b>모두 다시 배열</b>: 순서대로 빈틈없이 다시 배치합니다.' })),
      buttons: [
        { label: '지금 자리에 고정', action: () => { how = 'keep'; } },
        { label: '모두 다시 배열', kind: 'accent', action: () => { how = 'reflow'; } },
      ],
      onClose: () => { if (how) App.setLayoutMode('auto', how); },
    });
  },

  togglePanel(side) {
    this.updateDrawerTop();
    const m = $('#main');
    const cls = side === 'left' ? 'no-left' : 'no-right';
    m.classList.toggle(cls);
    if (innerWidth <= 1000) m.classList.add(side === 'left' ? 'no-right' : 'no-left');
    if (innerWidth > 1000) localStorage.setItem('sl.panels', JSON.stringify({ left: !m.classList.contains('no-left'), right: !m.classList.contains('no-right') }));
    this.updatePanelButtons();
  },
  updatePanelButtons() {
    $('#btnTogLeft').classList.toggle('on', !$('#main').classList.contains('no-left'));
    $('#btnTogRight').classList.toggle('on', !$('#main').classList.contains('no-right'));
  },

  /* --- 고정 요소 연결 --- */
  wireStatic() {
    $('#btnTogLeft').innerHTML = icon('panelL');
    $('#btnTogRight').innerHTML = icon('panelR');
    $('#btnSettings').innerHTML = icon('gear');
    $('#btnUndo').innerHTML = icon('undo');
    $('#btnRedo').innerHTML = icon('redo');
    $('#btnDocs').innerHTML = icon('doc');
    $('#lblAdd .ic').innerHTML = icon('image');
    setBtn($('#btnText'), 'text', '글상자');
    setBtn($('#btnHwpx'), 'download', 'HWPX');
    setBtn($('#btnPdf'), 'download', 'PDF');
    const narrowLabel = () => { const sp = $('#btnPdf span'); if (sp) sp.textContent = innerWidth <= 760 ? '저장' : 'PDF'; };
    narrowLabel();
    window.addEventListener('resize', narrowLabel);
    setBtn($('#btnSearch'), 'search', '');
    setBtn($('#btnGoogle'), 'ext', '구글 이미지에서 찾기');
    setBtn($('#btnAddSel'), 'plus', '선택 추가');
    $('#btnAddPage').innerHTML = icon('plus') + '<span class="lbl-t">페이지</span>';
    $('#btnDelPage').innerHTML = icon('minus') + '<span class="lbl-t">페이지</span>';
    $('#zOut').innerHTML = icon('minus');
    $('#zIn').innerHTML = icon('plus');
    setBtn($('#btnUnpinAll'), 'refresh', '모두 자동 배치');

    $('#btnTogLeft').onclick = () => this.togglePanel('left');
    $('#btnTogRight').onclick = () => this.togglePanel('right');
    $('#btnTheme').onclick = () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      App.settings.theme = dark ? 'light' : 'dark';
      App.saveSettings();
    };
    matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => this.applyTheme());
    $('#btnSettings').onclick = () => Dialogs.settings();
    $('#btnDocs').onclick = () => Dialogs.documents();
    $('#docName').addEventListener('change', e => App.renameDocument(e.target.value));
    $('#docName').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
    $('#btnUndo').onclick = () => App.undo();
    $('#btnRedo').onclick = () => App.redo();
    $('#lblPhotos .ic').innerHTML = icon('photos');
    $('#photoInput').addEventListener('change', e => {
      const files = [...e.target.files];
      e.target.value = '';
      if (files.length) Dialogs.photoImport(files);
    });
    $('#fileInput').addEventListener('change', e => {
      const files = [...e.target.files];
      e.target.value = '';
      if (files.length) App.importFiles(files);
    });
    $('#btnText').onclick = () => App.addText();
    $('#btnPdf').onclick = () => Dialogs.exportDialog('pdf');
    $('#btnHwpx').onclick = () => Dialogs.exportDialog('hwpx');

    // 용지·단
    const op = $('#orientPills');
    for (const [v, t] of [[false, '세로'], [true, '가로']]) {
      op.append(el('button', { class: 'pill', 'data-v': String(v), onclick: () => App.setProjectSettings({ landscape: v }) }, t));
    }
    const mp = $('#modePills');
    for (const [v, t, tip] of [['auto', '자동', '순서대로 빈틈없이 흘려 배치(넘치면 자동 분할)'], ['free', '자유', '끌어 놓은 자리 그대로. 빈 공간이 생겨도 다시 배열하지 않음']]) {
      mp.append(el('button', { class: 'pill', 'data-v': v, title: tip, onclick: () => this.chooseLayoutMode(v) }, t));
    }
    const cp = $('#colPills');
    for (let c = 1; c <= 4; c++) cp.append(el('button', { class: 'pill', 'data-v': String(c), onclick: () => App.setProjectSettings({ columns: c }) }, String(c)));

    // 캔버스 도구
    const num = (id, key) => $(id).addEventListener('change', e => {
      const v = parseFloat(e.target.value);
      if (Number.isFinite(v) && v >= 0) App.setProjectSettings({ [key]: v });
      else this.renderCanvasTools();
    });
    num('#nMargin', 'marginMm');
    num('#nColGap', 'columnGapMm');
    num('#nGap', 'itemGapMm');
    $('#chkAutoSplit').addEventListener('change', e => App.setProjectSettings({ autoSplit: e.target.checked }));
    $('#btnAddPage').onclick = () => App.addPage();
    $('#btnDelPage').onclick = () => App.removeLastPage();
    $('#btnUnpinAll').onclick = () => App.unpinAll();
    $('#zOut').onclick = () => this.setZoom(clamp(App.zoom / 1.2, 0.2, 4));
    $('#zIn').onclick = () => this.setZoom(clamp(App.zoom * 1.2, 0.2, 4));
    $('#zoom').onclick = () => this.zMenu($('#zMenu').hidden);
    $('#fitW').onclick = () => { this.zMenu(false); this.fitZoom(); };
    $('#fitP').onclick = () => { this.zMenu(false); this.fitPage(); };
    for (const b of $$('#zMenu [data-z]')) b.onclick = () => { this.zMenu(false); this.setZoom(+b.dataset.z); };
    document.addEventListener('pointerdown', e => { if (!e.target.closest('#bar')) this.zMenu(false); });

    // 빈 화면
    $('#btnHeroAdd').onclick = () => $('#fileInput').click();
    $('#btnHeroPhotos').onclick = () => $('#photoInput').click();
    let dragDepth = 0;
    addEventListener('dragenter', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { dragDepth++; document.body.classList.add('dragging'); } });
    addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('dragging'); } });
    addEventListener('drop', () => { dragDepth = 0; document.body.classList.remove('dragging'); });

    // 검색
    const sp = $('#srcPills');
    for (const [key, label] of [['library', '보관함'], ['folders', '폴더'], ['web', '카카오']]) {
      sp.append(el('button', {
        class: 'pill', 'data-k': key, onclick: () => {
          this.src[key] = !this.src[key];
          localStorage.setItem('sl.src', JSON.stringify(this.src));
          this.renderSearch();
        },
      }, label));
    }
    const doSearch = () => App.runSearch($('#q').value, this.src);
    $('#btnSearch').onclick = doSearch;
    $('#q').addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });
    $('#btnGoogle').onclick = () => {
      const q = $('#q').value.trim();
      window.open('https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(q || '악보'), '_blank', 'noopener');
    };
    $('#btnAddSel').onclick = () => {
      const rs = [...App.resultSel].sort((a, b) => a - b).map(i => App.results[i]).filter(Boolean);
      if (rs.length) App.addResults(rs);
    };
    $('#searchHint').innerHTML = '결과를 <b>두 번 클릭</b>하거나 <b>＋</b>로 추가하고, 페이지로 <b>끌어다 놓으면</b> 그 자리에 놓입니다(자동 배치에서는 📌 고정). ' +
      '다른 곳에서 복사한 이미지는 <b>Ctrl+V</b>(iPad: 길게 눌러 붙여넣기)로 바로 추가됩니다.';

    // 확대/축소
    const sc = $('#scroll');
    sc.addEventListener('wheel', e => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      this.setZoom(clamp(App.zoom * Math.exp(-e.deltaY * 0.01), 0.3, 4));
    }, { passive: false });
    let gz = 1;
    sc.addEventListener('gesturestart', e => { e.preventDefault(); gz = App.zoom; });
    sc.addEventListener('gesturechange', e => { e.preventDefault(); this.setZoom(clamp(gz * e.scale, 0.3, 4)); });
    sc.addEventListener('pointerdown', e => {
      if (e.target === sc || e.target.id === 'pages' || e.target.classList.contains('page') || e.target.classList.contains('guide') ||
        e.target.classList.contains('page-wrap') || e.target.classList.contains('page-label')) {
        if (App.selection) { App.selection = null; this.renderSelection(); }
      }
    });

    // 외부 끌어다 놓기
    this.wireDrop(sc, true);
    this.wireDrop($('#results'), false);
    this.wireDrop($('#empty'), false);

    // 붙여넣기
    document.addEventListener('paste', e => {
      const t = e.target;
      if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'file'))) return;
      const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
      if (!files.length) return;
      e.preventDefault();
      const q = $('#q').value.trim();
      const stamp = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
      const named = files.map((f, i) => new File([f], `${q || '붙여넣은 이미지'} ${stamp}${files.length > 1 ? '-' + (i + 1) : ''}.png`, { type: f.type }));
      App.importFiles(named);
    });

    // 키보드
    document.addEventListener('keydown', e => {
      const t = e.target;
      const typing = t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.isContentEditable);
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); if (e.shiftKey) App.redo(); else App.undo(); return; }
      if (mod && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); App.redo(); return; }
      if (typing || $('#modalRoot').children.length) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && App.selection) { e.preventDefault(); App.remove(App.selection); }
      if (e.key === 'Escape') { App.selection = null; this.hideCtx(); this.renderSelection(); }
    });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('#ctxMenu')) this.hideCtx(); });
    window.addEventListener('resize', debounce(() => { this.updateDrawerTop(); if (innerWidth <= 1000) this.updatePanelButtons(); }, 150));
  },

  wireDrop(target, toCanvas) {
    const accepts = e => {
      const ty = [...(e.dataTransfer?.types || [])];
      return ty.includes('Files') || ty.includes('application/x-sl-result') || ty.includes('text/uri-list');
    };
    target.addEventListener('dragover', e => {
      if (!accepts(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (toCanvas) {
        const hit = this.hitPage(e.clientX, e.clientY);
        if (hit) {
          const s = App.ps;
          const w = PS.colW(s), h = w * 1.3;
          this.showGhost(App.evaluateDrop(hit.page, hit.mm, null, w, h, { x: w / 2, y: 0 }, e.shiftKey || App.allowOverlap, true));
        } else this.hideGhost();
      }
    });
    target.addEventListener('dragleave', e => { if (!target.contains(e.relatedTarget)) this.hideGhost(); });
    target.addEventListener('drop', e => {
      if (!accepts(e)) return;
      e.preventDefault();
      this.hideGhost();
      const hit = toCanvas ? this.hitPage(e.clientX, e.clientY) : null;
      const drop = hit ? { page: hit.page, mm: hit.mm } : null;
      const idx = e.dataTransfer.getData('application/x-sl-result');
      if (idx !== '') {
        const r = App.results[+idx];
        if (r) App.addResults([r], drop);
        return;
      }
      const files = [...e.dataTransfer.files];
      if (files.length) { App.importFiles(files, drop); return; }
      const uri = (e.dataTransfer.getData('text/uri-list') || '').split('\n').map(s => s.trim()).find(s => s && !s.startsWith('#'));
      if (uri) App.addResults([{ kind: 'web', title: $('#q').value.trim() || '웹 이미지', url: uri, thumb: null }], drop);
    });
  },

  /* --- 확대/축소 --- */
  setZoom(z) {
    App.zoom = Math.round(z * 100) / 100;
    this.renderPages();
    this.renderZoomPills();
  },
  fitZoom() {
    const sc = $('#scroll');
    const s = App.ps;
    App.zoom = clamp((sc.clientWidth - 56) / (PS.pageW(s) * this.basePx), 0.2, 4);
    this.renderPages();
    this.renderZoomPills();
  },
  renderZoomPills() {
    $('#zoom').textContent = `${Math.round(App.zoom * 100)}%`;
    for (const b of $$('#zMenu [data-z]')) b.classList.toggle('on', Math.abs(+b.dataset.z - App.zoom) < 0.001);
  },
  zMenu(open) {
    $('#zMenu').hidden = !open;
    $('#zoom').setAttribute('aria-expanded', String(!!open));
  },
  fitPage() {
    const sc = $('#scroll');
    const s = App.ps;
    App.zoom = clamp(Math.min((sc.clientWidth - 56) / (PS.pageW(s) * this.basePx), (sc.clientHeight - 130) / (PS.pageH(s) * this.basePx)), 0.2, 4);
    this.renderPages();
    this.renderZoomPills();
  },

  /* --- 전체 그리기 --- */
  render() {
    if (!App.project) return;
    this.renderToolbar();
    this.renderCanvasTools();
    this.renderPages();
    this.renderOrder();
    this.renderInspector();
    this.renderStatus();
    $('#empty').hidden = App.project.items.length > 0;
  },

  renderToolbar() {
    const s = App.ps;
    const dn = $('#docName');
    if (document.activeElement !== dn) dn.value = App.project.name;
    for (const b of $$('#orientPills .pill')) b.classList.toggle('on', (b.dataset.v === 'true') === !!s.landscape);
    for (const b of $$('#colPills .pill')) b.classList.toggle('on', +b.dataset.v === PS.cols(s));
    const free = s.layoutMode === 'free';
    for (const b of $$('#modePills .pill')) b.classList.toggle('on', b.dataset.v === (free ? 'free' : 'auto'));
    $('#btnUnpinAll').hidden = free;
    $('#chkAutoSplit').closest('label').hidden = free;
    $('#btnUndo').disabled = !App.undoStack.length;
    $('#btnRedo').disabled = !App.redoStack.length;
  },

  renderCanvasTools() {
    const s = App.ps;
    const set = (id, v) => { const e = $(id); if (document.activeElement !== e) e.value = v; };
    set('#nMargin', s.marginMm);
    set('#nColGap', s.columnGapMm);
    set('#nGap', s.itemGapMm);
    $('#chkAutoSplit').checked = !!s.autoSplit;
    this.renderZoomPills();
  },

  renderStatus() {
    $('#status').textContent = App.status;
    const p = App.project;
    if (!p) return;
    const imgs = p.items.filter(i => i.kind === 'image').length;
    $('#info').textContent = `${pageCount(p)}페이지 · 이미지 조각 ${imgs}개 · 글상자 ${p.items.length - imgs}개 · ${Math.round(App.zoom * 100)}%`;
  },

  renderPages() {
    const p = App.project, s = p.settings, k = this.k;
    const W = PS.pageW(s) * k, H = PS.pageH(s) * k;
    const root = $('#pages');
    root.innerHTML = '';
    this.pageEls = [];
    this.itemEls.clear();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const n = pageCount(p);
    for (let page = 0; page < n; page++) {
      const pg = el('div', { class: 'page', style: { width: W + 'px', height: H + 'px' } });
      pg.dataset.page = page;
      for (let c = 0; c < PS.cols(s); c++) {
        pg.append(el('div', {
          class: 'guide', style: {
            left: PS.colX(s, c) * k + 'px', top: PS.top(s) * k + 'px',
            width: PS.colW(s) * k + 'px', height: (PS.bottom(s) - PS.top(s)) * k + 'px',
          },
        }));
      }
      const items = p.items.filter(it => it.page === page).sort((a, b) => (a.kind === 'text') - (b.kind === 'text'));
      for (const it of items) pg.append(this.makeItemEl(it, k, dpr));
      root.append(el('div', { class: 'page-wrap' },
        el('div', { class: 'page-label' }, `${page + 1} 페이지 · A3 ${s.landscape ? '가로' : '세로'}`), pg));
      this.pageEls.push(pg);
    }
    this.renderSelection(true);
    this.renderStatus();
  },

  makeItemEl(it, k, dpr) {
    const e = el('div', {
      class: 'item', style: { left: it.x * k + 'px', top: it.y * k + 'px', width: it.w * k + 'px', height: it.h * k + 'px' },
    });
    e.dataset.id = it.id;
    if (it.kind === 'image') {
      const piece = ImageCache.piece(it);
      if (piece) {
        const cv = makeCanvas(piece.width, piece.height);
        cv.getContext('2d').drawImage(piece, 0, 0);
        e.append(cv);
      } else {
        e.style.background = '#EEF0F4';
        e.append(el('div', { class: 'tag' }, '불러오는 중…'));
      }
      const tags = [];
      if (it.pieceCount > 1) tags.push(`${it.pieceNo}/${it.pieceCount}`);
      if (it.isPinned && App.ps.layoutMode !== 'free') tags.push('📌 고정');
      if (it.autoParentID) tags.push('자동분할');
      if (it.enhance) tags.push('보정');
      if (tags.length) e.append(el('div', { class: 'tag' + (it.isPinned && App.ps.layoutMode !== 'free' ? '' : ' hover') }, tags.join(' · ')));
    } else {
      const cv = makeCanvas(it.w * k * dpr, it.h * k * dpr);
      TextRenderer.draw(cv.getContext('2d'), it, k * dpr);
      e.append(cv);
    }
    e.addEventListener('pointerdown', ev => this.onItemDown(ev, it.id, e));
    e.addEventListener('contextmenu', ev => { ev.preventDefault(); App.selection = it.id; this.renderSelection(); this.itemMenu(it.id, ev.clientX, ev.clientY); });
    this.itemEls.set(it.id, e);
    return e;
  },

  /** 선택 표시만 갱신(페이지는 다시 만들지 않음) */
  renderSelection(skipPanels) {
    for (const h of $$('#pages .handle')) h.remove();
    for (const [id, e] of this.itemEls) e.classList.toggle('sel', id === App.selection);
    const e = App.selection && this.itemEls.get(App.selection);
    if (e) {
      const h = el('div', { class: 'handle', title: '크기 조절 (Ctrl/⌘: 비율 무시, Shift: 겹쳐도 적용)' });
      h.addEventListener('pointerdown', ev => this.onResizeDown(ev, App.selection, e));
      e.append(h);
    }
    if (!skipPanels) { this.renderOrder(); this.renderInspector(); }
  },

  /* --- 끌기 --- */
  hitPage(cx, cy) {
    const k = this.k;
    let best = null, bestD = Infinity;
    this.pageEls.forEach((pg, i) => {
      const r = pg.getBoundingClientRect();
      const dy = cy < r.top ? r.top - cy : cy > r.bottom ? cy - r.bottom : 0;
      const dx = cx < r.left ? r.left - cx : cx > r.right ? cx - r.right : 0;
      const d = dx + dy;
      if (d < bestD) { bestD = d; best = { page: i, r }; }
    });
    if (!best || bestD > 40) return null;
    const s = App.ps;
    return {
      page: best.page,
      mm: { x: clamp((cx - best.r.left) / k, 0, PS.pageW(s)), y: clamp((cy - best.r.top) / k, 0, PS.pageH(s)) },
    };
  },

  showGhost(t) {
    this.hideGhost();
    const pg = this.pageEls[t.page];
    if (!pg || t.kind === 'none') return;
    const k = this.k;
    const g = el('div', { class: `ghost ${t.kind}${t.kind === 'reorder' && !t.before ? ' after' : ''}` });
    g.id = 'ghost';
    if (t.kind === 'reorder') {
      Object.assign(g.style, { left: t.x * k + 'px', width: t.w * k + 'px', top: (t.before ? t.y : t.y + t.h) * k - 2 + 'px' });
    } else {
      Object.assign(g.style, { left: t.x * k + 'px', top: t.y * k + 'px', width: t.w * k + 'px', height: t.h * k + 'px' });
    }
    pg.append(g);
  },
  hideGhost() { $('#ghost')?.remove(); },

  autoScroll(cx, cy) {
    const sc = $('#scroll');
    const r = sc.getBoundingClientRect();
    const m = 40, sp = 14;
    if (cy < r.top + m) sc.scrollTop -= sp; else if (cy > r.bottom - m) sc.scrollTop += sp;
    if (cx < r.left + m) sc.scrollLeft -= sp; else if (cx > r.right - m) sc.scrollLeft += sp;
  },

  onItemDown(e, id, elItem) {
    if (e.button > 0 || e.target.classList.contains('handle')) return;
    e.preventDefault();
    e.stopPropagation();
    this.hideCtx();
    const it = App.item(id);
    if (!it) return;
    if (App.selection !== id) { App.selection = id; this.renderSelection(); }
    const k = this.k;
    const r = elItem.getBoundingClientRect();
    const grab = { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
    const sx = e.clientX, sy = e.clientY;
    let moved = false, t = null;
    try { elItem.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
    const onMove = ev => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
      if (!moved) { moved = true; elItem.classList.add('dragging'); }
      const hit = this.hitPage(ev.clientX, ev.clientY);
      if (!hit) { this.hideGhost(); t = null; return; }
      t = App.evaluateDrop(hit.page, hit.mm, id, it.w, it.h, grab, ev.shiftKey || App.allowOverlap, it.kind === 'image');
      this.showGhost(t);
      this.autoScroll(ev.clientX, ev.clientY);
    };
    const end = (ev, cancel) => {
      elItem.removeEventListener('pointermove', onMove);
      elItem.removeEventListener('pointerup', up);
      elItem.removeEventListener('pointercancel', cancelFn);
      this.hideGhost();
      elItem.classList.remove('dragging');
      if (cancel) return;
      if (moved && t) { App.applyDrop(t, id); return; }
      if (!moved) {
        const now = performance.now();
        if (this.lastTap.id === id && now - this.lastTap.time < 380) {
          this.lastTap = { id: null, time: 0 };
          if (it.kind === 'image') Dialogs.crop(id); else $('#inspector textarea')?.focus();
        } else this.lastTap = { id, time: now };
      }
    };
    const up = ev => end(ev, false);
    const cancelFn = ev => end(ev, true);
    elItem.addEventListener('pointermove', onMove);
    elItem.addEventListener('pointerup', up);
    elItem.addEventListener('pointercancel', cancelFn);
  },

  onResizeDown(e, id, elItem) {
    e.preventDefault();
    e.stopPropagation();
    const it = App.item(id);
    if (!it) return;
    const h = e.currentTarget;
    try { h.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
    const k = this.k;
    const r = elItem.getBoundingClientRect();
    let w = it.w, hh = it.h, moved = false;
    const ratio = it.h / it.w;
    const move = ev => {
      moved = true;
      const free = it.kind === 'text' || it.keepAspect === false || ev.ctrlKey || ev.metaKey;
      w = Math.max(5, (ev.clientX - r.left) / k);
      hh = free ? Math.max(5, (ev.clientY - r.top) / k) : w * ratio;
      elItem.style.width = w * k + 'px';
      elItem.style.height = hh * k + 'px';
      $('#status').textContent = `크기 ${fmt1(w)} × ${fmt1(hh)} mm${free ? ' (비율 무시)' : ''}`;
    };
    const up = ev => {
      h.removeEventListener('pointermove', move);
      h.removeEventListener('pointerup', up);
      h.removeEventListener('pointercancel', up);
      if (moved) App.resize(id, w, hh, ev.shiftKey || App.allowOverlap);
    };
    h.addEventListener('pointermove', move);
    h.addEventListener('pointerup', up);
    h.addEventListener('pointercancel', up);
  },

  /* --- 메뉴 --- */
  itemMenu(id, x, y) {
    const it = App.item(id);
    if (!it) return;
    const entries = [];
    if (it.kind === 'image') {
      entries.push(['crop', '자르기 · 분할', () => Dialogs.crop(id)]);
      entries.push(['spark', '이미지 품질 개선', () => Dialogs.enhance(id)]);
      entries.push(['aspect', '원래 비율로', () => App.resetAspect(id)]);
      entries.push(['restore', '원본 이미지로 복원', () => App.restoreOriginal(id)]);
    }
    if (it.kind === 'image' && !App.isFree) entries.push(it.isPinned ? ['pin', '고정 풀기', () => App.setPinned(id, false)] : ['pin', '이 자리에 고정', () => App.setPinned(id, true)]);
    entries.push('-');
    entries.push(['trash', '삭제', () => App.remove(id), 'danger']);
    this.showCtx(x, y, entries);
  },
  showCtx(x, y, entries) {
    const m = $('#ctxMenu');
    m.innerHTML = '';
    for (const en of entries) {
      if (en === '-') { m.append(el('hr')); continue; }
      const [ic, label, fn, cls] = en;
      const b = el('button', { class: cls || '', type: 'button' });
      b.innerHTML = icon(ic) + `<span>${label}</span>`;
      b.onclick = () => { this.hideCtx(); fn(); };
      m.append(b);
    }
    m.hidden = false;
    const r = m.getBoundingClientRect();
    m.style.left = Math.min(x, innerWidth - r.width - 8) + 'px';
    m.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
  },
  hideCtx() { const m = $('#ctxMenu'); if (m) m.hidden = true; },

  /* --- 배치 순서 --- */
  renderOrder() {
    const list = $('#orderList');
    const st = list.scrollTop;
    list.innerHTML = '';
    const imgs = App.project.items.filter(i => i.kind === 'image');
    const texts = App.project.items.filter(i => i.kind === 'text');
    $('#orderCount').textContent = `이미지 ${imgs.length} · 글상자 ${texts.length}`;
    if (!imgs.length && !texts.length) {
      list.append(el('div', { class: 'empty' }, '아직 배치된 항목이 없습니다.'));
      return;
    }
    imgs.forEach((it, i) => {
      const row = el('div', { class: 'order-row' + (it.id === App.selection ? ' sel' : ''), draggable: 'true' },
        el('span', { class: 'no' }, String(i + 1)), el('span', { class: 'nm' }, itemDisplayName(it)));
      row.onclick = () => { App.selection = it.id; this.renderSelection(); this.scrollToItem(it.id); };
      row.addEventListener('dragstart', e => { e.dataTransfer.setData('text/x-sl-order', String(i)); e.dataTransfer.effectAllowed = 'move'; });
      row.addEventListener('dragover', e => {
        if (![...e.dataTransfer.types].includes('text/x-sl-order')) return;
        e.preventDefault();
        const r = row.getBoundingClientRect();
        const before = e.clientY < r.top + r.height / 2;
        row.classList.toggle('drop-before', before);
        row.classList.toggle('drop-after', !before);
      });
      row.addEventListener('dragleave', () => row.classList.remove('drop-before', 'drop-after'));
      row.addEventListener('drop', e => {
        const from = e.dataTransfer.getData('text/x-sl-order');
        row.classList.remove('drop-before', 'drop-after');
        if (from === '') return;
        e.preventDefault();
        const r = row.getBoundingClientRect();
        let to = e.clientY < r.top + r.height / 2 ? i : i + 1;
        if (+from < to) to--;
        if (+from !== to) App.moveImage(+from, to);
      });
      list.append(row);
    });
    for (const it of texts) {
      const row = el('div', { class: 'order-row' + (it.id === App.selection ? ' sel' : '') },
        el('span', { class: 'no' }, 'T'), el('span', { class: 'nm' }, itemDisplayName(it)));
      row.onclick = () => { App.selection = it.id; this.renderSelection(); this.scrollToItem(it.id); };
      list.append(row);
    }
    list.scrollTop = st;
  },

  scrollToItem(id) {
    const e = this.itemEls.get(id);
    if (e) e.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  },

  /* --- 속성 --- */
  renderInspector() {
    const box = $('#inspector');
    const a = document.activeElement;
    if (box.contains(a) && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && a.type === 'text')) && this.inspectorFor === App.selection) return;
    this.inspectorFor = App.selection;
    box.innerHTML = '';
    const it = App.selection && App.item(App.selection);
    if (!it) {
      box.append(el('div', {
        class: 'info-box', html:
          (App.isFree
            ? '<b>자유 배치</b><br>· 검색 결과 <b>＋</b>: 빈 자리에 놓기<br>· 이미지를 <b>끌어서</b> 원하는 곳에 두기 — 빈 공간이 생겨도 다시 배열하지 않음<br>'
            : '<b>자동 배치</b><br>· 검색 결과 <b>＋</b>: 순서대로 빈틈없이 배치(넘치면 자동 분할)<br>· 다른 이미지 위에 놓기: 순서 변경<br>' +
              '· 빈 곳에 놓기 또는 속성의 <b>이 자리에 고정</b>: 📌 고정 — 그 자리에 머물고 다른 이미지가 피해 감<br>') +
          '· 이미지 <b>두 번 클릭/탭</b>: 자르기·분할<br>' +
          '· 오른쪽 아래 파란 원: 크기 조절 (Ctrl/⌘: 비율 무시)<br>' +
          '· Shift를 누른 채 놓기: 겹쳐도 놓기<br>' +
          '· 도구 줄 <b>배치: 자동/자유</b>로 방식 전환 · Ctrl+Z: 실행 취소',
      }));
      return;
    }
    const numProp = (label, value, step, onCommit, unit = 'mm') => {
      const inp = el('input', { class: 'num', type: 'number', step: String(step), value: fmt1(value) });
      inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (Number.isFinite(v)) onCommit(v); });
      return el('div', { class: 'prop' }, el('label', null, label), inp, el('span', { class: 'muted' }, unit));
    };
    const sw = (label, checked, onChange) => {
      const inp = el('input', { type: 'checkbox' });
      inp.checked = !!checked;
      inp.addEventListener('change', () => onChange(inp.checked));
      return el('label', { class: 'switch' }, inp, el('span', { class: 'track' }), label);
    };

    if (it.kind === 'image') {
      const lib = Library.images.get(it.imageID);
      box.append(el('div', { class: 'info-box', html:
        `<b>${escapeHtml(it.title)}</b><br>원본 ${lib ? `${lib.w}×${lib.h}px` : '없음'} · 자르기 ${it.crop.w}×${it.crop.h}px<br>` +
        `${it.pieceCount > 1 ? `조각 ${it.pieceNo}/${it.pieceCount} · ` : ''}${App.isFree ? '자유 배치' : it.isPinned ? '📌 위치 고정' : '자동 배치'}${it.autoParentID ? ' · 자동 분할' : ''}${it.enhance ? ' · 보정 적용' : ''}` }));
      box.append(numProp('너비', it.w, 0.5, v => {
        const h = it.keepAspect === false ? it.h : v * it.h / it.w;
        App.resize(it.id, v, h, App.allowOverlap);
      }));
      box.append(numProp('높이', it.h, 0.5, v => {
        const w = it.keepAspect === false ? it.w : v * it.w / it.h;
        App.resize(it.id, w, v, App.allowOverlap);
      }));
      box.append(sw('비율 유지 (끄면 가로·세로 따로 조절)', it.keepAspect !== false, v => App.updateItem(it.id, t => { t.keepAspect = v; }, false)));
      box.append(sw('겹쳐도 놓기 (Shift와 같음)', App.allowOverlap, v => { App.allowOverlap = v; }));
      if (!App.isFree) {
        box.append(sw('이 자리에 고정', it.isPinned, v => App.setPinned(it.id, v)));
        box.append(el('div', { class: 'hint' }, '고정하면 자동 배치가 다시 계산돼도 이 위치에 머물고, 다른 이미지가 피해서 흘러갑니다. 이미지를 빈 곳으로 끌어 놓아도 자동으로 고정됩니다.'));
      }
      const imgs = App.project.items.filter(i => i.kind === 'image');
      const idx = imgs.findIndex(i => i.id === it.id);
      box.append(el('div', { class: 'btn-grid' },
        btn('crop', '자르기·분할', () => Dialogs.crop(it.id)),
        btn('spark', '품질 개선', () => Dialogs.enhance(it.id)),
        App.isFree ? null : btn('up', '순서 앞으로', () => { if (idx > 0) App.moveImage(idx, idx - 1); }),
        App.isFree ? null : btn('down', '순서 뒤로', () => { if (idx < imgs.length - 1) App.moveImage(idx, idx + 1); }),
        btn('aspect', '원래 비율', () => App.resetAspect(it.id)),
        btn('restore', '원본 복원', () => App.restoreOriginal(it.id)),
        btn('trash', '삭제', () => App.remove(it.id), 'outline danger'),
      ));
      return;
    }

    // 글상자
    const ta = el('textarea', { spellcheck: 'false' });
    ta.value = it.text;
    let undoPushed = false;
    ta.addEventListener('focus', () => { undoPushed = false; });
    const commitText = debounce(() => App.updateItem(it.id, t => { t.text = ta.value; }, false), 150);
    ta.addEventListener('input', () => {
      if (!undoPushed) { App.pushUndo(); undoPushed = true; }
      commitText();
    });
    box.append(ta);

    const fonts = [...new Set([...DEFAULT_FONTS, ...(App.settings.customFonts || []), it.fontName])];
    const sel = el('select', null, ...fonts.map(f => el('option', { value: f }, f)));
    sel.value = it.fontName;
    sel.addEventListener('change', () => App.updateItem(it.id, t => { t.fontName = sel.value; }));
    box.append(el('div', { class: 'prop' }, el('label', null, '글꼴'), sel));
    if (typeof window.queryLocalFonts === 'function') {
      box.append(btn('text', 'PC에 설치된 글꼴 불러오기', () => UI.loadLocalFonts()));
    }
    box.append(numProp('크기', it.fontSize, 0.5, v => App.updateItem(it.id, t => { t.fontSize = clamp(v, 4, 200); }), 'pt'));
    box.append(numProp('줄 간격', it.lineSpacing, 0.05, v => App.updateItem(it.id, t => { t.lineSpacing = clamp(v, 0.8, 4); }), '배'));
    box.append(sw('굵게', it.bold, v => App.updateItem(it.id, t => { t.bold = v; })));
    const col = el('input', { type: 'color', value: normalizeHex(it.textColorHex).toLowerCase() });
    col.addEventListener('change', () => App.updateItem(it.id, t => { t.textColorHex = col.value.toUpperCase(); }));
    box.append(el('div', { class: 'prop' }, el('label', null, '글자색'), col));

    // --- 모양 ---
    const st = TextStyle.of(it);
    const setStyle = (patch, grow) => App.updateItem(it.id, t => {
      TextStyle.apply(t, { ...TextStyle.pick(t), ...patch });
      if (grow) t.h = Math.max(t.h, TextRenderer.fitHeightMm(t));
    });
    box.append(el('div', { class: 'section-title sub' }, '모양'));
    const curPreset = TextStyle.presetOf(it);
    const grid = el('div', { class: 'preset-grid' });
    for (const [k, p] of Object.entries(TEXT_PRESETS)) {
      const sample = { ...it, x: 0, y: 0, w: 40, h: 25, fontSize: 9, lineSpacing: 1.3, text: '콘티\n1. 주님의 사랑\n2. 은혜 아니면', textColorHex: '#111111' };
      TextStyle.apply(sample, p.style);
      const cv = TextRenderer.toCanvas(sample, 4);
      const b = el('button', { class: 'preset' + (curPreset === k ? ' on' : ''), type: 'button', title: p.label }, cv, el('span', null, p.label));
      b.onclick = () => setStyle(p.style, true);
      grid.append(b);
    }
    box.append(grid);

    const seg = (opts, cur, on) => {
      const w = el('div', { class: 'pills seg' });
      for (const [v, label] of opts) w.append(el('button', { class: 'pill' + (cur === v ? ' on' : ''), type: 'button', onclick: () => on(v) }, label));
      return w;
    };
    const row = (label, ...c) => el('div', { class: 'prop' }, el('label', null, label), ...c);
    const mini = (value, step, min, max, on, unit = 'mm') => {
      const inp = el('input', { class: 'num', type: 'number', step: String(step), min, max, value: fmt1(value), inputmode: 'decimal' });
      inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (Number.isFinite(v)) on(clamp(v, min, max)); });
      return el('span', { class: 'mini' }, inp, el('span', { class: 'muted' }, unit));
    };
    const colorIn = (hex, on) => {
      const c = el('input', { type: 'color', value: normalizeHex(hex || '#FFFFFF').toLowerCase() });
      c.addEventListener('change', () => on(c.value.toUpperCase()));
      return c;
    };
    const selectIn = (opts, cur, on) => {
      const e = el('select', null, ...opts.map(([v, l]) => el('option', { value: v }, l)));
      e.value = cur;
      e.addEventListener('change', () => on(e.value));
      return e;
    };

    box.append(row('가로', seg([['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']], st.align, v => setStyle({ align: v }))));
    box.append(row('세로', seg([['top', '위'], ['middle', '가운데'], ['bottom', '아래']], st.vAlign, v => setStyle({ vAlign: v }))));
    box.append(row('첫 줄', selectIn([['none', '본문과 같게'], ['bold', '크고 굵게'], ['rule', '제목 + 구분선'], ['band', '제목 띠']], st.titleMode, v => setStyle({ titleMode: v }, true))));
    if (st.titleMode !== 'none') {
      box.append(row('', mini(st.titleScale, 0.05, 0.8, 3, v => setStyle({ titleScale: v }, true), '배'),
        colorIn(st.titleColorHex, v => setStyle({ titleColorHex: v })), el('span', { class: 'muted small' }, st.titleMode === 'band' ? '띠 색' : '제목 색')));
    }
    box.append(row('테두리', selectIn([['none', '없음'], ['solid', '실선'], ['dashed', '점선'], ['dotted', '둥근 점']], st.borderStyle, v => setStyle({ borderStyle: v }))));
    if (st.borderStyle !== 'none') {
      box.append(row('', mini(st.borderWidthMm, 0.05, 0.1, 3, v => setStyle({ borderWidthMm: v })), colorIn(st.borderColorHex, v => setStyle({ borderColorHex: v })), el('span', { class: 'muted small' }, '두께·색')));
    }
    box.append(row('둥글기', mini(st.radiusMm, 0.5, 0, 30, v => setStyle({ radiusMm: v }))));
    box.append(row('안쪽 여백', mini(st.padMm, 0.5, 0, 20, v => setStyle({ padMm: v }, true))));
    const bgMode = !st.bgHex ? 'none' : normalizeHex(st.bgHex) === '#FFFFFF' ? 'white' : 'color';
    box.append(row('배경', selectIn([['none', '투명'], ['white', '흰색'], ['color', '색 지정']], bgMode, v => setStyle({ bgHex: v === 'none' ? '' : v === 'white' ? '#FFFFFF' : '#F1F1EE' })),
      bgMode === 'color' ? colorIn(st.bgHex, v => setStyle({ bgHex: v })) : null));
    if (TextStyle.needsImage(it)) {
      box.append(el('div', { class: 'hint' }, '제목 띠·구분선 모양은 HWPX에서 그림으로 들어갑니다(한글에서 글자 수정 불가). PDF는 그대로 나옵니다.'));
    }
    box.append(el('div', { class: 'btn-grid' },
      Object.assign(btn('pin', '기본 모양으로', () => {
        App.settings.defaultTextStyle = TextStyle.pick(it);
        App.saveSettings();
        App.setStatus('새 글상자에 이 모양을 씁니다.');
      }), { title: '새로 만드는 글상자에 이 모양을 씀' }),
      Object.assign(btn('spark', '전체에 적용', () => {
        const style = TextStyle.pick(it);
        App.edit(p => { for (const t of p.items) if (t.kind === 'text') { TextStyle.apply(t, style); t.h = Math.max(t.h, TextRenderer.fitHeightMm(t)); } });
        App.setStatus('모든 글상자에 같은 모양을 적용했습니다.');
      }), { title: '이 문서의 모든 글상자에 같은 모양 적용' }),
    ));
    box.append(el('div', { class: 'section-title sub' }, '크기'));
    box.append(numProp('너비', it.w, 0.5, v => App.resize(it.id, v, it.h, true)));
    box.append(numProp('높이', it.h, 0.5, v => App.resize(it.id, it.w, v, true)));
    box.append(el('div', { class: 'btn-grid' },
      Object.assign(btn('aspect', '높이 맞춤', () => App.updateItem(it.id, t => { t.h = TextRenderer.fitHeightMm(t); })), { title: '내용에 맞게 높이 조절' }),
      btn('trash', '삭제', () => App.remove(it.id), 'outline danger'),
    ));
  },

  async loadLocalFonts() {
    try {
      const fonts = await window.queryLocalFonts();
      const fams = [...new Set(fonts.map(f => f.family))].sort((a, b) => a.localeCompare(b, 'ko'));
      App.settings.customFonts = fams;
      App.saveSettings();
      this.inspectorFor = undefined;
      this.renderInspector();
      App.setStatus(`설치된 글꼴 ${fams.length}개를 불러왔습니다.`);
    } catch (e) {
      App.setStatus('글꼴 목록을 불러오지 못했습니다: ' + e.message);
    }
  },

  /* --- 검색 결과 --- */
  thumbObserver: null,
  renderSearch() {
    for (const b of $$('#srcPills .pill')) b.classList.toggle('on', !!this.src[b.dataset.k]);
    const fp = $('#srcPills .pill[data-k=folders]');
    if (fp) fp.textContent = Folders.list.length ? `폴더 ${Folders.list.length}` : '폴더';
    const list = $('#results');
    list.innerHTML = '';
    if (this.thumbObserver) this.thumbObserver.disconnect();
    this.thumbObserver = new IntersectionObserver(entries => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        this.thumbObserver.unobserve(en.target);
        en.target._load?.();
      }
    }, { root: list, rootMargin: '200px' });

    if (!App.results.length) {
      list.append(el('div', { class: 'empty', html: Library.images.size
        ? '검색 결과가 없습니다.'
        : '보관함이 비어 있습니다.<br>위의 <b>이미지 추가</b>, 파일 끌어다 놓기,<br>복사한 이미지 붙여넣기(Ctrl+V)로 넣거나<br>설정에서 악보 폴더를 등록하세요.' }));
    }
    App.results.forEach((r, i) => {
      const img = el('img', { class: 'thumb', alt: '', loading: 'lazy', draggable: 'false' });
      const row = el('div', { class: 'result' + (App.resultSel.has(i) ? ' sel' : ''), draggable: 'true' },
        img,
        el('div', { class: 'meta' }, el('div', { class: 't' }, r.title), el('div', { class: 's' }, r.sub || '')),
        el('span', { class: 'badge' }, r.kind === 'library' ? '보관함' : r.kind === 'folder' ? '폴더' : '웹'),
      );
      const add = el('button', { class: 'ib', title: '자동 배치에 추가', type: 'button', html: icon('plus') });
      add.onclick = ev => { ev.stopPropagation(); App.addResults([r]); };
      row.append(add);
      row._load = async () => {
        try {
          if (r.kind === 'library') img.src = await Library.thumbURL(r.libId);
          else if (r.kind === 'folder') {
            if (!r._url) r._url = URL.createObjectURL(await Folders.fileOf(r.entry));
            img.src = r._url;
          } else img.src = r.thumb || r.url;
        } catch { /* 미리보기 실패는 무시 */ }
      };
      this.thumbObserver.observe(row);
      row.addEventListener('click', ev => {
        if (!(ev.ctrlKey || ev.metaKey || ev.shiftKey)) App.resultSel.clear();
        if (App.resultSel.has(i)) App.resultSel.delete(i); else App.resultSel.add(i);
        for (const [j, rr] of $$('.result', list).entries()) rr.classList.toggle('sel', App.resultSel.has(j));
        this.renderSelCount();
      });
      row.addEventListener('dblclick', () => App.addResults([r]));
      row.addEventListener('dragstart', e => {
        e.dataTransfer.setData('application/x-sl-result', String(i));
        e.dataTransfer.setData('text/plain', r.title);
        e.dataTransfer.effectAllowed = 'copy';
      });
      list.append(row);
    });
    this.renderSelCount();
  },
  renderSelCount() {
    $('#selCount').textContent = App.resultSel.size ? `${App.resultSel.size}개 선택` : `${App.results.length}개`;
    $('#btnAddSel').disabled = !App.resultSel.size;
  },

  /* --- 진행·알림·파일 --- */
  progress(show, text, frac) {
    const p = $('#progress');
    p.hidden = !show;
    if (text) $('#progressText').textContent = text;
    const bar = $('#progressBar').parentElement;
    const indet = frac === undefined || frac === null;
    bar.classList.toggle('indet', indet);
    if (!indet) $('#progressBar').style.width = `${Math.round(frac * 100)}%`;
  },
  alert(title, msg) { return Dialogs.alert(title, msg); },

  offerFile(blob, name) {
    const file = new File([blob], name, { type: blob.type });
    const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    const isPdf = /\.pdf$/i.test(name);
    const body = el('div', { class: 'form' },
      el('div', { class: 'file-card' },
        el('span', { class: 'file-ic' + (isPdf ? ' pdf' : ''), html: icon('doc') }),
        el('div', { class: 'file-meta' }, el('b', null, name), el('span', null, `${isPdf ? 'PDF' : 'HWPX'} · ${fmtSize(blob.size)}`))),
      el('div', { class: 'hint' }, canShare
        ? 'iPad에서는 [공유] → "파일에 저장"이나 한글·메일 앱을 고르면 편합니다.'
        : '다운로드 폴더에 저장됩니다.'));
    const buttons = [{ label: '다운로드', icon: 'download', kind: 'accent', keepOpen: true, action: () => downloadBlob(blob, name) }];
    if (canShare) buttons.push({ label: '공유', icon: 'share', keepOpen: true, action: () => navigator.share({ files: [file], title: name }).catch(() => {}) });
    if (isPdf) {
      buttons.push({ label: '새 탭에서 열기', icon: 'ext', keepOpen: true, action: () => { const u = URL.createObjectURL(blob); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 120000); } });
    }
    buttons.push({ label: '닫기' });
    Dialogs.open({ title: '파일 준비 완료', content: body, buttons, footClass: 'grid' });
  },
};

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
