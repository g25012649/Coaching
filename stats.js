// Chiffres de suivi d'un client, sans affichage. Testé par test.js.
(function (root) {
  const L = typeof module !== 'undefined' ? require('./lib.js') : root.Lib;
  const PERIODS = [['8s', '8 semaines', 'week', 8], ['6m', '6 mois', 'month', 6], ['1a', '1 an', 'month', 12]];
  const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  // Muscle principal, du mot le plus précis au plus général.
  const MUSCLES = [
    ['Mollets', /mollet/], ['Abdominaux', /gainage|planche|crunch|abdo|releves? de (?:jambe|buste)/],
    ['Cardio', /\bvelo|rameur|tapis|elliptique|corde|burpee|course/],
    ['Fessiers et ischios', /souleve|deadlift|leg curl|ischio|hip thrust|fessier|good morning|swing|abduct/],
    ['Cuisses', /squat|presse|fente|leg extension|quadri|adduct|step|chaise/],
    ['Épaules', /militaire|lateral|oiseau|epaule|face pull|tirage menton/],
    ['Bras', /curl|triceps|biceps|barre au front/], ['Dos', /traction|tirage|rowing|dos\b|pull/],
    ['Pectoraux', /developpe|pompe|dips|ecarte|pec|butterfly/]
  ];
  const muscle = name => (MUSCLES.find(m => m[1].test(L.norm(name))) || ['Autres'])[0];
  const done = t => L.num(t.reps) > 0 || L.num(t.kg) > 0;
  const volume = sets => sets.reduce((v, t) => v + (t.u === 's' ? 0 : L.num(t.reps) * L.num(t.kg)), 0);

  function buckets(period, today = new Date()) {
    const [, , unit, n] = PERIODS.find(p => p[0] === period) || PERIODS[0];
    return Array.from({ length: n }, (_, i) => {
      const k = n - 1 - i, back = (today.getDay() + 6) % 7;
      return { from: L.today(unit === 'week' ? new Date(today.getFullYear(), today.getMonth(), today.getDate() - back - 7 * k) : new Date(today.getFullYear(), today.getMonth() - k, 1)), unit, v: 0 };
    });
  }
  const fill = (list, b, f) => { list.forEach(s => { const x = b.filter(q => q.from <= s.date).pop(); if (x) x.v += f(s); }); return b; };
  const sVolume = s => s.exos.reduce((v, e) => v + volume(e.sets), 0);

  function overview(state, clientId, period, today = new Date()) {
    const from = buckets(period, today)[0].from, list = L.ofClient(state, clientId).filter(s => s.date >= from);
    const rated = list.filter(s => s.fb && s.fb.difficulty), lifted = list.filter(s => sVolume(s) > 0), groups = {};
    list.forEach(s => s.exos.forEach(e => { const n = e.sets.filter(done).length; if (n) { const m = muscle(e.name); groups[m] = (groups[m] || 0) + n; } }));
    const grouped = lifted.length > 12;
    return {
      from, count: list.length, volume: list.reduce((v, s) => v + sVolume(s), 0),
      difficulty: rated.length ? rated.reduce((v, s) => v + s.fb.difficulty, 0) / rated.length : null,
      frequency: fill(list, buckets(period, today), () => 1),
      load: grouped ? fill(list, buckets(period, today), sVolume) : lifted.map(s => ({ date: s.date, v: sVolume(s) })), grouped,
      muscles: Object.entries(groups).sort((a, b) => b[1] - a[1]),
      effort: rated.map(s => ({ date: s.date, v: s.fb.difficulty, feeling: s.fb.feeling }))
    };
  }
  // Un point par jour. kind : 'top' (charge max, sinon répétitions ou durée) ou 'vol' (kg soulevés).
  function exercise(state, clientId, name, kind = 'top', from = '') {
    const days = new Map();
    L.ofClient(state, clientId).filter(s => s.date >= from).forEach(s => s.exos.filter(e => L.norm(e.name) === L.norm(name)).forEach(e => { const t = e.sets.filter(done); if (t.length) days.set(s.date, [...(days.get(s.date) || []), ...t]); }));
    const all = [...days], unit = kind === 'vol' || all.some(d => L.top(d[1]) > 0) ? 'kg' : all.some(d => d[1].some(t => t.u === 's')) ? 's' : 'rép.';
    return { unit, pts: all.map(([date, t]) => ({ date, sets: t, v: kind === 'vol' ? volume(t) : unit === 'kg' ? L.top(t) : Math.max(...t.map(q => L.num(q.reps))) })).filter(p => p.v > 0) };
  }
  function names(state, clientId) {
    const n = new Map();
    L.ofClient(state, clientId).forEach(s => s.exos.forEach(e => { if (!e.name || !e.sets.some(done)) return; const k = L.norm(e.name), x = n.get(k) || { name: e.name, n: 0 }; x.n++; n.set(k, x); }));
    return [...n.values()].sort((a, b) => b.n - a.n).map(x => x.name);
  }
  // Graduations rondes couvrant [lo, hi]
  function ticks(lo, hi, zero) {
    if (zero) lo = 0; if (hi <= lo) { const p = Math.max(1, lo * .1); hi = lo + p; lo = zero ? 0 : Math.max(0, lo - p); }
    const raw = (hi - lo) / 3, m = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(x => x * m).find(x => x >= raw - 1e-9);
    const a = Math.floor(lo / step + 1e-9) * step, out = []; for (let v = a; ; v += step) { out.push(Math.round(v * 1000) / 1000); if (v >= hi - 1e-9) break; } return out;
  }
  const api = { PERIODS, day, muscle, volume, buckets, overview, exercise, names, ticks };
  if (typeof module !== 'undefined') module.exports = api; else root.Stats = api;
})(this);
