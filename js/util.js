'use strict';
/* ===== 공용 도우미 ===== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, v => v.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** el('div', {class:'a', onclick:fn}, child, '텍스트') */
function el(tag, attrs, ...children) {
  const e = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (k === 'html') e.innerHTML = v;
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    }
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const deepCopy = o => JSON.parse(JSON.stringify(o));
const fmt1 = v => (Math.round(v * 10) / 10).toString();

/** 검색 비교용 키: 글자/숫자만, 소문자, NFC */
function searchKey(s) {
  return (s || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function baseName(name) {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(0, i) : name;
}

const IMAGE_EXT = /\.(png|jpe?g|gif|bmp|webp|heic|heif|tiff?|avif)$/i;

function debounce(fn, ms) {
  let t = 0;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

function nextFrame() { return new Promise(r => requestAnimationFrame(() => r())); }

function fileSafe(name) {
  return (name || '문서').replace(/[\\/:*?"<>|#&']/g, '_').trim() || '문서';
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: fileName });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('이미지 인코딩 실패'))), type, quality));
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/* ===== IndexedDB ===== */
const DB = {
  db: null,
  stores: ['images', 'blobs', 'thumbs', 'projects', 'handles', 'kv'],
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('scorelayout', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const s of DB.stores) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s);
      };
      r.onsuccess = () => { DB.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  req(store, mode, fn) {
    return new Promise((res, rej) => {
      const tx = DB.db.transaction(store, mode);
      const q = fn(tx.objectStore(store));
      tx.oncomplete = () => res(q ? q.result : undefined);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || new Error('저장 실패(용량 부족일 수 있음)'));
    });
  },
  get(store, key) { return DB.req(store, 'readonly', s => s.get(key)); },
  put(store, key, val) { return DB.req(store, 'readwrite', s => s.put(val, key)); },
  del(store, key) { return DB.req(store, 'readwrite', s => s.delete(key)); },
  clear(store) { return DB.req(store, 'readwrite', s => s.clear()); },
  all(store) { return DB.req(store, 'readonly', s => s.getAll()); },
  keys(store) { return DB.req(store, 'readonly', s => s.getAllKeys()); },
};

/* ===== CRC32 / ZIP(무압축) ===== */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(u8) {
  let c = 0xffffffff;
  for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const textEnc = new TextEncoder();
const textDec = new TextDecoder();

/** 무압축 ZIP 기록기. HWPX는 'mimetype'이 첫 항목·무압축이어야 하므로 무압축만 사용 */
class ZipWriter {
  constructor() { this.parts = []; this.central = []; this.offset = 0; this.count = 0; }
  add(name, data) {
    const bytes = typeof data === 'string' ? textEnc.encode(data) : data;
    const nameBytes = textEnc.encode(name);
    const crc = crc32(bytes);
    const d = new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 20, true);
    lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true);
    lh.setUint16(10, time, true);
    lh.setUint16(12, date, true);
    lh.setUint32(14, crc, true);
    lh.setUint32(18, bytes.length, true);
    lh.setUint32(22, bytes.length, true);
    lh.setUint16(26, nameBytes.length, true);
    lh.setUint16(28, 0, true);
    this.parts.push(lh.buffer, nameBytes, bytes);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true);
    ch.setUint16(4, 20, true);
    ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true);
    ch.setUint16(12, time, true);
    ch.setUint16(14, date, true);
    ch.setUint32(16, crc, true);
    ch.setUint32(20, bytes.length, true);
    ch.setUint32(24, bytes.length, true);
    ch.setUint16(28, nameBytes.length, true);
    ch.setUint32(42, this.offset, true);
    this.central.push(ch.buffer, nameBytes);
    this.offset += 30 + nameBytes.length + bytes.length;
    this.count++;
  }
  finish(type) {
    let cdSize = 0;
    for (const p of this.central) cdSize += p.byteLength;
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, this.count, true);
    end.setUint16(10, this.count, true);
    end.setUint32(12, cdSize, true);
    end.setUint32(16, this.offset, true);
    return new Blob([...this.parts, ...this.central, end.buffer], { type: type || 'application/zip' });
  }
}

/** 무압축(또는 deflate, DecompressionStream 지원 시) ZIP 읽기 → Map(name → Uint8Array) */
async function readZip(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  const dv = new DataView(buf.buffer);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('ZIP 형식이 아닙니다.');
  const n = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const out = new Map();
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP 목차가 손상되었습니다.');
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const loff = dv.getUint32(p + 42, true);
    const name = textDec.decode(buf.subarray(p + 46, p + 46 + nlen));
    const lnl = dv.getUint16(loff + 26, true), lxl = dv.getUint16(loff + 28, true);
    const start = loff + 30 + lnl + lxl;
    let data = buf.slice(start, start + csize);
    if (method === 8) {
      if (typeof DecompressionStream === 'undefined') throw new Error('이 브라우저는 압축 ZIP을 풀 수 없습니다.');
      const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      data = new Uint8Array(await new Response(ds).arrayBuffer());
    } else if (method !== 0) {
      throw new Error('지원하지 않는 ZIP 압축 방식입니다.');
    }
    out.set(name, data);
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

/** zlib(deflate) 압축. 미지원 브라우저면 null */
async function deflateZlib(u8) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(cs).arrayBuffer());
  } catch { return null; }
}

function hexToRgb(hex) {
  let s = (hex || '#000000').trim();
  if (s[0] === '#') s = s.slice(1);
  if (s.length === 3) s = s.split('').map(c => c + c).join('');
  if (s.length === 8) s = s.slice(2);
  const v = parseInt(s, 16);
  if (!Number.isFinite(v) || s.length !== 6) return { r: 0, g: 0, b: 0 };
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
}

function normalizeHex(hex) {
  const { r, g, b } = hexToRgb(hex);
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** 파일 크기 표시: 1MB 미만은 KB */
function fmtSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}
