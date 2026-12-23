/* Η ροή διαβάζεται και χωρίς JavaScript. Μόνο η αναζήτηση χρειάζεται κώδικα στον browser. */
const NEWS = require('../content/news.json');
const shortDate = (d, month='short') => new Date(d+'T12:00Z').toLocaleDateString('el-GR',{day:'numeric', month,year:'numeric',timeZone:'Europe/Athens'});
const valid = d => /^\d{4}-\d\d-\d\d$/.test(d) && new Date(d+'T12:00Z').toISOString().slice(0,10)===d;
const statuses = ['Νόμος','Ανακοίνωση','Εξαγγελία','Αιτήσεις','Παράταση','Προθεσμία','Πρώτη πληρωμή'];
const months = 'Ιαν Φεβ Μαρ Απρ Μαΐ Ιουν Ιουλ Αυγ Σεπ Οκτ Νοε Δεκ'.split(' ');
const icon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="m15.5 15.5 6 6"/></svg>';

module.exports=({moves,tools,payments,laws,soon,builtDay,updated,esc,lawNum,art,deadlines})=>{
  const ids=new Set();
  for(const n of NEWS){
    const u=new URL(n.url);
    if(!/^[a-z0-9-]+$/.test(n.id)||ids.has(n.id)||!valid(n.date)||n.date>updated||
      !statuses.includes(n.status)||!['title','lead','detail','action','who','source'].every(k=>n[k]?.trim())||
      u.protocol!=='https:'||!/(^|\.)(gov\.gr|aade\.gr|et\.gr|hellenicparliament\.gr)$/.test(u.hostname)||
      n.status==='Νόμος'&&!n.source.includes('ΦΕΚ')||
      n.starts&&(!valid(n.starts)||n.starts<n.date)||
      n.until&&(!valid(n.until)||n.until<(n.starts||n.date))||
      n.law&&!laws.some(l=>lawNum(l.num).join('/')===n.law)||
      n.move&&!moves.some(m=>m.id===n.move))throw Error('Έλεγξε την είδηση '+n.id);
    ids.add(n.id);
  }
  const news=NEWS.filter(n=>n.date<=builtDay&&(!n.until||n.until>=builtDay));
  const end=x=>x.until?` data-until="${x.until}"`:'';
  const event=n=>`<details class="story" id="nea-${n.id}"${end(n)}>
    <summary><span class="byline"><span class="${n.status==='Νόμος'?'kind-law':n.status==='Εξαγγελία'?'kind-plan':'kind-news'}">${esc(n.status)}</span><time datetime="${n.date}">${shortDate(n.date)}</time></span>
      <strong>${esc(n.title)}</strong><span class="intro">${esc(n.lead)}</span></summary>
    <div class="explain"><dl><dt>Ποιον αφορά</dt><dd>${esc(n.who)}</dd>
      <dt>Τι αλλάζει</dt><dd>${esc(n.detail)}</dd>
      <dt>Τι κάνεις</dt><dd>${esc(n.action)}</dd></dl>
      ${n.move?`<a href="/kiniseis#mv-${n.move}">Δες τα βήματα</a>`:''}
      <p class="origin">Πηγή · <a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.source)}</a></p>
      ${n.law?`<a href="/tekmiria/nomoi#law-${n.law.replace('/','-')}">Σύγκρινε με τον Ν. ${esc(n.law)}</a><br>`:''}
      <a class="permalink" href="#nea-${n.id}">Σύνδεσμος θέματος</a>
    </div></details>`;
  const entry=(href,kind,title,terms='',row={})=>`<li${end(row)} data-words="${esc(terms)}"><a href="${href}"><span>${esc(kind)}</span><b>${esc(title)}</b></a></li>`;
  const index=[
    entry('/akinita/','Oikos','Τα ακίνητά μου · Ε9 και χάρτης','Ε9 E9 εισαγωγή ανέβασμα PDF ακίνητο ΚΑΕΚ κτηματολόγιο περιουσία ιδιοκτησία οικονομικά'),
    entry('/akinita/#family','Oikos','Οικογένεια · Κοινός χάρτης και κινητά','οικογενειακή περιουσία ακίνητα πρόσκληση προσκλήσεις κοινοποίηση μέλη γονείς'),
    entry('/akinita/#agora','Acre','Ευκαιρίες · Αγγελίες ακινήτων','ανακαίνιση πρώτη κατοικία χρήσεις γης αγορά ακινήτου ακίνητα ζωντανή αναζήτηση αγγελιών σύγκριση τιμών εκτίμηση αποτίμηση κόστος περιοχές'),
    entry('/kiniseis','Δικαιώματα','Έξυπνες Κινήσεις','έξυπνη κίνηση δικαιώματα τρία βήματα'),
    entry('/parathyraki/','Εργαλεία','Παραθυράκι','Υπολογισμός σύγκριση σεναρίων'),
    ...payments.map(d=>entry('/prothesmia/#d-'+d.id,'Πληρωμή · '+shortDate(d.until),d.short,[d.gain,...d.who,...(d.needs||[])].join(' '),d)),
    ...tools.map(t=>entry('/parathyraki/#'+t.id,'Παραθυράκι',t.title,[t.label,t.teaser,t.rule,moves.find(m=>m.id===t.move)?.keywords].join(' '),moves.find(m=>m.id===t.move))),
    ...news.map(n=>entry('#nea-'+n.id,n.status,n.title,[n.keywords,n.lead,n.source,n.who,n.detail,n.action].join(' '),n)),
    ...moves.filter(m=>!m.until||m.until>=builtDay).map(m=>entry('/kiniseis#mv-'+m.id,'Οδηγός',m.short,[m.title,m.law,m.gain,m.keywords,...m.who,m.id].join(' '),m)),
    ...laws.map(l=>entry('/tekmiria/nomoi#law-'+lawNum(l.num).join('-'),l.num.split(' · ')[0],l.t,[l.s,...(l.facts||[])].join(' '))),
    ...deadlines.map(d=>entry('/prothesmia#ypologismos-'+d.id,'Υπολογισμός προθεσμίας',d.label,d.ask+' '+d.move)),
    entry('/prothesmia#imerologio','Ημερολόγιο','Πληρωμές και δηλώσεις','ΦΠΑ πληρωμή ημέρες προθεσμίες ΕΦΚΑ σύνταξη συντάξεις ΕΝΦΙΑ δόσεις ΑΠΔ ημερομηνίες'),
    entry('/imerologio','Ημερολόγιο','Δωρεάν υπενθυμίσεις στη συσκευή','λήψη ημερολόγιο ειδοποιήσεις κινητό'),
    entry('/syndromi','Συνδρομή','Το Νομόσιο στο email σου','τιμές πληρωμή συνδρομές μηνιαία ετήσια πακέτο ειδοποιήσεις stripe'),
    entry('/tekmiria','Θέματα','Κράτος και δημόσιο χρήμα','κυβέρνηση δικαιοσύνη κόμματα υποθέσεις υγεία σύνορα άμυνα')
  ].join('');
  const reading=`<div class="headlines">
    <h2 class="sr">Ειδήσεις και αλλαγές</h2>${news.map(event).join('')}
    <a class="more-news" href="/tekmiria/nomoi">Όλοι οι νόμοι που εξηγούμε <span aria-hidden="true">→</span></a>
    </div>`;
  const sidebar=`<aside class="useful" aria-label="Χρήσιμες ημερομηνίες">
    <div data-hide-empty>
      <h2>Τι λήγει σύντομα</h2>
      <ul class="near">${soon.map(m=>`<li${end(m)}><a href="/kiniseis#mv-${m.id}">
        <time datetime="${m.until}" aria-label="${shortDate(m.until,'long')}"><b>${+m.until.slice(-2)}</b> ${months[+m.until.slice(5,7)-1]}</time>
        <span>${esc(m.short)}</span></a></li>`).join('')}</ul>
    </div>
    <details class="payouts" data-hide-empty>
      <summary>Πότε πληρώνομαι;</summary>
      <ul class="near">${payments.map(d=>`<li${end(d)}><a href="/prothesmia/#d-${d.id}">
        <time datetime="${d.until}"><b>${+d.until.slice(-2)}</b> ${months[+d.until.slice(5,7)-1]} ${d.until.slice(0,4)}</time>
        <span>${esc(d.short)}</span></a></li>`).join('')}</ul>
    </details>
    <a class="more-dates" href="/prothesmia#imerologio">Πληρωμές και δηλώσεις →</a>
    <div class="tools">${art}<h2>Πότε λήγει η προθεσμία;</h2>
    <p>Διάλεξε τι συνέβη και βάλε την ημερομηνία.</p><a class="btn" href="/prothesmia">Υπολόγισε προθεσμία</a></div>
    <a class="side-link" href="/imerologio">Ημερολόγιο στο κινητό →</a>
    <a class="side-link" href="/tekmiria">Κράτος και δημόσιο χρήμα →</a>
  </aside>`;
  return `<div class="wrap front"><div class="mast">
    <h1>Νέα και νόμοι με <mark class="hl">απλά λόγια</mark></h1>
    <div id="front-search" hidden role="search"><label>${icon}<span class="sr">Αναζήτηση σε νέα, νόμους, οδηγούς και εργαλεία</span>
      <input id="lookup" type="search" autocomplete="off" placeholder="Ψάξε θέμα ή νόμο" aria-controls="matches"></label></div>
    </div>
    <div class="paths shortcuts">
      <a class="oikos-link" href="/akinita/"><b>Τα ακίνητά μου →</b>Ε9, χάρτης και οικογενειακή περιουσία</a>
      <a href="/akinita/#agora"><b>Ευκαιρίες →</b>Δες ποιες ρυθμίσεις αφορούν κάθε αγγελία</a>
      <a href="/parathyraki/"><b>Παραθυράκι →</b>Σύγκρινε δύο επιλογές σε ευρώ</a>
      <a href="/kiniseis/"><b>Έξυπνες Κινήσεις →</b>Δες τι δικαιούσαι σε 3 βήματα</a>
    </div>
    <div id="matches" hidden><div class="result-meta"><p id="results-count" role="status"></p><button class="clear" type="button" id="erase">Καθαρισμός</button></div><ul class="links">${index}</ul></div>
    <div id="edition" class="edition">${reading}${sidebar}</div></div>`;
};
