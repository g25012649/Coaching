const test = require('node:test'), a = require('node:assert/strict'), L = require('./lib.js'), St = require('./stats.js');
const S = (k, r) => ({ kg: k, reps: r });
test('disques par côté', () => { a.deepEqual(L.plates(100), [25, 15]); a.deepEqual(L.plates(20), []); a.equal(L.plates(15), null); a.equal(L.plates(61), null); a.deepEqual(L.plates(62.5), [20, 1.25]); });
test('séries regroupées, virgule acceptée', () => { a.equal(L.setsText([S('60', '8'), S('60', '8'), S('62,5', '6'), S('', '')]), '2 × 8 à 60 kg, 1 × 6 à 62,5 kg'); a.equal(L.setsText([S('', '12')]), '1 × 12'); });
const st = { sessions: [{ id: 'aaaaaa1', clientId: 'c', date: '2026-12-01', created: 1, exos: [{ name: 'squat', sets: [S(60, 8)] }] }, { id: 'aaaaaa2', clientId: 'c', date: '2026-12-08', created: 2, exos: [{ name: 'Squat', sets: [S(70, 5)] }] }, { id: 'aaaaaa3', clientId: 'autre', date: '2026-12-05', created: 3, exos: [{ name: 'Squat', sets: [S(200, 1)] }] }] };
test('dernière perf et progression, par client', () => { a.equal(L.lastPerf(st, st.sessions[1], 'Squat').date, '2026-12-01'); a.equal(L.lastPerf(st, st.sessions[0], 'Squat'), null); a.deepEqual(St.exercise(st, 'c', 'SQUAT').pts.map(p => p.v), [60, 70]); });
test('téléphone français', () => { a.equal(L.phone('06 12 34 56 78'), '33612345678'); a.equal(L.phone('+32 470'), '32470'); });
test('lien client aller-retour, accents et emoji', () => { const s = { ...st.sessions[0], comment: 'Génial 💪' }; const u = L.clientLink('https://x/', s, { name: 'Zoé Test' }, { name: 'Juju', phone: '0612345678' }); const r = L.readClientLink(u.split('#c=')[1]); a.equal(r.first, 'Zoé'); a.equal(r.comment, 'Génial 💪'); a.equal(r.exos[0][1], '1 × 8 à 60 kg'); a.equal(L.readClientLink('abc'), null); });
test('réponse client aller-retour', () => { const f = { difficulty: 8, feeling: 'Bien', level: 'Fortes', zones: ['Épaules', 'Mollets'], note: 'dos\nun peu raide' }; const r = L.readReply('[24/12] Zoé: ' + L.replyText('aaaaaa1', f)); a.equal(r.id, 'aaaaaa1'); a.deepEqual(r.fb, { ...f, note: 'dos un peu raide' }); a.equal(L.readReply('salut'), null); a.equal(L.readReply('JUJU.aaaaaa1.11.0.0.0'), null); });
test('sauvegarde invalide refusée', () => { a.equal(L.validBackup({ v: 1 }), false); a.equal(L.validBackup({ v: 1, coach: {}, clients: [], sessions: [] }), true); });

/* ---- séance racontée ---- */
const P = require('./parse.js');
const cl = [{ id: '1', name: 'Camille Durand' }, { id: '2', name: 'Zoé Martin' }];
const go = t => P.parse(t, { clients: cl, today: new Date(2026, 11, 24), isBar: L.isBar });
const sh = r => r.exos.map(e => e.name + ' ' + L.setsText(e.sets)).join(' | ');
test('nombres en lettres', () => { a.equal(P.words('quatre-vingt-dix, soixante et onze, cent vingt-deux, vingt et un, soixante-deux et demi, dix-huit, quatre fois huit'), '90, 71, 122, 21, 62,5, 18, 4 fois 8'); a.equal(P.words('une bonne séance, une série'), 'une bonne séance, 1 série'); });
const cas = {
  "Séance avec Camille, une heure. Squat, 4 séries de 8 à 60 kg, la dernière à 65. Développé couché 3 fois 10 à 40 kilos. Gainage 3 fois 45 secondes.": 'Squat 3 × 8 à 60 kg, 1 × 8 à 65 kg | Développé couché 3 × 10 à 40 kg | Gainage 3 × 45 s',
  "quatre séries de huit de soulevé de terre à quatre-vingt-dix kilos ensuite trois séries de douze de fentes à vingt kilos": 'Soulevé de terre 4 × 8 à 90 kg | Fentes 3 × 12 à 20 kg',
  "squat 10 à 50, 8 à 60, 6 à 70 kg puis kettlebell swing 4x12 à 16 kg": 'Squat 1 × 10 à 50 kg, 1 × 8 à 60 kg, 1 × 6 à 70 kg | Kettlebell swing 4 × 12 à 16 kg',
  "squat 4 séries de 8 à 60 kg développé couché 3 séries de 10 à 40 kg rowing barre 3 séries de 12 à 35 kg très fatigué": 'Squat 4 × 8 à 60 kg | Développé couché 3 × 10 à 40 kg | Rowing barre 3 × 12 à 35 kg',
  "tirage vertical 4 séries : 12, 10, 8, 8 à 45 kg": 'Tirage vertical 1 × 12 à 45 kg, 1 × 10 à 45 kg, 2 × 8 à 45 kg',
  "Squat 4x8 à 65 au lieu de 60. La prochaine fois on monte à 70.": 'Squat 4 × 8 à 65 kg',
  "Presse à cuisses 4 séries de 10 à 120 kg, puis 2 séries à 140 kg": 'Presse à cuisses 4 × 10 à 120 kg, 2 × 10 à 140 kg',
  "Squat 20 kg de chaque côté 4 séries de 6": 'Squat 4 × 6 à 60 kg',
  "Dips 3 séries de 8 à 12. Machine convergente 3 séries de 10 à 50 kg": 'Dips 3 × 8 | Machine convergente 3 × 10 à 50 kg',
  "Il a mal à l'épaule quand il fait du développé couché": ''
};
for (const t in cas) test('raconté : ' + t.slice(0, 50), () => a.equal(sh(go(t)), cas[t]));
test('client, date, durée et notes', () => {
  const r = go("Hier avec Zoé, séance d'une heure et quart. Squat 3 séries de 5 à 80 kg. Un peu mal au genou droit. La prochaine fois on monte à 85.");
  a.equal(r.client, '2'); a.equal(L.today(r.date), '2026-12-23'); a.equal(r.min, 75);
  a.match(r.notes, /À surveiller :\n- Un peu mal au genou droit/); a.match(r.notes, /Prochaine séance :\n- La prochaine fois on monte à 85/);
  a.equal(go('Séance avec Paul, squat 3 fois 5').newName, 'Paul');
  a.equal(go('Camille et Zoé').client, null);
});
test('prochaine séance sans ponctuation', () => {
  const r = go('squat 4 séries de 8 à 62,5 kg un peu mal au genou droit la prochaine fois on monte à 72 au squat'); a.equal(sh(r), 'Squat 4 × 8 à 62,5 kg'); a.match(r.notes, /surveiller :\n- Squat : un peu mal au genou droit\n/);
  a.equal(sh(go('squat 3 fois 5 à 80 kg on monte à 85 la prochaine fois')), 'Squat 3 × 5 à 80 kg');
});
test('pauses de dictée', () => { a.equal(P.join('squat 4 séries de 8', 'à 60 kg'), 'squat 4 séries de 8 à 60 kg'); a.equal(P.join('squat', 'développé couché'), 'squat. développé couché'); });
test('date dite en clair', () => { a.equal(L.today(go('Le 10 décembre, squat 3 fois 5').date), '2026-12-10'); a.equal(L.today(go('le 28 décembre squat 3 fois 5').date), '2025-12-28'); a.equal(sh(go('le 10 décembre avec Camille squat 4 fois 8 à 60 kg')), 'Squat 4 × 8 à 60 kg'); });

/* ---- suivi ---- */
test('suivi : totaux, périodes et regroupement', () => {
  const now = new Date(2026, 11, 25), o = St.overview(st, 'c', '8s', now);
  a.equal(o.count, 2); a.equal(o.volume, 60 * 8 + 70 * 5); a.equal(o.frequency.length, 8); a.equal(o.frequency[7].from, '2026-12-21'); a.equal(o.frequency.reduce((v, b) => v + b.v, 0), 2);
  a.deepEqual(o.load.map(p => p.v), [480, 350]); a.deepEqual(o.muscles, [['Cuisses', 2]]);
  a.equal(St.buckets('6m', now)[0].from, '2026-07-01'); a.equal(St.overview(st, 'c', '8s', new Date(2027, 5, 1)).count, 0);
  const many = { sessions: Array.from({ length: 20 }, (_, i) => ({ id: 'x' + i, clientId: 'c', date: L.today(new Date(2026, 11, 20 - i)), created: i, exos: [{ name: 'Squat', sets: [S('62,5', 4)] }] })) };
  const m = St.overview(many, 'c', '8s', now); a.equal(m.grouped, true); a.equal(m.load.reduce((v, b) => v + b.v, 0), 5000);
});
test('suivi : unités et durées', () => { const x = { sessions: [{ id: 'a', clientId: 'c', date: '2026-12-01', created: 1, exos: [{ name: 'Gainage', sets: [{ reps: '45', kg: '', u: 's' }] }, { name: 'Tractions', sets: [S('', 6), S('', 8)] }] }] }; a.equal(St.exercise(x, 'c', 'gainage').unit, 's'); a.deepEqual(St.exercise(x, 'c', 'tractions').pts.map(p => p.v), [8]); a.equal(St.overview(x, 'c', '8s', new Date(2026, 11, 5)).volume, 0); });
test('chaque exercice connu a un muscle', () => { for (const n of [...L.EXOS.map(e => e[0]), ...P.NAMES]) a.notEqual(St.muscle(n), 'Autres', n); a.equal(St.muscle('Leg curl'), 'Fessiers et ischios'); a.equal(St.muscle('Curl biceps'), 'Bras'); a.equal(St.muscle('Développé militaire'), 'Épaules'); a.equal(St.muscle('Développé couché'), 'Pectoraux'); });
test('graduations rondes', () => { a.deepEqual(St.ticks(60, 80), [60, 70, 80]); a.equal(St.ticks(0, 3200, true)[0], 0); a.ok(St.ticks(70, 70).length >= 2); });

/* ---- compte rendu ---- */
const Rp = require('./report.js'), Dx = require('./docx.js');
const E = (name, ...sets) => ({ name, note: '', sets }), n = (k, kg, r) => Array.from({ length: k }, () => S(String(kg), String(r)));
const se = (id, date, exos, o = {}) => ({ id, clientId: 'c', date, created: +date.slice(8), min: '60', exos, notes: '', fb: null, ...o });
const planOf = (...ss) => Object.fromEntries(Rp.build({ sessions: ss }, ss[ss.length - 1]).plan.map(p => [p.name, p.todo]));
const A = se('s1', '2026-12-01', [E('Squat', ...n(4, 60, 8)), E('Tractions', ...n(3, '', 6)), E('Développé couché', ...n(3, 40, 10))]);
test('proposition : progresse seulement si la charge est tenue', () => {
  a.deepEqual(planOf(A), { Squat: '4 × 8 à 60 kg', Tractions: '3 × 6', 'Développé couché': '3 × 10 à 40 kg' });
  a.deepEqual(planOf(A, se('s2', '2026-12-08', A.exos)), { Squat: '4 × 8 à 62,5 kg', Tractions: '3 × 7', 'Développé couché': '3 × 10 à 42,5 kg' });
  a.equal(planOf(A, se('s2', '2026-12-08', [E('Squat', ...n(4, 65, 8))])).Squat, '4 × 8 à 65 kg');
  a.equal(planOf(A, se('s2', '2026-12-08', [E('Squat', ...n(4, 60, 6))])).Squat, '4 × 6 à 60 kg');
  a.equal(planOf(A, se('s2', '2026-12-08', A.exos, { fb: { difficulty: 9, feeling: 'Fatigué', level: 'Fortes', zones: [] } })).Squat, '4 × 8 à 60 kg');
});
test('proposition : douleur et objectif du coach', () => {
  const p = planOf(A, se('s2', '2026-12-08', A.exos, { notes: 'À surveiller :\n- Un peu mal au genou droit' })); a.equal(p.Squat, '4 × 8 à 60 kg'); a.equal(p['Développé couché'], '3 × 10 à 42,5 kg');
  a.equal(planOf(A, se('s2', '2026-12-08', A.exos, { notes: 'À surveiller :\n- Douleur en fin de séance' }))['Développé couché'], '3 × 10 à 40 kg');
  a.equal(planOf(A, se('s2', '2026-12-08', A.exos, { notes: 'Prochaine séance :\n- La prochaine fois on monte à 72 au squat' })).Squat, '4 × 8 à 72 kg');
  a.equal(planOf(A, se('s2', '2026-12-08', A.exos, { notes: 'Prochaine séance :\n- On passe à 12 reps au squat' })).Squat, '4 × 8 à 62,5 kg');
});
test('compte rendu : comparaison, sans regarder les séances suivantes', () => {
  const b = se('s2', '2026-12-08', [E('Squat', ...n(4, 65, 8))]), z = se('s3', '2026-12-15', [E('Squat', ...n(4, 90, 8))]), state = { sessions: [A, b, z] }, r = Rp.build(state, b);
  a.match(r.progress, /Squat : 65 kg, soit \+5 kg depuis le 1 décembre\. Nouveau record/); a.match(r.intro, /2e séance suivie/);
  a.equal(Rp.table(state, b)[0].evo, '+5 kg'); a.deepEqual(Rp.charts(state, b)[0].pts.map(p => p.v), [60, 65]); a.equal(Rp.charts(state, A).length, 0);
});
test('fichier Word : zip lisible', () => { const f = Dx.make([['title', 'A & <b>\u0001'], ['text', 'é\nligne 2'], ['table', ['x'], [['y']], [1]]]), t = new TextDecoder().decode(f); a.equal(t.slice(0, 2), 'PK'); a.match(t, /A &amp; &lt;b&gt;</); });
test('les réponses déjà envoyées avec l’ancien code restent lisibles', () => { a.equal(L.readReply('Code : JUJU.aaaaaa1.8.3.2.128').id, 'aaaaaa1'); a.match(L.replyText('aaaaaa1', { difficulty: 8, feeling: 'Bien', level: 'Aucune', zones: [], note: '' }), /COACH\.aaaaaa1/); });

/* ---- texte écrit ou collé ---- */
const ecrits = {
  'Squat 4x8 60kg\nDéveloppé couché 3x10 40kg\nTractions 3x8': 'Squat 4 × 8 à 60 kg | Développé couché 3 × 10 à 40 kg | Tractions 3 × 8',
  '- Squat : 4x8x62,5\n- Rowing barre : 3 x 10 @ 40 kg\n- Gainage : 3x45s': 'Squat 4 × 8 à 62,5 kg | Rowing barre 3 × 10 à 40 kg | Gainage 3 × 45 s',
  'Squat\n4 x 8 (60 kg)\n\nLeg curl\n3 x 12 (35 kg)': 'Squat 4 × 8 à 60 kg | Leg curl 3 × 12 à 35 kg',
  '• Hip thrust 4 séries de 10 à 80 kg\n• Dips 3 séries de 8': 'Hip thrust 4 × 10 à 80 kg | Dips 3 × 8'
};
for (const t in ecrits) test('écrit : ' + t.slice(0, 30).replace(/\n/g, ' / '), () => a.equal(sh(go(t)), ecrits[t]));
test('date en chiffres, sans confondre une note sur 10', () => { a.equal(L.today(go('Séance du 03/12 avec Zoé, squat 3x5').date), '2026-12-03'); a.equal(go('Squat 3x5 à 80 kg, difficulté 8/10').date, null); a.equal(go('Client : Paul\nSquat 3x5').newName, 'Paul'); });
const marc = ['3 décembre, une heure. Squat 4 séries de 8 à 60 kilos. Développé couché 4 séries de 8 à 50 kilos. Gainage 3 fois 30 secondes.', '17 décembre, une heure. Squat 4 séries de 8 à 70 kilos. Développé couché 4 séries de 6 à 55 kilos. Légère gêne à l\'épaule droite.', '24 décembre, une heure. Squat 4 séries de 8 à 70 kilos. La prochaine fois, on monte à 75 au squat.'].map(x => 'Séance avec Marc le ' + x);
test('plusieurs séances collées, avec le texte autour', () => {
  const s = P.split('Voici trois séances d\'un client fictif, Marc. Touche le micro.\n\n' + marc.map((x, i) => `**Séance ${i + 1}**\n> ${x}`).join('\n\n') + '\n\nJ\'ai testé ces textes.\n\nLes 75 kilos au squat devraient se retrouver dans l\'appli.', { clients: cl });
  a.equal(s.list.length, 3); a.equal(s.aside.length, 3);
  const r = s.list.map(go); a.deepEqual(r.map(x => L.today(x.date)), ['2026-12-03', '2026-12-17', '2026-12-24']); a.deepEqual(r.map(x => x.newName), ['Marc', 'Marc', 'Marc']);
  a.equal(sh(r[2]), 'Squat 4 × 8 à 70 kg'); a.match(r[1].notes, /surveiller :\n- Légère gêne/); a.doesNotMatch(r[2].notes, /testé/); a.doesNotMatch(r[0].notes, /Séance|Remarques/);
  a.equal(P.split(marc.join(' '), {}).list.length, 3); a.equal(P.split(marc.join('\n'), {}).list.length, 3);
});
test('séances par dates, et une seule séance jamais coupée', () => {
  const s = P.split('Client : Zoé\n03/12\nSquat 4x8 60kg\n10/12\nSquat 4x8 65kg', { clients: cl }); a.equal(s.list.length, 2); a.equal(go(s.list[0]).client, '2'); a.equal(sh(go(s.list[1])), 'Squat 4 × 8 à 65 kg');
  for (const t of [marc[0], "Séance avec Zoé d'une heure\n\nSquat 4x8 60kg\n\nBonne séance.\n\nLa prochaine séance on monte à 65", 'Séance de 60 min. Squat 3x5. Séance avec beaucoup d\'énergie.']) { const x = P.split(t, { clients: cl }); a.equal(x.list.length, 1, t); a.equal(x.aside.length, 0); }
});
