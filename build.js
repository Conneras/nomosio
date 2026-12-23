/*
 * Νομόσιο build:  node build.js  →  public/
 *
 * Περιεχόμενο:  content/site.js       ρυθμίσεις Stripe, ερωτήσεις (και government.js, changes.js)
 *               content/evidence.json νόμοι, υποθέσεις, χρήμα, πολιτικές, «τι ακούγεται»
 *               data/moves.json       «τι δικαιούμαι»
 *               content/deadlines.js  «μέχρι πότε έχω;»
 * Εμφάνιση:     src/app.css, src/app.js
 * Σελίδες συνδρομής, όρων και απορρήτου: src/legal.js
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const at = (...p) => path.join(__dirname, ...p);
const read = f => fs.readFileSync(at(f), 'utf8');
// The running server uses a fresh temporary directory for each build.
const staging=process.env.NOMOSIO_STAGE;
const OUT = staging?path.join(staging,'public'):at('public');
const SITE = require('./content/site.js');
const DEADLINES = require('./content/deadlines.js');
const {calendar,today}=require('./content/calendar');
const {variants}=require('./content/deadline-rules');
const rows=JSON.parse(read('data/dates.json'));
const pending=rows.filter(d=>d.kind==='pending');
const builtDay=today(),DATES=calendar(rows,builtDay).filter(d=>d.until>=builtDay);
const EV = JSON.parse(read('content/evidence.json'));
const MOVES = JSON.parse(read('data/moves.json')).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
const browserModule=name=>`(()=>{const module={exports:{}};\n${read('content/'+name+'.js')}\nreturn module.exports;})()`;
const tools=require('./content/choices').tools;
const expiry=t=>MOVES.find(m=>m.id===t.move).until;
const until=t=>expiry(t)?` data-until="${expiry(t)}"`:'';
const available=tools.filter(t=>!expiry(t)||expiry(t)>=builtDay);
const decisions=`(()=>{const {tools,run,included,num,euro}=${browserModule('choices')};\n${read('src/choices-client.js')}\n})();`;
new (require('node:vm').Script)(decisions,{filename:'assets/choices.js'});
const CSS=read('src/app.css')+'\n'+read('src/choices.css'), JS=`'use strict';\nconst rules=${browserModule('deadline-rules')}, profiles=${browserModule('profiles')}, ics=${browserModule('ics')};\n`+read('src/app.js')+'\n'+read('src/calendar-client.js');
const plan=read('src/plan.js');
new (require('node:vm').Script)(plan,{filename:'assets/plan.js'});
const datedMoves=MOVES.map(m=>m.notice?{...m,...m.notice}:m);
require('./tools/check-calendar')(datedMoves,rows,builtDay);
const samples=[...datedMoves.map(m=>({...m,link:'/kiniseis/#mv-'+m.id})),...DATES.map(d=>({...d,link:'/prothesmia/#d-'+d.id}))]
  .filter(x=>x.until>=builtDay&&x.mail!==false)
  .map(({id,link,until,short,gain,who,needs,skip,kind,revision})=>({id,link,until,short,gain,who,needs,skip,kind,revision}))
  .sort((a,b)=>a.until.localeCompare(b.until));
new (require('node:vm').Script)(JS, {filename:'assets/app.js'});
const stamp = t => crypto.createHash('sha1').update(t).digest('hex').slice(0, 8);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const https = u => /^https:\/\/[^\s"'<>]+$/.test(u || '') ? u : '';
const day = d => new Date(d + 'T12:00:00').toLocaleDateString('el-GR', { day: 'numeric', month: 'long', year: 'numeric' });
const ext = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
const lawNum = num => (String(num || '').match(/Ν\.\s*(\d{4})\/(\d{4})/) || []).slice(1);

/* ── Βαθμοί ─────────────────────────────────────────────────────────── */
const IMPACT = { pro: ['g', 'Βοηθάει τον πολίτη'], kata: ['b', 'Βλάπτει τον πολίτη'], mixed: ['x', 'Και τα δύο'] };
const tag = (cls, text) => `<span class="tag ${cls}">${text}</span>`;
const impactTag = i => i ? tag(...IMPACT[i]) : tag('x', 'Χωρίς βαθμό');

const PILLARS = [
  ['Μετρήσεις διεθνών οργανισμών', 3, EV.INDICES],
  ['Νόμοι', 2, EV.LAWS.filter(l => l.impact)],
  ['Υποθέσεις, δημόσιο χρήμα, κόμματα', 2, [...EV.CASES.filter(c => !c.nograde), ...EV.MONEY.filter(m => m.counted), ...EV.PARTIES]],
  ['Υγεία, ελευθερίες, σύνορα, άμυνα', 2, EV.POLICIES.filter(p => p.impact)]
] .map(([n,w,l])=>[n,w,l.filter(x=>!x.nograde&&!x.pending)]);
const counted = PILLARS.flatMap(p => p[2]);
const sum = l => l.reduce((a, x) => a + x.score, 0);
const BALANCE = Math.round(PILLARS.reduce((a, [, w, l]) => a + sum(l) * w, 0) / PILLARS.reduce((a, [, w, l]) => a + l.length * 10 * w, 0) * 100);
const GOOD = counted.filter(x => x.score > 0).length, BAD = counted.filter(x => x.score < 0).length, BOTH = counted.length - GOOD - BAD;
const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);

/* ── Κομμάτια ───────────────────────────────────────────────────────── */
const wrap = (h, cls = '') => `<section${cls ? ` class="${cls}"` : ''}><div class="wrap">${h}</div></section>`;
const more = (label, html) => `<details><summary>${label}</summary><div class="more">${html}</div></details>`;
const list = html => `<div class="items">${html}</div>`;
const links = rows => `<ul class="links">${rows.map(([href, t, d]) => `<li><a href="${href}"><b>${t}</b><span>${d}</span></a></li>`).join('')}</ul>`;
const lawLink = (num, pdf) => {
  const [n, y] = lawNum(num);
  const href=pdf || `https://api.et.gr/apiLAW/1/${y}/${n}/pdf`;
  return n ? `<p>${ext(href, `Ν. ${n}/${y} · ${href.includes('hellenicparliament.gr')?'Βουλή των Ελλήνων':'Εθνικό Τυπογραφείο (PDF)'}`)}</p>` : '';
};
const item = ({ id, tags, title, text, body, label }) =>
  `<article class="item"${id ? ` id="${id}"` : ''}>${tags || ''}<h3>${title}</h3><p>${text}</p>${body ? more(label || 'Περισσότερα και πηγές', body) : ''}</article>`;

const moreLinks = x => (x.links || []).map(([u, t]) => `<p>${ext(u, t)}</p>`).join('');
function detail(x) {
  const note = x.nograde ? 'Χωρίς βαθμό.' : x.counted === false ? `Δεν μετράει δεύτερη φορά στον βαθμό: ${x.dup}.`
    : x.score != null && x.impact !== null ? `Βαθμός: ${signed(x.score)} (από −10 έως +10).${x.st === 'acquittal' ? ' Ο βαθμός είναι για όσα αποδείχθηκαν, όχι για όσους αθωώθηκαν.' : ''}` : '';
  return `<p>${x.sum}</p>` +
    (x.facts && x.facts.length ? `<ul>${x.facts.map(f => `<li>${f}</li>`).join('')}</ul>` : '') +
    lawLink(x.num, x.pdf) +
    moreLinks(x) +
    (x.just ? `<p><b>Η εκτίμησή μας</b><br>${x.just}</p>` : '') +

    `<p class="src">${[x.src ? 'Πηγές: ' + x.src + '.' : '', note].filter(Boolean).join(' ')}</p>`;
}
const policies = sec => list(EV.POLICIES.filter(p => p.sec === sec).map(p =>
  item({ tags: impactTag(p.impact), title: p.t, text: p.s, body: detail(p) })).join(''));

/* Ζυγαριά: γέρνει ανάλογα με το συνολικό αποτέλεσμα */
function scaleSvg() {
  const deg = Math.max(-13, Math.min(13, -BALANCE / 100 * 13)), r = deg * Math.PI / 180, L = 130, cx = 230, y = 42;
  const dx = Math.cos(r) * L, dy = Math.sin(r) * L, f = n => +n.toFixed(1);
  /* Γραμμές λίγο στραβές, σαν τραβηγμένες με στιλό. Η κλίση βγαίνει από τους βαθμούς. */
  const pan = (px, py, c) => {
    const x = +px, b = +py + 78, p = (a, z) => `${f(x + a)} ${f(b + z)}`;
    return `<path class="thin" d="M${px} ${py}Q${p(-25, -42)} ${p(-45, 0)}M${px} ${py}Q${p(20, -36)} ${p(44, 1)}"/>
  <path class="${c}" d="M${p(-58, 0)}Q${p(-2, 4)} ${p(57, -1)}C${p(50, 24)} ${p(26, 35)} ${p(1, 34)}C${p(-28, 35)} ${p(-50, 22)} ${p(-57, 1)}"/>
  <path class="${c} thin" d="M${p(-38, 8)}L${p(-46, 15)}M${p(-21, 8)}L${p(-36, 24)}M${p(-4, 9)}L${p(-22, 29)}M${p(13, 8)}L${p(-6, 31)}M${p(30, 8)}L${p(11, 30)}M${p(45, 8)}L${p(29, 24)}"/>`;
  };
  return `<svg class="scale" viewBox="0 0 460 236" role="img" aria-label="Ζυγαριά που γέρνει προς την πλευρά «${BALANCE < 0 ? 'βλάπτουν' : 'βοηθούν'}»">
  <path d="M${cx} ${y + 9}C${cx - 3} 100 ${cx + 3} 160 ${cx - 1} 221M${cx - 56} 223C${cx - 20} 219 ${cx + 22} 224 ${cx + 55} 221"/><path style="stroke-width:5" d="M${f(cx - dx)} ${f(y - dy)}Q${cx - 20} ${y - 5} ${f(cx + dx)} ${f(y + dy)}"/>
  ${pan(f(cx - dx), f(y - dy), 'gd')}${pan(f(cx + dx), f(y + dy), 'bd')}<path style="stroke:var(--blue)" d="M${cx + 8} ${y - 4}C${cx + 4} ${y - 13} ${cx - 11} ${y - 9} ${cx - 9} ${y + 1}C${cx - 7} ${y + 11} ${cx + 10} ${y + 9} ${cx + 8} ${y - 5}"/></svg>`;
}

/* Σκίτσα: χαρτί με κυκλωμένη ημερομηνία, γράμμα */
const ART = {
  paper: '<svg class="art" aria-hidden="true" viewBox="0 0 120 128"><path class="k" d="M30 79c18-3 38-1 58-3l1 13c-19 2-40 0-60 3z"/><path class="p" d="M21 9C40 7 62 8 79 7c8 7 15 14 22 22-1 30 1 61-1 91-26 2-53 0-79 1C19 84 22 46 21 9Z"/><path class="p" d="M79 7c1 8 0 15 1 22 7 1 14 0 21 0"/><path class="p q1" d="M33 47c16-2 34 1 52-1M33 61c12-1 25 1 38-1M33 106c9-1 18 1 27-1"/><path class="p" d="M36 84c5-1 9 0 14-1M58 84c8-1 15 1 23-1"/><path class="p r" d="M40 72c22-5 52-3 56 9 3 13-25 16-43 15-21-1-33-8-28-17 4-8 24-11 44-10"/></svg>',
};

/* ── Αρχική ─────────────────────────────────────────────────────────── */
/* Ίδια ημέρα; Πρώτα ό,τι αφορά τους περισσότερους. */
const wide = m => m.who.includes('όλοι') ? 0 : m.who.includes('οδηγός') ? 1 : m.who.includes('μισθωτός') ? 2 : m.who.includes('ενοικιαστής') ? 3 : 4;
const upcoming = datedMoves.filter(m => m.until).sort((a, b) => a.until < b.until ? -1 : a.until > b.until ? 1 : wide(a) - wide(b));
const soon = upcoming.filter(m=>m.until>=today() && m.kind!=='check');
const home=()=>require('./src/home')({moves:MOVES,tools:available,payments:DATES.filter(d=>d.kind==='payment'),laws:EV.LAWS,soon,builtDay,updated:SITE.updated,esc,lawNum,art:ART.paper,deadlines:DEADLINES});

/* ── Τι δικαιούμαι ──────────────────────────────────────────────────── */
const WHO = [['', 'Όλα'], ['υποψήφιος','Υποψήφιος ΓΕΛ'], ['ιδιώτης','Ιδιώτης'], ['άνεργος','Άνεργος'], ['αιτών θέρμανσης','Θέρμανση'], ['μισθωτός', 'Μισθωτός'], ['ελεύθερος επαγγελματίας', 'Ελεύθερος επαγγελματίας'], ['επιχείρηση', 'Έχω επιχείρηση'], ['αγρότης', 'Αγρότης'], ['συνταξιούχος', 'Συνταξιούχος'],
  ['γονιός', 'Γονιός'], ['νέος έως 25', 'Νέος έως 25'], ['ιδιοκτήτης σπιτιού', 'Έχω σπίτι'], ['ενοικιαστής', 'Νοικιάζω'],
  ['οδηγός', 'Οδηγός'], ['ασθενής', 'Υγεία και αναπηρία'], ['Έλληνας εξωτερικού', 'Ζω στο εξωτερικό']];

function moveItem(m) {
  const tool=available.find(t=>t.move===m.id);
  const notice=m.notice?.until>=builtDay?m.notice:null;
  const dl = m.deadline && m.deadline.text ? m.deadline : null;
  return `<article class="item" id="mv-${esc(m.id)}" data-words="Έξυπνες Κινήσεις ${esc(m.keywords||'')}" data-who="${esc(m.who.join('|'))}">${m.until ? `<span class="tag w" data-until="${m.until}">${m.kind==="check"?"Έλεγχος":"Έως"} ${day(m.until)}</span>` : ''}
    <h3>${esc(m.short)}</h3><p>${esc(m.gain)}</p>
    ${tool?`<a class="try" href="/parathyraki/#${tool.id}">Παραθυράκι · ${esc(tool.title)} →</a>`:''}
    ${DEADLINES.filter(d=>d.move===m.id&&variants[d.id].some(v=>v[1])).map(d=>`<a class="try" href="/prothesmia/#ypologismos-${d.id}">Υπολόγισε την προθεσμία · ${esc(d.label)} →</a>`).join('')}
    <button class="pick clear" type="button" hidden>+ Στο πλάνο μου</button>
    ${notice?`<p data-notice data-until="${notice.until}">${esc(notice.gain)} ${ext(notice.deadline.sourceUrl,'ΑΑΔΕ')}</p>`:''}
    ${m.id.startsWith('prosopikos-voithos')?`<button type="button" class="clear" data-local="${m.until}">Υπενθύμιση νέας αίτησης στη συσκευή</button><br><button type="button" class="clear" data-local="2026-12-31">Υπενθύμιση συναίνεσης στη συσκευή</button>`:''}
    ${more('Δες τα 3 βήματα', `<ol class="actions">${m.todo.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <p class="warnbox"><b>Πρόσεξε:</b> ${esc(m.watchShort)}</p>
      ${https(m.actionUrl) ? `<div class="btns"><a class="btn" href="${esc(m.actionUrl)}" target="_blank" rel="noopener">${esc(m.actionLabel||'Άνοιξε την επίσημη σελίδα')}</a></div>` : ''}
      ${m.fallback&&https(m.fallback.url)?`<p>${ext(m.fallback.url,esc(m.fallback.label))}</p>`:''}
      ${m.template?`<details class="deep"><summary>${esc(m.templateTitle)}</summary><p>Συμπλήρωσε τις αγκύλες στο δικό σου μήνυμα. Το Νομόσιο δεν στέλνει τίποτα για σένα.</p><p class="letter">${esc(m.template)}</p><button class="clear copy-letter" type="button" aria-live="polite" hidden>Αντιγραφή κειμένου</button></details>`:''}
      <details class="deep"><summary>Όροι και εξαιρέσεις</summary><p>${esc(m.benefit)}</p><ul>${m.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      ${notice?`<div data-notice data-until="${notice.until}"><b>Για την πληρωμή του 2026</b><ul>${notice.details.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>`: ''}
      ${dl ? `<p><b>Μέχρι πότε:</b> ${esc(dl.text)} ${https(dl.sourceUrl) ? ext(dl.sourceUrl, 'Πηγή') : ''}</p>` : ''}
      ${m.watchOut ? `<p><b>Πρόσεξε ακόμη:</b> ${esc(m.watchOut)}</p>` : ''}</details>
      <p class="src">Νομική βάση ή επίσημη ανακοίνωση · ${esc(m.law.replace(/\.$/,''))}. Ελέγχθηκε στις ${day(m.checkedOn)}. Πηγές: ${m.sources.map(s => https(s.url) ? ext(s.url, esc(s.title)) : esc(s.title)).join(' · ')}</p>`)}
  </article>`;
}
const routes=require('./content/routes').map(r=>({...r,steps:r.steps.map(([id,note])=>{
  const m=MOVES.find(m=>m.id===id);
  if(!m)throw Error('Missing guide '+id);
  return {m,note};
}).filter(({m})=>!m.until||m.until>=builtDay)})).filter(r=>r.steps.length>1);
const routeBox=()=>`<section class="situations" hidden>
  <label for="situation">Τι σε απασχολεί;</label>
  <select id="situation" autocomplete="off"><option value="">Διάλεξε για να δεις τι να ελέγξεις πρώτα</option>
  ${routes.map((r,i)=>`<option value="${i}">${esc(r.title)}</option>`).join('')}</select>
  ${routes.map((r,i)=>`<div data-route="${i}" hidden><p>${esc(r.tip)}</p>
    <ol>${r.steps.map(({m,note})=>`<li${m.until?` data-until="${m.until}"`:''}>${esc(note)}
    <a href="#mv-${m.id}">${esc(m.short)} →</a></li>`).join('')}</ol>
    <p class="small">Πρόκειται για σημεία ελέγχου. Κάθε δικαίωμα κρίνεται χωριστά.</p>
    <button class="clear" type="button">Προσθήκη στο πλάνο μου</button></div>`).join('')}
  </section>`;
const kiniseis = () => wrap(`<h1>Έξυπνες <mark class="hl">Κινήσεις</mark></h1>
  <p class="sub">Δες τι δικαιούσαι, διάλεξε όσες ιδιότητες σε αφορούν και κράτησε τα βήματά σου.</p>
  <p><a href="/parathyraki/">Παραθυράκι · Σύγκρινε ποσά</a> · <a href="/prothesmia">Βρες την προθεσμία</a></p>
  ${routeBox()}
  <section id="my-plan" hidden>
    <h2>Το πλάνο μου</h2><output></output><p class="small upcoming" hidden></p><ul></ul>
    <div class="controls" hidden><button type="button" class="btn save">Λήψη πλάνου</button><button type="button" class="clear">Καθαρισμός</button></div>
    <p class="small storage">Τα βήματα μένουν σε αυτή την καρτέλα. Κατέβασε το πλάνο για να το κρατήσεις.</p>
  </section>
  <div id="who" hidden><label class="find">Ψάξε μια λέξη<input type="search" id="find" placeholder="π.χ. ενοίκιο, αυτοκίνητο, σύνταξη"></label>
  <details><summary>Φίλτρα ανά ιδιότητα</summary>
  <div class="who" role="group" aria-label="Ποιος είσαι;">${WHO.map(([v, t], i) => `<button type="button" data-who="${v}" aria-pressed="${!i}">${t}</button>`).join('')}</div>
  </details></div>
  <p class="small" id="count" role="status">${MOVES.length} συνολικά.</p>
  <div class="items" style="display:flex;flex-direction:column">${MOVES.map(moveItem).join('')}</div>
  <p class="small">Είναι γενική ενημέρωση. Για τη δική σου περίπτωση, ρώτα λογιστή, δικηγόρο ή γιατρό.</p>`, 'hero');

/* ── Μέχρι πότε έχω; ────────────────────────────────────────────────── */
const prothesmia = () => wrap(`${ART.paper}<h1>Μέχρι πότε έχω;</h1>
  <p class="sub">Διάλεξε τι συνέβη. Η ημερομηνία που θα δεις είναι ενδεικτική.</p>
  <form id="dl" hidden><label>Τι έγινε;<select name="rule">${DEADLINES.map(d => `<option id="ypologismos-${d.id}" value="${d.id}" data-ask="${esc(d.ask)}" data-note="${esc(d.note)}" data-move="${d.move}">${esc(d.label)}</option>`).join('')}</select></label>
  <label>Ποια περίπτωση σε αφορά;<select name="variant"></select></label>
  <label><span id="dlask"></span><input type="date" name="date" min="2000-01-01" required></label>
  <button class="btn" style="margin-top:22px">Δες μέχρι πότε έχεις</button></form>
  <div id="dlout" class="box" role="status" hidden></div>
  <h2 style="margin-top:44px">Προθεσμίες ανά περίπτωση</h2>
  <table class="rows times"><tbody>${DEADLINES.map(d => `<tr><th scope="row"><a href="/kiniseis#mv-${d.move}">${esc(d.label)}</a></th><td>${variants[d.id].filter(o=>o[1]).map(([s,n,u,k])=>esc(s)+' · '+(k==='camera'?'10 εργάσιμες και ':'')+n+(u==='m'?' μήνες':' ημέρες')).join('<br>')||'Ατομικός έλεγχος'}</td></tr>`).join('')}</tbody></table>
  <p class="small">Γενική ενημέρωση. Η δική σου περίπτωση μπορεί να έχει άλλο χρόνο. Για κάτι σοβαρό πήγαινε αμέσως σε δικηγόρο ή λογιστή.</p>`, 'hero') + dates();

/* Τακτικές πληρωμές και δηλώσεις, ανά μήνα */
const MONTHS = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
const DWHO = WHO.filter(([v]) => !v || DATES.some(d => d.who.includes(v)));
const dates = () => wrap(`<h2 id="imerologio">Τι πληρώνεται και πότε</h2>
  <p><a href="/imerologio">Αποθήκευσε τις ημερομηνίες σου</a></p>
  <p>Το «Έλεγξε» είναι δική μας υπενθύμιση. Επιβεβαίωσε την προθεσμία και το ποσό με την αρμόδια υπηρεσία.</p>
  <div class="who" id="who" hidden>${DWHO.map(([v, t]) => `<button type="button" data-who="${esc(v)}" aria-pressed="${!v}">${esc(t)}</button>`).join('')}</div>
  <p class="small" id="count" role="status">${DATES.length} συνολικά.</p>
  ${[...new Set(DATES.map(d => d.until.slice(0, 7)))].map((k, n) => `<details class="month" data-hide-empty${n ? '' : ' open'}><summary>${MONTHS[k.slice(5) - 1]} ${k.slice(0, 4)}</summary>${[...new Set(DATES.filter(d => d.until.startsWith(k)).map(d => d.until))].map(u =>
    `<div class="day" data-until="${u}"><b class="when">${new Date(u + 'T12:00:00').toLocaleDateString('el-GR', { weekday: 'long', day: 'numeric', month: 'long' })}</b>${DATES.filter(d => d.until === u).map(d =>
      `<div class="item date" id="d-${d.id}" data-who="${esc(d.who.join('|'))}"><p>${tag('x',d.kind==='check'?'Έλεγξε':d.kind==='payment'?'Πληρωμή':'Προθεσμία')} <b>${esc(d.short)}</b> · ${esc(d.gain)}${d.watch ? ` ${esc(d.watch)}` : ''} ${d.kind==="deadline"&&d.confidence!=="high"?"Επιβεβαίωσε την ημέρα με τον φορέα. ":""}${ext(d.url, d.url.includes('taxheaven') ? 'Πηγή (αντίγραφο της εγκυκλίου)' : 'Πηγή')}</p></div>`).join('')}</div>`).join('')}</details>`).join('')}
  ${more('Περιμένουμε επιβεβαίωση',`<p>Δεν ορίζουμε ημερομηνία μέχρι να επιβεβαιωθεί από τον αρμόδιο φορέα.</p><ul>${pending.map(d=>`<li>${esc(d.short)} · ${ext(d.url,'Πηγή')}</li>`).join('')}</ul>`)}
  <p class="small">Δεν καλύπτουμε όλες τις υποχρεώσεις. Ρώτα τον λογιστή σου για τις δικές σου.</p>`);

/* ── Νόμοι και κράτος ───────────────────────────────────────────────── */
const TOPICS = [
  ['nomoi', 'Νόμοι', 'Τι αλλάζει στην πράξη. Η αξιολόγηση είναι γνώμη της σύνταξης.'],
  ['skandala', 'Μεγάλες υποθέσεις', 'Τι έγινε και τι αποφάσισαν τα δικαστήρια.'],
  ['xrima', 'Δημόσιο χρήμα', 'Πού πήγαν τα χρήματα. Τι χρωστούν τα κόμματα.'],
  ['kyvernisi', 'Κυβέρνηση', 'Ποιοι αποφασίζουν και πώς τα πάει η χώρα.'],
  ['ygeia', 'Υγεία και ελευθερίες', 'Νοσοκομεία, φάρμακα, ταυτότητες, κάμερες.'],
  ['synora', 'Άμυνα και σύνορα', 'Όπλα, συμφωνίες, μετανάστευση.']
];
const tekmiria = () => wrap(`<h1>Νόμοι και κράτος</h1>
  <p class="sub">Διάλεξε θέμα.</p>
  ${links([...TOPICS.map(([s, t, d]) => ['/tekmiria/' + s, t, d]), ['/radar', 'Τι ακούγεται', 'Φήμες: τι είναι αλήθεια και τι δεν έχει αποδειχθεί.']])}`, 'hero');

const lawOrder = l => { const [n, y] = lawNum(l.num); return (+y || 0) * 1e4 + (+n || 0); };
const BACK = '<a class="crumb" href="/tekmiria">‹ Όλα τα θέματα</a>';
const head = s => { const t = TOPICS.find(x => x[0] === s); return `${s==='nomoi'?'':BACK}<h1>${t[1]}</h1><p class="sub">${t[2]}</p>`; };
const INNOCENT = '<p class="small">Όποιος δεν έχει καταδικαστεί με τελική απόφαση, που δεν αλλάζει πια, θεωρείται αθώος.</p>';
const G = SITE.gov;
const topic = {
  nomoi: () => wrap(head('nomoi') + '<label class="find" id="law-find" hidden>Αναζήτηση νόμου<input type="search" autocomplete="off" id="law-query" placeholder="π.χ. μισθός ή 5364/2026"></label><p class="small" role="status" id="law-count"></p>' + list(EV.LAWS.slice().sort((a, b) => lawOrder(b) - lawOrder(a)).map(l =>
    item({ id: 'law-' + lawNum(l.num).join('-'), tags: tag('x',esc(l.num)), title: l.t, text: l.s, label:'Δες την εξήγηση και το ΦΕΚ', body: detail(l) })).join(''))+'<p><a href="/tekmiria">Κράτος, δημόσιο χρήμα και άλλα θέματα →</a></p>', 'hero'),
  skandala: () => wrap(head('skandala') + INNOCENT + list(EV.CASES.filter(x=>!x.pending).reverse().map(c =>
    item({ tags: tag('x', c.tag), title: c.t, text: c.s, body: `<p>${c.amount !== '—' ? `<b>Ποσό:</b> ${c.amount}. ` : ''}<b>Πότε:</b> ${c.years}.</p>` + detail(c) })).join('')), 'hero'),
  xrima: () => wrap(head('xrima') + INNOCENT + list(EV.MONEY.map(m => item({ tags: tag('x', m.amount), title: m.t, text: m.s, body: detail(m) })).join('')), 'hero') +
    wrap('<h2 id="kommata">Τα κόμματα</h2>' + list(EV.PARTIES.map(p =>
      item({ tags: impactTag(p.impact), title: p.t, text: p.s, body: (p.amount ? `<p><b>Ποσό:</b> ${p.amount}</p>` : '') + detail(p) })).join(''))),
  kyvernisi: () => wrap(head('kyvernisi') + `<table class="rows"><tbody>${G.people.map(([r, n]) => `<tr><th scope="row">${r}</th><td>${n}</td></tr>`).join('')}</tbody></table><p class="src">${G.asOf}</p>
    <h2 style="margin-top:40px">Η Βουλή</h2><div class="seats" aria-hidden="true">${G.seats.map(s => `<span style="flex:${s[1]};background:${s[2]}"></span>`).join('')}</div>
    <div class="legend">${G.seats.map(s => `<span><i style="background:${s[2]}"></i>${s[0]} <b>${s[1]}</b></span>`).join('')}</div><p class="src">${G.seatsNote}</p>
    ${more('Τι έγινε από το 2025', `<ul>${G.timeline.map(([d, t]) => `<li><b>${d}:</b> ${t}</li>`).join('')}</ul><p class="src">${G.src}</p>`)}`, 'hero') +
    wrap('<h2 id="deiktes">Πώς τα πάει η χώρα</h2><p class="small">Οι μετρήσεις είναι των οργανισμών. Οι βαθμοί είναι δικές μας κρίσεις.</p><p>Το 2024 το κόστος στέγασης ήταν τουλάχιστον το 40% του διαθέσιμου εισοδήματος για το 28,9% του πληθυσμού στην Ελλάδα και το 8,2% στην ΕΕ. <a href="https://ec.europa.eu/eurostat/statistics-explained/index.php?etrans=es&title=Living_conditions_in_Europe_-_housing&wpacode=8641">Eurostat</a> · Χωρίς βαθμό.</p>' + list(EV.INDICES.map(i =>
      item({ tags: tag(i.score < 0 ? 'b' : 'g', i.a), title: i.t, text: i.s, body: `<p>${i.d}</p>${moreLinks(i)}<p class="src">Πηγή: ${i.src}. Βαθμός: ${signed(i.score)}.</p>` })).join(''))),
  ygeia: () => wrap(head('ygeia') + '<h2 style="margin-top:34px">Υγεία</h2>' + policies('h'), 'hero') +
    wrap('<h2 id="epitirisi">Ελευθερίες και προσωπικά στοιχεία</h2>' + policies('st')),
  synora: () => wrap(head('synora') + '<p class="small">Τα όπλα δεν παίρνουν βαθμό. <a href="/erotiseis">Δες γιατί</a>.</p><h2 style="margin-top:34px">Άμυνα και συμφωνίες</h2>' + policies('th'), 'hero') +
    wrap('<h2 id="synora">Σύνορα και μετανάστευση</h2>' + INNOCENT + policies('z'))
};

const VERDICT = { 'Δεν αποδεικνύεται': 'x', 'Εν μέρει αλήθεια': 'w', 'Έχει καταγραφεί': 'g' };
const radar = () => wrap(`${BACK}<h1>Τι ακούγεται</h1>
  <p class="sub">Φήμες και υποψίες. Δεν μετράνε στους βαθμούς.</p>${INNOCENT}
  ${list(EV.RADAR.map(r => item({ tags: tag(VERDICT[r.v] || 'x', r.v), title: r.t, text: r.s,
    body: `<p><b>Τι λένε:</b> ${r.claim}</p><p><b>Τι ξέρουμε:</b> ${r.doc}</p><p><b>Τι δεν έχει αποδειχθεί:</b> ${r.unp}</p><p><b>Τι παρακολουθούμε:</b> ${r.watch}</p><p class="src">Πηγές: ${r.src}</p>` })).join(''))}`, 'hero');

/* ── Ερωτήσεις, βαθμοί, αρχαίοι ─────────────────────────────────────── */
const erotiseis = () => wrap(`<h1>Ερωτήσεις</h1>
  <div class="items">${SITE.faq.map(([q, a]) => `<details class="item q"><summary><h2>${q}</h2></summary><div class="more"><p>${a}</p></div></details>`).join('')}</div>`, 'hero');

const methodos = () => wrap(`<h1>Πώς βάζουμε βαθμό</h1>
  ${scaleSvg()}<p>${GOOD} θετικά, ${BAD} αρνητικά, ${BOTH} με μηδενικό βαθμό. Η επιλογή θεμάτων και τα βάρη επηρεάζουν το αποτέλεσμα.</p>
  <ol><li>Διαλέγουμε νόμους και υποθέσεις που αφορούν πολύ κόσμο. Δεν ελέγχουμε τα πάντα.</li>
  <li>Κοιτάμε τι έγινε στην πράξη: δικαστήρια, ανεξάρτητες αρχές, επίσημοι αριθμοί.</li>
  <li>Βάζουμε βαθμό από −10 (βλάπτει πολύ) έως +10 (βοηθάει πολύ). Τον βαθμό τον βάζουμε εμείς και γράφουμε τον λόγο.</li>
  <li>Αν αλλάξουν τα στοιχεία, αλλάζει και ο βαθμός.</li></ol>
  <div class="box"><p><b>Δεν μετράνε ποτέ:</b> φήμες, εξαγγελίες, αγορές όπλων και ό,τι γράφει «Χωρίς βαθμό».</p></div>
  ${more('Ο ακριβής υπολογισμός', `<p>Το συνολικό αποτέλεσμα σήμερα είναι <b>${signed(BALANCE)}</b>, σε κλίμακα από −100 έως +100.</p>
    <table class="rows"><tbody>${PILLARS.map(([n, w, l]) => `<tr><th scope="row">${n}<br>${l.length} στοιχεία, βάρος ×${w}</th><td class="num">${signed(Math.round(sum(l) / l.length * 10))}</td></tr>`).join('')}</tbody></table>
    <p>Πολλαπλασιάζουμε κάθε βαθμό με το βάρος της ομάδας του. Διαιρούμε το άθροισμα με το δεκαπλάσιο του αθροίσματος των βαρών όλων των στοιχείων και πολλαπλασιάζουμε με 100. Στρογγυλοποιούμε στο τέλος. Το μηδέν μετρά στον παρονομαστή. Τα στοιχεία χωρίς βαθμό εξαιρούνται. Η ζυγαριά γέρνει πλήρως στο ±100.</p>
    <p>Υπόθεση που τέλειωσε με αθώωση δεν παίρνει βαθμό. Παίρνει μόνο αν έμεινε κάτι άλλο αποδεδειγμένο, για παράδειγμα επίσημος έλεγχος, ομολογία εταιρείας ή ευρωπαϊκή απόφαση. Τότε ο βαθμός είναι για αυτό και όχι για όσους αθωώθηκαν. Ό,τι ανήκει σε υπόθεση που έχει ήδη βαθμό δεν μετράει δεύτερη φορά.</p>`)}
  <h2 id="allages" style="margin-top:44px">Τι άλλαξε</h2>
  ${SITE.changes.map(([d, l], i) => `<details${i ? '' : ' open'}><summary>${day(d)}</summary><div class="more"><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></div></details><br>`).join('')}`, 'hero');

const arxaioi = () => wrap(`<h1>Τι έλεγαν οι αρχαίοι</h1>
  <p class="sub">Δέκα φράσεις για τον νόμο και την εξουσία.</p>
  ${list(EV.COUNCIL.map(f => `<article class="item"><p style="margin:0">${f.q.el}</p><p class="small"><b>${f.n}</b>, ${f.era}</p>${more('Το αρχαίο κείμενο', `<p class="ancient" lang="grc">${f.q.gr}</p><p class="src">${f.q.cite}. ${f.q.auth === 'verified' ? 'Το κείμενο σώζεται.' : 'Του το αποδίδουν άλλοι αρχαίοι συγγραφείς.'}</p>`)}</article>`).join(''))}`, 'hero');

/* ── Όλες οι σελίδες ────────────────────────────────────────────────── */
const { imerologio, syndromi, oroi, aporrito, ypanaxorisi, SELLER, OPEN } = require('./src/legal.js')({ SITE, MOVES, wrap, more, ext, esc, day });
const MENU = [['/', 'Νέα'], ['/tekmiria/nomoi', 'Νόμοι'], ['/kiniseis', 'Δικαιώματα'], ['/imerologio', 'Ημερολόγιο']];
const PAGES = [
  ['', 'Νομόσιο | Νέα και νόμοι με απλά λόγια', 'Τι αλλάζει, ποιον αφορά και τι κάνεις. Ειδήσεις, νόμοι, προθεσμίες και δικαιώματα με τις πηγές τους.', home],
  ['parathyraki', 'Παραθυράκι', 'Σύγκρινε νόμιμες επιλογές, δες ποσά, όρια και εξαιρέσεις. Τι να ρωτήσεις και ποια έγγραφα θα χρειαστείς.',()=>require('./src/choices')({tools:available,moves:MOVES,esc,day,ext,wrap,until})],
  ['kiniseis', 'Έξυπνες Κινήσεις · Τι δικαιούμαι', 'Χρήματα, εκπτώσεις και δικαιώματα που δίνει ο νόμος, με βήματα και επίσημους συνδέσμους.', kiniseis],
  ['prothesmia', 'Μέχρι πότε έχω;', 'Πήρες επίσημο χαρτί; Βάλε την ημέρα και δες πόσο χρόνο έχεις για να αντιδράσεις.', prothesmia],
  ['tekmiria', 'Νόμοι και κράτος', 'Νόμοι, μεγάλες υποθέσεις, δημόσιο χρήμα, κυβέρνηση, υγεία και άμυνα με απλά λόγια.', tekmiria],
  ...TOPICS.map(([s, t, d]) => ['tekmiria/' + s, t, d, topic[s]]),
  ['radar', 'Τι ακούγεται', 'Φήμες και υποψίες: τι είναι αλήθεια και τι δεν έχει αποδειχθεί.', radar],
  ['erotiseis', 'Ερωτήσεις', 'Ποιος βάζει τους βαθμούς, αν είμαστε με κόμμα, από πού βγάζουμε χρήματα.', erotiseis],
  ['methodos', 'Πώς βάζουμε βαθμό', 'Τέσσερα απλά βήματα, ο ακριβής υπολογισμός και τι άλλαξε.', methodos],
  ['imerologio', 'Το δικό σου ημερολόγιο', 'Διάλεξε θέματα και αποθήκευσε δωρεάν τις ημερομηνίες που σε αφορούν, χωρίς εγγραφή.', imerologio],
  ['syndromi', 'Συνδρομή', 'Ενημέρωση με email. 60 € τον χρόνο για δύο άτομα ή 6 € τον μήνα για ένα άτομο.', syndromi],
  ...(OPEN ? [['ypanaxorisi','Υπαναχώρηση','Ηλεκτρονική δήλωση υπαναχώρησης από τη συνδρομή.',ypanaxorisi]] : []),
  ['oroi', OPEN?'Όροι χρήσης και συνδρομής':'Όροι χρήσης', 'Πώς χρησιμοποιείς το Νομόσιο και τις πηγές του.', oroi],
  ['aporrito', 'Τα προσωπικά σου στοιχεία', 'Τι βλέπουμε και τι όχι.', aporrito],
  ['arxaioi', 'Τι έλεγαν οι αρχαίοι', 'Δέκα φράσεις για τον νόμο και την εξουσία.', arxaioi]
];
/* Παλιές διευθύνσεις που μπορεί να έχει αποθηκεύσει κάποιος */
const REDIRECTS = {
  paixnidia: '/', symmetoxi: '/imerologio', ...(OPEN?{}:{ypanaxorisi: '/oroi'}), 'tekmiria/deiktes': '/tekmiria/kyvernisi#deiktes', 'tekmiria/kommata': '/tekmiria/xrima#kommata',
  'tekmiria/epitirisi': '/tekmiria/ygeia#epitirisi', 'tekmiria/geopolitiki': '/tekmiria/synora'
};

/* Το «Ν» του νόμου, που γίνεται και «έγινε» (✓) */
const LOGO = '<svg aria-hidden="true" width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 26.6L6.6 5.7"/><path class="v" d="M6.6 5.7L20.8 26C22.5 16 24 10 26 4"/></svg>';
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="#1d3fb0"/><g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path stroke="#fff" d="M4 12V4"/><path stroke="#ffe45c" d="M4 4L10 12 13 3"/></g></svg>';
function html([slug, title, desc, fn]) {
  const url = 'https://nomosio.gr/' + (slug==='404'?'404.html':slug ? slug+'/' : ''), full = slug ? title + ' | Νομόσιο' : title, here = '/' + slug;
  const on = h => here === h ? ' aria-current="page"' : '';
  return `<!doctype html>
<html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${full}</title><meta name="description" content="${desc}"><link rel="canonical" href="${url}">
<meta property="og:title" content="${full}"><meta property="og:description" content="${desc}"><meta property="og:type" content="website"><meta property="og:locale" content="el_GR"><meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark"><meta name="theme-color" media="(prefers-color-scheme:light)" content="#ffffff"><meta name="theme-color" media="(prefers-color-scheme:dark)" content="#12141d">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/commissioner-greek.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/app.css?v=${stamp(CSS)}"></head>
<body><a class="skip" href="#main">Πήγαινε στο κείμενο</a>
<header class="top"><div class="wrap"><a class="logo" href="/">${LOGO}Νομόσιο</a><nav class="menu" aria-label="Μενού">${MENU.map(([h, t]) => `<a href="${h}"${on(h)}>${t}</a>`).join('')}</nav><a class="join" href="/syndromi"${on('/syndromi')}>Συνδρομή</a></div></header>
<main id="main">
${['kiniseis','parathyraki'].includes(slug)?'<div class="wrap oikos-return"><a href="/akinita/">Τα ακίνητά μου →</a> Ε9 και επιλογές ανά ακίνητο</div>':''}
${fn()}
${slug==='imerologio'?`<script id="catalog" type="application/json">${JSON.stringify(samples).replace(/</g,'\\u003c')}</script>`:''}
</main>
<footer><div class="wrap"><div class="flinks"><a href="/akinita/">Ακίνητα</a><a href="/parathyraki/">Παραθυράκι</a><a href="/syndromi">Συνδρομή</a>${OPEN?'<a href="/ypanaxorisi">Υπαναχώρηση</a>':''}<a href="/erotiseis">Ερωτήσεις</a><a href="/tekmiria">Κράτος</a><a href="/prothesmia">Προθεσμίες</a><a href="/methodos">Πώς βάζουμε βαθμό</a><a href="/methodos#allages">Διορθώσεις</a><a href="/aporrito">Προσωπικά στοιχεία</a><a href="/oroi">Όροι</a><a href="/arxaioi">Οι αρχαίοι</a></div>
<p>Ανεξάρτητη σελίδα, χωρίς κόμμα. Εκδότης: ${SELLER}. Δικά μας κείμενα με άδεια CC BY 4.0. Ενημερώθηκε στις ${day(SITE.updated)}.</p></div></footer>
<script src="/assets/app.js?v=${stamp(JS)}" defer></script>
${slug==='parathyraki'?`<script src="/assets/choices.js?v=${stamp(decisions)}" defer></script>`:''}
${slug==='kiniseis'?`<script src="/assets/plan.js?v=${stamp(plan)}" defer></script>`:''}</body></html>
`;
}

/* ── Παραγωγή ───────────────────────────────────────────────────────── */
MOVES.forEach(m => { if (m.todo?.length !== 3 || !m.watchShort) throw new Error('Λείπουν τα 3 μικρά βήματα (todo) ή το σύντομο «Πρόσεξε» (watchShort): ' + m.id); });
DEADLINES.forEach(d => { if (!MOVES.some(m => m.id === d.move)) throw new Error('Προθεσμία χωρίς κίνηση: ' + d.id); });
MOVES.forEach(m => { if (!m.short || !m.gain) throw new Error('Λείπει ο απλός τίτλος (short) ή το όφελος (gain): ' + m.id); });
if(staging&&fs.existsSync(OUT))throw Error('Ο φάκελος δοκιμής δεν είναι κενός');
if(!staging)fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
// Publish only the offline-capable property client and the same reviewed
// move and calculator definitions as the main pages. No account or API keys.
const assetDir=path.join(OUT,'akinita');
const ids=Object.values(require('./content/property').guides);
const propertyMoves=MOVES.filter(m=>ids.includes(m.id)).map(({id,kind,checkedOn,until,todo,short,sources})=>
 ({id,kind,checkedOn,until,todo,short,sources:sources.map(({title,url})=>({title,url}))}));
if(propertyMoves.length!==ids.length)throw Error('Missing property guides');
const propertyBundle="'use strict';\nconst nmCore="+browserModule('property')+
 ';\nconst nmBuy='+browserModule('purchases')+';\nconst nmChoices='+browserModule('choices')+';\nconst nmMoves='+JSON.stringify(propertyMoves)+';';
new (require('node:vm').Script)(propertyBundle);
fs.cpSync(at('oikos'),assetDir,{recursive:true});
fs.writeFileSync(path.join(assetDir,'nomosio-data.js'),propertyBundle);
const propertyShell=read('oikos/index.html').replace(/(src|href)="([a-z-]+\.(?:js|css))"/g,
 (_,attr,file)=>attr+'="'+file+'?v='+stamp(fs.readFileSync(path.join(assetDir,file)))+'"');
fs.writeFileSync(path.join(assetDir,'index.html'),propertyShell);
fs.writeFileSync(path.join(OUT, 'assets/app.css'), CSS);
fs.writeFileSync(path.join(OUT, 'assets/app.js'), JS);
fs.writeFileSync(path.join(OUT, 'assets/choices.js'), decisions);
fs.writeFileSync(path.join(OUT, 'assets/plan.js'), plan);
fs.writeFileSync(path.join(OUT, 'assets/icon.svg'), ICON);
for (const f of fs.readdirSync(at('src/fonts'))) fs.copyFileSync(at('src/fonts', f), path.join(OUT, 'assets', f));
const put = (slug, text) => {
  const dir = path.join(OUT, slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), text);
};
PAGES.forEach(p => {
  const h = html(p);
  if (/\bundefined\b|\bNaN\b|>null</.test(h)) throw new Error('Κενό στοιχείο στη σελίδα /' + p[0]);
  put(p[0], h.replace(/href="(\/[a-z][a-z/]*[a-z])(?=["#])/g,'href="$1/'));
});
for (const [from, to] of Object.entries(REDIRECTS)) {
  const target=to.replace(/^(\/[a-z][a-z/]*[a-z])(?=#|$)/,'$1/');
  put(from, `<!doctype html><meta charset="utf-8"><title>Νομόσιο</title><link rel="canonical" href="https://nomosio.gr${target}"><meta http-equiv="refresh" content="0; url=${target}"><a href="${target}">Συνέχισε</a>\n`);
}
fs.writeFileSync(path.join(OUT, '404.html'), html(['404', 'Δεν βρέθηκε', 'Η σελίδα δεν υπάρχει.',
  () => wrap('<h1>Αυτή η σελίδα δεν υπάρχει.</h1><div class="btns"><a class="btn" href="/">Πήγαινε στην αρχική</a></div>', 'hero')]));
const bare = PAGES.find(p => p[0] === 'oroi')[3]().replace(/<(h1|h2|p|div|li)[^>]*>|<br>/g, '\n').replace(/<[^>]+>/g, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
fs.writeFileSync(path.join(OUT, 'oroi.txt'), '\ufeff' + bare + '\n');
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://nomosio.gr/akinita/</loc></url>\n${PAGES.map(p => `<url><loc>https://nomosio.gr/${p[0]?p[0]+'/':''}</loc><lastmod>${SITE.updated}</lastmod></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: https://nomosio.gr/sitemap.xml\n');
console.log(`${PAGES.length} σελίδες · ${counted.length} στοιχεία με βαθμό (${GOOD} / ${BAD} / ${BOTH}) · αποτέλεσμα ${BALANCE} · ${MOVES.length} κινήσεις · πληρωμές ${OPEN ? 'ΑΝΟΙΧΤΕΣ' : 'κλειστές'}`);
