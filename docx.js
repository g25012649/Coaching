// Fabrique un fichier Word (.docx) modifiable, sans dépendance. Un .docx est un zip de fichiers XML.
(function (root) {
  const node = typeof module !== 'undefined', S = node ? require('./stats.js') : root.Stats, enc = new TextEncoder();
  const x = s => String(s ?? '').replace(/[^\t\n\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TAB = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = 0xFFFFFFFF; for (const v of b) c = TAB[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const parts = [], dir = []; let at = 0;
    for (const [name, data] of files) {
      const n = enc.encode(name), b = typeof data === 'string' ? enc.encode(data) : data, c = crc(b);
      // version, noms en UTF-8, sans compression, date fixe
      const h = new DataView(new ArrayBuffer(26)); h.setUint16(0, 20, true); h.setUint16(2, 0x0800, true); h.setUint16(4, 0, true); h.setUint16(6, 0, true); h.setUint16(8, 0x21, true); h.setUint32(10, c, true); h.setUint32(14, b.length, true); h.setUint32(18, b.length, true); h.setUint16(22, n.length, true); h.setUint16(24, 0, true);
      const mid = new Uint8Array(h.buffer), tail = new DataView(new ArrayBuffer(14)); tail.setUint32(10, at, true);
      parts.push(Uint8Array.of(80, 75, 3, 4), mid, n, b); dir.push(Uint8Array.of(80, 75, 1, 2, 20, 0), mid, new Uint8Array(tail.buffer), n);
      at += 30 + n.length + b.length;
    }
    const size = dir.reduce((s, d) => s + d.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
    const all = [...parts, ...dir, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of all) { out.set(p, o); o += p.length; } return out;
  }
  const run = (t, b) => `<w:r>${b ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
  const para = (t, style, b) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}${run(t, b)}</w:p>`;
  const WIDE = 9638;
  function table(head, rows, widths) {
    const w = widths.map(v => Math.round(v * WIDE)), cell = (t, i, h) => `<w:tc><w:tcPr><w:tcW w:w="${w[i]}" w:type="dxa"/>${h ? '<w:shd w:val="clear" w:color="auto" w:fill="F1F4F9"/>' : ''}</w:tcPr>${para(t, 'Cellule', h || i === 0)}</w:tc>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="${WIDE}" w:type="dxa"/><w:tblBorders>${['top', 'bottom', 'insideH'].map(s => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="C9D1DD"/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${w.map(v => `<w:gridCol w:w="${v}"/>`).join('')}</w:tblGrid><w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>${head.map((t, i) => cell(t, i, true)).join('')}</w:tr>${rows.map(r => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((t, i) => cell(t, i)).join('')}</w:tr>`).join('')}</w:tbl>`;
  }
  function image(id, title) {
    const cx = 5760000, cy = Math.round(cx * 420 / 900);
    return `<w:p><w:pPr><w:jc w:val="left"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Graphique ${id}" descr="${x(title)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="g${id}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="g${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  }
  // blocks : ['title'|'sub'|'h'|'cap', texte], ['text', texte sur plusieurs lignes], ['table', entêtes, lignes, largeurs], ['image', titre, octets PNG]
  function make(blocks) {
    const img = []; let body = '';
    for (const [k, a, b, c] of blocks) {
      if (k === 'text') body += String(a).split('\n').filter(l => l.trim()).map(l => para(l)).join('');
      else if (k === 'table') body += table(a, b, c) + '<w:p/>';
      else if (k === 'image') { img.push(b); body += image(img.length, a); }
      else body += para(a, { title: 'Title', sub: 'Subtitle', h: 'Heading1', cap: 'Heading2' }[k]);
    }
    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const st = (id, name, size, color, before, after, extra = '', p = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr>${p}<w:spacing w:before="${before}" w:after="${after}"/>${/^heading (\d)/.test(name) ? `<w:outlineLvl w:val="${name.slice(-1) - 1}"/>` : ''}</w:pPr><w:rPr>${extra}<w:color w:val="${color}"/><w:sz w:val="${size}"/></w:rPr></w:style>`;
    return zip([
      ['[Content_Types].xml', `${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`],
      ['_rels/.rels', `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`],
      ['word/document.xml', `${H}<w:document ${NS} xmlns:r="${R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`],
      ['word/_rels/document.xml.rels', `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="s1" Type="${R}/styles" Target="styles.xml"/>${img.map((_, i) => `<Relationship Id="g${i + 1}" Type="${R}/image" Target="media/g${i + 1}.png"/>`).join('')}</Relationships>`],
      ['word/styles.xml', `${H}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:sz w:val="21"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${st('Title', 'Title', 40, '1D3F86', 0, 40, '<w:b/>')}${st('Subtitle', 'Subtitle', 23, '566176', 0, 240)}${st('Heading1', 'heading 1', 27, '1D3F86', 320, 120, '<w:b/>', '<w:keepNext/>')}${st('Heading2', 'heading 2', 21, '141D2E', 160, 60, '<w:b/>', '<w:keepNext/>')}${st('Cellule', 'Cellule', 19, '141D2E', 50, 50)}</w:styles>`],
      ...img.map((b, i) => [`word/media/g${i + 1}.png`, b])
    ]);
  }
  // Dessin direct sur canvas : la page interdit les images data: et blob:, un SVG ne pourrait pas y être converti.
  function png(chart) {
    const W = 900, H = 420, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), p = chart.pts, bars = chart.kind === 'bars';
    const nb = v => (Math.round(v * 100) / 100).toLocaleString('fr-FR'), day = d => S.day(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    const vs = p.map(q => q.v), tk = S.ticks(Math.min(...vs), Math.max(...vs), bars), lo = tk[0], hi = tk[tk.length - 1], T = 44, B = H - 54;
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.font = '24px Barlow, Arial, sans-serif';
    const L0 = Math.max(...tk.map(t => g.measureText(nb(t)).width)) + 18, R = W - 16, Y = v => B - (v - lo) * (B - T) / (hi - lo);
    g.textBaseline = 'middle'; tk.forEach(t => { g.strokeStyle = '#dde3ec'; g.lineWidth = 2; g.beginPath(); g.moveTo(L0, Y(t)); g.lineTo(R, Y(t)); g.stroke(); g.fillStyle = '#566176'; g.textAlign = 'right'; g.fillText(nb(t), L0 - 12, Y(t)); });
    const t = p.map(q => +S.day(q.date)), span = t[t.length - 1] - t[0], slot = (R - L0) / p.length, X = p.map((_, i) => bars ? L0 + slot * (i + .5) : span ? L0 + 30 + (t[i] - t[0]) * (R - L0 - 80) / span : L0 + 30);
    g.fillStyle = g.strokeStyle = '#2458c5';
    if (bars) p.forEach((q, i) => { const w = Math.min(56, slot - 10); g.beginPath(); if (g.roundRect) g.roundRect(X[i] - w / 2, Y(q.v), w, B - Y(q.v), [8, 8, 0, 0]); else g.rect(X[i] - w / 2, Y(q.v), w, B - Y(q.v)); g.fill(); });
    else { g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X[i], Y(q.v))); g.stroke(); p.forEach((q, i) => { g.beginPath(); g.arc(X[i], Y(q.v), 9, 0, 7); g.fill(); }); }
    const e = p.length - 1, clamp = (s, a) => Math.min(R - g.measureText(s).width / 2, Math.max(L0 + g.measureText(s).width / 2, a));
    g.textAlign = 'center'; g.fillStyle = '#566176'; [0, e].forEach(i => { const s = day(p[i].date); g.fillText(s, clamp(s, X[i]), H - 24); });
    g.fillStyle = '#141d2e'; g.font = '600 26px Barlow, Arial, sans-serif'; (bars ? [e] : [0, e]).forEach(i => { const s = nb(p[i].v) + ' ' + chart.unit; g.fillText(s, clamp(s, X[i]), Y(p[i].v) - 26); });
    const b = atob(c.toDataURL('image/png').split(',')[1]), out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i); return out;
  }
  const api = { make, png, zip };
  if (node) module.exports = api; else root.Docx = api;
})(this);
