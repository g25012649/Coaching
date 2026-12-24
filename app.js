(() => {
'use strict';
const L = Lib, KEY = 'juju-muscu-v1', app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const date = (s, o = { weekday: 'long', day: 'numeric', month: 'long' }) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('fr-FR', o); };
const short = s => date(s, { day: 'numeric', month: 'short' });
const toast = t => { const e = document.getElementById('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2600); };
const base = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
const fresh = () => ({ v: 1, coach: { name: '', phone: '' }, clients: [], sessions: [], backupAt: 0 });

let state = fresh(), broken = false;
function load() {
  const raw = localStorage.getItem(KEY); if (!raw) return;
  try { const o = JSON.parse(raw); if (!L.validBackup(o)) throw 0; state = o; } catch (e) { broken = true; }
}
function save() {
  if (broken) return;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast("Enregistrement impossible : la mémoire de l'iPhone est pleine"); }
}
const client = id => state.clients.find(c => c.id === id);
const session = id => state.sessions.find(s => s.id === id);
const go = h => { if (location.hash === h) render(); else location.hash = h; };
const page = (title, sub, back, body, right = '') => `<header><div>${back || right ? `<div class="bar">${back ? `<a href="${back[0]}">‹ ${esc(back[1])}</a>` : '<span></span>'}${right}</div>` : ''}<h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div></header><main>${body}</main>`;
const status = s => s.fb ? '<span class="st back">Retour reçu</span>' : s.sentAt ? '<span class="st sent">Envoyée</span>' : '<span class="st">À envoyer</span>';
const field = (id, label, val, attrs = '') => `<div><label for="${id}">${label}</label><input id="${id}" value="${esc(val)}" ${attrs}></div>`;

function barbell(total) {
  const p = L.plates(total); if (!p) return '';
  const H = { 25: 80, 20: 80, 15: 70, 10: 58, 5: 44, 2.5: 34, 1.25: 26 }, W = { 25: 17, 20: 15, 15: 13, 10: 11, 5: 9, 2.5: 7, 1.25: 6 }, K = { 25: 'p25', 20: 'p20', 15: 'p15', 10: 'p10', 5: 'p5', 2.5: 'p2', 1.25: 'p1' };
  let x = 92, side = '';
  for (const q of p) { side += `<rect class="${K[q]}" x="${x}" y="${45 - H[q] / 2}" width="${W[q]}" height="${H[q]}" rx="3"/>`; x += W[q] + 2; }
  const half = `<rect class="steel" x="0" y="42" width="86" height="6"/><rect class="steel" x="84" y="35" width="6" height="20" rx="1"/><rect class="steel" x="90" y="40" width="${Math.max(84, x - 82)}" height="10" rx="2"/>${side}`;
  const w = Math.max(180, x + 14);
  return `<svg viewBox="${-w} 0 ${2 * w} 90" role="img" aria-label="Barre chargée à ${L.kg(total)} kg">${half}<g transform="scale(-1 1)">${half}</g></svg><p class="mute">${p.length ? `Par côté : ${p.map(L.kg).join(' + ')}` : 'Barre à vide'}, barre de 20 kg</p>`;
}

/* ---------- écrans ---------- */
function vHome() {
  const ios = /iPhone|iPad/.test(navigator.userAgent), app_ = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const old = state.sessions.length && Date.now() - (state.backupAt || 0) > 14 * 864e5;
  const rows = [...state.clients].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(c => {
    const l = L.ofClient(state, c.id).pop();
    return `<li><a href="#/client/${esc(c.id)}"><span><b>${esc(c.name)}</b><span class="mute">${l ? 'Dernière séance le ' + short(l.date) : 'Pas encore de séance'}</span></span>${l ? status(l) : ''}</a></li>`;
  }).join('');
  return page('Mes clients', '', null, `
    ${broken ? '<div class="note tip">Les données de cet appareil sont illisibles. Elles n\'ont pas été effacées. Restaure ta dernière sauvegarde dans les réglages.</div>' : ''}
    ${ios && !app_ ? '<div class="note tip"><h3>Installe l\'appli avant de commencer</h3><p>Dans Safari, touche Partager, puis « Sur l\'écran d\'accueil ». Ouvre-la ensuite depuis son icône : ce que tu saisis ici ne sera pas repris dans l\'appli installée.</p></div>' : ''}
    ${old ? '<div class="note tip"><p>Tes séances ne sont que sur ce téléphone. Fais une sauvegarde pour ne rien perdre.</p><button class="plain" data-a="backup">Sauvegarder maintenant</button></div>' : ''}
    ${rows ? `<ul class="list">${rows}</ul>` : '<p>Ajoute ton premier client pour noter sa séance.</p>'}
    <form class="stack" data-f="client">${field('cname', 'Nouveau client', '', 'placeholder="Prénom et nom" autocomplete="off" required')}<button class="pri wide">Ajouter le client</button></form>
    ${state.sessions.length ? '<div class="stack"><h2>Réponse d\'un client</h2><textarea id="reply" rows="3" aria-label="Réponse du client" placeholder="Colle ici le message reçu, avec le code à la fin"></textarea><button class="wide" data-a="reply">Enregistrer la réponse</button></div>' : ''}`,
    '<a href="#/reglages">Réglages</a>');
}
function chart(pts) {
  if (pts.length < 2) return `<p>${pts.length ? `Charge max : ${L.kg(pts[0].kg)} kg le ${short(pts[0].date)}. La courbe apparaît à la deuxième séance.` : ''}</p>`;
  const p = pts.slice(-12), v = p.map(q => q.kg), lo = Math.min(...v), hi = Math.max(...v), X = i => 12 + i * 306 / (p.length - 1), Y = k => hi === lo ? 75 : 120 - (k - lo) * 90 / (hi - lo);
  const e = p.length - 1;
  return `<svg class="chart" viewBox="0 0 330 160" role="img" aria-label="Charge max de ${L.kg(v[0])} à ${L.kg(v[e])} kg"><line x1="0" x2="330" y1="136" y2="136"/><path d="M${p.map((q, i) => X(i) + ' ' + Y(q.kg)).join('L')}"/>${p.map((q, i) => `<circle cx="${X(i)}" cy="${Y(q.kg)}" r="4.5"/>`).join('')}<text class="v" x="4" y="${Y(v[0]) - 12}">${L.kg(v[0])} kg</text><text class="v" x="326" y="${Y(v[e]) - 12}" text-anchor="end">${L.kg(v[e])} kg</text><text x="4" y="155">${short(p[0].date)}</text><text x="326" y="155" text-anchor="end">${short(p[e].date)}</text></svg>
    <table><tr><th>Séance</th><th>Charge max</th></tr>${[...p].reverse().map(q => `<tr><td>${short(q.date)}</td><td>${L.kg(q.kg)} kg</td></tr>`).join('')}</table>`;
}
let exoPick = '';
function vClient(c) {
  const all = L.ofClient(state, c.id), names = [];
  all.forEach(s => s.exos.forEach(e => { if (L.top(e.sets) && !names.some(n => L.norm(n) === L.norm(e.name))) names.push(e.name); }));
  if (!names.includes(exoPick)) exoPick = names[0] || '';
  return page(c.name, c.goal, ['#/', 'Clients'], `
    <div class="stack"><button class="pri wide" data-a="new">Nouvelle séance</button>${all.length ? '<button class="wide" data-a="again">Reprendre la dernière séance</button>' : ''}</div>
    ${all.length ? `<section class="stack"><h2>Séances</h2><ul class="list">${[...all].reverse().map(s => `<li><a href="#/seance/${esc(s.id)}"><span><b>${esc(date(s.date))}</b><span class="mute">${esc(s.exos.map(e => e.name).filter(Boolean).join(', ') || 'Sans exercice')}</span></span>${status(s)}</a></li>`).join('')}</ul></section>` : ''}
    ${names.length ? `<section class="stack"><h2>Progression</h2><select id="pick" aria-label="Exercice">${names.map(n => `<option${n === exoPick ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select><div id="prog">${chart(L.progress(state, c.id, exoPick))}</div></section>` : ''}
    <section class="stack"><h2>Fiche</h2>
      ${field('f-name', 'Nom', c.name, 'data-c="name"')}${field('f-phone', 'Téléphone', c.phone, 'data-c="phone" type="tel" placeholder="06 12 34 56 78"')}${field('f-goal', 'Objectif', c.goal, 'data-c="goal" placeholder="Ex. : prise de masse"')}
      <div><label for="f-info">À savoir</label><textarea id="f-info" data-c="info" rows="3" placeholder="Matériel, gênes, habitudes">${esc(c.info)}</textarea></div>
      <button class="del" data-a="delclient">Supprimer ce client</button></section>`);
}
const setHtml = (t, j) => `<div class="set" data-j="${j}"><span>${j + 1}</span><input data-s="kg" inputmode="decimal" aria-label="Charge, série ${j + 1}" value="${esc(t.kg)}"><input data-s="reps" inputmode="numeric" aria-label="Répétitions, série ${j + 1}" value="${esc(t.reps)}"><button data-a="delset" aria-label="Retirer la série ${j + 1}">×</button></div>`;
function exoHtml(s, e, i) {
  const last = e.name && L.lastPerf(state, s, e.name);
  return `<section class="exo" data-i="${i}"><input class="name" data-e="name" list="exos" aria-label="Exercice" placeholder="Nom de l'exercice" autocomplete="off" value="${esc(e.name)}">
    <p class="mute last">${last ? `Le ${short(last.date)} : ${esc(L.setsText(last.sets))}` : ''}</p>
    <div class="load">${L.isBar(e.name) ? barbell(L.top(e.sets)) : ''}</div>
    <div class="sets"><div class="set head"><span></span><span>Charge (kg)</span><span>Répétitions</span><span></span></div>
    ${e.sets.map(setHtml).join('')}</div>
    <div class="row"><button data-a="addset">Ajouter une série</button><button class="plain del" data-a="delexo">Retirer l'exercice</button></div>
    <input data-e="note" aria-label="Consigne" placeholder="Consigne ou ressenti sur cet exercice" value="${esc(e.note)}"></section>`;
}
function vSession(s) {
  const c = client(s.clientId), f = s.fb;
  return page(`Séance de ${c.name.split(/\s+/)[0]}`, date(s.date), ['#/client/' + c.id, c.name], `
    ${f ? `<section class="note stack"><h2>Son retour</h2><p>Difficulté ${esc(f.difficulty)}/10. Ressenti : ${esc(String(f.feeling).toLowerCase())}. Courbatures : ${esc(String(f.level).toLowerCase())}${(f.zones || []).length ? ` (${esc(f.zones.join(', ').toLowerCase())})` : ''}.</p>${f.note ? `<p>« ${esc(f.note)} »</p>` : ''}</section>` : ''}
    <div class="two">${field('s-date', 'Date', s.date, 'type="date" data-k="date"')}${field('s-min', 'Durée (min)', s.min, 'inputmode="numeric" data-k="min"')}</div>
    <div class="stack">${s.exos.map((e, i) => exoHtml(s, e, i)).join('')}<button class="wide" data-a="addexo">Ajouter un exercice</button></div>
    <datalist id="exos">${[...new Set([...L.EXOS.map(e => e[0]), ...state.sessions.flatMap(x => x.exos.map(e => e.name))])].filter(Boolean).map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div><label for="s-notes">Notes pour toi</label><textarea id="s-notes" data-k="notes" rows="4" placeholder="Touche le micro du clavier pour dicter">${esc(s.notes)}</textarea><p class="mute">Le client ne les voit pas.</p></div>
    <div><label for="s-comment">Commentaire pour ${esc(c.name.split(/\s+/)[0])}</label><textarea id="s-comment" data-k="comment" rows="4" placeholder="Ex. : belle profondeur au squat, on monte de 2,5 kg la prochaine fois">${esc(s.comment)}</textarea></div>
    <section class="stack"><h2>Envoyer au client</h2>
      <details><summary>Voir le message</summary><p class="note pre" id="msg"></p></details>
      <button class="pri wide" data-a="send" data-by="wa">Envoyer par WhatsApp</button>
      <div class="two"><button data-a="send" data-by="sms">SMS</button><button data-a="send" data-by="copy">Copier</button></div>
      ${c.phone ? '' : `<p class="mute">Ajoute le numéro de ${esc(c.name.split(/\s+/)[0])} dans sa fiche pour ouvrir directement la conversation.</p>`}</section>
    <button class="del" data-a="delsession">Supprimer cette séance</button>`);
}
function vSettings() {
  return page('Réglages', '', ['#/', 'Clients'], `
    <section class="stack"><h2>Toi</h2>${field('k-name', 'Ton prénom', state.coach.name, 'data-coach="name"')}${field('k-phone', 'Ton numéro WhatsApp', state.coach.phone, 'data-coach="phone" type="tel" placeholder="06 12 34 56 78"')}<p class="mute">Ton prénom et ton numéro sont inclus dans le lien envoyé aux clients, pour que leur réponse t'arrive directement.</p></section>
    <section class="stack"><h2>Sauvegarde</h2><p>Tout est enregistré sur ce téléphone et nulle part ailleurs. ${state.backupAt ? 'Dernière sauvegarde le ' + new Date(state.backupAt).toLocaleDateString('fr-FR') + '.' : 'Aucune sauvegarde pour le moment.'}</p>
      <button class="pri" data-a="backup">Sauvegarder</button>
      <label class="btn" for="file">Restaurer une sauvegarde</label><input id="file" type="file" accept=".json,application/json" hidden><div id="restore"></div></section>`);
}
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
let link = null;
function render() {
  const h = location.hash; link = null;
  if (h.startsWith('#c=')) { link = L.readClientLink(h.slice(3)); app.innerHTML = link ? vFeedback(link) : page('Lien incomplet', '', null, '<p>Demande à ton coach de te renvoyer le lien de la séance.</p>'); return; }
  const [, kind, id] = h.split('/');
  const c = kind === 'client' && client(id), s = kind === 'seance' && session(id);
  app.innerHTML = c ? vClient(c) : s && client(s.clientId) ? vSession(s) : kind === 'reglages' ? vSettings() : vHome();
  if (s) preview(s);
}
const preview = s => { const m = document.getElementById('msg'); if (m) m.textContent = text(s); };
const text = s => L.message(s, client(s.clientId), state.coach, L.phone(state.coach.phone) ? base : '', date(s.date));
const here = () => { const [, k, id] = location.hash.split('/'); return k === 'seance' ? session(id) : k === 'client' ? client(id) : null; };
async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { toast('Copie refusée par le navigateur'); return false; } }
// Deux touches pour supprimer : la première change le libellé.
function sure(b) { if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = 'Toucher encore pour supprimer'; return false; }

async function backup() {
  const f = new File([JSON.stringify(state)], `juju-sauvegarde-${L.today()}.json`, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
  } catch (e) { if (e.name !== 'AbortError') toast('Sauvegarde impossible'); return; }
  if (broken) return;
  state.backupAt = Date.now(); save(); render(); toast('Sauvegarde créée');
}
function newSession(c, from) {
  const s = { id: L.uid(), clientId: c.id, date: L.today(), created: Date.now(), min: from ? from.min : '60', exos: from ? from.exos.map(e => ({ name: e.name, note: '', sets: e.sets.map(t => ({ ...t })) })) : [], notes: '', comment: '', sentAt: 0, fb: null };
  state.sessions.push(s); save(); go('#/seance/' + s.id);
}
let restoring = null;
const acts = {
  backup,
  new: () => newSession(here()),
  again: () => newSession(here(), L.ofClient(state, here().id).pop()),
  delclient(b) { if (!sure(b)) return; const c = here(); state.clients = state.clients.filter(x => x !== c); state.sessions = state.sessions.filter(s => s.clientId !== c.id); save(); go('#/'); },
  delsession(b) { if (!sure(b)) return; const s = here(); state.sessions = state.sessions.filter(x => x !== s); save(); go('#/client/' + s.clientId); },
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
  const c = { id: L.uid(), name, phone: '', goal: '', info: '' }; state.clients.push(c); save(); go('#/client/' + c.id);
});
app.addEventListener('input', e => {
  const t = e.target, d = t.dataset, o = here();
  if (t.id === 'fbnote') { fb.note = t.value; return; }
  if (d.coach) state.coach[d.coach] = t.value;
  else if (d.c) { if (d.c === 'name' && !t.value.trim()) return; o[d.c] = t.value; }
  else if (d.k) { if (d.k === 'date' && !t.value) return; o[d.k] = t.value; preview(o); }
  else if (d.e || d.s) {
    const box = t.closest('.exo'), x = o.exos[+box.dataset.i];
    if (d.e) x[d.e] = t.value; else x.sets[+t.closest('.set').dataset.j][d.s] = t.value;
    box.querySelector('.load').innerHTML = L.isBar(x.name) ? barbell(L.top(x.sets)) : '';
    preview(o);
  } else return;
  save();
});
app.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'pick') { exoPick = t.value; document.getElementById('prog').innerHTML = chart(L.progress(state, here().id, exoPick)); }
  if (t.dataset.e === 'name') {
    const s = here(), i = +t.closest('.exo').dataset.i, x = s.exos[i], last = L.lastPerf(state, s, x.name);
    const known = L.EXOS.find(q => L.norm(q[0]) === L.norm(x.name)), box = t.closest('.exo');
    if (known) x.name = t.value = known[0];
    // Mise à jour sur place : l'utilisateur a peut-être déjà le doigt dans la case suivante.
    box.querySelector('.last').textContent = last ? `Le ${short(last.date)} : ${L.setsText(last.sets)}` : '';
    // Un exercice encore vide reprend les séries de la dernière fois.
    if (last && x.sets.length === 1 && !x.sets[0].kg && !x.sets[0].reps) {
      x.sets = last.sets.map(q => ({ ...q }));
      box.querySelectorAll('.set[data-j] input').forEach(n => { n.value = x.sets[0][n.dataset.s]; });
      box.querySelector('.sets').insertAdjacentHTML('beforeend', x.sets.slice(1).map((q, j) => setHtml(q, j + 1)).join(''));
      box.querySelector('.load').innerHTML = L.isBar(x.name) ? barbell(L.top(x.sets)) : '';
    }
    save(); preview(s);
  }
  if (t.id === 'file' && t.files[0]) {
    let o = null; try { o = JSON.parse(await t.files[0].text()); } catch (err) { }
    if (!L.validBackup(o)) return toast("Ce fichier n'est pas une sauvegarde de l'appli");
    restoring = o; document.getElementById('restore').innerHTML = `<div class="note tip stack"><p>Cette sauvegarde contient ${o.clients.length} client(s) et ${o.sessions.length} séance(s). Elle remplacera tout ce qui est sur ce téléphone.</p><button data-a="restore">Remplacer mes données</button></div>`;
  }
});
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
load(); render();
if (base && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
})();
