'use strict';
/* ===== 검색: 보관함 · 등록 폴더 · 카카오(다음) 이미지 ===== */

const Folders = {
  /** {id, name, kind:'handle'|'session', handle?, files?:File[], granted?:bool} */
  list: [],
  /** {name, path, folderId, file?:File, handle?:FileSystemFileHandle} */
  index: [],
  get canPick() { return typeof window.showDirectoryPicker === 'function'; },

  async load() {
    this.list = [];
    try {
      const keys = await DB.keys('handles');
      for (const k of keys) {
        const v = await DB.get('handles', k);
        if (v && v.handle) this.list.push({ id: k, name: v.name, kind: 'handle', handle: v.handle, granted: false });
      }
    } catch (e) { console.warn(e); }
  },

  /** 폴더 추가(파일 시스템 접근 API 지원 브라우저). 반환: 추가된 폴더 또는 null */
  async pick() {
    const handle = await window.showDirectoryPicker({ mode: 'read', id: 'scorelayout-folder' });
    const f = { id: uid(), name: handle.name, kind: 'handle', handle, granted: true };
    try { await DB.put('handles', f.id, { name: f.name, handle }); } catch (e) { console.warn('폴더 기억 실패', e); }
    this.list.push(f);
    await this.scanOne(f);
    return f;
  },

  /** <input webkitdirectory>로 고른 파일들(이번 세션만 유지) */
  addSession(files) {
    const arr = [...files].filter(f => IMAGE_EXT.test(f.name));
    const root = (files[0]?.webkitRelativePath || '').split('/')[0] || '선택한 폴더';
    const f = { id: uid(), name: root, kind: 'session', files: arr, granted: true };
    this.list.push(f);
    for (const file of arr) this.index.push({ name: baseName(file.name), path: file.webkitRelativePath || file.name, folderId: f.id, file });
    return f;
  },

  async remove(id) {
    this.list = this.list.filter(f => f.id !== id);
    this.index = this.index.filter(e => e.folderId !== id);
    try { await DB.del('handles', id); } catch { /* 없음 */ }
  },

  /** 권한 확인(request=true면 요청 — 사용자 클릭 처리 중에만 가능) */
  async permit(f, request) {
    if (f.kind !== 'handle') return true;
    try {
      let p = await f.handle.queryPermission({ mode: 'read' });
      if (p !== 'granted' && request) p = await f.handle.requestPermission({ mode: 'read' });
      f.granted = p === 'granted';
    } catch { f.granted = false; }
    return f.granted;
  },

  async scanOne(f) {
    this.index = this.index.filter(e => e.folderId !== f.id);
    if (f.kind !== 'handle') {
      for (const file of f.files || []) this.index.push({ name: baseName(file.name), path: file.webkitRelativePath || file.name, folderId: f.id, file });
      return;
    }
    let count = 0;
    const walk = async (dir, path, depth) => {
      if (depth > 8 || count > 30000) return;
      for await (const [name, h] of dir.entries()) {
        if (name.startsWith('.')) continue;
        if (h.kind === 'directory') await walk(h, path + name + '/', depth + 1);
        else if (IMAGE_EXT.test(name)) {
          this.index.push({ name: baseName(name), path: path + name, folderId: f.id, handle: h });
          count++;
        }
      }
    };
    await walk(f.handle, f.name + '/', 0);
  },

  /** 권한 있는 폴더를 다시 색인. request=true면 권한도 요청 */
  async rescan(request) {
    for (const f of this.list) {
      if (await this.permit(f, request)) {
        try { await this.scanOne(f); } catch (e) { console.warn('폴더 읽기 실패', f.name, e); f.granted = false; }
      }
    }
  },

  search(q) {
    const tokens = q.split(/\s+/).map(searchKey).filter(Boolean);
    if (!tokens.length) return [];
    return this.index.filter(e => {
      const k = searchKey(e.name);
      return tokens.every(t => k.includes(t));
    }).slice(0, 300);
  },

  async fileOf(entry) {
    return entry.file || entry.handle.getFile();
  },
};

const WebSearch = {
  async kakao(q, key) {
    const url = 'https://dapi.kakao.com/v2/search/image?size=40&query=' + encodeURIComponent(q);
    let r;
    try {
      r = await fetch(url, { headers: { Authorization: 'KakaoAK ' + key } });
    } catch (e) {
      throw new Error('카카오 검색에 연결하지 못했습니다(네트워크 또는 브라우저 차단).');
    }
    if (r.status === 401) throw new Error('카카오 REST API 키가 올바르지 않습니다.');
    if (!r.ok) throw new Error(`카카오 검색 실패 (HTTP ${r.status})`);
    const j = await r.json();
    return (j.documents || []).map(d => ({
      kind: 'web', title: q, sub: `${d.display_sitename || '웹'} · ${d.width}×${d.height}`,
      url: d.image_url, thumb: d.thumbnail_url,
    }));
  },

  /** 웹 이미지 내려받기. 사이트가 허용하지 않으면(CORS) 프록시 → 썸네일 순서로 시도 */
  async download(url, thumb, proxy) {
    const tries = [];
    if (url && !(location.protocol === 'https:' && url.startsWith('http:'))) tries.push(url);
    if (proxy && url) tries.push(proxy.includes('{url}') ? proxy.replace('{url}', encodeURIComponent(url)) : proxy + encodeURIComponent(url));
    if (thumb) tries.push(thumb);
    for (const u of tries) {
      try {
        const r = await fetch(u, { mode: 'cors' });
        if (!r.ok) continue;
        const b = await r.blob();
        if (b.size > 0 && (b.type.startsWith('image/') || b.type === '' || b.type === 'application/octet-stream')) return { blob: b, thumbOnly: u === thumb && u !== url };
      } catch { /* 다음 시도 */ }
    }
    throw new Error('이 사이트는 브라우저에서 바로 내려받기를 허용하지 않습니다. 이미지를 복사해 Ctrl+V(iPad: 길게 눌러 복사 후 붙여넣기)하거나, 저장한 파일을 추가하세요.');
  },
};
