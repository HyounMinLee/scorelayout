'use strict';
/* ===== 이미지 보관함 · 캐시 · 품질 개선 ===== */

/** Blob → HTMLImageElement (EXIF 방향 반영, Safari에서는 HEIC도 가능) */
function decodeBlob(blob) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const done = () => { URL.revokeObjectURL(url); res(img); };
      if (img.decode) img.decode().then(done, done); else done();
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('이 브라우저에서 열 수 없는 이미지 형식입니다.')); };
    img.src = url;
  });
}

const Library = {
  images: new Map(),

  async load() {
    this.images.clear();
    for (const m of await DB.all('images')) if (m && m.id) this.images.set(m.id, m);
  },

  list() { return [...this.images.values()].sort((a, b) => b.added - a.added); },

  /** 파일/Blob을 보관함에 넣는다. 같은 이름·크기면 기존 항목 재사용 */
  async importBlob(blob, title) {
    title = (title || '이미지').trim() || '이미지';
    for (const m of this.images.values()) if (m.title === title && m.size === blob.size) return m;
    const img = await decodeBlob(blob);
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) throw new Error('이미지 크기를 읽을 수 없습니다.');
    let stored = blob, type = blob.type;
    if (!/^image\/(png|jpeg)$/.test(type)) {
      const c = makeCanvas(w, h);
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0);
      stored = await canvasToBlob(c, 'image/jpeg', 0.95);
      type = 'image/jpeg';
    }
    const m = { id: uid(), title, w, h, type, size: blob.size, added: Date.now() };
    await DB.put('blobs', m.id, stored);
    await DB.put('images', m.id, m);
    this.images.set(m.id, m);
    ImageCache.prime(m.id, img);
    try { await DB.put('thumbs', m.id, await this.makeThumb(img)); } catch { /* 미리보기는 없어도 됨 */ }
    return m;
  },

  async makeThumb(img) {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    const k = Math.min(1, 160 / Math.max(w, h));
    const c = makeCanvas(w * k, h * k);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    return canvasToBlob(c, 'image/jpeg', 0.8);
  },

  thumbURLs: new Map(),
  async thumbURL(id) {
    if (this.thumbURLs.has(id)) return this.thumbURLs.get(id);
    let b = await DB.get('thumbs', id);
    if (!b) {
      const blob = await this.blob(id);
      if (!blob) return '';
      b = await this.makeThumb(await decodeBlob(blob));
      try { await DB.put('thumbs', id, b); } catch { /* 무시 */ }
    }
    const u = URL.createObjectURL(b);
    this.thumbURLs.set(id, u);
    return u;
  },

  async blob(id) { return DB.get('blobs', id); },

  async remove(id) {
    this.images.delete(id);
    ImageCache.forget(id);
    await DB.del('images', id);
    await DB.del('blobs', id);
    await DB.del('thumbs', id);
  },

  search(q) {
    const tokens = q.split(/\s+/).map(searchKey).filter(Boolean);
    return this.list().filter(m => {
      const k = searchKey(m.title);
      return tokens.every(t => k.includes(t));
    });
  },
};

const ImageCache = {
  display: new Map(),
  gray: new Map(),
  pending: new Map(),
  pieces: new Map(),
  maxPieces: 300,

  prime(id, img) {
    const m = Library.images.get(id);
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    const k = Math.min(1, 2000 / Math.max(w, h), Math.sqrt(2.5e6 / (w * h)));
    const c = makeCanvas(w * k, h * k);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    this.display.set(id, c);
    this.gray.set(id, GrayInfo.fromCanvas(c, m ? m.w : w));
  },

  /** 표시용 이미지와 명암 분석을 준비(없으면 IndexedDB에서 읽음) */
  ensure(id) {
    if (this.display.has(id)) return Promise.resolve(true);
    if (this.pending.has(id)) return this.pending.get(id);
    const p = (async () => {
      try {
        const blob = await Library.blob(id);
        if (!blob) return false;
        const img = await decodeBlob(blob);
        this.prime(id, img);
        return true;
      } catch (e) {
        console.warn('이미지 읽기 실패', id, e);
        return false;
      } finally {
        this.pending.delete(id);
      }
    })();
    this.pending.set(id, p);
    return p;
  },

  grayOf(id) { return ImageCache.gray.get(id) || null; },

  forget(id) {
    const c = this.display.get(id);
    if (c) { c.width = 0; c.height = 0; }
    this.display.delete(id);
    this.gray.delete(id);
    for (const k of [...this.pieces.keys()]) if (k.startsWith(id + '|')) this.pieces.delete(k);
  },

  /** 화면 표시용 조각(자르기 + 보정 미리보기). 원본 표시 해상도 기준 */
  piece(it) {
    const src = this.display.get(it.imageID);
    const m = Library.images.get(it.imageID);
    if (!src || !m) return null;
    const key = `${it.imageID}|${it.crop.x},${it.crop.y},${it.crop.w},${it.crop.h}|${enhanceKey(it.enhance)}`;
    let c = this.pieces.get(key);
    if (c) { this.pieces.delete(key); this.pieces.set(key, c); return c; }
    const k = src.width / m.w;
    const sx = it.crop.x * k, sy = it.crop.y * k, sw = Math.max(1, it.crop.w * k), sh = Math.max(1, it.crop.h * k);
    c = makeCanvas(sw, sh);
    const g = c.getContext('2d');
    g.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    if (!enhanceIsIdentity(it.enhance)) c = Enhancer.apply(c, it.enhance, false);
    this.pieces.set(key, c);
    while (this.pieces.size > this.maxPieces) this.pieces.delete(this.pieces.keys().next().value);
    return c;
  },

  /** 출력용 조각: 원본에서 잘라 목표 DPI 크기로, 보정 적용 */
  async exportPiece(it, maxDpi, fullCache) {
    const m = Library.images.get(it.imageID);
    if (!m) return null;
    let img = fullCache.get(it.imageID);
    if (!img) {
      const blob = await Library.blob(it.imageID);
      if (!blob) return null;
      img = await decodeBlob(blob);
      fullCache.set(it.imageID, img);
    }
    const o = it.enhance;
    const up = o && o.upscale2x ? 2 : 1;
    let tw = Math.min(it.crop.w * up, (it.w / 25.4) * maxDpi);
    let th = tw * it.h / it.w;
    const maxPx = 16e6;
    if (tw * th > maxPx) { const f = Math.sqrt(maxPx / (tw * th)); tw *= f; th *= f; }
    let c = makeCanvas(tw, th);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, it.crop.x, it.crop.y, it.crop.w, it.crop.h, 0, 0, c.width, c.height);
    if (!enhanceIsIdentity(o)) c = Enhancer.apply(c, o, false);
    return c;
  },
};

/* ===== 품질 개선 (Windows/iPad 버전과 같은 계산식) ===== */
const Enhancer = {
  buildLUT(o, hist) {
    let black = 0, white = 255;
    let total = 0;
    for (const v of hist) total += v;
    if (o.autoLevels && total > 0) {
      let acc = 0;
      black = -1; white = -1;
      for (let v = 0; v < 256; v++) {
        acc += hist[v];
        if (black < 0 && acc >= total * 0.005) black = v;
        if (white < 0 && acc >= total * 0.40) { white = v; break; }
      }
      if (black < 0) black = 0;
      if (white < 0) white = 255;
      if (white - black < 40) white = Math.min(255, black + 40);
    }
    const contrast = 1 + (o.contrast || 0) / 100;
    const bright = (o.brightness || 0) * 1.28;
    const wb = clamp(o.whitenBackground || 0, 0, 100);
    const thr = 255 - wb * 1.4;
    const knee = 24;
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) {
      let x = (v - black) * 255 / Math.max(1, white - black);
      x = (x - 128) * contrast + 128 + bright;
      if (wb > 0) {
        if (x >= thr) x = 255;
        else if (x > thr - knee) x += (255 - x) * (x - (thr - knee)) / knee;
      }
      lut[v] = clamp(Math.round(x), 0, 255);
    }
    return lut;
  },

  otsu(hist) {
    let total = 0, sumAll = 0;
    for (let i = 0; i < 256; i++) { total += hist[i]; sumAll += i * hist[i]; }
    let sumB = 0, wB = 0, best = -1, thr = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (wB === 0) continue;
      const wF = total - wB;
      if (wF === 0) break;
      sumB += t * hist[t];
      const mB = sumB / wB, mF = (sumAll - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; thr = t + 1; }
    }
    return clamp(thr, 1, 254);
  },

  /** 가우시안 흐림(분리형). ch: 채널 배열(Float32Array), w,h */
  blur(ch, w, h, sigma) {
    const r = Math.ceil(sigma * 2.5);
    const k = new Float32Array(r * 2 + 1);
    let s = 0;
    for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma)); s += k[i + r]; }
    for (let i = 0; i < k.length; i++) k[i] /= s;
    const tmp = new Float32Array(ch.length), out = new Float32Array(ch.length);
    for (let y = 0; y < h; y++) {
      const o = y * w;
      for (let x = 0; x < w; x++) {
        let a = 0;
        for (let i = -r; i <= r; i++) a += ch[o + clamp(x + i, 0, w - 1)] * k[i + r];
        tmp[o + x] = a;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let a = 0;
        for (let i = -r; i <= r; i++) a += tmp[clamp(y + i, 0, h - 1) * w + x] * k[i + r];
        out[y * w + x] = a;
      }
    }
    return out;
  },

  /** src(캔버스) → 보정된 새 캔버스. allowUpscale=true면 2배 확대 옵션 적용 */
  apply(src, o, allowUpscale) {
    const up = allowUpscale && o.upscale2x ? 2 : 1;
    const w = src.width * up, h = src.height * up;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, w, h);
    const id = g.getImageData(0, 0, w, h);
    const d = id.data;
    const n = w * h;
    const gray = !!(o.grayscale || o.binarize || o.despeckle);

    const hist = new Array(256).fill(0);
    for (let i = 0; i < d.length; i += 4) {
      const l = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      hist[l]++;
      if (gray) { d[i] = d[i + 1] = d[i + 2] = l; }
    }
    const lut = this.buildLUT(o, hist);
    let identity = true;
    for (let v = 0; v < 256; v++) if (lut[v] !== v) { identity = false; break; }
    if (!identity) for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }

    if (o.sharpen > 0) {
      const amount = (o.sharpen / 100) * 1.5;
      const chans = gray ? [0] : [0, 1, 2];
      for (const cIdx of chans) {
        const ch = new Float32Array(n);
        for (let j = 0, i = cIdx; j < n; j++, i += 4) ch[j] = d[i];
        const b = this.blur(ch, w, h, 1.5);
        for (let j = 0, i = cIdx; j < n; j++, i += 4) d[i] = clamp(Math.round(ch[j] + amount * (ch[j] - b[j])), 0, 255);
      }
      if (gray) for (let i = 0; i < d.length; i += 4) d[i + 1] = d[i + 2] = d[i];
    }

    if (o.binarize) {
      const mapped = new Array(256).fill(0);
      for (let v = 0; v < 256; v++) mapped[lut[v]] += hist[v];
      const t = o.binarizeThreshold > 0 ? o.binarizeThreshold : this.otsu(mapped);
      for (let i = 0; i < d.length; i += 4) { const v = d[i] >= t ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; }
    }

    if (o.despeckle) {
      const src1 = new Uint8Array(n);
      for (let j = 0, i = 0; j < n; j++, i += 4) src1[j] = d[i];
      const win = new Uint8Array(9);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let k = 0;
          for (let dy = -1; dy <= 1; dy++) {
            const yy = clamp(y + dy, 0, h - 1) * w;
            for (let dx = -1; dx <= 1; dx++) win[k++] = src1[yy + clamp(x + dx, 0, w - 1)];
          }
          win.sort();
          const i = (y * w + x) * 4;
          d[i] = d[i + 1] = d[i + 2] = win[4];
        }
      }
    }
    for (let i = 3; i < d.length; i += 4) d[i] = 255;
    g.putImageData(id, 0, 0);
    return c;
  },
};
