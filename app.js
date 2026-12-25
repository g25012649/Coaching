(() => {
'use strict';
const L = Lib, P = Parse, S = Stats, C = Charts, R = Report, KEY = 'juju-muscu-v1', app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const date = (s, o = { weekday: 'long', day: 'numeric', month: 'long' }) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('fr-FR', o); };
const short = s => date(s, { day: 'numeric', month: 'short' });
const toast = t => { const e = document.getElementById('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2600); };
const base = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
const fresh = () => ({ v: 1, coach: { name: '', phone: '' }, clients: [], sessions: [], backupAt: 0, draft: '' });

let state = fresh(), broken = false;
function load() {
  const raw = localStorage.getItem(KEY); if (!raw) return;
  try { const o = JSON.parse(raw); if (!L.validBackup(o)) throw 0; state = { ...fresh(), ...o }; } catch (e) { broken = true; }
}
function save() {
  if (broken) return;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast("Enregistrement impossible : la mémoire de l'iPhone est pleine"); }
}
const client = id => state.clients.find(c => c.id === id);
const session = id => state.sessions.find(s => s.id === id);
const go = h => { if (location.hash === h) render(); else location.hash = h; };
const page = (title, sub, back, body, right = '', hero = '') => `<header><div><div class="bar">${back ? `<a href="${back[0]}">‹ ${esc(back[1])}</a>` : '<span class="brand">Coaching Julien</span>'}${right}</div>${title ? `<h1>${esc(title)}</h1>` : ''}${sub ? `<p class="sub">${esc(sub)}</p>` : ''}${hero}</div></header><main>${body}</main>`;
const status = s => s.fb ? '<span class="st">Retour reçu</span>' : s.sentAt ? '<span class="st">Envoyée</span>' : '';
const first = c => c.name.trim().split(/\s+/)[0];
const field = (id, label, val, attrs = '') => `<div><label for="${id}">${label}</label><input id="${id}" value="${esc(val)}" ${attrs}></div>`;

const plates = total => { const p = L.plates(total); return p && total ? (p.length ? `Par côté : ${p.map(L.kg).join(' + ')} (barre de 20 kg)` : 'Barre de 20 kg à vide') : ''; };

/* ---------- écrans ---------- */
const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v7a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V22h2v-3.08A7 7 0 0 0 19 12h-2Z"/></svg>';
const old = () => state.sessions.length && Date.now() - (state.backupAt || 0) > 14 * 864e5;
const byName = () => [...state.clients].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
function vHome() {
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  const rows = byName().map(c => { const l = L.ofClient(state, c.id).pop(); return `<li><a href="#/client/${esc(c.id)}"><span><b>${esc(c.name)}</b><span class="mute">${l ? 'Dernière séance le ' + short(l.date) : 'Pas encore de séance'}</span></span></a></li>`; }).join('');
  return page('', '', null, `
    ${broken ? '<div class="note"><p>Les données de cet appareil sont illisibles. Elles n\'ont pas été effacées. Restaure ta dernière sauvegarde dans les réglages.</p></div>' : ''}
    ${ios && !installed() ? '<div class="note"><h3>Installe d\'abord l\'appli</h3><p>Dans Safari, touche Partager, puis « Sur l\'écran d\'accueil ». Les séances saisies ici ne passent pas dans l\'appli installée.</p></div>' : ''}
    <section class="stack"><div class="head"><h2>Clients</h2><a class="btn" href="#/nouveau">Ajouter</a></div>
    ${rows ? `<ul class="list">${rows}</ul>` : '<p class="mute">Raconte ta première séance : la fiche du client se crée toute seule.</p>'}</section>
    ${state.sessions.some(s => s.sentAt && !s.fb) ? '<a class="btn wide" href="#/reponse">Enregistrer la réponse d\'un client</a>' : ''}
    ${old() ? '<div class="note"><p>Tes séances ne sont que sur ce téléphone.</p><button class="plain" data-a="backup">Faire une sauvegarde</button></div>' : ''}`,
    '<a href="#/reglages">Réglages</a>', `<div class="hero"><button class="mic" data-a="talk" data-h="#/dicter" aria-label="Raconter une séance">${MIC}</button><h1>Raconter une séance</h1><p>Client, exercices, séries et charges : parle normalement, l'appli range tout.</p><a class="btn wide" href="#/ecrire">Écrire ou coller un texte</a></div>`);
}
const vNew = () => page('Nouveau client', '', ['#/', 'Accueil'], `<form class="stack" data-f="client">${field('cname', 'Prénom et nom', '', 'autocomplete="off" required')}<button class="pri wide">Ajouter le client</button></form>`);
const vReply = () => page('Réponse d\'un client', 'Colle le message reçu en entier, avec le code à la fin.', ['#/', 'Accueil'], '<div class="stack"><textarea id="reply" rows="7" aria-label="Réponse du client"></textarea><button class="pri wide" data-a="reply">Enregistrer la réponse</button></div>');

/* ---------- suivi ---------- */
let period = '8s', measure = 'top';
const val = (v, u) => u === 's' && v >= 120 ? C.nb(v / 60) + ' min' : C.nb(v) + ' ' + u;
const mass = v => v >= 10000 ? C.nb(Math.round(v / 100) / 10) + ' t' : C.nb(Math.round(v)) + ' kg';
const full = d => date(d, { day: 'numeric', month: 'long', year: 'numeric' });
const seg = (name, list, on) => `<div class="seg" role="group" aria-label="${name}">${list.map(([k, t]) => `<button data-a="${name === 'Période' ? 'period' : 'measure'}" data-v="${k}" aria-pressed="${k === on}">${t}</button>`).join('')}</div>`;
const bucket = (b, v) => ({ v: b.v, value: v, label: b.unit === 'week' ? date(b.from, { day: 'numeric', month: 'numeric' }) : date(b.from, { month: 'short' }), full: b.unit === 'week' ? 'semaine du ' + date(b.from, { day: 'numeric', month: 'long' }) : date(b.from, { month: 'long', year: 'numeric' }) });
const figures = l => `<dl class="figs">${l.map(([t, v]) => `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
const change = (pts, unit) => { const d = pts[pts.length - 1].v - pts[0].v; return `<span${d > 0 ? ' class="up"' : ''}>${d ? (d > 0 ? '+' : '−') + val(Math.abs(d), unit) : 'Stable'}</span>`; };
function vTrack(c) {
  if (!L.ofClient(state, c.id).length) return '<p class="mute">Les graphiques se construisent au fil des séances. Raconte la première pour démarrer le suivi.</p>';
  const o = S.overview(state, c.id, period), names = S.names(state, c.id).map(n => ({ n, ...S.exercise(state, c.id, n, 'top', o.from) })).filter(x => x.pts.length);
  const head = seg('Période', S.PERIODS, period);
  if (!o.count) return head + '<p class="mute">Aucune séance sur cette période.</p>';
  return `${head}
    ${figures([['Séances', String(o.count)], ...(o.volume ? [['Total soulevé', mass(o.volume)]] : []), ...(o.difficulty ? [['Difficulté', C.nb(Math.round(o.difficulty * 10) / 10) + '/10']] : [])])}
    ${names.length ? `<section class="stack"><h2>Progression par exercice</h2><ul class="list">${names.map(({ n, unit, pts }) => `<li><a href="#/client/${esc(c.id)}/exo/${encodeURIComponent(n)}"><span><b>${esc(n)}</b><span class="mute">${pts.length > 1 ? 'Depuis le ' + short(pts[0].date) : 'Le ' + short(pts[0].date)}</span></span>${C.spark(pts)}<span class="gain"><b>${val(pts[pts.length - 1].v, unit)}</b>${pts.length > 1 ? change(pts, unit) : ''}</span></a></li>`).join('')}</ul></section>` : ''}
    ${o.load.length ? C.bars(o.load.map(b => o.grouped ? bucket(b, mass(b.v)) : { v: b.v, value: mass(b.v), label: date(b.date, { day: 'numeric', month: 'numeric' }), full: full(b.date) }), { title: `Total soulevé par ${!o.grouped ? 'séance' : o.load[0].unit === 'week' ? 'semaine' : 'mois'}` }) : ''}
    ${C.bars(o.frequency.map(b => bucket(b, b.v + (b.v > 1 ? ' séances' : ' séance'))), { title: `Séances par ${o.frequency[0].unit === 'week' ? 'semaine' : 'mois'}`, ticks: o.frequency.every(b => b.v <= 4) ? [0, 1, 2, 3, 4] : null })}
    ${o.muscles.length ? C.rank(o.muscles, { title: 'Muscles travaillés', text: v => v + (v > 1 ? ' séries' : ' série') }) : ''}
    ${o.effort.length > 1 ? C.line(o.effort.map(p => ({ ...p, value: p.v + '/10', label: short(p.date), full: full(p.date) + (p.feeling ? ', ' + p.feeling.toLowerCase() : '') })), { title: 'Difficulté ressentie par le client', ticks: [0, 5, 10] }) : ''}
    ${o.volume ? '<p class="mute">Total soulevé : répétitions × charge. Les exercices sans charge notée ne comptent pas.</p>' : ''}`;
}
function vExo(c, name) {
  const all = S.exercise(state, c.id, name), loaded = S.exercise(state, c.id, name, 'vol').pts.length > 0, kind = loaded ? measure : 'top';
  const x = S.exercise(state, c.id, name, kind, S.buckets(period)[0].from), best = all.pts.reduce((a, b) => b.v > a.v ? b : a), what = all.unit === 'kg' ? 'Charge max' : all.unit === 's' ? 'Meilleure durée' : 'Meilleure série';
  const z = all.pts[all.pts.length - 1];
  return page(name, c.name, ['#/client/' + c.id, 'Suivi'], `
    <div class="stack">${seg('Période', S.PERIODS, period)}${loaded && all.unit === 'kg' ? seg('Mesure', [['top', 'Charge max'], ['vol', 'Total soulevé']], kind) : ''}</div>
    ${figures([['Dernière fois', val(z.v, all.unit)], ['Record', val(best.v, all.unit)], ['Fois pratiqué', String(all.pts.length)]])}
    ${x.pts.length ? C.line(x.pts.map(p => ({ ...p, value: val(p.v, x.unit), label: short(p.date), full: full(p.date) })), { title: kind === 'vol' ? 'Total soulevé par séance' : what + ' par séance' }) : '<p class="mute">Aucune séance avec cet exercice sur cette période.</p>'}
    ${x.pts.length === 1 ? '<p class="mute">La courbe se dessine à partir de deux séances sur la période.</p>' : ''}
    <section class="stack"><h2>Historique</h2><table><tr><th>Séance</th><th>Séries</th></tr>${[...all.pts].reverse().map(p => `<tr><td>${short(p.date)}</td><td>${esc(L.setsText(p.sets) || val(p.v, all.unit))}</td></tr>`).join('')}</table></section>`);
}
function vClient(c, tab) {
  const all = L.ofClient(state, c.id).reverse(), T = [['', 'Suivi'], ['seances', 'Séances'], ['fiche', 'Fiche']]; if (!T.some(t => t[0] === tab)) tab = '';
  const body = tab === 'seances' ? `
    ${all.length ? `<ul class="list">${all.map(s => `<li><a href="#/seance/${esc(s.id)}"><span><b>${esc(cap(date(s.date)))}</b><span class="mute">${esc(s.exos.map(e => e.name).filter(Boolean).join(', ') || 'Sans exercice')}</span></span>${status(s)}</a></li>`).join('')}</ul>` : '<p class="mute">Pas encore de séance.</p>'}
    <div class="stack"><button class="wide" data-a="new">Saisir une séance à la main</button>${all.length ? '<button class="wide" data-a="again">Reprendre la dernière séance</button>' : ''}</div>`
    : tab === 'fiche' ? `<section class="stack">
      ${field('f-name', 'Nom', c.name, 'data-c="name"')}${field('f-phone', 'Téléphone', c.phone, 'data-c="phone" type="tel" placeholder="06 12 34 56 78"')}${field('f-goal', 'Objectif', c.goal, 'data-c="goal" placeholder="Ex. : prise de masse"')}
      <div><label for="f-info">À savoir</label><textarea id="f-info" data-c="info" rows="3" placeholder="Matériel, gênes, habitudes">${esc(c.info)}</textarea></div>
      </section>
      <section class="stack"><h2>Coaching terminé ?</h2><p class="mute">Tu peux supprimer ${esc(first(c))} et toutes ses séances de ce téléphone.</p><a class="btn wide danger" href="#/client/${esc(c.id)}/fin">Supprimer ce client</a></section>`
    : `${all[0] && all[0].notes ? `<details class="note"><summary>Notes du ${short(all[0].date)}</summary><p class="pre">${esc(all[0].notes)}</p></details>` : ''}${vTrack(c)}`;
  return page(c.name, c.goal, ['#/', 'Accueil'], `<button class="pri wide" data-a="talk" data-h="#/dicter/${esc(c.id)}">${MIC}Raconter une séance</button><a class="btn wide" href="#/ecrire/${esc(c.id)}">Écrire ou coller un texte</a>${body}`, '',
    `<nav class="tabs">${T.map(([k, t]) => `<a href="#/client/${esc(c.id)}${k && '/' + k}"${k === tab ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`);
}
function vEnd(c) {
  const n = L.ofClient(state, c.id), k = n.filter(s => s.report).length, many = (x, w) => `${x} ${w}${x > 1 ? 's' : ''}`;
  return page(`Supprimer ${c.name} ?`, '', ['#/client/' + c.id + '/fiche', 'Fiche'], `
    <section class="stack"><p>Seront effacés de ce téléphone : sa fiche${n.length ? ' et ' + many(n.length, 'séance') + ' avec les graphiques' : ''}${k ? `, ainsi que ${k > 1 ? k + ' comptes rendus' : '1 compte rendu'}` : ''}.</p>
    <p><b>C'est définitif.</b> Pour garder une trace, fais d'abord une sauvegarde de l'appli. Elle contient tous tes clients.</p></section>
    <div class="stack"><button class="wide" data-a="backup">Faire une sauvegarde</button><button class="wide danger" data-a="delclient">Supprimer définitivement</button><a class="btn wide plain" href="#/client/${esc(c.id)}/fiche">Annuler</a></div>`);
}
const cap = t => t[0].toUpperCase() + t.slice(1);
const setHtml = (t, j) => `<div class="set" data-j="${j}"><span>${j + 1}</span><input data-s="kg" inputmode="decimal" aria-label="Charge, série ${j + 1}" value="${esc(t.kg)}"><input data-s="reps" inputmode="numeric" aria-label="Répétitions, série ${j + 1}" value="${esc(t.reps)}"><button data-a="delset" aria-label="Retirer la série ${j + 1}">×</button></div>`;
function exoHtml(s, e, i) {
  const last = e.name && L.lastPerf(state, s, e.name);
  return `<section class="exo" data-i="${i}"><input class="name" data-e="name" list="exos" aria-label="Exercice" placeholder="Nom de l'exercice" autocomplete="off" value="${esc(e.name)}">
    <p class="mute last">${last ? `Le ${short(last.date)} : ${esc(L.setsText(last.sets))}` : ''}</p>
    <p class="mute load">${L.isBar(e.name) ? plates(L.top(e.sets)) : ''}</p>
    <div class="sets"><div class="set top"><span></span><span>Charge (kg)</span><span class="unit">${e.sets.some(t => t.u === 's') ? 'Durée (s)' : 'Répétitions'}</span><span></span></div>
    ${e.sets.map(setHtml).join('')}</div>
    <div class="row"><button data-a="addset">Ajouter une série</button><button class="plain del" data-a="delexo">Retirer l'exercice</button></div>
    <input data-e="note" aria-label="Consigne" placeholder="Consigne ou ressenti sur cet exercice" value="${esc(e.note)}"></section>`;
}
function vEdit(s) {
  const c = client(s.clientId);
  return page('Modifier la séance', c.name, ['#/seance/' + s.id, 'Séance'], `
    ${s.id === justMade && !s.exos.length ? '<div class="note"><h3>Je n\'ai reconnu aucun exercice</h3><p>Corrige le texte plus bas, dans « Ton texte », puis relance le rangement. Exemple : « squat, 4 séries de 8 à 60 kg ».</p></div>' : ''}
    <div class="two">${field('s-date', 'Date', s.date, 'type="date" data-k="date"')}${field('s-min', 'Durée (min)', s.min, 'inputmode="numeric" data-k="min"')}</div>
    <div class="stack">${s.exos.map((e, i) => exoHtml(s, e, i)).join('')}<button class="wide" data-a="addexo">Ajouter un exercice</button></div>
    <datalist id="exos">${[...new Set([...L.EXOS.map(e => e[0]), ...state.sessions.flatMap(x => x.exos.map(e => e.name))])].filter(Boolean).map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div><label for="s-notes">Notes pour toi</label><textarea id="s-notes" data-k="notes" rows="${s.notes ? 8 : 3}">${esc(s.notes)}</textarea><p class="mute">Le client ne les voit pas.</p></div>
    ${s.raw ? `<details class="stack"${s.id === justMade && !s.exos.length ? ' open' : ''}><summary>Ton texte</summary><textarea id="s-raw" data-k="raw" rows="6" aria-label="Ton texte">${esc(s.raw)}</textarea><button data-a="redo">Ranger de nouveau ce texte</button><p class="mute">Remplace les exercices et les notes de cette séance.</p></details>` : ''}
    <a class="btn pri wide" href="#/seance/${esc(s.id)}">Terminé</a>
    <button class="del" data-a="delsession">Supprimer cette séance</button>`);
}
function vSession(s) {
  const c = client(s.clientId), f = s.fb, ex = s.exos.filter(e => e.name);
  return page(cap(date(s.date)), `${c.name}${L.num(s.min) ? `, ${L.num(s.min)} min` : ''}`, ['#/client/' + c.id + '/seances', first(c)], `
    ${s.id === justMade ? `<div class="note stack"><p><b>${madeMany > 1 ? madeMany + ' séances enregistrées.' : 'Séance enregistrée.'}</b> ${madeMany > 1 ? 'Voici la plus récente. ' : ''}Vérifie les chiffres, puis crée le compte rendu.</p>${twin(s, c.id) ? '<p>Attention, la même séance existe déjà à cette date. Si c\'est un doublon, touche « Modifier », puis « Supprimer cette séance ».</p>' : ''}${ex.length && !s.report ? '<button class="pri wide" data-a="report">Créer le compte rendu</button>' : ''}</div>` : ''}
    <section class="stack"><div class="head"><h2>Exercices</h2><a class="btn" href="#/seance/${esc(s.id)}/modifier">Modifier</a></div>
    ${ex.length ? `<table>${ex.map(e => { const last = L.lastPerf(state, s, e.name); return `<tr><td><b>${esc(e.name)}</b>${e.note ? `<br><span class="mute">${esc(e.note)}</span>` : ''}${last ? `<br><span class="mute">Le ${short(last.date)} : ${esc(L.setsText(last.sets))}</span>` : ''}</td><td>${esc(L.setsText(e.sets) || (L.top(e.sets) ? L.kg(L.top(e.sets)) + ' kg' : 'Fait'))}</td></tr>`; }).join('')}</table>` : '<p class="mute">Aucun exercice noté.</p>'}</section>
    ${s.notes ? `<section class="stack"><h2>Notes pour toi</h2><p class="pre">${esc(s.notes)}</p></section>` : ''}
    ${f ? `<section class="stack"><h2>Retour du client</h2><p>Difficulté ${esc(f.difficulty)}/10. Ressenti : ${esc(String(f.feeling).toLowerCase())}. Courbatures : ${esc(String(f.level).toLowerCase())}${(f.zones || []).length ? ` (${esc(f.zones.join(', ').toLowerCase())})` : ''}.</p>${f.note ? `<p>« ${esc(f.note)} »</p>` : ''}</section>` : ''}
    ${ex.length && (s.id !== justMade || s.report) ? `<section class="stack"><h2>Compte rendu complet</h2><p class="mute">La séance, l'évolution par rapport aux précédentes, les graphiques et une proposition pour la suite. Tu peux tout modifier.</p><button class="pri wide" data-a="report">${s.report ? 'Ouvrir le compte rendu' : 'Créer le compte rendu'}</button></section>` : ''}
    <section class="stack"><h2>Envoyer un récap à ${esc(first(c))}</h2>
      <div><label for="s-comment">Ton commentaire</label><textarea id="s-comment" data-k="comment" rows="3" placeholder="Ex. : belle profondeur au squat">${esc(s.comment)}</textarea></div>
      <button class="wide" data-a="send" data-by="wa">Envoyer par WhatsApp</button>
      <div class="two"><button data-a="send" data-by="sms">SMS</button><button data-a="send" data-by="copy">Copier</button></div>
      ${c.phone ? '' : '<p class="mute">Ajoute son numéro dans sa fiche pour ouvrir directement la conversation.</p>'}
      <details><summary>Voir le message</summary><p class="note pre" id="msg"></p></details>
      ${s.sentAt && !f ? '<a class="btn wide" href="#/reponse">Enregistrer sa réponse</a>' : ''}</section>`);
}
/* ---------- compte rendu complet ---------- */
const plan = s => Array.isArray(s.report.plan) ? s.report.plan : (s.report.plan = []);
const drawn = s => R.charts(state, s).map(g => g.kind === 'bars'
  ? C.bars(g.pts.map(p => ({ v: p.v, value: mass(p.v), label: date(p.date, { day: 'numeric', month: 'numeric' }), full: full(p.date) })), { title: g.title })
  : C.line(g.pts.map(p => ({ ...p, value: val(p.v, g.unit), label: short(p.date), full: full(p.date) })), { title: g.title })).join('');
const area = (k, label, v) => `<div><label for="r-${k}">${label}</label><textarea id="r-${k}" class="grow" data-r="${k}" rows="2">${esc(v)}</textarea></div>`;
function vReport(s) {
  const c = client(s.clientId), r = s.report, rows = R.table(state, s);
  return page('Compte rendu', `${c.name}, ${date(s.date)}`, ['#/seance/' + s.id, 'Séance'], `
    <p class="note">Tout est modifiable : touche un texte pour le changer. Le document reprend tes notes privées, relis-le avant de l'envoyer.</p>
    ${r.sig !== R.sig(s) ? '<div class="note"><p>La séance a changé depuis la création de ce compte rendu. Les textes et la proposition datent d\'avant.</p></div>' : ''}
    ${area('intro', 'Résumé', r.intro)}
    <section class="stack"><h2>Exercices réalisés</h2><table>${rows.map(x => `<tr><td><b>${esc(x.name)}</b>${x.last ? `<br><span class="mute">Avant : ${esc(x.last)}</span>` : ''}</td><td>${esc(x.now)}<br><span class="mute">${esc(x.evo)}</span></td></tr>`).join('')}</table></section>
    <section class="stack"><h2>Progression</h2>${area('progress', 'Par rapport aux séances d\'avant', r.progress)}</section>${drawn(s)}
    ${area('watch', 'Points à surveiller', r.watch)}${area('remarks', 'Remarques', r.remarks)}
    <section class="stack"><h2>Proposition pour la prochaine séance</h2><p class="mute">Calculée à partir des séances notées. À vérifier par toi.</p>
      ${plan(s).map((p, i) => `<div class="exo" data-p="${i}"><input class="name" data-q="name" aria-label="Exercice" placeholder="Exercice" value="${esc(p.name)}"><input data-q="todo" aria-label="À faire" placeholder="Ex. : 4 × 8 à 60 kg" value="${esc(p.todo)}"><textarea class="grow" data-q="why" rows="1" aria-label="Pourquoi" placeholder="Pourquoi">${esc(p.why)}</textarea><button class="del" data-a="delplan">Retirer</button></div>`).join('')}
      <button class="wide" data-a="addplan">Ajouter un exercice</button></section>
    ${area('after', 'Pour les séances suivantes', r.after)}
    <section class="stack"><button class="pri wide" data-a="word">Partager en document Word</button><p class="mute">Le fichier contient les graphiques et s'ouvre dans Pages ou Word, où tu peux encore le modifier.</p></section>
    <button class="del" data-a="rebuild">Refaire à partir de la séance</button>`);
}
function wordFile(s) {
  const c = client(s.clientId), r = s.report, rows = R.table(state, s), txt = (t, v) => String(v || '').trim() ? [['h', t], ['text', v]] : [], pl = plan(s).filter(p => p.name || p.todo);
  const b = Docx.make([['title', 'Compte rendu de séance'], ['sub', `${c.name}, ${date(s.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${state.coach.name ? `. Coach : ${state.coach.name}` : ''}`],
    ...txt('Résumé', r.intro), ['h', 'Exercices réalisés'], ['table', ['Exercice', 'Aujourd\'hui', 'Dernière fois', 'Évolution'], rows.map(x => [x.name, x.now, x.last, x.evo]), [.26, .28, .28, .18]],
    ...txt('Progression', r.progress), ...R.charts(state, s).flatMap(g => [['cap', g.title], ['image', g.title, Docx.png(g)]]),
    ...txt('Points à surveiller', r.watch), ...txt('Remarques', r.remarks),
    ...(pl.length ? [['h', 'Proposition pour la prochaine séance'], ['table', ['Exercice', 'À faire', 'Pourquoi'], pl.map(p => [p.name, p.todo, p.why]), [.26, .3, .44]]] : []), ...txt('Pour les séances suivantes', r.after)]);
  return new File([b], `compte-rendu-${L.norm(c.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'client'}-${s.date}.docx`, { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
// Agrandit les zones de texte à la taille de leur contenu.
const grow = t => { t.rows = 1; t.rows = Math.min(30, Math.max(1, Math.ceil((t.scrollHeight - 20) / parseFloat(getComputedStyle(t).lineHeight)))); };
function vSettings() {
  return page('Réglages', '', ['#/', 'Accueil'], `
    <section class="stack"><h2>Tes coordonnées</h2>${field('k-name', 'Ton prénom', state.coach.name, 'data-coach="name"')}${field('k-phone', 'Ton numéro WhatsApp', state.coach.phone, 'data-coach="phone" type="tel" placeholder="06 12 34 56 78"')}<p class="mute">Ton prénom et ton numéro sont inclus dans le lien envoyé aux clients, pour que leur réponse t'arrive directement.</p></section>
    <section class="stack"><h2>Sauvegarde</h2><p>Tes clients et tes séances sont enregistrés sur ce téléphone uniquement. Quand tu dictes, ta voix peut être envoyée à Apple pour être transcrite. ${state.backupAt ? 'Dernière sauvegarde le ' + new Date(state.backupAt).toLocaleDateString('fr-FR') + '.' : 'Aucune sauvegarde pour le moment.'}</p>
      <button class="pri wide" data-a="backup">Sauvegarder</button>
      <label class="btn wide" for="file">Restaurer une sauvegarde</label><input id="file" type="file" accept=".json,application/json" hidden><div id="restore"></div></section>`);
}
/* ---------- dictée ---------- */
let justMade = '', madeMany = 1, rec = null, pending = null;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition, installed = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
function vTalk(c) {
  return page('', '', c ? ['#/client/' + c.id, c.name] : ['#/', 'Accueil'], `
    <div><label for="talk">Ce que j'entends</label><textarea id="talk" rows="8" placeholder="Ex. : séance avec Camille, squat 4 séries de 8 à 60 kg, la dernière à 65. Développé couché 3 fois 10 à 40 kg. Un peu mal au genou. La prochaine fois on monte à 70.">${esc(state.draft)}</textarea></div>
    <p id="tip" class="note" hidden></p>
    <button class="pri wide" data-a="sort">Ranger la séance</button>
    ${state.draft ? '<button class="plain" data-a="clear">Effacer et recommencer</button>' : ''}`, '',
    `<div class="hero"><button class="mic" id="mic" data-a="mic" aria-label="Démarrer ou arrêter la dictée">${MIC}</button><h1>${c ? `Séance de ${esc(first(c))}` : 'Raconter une séance'}</h1><p id="state" role="status">Touche le micro et parle. Touche-le encore quand tu as fini.</p></div>`);
}
function vWrite(c) {
  return page(c ? `Séance de ${first(c)}` : 'Écrire une séance', 'Écris ou colle ton texte, l\'appli range tout. Tu peux coller plusieurs séances à la fois.', c ? ['#/client/' + c.id, c.name] : ['#/', 'Accueil'], `
    <div class="stack"><textarea id="talk" rows="10" aria-label="Texte de la séance" placeholder="Séance avec Camille le 3 décembre, une heure.&#10;Squat 4 séries de 8 à 60 kg.&#10;Développé couché 3x10 à 40 kg.&#10;Un peu mal au genou.&#10;La prochaine fois on monte à 65 au squat.">${esc(state.draft)}</textarea>
    <button class="pri wide" data-a="sort">Ranger la séance</button>
    <div class="two"><button data-a="paste">Coller</button><button data-a="clear">Effacer</button></div></div>`);
}
/* Plusieurs séances dans un même texte : rien n'est enregistré avant vérification. */
const same = (a, b) => a.date === b.date && JSON.stringify(a.exos.map(e => [L.norm(e.name), L.setsText(e.sets)])) === JSON.stringify(b.exos.map(e => [L.norm(e.name), L.setsText(e.sets)]));
const twin = (s, cid) => state.sessions.find(x => x !== s && x.clientId === cid && same(x, s));
const owner = m => client(m.cid) || state.clients.find(c => L.norm(c.name) === L.norm(m.name.trim()));
const fate = m => { const c = owner(m); return !m.name.trim() ? 'Écris le nom du client.' : !c ? 'Une fiche sera créée.' : twin({ ...m.r, date: m.date }, c.id) ? 'Cette séance est déjà enregistrée.' : 'Sera ajoutée à sa fiche.'; };
function several(list, aside, c) {
  let prev = c ? { cid: c.id, name: c.name } : { cid: null, name: '' };
  return { aside, list: list.map(raw => {
    const r = analyse(raw), k = client(r.client); prev = k ? { cid: k.id, name: k.name } : r.newName ? { cid: null, name: r.newName } : prev;
    const m = { raw, r, date: r.date ? L.today(r.date) : L.today(), dated: !!r.date, ...prev }, o = owner(m); m.on = !(o && twin({ ...r, date: m.date }, o.id)); return m;
  }) };
}
function vMany() {
  const l = pending.many.list, n = l.filter(m => m.on).length;
  return page(`J'ai trouvé ${l.length} séances`, 'Rien n\'est encore enregistré. Vérifie, puis valide.', ['#/ecrire', 'Texte'], `
    ${l.map((m, i) => `<section class="exo" data-m="${i}"><label class="check"><input type="checkbox" data-w="on"${m.on ? ' checked' : ''}><b>Séance ${i + 1}</b></label>
      <div class="two">${field('m-name' + i, 'Client', m.name, 'data-w="name" list="names" autocomplete="off"')}${field('m-date' + i, 'Date', m.date, 'type="date" data-w="date"')}</div>
      <p class="mute"><span class="fate">${fate(m)}</span>${m.dated ? '' : ' Pas de date dans le texte : j\'ai mis aujourd\'hui.'}</p>
      <table>${m.r.exos.map(e => `<tr><td>${esc(e.name)}</td><td>${esc(L.setsText(e.sets) || (L.top(e.sets) ? L.kg(L.top(e.sets)) + ' kg' : 'Fait'))}</td></tr>`).join('')}</table>
      ${m.r.notes ? `<p class="mute pre">${esc(m.r.notes)}</p>` : ''}</section>`).join('')}
    <datalist id="names">${byName().map(c => `<option value="${esc(c.name)}">`).join('')}</datalist>
    ${pending.many.aside.length ? `<details><summary>Texte laissé de côté</summary><p class="note pre">${esc(pending.many.aside.join('\n\n'))}</p></details>` : ''}
    <div class="stack"><button class="pri wide" id="saveall" data-a="saveall"${n ? '' : ' disabled'}>${allText(n)}</button><button class="wide plain" data-a="asone">Non, c'est une seule séance</button></div>`);
}
const allText = n => n ? `Enregistrer ${n > 1 ? 'les ' + n + ' séances' : 'la séance'}` : 'Aucune séance cochée';
function vWho() {
  const guess = pending.r.newName;
  return page('C\'était avec qui ?', 'Je range la séance dans sa fiche.', [pending.from, 'Texte'], `
    ${state.clients.length ? `<ul class="list">${[...state.clients].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(c => `<li><button class="pickc" data-a="who" data-id="${esc(c.id)}">${esc(c.name)}</button></li>`).join('')}</ul>` : ''}
    <form class="stack" data-f="who">${field('cname', 'Nouveau client', guess, 'placeholder="Prénom et nom" autocomplete="off" required')}<button class="pri wide">Créer sa fiche et ranger</button></form>`);
}
const talkClient = (h = location.hash) => { const [, k, id] = h.split('/'); return (k === 'dicter' || k === 'ecrire') && id ? client(id) : null; };
const known = () => [...new Set(state.sessions.flatMap(s => s.exos.map(e => e.name)).filter(Boolean))];
const analyse = t => P.parse(t, { clients: state.clients, known: known(), isBar: L.isBar });
function put(s, r) { s.exos = r.exos; s.notes = r.notes; if (r.date) s.date = L.today(r.date); if (r.min) s.min = String(r.min); }
const blank = (c, raw) => ({ id: L.uid(), clientId: c.id, date: L.today(), created: Date.now(), min: '60', exos: [], notes: '', comment: '', raw, sentAt: 0, fb: null });
function make(c) {
  const s = blank(c, pending.raw); put(s, pending.r); state.sessions.push(s); state.draft = ''; pending = null; justMade = s.id; madeMany = 1; save(); go('#/seance/' + s.id + (s.exos.length ? '' : '/modifier'));
}
function sort() {
  const raw = state.draft.trim(); if (!raw) return toast('Raconte d\'abord la séance');
  const from = location.hash, here = talkClient(), cut = P.split(raw, { clients: state.clients });
  if (cut.list.length > 1) { pending = { raw, from, many: several(cut.list, cut.aside, here) }; return go('#/plusieurs'); }
  one(raw, from, here);
}
function one(raw, from, c) {
  const r = analyse(raw), named = client(r.client); pending = { raw, r, from };
  // Le texte nomme quelqu'un d'autre que la fiche ouverte : on demande au lieu de deviner.
  if (c && ((named && named !== c) || (/ecrire/.test(from) && r.newName))) return go('#/qui');
  if (c || named) make(c || named); else go('#/qui');
}
function micUi(on, t) { const m = document.getElementById('mic'), p = document.getElementById('state'); if (m) m.classList.toggle('on', on); if (p && t) p.textContent = t; }
function useKeyboard(why) {
  stopRec(); micUi(false, why);
  const t = document.getElementById('tip'); if (!t) return;
  t.hidden = false; t.textContent = 'Utilise le micro du clavier : touche la zone de texte, puis le micro en bas à droite du clavier. Parle, puis touche « Ranger la séance ».';
}
// iOS 27 rend parfois la dictée sourde dans une appli installée : une courte synthèse vocale avant chaque écoute la réveille,
// et couper l'écoute avec stop() la bloque ensuite (bugs.webkit.org 321436). On laisse donc iOS finir seul.
function wake(next) {
  if (!installed() || !window.speechSynthesis) return next();
  let done = false; const once = () => { if (!done) { done = true; next(); } };
  const u = new SpeechSynthesisUtterance('ok'); u.lang = 'fr-FR'; u.volume = 0.01; u.onend = u.onerror = once; speechSynthesis.speak(u); setTimeout(once, 1500);
}
function startRec() {
  if (!SR) return useKeyboard('La dictée directe n\'est pas disponible ici.');
  const me = rec = { heard: false, fails: 0 }; micUi(true, 'Un instant…');
  const quiet = () => { clearTimeout(me.t); me.t = setTimeout(() => { if (rec === me && !me.heard) useKeyboard('Je n\'entends rien.'); }, 12000); };
  const listen = () => {
    if (rec !== me) return;
    const r = new SR(), prev = state.draft.trim(), began = Date.now(); r.lang = 'fr-FR'; r.interimResults = true; r.continuous = false;
    r.onstart = () => { if (rec === me) micUi(true, 'Je t\'écoute. Touche le micro quand tu as fini.'); };
    r.onresult = e => {
      if (rec !== me) return; me.heard = true; me.fails = 0;
      state.draft = P.join(prev, Array.from(e.results, x => x[0].transcript.trim()).join(' ')); save();
      const a = document.getElementById('talk'); if (a) { a.value = state.draft; a.scrollTop = a.scrollHeight; }
    };
    r.onerror = e => { if (rec !== me) return; if (/not-allowed|audio-capture|language/.test(e.error)) useKeyboard('L\'iPhone n\'autorise pas le micro dans cette appli.'); };
    r.onend = () => { if (rec !== me) return; if (Date.now() - began < 1000 && ++me.fails > 3) return useKeyboard('La dictée s\'est arrêtée.'); wake(listen); };
    try { r.start(); } catch (e) { useKeyboard('La dictée n\'a pas démarré.'); }
  };
  quiet(); wake(listen);
}
function stopRec() { if (rec) clearTimeout(rec.t); rec = null; }

/* Page ouverte par le client depuis son lien */
let fb = { difficulty: 0, feeling: '', level: '', zones: [], note: '' };
function vFeedback(d) {
  const b = (g, v, on) => `<button data-a="fb" data-g="${g}" data-v="${esc(v)}" aria-pressed="${on}">${esc(v)}</button>`;
  return page(`Ta séance${d.date ? ' du ' + date(d.date, { day: 'numeric', month: 'long' }) : ''}`, d.coach ? 'Avec ' + d.coach : '', null, `
    ${d.exos.length ? `<table>${d.exos.map(e => `<tr><td><b>${esc(e[0])}</b>${e[2] ? `<br><span class="mute">${esc(e[2])}</span>` : ''}</td><td>${esc(e[1])}</td></tr>`).join('')}</table>` : ''}
    ${d.comment ? `<p class="note pre">${esc(d.comment)}</p>` : ''}
    <section class="stack"><h2>C'était dur ?</h2><div class="scale">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => b('difficulty', n, fb.difficulty === n)).join('')}</div><p class="mute">1 : très facile. 10 : impossible d'en faire plus.</p></section>
    <section class="stack"><h2>Comment tu te sens ?</h2><div class="chips">${L.FEEL.map(v => b('feeling', v, fb.feeling === v)).join('')}</div></section>
    <section class="stack"><h2>Des courbatures ?</h2><div class="chips">${L.LEVEL.map(v => b('level', v, fb.level === v)).join('')}</div>${fb.level && fb.level !== 'Aucune' ? `<p class="lab">Où ?</p><div class="chips">${L.ZONES.map(v => b('zones', v, fb.zones.includes(v))).join('')}</div>` : ''}</section>
    <div><label for="fbnote">Autre chose à dire ?</label><textarea id="fbnote" rows="3" placeholder="Une douleur, une question">${esc(fb.note)}</textarea></div>
    <div class="stack"><button class="pri wide" data-a="fbsend" data-by="wa">Envoyer par WhatsApp</button><button class="wide" data-a="fbsend" data-by="copy">Copier ma réponse</button></div>`);
}

/* ---------- navigation ---------- */
let link = null, shown = '';
function render() {
  const h = shown = location.hash; link = null;
  if (h.startsWith('#c=')) { link = L.readClientLink(h.slice(3)); app.innerHTML = link ? vFeedback(link) : page('Lien incomplet', '', null, '<p>Demande à ton coach de te renvoyer le lien de la séance.</p>'); return; }
  const [, kind, id, tab, arg] = h.split('/');
  const c = kind === 'client' && client(id), s = kind === 'seance' && session(id);
  if (kind !== 'dicter') stopRec();
  if (kind !== 'seance') justMade = '';
  let exo = ''; if (c && tab === 'exo') { try { exo = decodeURIComponent(arg || ''); } catch (e) { } }
  if (exo && !S.exercise(state, c.id, exo).pts.length) exo = '';
  app.innerHTML = kind === 'nouveau' ? vNew() : kind === 'reponse' ? vReply() : kind === 'dicter' ? vTalk(client(id)) : kind === 'ecrire' ? vWrite(client(id)) : kind === 'plusieurs' && pending && pending.many ? vMany() : kind === 'qui' && pending && pending.r ? vWho() : c ? (exo ? vExo(c, exo) : tab === 'fin' ? vEnd(c) : vClient(c, tab)) : s && client(s.clientId) ? (tab === 'modifier' ? vEdit(s) : tab === 'bilan' && s.report ? vReport(s) : vSession(s)) : kind === 'reglages' ? vSettings() : vHome();
  if (s) preview(s);
  document.querySelectorAll('.grow').forEach(grow);
}
const preview = s => { const m = document.getElementById('msg'); if (m) m.textContent = text(s); };
const text = s => L.message(s, client(s.clientId), state.coach, L.phone(state.coach.phone) ? base : '', date(s.date));
const here = () => { const [, k, id] = location.hash.split('/'); return k === 'seance' ? session(id) : k === 'client' ? client(id) : null; };
async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { toast('Copie refusée par le navigateur'); return false; } }
// Deux touches pour supprimer : la première change le libellé.
function sure(b) { if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = 'Toucher encore pour supprimer'; return false; }

// true si le fichier est parti, false si l'utilisateur a refermé la feuille de partage.
async function give(f) {
  try {
    if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
    return true;
  } catch (e) { if (e.name !== 'AbortError') toast('Partage impossible, réessaie'); return false; }
}
async function backup() {
  if (!await give(new File([JSON.stringify(state)], `coaching-julien-sauvegarde-${L.today()}.json`, { type: 'application/json' })) || broken) return;
  state.backupAt = Date.now(); save(); render(); toast('Sauvegarde créée');
}
function newSession(c, from) {
  const s = { id: L.uid(), clientId: c.id, date: L.today(), created: Date.now(), min: from ? from.min : '60', exos: from ? from.exos.map(e => ({ name: e.name, note: '', sets: e.sets.map(t => ({ ...t })) })) : [], notes: '', comment: '', sentAt: 0, fb: null };
  state.sessions.push(s); save(); go('#/seance/' + s.id + '/modifier');
}
// Redessine sans perdre la position ni le focus.
function keep(b) { const y = scrollY, { a, v } = b.dataset; render(); scrollTo(0, y); const n = document.querySelector(`[data-a="${a}"][data-v="${v}"]`); if (n) n.focus({ preventScroll: true }); }
let restoring = null;
const acts = {
  backup, sort,
  report() { const s = here(); if (!s.report) { s.report = R.build(state, s); save(); } go('#/seance/' + s.id + '/bilan'); },
  rebuild(b) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Toucher encore : tes modifications seront perdues'; return; } const s = here(); s.report = R.build(state, s); save(); render(); scrollTo(0, 0); toast('Compte rendu refait'); },
  addplan() { const s = here(), y = scrollY; plan(s).push({ name: '', todo: '', why: '' }); save(); render(); scrollTo(0, y); const n = document.querySelectorAll('[data-q=name]'); n[n.length - 1].focus(); },
  delplan(b) { const y = scrollY; plan(here()).splice(+b.closest('[data-p]').dataset.p, 1); save(); render(); scrollTo(0, y); },
  async word() { let f; try { f = wordFile(here()); } catch (e) { return toast('Document impossible à créer'); } await give(f); },
  period(b) { period = b.dataset.v; keep(b); },
  measure(b) { measure = b.dataset.v; keep(b); },
  talk(b) { location.hash = b.dataset.h; render(); startRec(); },
  mic() { if (rec) { stopRec(); micUi(false, 'Touche le micro pour continuer.'); if (state.draft.trim()) sort(); } else startRec(); },
  clear() { state.draft = ''; save(); render(); },
  async paste() {
    let t = ''; try { t = await navigator.clipboard.readText(); } catch (e) { }
    const a = document.getElementById('talk'); if (!a) return;
    if (!t.trim()) { a.focus(); return toast('Appuie longuement dans la zone, puis « Coller »'); }
    state.draft = state.draft.trim() ? state.draft.trim() + '\n\n' + t : t; a.value = state.draft; save();
  },
  asone() { one(pending.raw, pending.from, talkClient(pending.from)); },
  saveall() {
    const l = pending.many.list.filter(m => m.on), made = []; if (l.some(m => !m.name.trim())) return toast('Il manque le nom d\'un client');
    for (const m of l) {
      let c = owner(m); if (!c) { c = { id: L.uid(), name: m.name.trim(), phone: '', goal: '', info: '' }; state.clients.push(c); }
      const s = blank(c, m.raw); put(s, m.r); s.date = m.date; state.sessions.push(s); made.push(s);
    }
    state.draft = ''; pending = null; save(); toast(made.length > 1 ? made.length + ' séances enregistrées' : 'Séance enregistrée');
    const z = made.reduce((a, b) => b.date >= a.date ? b : a);
    if (new Set(made.map(s => s.clientId)).size > 1) go('#/'); else { justMade = z.id; madeMany = made.length; go('#/seance/' + z.id); }
  },
  who(b) { make(client(b.dataset.id)); },
  redo(b) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Toucher encore pour remplacer'; return; } const s = here(); put(s, analyse(s.raw)); justMade = s.id; save(); if (s.exos.length) go('#/seance/' + s.id); else { render(); scrollTo(0, 0); } },
  new: () => newSession(here()),
  again: () => newSession(here(), L.ofClient(state, here().id).pop()),
  delclient(b) { if (!sure(b)) return; const c = here(); state.clients = state.clients.filter(x => x !== c); state.sessions = state.sessions.filter(s => s.clientId !== c.id); save(); go('#/'); toast(c.name + ' : supprimé du téléphone'); },
  delsession(b) { if (!sure(b)) return; const s = here(); state.sessions = state.sessions.filter(x => x !== s); save(); go('#/client/' + s.clientId + '/seances'); },
  addexo() { const s = here(); s.exos.push({ name: '', note: '', sets: [{ kg: '', reps: '' }] }); save(); render(); const n = document.querySelectorAll('.exo .name'); n[n.length - 1].focus(); },
  delexo(b) { here().exos.splice(+b.closest('.exo').dataset.i, 1); save(); render(); },
  addset(b) { const e = here().exos[+b.closest('.exo').dataset.i]; e.sets.push({ ...(e.sets[e.sets.length - 1] || { kg: '', reps: '' }) }); save(); render(); },
  delset(b) { here().exos[+b.closest('.exo').dataset.i].sets.splice(+b.closest('.set').dataset.j, 1); save(); render(); },
  async send(b) {
    const s = here(), c = client(s.clientId), t = text(s), m = encodeURIComponent(t);
    if (b.dataset.by === 'copy') { if (!await copy(t)) return; toast('Message copié'); }
    s.sentAt = Date.now(); save();
    if (b.dataset.by === 'wa') location.href = `https://wa.me/${L.phone(c.phone)}?text=${m}`;
    if (b.dataset.by === 'sms') location.href = `sms:${c.phone ? '+' + L.phone(c.phone) : ''}?&body=${m}`;
  },
  reply() {
    const r = L.readReply(document.getElementById('reply').value), s = r && session(r.id);
    if (!r) return toast('Code introuvable : colle le message entier');
    if (!s) return toast("Cette séance n'existe pas sur ce téléphone");
    s.fb = r.fb; save(); go('#/seance/' + s.id); toast('Réponse enregistrée');
  },
  restore() { state = { ...fresh(), ...restoring }; broken = false; restoring = null; save(); go('#/'); toast('Sauvegarde restaurée'); },
  fb(b) {
    const { g, v } = b.dataset;
    if (g === 'zones') fb.zones = fb.zones.includes(v) ? fb.zones.filter(z => z !== v) : [...fb.zones, v];
    else fb[g] = g === 'difficulty' ? +v : v;
    if (fb.level === 'Aucune') fb.zones = [];
    render(); const n = [...document.querySelectorAll('[data-g]')].find(x => x.dataset.g === g && x.dataset.v === v); if (n) n.focus({ preventScroll: true });
  },
  async fbsend(b) {
    if (!fb.difficulty || !fb.feeling || !fb.level) return toast('Il manque ' + (!fb.difficulty ? 'la difficulté' : !fb.feeling ? 'ton ressenti' : 'les courbatures'));
    const t = L.replyText(link.id, fb);
    if (b.dataset.by === 'copy') { if (await copy(t)) toast('Copié : colle-le dans un message à ton coach'); return; }
    location.href = `https://wa.me/${link.phone}?text=${encodeURIComponent(t)}`;
  }
};
app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acts[b.dataset.a](b); });
app.addEventListener('submit', e => {
  e.preventDefault(); const name = document.getElementById('cname').value.trim(); if (!name) return;
  const c = { id: L.uid(), name, phone: '', goal: '', info: '' }; state.clients.push(c); save();
  if (e.target.dataset.f === 'who' && pending) make(c); else go('#/client/' + c.id);
});
app.addEventListener('input', e => {
  const t = e.target, d = t.dataset, o = here();
  if (t.id === 'talk') { state.draft = t.value; save(); return; }
  if (d.w) {
    const box = t.closest('[data-m]'), m = pending.many.list[+box.dataset.m]; if (d.w === 'on') m.on = t.checked; else if (d.w === 'name') { m.name = t.value; m.cid = null; } else if (t.value) m.date = t.value;
    box.querySelector('.fate').textContent = fate(m); const n = pending.many.list.filter(x => x.on).length, b = document.getElementById('saveall'); b.disabled = !n; b.textContent = allText(n); return;
  }
  if (t.id === 'fbnote') { fb.note = t.value; return; }
  if (t.classList.contains('grow')) grow(t);
  if (d.r) o.report[d.r] = t.value;
  else if (d.q) plan(o)[+t.closest('[data-p]').dataset.p][d.q] = t.value;
  else if (d.coach) state.coach[d.coach] = t.value;
  else if (d.c) { if (d.c === 'name' && !t.value.trim()) return; o[d.c] = t.value; }
  else if (d.k) { if (d.k === 'date' && !t.value) return; o[d.k] = t.value; preview(o); }
  else if (d.e || d.s) {
    const box = t.closest('.exo'), x = o.exos[+box.dataset.i];
    if (d.e) x[d.e] = t.value; else x.sets[+t.closest('.set').dataset.j][d.s] = t.value;
    box.querySelector('.load').textContent = L.isBar(x.name) ? plates(L.top(x.sets)) : '';
    preview(o);
  } else return;
  save();
});
app.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.e === 'name') {
    const s = here(), i = +t.closest('.exo').dataset.i, x = s.exos[i], last = L.lastPerf(state, s, x.name);
    const known = L.EXOS.find(q => L.norm(q[0]) === L.norm(x.name)), box = t.closest('.exo');
    if (known) x.name = t.value = known[0];
    if (P.TIMED.includes(x.name)) { x.sets.forEach(q => { q.u = 's'; }); box.querySelector('.unit').textContent = 'Durée (s)'; }
    // Mise à jour sur place : l'utilisateur a peut-être déjà le doigt dans la case suivante.
    box.querySelector('.last').textContent = last ? `Le ${short(last.date)} : ${L.setsText(last.sets)}` : '';
    // Un exercice encore vide reprend les séries de la dernière fois.
    if (last && x.sets.length === 1 && !x.sets[0].kg && !x.sets[0].reps) {
      x.sets = last.sets.map(q => ({ ...q }));
      box.querySelectorAll('.set[data-j] input').forEach(n => { n.value = x.sets[0][n.dataset.s]; });
      box.querySelector('.sets').insertAdjacentHTML('beforeend', x.sets.slice(1).map((q, j) => setHtml(q, j + 1)).join(''));
      box.querySelector('.load').textContent = L.isBar(x.name) ? plates(L.top(x.sets)) : '';
    }
    save(); preview(s);
  }
  if (t.id === 'file' && t.files[0]) {
    let o = null; try { o = JSON.parse(await t.files[0].text()); } catch (err) { }
    if (!L.validBackup(o)) return toast("Ce fichier n'est pas une sauvegarde de l'appli");
    restoring = o; document.getElementById('restore').innerHTML = `<div class="note stack"><p>Cette sauvegarde contient ${o.clients.length} client(s) et ${o.sessions.length} séance(s). Elle remplacera tout ce qui est sur ce téléphone.</p><button data-a="restore">Remplacer mes données</button></div>`;
  }
});
addEventListener('hashchange', () => { if (shown === location.hash) return; render(); scrollTo(0, 0); });
load(); render();
if (base && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
})();
