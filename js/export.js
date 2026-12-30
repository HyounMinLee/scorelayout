'use strict';
/* ===== 출력: PDF · HWPX ===== */

const MM2PT = 72 / 25.4;

class PdfWriter {
  constructor() { this.objs = []; }
  reserve() { this.objs.push(null); return this.objs.length; }
  set(id, parts) { this.objs[id - 1] = parts; }
  add(parts) { this.objs.push(parts); return this.objs.length; }
  build(rootId, infoId) {
    const chunks = [];
    let pos = 0;
    const push = p => {
      const b = typeof p === 'string' ? textEnc.encode(p) : p;
      chunks.push(b);
      pos += b.length;
    };
    push('%PDF-1.4\n%\xC2\xB5\xC2\xB6\n');
    const offsets = [];
    this.objs.forEach((parts, i) => {
      offsets.push(pos);
      push(`${i + 1} 0 obj\n`);
      for (const p of parts) push(p);
      push('\nendobj\n');
    });
    const xref = pos;
    let x = `xref\n0 ${this.objs.length + 1}\n0000000000 65535 f \n`;
    for (const o of offsets) x += String(o).padStart(10, '0') + ' 00000 n \n';
    x += `trailer\n<< /Size ${this.objs.length + 1} /Root ${rootId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    push(x);
    return new Blob(chunks, { type: 'application/pdf' });
  }
}

function pdfUtf16(s) {
  let h = 'FEFF';
  for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return `<${h}>`;
}

const PdfExporter = {
  /** 캔버스 → PDF 이미지 객체. gray면 DeviceGray, lossless면 Flate(무손실), 아니면 JPEG */
  async imageObj(pdf, canvas, { gray, lossless, alpha }) {
    const w = canvas.width, h = canvas.height;
    let smaskId = null;
    let data = null;
    if (lossless || gray || alpha) {
      const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
      const n = w * h;
      const raw = new Uint8Array(gray ? n : n * 3);
      if (gray) for (let i = 0, j = 0; j < n; i += 4, j++) raw[j] = d[i];
      else for (let i = 0, j = 0; i < d.length; i += 4) { raw[j++] = d[i]; raw[j++] = d[i + 1]; raw[j++] = d[i + 2]; }
      if (alpha) {
        const a = new Uint8Array(n);
        for (let i = 3, j = 0; j < n; i += 4, j++) a[j] = d[i];
        const za = await deflateZlib(a);
        smaskId = pdf.add([
          `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceGray /BitsPerComponent 8${za ? ' /Filter /FlateDecode' : ''} /Length ${(za || a).length} >>\nstream\n`,
          za || a, '\nendstream',
        ]);
      }
      const z = await deflateZlib(raw);
      if (z) data = { bytes: z, filter: '/FlateDecode', cs: gray ? '/DeviceGray' : '/DeviceRGB' };
      else if (gray || alpha) data = { bytes: raw, filter: '', cs: gray ? '/DeviceGray' : '/DeviceRGB' };
    }
    if (!data) {
      const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
      data = { bytes: new Uint8Array(await blob.arrayBuffer()), filter: '/DCTDecode', cs: '/DeviceRGB' };
    }
    return pdf.add([
      `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace ${data.cs} /BitsPerComponent 8` +
      `${data.filter ? ' /Filter ' + data.filter : ''}${smaskId ? ` /SMask ${smaskId} 0 R` : ''} /Length ${data.bytes.length} >>\nstream\n`,
      data.bytes, '\nendstream',
    ]);
  },

  async export(project, progress) {
    const s = project.settings;
    const pdf = new PdfWriter();
    const catalogId = pdf.reserve();
    const pagesId = pdf.reserve();
    const W = PS.pageW(s) * MM2PT, H = PS.pageH(s) * MM2PT;
    const pageIds = [];
    const fullCache = new Map();
    const n = pageCount(project);
    const total = project.items.length || 1;
    let done = 0;
    for (let page = 0; page < n; page++) {
      const items = project.items.filter(it => it.page === page)
        .sort((a, b) => (a.kind === 'text' ? 1 : 0) - (b.kind === 'text' ? 1 : 0));
      let content = '';
      const xobjs = [];
      for (const it of items) {
        let c, opt;
        if (it.kind === 'image') {
          c = await ImageCache.exportPiece(it, s.maxExportDpi, fullCache);
          if (!c) continue;
          const o = it.enhance;
          const gray = !!(o && (o.grayscale || o.binarize));
          opt = { gray, lossless: gray, alpha: false };
        } else {
          c = TextRenderer.toCanvas(it, 600 / 25.4);
          const ts = TextStyle.of(it);
          opt = { gray: false, lossless: true, alpha: !ts.bgHex || ts.radiusMm > 0 };
        }
        const id = await this.imageObj(pdf, c, opt);
        c.width = 0;
        const name = `Im${xobjs.length + 1}`;
        xobjs.push(`/${name} ${id} 0 R`);
        const x = it.x * MM2PT, y = H - (it.y + it.h) * MM2PT, w = it.w * MM2PT, h = it.h * MM2PT;
        content += `q ${w.toFixed(3)} 0 0 ${h.toFixed(3)} ${x.toFixed(3)} ${y.toFixed(3)} cm /${name} Do Q\n`;
        done++;
        if (progress) progress(done / total);
        await nextFrame();
      }
      const cId = pdf.add([`<< /Length ${textEnc.encode(content).length} >>\nstream\n`, content, '\nendstream']);
      const pId = pdf.add([
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W.toFixed(3)} ${H.toFixed(3)}] ` +
        `/Resources << /XObject << ${xobjs.join(' ')} >> >> /Contents ${cId} 0 R >>`,
      ]);
      pageIds.push(pId);
    }
    fullCache.clear();
    pdf.set(pagesId, [`<< /Type /Pages /Kids [${pageIds.map(i => `${i} 0 R`).join(' ')}] /Count ${pageIds.length} >>`]);
    pdf.set(catalogId, [`<< /Type /Catalog /Pages ${pagesId} 0 R >>`]);
    const infoId = pdf.add([`<< /Title ${pdfUtf16(project.name)} /Producer (ScoreLayout Web) >>`]);
    return pdf.build(catalogId, infoId);
  },
};

/* --- HWPX (OWPML). Windows/iPad 버전과 같은 구조 --- */
const HwpxExporter = {
  ns: 'xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" ' +
    'xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" ' +
    'xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core" xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" ' +
    'xmlns:hhs="http://www.hancom.co.kr/hwpml/2011/history" xmlns:hm="http://www.hancom.co.kr/hwpml/2011/master-page" ' +
    'xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf" xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
    'xmlns:opf="http://www.idpf.org/2007/opf/" xmlns:ooxmlchart="http://www.hancom.co.kr/hwpml/2016/ooxmlchart" ' +
    'xmlns:hwpunitchar="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar" xmlns:epub="http://www.idpf.org/2007/ops" ' +
    'xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"',
  decl: '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>',
  langs: ['HANGUL', 'LATIN', 'HANJA', 'JAPANESE', 'OTHER', 'SYMBOL', 'USER'],
  u: mm => Math.round(mm * 7200 / 25.4),
  x: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;'),

  async export(project, progress) {
    const s = project.settings;
    const bins = [];
    const fonts = ['함초롬바탕'];
    const fullCache = new Map();
    let charPrs = this.charPr(0, 1000, 0, false, '#000000');
    let paraPrs = this.paraPr(0, 160, 'JUSTIFY');
    const styleOf = new Map();
    let styleId = 1;
    if (!s.hwpxTextAsImage) {
      for (const t of project.items.filter(i => i.kind === 'text' && !TextStyle.needsImage(i))) {
        const st = TextStyle.of(t);
        let idx = fonts.indexOf(t.fontName);
        if (idx < 0) { fonts.push(t.fontName); idx = fonts.length - 1; }
        const align = st.align === 'center' ? 'CENTER' : st.align === 'right' ? 'RIGHT' : 'LEFT';
        const ids = { body: styleId, title: null };
        charPrs += this.charPr(styleId, Math.round(t.fontSize * 100), idx, t.bold, normalizeHex(t.textColorHex));
        paraPrs += this.paraPr(styleId, Math.round(t.lineSpacing * 100), align);
        styleId++;
        if (st.titleMode === 'bold') {
          ids.title = styleId;
          charPrs += this.charPr(styleId, Math.round(t.fontSize * st.titleScale * 100), idx, true, normalizeHex(st.titleColorHex));
          paraPrs += this.paraPr(styleId, Math.round(Math.min(t.lineSpacing, 1.4) * 100), align);
          styleId++;
        }
        styleOf.set(t.id, ids);
      }
    }

    let sec = this.decl + `<hs:sec ${this.ns}>`;
    let objId = 1, z = 0, binNo = 0, done = 0;
    const total = project.items.length || 1;
    const n = pageCount(project);
    for (let page = 0; page < n; page++) {
      sec += `<hp:p id="${page}" paraPrIDRef="0" styleIDRef="0" pageBreak="${page > 0 ? 1 : 0}" columnBreak="0" merged="0">`;
      if (page === 0) {
        sec += '<hp:run charPrIDRef="0">' + this.secPr(s);
        sec += '<hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="1" sameSz="1" sameGap="0"/></hp:ctrl></hp:run>';
      }
      const items = project.items.filter(it => it.page === page)
        .sort((a, b) => (a.kind === 'text' ? 1 : 0) - (b.kind === 'text' ? 1 : 0));
      for (const it of items) {
        if (it.kind === 'image' || s.hwpxTextAsImage || TextStyle.needsImage(it)) {
          const c = it.kind === 'image'
            ? await ImageCache.exportPiece(it, s.maxExportDpi, fullCache)
            : TextRenderer.toCanvas(it, 600 / 25.4);
          if (!c) continue;
          const png = new Uint8Array(await (await canvasToBlob(c, 'image/png')).arrayBuffer());
          c.width = 0;
          binNo++;
          const b = { id: `image${binNo}`, file: `BinData/image${binNo}.png`, data: png };
          bins.push(b);
          sec += '<hp:run charPrIDRef="0">' + this.pic(objId, z, b.id, it) + '</hp:run>';
        } else {
          sec += '<hp:run charPrIDRef="0">' + this.textRect(objId, z, it, styleOf.get(it.id) || { body: 0, title: null }) + '</hp:run>';
        }
        objId++; z++; done++;
        if (progress) progress(done / total);
        await nextFrame();
      }
      sec += '<hp:run charPrIDRef="0"><hp:t/></hp:run></hp:p>';
    }
    sec += '</hs:sec>';
    fullCache.clear();

    const zip = new ZipWriter();
    zip.add('mimetype', 'application/hwp+zip');
    zip.add('version.xml', this.decl + '<hv:HCFVersion xmlns:hv="http://www.hancom.co.kr/hwpml/2011/version" tagetApplication="WORDPROCESSOR" major="5" minor="1" micro="0" buildNumber="1" os="1" xmlVersion="1.4" application="Hancom Office Hangul" appVersion="11, 0, 0, 0"/>');
    zip.add('META-INF/container.xml', this.decl + '<ocf:container xmlns:ocf="urn:oasis:names:tc:opendocument:xmlns:container" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf"><ocf:rootfiles><ocf:rootfile full-path="Contents/content.hpf" media-type="application/hwpml-package+xml"/><ocf:rootfile full-path="Preview/PrvText.txt" media-type="text/plain"/></ocf:rootfiles></ocf:container>');
    zip.add('META-INF/manifest.xml', this.decl + '<odf:manifest xmlns:odf="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"/>');
    zip.add('Contents/content.hpf', this.contentHpf(bins, project.name));
    zip.add('Contents/header.xml', this.headerXml(fonts, charPrs, paraPrs, styleId));
    zip.add('Contents/section0.xml', sec);
    zip.add('settings.xml', this.decl + '<ha:HWPApplicationSetting xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"><ha:CaretPosition listIDRef="0" paraIDRef="0" pos="0"/></ha:HWPApplicationSetting>');
    zip.add('Preview/PrvText.txt', project.name);
    for (const b of bins) zip.add(b.file, b.data);
    return zip.finish('application/hwp+zip');
  },

  contentHpf(bins, title) {
    let s = this.decl + `<opf:package ${this.ns} version="" unique-identifier="" id="">`;
    s += `<opf:metadata><opf:title>${this.x(title)}</opf:title><opf:language>ko</opf:language></opf:metadata><opf:manifest>`;
    s += '<opf:item id="header" href="Contents/header.xml" media-type="application/xml"/>';
    for (const b of bins) s += `<opf:item id="${b.id}" href="${b.file}" media-type="image/png" isEmbeded="1"/>`;
    s += '<opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/>';
    s += '<opf:item id="settings" href="settings.xml" media-type="application/xml"/>';
    s += '</opf:manifest><opf:spine><opf:itemref idref="header" linear="yes"/><opf:itemref idref="section0" linear="yes"/></opf:spine></opf:package>';
    return s;
  },

  headerXml(fonts, charPrs, paraPrs, count) {
    let s = this.decl + `<hh:head ${this.ns} version="1.4" secCnt="1">`;
    s += '<hh:beginNum page="1" footnote="1" endnote="1" pic="1" tbl="1" equation="1"/><hh:refList>';
    s += `<hh:fontfaces itemCnt="${this.langs.length}">`;
    for (const lang of this.langs) {
      s += `<hh:fontface lang="${lang}" fontCnt="${fonts.length}">`;
      fonts.forEach((f, i) => { s += `<hh:font id="${i}" face="${this.x(f)}" type="TTF" isEmbedded="0"/>`; });
      s += '</hh:fontface>';
    }
    s += '</hh:fontfaces><hh:borderFills itemCnt="2">';
    for (const id of [1, 2]) {
      s += `<hh:borderFill id="${id}" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">`;
      s += '<hh:slash type="NONE" Crooked="0" isCounter="0"/><hh:backSlash type="NONE" Crooked="0" isCounter="0"/>';
      for (const side of ['leftBorder', 'rightBorder', 'topBorder', 'bottomBorder']) s += `<hh:${side} type="NONE" width="0.1 mm" color="#000000"/>`;
      s += '<hh:diagonal type="SOLID" width="0.1 mm" color="#000000"/></hh:borderFill>';
    }
    s += '</hh:borderFills>';
    s += `<hh:charProperties itemCnt="${count}">${charPrs}</hh:charProperties>`;
    s += '<hh:tabProperties itemCnt="1"><hh:tabPr id="0" autoTabLeft="0" autoTabRight="0"/></hh:tabProperties>';
    s += `<hh:paraProperties itemCnt="${count}">${paraPrs}</hh:paraProperties>`;
    s += '<hh:styles itemCnt="1"><hh:style id="0" type="PARA" name="바탕글" engName="Normal" paraPrIDRef="0" charPrIDRef="0" nextStyleIDRef="0" langID="1042" lockForm="0"/></hh:styles>';
    s += '</hh:refList><hh:compatibleDocument targetProgram="HWP201X"><hh:layoutCompatibility/></hh:compatibleDocument>';
    s += '<hh:docOption><hh:linkinfo path="" pageInherit="0" footnoteInherit="0"/></hh:docOption><hh:trackchageConfig flags="56"/></hh:head>';
    return s;
  },

  charPr(id, height, font, bold, color) {
    const all7 = v => `hangul="${v}" latin="${v}" hanja="${v}" japanese="${v}" other="${v}" symbol="${v}" user="${v}"`;
    let s = `<hh:charPr id="${id}" height="${height}" textColor="${color}" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="2">`;
    s += `<hh:fontRef ${all7(font)}/><hh:ratio ${all7('100')}/><hh:spacing ${all7('0')}/><hh:relSz ${all7('100')}/><hh:offset ${all7('0')}/>`;
    if (bold) s += '<hh:bold/>';
    s += '<hh:underline type="NONE" shape="SOLID" color="#000000"/><hh:strikeout shape="NONE" color="#000000"/>';
    s += '<hh:outline type="NONE"/><hh:shadow type="NONE" color="#B2B2B2" offsetX="10" offsetY="10"/></hh:charPr>';
    return s;
  },

  paraPr(id, lineSpacing, align) {
    return `<hh:paraPr id="${id}" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="1" suppressLineNumbers="0" checked="0">` +
      `<hh:align horizontal="${align}" vertical="BASELINE"/><hh:heading type="NONE" idRef="0" level="0"/>` +
      '<hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="KEEP_WORD" widowOrphan="0" keepWithNext="0" keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/>' +
      '<hh:autoSpacing eAsianEng="0" eAsianNum="0"/>' +
      '<hh:margin><hc:intent value="0" unit="HWPUNIT"/><hc:left value="0" unit="HWPUNIT"/><hc:right value="0" unit="HWPUNIT"/><hc:prev value="0" unit="HWPUNIT"/><hc:next value="0" unit="HWPUNIT"/></hh:margin>' +
      `<hh:lineSpacing type="PERCENT" value="${lineSpacing}" unit="HWPUNIT"/>` +
      '<hh:border borderFillIDRef="2" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/></hh:paraPr>';
  },

  secPr(s) {
    const m = this.u(s.marginMm);
    const orient = s.landscape ? 'NARROWLY' : 'WIDELY';
    const pbf = t => `<hp:pageBorderFill type="${t}" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill>`;
    return '<hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" tabStopVal="4000" tabStopUnit="HWPUNIT" outlineShapeIDRef="0" memoShapeIDRef="0" textVerticalWidthHead="0" masterPageCnt="0">' +
      '<hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/>' +
      '<hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/>' +
      '<hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/>' +
      '<hp:lineNumberShape restartType="0" countBy="0" distance="0" startNumber="0"/>' +
      `<hp:pagePr landscape="${orient}" width="${this.u(PS.paperSize(s)[0])}" height="${this.u(PS.paperSize(s)[1])}" gutterType="LEFT_ONLY">` +
      `<hp:margin header="0" footer="0" gutter="0" left="${m}" right="${m}" top="${m}" bottom="${m}"/></hp:pagePr>` +
      '<hp:footNotePr><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/><hp:noteLine length="-1" type="SOLID" width="0.12 mm" color="#000000"/><hp:noteSpacing betweenNotes="283" belowLine="567" aboveLine="850"/><hp:numbering type="CONTINUOUS" newNum="1"/><hp:placement place="EACH_COLUMN" beneathText="0"/></hp:footNotePr>' +
      '<hp:endNotePr><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/><hp:noteLine length="14692344" type="SOLID" width="0.12 mm" color="#000000"/><hp:noteSpacing betweenNotes="0" belowLine="567" aboveLine="850"/><hp:numbering type="CONTINUOUS" newNum="1"/><hp:placement place="END_OF_DOCUMENT" beneathText="0"/></hp:endNotePr>' +
      pbf('BOTH') + pbf('EVEN') + pbf('ODD') + '</hp:secPr>';
  },

  shapeHead(w, h) {
    return `<hp:offset x="0" y="0"/><hp:orgSz width="${w}" height="${h}"/><hp:curSz width="${w}" height="${h}"/>` +
      `<hp:flip horizontal="0" vertical="0"/><hp:rotationInfo angle="0" centerX="${Math.floor(w / 2)}" centerY="${Math.floor(h / 2)}" rotateimage="1"/>` +
      '<hp:renderingInfo><hc:transMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/><hc:scaMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/><hc:rotMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/></hp:renderingInfo>';
  },

  shapeTail(x, y, w, h) {
    return `<hp:sz width="${w}" widthRelTo="ABSOLUTE" height="${h}" heightRelTo="ABSOLUTE" protect="0"/>` +
      `<hp:pos treatAsChar="0" affectLSpacing="0" flowWithText="0" allowOverlap="1" holdAnchorAndSO="0" vertRelTo="PAPER" horzRelTo="PAPER" vertAlign="TOP" horzAlign="LEFT" vertOffset="${y}" horzOffset="${x}"/>` +
      '<hp:outMargin left="0" right="0" top="0" bottom="0"/>';
  },

  pic(id, z, bin, it) {
    const x = this.u(it.x), y = this.u(it.y), w = this.u(it.w), h = this.u(it.h);
    return `<hp:pic id="${id}" zOrder="${z}" numberingType="PICTURE" textWrap="IN_FRONT_OF_TEXT" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="${id}" reverse="0">` +
      this.shapeHead(w, h) +
      `<hp:imgRect><hc:pt0 x="0" y="0"/><hc:pt1 x="${w}" y="0"/><hc:pt2 x="${w}" y="${h}"/><hc:pt3 x="0" y="${h}"/></hp:imgRect>` +
      `<hp:imgClip left="0" right="${w}" top="0" bottom="${h}"/><hp:inMargin left="0" right="0" top="0" bottom="0"/>` +
      `<hp:imgDim dimwidth="${w}" dimheight="${h}"/>` +
      `<hc:img binaryItemIDRef="${bin}" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/><hp:effects/>` +
      this.shapeTail(x, y, w, h) + '</hp:pic>';
  },

  textRect(id, z, t, styles) {
    const st = TextStyle.of(t);
    const x = this.u(t.x), y = this.u(t.y), w = this.u(t.w), h = this.u(t.h);
    const lineStyle = { solid: 'SOLID', dashed: 'DASH', dotted: 'DOT' }[st.borderStyle];
    const line = lineStyle
      ? `<hp:lineShape color="${normalizeHex(st.borderColorHex)}" width="${Math.max(1, this.u(st.borderWidthMm))}" style="${lineStyle}" endCap="FLAT" headStyle="NORMAL" tailStyle="NORMAL" headfill="1" tailfill="1" headSz="MEDIUM_MEDIUM" tailSz="MEDIUM_MEDIUM" outlineStyle="NORMAL" alpha="0"/>`
      : '<hp:lineShape color="#000000" width="0" style="NONE" endCap="FLAT" headStyle="NORMAL" tailStyle="NORMAL" headfill="1" tailfill="1" headSz="MEDIUM_MEDIUM" tailSz="MEDIUM_MEDIUM" outlineStyle="NORMAL" alpha="0"/>';
    const fill = st.bgHex ? `<hc:fillBrush><hc:winBrush faceColor="${normalizeHex(st.bgHex)}" hatchColor="#000000" alpha="0"/></hc:fillBrush>` : '';
    // 모서리 곡률(%) = 반지름 ÷ 짧은 변 × 100 (0~50)
    const ratio = Math.round(clamp(st.radiusMm / Math.max(1, Math.min(t.w, t.h)) * 100, 0, 50));
    const vAlign = st.vAlign === 'middle' ? 'CENTER' : st.vAlign === 'bottom' ? 'BOTTOM' : 'TOP';
    let s = `<hp:rect id="${id}" zOrder="${z}" numberingType="PICTURE" textWrap="IN_FRONT_OF_TEXT" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="${id}" ratio="${ratio}">`;
    s += this.shapeHead(w, h) + line + fill;
    s += '<hp:shadow type="NONE" color="#B2B2B2" offsetX="0" offsetY="0" alpha="0"/>';
    s += `<hp:drawText lastWidth="${w}" name="" editable="0">`;
    s += `<hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="${vAlign}" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">`;
    (t.text || '').replace(/\r\n/g, '\n').split('\n').forEach((l, i) => {
      const sid = i === 0 && styles.title !== null ? styles.title : styles.body;
      s += `<hp:p id="${i}" paraPrIDRef="${sid}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${sid}">`;
      s += l ? `<hp:t>${this.x(l)}</hp:t>` : '<hp:t/>';
      s += '</hp:run></hp:p>';
    });
    const pad = this.u(st.padMm);
    s += `</hp:subList><hp:textMargin left="${pad}" right="${pad}" top="${pad}" bottom="${pad}"/></hp:drawText>`;
    s += `<hc:pt0 x="0" y="0"/><hc:pt1 x="${w}" y="0"/><hc:pt2 x="${w}" y="${h}"/><hc:pt3 x="0" y="${h}"/>`;
    s += this.shapeTail(x, y, w, h) + '</hp:rect>';
    return s;
  },
};
