'use strict';
/* ===== 앱 상태와 동작 ===== */

const App = {
  settings: defaultAppSettings(),
  project: null,
  selection: null,
  status: '준비되었습니다.',
  zoom: 1,
  allowOverlap: false,
  undoStack: [],
  redoStack: [],
  results: [],
  resultSel: new Set(),
  busy: false,

  /* --- 시작 --- */
  async init() {
    try {
      const raw = localStorage.getItem('sl.settings');
      if (raw) this.settings = Object.assign(defaultAppSettings(), JSON.parse(raw));
      this.settings.defaultProject = Object.assign(defaultProjectSettings(), this.settings.defaultProject || {});
      // 디자인 변경(v2): 예전 기본 강조색이면 새 기본값으로
      if ((this.settings.designVersion || 1) < 2) {
        if (!this.settings.accentHex || normalizeHex(this.settings.accentHex) === '#6C8CFF') this.settings.accentHex = '#2B62F0';
        delete this.settings.accentDarkHex;
        this.settings.designVersion = 2;
        localStorage.setItem('sl.settings', JSON.stringify(this.settings));
      }
    } catch { /* 기본값 */ }
    await DB.open();
    await Library.load();
    await Folders.load();
    const lastId = localStorage.getItem('sl.lastProject');
    let p = lastId ? await DB.get('projects', lastId) : null;
    if (!p) {
      const all = await DB.all('projects');
      all.sort((a, b) => b.modified - a.modified);
      p = all[0] || newProject(this.settings.defaultProject);
    }
    this.setProject(p);
    Folders.rescan(false).then(() => UI.renderSearch());
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  },

  setProject(p) {
    p.settings = Object.assign(defaultProjectSettings(), p.settings || {});
    p.items = p.items || [];
    this.project = p;
    this.selection = null;
    this.undoStack = [];
    this.redoStack = [];
    localStorage.setItem('sl.lastProject', p.id);
    this.relayout(false);
  },

  saveSettings() {
    localStorage.setItem('sl.settings', JSON.stringify(this.settings));
    UI.applyTheme();
  },

  saveProject: debounce(async function () {
    try {
      App.project.modified = Date.now();
      await DB.put('projects', App.project.id, App.project);
    } catch (e) {
      App.setStatus('저장 실패: ' + e.message);
    }
  }, 400),

  setStatus(s) { this.status = s; UI.renderStatus(); },

  /* --- 실행 취소 --- */
  pushUndo() {
    this.undoStack.push(JSON.stringify(this.project));
    if (this.undoStack.length > 50) this.undoStack.shift();
    this.redoStack = [];
  },
  undo() {
    if (!this.undoStack.length) return;
    this.redoStack.push(JSON.stringify(this.project));
    this.project = JSON.parse(this.undoStack.pop());
    if (this.selection && !this.item(this.selection)) this.selection = null;
    this.relayout();
    this.setStatus('실행 취소했습니다.');
  },
  redo() {
    if (!this.redoStack.length) return;
    this.undoStack.push(JSON.stringify(this.project));
    this.project = JSON.parse(this.redoStack.pop());
    this.relayout();
    this.setStatus('다시 실행했습니다.');
  },

  /* --- 배치 --- */
  relayout(save = true) {
    LayoutEngine.run(this.project, ImageCache.grayOf);
    UI.render();
    if (save) this.saveProject();
    const missing = [...new Set(this.project.items.filter(it => it.kind === 'image' && !ImageCache.display.has(it.imageID)).map(it => it.imageID))];
    if (missing.length) {
      Promise.all(missing.map(id => ImageCache.ensure(id))).then(ok => {
        if (ok.some(Boolean)) { LayoutEngine.run(this.project, ImageCache.grayOf); UI.render(); }
      });
    }
  },

  edit(fn) {
    this.pushUndo();
    fn(this.project);
    this.relayout();
  },

  item(id) { return this.project.items.find(it => it.id === id) || null; },
  index(id) { return this.project.items.findIndex(it => it.id === id); },
  get ps() { return this.project.settings; },

  setProjectSettings(patch) {
    this.edit(p => Object.assign(p.settings, patch));
  },

  /* --- 추가 --- */
  async importFiles(files, drop) {
    const libs = [];
    const errors = [];
    UI.progress(true, '이미지를 가져오는 중…');
    try {
      for (const f of files) {
        if (!(f.type.startsWith('image/') || IMAGE_EXT.test(f.name || ''))) continue;
        try { libs.push(await Library.importBlob(f, baseName(f.name || '붙여넣은 이미지'))); } catch (e) { errors.push(`${f.name}: ${e.message}`); }
      }
    } finally { UI.progress(false); }
    if (libs.length) this.addImages(libs, drop, this.allowOverlap);
    this.refreshLibraryList();
    if (errors.length) UI.alert('일부 이미지를 가져오지 못했습니다', errors.join('\n'));
  },

  /** 사진 보관함에서 고른 이미지: entries = [{file, title}] */
  async importPhotos(entries, { place, enhance }) {
    const libs = [];
    const errors = [];
    UI.progress(true, '사진을 가져오는 중…', 0);
    try {
      for (let i = 0; i < entries.length; i++) {
        const { file, title } = entries[i];
        try { libs.push(await Library.importBlob(file, title)); } catch (e) { errors.push(`${title}: ${e.message}`); }
        UI.progress(true, null, (i + 1) / entries.length);
      }
    } finally { UI.progress(false); }
    if (libs.length && place) {
      const before = new Set(this.project.items.map(i => i.id));
      this.addImages(libs, null, false);
      if (enhance) {
        for (const it of this.project.items) if (!before.has(it.id) && it.kind === 'image') it.enhance = deepCopy(ENHANCE_PRESETS.auto);
        this.relayout();
      }
    } else if (libs.length) {
      this.setStatus(`사진 ${libs.length}장을 보관함에 저장했습니다. 검색해서 추가할 수 있습니다.`);
    }
    this.refreshLibraryList();
    if (errors.length) UI.alert('일부 사진을 가져오지 못했습니다', errors.join('\n'));
  },

  addImages(libs, drop, force) {
    if (!libs.length) return;
    this.pushUndo();
    let note = '';
    let insertAt = null;
    libs.forEach((lib, n) => {
      const pc = newImageItem(lib, this.ps);
      if (this.isFree) {
        pc.isPinned = true;
        let spot = null;
        if (n === 0 && drop) {
          const t = this.evaluateDrop(drop.page, drop.mm, null, pc.w, pc.h, { x: pc.w / 2, y: 0 }, force, false);
          if (t.kind === 'free') spot = { page: t.page, x: t.x, y: t.y, w: pc.w, h: pc.h };
        }
        this.project.items.push(pc);
        Object.assign(pc, spot || this.findFreeSpot(pc.w, pc.h, pc.id));
        if (pc.page >= pageCount(this.project)) this.project.minPages = pc.page + 1;
        note = spot ? '놓은 자리에 두었습니다.' : '빈 자리에 두었습니다.';
        return;
      }
      if (n === 0 && drop) {
        const t = this.evaluateDrop(drop.page, drop.mm, null, pc.w, pc.h, { x: pc.w / 2, y: 0 }, force, true);
        if (t.kind === 'reorder') {
          LayoutEngine.freezeAutoSplit(this.project.items, t.target);
          const at = this.index(t.target) + (t.before ? 0 : 1);
          this.project.items.splice(at, 0, pc);
          insertAt = at + 1;
          note = '순서에 끼워 넣었습니다.';
        } else if (t.kind === 'free') {
          Object.assign(pc, { page: t.page, x: t.x, y: t.y, isPinned: true });
          this.project.items.push(pc);
          note = `${t.page + 1}페이지에 고정했습니다.`;
        } else {
          this.project.items.push(pc);
          note = '놓은 자리에 공간이 없어 자동 배치 끝에 추가했습니다.';
        }
      } else if (insertAt !== null) {
        this.project.items.splice(insertAt, 0, pc);
        insertAt++;
      } else {
        this.project.items.push(pc);
      }
    });
    this.relayout();
    this.setStatus(`이미지 ${libs.length}개를 추가했습니다. ${note}`);
  },

  get isFree() { return this.ps.layoutMode === 'free'; },

  /** 빈 자리 찾기(읽는 순서: 페이지 → 단 → 위에서 아래). 없으면 새 페이지 맨 위. 반환 {page,x,y,w,h} */
  findFreeSpot(w, h, exclude) {
    const s = this.ps, p = this.project;
    const top = PS.top(s), bottom = PS.bottom(s), gap = s.itemGapMm;
    if (h > bottom - top) { w *= (bottom - top) / h; h = bottom - top; }
    const n = pageCount(p);
    for (let page = 0; page < n; page++) {
      for (let c = 0; c < PS.cols(s); c++) {
        const x = Math.min(PS.colX(s, c), PS.right(s) - w);
        const ys = [top];
        for (const it of p.items) if (it.page === page && it.id !== exclude && it.x < x + w && it.x + it.w > x) ys.push(it.y + it.h + gap);
        ys.sort((a, b) => a - b);
        for (const y of ys) {
          if (y + h > bottom + 0.01) continue;
          if (!LayoutEngine.overlaps(p, page, { x, y, w, h }, exclude, false)) return { page, x, y, w, h };
        }
      }
    }
    return { page: n, x: PS.left(s), y: top, w, h };
  },

  /** 배치 방식 전환. auto로 돌아갈 때 how: 'keep'(놓인 자리에 고정) | 'reflow'(모두 다시 자동 배치) */
  setLayoutMode(mode, how = 'keep') {
    if (mode === this.ps.layoutMode || (mode === 'auto' && !this.ps.layoutMode)) return;
    this.edit(p => {
      p.settings.layoutMode = mode;
      if (mode === 'free') {
        for (const it of p.items) { it.isPinned = true; it.autoParentID = null; }
      } else if (how === 'reflow') {
        for (const it of p.items) if (it.kind === 'image') it.isPinned = false;
      }
    });
    this.setStatus(mode === 'free'
      ? '자유 배치: 이미지를 끌어 원하는 곳에 두세요. 빈 공간이 생겨도 다시 배열하지 않습니다.'
      : how === 'reflow' ? '자동 배치로 돌아가 모두 다시 배열했습니다.' : '자동 배치로 돌아갔습니다. 놓아 둔 이미지는 그 자리에 고정됩니다.');
  },

  /** 고정 켜기/끄기(자동 배치 모드에서 의미 있음) */
  setPinned(id, on) {
    this.edit(p => {
      const it = p.items.find(i => i.id === id);
      if (!it) return;
      LayoutEngine.freezeAutoSplit(p.items, id);
      it.isPinned = on;
    });
    this.setStatus(on ? '이 자리에 고정했습니다. 자동 배치가 다시 계산돼도 움직이지 않고, 다른 이미지가 피해서 흘러갑니다.' : '고정을 풀었습니다. 자동 배치 순서대로 다시 흘러갑니다.');
  },

  addText() {
    const s = this.ps;
    const t = newTextItem(this.settings, s);
    t.h = TextRenderer.fitHeightMm(t);
    if (this.isFree) {
      Object.assign(t, this.findFreeSpot(t.w, t.h));
    } else {
      let guard = 0;
      while (LayoutEngine.overlaps(this.project, 0, t, null, true) && guard++ < 200) t.y += 5;
    }
    this.edit(p => { p.items.push(t); if (t.page >= pageCount(p)) p.minPages = t.page + 1; });
    this.selection = t.id;
    UI.render();
    this.setStatus('글상자를 추가했습니다.');
  },

  addPage() { this.edit(p => { p.minPages = pageCount(p) + 1; }); },

  removeLastPage() {
    const n = pageCount(this.project);
    if (n <= 1) return;
    if (this.project.items.some(it => it.page === n - 1)) { this.setStatus('마지막 페이지에 항목이 있어 지울 수 없습니다.'); return; }
    this.edit(p => { p.minPages = n - 1; });
  },

  /* --- 드롭 판정 --- */
  evaluateDrop(page, mm, selfID, w, h, grab, force, allowReorder) {
    const s = this.ps;
    if (s.layoutMode === 'free') allowReorder = false;
    if (allowReorder && !force) {
      const target = this.project.items.find(it => it.kind === 'image' && !it.isPinned && it.page === page && it.id !== selfID &&
        mm.x >= it.x && mm.x <= it.x + it.w && mm.y >= it.y && mm.y <= it.y + it.h);
      if (target) {
        return { kind: 'reorder', page, x: target.x, y: target.y, w: target.w, h: target.h, target: target.id, before: mm.y < target.y + target.h / 2 };
      }
    }
    let x = mm.x - grab.x, y = mm.y - grab.y;
    [x, y] = this.snap(page, x, y, w, h, selfID);
    x = clamp(x, 0, PS.pageW(s) - w);
    y = clamp(y, 0, PS.pageH(s) - h);
    const selfIsText = this.item(selfID)?.kind === 'text';
    const blocked = LayoutEngine.overlaps(this.project, page, { x, y, w, h }, selfID, force || selfIsText);
    return { kind: blocked ? 'blocked' : 'free', page, x, y, w, h };
  },

  snap(page, x, y, w, h, selfID) {
    const tol = 3, s = this.ps;
    const xs = [PS.left(s), PS.right(s) - w];
    for (let c = 0; c < PS.cols(s); c++) xs.push(PS.colX(s, c), PS.colX(s, c) + PS.colW(s) - w);
    const ys = [PS.top(s), PS.bottom(s) - h];
    for (const it of this.project.items) {
      if (it.page !== page || it.id === selfID) continue;
      xs.push(it.x, it.x + it.w - w);
      ys.push(it.y, it.y + it.h + s.itemGapMm, it.y - h - s.itemGapMm);
    }
    const nearest = (v, list) => {
      let best = v, bd = tol;
      for (const c of list) if (Math.abs(c - v) < bd) { bd = Math.abs(c - v); best = c; }
      return best;
    };
    return [nearest(x, xs), nearest(y, ys)];
  },

  applyDrop(t, itemID) {
    if (t.kind === 'reorder') {
      this.edit(p => {
        LayoutEngine.freezeAutoSplit(p.items, itemID);
        LayoutEngine.freezeAutoSplit(p.items, t.target);
        const from = p.items.findIndex(it => it.id === itemID);
        if (from < 0) return;
        const [moving] = p.items.splice(from, 1);
        moving.isPinned = false;
        let to = p.items.findIndex(it => it.id === t.target);
        if (to < 0) to = p.items.length; else if (!t.before) to++;
        p.items.splice(Math.min(to, p.items.length), 0, moving);
      });
      this.setStatus('순서를 변경했습니다.');
    } else if (t.kind === 'free') {
      this.edit(p => {
        LayoutEngine.freezeAutoSplit(p.items, itemID);
        const it = p.items.find(i => i.id === itemID);
        if (!it) return;
        Object.assign(it, { page: t.page, x: t.x, y: t.y, isPinned: true });
      });
      this.setStatus(this.isFree ? `${t.page + 1}페이지로 옮겼습니다.` : `${t.page + 1}페이지의 이 자리에 📌 고정했습니다. (속성 패널에서 고정을 풀 수 있습니다)`);
    } else if (t.kind === 'blocked') {
      this.setStatus("그 위치에는 빈 공간이 없습니다. (Shift를 누른 채 놓거나 '겹쳐도 놓기'를 켜면 겹쳐서 놓을 수 있습니다)");
    }
  },

  /* --- 항목 편집 --- */
  remove(id) {
    this.edit(p => {
      LayoutEngine.freezeAutoSplit(p.items, id);
      p.items = p.items.filter(it => it.id !== id);
    });
    if (this.selection === id) this.selection = null;
    UI.render();
  },
  unpin(id) { this.edit(p => { const it = p.items.find(i => i.id === id); if (it) it.isPinned = false; }); },
  unpinAll() { this.edit(p => { for (const it of p.items) if (it.kind === 'image') it.isPinned = false; }); this.setStatus('모든 이미지를 자동 배치로 돌렸습니다.'); },
  clearAll() { this.edit(p => { p.items = []; p.minPages = 1; }); this.selection = null; UI.render(); },

  /** 이미지 순서 목록에서 from → to(이미지 기준 인덱스) */
  moveImage(from, to) {
    this.edit(p => {
      const images = p.items.filter(it => it.kind === 'image');
      const texts = p.items.filter(it => it.kind === 'text');
      if (from < 0 || from >= images.length) return;
      LayoutEngine.freezeAutoSplit(images, images[from].id);
      const [m] = images.splice(from, 1);
      if (p.settings.layoutMode !== 'free') m.isPinned = false;
      images.splice(clamp(to, 0, images.length), 0, m);
      p.items = images.concat(texts);
    });
    this.setStatus('순서를 변경했습니다.');
  },

  resize(id, w, h, allowOverlap) {
    const it = this.item(id);
    if (!it) return false;
    const s = this.ps;
    w = clamp(w, 5, PS.pageW(s));
    h = clamp(h, 5, PS.pageH(s));
    const x = Math.min(it.x, PS.pageW(s) - w), y = Math.min(it.y, PS.pageH(s) - h);
    if (LayoutEngine.overlaps(this.project, it.page, { x, y, w, h }, id, allowOverlap || it.kind === 'text')) {
      this.setStatus("다른 항목과 겹칩니다. '겹쳐도 놓기'를 켜거나 Shift를 누르면 강제로 적용됩니다.");
      UI.render();
      return false;
    }
    this.edit(p => {
      LayoutEngine.freezeAutoSplit(p.items, id);
      const t = p.items.find(i => i.id === id);
      Object.assign(t, { x, y, w, h, isPinned: true });
      if (t.kind === 'image') t.scaleY = (h / w) / (t.crop.h / Math.max(1, t.crop.w));
    });
    this.setStatus(`크기: ${fmt1(w)} × ${fmt1(h)} mm (위치 고정)`);
    return true;
  },

  resetAspect(id) {
    const it = this.item(id);
    if (!it || it.kind !== 'image') return;
    const natural = it.crop.h / Math.max(1, it.crop.w);
    this.edit(p => {
      const t = p.items.find(i => i.id === id);
      t.scaleY = 1;
      if (t.isPinned) t.h = t.w * natural;
    });
  },

  updateItem(id, fn, recordUndo = true) {
    const it = this.item(id);
    if (!it) return;
    if (recordUndo) this.pushUndo();
    fn(it);
    this.relayout();
  },

  applyCrop(id, pieces) {
    const it = this.item(id);
    if (!it || !pieces.length) return;
    this.edit(p => {
      LayoutEngine.freezeAutoSplit(p.items, id);
      let k = p.items.findIndex(i => i.id === id);
      if (k < 0) return;
      p.items.splice(k, 1);
      for (const r of pieces) {
        const np = deepCopy(it);
        Object.assign(np, { id: uid(), crop: { ...r }, scaleY: 1, isPinned: false, autoParentID: null });
        np.h = np.w * r.h / Math.max(1, r.w);
        p.items.splice(k++, 0, np);
      }
      if (p.settings.layoutMode === 'free') {
        let y = it.y;
        for (const np of p.items.filter(i => i.groupID === it.groupID && !i.isPinned)) {
          np.isPinned = true;
          np.page = it.page; np.x = it.x; np.y = y;
          if (y + np.h > PS.bottom(p.settings) + 0.01 || LayoutEngine.overlaps(p, np.page, np, np.id, false)) Object.assign(np, this.findFreeSpot(np.w, np.h, np.id));
          if (np.page >= pageCount(p)) p.minPages = np.page + 1;
          y = np.y + np.h + p.settings.itemGapMm;
        }
      }
    });
    this.selection = null;
    UI.render();
    this.setStatus(pieces.length > 1 ? `${pieces.length}개 조각으로 분할했습니다.` : '자르기를 적용했습니다.');
  },

  restoreOriginal(id) {
    const it = this.item(id);
    const lib = it && Library.images.get(it.imageID);
    if (!lib) return;
    this.edit(p => {
      const first = p.items.findIndex(i => i.groupID === it.groupID);
      p.items = p.items.filter(i => i.groupID !== it.groupID);
      const np = deepCopy(it);
      Object.assign(np, { id: uid(), crop: { x: 0, y: 0, w: lib.w, h: lib.h }, scaleY: 1, isPinned: false, autoParentID: null });
      p.items.splice(Math.min(first < 0 ? p.items.length : first, p.items.length), 0, np);
      if (p.settings.layoutMode === 'free') {
        np.isPinned = true;
        np.h = np.w * lib.h / lib.w;
        if (LayoutEngine.overlaps(p, np.page, np, np.id, false) || np.y + np.h > PS.bottom(p.settings)) Object.assign(np, this.findFreeSpot(np.w, np.h, np.id));
        if (np.page >= pageCount(p)) p.minPages = np.page + 1;
      }
    });
    this.selection = null;
    UI.render();
    this.setStatus('원본 이미지로 복원했습니다.');
  },

  /** scope: 'piece' | 'group' | 'all' */
  applyEnhance(id, opts, scope) {
    const it = this.item(id);
    if (!it) return;
    const value = enhanceIsIdentity(opts) ? null : deepCopy(opts);
    this.edit(p => {
      for (const t of p.items) {
        if (t.kind !== 'image') continue;
        if (scope === 'all' || (scope === 'group' && t.groupID === it.groupID) || t.id === id) t.enhance = value ? deepCopy(value) : null;
      }
    });
    this.setStatus(value ? '품질 개선을 적용했습니다.' : '품질 개선을 해제했습니다.');
  },

  /* --- 검색 --- */
  async runSearch(q, src) {
    q = (q || '').trim();
    const out = [];
    if (!q) {
      if (src.library) for (const m of Library.list()) out.push({ kind: 'library', title: m.title, sub: `보관함 · ${m.w}×${m.h}`, libId: m.id });
      this.results = out;
      this.resultSel.clear();
      UI.renderSearch();
      this.setStatus(src.library ? `보관함 이미지 ${out.length}개` : '검색어를 입력하세요.');
      return;
    }
    if (src.library) for (const m of Library.search(q)) out.push({ kind: 'library', title: m.title, sub: `보관함 · ${m.w}×${m.h}`, libId: m.id });
    if (src.folders) {
      if (Folders.list.some(f => f.kind === 'handle' && !f.granted)) await Folders.rescan(true);
      for (const e of Folders.search(q)) out.push({ kind: 'folder', title: e.name, sub: e.path, entry: e });
    }
    this.results = out;
    this.resultSel.clear();
    UI.renderSearch();
    if (src.web) {
      if (!this.settings.kakaoRestKey) {
        this.setStatus('카카오 이미지 검색을 쓰려면 설정 > 검색에서 REST API 키를 입력하세요.');
      } else {
        try {
          UI.progress(true, '카카오 이미지 검색 중…');
          const web = await WebSearch.kakao(q, this.settings.kakaoRestKey);
          this.results = out.concat(web);
          UI.renderSearch();
        } catch (e) {
          this.setStatus(e.message);
        } finally { UI.progress(false); }
      }
    }
    this.setStatus(`검색 결과 ${this.results.length}개`);
  },

  async resolveResult(r) {
    if (r.kind === 'library') return Library.images.get(r.libId);
    if (r.kind === 'folder') {
      const f = await Folders.fileOf(r.entry);
      return Library.importBlob(f, r.title);
    }
    const { blob, thumbOnly } = await WebSearch.download(r.url, r.thumb, this.settings.corsProxy);
    if (thumbOnly) this.setStatus('원본을 받을 수 없어 미리보기 크기 이미지를 사용했습니다(해상도 낮음).');
    return Library.importBlob(blob, r.title);
  },

  async addResults(rs, drop) {
    const libs = [];
    const errors = [];
    UI.progress(true, '이미지를 준비하는 중…');
    try {
      for (const r of rs) {
        try { const m = await this.resolveResult(r); if (m) libs.push(m); } catch (e) { errors.push(e.message); }
      }
    } finally { UI.progress(false); }
    if (libs.length) this.addImages(libs, drop, this.allowOverlap);
    if (errors.length) UI.alert('추가하지 못한 이미지', [...new Set(errors)].join('\n'));
  },

  /** 검색어가 비어 있으면(보관함 전체 보기) 목록 새로 고침 */
  refreshLibraryList() {
    const q = $('#q');
    if (q && !q.value.trim()) {
      const keep = this.status;
      this.runSearch('', UI.src).then(() => this.setStatus(keep));
    }
  },

  /* --- 출력 --- */
  /** 출력 설정(마지막 선택 기억) */
  exportOpts() {
    const d = { format: 'A3', merge: true, marginMm: 10, vAlign: 'top', textScale: 'fit' };
    try { return Object.assign(d, JSON.parse(localStorage.getItem('sl.exportOpts') || '{}')); } catch { return d; }
  },
  saveExportOpts(o) { localStorage.setItem('sl.exportOpts', JSON.stringify(o)); },

  /** 출력할 문서: A3는 현재 배치 그대로, A4는 한 장에 하나씩 다시 배치한 가상 문서 */
  exportProject(o) {
    return o.format === 'A4' ? SheetLayout.a4(this.project, o) : this.project;
  },

  async export(kind, o = this.exportOpts()) {
    if (this.busy) return;
    if (!this.project.items.length) { UI.alert('출력', '배치된 항목이 없습니다.'); return; }
    this.busy = true;
    const label = `${o.format === 'A4' ? 'A4 낱장 ' : ''}${kind === 'pdf' ? 'PDF' : 'HWPX'}`;
    UI.progress(true, `${label} 만드는 중…`, 0);
    try {
      await Promise.all([...new Set(this.project.items.filter(i => i.kind === 'image').map(i => i.imageID))].map(id => ImageCache.ensure(id)));
      const prog = f => UI.progress(true, null, f);
      const doc = this.exportProject(o);
      const blob = kind === 'pdf' ? await PdfExporter.export(doc, prog) : await HwpxExporter.export(doc, prog);
      const name = `${fileSafe(this.project.name)}${o.format === 'A4' ? '_A4' : ''}.${kind === 'pdf' ? 'pdf' : 'hwpx'}`;
      UI.progress(false);
      UI.offerFile(blob, name);
      this.setStatus(`${name} 준비 완료 (${pageCount(doc)}쪽, ${fmtSize(blob.size)})`);
    } catch (e) {
      console.error(e);
      UI.progress(false);
      UI.alert('출력 실패', e.message || String(e));
    } finally {
      this.busy = false;
    }
  },

  /* --- 문서 관리 --- */
  async listProjects() {
    const all = await DB.all('projects');
    return all.sort((a, b) => b.modified - a.modified);
  },
  async newDocument() {
    await DB.put('projects', this.project.id, this.project);
    const p = newProject(this.settings.defaultProject);
    await DB.put('projects', p.id, p);
    this.setProject(p);
    this.setStatus('새 문서를 만들었습니다.');
  },
  async openDocument(id) {
    await DB.put('projects', this.project.id, this.project);
    const p = await DB.get('projects', id);
    if (p) this.setProject(p);
  },
  async deleteDocument(id) {
    await DB.del('projects', id);
    if (id === this.project.id) {
      const rest = await this.listProjects();
      this.setProject(rest[0] || newProject(this.settings.defaultProject));
    }
  },
  renameDocument(name) {
    this.project.name = name.trim() || '새 콘티';
    this.saveProject();
    UI.render();
  },

  /* --- 백업(.slbackup = ZIP: project.json + library.json + images/*) --- */
  async exportBackup(all) {
    UI.progress(true, '백업 파일 만드는 중…');
    try {
      const projects = all ? await this.listProjects() : [this.project];
      const ids = new Set();
      for (const p of projects) for (const it of p.items) if (it.kind === 'image') ids.add(it.imageID);
      if (all) for (const id of Library.images.keys()) ids.add(id);
      const zip = new ZipWriter();
      zip.add('scorelayout-backup.json', JSON.stringify({ version: 1, created: Date.now() }));
      zip.add('projects.json', JSON.stringify(projects));
      const metas = [];
      for (const id of ids) {
        const m = Library.images.get(id);
        const b = await Library.blob(id);
        if (!m || !b) continue;
        metas.push(m);
        zip.add(`images/${id}`, new Uint8Array(await b.arrayBuffer()));
      }
      zip.add('library.json', JSON.stringify(metas));
      UI.progress(false);
      const name = all ? `악보배치_전체백업_${new Date().toISOString().slice(0, 10)}.slbackup` : `${fileSafe(this.project.name)}.slbackup`;
      UI.offerFile(zip.finish('application/zip'), name);
    } catch (e) {
      UI.progress(false);
      UI.alert('백업 실패', e.message);
    }
  },

  async importBackup(file) {
    UI.progress(true, '백업 불러오는 중…');
    try {
      const files = await readZip(file);
      if (!files.has('projects.json')) throw new Error('악보 배치 백업 파일이 아닙니다.');
      const metas = JSON.parse(textDec.decode(files.get('library.json') || textEnc.encode('[]')));
      for (const m of metas) {
        const data = files.get(`images/${m.id}`);
        if (!data || Library.images.has(m.id)) continue;
        await DB.put('blobs', m.id, new Blob([data], { type: m.type || 'image/jpeg' }));
        await DB.put('images', m.id, m);
        Library.images.set(m.id, m);
      }
      const projects = JSON.parse(textDec.decode(files.get('projects.json')));
      let last = null;
      for (const p of projects) {
        const exists = await DB.get('projects', p.id);
        if (exists) { p.id = uid(); p.name += ' (가져옴)'; }
        await DB.put('projects', p.id, p);
        last = p;
      }
      UI.progress(false);
      if (last) this.setProject(last);
      this.setStatus(`백업에서 문서 ${projects.length}개, 이미지 ${metas.length}개를 불러왔습니다.`);
    } catch (e) {
      UI.progress(false);
      UI.alert('백업 불러오기 실패', e.message);
    }
  },
};
