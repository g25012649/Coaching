// Graphiques SVG du suivi. Toucher ou glisser sur un graphique affiche la valeur au-dessus.
(function (root) {
  const S = root.Stats, W = 340, H = 176, T = 12, B = 148, R = 334;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nb = v => (Math.round(v * 100) / 100).toLocaleString('fr-FR');
  const f1 = n => Math.round(n * 10) / 10;
  // items : { v, label (axe), full (lecture), value (texte lu) }
  function frame(items, o, draw) {
    const vs = items.map(i => i.v), tk = o.ticks || S.ticks(Math.min(...vs), Math.max(...vs), o.zero), lo = tk[0], hi = tk[tk.length - 1];
    const left = Math.max(...tk.map(t => nb(t).length)) * 7 + 10, Y = v => f1(B - (v - lo) * (B - T) / (hi - lo));
    const { marks, X, edge } = draw(left, Y);
    const last = items.length - 1, every = Math.ceil(items.length / 6);
    const shown = items.map((it, i) => o.all ? (last - i) % every === 0 : i === 0 || i === last);
    const labels = items.map((it, i) => shown[i] && it.label ? `<text x="${o.all ? X[i] : i ? R : left + 6}" y="168" text-anchor="${o.all ? 'middle' : i ? 'end' : 'start'}">${esc(it.label)}</text>` : '').join('');
    const hits = items.map((it, i) => { const a = i ? (X[i - 1] + X[i]) / 2 : edge[0], b = i < last ? (X[i] + X[i + 1]) / 2 : edge[1]; return `<rect class="hit" x="${f1(a)}" y="0" width="${f1(Math.max(1, b - a))}" height="${H}" data-x="${X[i]}" data-v="${esc(it.value)}" data-l="${esc(it.full)}"/>`; }).join('');
    const z = items[o.start ?? last];
    return `<figure class="plot"><figcaption><h3>${esc(o.title)}</h3><p class="read" aria-live="polite"><strong>${esc(z.value)}</strong> <span>${esc(z.full)}</span></p></figcaption>
      <svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${esc(o.title)}. ${esc(items.map(i => i.full + ' : ' + i.value).join(', '))}">
      ${tk.map(t => `<line class="grid" x1="${left}" x2="${R}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${left - 6}" y="${Y(t) + 4}" text-anchor="end">${nb(t)}</text>`).join('')}
      <line class="cursor" x1="0" x2="0" y1="${T}" y2="${B}" visibility="hidden"/>${marks}${labels}${hits}</svg></figure>`;
  }
  function line(items, o) {
    return frame(items, o, (left, Y) => {
      const a = left + 8, b = R - 8, t = items.map(i => +S.day(i.date)), span = t[t.length - 1] - t[0];
      const X = t.map(q => f1(span ? a + (q - t[0]) * (b - a) / span : (a + b) / 2)), P = items.map((it, i) => X[i] + ' ' + Y(it.v));
      const dots = items.length > 20 ? [items.length - 1] : items.map((_, i) => i);
      return { X, edge: [left, W], marks: `${items.length > 1 ? `<path class="line" d="M${P.join('L')}"/>` : ''}${dots.map(i => `<circle cx="${X[i]}" cy="${Y(items[i].v)}" r="4.5"/>`).join('')}` };
    });
  }
  function bars(items, o) {
    return frame(items, { ...o, zero: true, all: true }, (left, Y) => {
      const slot = (R - left) / items.length, w = Math.min(24, slot - 4), X = items.map((_, i) => f1(left + slot * (i + .5)));
      return { X, edge: [left, W], marks: items.map((it, i) => { const y = Y(it.v), h = B - y, r = Math.min(4, h), x = f1(X[i] - w / 2), e = f1(x + w); return h > 0 ? `<path class="bar" d="M${x} ${B}V${y + r}Q${x} ${y} ${x + r} ${y}H${e - r}Q${e} ${y} ${e} ${y + r}V${B}Z"/>` : ''; }).join('') };
    });
  }
  // Barres horizontales : tout est écrit, rien à toucher.
  function rank(rows, o) {
    const max = Math.max(...rows.map(r => r[1]));
    return `<figure class="plot"><figcaption><h3>${esc(o.title)}</h3></figcaption><ul class="rank">${rows.map(([n, v]) => `<li><span>${esc(n)}</span><svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true"><rect class="bar" width="${f1(Math.max(1, v * 100 / max))}" height="12"/></svg><b>${esc(o.text(v))}</b></li>`).join('')}</ul></figure>`;
  }
  function spark(pts) {
    if (pts.length < 2) return '';
    const p = pts.slice(-12), v = p.map(q => q.v), lo = Math.min(...v), hi = Math.max(...v), P = v.map((k, i) => [f1(4 + i * 64 / (p.length - 1)), f1(hi === lo ? 14 : 23 - (k - lo) * 18 / (hi - lo))]);
    return `<svg class="spark" viewBox="0 0 72 28" aria-hidden="true"><path d="M${P.map(q => q.join(' ')).join('L')}"/><circle cx="${P[P.length - 1][0]}" cy="${P[P.length - 1][1]}" r="3"/></svg>`;
  }
  function pick(svg, hit) {
    if (!hit) return; svg.querySelectorAll('.hit.on').forEach(h => h.classList.remove('on')); hit.classList.add('on');
    const c = svg.querySelector('.cursor'), r = svg.closest('.plot').querySelector('.read');
    c.setAttribute('x1', hit.dataset.x); c.setAttribute('x2', hit.dataset.x); c.setAttribute('visibility', 'visible');
    r.querySelector('strong').textContent = hit.dataset.v; r.querySelector('span').textContent = hit.dataset.l;
  }
  const move = e => { const s = e.target.closest && e.target.closest('.plot svg'); if (!s || !s.querySelector('.hit')) return; const t = document.elementFromPoint(e.clientX, e.clientY); if (t && t.classList.contains('hit') && s.contains(t)) pick(s, t); };
  document.addEventListener('pointerdown', move); document.addEventListener('pointermove', move);
  document.addEventListener('keydown', e => {
    const s = e.target.closest && e.target.closest('.plot svg'), d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!s || !d) return;
    const h = [...s.querySelectorAll('.hit')], i = h.findIndex(x => x.classList.contains('on')); e.preventDefault(); pick(s, h[Math.max(0, Math.min(h.length - 1, (i < 0 ? h.length - 1 : i) + d))]);
  });
  root.Charts = { line, bars, rank, spark, nb };
})(this);
