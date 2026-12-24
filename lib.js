// Logique sans affichage : testée par test.js, utilisée par app.js.
(function (root) {
  const FEEL = ['Épuisé', 'Fatigué', 'Correct', 'Bien', 'En pleine forme'];
  const ZONES = ['Épaules', 'Pectoraux', 'Dos', 'Bras', 'Abdos', 'Lombaires', 'Fessiers', 'Quadriceps', 'Ischios', 'Mollets'];
  const LEVEL = ['Aucune', 'Légères', 'Modérées', 'Fortes'];
  // [nom, se fait à la barre olympique]
  const EXOS = [
    ['Squat', 1], ['Squat avant', 1], ['Soulevé de terre', 1], ['Soulevé de terre roumain', 1], ['Développé couché', 1],
    ['Développé incliné', 1], ['Développé militaire', 1], ['Rowing barre', 1], ['Hip thrust', 1], ['Développé haltères', 0],
    ['Tractions', 0], ['Tirage vertical', 0], ['Tirage horizontal', 0], ['Rowing haltère', 0], ['Dips', 0], ['Pompes', 0],
    ['Presse à cuisses', 0], ['Fentes', 0], ['Squat bulgare', 0], ['Leg extension', 0], ['Leg curl', 0], ['Mollets debout', 0],
    ['Élévations latérales', 0], ['Oiseau', 0], ['Écartés', 0], ['Curl biceps', 0], ['Curl marteau', 0],
    ['Extension triceps', 0], ['Face pull', 0], ['Gainage', 0], ['Relevé de jambes', 0], ['Goblet squat', 0], ['Hack squat', 0], ['Crunch', 0], ['Vélo', 0], ['Rameur', 0], ['Tapis de course', 0]
  ];
  const norm = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const isBar = name => EXOS.some(e => e[1] && norm(e[0]) === norm(name));
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) && n >= 0 ? n : 0; };
  const kg = n => String(Math.round(n * 100) / 100).replace('.', ',');
  const pad = n => String(n).padStart(2, '0');
  const today = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function plates(total) {
    let side = (total - 20) / 2; const out = [];
    if (side < 0) return null;
    for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (side >= p - 1e-9) { out.push(p); side -= p; }
    return side > 1e-9 ? null : out;
  }
  const time = v => v >= 120 && v % 60 === 0 ? v / 60 + ' min' : v + ' s';
  // « 4 × 8 à 60 kg, 1 × 6 à 65 kg »
  function setsText(sets) {
    const g = [];
    for (const s of sets) {
      const r = num(s.reps), k = num(s.kg); if (!r) continue;
      const l = g[g.length - 1];
      if (l && l.r === r && l.k === k && l.u === s.u) l.n++; else g.push({ n: 1, r, k, u: s.u });
    }
    return g.map(x => `${x.n} × ${x.u === 's' ? time(x.r) : kg(x.r)}${x.k ? ` à ${kg(x.k)} kg` : ''}`).join(', ');
  }
  const top = sets => sets.reduce((m, s) => Math.max(m, num(s.kg)), 0);
  const byDate = (a, b) => a.date.localeCompare(b.date) || a.created - b.created;
  const ofClient = (state, id) => state.sessions.filter(s => s.clientId === id).sort(byDate);
  function lastPerf(state, session, name) {
    const prev = ofClient(state, session.clientId).filter(s => s.id !== session.id && byDate(s, session) < 0).reverse();
    for (const s of prev) { const x = s.exos.find(e => norm(e.name) === norm(name) && setsText(e.sets)); if (x) return { date: s.date, sets: x.sets }; }
    return null;
  }
  // Charge max par séance ; sans charge, meilleur nombre de répétitions ou de secondes.
  function progress(state, clientId, name) {
    const all = ofClient(state, clientId).map(s => ({ date: s.date, sets: s.exos.filter(e => norm(e.name) === norm(name)).flatMap(e => e.sets).filter(t => num(t.reps) || num(t.kg)) })).filter(p => p.sets.length);
    const unit = all.some(p => top(p.sets) > 0) ? 'kg' : all.some(p => p.sets.some(t => t.u === 's')) ? 's' : 'rép.';
    return { unit, pts: all.map(p => ({ date: p.date, v: unit === 'kg' ? top(p.sets) : Math.max(...p.sets.map(t => num(t.reps))) })).filter(p => p.v > 0) };
  }
  function phone(p) {
    let d = String(p || '').replace(/[^\d+]/g, '');
    if (d[0] === '+') return d.slice(1);
    if (d.startsWith('00')) return d.slice(2);
    return /^0\d{9}$/.test(d) ? '33' + d.slice(1) : d;
  }
  function pack(o) {
    const b = new TextEncoder().encode(JSON.stringify(o)); let s = ''; b.forEach(c => { s += String.fromCharCode(c); });
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unpack(t) {
    try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch (e) { return null; }
  }
  // Lien client : tout tient après le « # », que le navigateur n'envoie jamais au serveur.
  const clientLink = (base, s, client, coach) => base + '#c=' + pack([s.id, client.name.trim().split(/\s+/)[0] || '', coach.name || '', phone(coach.phone), s.date, s.exos.filter(e => e.name).map(e => [e.name, setsText(e.sets), e.note || '']), s.comment || '']);
  function readClientLink(t) {
    const a = unpack(t); if (!Array.isArray(a) || !/^[a-z0-9]{6,20}$/.test(a[0]) || !Array.isArray(a[5])) return null;
    return { id: a[0], first: String(a[1] || ''), coach: String(a[2] || ''), phone: phone(a[3]), date: /^\d{4}-\d\d-\d\d$/.test(a[4]) ? a[4] : '', exos: a[5].filter(Array.isArray).map(e => e.slice(0, 3).map(x => String(x ?? ''))), comment: String(a[6] || '') };
  }
  function replyText(id, f) {
    const zones = ZONES.filter(z => f.zones.includes(z));
    let t = `Mon retour de séance\nDifficulté : ${f.difficulty}/10\nRessenti : ${f.feeling}\nCourbatures : ${f.level.toLowerCase()}${zones.length ? ' (' + zones.join(', ').toLowerCase() + ')' : ''}\n`;
    if (f.note.trim()) t += `Remarque : ${f.note.trim().replace(/\s+/g, ' ')}\n`;
    const mask = zones.reduce((m, z) => m + 2 ** ZONES.indexOf(z), 0);
    return t + `Code : JUJU.${id}.${f.difficulty}.${FEEL.indexOf(f.feeling)}.${LEVEL.indexOf(f.level)}.${mask}`;
  }
  function readReply(t) {
    const m = /JUJU\.([a-z0-9]{6,20})\.(\d+)\.(\d)\.(\d)\.(\d+)/.exec(t || ''); if (!m) return null;
    const d = +m[2], feeling = FEEL[m[3]], level = LEVEL[m[4]];
    if (d < 1 || d > 10 || !feeling || !level) return null;
    return { id: m[1], fb: { difficulty: d, feeling, level, zones: ZONES.filter((z, i) => (+m[5] >> i) & 1), note: (/^Remarque : (.*)$/m.exec(t) || [])[1] || '' } };
  }
  function message(s, client, coach, base, dateText) {
    let t = `Salut ${client.name.trim().split(/\s+/)[0]} !\nVoici le récap de ta séance du ${dateText}.\n`;
    const ex = s.exos.filter(e => e.name).map(e => `- ${e.name}${setsText(e.sets) ? ' : ' + setsText(e.sets) : ''}`);
    if (ex.length) t += '\n' + ex.join('\n') + '\n';
    if ((s.comment || '').trim()) t += '\n' + s.comment.trim() + '\n';
    return t + (base ? `\nDis-moi comment tu l'as vécue, ça prend 20 secondes :\n${clientLink(base, s, client, coach)}` : `\nDis-moi : difficulté sur 10, ton ressenti, et tes courbatures (où et à quel point) ?`);
  }
  function validBackup(o) {
    return !!o && o.v === 1 && Array.isArray(o.clients) && Array.isArray(o.sessions) && !!o.coach && typeof o.coach === 'object' &&
      o.clients.every(c => c && typeof c.id === 'string' && typeof c.name === 'string') &&
      o.sessions.every(s => s && typeof s.id === 'string' && typeof s.clientId === 'string' && /^\d{4}-\d\d-\d\d$/.test(s.date) && Array.isArray(s.exos) && s.exos.every(e => e && typeof e.name === 'string' && Array.isArray(e.sets)));
  }
  const api = { FEEL, ZONES, LEVEL, EXOS, norm, isBar, num, kg, today, uid, plates, setsText, top, ofClient, lastPerf, progress, phone, clientLink, readClientLink, replyText, readReply, message, validBackup };
  if (typeof module !== 'undefined') module.exports = api; else root.Lib = api;
})(this);
