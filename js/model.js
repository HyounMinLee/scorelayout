'use strict';
/* ===== 모델 · 배치 엔진 (Windows/iPad 버전과 같은 규칙) ===== */

const DEFAULT_FONTS = [
  '맑은 고딕', '나눔고딕', '나눔명조', '나눔바른고딕', '함초롬바탕', '함초롬돋움', '바탕', '돋움', '굴림',
  'Apple SD Gothic Neo', 'Noto Sans KR', 'Noto Serif KR', 'Pretendard', 'Arial', 'Times New Roman',
];

function defaultProjectSettings() {
  return {
    landscape: false, marginMm: 10, columns: 2, columnGapMm: 6, itemGapMm: 3,
    autoSplit: true, minSplitHeightMm: 30, maxExportDpi: 400, hwpxTextAsImage: false,
    layoutMode: 'auto',
  };
}

function defaultAppSettings() {
  return {
    theme: 'system', accentHex: '#2B62F0', designVersion: 2,
    kakaoRestKey: '', corsProxy: '',
    defaultFont: '맑은 고딕', defaultFontSize: 16, defaultLineSpacing: 1.3, defaultBold: false,
    defaultShowBorder: true, defaultWhiteBackground: true,
    defaultProject: defaultProjectSettings(),
    customFonts: [],
  };
}

const ENHANCE_NONE = {
  grayscale: false, autoLevels: false, brightness: 0, contrast: 0, whitenBackground: 0,
  sharpen: 0, binarize: false, binarizeThreshold: 0, despeckle: false, upscale2x: false,
};
const ENHANCE_PRESETS = {
  none: { ...ENHANCE_NONE },
  auto: { ...ENHANCE_NONE, grayscale: true, autoLevels: true, whitenBackground: 30, sharpen: 40 },
  sharp: { ...ENHANCE_NONE, grayscale: true, autoLevels: true, contrast: 20, whitenBackground: 40, sharpen: 100 },
  printBW: { ...ENHANCE_NONE, grayscale: true, autoLevels: true, whitenBackground: 30, sharpen: 60, binarize: true, despeckle: true, upscale2x: true },
};
function enhanceIsIdentity(o) {
  return !o || (!o.grayscale && !o.autoLevels && !o.brightness && !o.contrast && !o.whitenBackground &&
    !o.sharpen && !o.binarize && !o.despeckle && !o.upscale2x);
}
function enhanceKey(o) {
  if (enhanceIsIdentity(o)) return '-';
  return [o.grayscale, o.autoLevels, o.brightness, o.contrast, o.whitenBackground, o.sharpen,
    o.binarize, o.binarizeThreshold, o.despeckle, o.upscale2x].map(v => (v === true ? 1 : v === false ? 0 : v)).join('|');
}

/* --- 용지/단 계산 --- */
const PS = {
  /** 용지 세로 방향 크기(mm). 편집 화면은 A3, 'A4 낱장' 출력은 paper:'A4' */
  paperSize: s => (s.paper === 'A4' ? [210, 297] : [297, 420]),
  pageW: s => PS.paperSize(s)[s.landscape ? 1 : 0],
  pageH: s => PS.paperSize(s)[s.landscape ? 0 : 1],
  left: s => s.marginMm,
  top: s => s.marginMm,
  right: s => PS.pageW(s) - s.marginMm,
  bottom: s => PS.pageH(s) - s.marginMm,
  cols: s => Math.max(1, s.columns | 0),
  colW: s => (PS.right(s) - PS.left(s) - s.columnGapMm * (PS.cols(s) - 1)) / PS.cols(s),
  colX: (s, c) => PS.left(s) + c * (PS.colW(s) + s.columnGapMm),
};

function newProject(settings) {
  return { id: uid(), name: '새 콘티', settings: deepCopy(settings || defaultProjectSettings()), items: [], minPages: 1, modified: Date.now() };
}

function pageCount(p) {
  let mx = 0;
  for (const it of p.items) mx = Math.max(mx, it.page);
  return Math.max(Math.max(1, p.minPages || 1), mx + 1);
}

const aspectHW = it => (it.crop.h / Math.max(1, it.crop.w)) * (it.scaleY > 0 ? it.scaleY : 1);

function newImageItem(lib, s) {
  const w = PS.colW(s);
  return {
    id: uid(), kind: 'image', page: 0, x: PS.left(s), y: PS.top(s), w, h: w * lib.h / Math.max(1, lib.w),
    isPinned: false, imageID: lib.id, title: lib.title, crop: { x: 0, y: 0, w: lib.w, h: lib.h },
    groupID: uid(), autoParentID: null, scaleY: 1, keepAspect: true, enhance: null, pieceNo: 1, pieceCount: 1,
  };
}

function newTextItem(app, s) {
  const t = {
    id: uid(), kind: 'text', page: 0, x: PS.left(s), y: PS.top(s), w: PS.colW(s), h: 40, isPinned: true,
    text: '콘티\n1. \n2. \n3. \n4. ', fontName: app.defaultFont, fontSize: app.defaultFontSize, bold: app.defaultBold,
    lineSpacing: app.defaultLineSpacing, showBorder: app.defaultShowBorder, whiteBackground: app.defaultWhiteBackground,
    textColorHex: '#000000',
  };
  TextStyle.apply(t, Object.assign({}, TEXT_STYLE_DEFAULT,
    app.defaultShowBorder === false ? { borderStyle: 'none' } : {},
    app.defaultWhiteBackground === false ? { bgHex: '' } : {},
    app.defaultTextStyle || {}));
  return t;
}

function itemDisplayName(it) {
  if (it.kind === 'image') {
    let s = `p${it.page + 1} · ${it.title}`;
    if (it.pieceCount > 1) s += ` [${it.pieceNo}/${it.pieceCount}]`;
    if (it.autoParentID) s += ' (자동분할)';
    if (it.isPinned && !(typeof App !== 'undefined' && App.isFree)) s += ' 📌';
    return s;
  }
  return `p${it.page + 1} · 글상자: ${(it.text || '').split('\n')[0]}`;
}

function cloneWithCrop(it, y, h) {
  const c = deepCopy(it);
  c.id = uid();
  c.crop = { x: it.crop.x, y, w: it.crop.w, h };
  c.isPinned = false;
  return c;
}

/* --- 명암 분석(분할 위치 찾기) --- */
class GrayInfo {
  constructor(pixels, width, height, scale) {
    this.px = pixels; this.width = width; this.height = height; this.scale = scale;
  }
  static fromCanvas(src, origW) {
    const maxSide = 1600;
    const k = Math.min(1, maxSide / Math.max(src.width, src.height));
    const w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k));
    const c = makeCanvas(w, h);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.drawImage(src, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    const px = new Uint8Array(w * h);
    for (let i = 0, j = 0; j < px.length; i += 4, j++) px[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
    return new GrayInfo(px, w, h, origW / w);
  }
  countInkRow(gy, gx0, gx1) {
    let c = 0;
    const off = gy * this.width;
    for (let x = gx0; x < gx1; x++) if (this.px[off + x] < 150) c++;
    return c;
  }
  countInkCol(gx, gy0, gy1) {
    let c = 0;
    for (let y = gy0; y < gy1; y++) if (this.px[y * this.width + gx] < 150) c++;
    return c;
  }
  grayCols(fx0, fx1) {
    const gx0 = clamp(Math.floor(fx0 / this.scale), 0, this.width - 1);
    const gx1 = clamp(Math.ceil(fx1 / this.scale), gx0 + 1, this.width);
    return [gx0, gx1];
  }
  isBlankRow(gy, gx0, gx1) {
    const allowed = Math.max(1, Math.floor((gx1 - gx0) * 0.003));
    return this.countInkRow(gy, gx0, gx1) <= allowed;
  }
  /** [fy0, fy1]에서 빈 가로 띠 중 prefer에 가장 가까운 띠 중앙(원본 Y). 없으면 -1 */
  findBlankRow(fy0, fy1, fx0, fx1, prefer, minBand = 2) {
    const [gx0, gx1] = this.grayCols(fx0, fx1);
    const gy0 = clamp(Math.ceil(fy0 / this.scale), 0, this.height - 1);
    const gy1 = clamp(Math.floor(fy1 / this.scale), 0, this.height - 1);
    if (gy1 <= gy0) return -1;
    const pref = prefer / this.scale;
    let best = -1, bestDist = Infinity, bandStart = -1;
    for (let gy = gy0; gy <= gy1 + 1; gy++) {
      const blank = gy <= gy1 && this.isBlankRow(gy, gx0, gx1);
      if (blank && bandStart < 0) bandStart = gy;
      else if (!blank && bandStart >= 0) {
        const bandEnd = gy - 1;
        if (bandEnd - bandStart + 1 >= minBand) {
          const center = (bandStart + bandEnd) / 2;
          const d = Math.abs(center - pref);
          if (d < bestDist) { bestDist = d; best = Math.round(center); }
        }
        bandStart = -1;
      }
    }
    return best < 0 ? -1 : Math.round(best * this.scale);
  }
  findMinInkRow(fy0, fy1, fx0, fx1) {
    const [gx0, gx1] = this.grayCols(fx0, fx1);
    const gy0 = clamp(Math.ceil(fy0 / this.scale), 0, this.height - 1);
    const gy1 = clamp(Math.floor(fy1 / this.scale), 0, this.height - 1);
    let best = gy1, bestCount = Infinity;
    for (let gy = gy1; gy >= gy0; gy--) {
      const c = this.countInkRow(gy, gx0, gx1);
      if (c < bestCount) { bestCount = c; best = gy; }
    }
    return Math.round(best * this.scale);
  }
  /** 자르기 영역 안 잉크 외곽(원본 픽셀) */
  inkBounds(crop) {
    const [gx0, gx1] = this.grayCols(crop.x, crop.x + crop.w);
    const gy0 = clamp(Math.floor(crop.y / this.scale), 0, this.height - 1);
    const gy1 = clamp(Math.ceil((crop.y + crop.h) / this.scale), gy0 + 1, this.height);
    let top = -1, bottom = -1, left = -1, right = -1;
    for (let y = gy0; y < gy1; y++) if (!this.isBlankRow(y, gx0, gx1)) { top = y; break; }
    if (top < 0) return null;
    for (let y = gy1 - 1; y >= gy0; y--) if (!this.isBlankRow(y, gx0, gx1)) { bottom = y; break; }
    const allowedCol = Math.max(1, Math.floor((gy1 - gy0) * 0.003));
    for (let x = gx0; x < gx1; x++) if (this.countInkCol(x, gy0, gy1) > allowedCol) { left = x; break; }
    for (let x = gx1 - 1; x >= gx0; x--) if (this.countInkCol(x, gy0, gy1) > allowedCol) { right = x; break; }
    if (left < 0 || right < left) { left = gx0; right = gx1 - 1; }
    let fx = Math.max(Math.floor(left * this.scale), crop.x);
    let fy = Math.max(Math.floor(top * this.scale), crop.y);
    const fr = Math.min(Math.ceil((right + 1) * this.scale), crop.x + crop.w);
    const fb = Math.min(Math.ceil((bottom + 1) * this.scale), crop.y + crop.h);
    if (fr - fx < 2 || fb - fy < 2) return null;
    return { x: fx, y: fy, w: fr - fx, h: fb - fy };
  }
}

/* --- 단 흐름 자동 배치 --- */
const LayoutEngine = {
  eps: 0.01,
  minPiecePx: 20,

  /** grayOf(imageID) → GrayInfo | null */
  run(project, grayOf) {
    const s = project.settings;
    const eps = this.eps;
    // 자유 배치: 자동으로 다시 흘려 배치하지 않음(모든 항목이 놓인 자리 그대로)
    if (s.layoutMode === 'free') { this.renumberPieces(project.items); return; }
    this.mergeAutoSplits(project.items);
    const items = project.items;
    const obstacles = items.filter(o => o.isPinned);
    const top = PS.top(s), bottom = PS.bottom(s), gap = s.itemGapMm, cols = PS.cols(s), colW = PS.colW(s);
    const hOverlap = (o, x, w) => o.x < x + w - eps && o.x + o.w > x + eps;
    const place = (pc, page, x, y, w, h) => { pc.page = page; pc.x = x; pc.y = y; pc.w = w; pc.h = h; };

    let page = 0, col = 0, y = top;
    for (let i = 0; i < items.length; i++) {
      const pc = items[i];
      if (pc.kind !== 'image' || pc.isPinned || pc.crop.w <= 0 || pc.crop.h <= 0) continue;
      let guard = 0;
      for (;;) {
        const x = PS.colX(s, col), w = colW;
        let h = w * aspectHW(pc);
        if (++guard > 2000) { place(pc, page, x, y, w, Math.min(h, bottom - y)); break; }

        let inside = null;
        for (const o of obstacles) {
          if (o.page === page && hOverlap(o, x, w) && o.y - eps <= y && o.y + o.h > y + eps) {
            if (!inside || o.y + o.h > inside.y + inside.h) inside = o;
          }
        }
        if (inside) { y = inside.y + inside.h + gap; continue; }

        let next = null;
        for (const o of obstacles) {
          if (o.page === page && hOverlap(o, x, w) && o.y >= y - eps && (!next || o.y < next.y)) next = o;
        }
        const limit = next ? Math.min(bottom, next.y - gap) : bottom;
        const avail = limit - y;
        const fullColumn = y <= top + eps && !next;

        if (avail > eps && h <= avail + eps) {
          place(pc, page, x, y, w, h);
          y += h + gap;
          break;
        }

        if (s.autoSplit && avail >= s.minSplitHeightMm) {
          const splitPx = this.findSplit(pc, avail / h, fullColumn, grayOf);
          if (splitPx > 0) {
            if (!pc.autoParentID) pc.autoParentID = uid();
            const rest = cloneWithCrop(pc, pc.crop.y + splitPx, pc.crop.h - splitPx);
            pc.crop.h = splitPx;
            h = w * aspectHW(pc);
            place(pc, page, x, y, w, h);
            items.splice(i + 1, 0, rest);
            y += h + gap;
            break;
          }
        }

        if (fullColumn) {
          const fh = Math.max(1, avail);
          place(pc, page, x, y, fh / aspectHW(pc), fh);
          y += fh + gap;
          break;
        }

        if (next) { y = next.y + next.h + gap; continue; }

        col++;
        if (col >= cols) { col = 0; page++; }
        y = top;
      }
    }
    this.renumberPieces(items);
  },

  findSplit(pc, f, force, grayOf) {
    const g = pc.imageID ? grayOf(pc.imageID) : null;
    if (!g) return -1;
    const frac = clamp(f, 0, 1);
    let hi = pc.crop.y + Math.floor(pc.crop.h * frac);
    let lo = pc.crop.y + Math.floor(pc.crop.h * frac * 0.4);
    hi = Math.min(hi, pc.crop.y + pc.crop.h - this.minPiecePx);
    lo = Math.max(lo, pc.crop.y + this.minPiecePx);
    if (hi <= lo) return -1;
    let row = g.findBlankRow(lo, hi, pc.crop.x, pc.crop.x + pc.crop.w, hi);
    if (row < 0 && force) row = g.findMinInkRow(lo, hi, pc.crop.x, pc.crop.x + pc.crop.w);
    if (row < 0) return -1;
    row = Math.min(row, hi);
    const off = row - pc.crop.y;
    return off >= this.minPiecePx && pc.crop.h - off >= this.minPiecePx ? off : -1;
  },

  /** 같은 autoParentID 연속 조각을 다시 하나로 */
  mergeAutoSplits(items) {
    const groups = new Map();
    for (const it of items) {
      if (it.kind === 'image' && it.autoParentID && !it.isPinned) {
        if (!groups.has(it.autoParentID)) groups.set(it.autoParentID, []);
        groups.get(it.autoParentID).push(it);
      }
    }
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      const ordered = [...group].sort((a, b) => a.crop.y - b.crop.y);
      let contiguous = true;
      for (let k = 1; k < ordered.length; k++) {
        const a = ordered[k - 1], b = ordered[k];
        if (b.crop.y !== a.crop.y + a.crop.h || b.crop.x !== ordered[0].crop.x || b.crop.w !== ordered[0].crop.w) contiguous = false;
      }
      if (!contiguous) continue;
      const ids = new Set(group.map(g => g.id));
      const keeperIndex = items.findIndex(it => ids.has(it.id));
      if (keeperIndex < 0) continue;
      const keeper = items[keeperIndex];
      const last = ordered[ordered.length - 1];
      keeper.crop.y = ordered[0].crop.y;
      keeper.crop.h = last.crop.y + last.crop.h - ordered[0].crop.y;
      for (let k = items.length - 1; k >= 0; k--) if (ids.has(items[k].id) && items[k] !== keeper) items.splice(k, 1);
    }
    const counts = new Map();
    for (const it of items) if (it.autoParentID) counts.set(it.autoParentID, (counts.get(it.autoParentID) || 0) + 1);
    for (const it of items) if (it.autoParentID && (counts.get(it.autoParentID) || 0) < 2) it.autoParentID = null;
  },

  freezeAutoSplit(items, id) {
    const p = items.find(it => it.id === id)?.autoParentID;
    if (!p) return;
    for (const it of items) if (it.autoParentID === p) it.autoParentID = null;
  },

  renumberPieces(items) {
    const groups = new Map();
    for (const it of items) {
      if (it.kind !== 'image') continue;
      if (!groups.has(it.groupID)) groups.set(it.groupID, []);
      groups.get(it.groupID).push(it);
    }
    for (const g of groups.values()) {
      g.sort((a, b) => a.crop.y - b.crop.y);
      g.forEach((it, n) => { it.pieceNo = n + 1; it.pieceCount = g.length; });
    }
  },

  overlaps(project, page, r, excludeID, pinnedOnly) {
    const tol = 0.2;
    const x0 = r.x + tol, y0 = r.y + tol, x1 = r.x + r.w - tol, y1 = r.y + r.h - tol;
    for (const it of project.items) {
      if (it.id === excludeID || it.page !== page) continue;
      if (pinnedOnly && !it.isPinned) continue;
      if (it.x < x1 && it.x + it.w > x0 && it.y < y1 && it.y + it.h > y0) return true;
    }
    return false;
  },
};

/* --- 글상자 그리기(화면·PDF·HWPX 공용) --- */
/* --- 글상자 모양 --- */
const TEXT_STYLE_DEFAULT = {
  borderStyle: 'solid', borderWidthMm: 0.35, borderColorHex: '#000000', radiusMm: 0, bgHex: '#FFFFFF', padMm: 1.5,
  align: 'left', vAlign: 'top', titleMode: 'none', titleScale: 1.25, titleColorHex: '#111111',
};
const TEXT_PRESETS = {
  basic: { label: '기본', style: { ...TEXT_STYLE_DEFAULT } },
  clean: { label: '깔끔', style: { ...TEXT_STYLE_DEFAULT, borderStyle: 'none', bgHex: '', padMm: 1 } },
  card: { label: '둥근 카드', style: { ...TEXT_STYLE_DEFAULT, borderStyle: 'none', bgHex: '#F1F1EE', radiusMm: 3, padMm: 3, titleMode: 'bold' } },
  rule: { label: '제목 구분선', style: { ...TEXT_STYLE_DEFAULT, borderWidthMm: 0.5, borderColorHex: '#222222', radiusMm: 2, padMm: 2.5, titleMode: 'rule', titleScale: 1.3, titleColorHex: '#222222' } },
  band: { label: '제목 띠', style: { ...TEXT_STYLE_DEFAULT, borderWidthMm: 0.5, borderColorHex: '#222222', radiusMm: 2, padMm: 2.5, titleMode: 'band', titleScale: 1.2, titleColorHex: '#222222' } },
  dashed: { label: '점선 메모', style: { ...TEXT_STYLE_DEFAULT, borderStyle: 'dashed', borderWidthMm: 0.4, borderColorHex: '#555555', radiusMm: 2, padMm: 2.5 } },
};
const TEXT_STYLE_KEYS = Object.keys(TEXT_STYLE_DEFAULT);

const TextStyle = {
  /** 예전 글상자(showBorder/whiteBackground만 있음)도 읽을 수 있게 기본값을 채운 모양 */
  of(t) {
    const st = { ...TEXT_STYLE_DEFAULT };
    if (t.showBorder === false) st.borderStyle = 'none';
    if (t.whiteBackground === false) st.bgHex = '';
    for (const k of TEXT_STYLE_KEYS) if (t[k] !== undefined && t[k] !== null) st[k] = t[k];
    st.borderWidthMm = clamp(+st.borderWidthMm || 0, 0, 5);
    st.radiusMm = clamp(+st.radiusMm || 0, 0, 50);
    st.padMm = clamp(+st.padMm || 0, 0, 30);
    st.titleScale = clamp(+st.titleScale || 1, 0.8, 3);
    return st;
  },
  apply(t, style) {
    for (const k of TEXT_STYLE_KEYS) if (style[k] !== undefined) t[k] = style[k];
    t.showBorder = (t.borderStyle || 'solid') !== 'none';
    t.whiteBackground = !!t.bgHex;
  },
  pick(t) { const st = this.of(t); const o = {}; for (const k of TEXT_STYLE_KEYS) o[k] = st[k]; return o; },
  presetOf(t) {
    const cur = JSON.stringify(this.pick(t));
    for (const [k, p] of Object.entries(TEXT_PRESETS)) if (JSON.stringify(this.pick({ ...p.style })) === cur) return k;
    return null;
  },
  /** HWPX 글상자로 그대로 옮길 수 없는 모양(제목 띠·구분선)이면 그림으로 넣는다 */
  needsImage(t) { const m = this.of(t).titleMode; return m === 'band' || m === 'rule'; },
  /** 밝은 색이면 어두운 글자, 어두운 색이면 흰 글자 */
  onColor(hex) { const { r, g, b } = hexToRgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#111111' : '#FFFFFF'; },
};

/* --- 글상자 그리기(화면·PDF·HWPX 공용) --- */
const TextRenderer = {
  ptToMm: 25.4 / 72,
  fontCss(t, unitsPerMm, scale = 1, bold = t.bold) {
    const px = t.fontSize * scale * this.ptToMm * unitsPerMm;
    return `${bold ? 'bold ' : ''}${px}px "${t.fontName}", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
  },
  /** 줄바꿈 계산(글자 단위 줄바꿈, 공백 단위 우선) */
  wrap(ctx, text, maxW) {
    const out = [];
    for (const para of (text || '').replace(/\r\n/g, '\n').split('\n')) {
      let line = '';
      for (const ch of para) {
        const cand = line + ch;
        if (line && ctx.measureText(cand).width > maxW) {
          const sp = line.lastIndexOf(' ');
          if (ch !== ' ' && sp > 0) { out.push(line.slice(0, sp)); line = line.slice(sp + 1) + ch; }
          else { out.push(line); line = ch === ' ' ? '' : ch; }
        } else {
          line = cand;
        }
      }
      out.push(line);
    }
    return out;
  },
  /** 제목 줄과 본문 줄을 나눠 배치 정보 계산 (단위: unitsPerMm) */
  layout(ctx, t, u) {
    const st = TextStyle.of(t);
    const W = t.w * u, H = t.h * u;
    const pad = st.padMm * u;
    const innerW = Math.max(1, W - pad * 2);
    const bodyPx = t.fontSize * this.ptToMm * u;
    const bodyLH = bodyPx * t.lineSpacing;
    const raw = (t.text || '').replace(/\r\n/g, '\n');
    let titleText = null, bodyText = raw;
    if (st.titleMode !== 'none') {
      const i = raw.indexOf('\n');
      titleText = i < 0 ? raw : raw.slice(0, i);
      bodyText = i < 0 ? '' : raw.slice(i + 1);
    }
    let title = null;
    if (titleText !== null) {
      const px = bodyPx * st.titleScale;
      ctx.font = this.fontCss(t, u, st.titleScale, true);
      const lines = this.wrap(ctx, titleText, innerW);
      const lh = px * Math.max(1.15, Math.min(t.lineSpacing, 1.4));
      title = { lines, px, lh, h: lines.length * lh };
    }
    ctx.font = this.fontCss(t, u);
    const body = bodyText === '' && title ? [] : this.wrap(ctx, bodyText, innerW);
    const gap = title ? (st.titleMode === 'band' ? pad * 0.9 + 0.8 * u : st.titleMode === 'rule' ? 2.4 * u : 0.8 * u) : 0;
    const bandH = title && st.titleMode === 'band' ? title.h + pad * 1.4 : 0;
    return { st, W, H, pad, innerW, bodyPx, bodyLH, title, body, gap, bandH };
  },
  roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  },
  /** ctx 좌표계: 항목 왼쪽 위 = (0,0), 단위 = unitsPerMm */
  draw(ctx, t, u) {
    const L = this.layout(ctx, t, u);
    const { st, W, H, pad, innerW, bodyPx, bodyLH, title, body, gap, bandH } = L;
    const bw = st.borderStyle === 'none' ? 0 : Math.max(st.borderWidthMm * u, 0.5);
    const r = st.radiusMm * u;
    ctx.save();
    this.roundRect(ctx, 0, 0, W, H, r);
    if (st.bgHex) { ctx.fillStyle = normalizeHex(st.bgHex); ctx.fill(); }
    ctx.clip();
    if (bandH) {
      ctx.fillStyle = normalizeHex(st.titleColorHex);
      ctx.fillRect(0, 0, W, bandH);
    }
    const xFor = () => (st.align === 'center' ? W / 2 : st.align === 'right' ? W - pad : pad);
    ctx.textAlign = st.align === 'center' ? 'center' : st.align === 'right' ? 'right' : 'left';
    ctx.textBaseline = 'top';
    // 세로 정렬: 띠가 있으면 본문 영역 기준, 없으면 제목+본문 전체 기준
    const bodyH = body.length * bodyLH;
    let y;
    if (bandH) {
      y = (bandH - title.h) / 2;
      ctx.font = this.fontCss(t, u, st.titleScale, true);
      ctx.fillStyle = TextStyle.onColor(st.titleColorHex);
      for (const l of title.lines) { ctx.fillText(l, xFor(), y + (title.lh - title.px) / 2); y += title.lh; }
      const top = bandH + pad * 0.9, avail = H - top - pad;
      y = top + (st.vAlign === 'middle' ? Math.max(0, (avail - bodyH) / 2) : st.vAlign === 'bottom' ? Math.max(0, avail - bodyH) : 0);
    } else {
      const total = (title ? title.h + gap : 0) + bodyH;
      const avail = H - pad * 2;
      y = pad + (st.vAlign === 'middle' ? Math.max(0, (avail - total) / 2) : st.vAlign === 'bottom' ? Math.max(0, avail - total) : 0);
      if (title) {
        ctx.font = this.fontCss(t, u, st.titleScale, true);
        ctx.fillStyle = normalizeHex(st.titleMode === 'rule' || st.titleMode === 'bold' ? st.titleColorHex : t.textColorHex);
        for (const l of title.lines) { ctx.fillText(l, xFor(), y + (title.lh - title.px) / 2); y += title.lh; }
        if (st.titleMode === 'rule') {
          ctx.fillStyle = normalizeHex(st.titleColorHex);
          const lw = Math.max(0.35 * u, 1);
          ctx.fillRect(pad, y + gap / 2 - lw / 2, innerW, lw);
        }
        y += gap;
      }
    }
    ctx.font = this.fontCss(t, u);
    ctx.fillStyle = normalizeHex(t.textColorHex);
    for (const l of body) { ctx.fillText(l, xFor(), y + (bodyLH - bodyPx) / 2); y += bodyLH; }
    ctx.restore();
    if (bw > 0) {
      ctx.save();
      ctx.strokeStyle = normalizeHex(st.borderColorHex);
      ctx.lineWidth = bw;
      if (st.borderStyle === 'dashed') ctx.setLineDash([2.2 * u, 1.3 * u]);
      if (st.borderStyle === 'dotted') { ctx.setLineDash([0.001, bw * 2.2]); ctx.lineCap = 'round'; }
      this.roundRect(ctx, bw / 2, bw / 2, W - bw, H - bw, Math.max(0, r - bw / 2));
      ctx.stroke();
      ctx.restore();
    }
  },
  fitHeightMm(t) {
    const c = makeCanvas(4, 4).getContext('2d');
    const u = 10;
    const L = this.layout(c, { ...t, h: 1000 }, u);
    const titleH = L.title ? (L.bandH ? L.bandH + L.pad * 0.9 : L.title.h + L.gap) : 0;
    const content = titleH + L.body.length * L.bodyLH + (L.bandH ? L.pad : L.pad * 2);
    return Math.max(8, Math.ceil((content / u + 0.5) * 10) / 10);
  },
  toCanvas(t, unitsPerMm) {
    const c = makeCanvas(t.w * unitsPerMm, t.h * unitsPerMm);
    this.draw(c.getContext('2d'), t, unitsPerMm);
    return c;
  },
};


/* --- 'A4 낱장' 출력: 글상자·이미지를 한 장에 하나씩 --- */
const SheetLayout = {
  /** A3 배치의 읽는 순서(페이지 → 단 → 위에서 아래)로 출력 단위를 만든다 */
  units(project, merge) {
    const s = project.settings;
    const colOf = it => clamp(Math.round((it.x - PS.left(s)) / (PS.colW(s) + s.columnGapMm)), 0, PS.cols(s) - 1);
    const sorted = [...project.items].sort((a, b) => a.page - b.page || colOf(a) - colOf(b) || a.y - b.y || a.x - b.x);
    const out = [];
    const seen = new Set();
    for (const it of sorted) {
      if (it.kind === 'text') { out.push({ kind: 'text', items: [it], name: (it.text || '').split('\n')[0] || '글상자' }); continue; }
      if (!merge) { out.push({ kind: 'image', items: [it], name: it.pieceCount > 1 ? `${it.title} [${it.pieceNo}/${it.pieceCount}]` : it.title }); continue; }
      if (seen.has(it.groupID)) continue;
      seen.add(it.groupID);
      const group = project.items.filter(g => g.kind === 'image' && g.groupID === it.groupID).sort((a, b) => a.crop.y - b.crop.y);
      out.push({ kind: 'image', items: group, name: it.title });
    }
    return out;
  },

  /** 글상자를 k배로 키운 복사본(글자·여백·테두리·둥글기 함께) */
  scaleText(t, k) {
    const c = deepCopy(t);
    TextStyle.apply(c, TextStyle.pick(t));
    c.w = t.w * k; c.h = t.h * k; c.fontSize = t.fontSize * k;
    c.padMm *= k; c.borderWidthMm *= k; c.radiusMm *= k;
    return c;
  },

  /** opts: { merge, marginMm, vAlign:'top'|'middle', textScale:'fit'|'keep' } → A4 문서(가상) */
  a4(project, opts) {
    const m = opts.marginMm;
    const s = { ...project.settings, paper: 'A4', landscape: false, marginMm: m, columns: 1 };
    const W = 210 - m * 2, H = 297 - m * 2;
    const items = [];
    const units = this.units(project, opts.merge);
    units.forEach((u, page) => {
      if (u.kind === 'text') {
        const t = u.items[0];
        const k = opts.textScale === 'keep' ? Math.min(1, W / t.w, H / t.h) : Math.min(W / t.w, H / t.h);
        const c = this.scaleText(t, k);
        c.page = page; c.x = m + (W - c.w) / 2; c.y = m + (opts.vAlign === 'middle' ? (H - c.h) / 2 : 0); c.isPinned = true;
        items.push(c);
        return;
      }
      const ratios = u.items.map(it => it.h / Math.max(0.01, it.w));
      const sum = ratios.reduce((a, b) => a + b, 0);
      let w = W;
      if (w * sum > H) w = H / sum;
      const total = w * sum;
      let y = m + (opts.vAlign === 'middle' ? (H - total) / 2 : 0);
      const x = m + (W - w) / 2;
      u.items.forEach((it, i) => {
        const c = deepCopy(it);
        c.page = page; c.x = x; c.y = y; c.w = w; c.h = w * ratios[i]; c.isPinned = true;
        items.push(c);
        y += c.h;
      });
    });
    return { ...project, id: project.id + '-a4', settings: s, items, minPages: Math.max(1, units.length), _units: units };
  },
};
