// Transforme une séance racontée en français en données rangées. Aucun réseau, aucune IA : des règles, testées par test.js.
(function (root) {
  const fold = s => Array.from(s.normalize('NFC')).map(c => { const d = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return d.length === c.length ? d : c; }).join('').replace(/’/g, "'");
  // nom rangé : façons de le dire (sans accents). « * » = exercice compté en temps.
  const SAY = {
    'Squat': 'squat|back squat|squatte|squad', 'Squat avant': 'squat avant|front squat', 'Squat bulgare': 'squat bulgare|fente bulgare|bulgare',
    'Goblet squat': 'goblet squat|goblet', 'Hack squat': 'hack squat', 'Soulevé de terre': 'souleve de terre|soulever de terre|deadlift|sdt',
    'Soulevé de terre roumain': 'souleve de terre roumain|soulever de terre roumain|souleve roumain|soulever roumain|souleve de terre jambe tendue|rdl',
    'Développé couché': 'developpe couche|developper couche|developpe coucher|developper coucher|bench press|bench|dc',
    'Développé incliné': 'developpe incline|developper incline|developpe incliner|developper incliner|incline barre',
    'Développé militaire': 'developpe militaire|developper militaire|overhead press|developpe epaule|developper epaule',
    'Développé haltères': 'developpe haltere|developper haltere|developpe couche haltere|developpe couche aux haltere|developpe couche avec haltere',
    'Rowing barre': 'rowing barre|rowing a la barre|rowing', 'Rowing haltère': 'rowing haltere|rowing unilateral|rowing a un bras',
    'Hip thrust': 'hip thrust|hips thrust|hip trust|hip truste|hip trast|ip thrust|pont fessier', 'Tractions': 'traction|pull up|pull-up|chin up',
    'Tirage vertical': 'tirage vertical|tirage poitrine|tirage nuque|lat pulldown|pulldown|tirage haut', 'Tirage horizontal': 'tirage horizontal|tirage buste|tirage poulie basse|tirage bas',
    'Dips': 'dips|dip', 'Pompes': 'pompe|push up', 'Presse à cuisses': 'presse a cuisse|presse a jambe|leg press|presse', 'Fentes': 'fente marchee|fente avant|fente arriere|fente',
    'Leg extension': 'leg extension|legs extension|leg extenssion', 'Leg curl': 'leg curl|legs curl|leg curl allonge|leg curl assis', 'Mollets debout': 'mollet debout|extension mollet|extension de mollet|mollet a la machine|mollet assis',
    'Élévations latérales': 'elevation laterale|elevation', 'Oiseau': 'oiseau', 'Écartés': 'ecarte couche|ecarte a la poulie|ecarte poulie|ecarte|butterfly|pec deck',
    'Curl biceps': 'curl biceps|curl barre|curl haltere|biceps curl|curl', 'Curl marteau': 'curl marteau|hammer curl', 'Extension triceps': 'extension triceps|extension de triceps|triceps a la poulie|triceps poulie|barre au front',
    'Face pull': 'face pull', 'Good morning': 'good morning', 'Abducteurs': 'abducteur|abduction', 'Adducteurs': 'adducteur|adduction', 'Crunch': 'crunch|crunches|releve de buste',
    'Relevé de jambes': 'releve de jambe|releve jambe', 'Kettlebell swing': 'kettlebell swing|swing', 'Burpees': 'burpees|burpee|burpis', 'Step-up': 'step up|step-up|montee sur box',
    'Gainage*': 'gainage lateral|gainage|planche|chaise', 'Vélo*': 'velo', 'Rameur*': 'rameur', 'Tapis de course*': 'tapis de course|tapis|course a pied', 'Elliptique*': 'elliptique', 'Corde à sauter*': 'corde a sauter'
  };
  const TIMED = Object.keys(SAY).filter(k => k.endsWith('*')).map(k => k.slice(0, -1));
  const NAMES = Object.keys(SAY).map(k => k.replace('*', ''));
  const re = p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split(/[ -]+/).map(w => w.length > 2 ? w + '(?:s|x)?' : w).join('[ -]+');
  const EDGE = '(?<![a-z0-9])', END = '(?![a-z0-9])';

  /* ---- nombres dits en lettres ---- */
  const U = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16 };
  const D = { vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60 };
  const W = [...Object.keys(U), ...Object.keys(D), 'cents', 'cent'].sort((a, b) => b.length - a.length).join('|');
  const RUN = new RegExp(`(?<![\\p{L}\\d])(?:${W})(?:[ -]+(?:et[ -]+)?(?:${W}))*(?![\\p{L}\\d])`, 'giu');
  function words(t) {
    t = t.replace(RUN, (m, at, all) => {
      const w = m.toLowerCase().split(/[ -]+/), out = []; let i = 0;
      const teen = () => { if (w[i] === 'dix' && ['sept', 'huit', 'neuf'].includes(w[i + 1])) { i += 2; return 10 + U[w[i - 1]]; } return w[i] in U ? U[w[i++]] : 0; };
      const under100 = () => {
        if (w[i] === 'quatre' && /^vingts?$/.test(w[i + 1] || '')) { i += 2; return 80 + (w[i] in U ? teen() : 0); }
        if (w[i] in D) {
          const d = D[w[i++]], et = w[i] === 'et' && ['un', 'une', 'onze'].includes(w[i + 1]) ? 1 : 0, n = w[i + et];
          if (n in U && (U[n] < 10 || d === 60)) { i += et; return d + teen(); }
          return d;
        }
        return teen();
      };
      if (w.length === 1 && /^une?$/.test(w[0]) && !/^ (?:series?|séries?|fois|reps?|répétitions?|kilos?|minutes?|heures?)/i.test(all.slice(at + m.length))) return m;
      while (i < w.length) {
        if (w[i] === 'et') { out.push('et'); i++; continue; }
        let n = 0, c = false;
        if (/^cents?$/.test(w[i])) { i++; n = 100; c = true; }
        else { n = under100(); if (n > 1 && n < 10 && /^cents?$/.test(w[i] || '')) { i++; n *= 100; c = true; } }
        if (c && i < w.length && w[i] !== 'et' && !/^cents?$/.test(w[i])) n += under100();
        out.push(n);
      }
      return out.join(' ');
    });
    return t.replace(/(\d+) (?:virgule|point) (\d+)/gi, '$1,$2').replace(/(\d+)(?: ?(?:kg|kilos?))? et demie?(?!\p{L})/giu, '$1,5').replace(/(\d+) (\d{3})(?!\d)/g, '$1$2');
  }

  // Texte écrit ou collé : retire la mise en forme et ramène les notations courtes à des phrases.
  const plain = t => String(t || '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u00a0\u202f\t]/g, ' ').replace(/\*\*|__|`/g, '').split('\n').map(l => l.replace(/^(?: *(?:[>#]+|[-•–*]+(?= ))) */g, '').trim()).join('\n');
  const tidy = t => plain(t).replace(/ *\n\s*/g, '\n').trim().replace(/([^\n])\n/g, (_, c) => /[.,;:!?]/.test(c) ? c + ' ' : c + '. ')
    .replace(/(\d+) ?[x×*] ?(\d+) ?[x×*] ?(\d+(?:[.,]\d+)?) ?(?:kg|kilos?)?(?![\p{L}\d])/giu, '$1 x $2 à $3 kg').replace(/ ?@ ?(?=\d)/g, ' à ').replace(/ ?\((\d+(?:[.,]\d+)? ?(?:kg|kilos?))\)/gi, ' à $1').replace(/\s+/g, ' ').trim();

  const STOP = new Set(("on a fait du de la le les des d l un une puis ensuite apres et aussi avec il elle je j lui ai as fais faire enchaine enchaines termine terminer fini finit finir commence commencer par pour sur en au aux exercice exercices exo exos aujourd hui hier matin soir seance muscu petit petite bon bonne alors donc euh voila encore plus monte montes descendu charge charges serie series reps repetitions ca c est ete etait s sont ont nous vous tu avait avant la-dessus travaille travail bas haut corps jambes debut debute premier premiere deuxieme troisieme dernier derniere cette ce soit total poids chaque refait repris attaque attaques passe passes suivi suivie kilos kg fois ou y client cliente coaching echauffement environ bonjour salut belle merci heure heures").split(' '));
  const REMARK = /(?<![a-z])(?:est|etait|pas|tres|bien|mal|mais|parce|que|qu|qui|trop|peu|difficile|dur|facile|fatigue|fatiguee|repos|recup|recuperation|minutes?|secondes?|heures?)(?![a-z])/;
  const PAIN = /(?<![a-z])(?:mal|douleurs?|douloureu\w*|gene\w*|pique\w*|coince\w*|raide\w*|bless\w*|sensible\w*|tendinite|pincement|craqu\w*|inflamm\w*)(?![a-z])/;
  const BREAK = /[;!?\n¤]|[,.](?!\d)|(?<![a-z])(?:puis|ensuite|apres)(?![a-z])/g;

  function parse(raw, ctx = {}) {
    const T = words(tidy(raw)), n = fold(T), today = ctx.today || new Date();
    let m = n; const used = [], soft = [];
    const mask = (a, b, c) => { m = m.slice(0, a) + c.repeat(b - a) + m.slice(b); (c === '#' ? used : soft).push([a, b]); };
    const out = { client: null, newName: '', date: null, min: null, exos: [], notes: '', text: T };

    /* client */
    const hits = [];
    for (const c of ctx.clients || []) { const f = fold(c.name).trim(); if (!f) continue; const full = new RegExp(EDGE + re2(f) + END).exec(n), first = new RegExp(EDGE + re2(f.split(' ')[0]) + END).exec(n); if (full || first) hits.push({ c, full: !!full, at: (full || first).index, len: (full || first)[0].length }); }
    const best = hits.some(h => h.full) ? hits.filter(h => h.full) : hits;
    if (best.length === 1) out.client = best[0].c.id;
    else if (!best.length) { const w = /(?:avec|[Ss]éance (?:de|avec|pour)|[Cc]liente?(?: ?:)?|[Pp]our) (\p{Lu}[\p{L}-]+(?: \p{Lu}[\p{L}-]+)?)/u.exec(T); if (w && !NAMES.some(x => fold(x).startsWith(fold(w[1])))) { out.newName = w[1]; hits.push({ at: w.index + w[0].length - w[1].length, len: w[1].length }); } }
    const who = new Set(hits.flatMap(h => n.slice(h.at, h.at + h.len).split(/[ -]/)));

    /* ce qui parle d'une autre séance ne compte pas dans celle-ci */
    const spans = [];
    for (const f of n.matchAll(/(?<![a-z])(?:prochaine (?:fois|seance)|(?:seance|semaine) (?:prochaine|d'apres)|prochainement|objectif)(?![a-z])/g)) {
      const head = n.slice(0, f.index), after = n.slice(f.index + f[0].length).split(/[.!?\n]|(?<![a-z])(?:puis|ensuite)(?![a-z])/)[0], cut = [...head.matchAll(BREAK)].pop();
      let a = f.index - /(?:(?:pour|a) )?(?:la |l')?$/.exec(head)[0].length;
      // « on monte à 70 la prochaine fois » : l'objectif est dit avant
      if ((after.match(/[a-z0-9]+/g) || []).length < 2) { const start = cut ? cut.index + cut[0].length : 0, v = [...head.slice(start).matchAll(/(?<![a-z])(?:on|il|elle|je|nous|objectif)(?![a-z])/g)].pop(); a = start + (v ? v.index : 0); }
      const e = /[.!?\n]|(?<![a-z])(?:puis|ensuite)(?![a-z])/.exec(n.slice(f.index)); spans.push([a, e ? f.index + e.index : n.length, 'next']);
    }
    for (const f of n.matchAll(/(?<![a-z])(?:au lieu d[e']|contre(?= \d)|par rapport a|alors que|compare a|(?:la |a la )?(?:derniere (?:fois|seance)|semaine derniere|seance d'avant|fois d'avant))(?![a-z])/g)) {
      const e = new RegExp(BREAK.source).exec(n.slice(f.index)); spans.push([f.index, e ? f.index + Math.max(e.index, 1) : n.length, 'past']);
    }
    const next = []; spans.forEach(([a, b, k]) => { if (k === 'next' && !next.some(x => a < x[1] && b > x[0])) next.push([a, b]); });
    spans.forEach(([a, b]) => mask(a, b, '¤'));

    /* date et durée */
    const back = d => { const x = new Date(today); x.setDate(x.getDate() - d); return x; };
    let q;
    const MO = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
    if ((q = new RegExp(`(?<![a-z])(?:le )?(\\d{1,2})(?:er)? (${MO.join('|')})(?: (20\\d\\d))?(?![a-z])`).exec(m)) && +q[1] >= 1 && +q[1] <= 31) {
      const y = +(q[3] || today.getFullYear()), d = new Date(y, MO.indexOf(q[2]), +q[1]); if (!q[3] && d > today) d.setFullYear(y - 1);
      out.date = d; mask(q.index, q.index + q[0].length, '#');
    } else if ((q = /(?:^|(?<![a-z])(?:le|du|date ?:) )(\d{1,2})\/(\d{1,2})(?:\/(20\d\d|\d\d))?(?![\d/])/.exec(m) || /(?<!\d)(\d{1,2})\/(\d{1,2})\/(20\d\d|\d\d)(?!\d)/.exec(m)) && +q[1] >= 1 && +q[1] <= 31 && +q[2] >= 1 && +q[2] <= 12) {
      const y = q[3] ? +q[3] % 2000 + 2000 : today.getFullYear(), d = new Date(y, q[2] - 1, +q[1]); if (!q[3] && d > today) d.setFullYear(y - 1);
      out.date = d; mask(q.index, q.index + q[0].length, '#');
    } else if (/(?<![a-z-])avant[- ]hier(?![a-z])/.test(m)) out.date = back(2);
    else if (/(?<![a-z])hier(?![a-z])/.test(m)) out.date = back(1);
    else if ((q = /(?<![a-z])(dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)(?! prochain)(?![a-z])/.exec(m.slice(0, 90)))) { const i = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'].indexOf(q[1]); out.date = back((today.getDay() - i + 7) % 7); }
    const H = '(\\d+)(?: ?(minutes?|mn|min)| ?(?:heures?|h) ?(\\d\\d?|et quart|et demie)?)(?![a-z])';
    q = new RegExp(`(?:seance|entrainement|cours|coaching|dure|duree)(?: (?:de|d'|pendant|a|ete|muscu|musculation|environ|:))* ?${H}`).exec(m) || new RegExp(`${H}(?= (?:de |d')(?:seance|muscu|sport|travail|entrainement|coaching))`).exec(m) || new RegExp(`(?<=^|[,.] ?)${H}(?= ?[,.]|$)`).exec(m);
    if (q) { out.min = q[2] ? +q[1] : +q[1] * 60 + (q[3] === 'et quart' ? 15 : q[3] === 'et demie' ? 30 : +(q[3] || 0)); mask(q.index, q.index + q[0].length, '#'); }

    /* exercices nommés */
    const say = []; for (const k in SAY) SAY[k].split('|').forEach(p => say.push([p, k.replace('*', '')]));
    for (const x of ctx.known || []) { const f = fold(x).trim(); if (f.length > 3 && !say.some(s => s[0] === f)) say.push([f, x]); }
    say.sort((a, b) => b[0].length - a[0].length);
    const ev = [];
    for (const [p, name] of say) for (const h of m.matchAll(new RegExp(EDGE + re(p) + END, 'g'))) if (!/[§#¤]/.test(m.slice(h.index, h.index + h[0].length))) { mask(h.index, h.index + h[0].length, '§'); ev.push({ a: h.index, b: h.index + h[0].length, name }); }

    /* séries */
    const KG = ' ?(?:kg|kilos?|kilogrammes?|k)(?![a-z])', REP = ' ?(?:reps?|repets?|repetitions?)(?![a-z])', TM = ' ?(secondes?|sec|s|minutes?|min|mn)(?![a-z])', NB = '(\\d+(?:[.,]\\d+)?)', LIST = '(\\d+(?:[.,]\\d+)?(?:(?: ?, ?| et | puis | )\\d+(?:[.,]\\d+)?)+)';
    const at = (src, i) => { const r = new RegExp(src, 'y'); r.lastIndex = i; return r.exec(m); };
    const list = s => s.match(/\d+(?:[.,]\d+)?/g);
    const val = s => String(s).replace('.', ',');
    const secs = (v, u) => String(/^m/.test(u) ? Math.round(+v.replace(',', '.') * 60) : v);
    function weight(i, count) {
      const c = '[ ,]*(?:chacune? )?(?:(?:toujours |charge |charges )?(?:a|avec|de|avec une charge de|avec un poids de) )?'; let r;
      if (count > 1 && (r = at(`${c}${LIST}${KG}`, i)) && list(r[1]).length === count) return { b: i + r[0].length, kgs: list(r[1]) };
      if ((r = at(`${c}${NB}${KG}`, i))) return { b: i + r[0].length, kgs: [r[1]] };
      if ((r = at(`[ ,]*(?:a|avec) ${NB}(?!\\d|[.,]\\d| ?%|${REP}|${TM}| ?(?:series?|fois|x|×)(?![a-z])| (?:sur 10|pour cent))`, i))) return { b: i + r[0].length, kgs: [r[1]] };
      return null;
    }
    // « de 8 à 12 » : fourchette de répétitions et non 12 kg
    const range = i => { const r = at(`${NB} (?:a|ou|-) ${NB}(${REP})?`, i); return r && !at(KG, i + r[0].length) && (r[3] || (+r[2] > +r[1] && +r[2] - +r[1] <= 5)) ? r : null; };
    function spec(i) {
      let r, b, reps = [], u = '';
      if ((r = at('(\\d{1,2}) ?(series?|fois|x|×|\\*)(?![a-z])', i))) {
        const c = +r[1], ser = r[2][0] === 's'; b = i + r[0].length; if (!c || c > 20) return null;
        const s = at('[ ,:]*(?:(?:de|a|par|chaque) )?', b)[0].length, j = b + s; let k;
        if (!ser && (k = at(NB + KG, j))) return { b: j + k[0].length, sets: [{ reps: String(c), kg: val(k[1]) }] };
        if (c > 1 && (k = at(`${LIST}(?:${REP})?`, j)) && list(k[1]).length === c && !at(KG, j + k[0].length)) { reps = list(k[1]); b = j + k[0].length; }
        else if (at(NB + KG, j)) { /* charge seule, lue plus bas */ }
        else if ((k = at("(?:au )?max\\w*|(?:jusqu')?a l'echec|echec", j))) b = j + k[0].length;
        else if ((k = range(j))) { reps = [k[1]]; b = j + k[0].length; }
        else if ((k = at(NB + TM, j))) { reps = [secs(k[1], k[2])]; u = 's'; b = j + k[0].length; }
        else if ((k = at(`${NB}(?:${REP})?(?! ?(?:series?|fois|x|×)(?![a-z]))`, j))) { reps = [k[1]]; b = j + k[0].length; }
        else if (!ser) return null;
        const w = weight(b, c); if (w) b = w.b;
        return { b, sets: Array.from({ length: c }, (_, z) => ({ reps: reps[z] ?? reps[0] ?? '', kg: w ? val(w.kgs[z] ?? w.kgs[0]) : '', ...(u && { u }) })) };
      }
      if ((r = at(`(?:(\\d) )?(derniere|premiere)s?(?: series?)?(?: (?:est|etait|on|a|ete|montee?|monte|passee?|faite|fait|je|j'ai|il|elle)){0,4} (?:a|avec|de) ${NB}(${KG}|${REP})?`, i))) return { b: i + r[0].length, edit: { count: +(r[1] || 1), first: r[2] === 'premiere', [r[4] && new RegExp(REP).test(r[4]) ? 'reps' : 'kg']: val(r[3]) } };
      if ((r = range(i)) && r[3]) { b = i + r[0].length; const w = weight(b, 1); return { b: w ? w.b : b, sets: [{ reps: r[1], kg: w ? val(w.kgs[0]) : '' }] }; }
      if ((r = at(NB + REP, i))) { b = i + r[0].length; const w = weight(b, 1); return { b: w ? w.b : b, sets: [{ reps: r[1], kg: w ? val(w.kgs[0]) : '' }] }; }
      if ((r = at(`(\\d{1,2}) a ${NB}(${KG})?(?! ?%|${REP}|${TM}| sur )`, i))) return { b: i + r[0].length, sets: [{ reps: r[1], kg: val(r[2]) }], pair: !r[3] };
      if ((r = at(NB + TM, i))) return { b: i + r[0].length, sets: [{ reps: secs(r[1], r[2]), kg: '', u: 's' }], time: true };
      if ((r = at(NB + KG, i))) return { b: i + r[0].length, kg: val(r[1]) };
      if (/§ (?:a|avec) $/.test(m.slice(0, i)) && (r = at(NB + '(?! ?%| sur )', i))) return { b: i + r[0].length, kg: val(r[1]) };
      return null;
    }
    for (let i = 0; i < m.length; i++) {
      if (!/[\ddp]/.test(m[i]) || (i && /[a-z0-9]/.test(m[i - 1])) || /\d[.,]$/.test(m.slice(0, i))) continue;
      const s = spec(i); if (!s) continue;
      ev.push({ a: i, ...s }); i = s.b - 1;
    }
    ev.sort((x, y) => x.a - y.a);

    /* rattacher chaque série à son exercice */
    const key = s => fold(s).replace(/s\b/g, ''), exos = out.exos, link = [];
    const exo = name => { let x = exos.find(e => key(e.name) === key(name)); if (!x) { x = { name, note: '', sets: [], kg: '' }; exos.push(x); } return x; };
    const cap = s => s[0].toUpperCase() + s.slice(1);
    const content = (a, b) => { const o = []; for (const w of m.slice(a, b).matchAll(/[a-z][a-z-]*/g)) if (!STOP.has(w[0]) && !who.has(w[0])) o.push([a + w.index, a + w.index + w[0].length]); return o; };
    const canon = s => { const f = key(s); return /^mollet/.test(f) ? 'Mollets debout' : /^abdo/.test(f) ? 'Crunch' : cap(s); };
    let cur = null, last = 0;
    ev.forEach((e, z) => {
      if (e.name) {
        const nx = ev[z + 1], from = [...m.slice(0, e.a).matchAll(BREAK)].pop(), to = new RegExp(BREAK.source).exec(m.slice(e.b));
        const cl = m.slice(from ? from.index : 0, to ? e.b + to.index : m.length), own = nx && !nx.name;
        if (!own && !exos.some(x => x.name === e.name) && (PAIN.test(cl) || /(?<![a-z])pas(?![a-z])/.test(cl))) return;
        cur = exo(e.name); link.push([e.a, cur]); last = e.b; return;
      }
      const nx = ev[z + 1], gap = m.slice(e.b, nx ? nx.a : m.length);
      if (e.sets && !e.time && !e.pair) {
        const busy = cur && cur.sets.length;
        const tail = /^ (?:de |d'|du |des |au |aux |a la |en |sur le |sur la )([a-z][a-z' -]*)/.exec(m.slice(e.b));
        if ((!cur || busy) && nx && nx.name && /^ (?:de |d'|du |des |au |aux |a la |en |sur le |sur la |sur )?$/.test(gap) && (!cur || gap.length > 1)) { cur = exo(nx.name); }
        else {
          const cut = [...m.slice(last, e.a).matchAll(BREAK)].pop(), a = cut ? last + cut.index + cut[0].length : last, w = content(a, e.a), piece = w.length ? m.slice(w[0][0], w[w.length - 1][1]) : '';
          if (piece && w.length <= 5 && !REMARK.test(m.slice(a, e.a))) { const p0 = w[0][0], p1 = w[w.length - 1][1]; cur = exo(canon(T.slice(p0, p1))); link.push([p0, cur]); used.push([p0, p1]); }
          else if ((!cur || busy) && tail && !/^(?:chaque|cote|bras|jambe|main|repos|recup|suite|plus|moins)/.test(tail[1])) {
            const st = e.b + tail[0].length - tail[1].length, sp = /(?<![a-z])(?:puis|ensuite|apres|et|avec|a|mais)(?![a-z])/.exec(tail[1]), p1 = st + (sp ? sp.index : tail[1].length), name = T.slice(st, p1).trim();
            if (name && name.split(' ').length <= 4 && !REMARK.test(fold(name))) { cur = exo(canon(name)); used.push([st, p1]); }
          }
        }
      }
      if (e.time && nx && nx.name && TIMED.includes(nx.name) && /^ (?:de |d'|sur le |au )$/.test(gap)) cur = exo(nx.name);
      if (!cur) return;
      if (e.time && !(cur && TIMED.includes(cur.name) && !cur.sets.length)) return;
      if (e.pair && cur.sets.length && cur.sets[cur.sets.length - 1].u) return;
      if (e.kg !== undefined) {
        if (/(?:pese|perdu|pris|poids(?: de corps)?|fait) (?:\w+ )?$/.test(m.slice(0, e.a))) return;
        const blank = cur.sets.filter(s => !s.kg);
        if (!cur.sets.length) cur.kg = e.kg; else if (blank.length) blank.forEach(s => { s.kg = e.kg; });
        else if (/(?:mont|fini|termin|jusqu)\S*(?: \S+)? $/.test(m.slice(0, e.a))) cur.sets[cur.sets.length - 1].kg = e.kg; else return;
      } else if (e.edit) {
        if (!cur.sets.length) return;
        const c = Math.min(e.edit.count, cur.sets.length), t = e.edit.first ? cur.sets.slice(0, c) : cur.sets.slice(-c);
        t.forEach(s => { if (e.edit.kg) s.kg = e.edit.kg; if (e.edit.reps) s.reps = e.edit.reps; });
      } else {
        const p = cur.sets[cur.sets.length - 1];
        e.sets.forEach(s => { if (!s.kg && cur.kg) s.kg = cur.kg; if (!s.reps && p) { s.reps = p.reps; if (p.u) s.u = p.u; } });
        cur.sets.push(...e.sets);
      }
      used.push([e.a, e.b]); last = e.b;
      // « 20 kg de chaque côté » à la barre : on compte la barre
      const side = /^ (?:de chaque|par|chaque) cote/.exec(m.slice(e.b));
      if (side) { const g = e.kg || (e.sets && e.sets[0].kg); if (g && ctx.isBar && ctx.isBar(cur.name)) { cur.sets.concat(cur.sets.length ? [] : [cur]).forEach(s => { if (s.kg === g) s.kg = val(20 + 2 * +g.replace(',', '.')); }); cur.note = `${g} kg de chaque côté, barre de 20 kg comprise dans la charge`; } used.push([e.b, e.b + side[0].length]); last = e.b + side[0].length; }
      const arm = /^ par (?:bras|main|jambe)/.exec(m.slice(e.b));
      if (arm) { cur.note = arm[0].trim(); used.push([e.b, e.b + arm[0].length]); }
    });
    exos.forEach(x => { if (!x.sets.length) x.sets.push({ reps: '', kg: x.kg, ...(TIMED.includes(x.name) && { u: 's' }) }); delete x.kg; });

    /* le reste devient des notes, sans rien perdre d'utile */
    const box = { pain: [], next: next.map(([a, b]) => T.slice(a, b)), other: [] };
    const hide = (...l) => Array.from(T, (c, i) => l.some(([a, b]) => i >= a && i < b) ? '\u0001' : c).join('');
    const shown = hide(...used), free = hide(...used, ...soft);
    let from = 0;
    const piece = (a, b) => {
      const s = free.slice(a, b), f = fold(s), left = [...f.matchAll(/[a-z]{2,}/g)].filter(w => !STOP.has(w[0]) && !who.has(w[0]) && !/^(?:fois|avec|dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)$/.test(w[0]));
      if (!left.length || (left.length === 1 && left[0][0].length < 4)) return;
      const text = shown.slice(a, b).replace(/\u0001+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,;:]*(?:(?:et|puis|ensuite|après|de|à|du|la|le|les|avec|alors|donc|aussi)\s+)*/i, '').trim(); if (!text) return;
      const dot = Math.max(T.lastIndexOf('.', a - 1), -1), x = link.filter(l => l[0] > dot && l[0] < b).pop();
      (PAIN.test(f) ? box.pain : box.other).push((x && x[0] < a ? x[1].name + ' : ' : '') + text);
    };
    const cuts = [...n.matchAll(/[,;.!?\n]|(?<![a-z])(?:puis|ensuite)(?![a-z])/g)].filter(h => !(/[,.]/.test(h[0]) && /\d/.test(n[h.index + 1] || '') && /\d/.test(n[h.index - 1] || ''))).map(h => [h.index, h.index + h[0].length]);
    ev.forEach(e => { if (!e.name && used.some(x => x[1] === e.b)) cuts.push([e.b, e.b]); });
    cuts.push(...next);
    cuts.sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { if (a >= from) { piece(from, a); from = b; } });
    piece(from, T.length);
    const sec = (t, l) => l.length ? `${t} :\n${l.map(x => '- ' + cap(x.trim().replace(/^(?:et|mais) /i, ''))).join('\n')}` : '';
    out.notes = [sec('À surveiller', box.pain), sec('Prochaine séance', box.next.filter(x => x.trim())), sec('Remarques', box.other)].filter(Boolean).join('\n\n');
    return out;
  }
  function re2(f) { return f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[ -]+/g, '[ -]+'); }
  // Une pause vaut un point, sauf si la phrase continue (« … à 60 kg »).
  const join = (a, b) => !a ? b : !b ? a : a + (/[.,;!?]$/.test(a) ? ' ' : /^(?:à|a|de|avec|kg|kilos?|et|la dernière|séries?|fois|x|\d)(?!\p{L})/iu.test(b) ? ' ' : '. ') + b;
  // Plusieurs séances collées d'un coup : une entrée par séance. aside = texte autour, qui n'appartient à aucune séance.
  const DAY = '(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)', MONTH = '(?:janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre)';
  function split(raw, ctx = {}) {
    const t = plain(raw).trim(), who = (ctx.clients || []).map(c => re2(c.name.trim().split(/\s+/)[0])).filter(Boolean).join('|');
    const start = new RegExp(`^(?:(?:[Ll]a|[Uu]ne|[Mm]a) )?[Ss][ée]ance (?:(?:n° ?)?\\d+(?= *(?:[:.\\n-]|$))|(?:avec|de|pour|:) ?(?:\\p{Lu}${who ? `|(?:${who})(?!\\p{L})` : ''})|du (?:\\d|${DAY}))`, 'u');
    const line = new RegExp(`^(?:Avec \\p{Lu}|Cliente? ?:|(?:[Dd]ate ?: ?|[Ll]e )?(?:${DAY} )?\\d{1,2}(?:er)? ${MONTH}|(?:[Dd]ate ?: ?|[Ll]e )?\\d{1,2}\\/\\d{1,2}(?![\\d]))`, 'iu');
    const cuts = [0]; for (const b of t.matchAll(/\n+|[.!?] +/g)) { const i = b.index + b[0].length, rest = t.slice(i); if (start.test(rest) || (b[0].includes('\n') && line.test(rest))) cuts.push(i); }
    const sets = (x, k) => parse(x, ctx).exos.some(e => e.sets.some(q => q.reps || (k && q.kg))), list = [], aside = []; let acc = '';
    cuts.forEach((c, i) => {
      const part = t.slice(c, cuts[i + 1] ?? t.length);
      if (!i && cuts.length > 1 && /\n\s*\n\s*$/.test(part) && !start.test(part) && !line.test(part) && !sets(part)) { aside.push(part.trim()); return; }
      acc += part; if (sets(acc, true)) { list.push(acc.trim()); acc = ''; }
    });
    if (acc.trim()) { if (list.length) list[list.length - 1] += '\n\n' + acc.trim(); else list.push(acc.trim()); }
    if (list.length < 2) return { list: [t], aside: [] };
    const p = list[list.length - 1].split(/\n\s*\n/); let k = p.length; while (k > 1 && !sets(p[k - 1])) k--;
    aside.push(...p.slice(k)); list[list.length - 1] = p.slice(0, k).join('\n\n');
    return { list, aside };
  }
  const api = { parse, split, join, words, TIMED, NAMES };
  if (typeof module !== 'undefined') module.exports = api; else root.Parse = api;
})(this);
