// Compte rendu d'une séance : texte, comparaison et proposition pour la suite. Des règles simples, sans IA. Testé par test.js.
(function (root) {
  const node = typeof module !== 'undefined', L = node ? require('./lib.js') : root.Lib, S = node ? require('./stats.js') : root.Stats;
  const nb = v => L.kg(v), plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  const short = s => S.day(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const mass = v => Math.round(v).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0') + '\u00a0kg';
  const done = e => e.name && e.sets.some(t => L.num(t.reps) || L.num(t.kg));
  const reps = sets => sets.reduce((n, t) => n + L.num(t.reps), 0), timed = sets => sets.some(t => t.u === 's');
  const load = s => s.exos.reduce((v, e) => v + S.volume(e.sets), 0);
  const val = (v, u) => u === 's' ? (v >= 120 && v % 60 === 0 ? v / 60 + ' min' : v + ' s') : nb(v) + ' ' + u;

  // Les notes rangées par la dictée : À surveiller, Prochaine séance, Remarques.
  function readNotes(t) {
    const o = { pain: [], next: [], other: [] }; let k = 'other';
    for (const l of String(t || '').split('\n').map(x => x.trim()).filter(Boolean)) {
      const h = { 'a surveiller': 'pain', 'prochaine seance': 'next', remarques: 'other' }[L.norm(l.replace(/\s*:$/, ''))];
      if (h) k = h; else o[k].push(l.replace(/^- /, ''));
    }
    return o;
  }
  function evolution(sets, last) {
    if (!last) return 'Première fois';
    const d = L.top(sets) - L.top(last), sign = n => (n > 0 ? '+' : '−');
    if (d) return `${sign(d)}${nb(Math.abs(d))} kg`;
    const r = reps(sets) - reps(last); return r ? `${sign(r)}${nb(Math.abs(r))} ${timed(sets) ? 's' : 'rép.'}` : 'Identique';
  }
  // Zone douloureuse : muscles pour lesquels on n'augmente pas la charge. Zone inconnue : tous.
  const ZONES = [[/genou|cheville|hanche|cuisse|quadri|mollet|jambe|pied/, ['Cuisses', 'Fessiers et ischios', 'Mollets', 'Cardio']], [/ischio|fess/, ['Cuisses', 'Fessiers et ischios', 'Cardio']], [/epaule|coude|poignet|bras|pec|trapeze|cervical|nuque|main/, ['Épaules', 'Pectoraux', 'Bras', 'Dos']], [/dos|lombaire/, ['Dos', 'Cuisses', 'Fessiers et ischios', 'Abdominaux']]];
  function hurts(name, pain) {
    const m = S.muscle(name), text = pain.map(L.norm);
    return text.some(p => { const z = ZONES.filter(q => q[0].test(p.replace(/souleve\S*|developpe\S*/g, ''))); return p.startsWith(L.norm(name) + ' :') || !z.length || m === 'Autres' || z.some(q => q[1].includes(m)); });
  }
  const step = (name, kg) => { const legs = /Cuisses|Fessiers/.test(S.muscle(name)); return legs && kg >= 100 ? 5 : L.isBar(name) || kg >= 25 ? 2.5 : 1; };
  // Objectif dicté par le coach (« on monte à 72 au squat ») : il passe avant le calcul.
  function goal(name, next) {
    for (const l of next) { const t = L.norm(l).replace(/’/g, "'"), m = /(?:^| )(?:a|vise|viser|passe|charge de) (\d+(?:[.,]\d+)?)(?![.,]?\d| ?(?:rep|serie|fois|min|sec|s\b|%))/.exec(t); if (m && t.includes(L.norm(name)) && !/baiss|redescend|descend/.test(t)) return L.num(m[1]); }
    return 0;
  }
  function propose(e, last, ctx) {
    const top = L.top(e.sets), t = timed(e.sets), sets = e.sets.filter(q => L.num(q.reps) || L.num(q.kg)), bump = (f, k) => L.setsText(sets.map(q => ({ ...q, [k]: f(q) })));
    const same = L.setsText(sets) || (top ? nb(top) + ' kg' : ''), said = goal(e.name, ctx.next), hurt = hurts(e.name, ctx.pain) && ctx.pain.length;
    const at = v => bump(q => L.num(q.kg) === top ? nb(v) : q.kg, 'kg') || nb(v) + ' kg';
    if (said > top * .5 && said < top * 1.6) return { todo: at(said), why: 'Objectif que tu as donné.' + (hurt ? ' Attention, une gêne est notée.' : said > top * 1.1 ? ` Hausse importante : +${nb(said - top)} kg.` : '') };
    if (hurt) return { todo: same, why: 'Gêne signalée : ne pas augmenter, adapter ou remplacer si elle revient.' };
    if (ctx.difficulty >= 9) return { todo: same, why: `Séance jugée très dure (${ctx.difficulty}/10) : garder la même chose.` };
    if (!last) return { todo: same, why: 'Première fois : confirmer avant d\'augmenter.' };
    const d = top - L.top(last), r = reps(e.sets) - reps(last);
    if (d > 0) return { todo: same, why: `Charge augmentée de ${nb(d)} kg cette fois : la consolider.` };
    if (d < 0) return { todo: same, why: `Charge plus légère que la dernière fois (${nb(L.top(last))} kg) : stabiliser avant de remonter.` };
    if (r < 0) return { todo: same, why: `${nb(-r)} ${t ? 's' : 'répétition' + (r < -1 ? 's' : '')} de moins que la dernière fois : viser ${L.setsText(last)}.` };
    if (top) { const i = step(e.name, top); return { todo: at(top + i), why: `Charge tenue deux fois de suite : +${nb(i)} kg.` }; }
    if (t) { const i = reps(e.sets) >= 300 ? 60 : 5; return { todo: bump(q => String(L.num(q.reps) + i), 'reps'), why: `Durée tenue deux fois de suite : +${val(i, 's').replace('60 s', '1 min')} par série.` }; }
    return { todo: bump(q => String(L.num(q.reps) + 1), 'reps') || same, why: 'Répétitions tenues deux fois de suite : +1 par série.' };
  }

  // Ne regarde que les séances jusqu'à celle-ci, pour qu'un ancien compte rendu reste juste.
  function past(state, s) { return { sessions: L.ofClient(state, s.clientId).filter(x => x.id === s.id || x.date < s.date || (x.date === s.date && x.created < s.created)) }; }
  function table(state, s) { const p = past(state, s); return s.exos.filter(done).map(e => { const l = L.lastPerf(p, s, e.name); return { name: e.name, now: L.setsText(e.sets) || nb(L.top(e.sets)) + ' kg', last: l ? `${L.setsText(l.sets)} (${S.day(l.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })})` : '', evo: evolution(e.sets, l && l.sets) }; }); }
  function charts(state, s) {
    const p = past(state, s), seen = new Set(), out = [];
    for (const e of s.exos.filter(done)) { const k = L.norm(e.name); if (seen.has(k)) continue; seen.add(k); const x = S.exercise(p, s.clientId, e.name); if (new Set(x.pts.map(q => q.v)).size > 1) out.push({ kind: 'line', title: `${e.name} : ${x.unit === 'kg' ? 'charge max' : x.unit === 's' ? 'meilleure durée' : 'meilleure série'}`, unit: x.unit, pts: x.pts.slice(-30).map(q => ({ date: q.date, v: q.v })) }); }
    const v = p.sessions.map(x => ({ date: x.date, v: load(x) })).filter(x => x.v > 0).slice(-12);
    return [...out.sort((a, b) => b.pts.length - a.pts.length).slice(0, 4), ...(v.length > 1 ? [{ kind: 'bars', title: 'Total soulevé par séance', unit: 'kg', pts: v }] : [])];
  }
  const sig = s => JSON.stringify([s.date, s.min, s.exos.map(e => [e.name, e.note, e.sets.map(t => [t.kg, t.reps])]), s.notes, s.fb]);
  function build(state, s) {
    const p = past(state, s), ex = s.exos.filter(done), n = readNotes(s.notes), f = s.fb, prev = p.sessions[p.sessions.length - 2], first = p.sessions[0];
    const count = ex.reduce((k, e) => k + e.sets.filter(t => L.num(t.reps) || L.num(t.kg)).length, 0), now = load(s), was = prev ? load(prev) : 0;
    const intro = [`${L.num(s.min) ? `${L.num(s.min)} minutes, ` : ''}${plural(ex.length, 'exercice')}, ${plural(count, 'série')}.${now ? ` Total soulevé : ${mass(now)}.` : ''}`];
    if (prev) intro.push(`${p.sessions.length}e séance suivie depuis le ${short(first.date)}. La précédente date du ${short(prev.date)}${now && was ? `, avec ${mass(was)} soulevés` : ''}.`); else intro.push('Première séance suivie : elle sert de point de départ.');
    const prog = [], names = new Set();
    for (const e of ex) {
      const k = L.norm(e.name); if (names.has(k)) continue; names.add(k);
      const { unit, pts } = S.exercise(p, s.clientId, e.name); if (pts.length < 2) continue;
      const z = pts[pts.length - 1], a = pts[0], best = Math.max(...pts.slice(0, -1).map(q => q.v)), d = z.v - a.v;
      prog.push(`${e.name} : ${val(z.v, unit)}, ${d ? `soit ${d > 0 ? '+' : '−'}${val(Math.abs(d), unit)}` : 'stable'} depuis le ${short(a.date)}.${z.v > best ? ' Nouveau record.' : ''}`);
    }
    const watch = [...n.pain];
    if (f) watch.push(`Retour du client : difficulté ${f.difficulty}/10, ressenti ${String(f.feeling).toLowerCase()}, courbatures ${String(f.level).toLowerCase()}${(f.zones || []).length ? ` (${f.zones.join(', ').toLowerCase()})` : ''}.${f.note ? ` « ${f.note} »` : ''}`);
    const ctx = { pain: n.pain, next: n.next, difficulty: f ? f.difficulty : 0 };
    const plan = [], had = new Set(); for (const e of ex) { const k = L.norm(e.name); if (had.has(k)) continue; had.add(k); const l = L.lastPerf(p, s, e.name); plan.push({ name: e.name, ...propose(e, l && l.sets, ctx) }); }
    const after = [...n.next, 'Si toutes les séries sont tenues proprement, monter d\'un cran à la séance d\'après. Sinon, garder la même charge.'];
    if (p.sessions.length > 3) {
      const o = S.overview(p, s.clientId, '8s', S.day(s.date)).muscles.map(m => m[0]), miss = ['Cuisses', 'Fessiers et ischios', 'Dos', 'Pectoraux', 'Épaules', 'Abdominaux'].filter(m => !o.includes(m));
      if (miss.length && !o.includes('Autres')) after.push(`Peu ou pas travaillé en exercice principal sur les 8 dernières semaines : ${miss.join(', ').toLowerCase()}.`);
    }
    return { v: 1, sig: sig(s), intro: intro.join('\n'), progress: prog.join('\n') || 'Pas encore de comparaison possible : ces exercices sont notés pour la première fois.', watch: watch.join('\n') || 'Rien à signaler.', remarks: n.other.join('\n'), plan, after: after.join('\n') };
  }
  const api = { build, table, charts, sig, readNotes, propose };
  if (node) module.exports = api; else root.Report = api;
})(this);
