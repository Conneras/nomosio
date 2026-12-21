'use strict';
module.exports=({tools,esc,day,ext,wrap,moves,until})=>{
  const byId=id=>moves.find(m=>m.id===id);
  const links=tools.map(t=>`<a href="#${t.id}"${until(t)}>
    <small>${esc(t.label)}</small><b>${esc(t.title)}</b><span>${esc(t.teaser)}</span></a>`).join('');
  const panel=t=>{
    const m=byId(t.move),next=tools.find(n=>n.id===t.next),related=byId(t.related);
    const field=f=>{
      const id=t.id+'-'+f.key;
      const control=f.type==='choice'
        ?`<select id="${id}" aria-describedby="${id}-help"><option value="">Διάλεξε</option>${Object.entries(f.options).map(([v,s])=>`<option value="${esc(v)}">${esc(s)}</option>`).join('')}</select>`
        :`<input id="${id}" aria-describedby="${id}-help" inputmode="${f.type==='count'?'numeric':'decimal'}" type="text" maxlength="24" autocomplete="off">`;
      return `<div data-key="${f.key}"${f.when?' hidden':''}><label for="${id}">${esc(f.label)}</label>${control}
        <small id="${id}-help">${esc(f.hint)}<span class="error"></span></small></div>`;
    };
    return `<article class="decision" id="${t.id}"${until(t)}>
      <a class="back" href="#themes">← Όλα τα θέματα</a>
      <p class="eyebrow">Παραθυράκι · ${esc(t.label)}</p>
      <h2 tabindex="-1">${esc(t.title)}</h2><p class="sub">${esc(t.rule)}</p>
      ${m.until?`<p class="small">Έως ${day(m.until)}</p>`:''}
      <div class="worksheet" hidden>
        <div class="controls"><button type="button" class="clear example">Δες παράδειγμα</button>
        <button type="button" class="clear reset">Καθαρισμός</button></div>
        <p class="sample" hidden>Υποθετικό παράδειγμα · άλλαξε τα στοιχεία για τη δική σου περίπτωση.</p>
        <p class="baseline" hidden></p>
        <form autocomplete="off" novalidate>
        <div class="figures">${t.fields.map(field).join('')}</div>
        <p class="small">Συμπλήρωσε όλα τα πεδία. Τα ποσά μένουν μόνο στη σελίδα.</p>
        <div class="controls"><button class="btn calculate">Υπολόγισε</button><button type="button" class="clear drop" hidden>Αφαίρεση Α</button></div>
        </form>
        <div class="answer" tabindex="-1" role="region" aria-label="Αποτέλεσμα" hidden></div>
        <button class="clear keep" type="button" hidden>Κράτησε το Α και δοκίμασε άλλη τιμή</button>
      </div>
      <p class="warnbox">${esc(t.stop)}</p>
      <h3>Τι να έχεις μαζί σου</h3><ul>${t.proof.map(p=>`<li>${esc(p)}</li>`).join('')}</ul>
      <h3>Τι να ρωτήσεις</h3><p class="ask">${esc(t.ask)}</p>
      <div class="controls handout" hidden><button type="button" class="clear copy">Αντιγραφή ερώτησης</button><button type="button" class="clear print">Εκτύπωση ή PDF</button></div>
      <div class="sources"><b>Πηγές · έλεγχος ${day(t.checkedOn||'2026-12-21')}</b>
      <p>${t.links.map(l=>ext(l.url,esc(l.name))).join(' · ')}</p>
      <p>Ενδεικτικός υπολογισμός. Επιβεβαίωσε τους όρους και τις προθεσμίες πριν ενεργήσεις.</p></div>
      <div class="paths"><a href="/kiniseis/#mv-${m.id}"><small>Έξυπνες Κινήσεις</small>Τα 3 βήματα και οι εξαιρέσεις →</a>
      ${related?`<a href="/kiniseis/#mv-${related.id}"><small>Δες επίσης</small>${esc(related.short)} →</a>`:''}
      ${next?`<a href="#${next.id}"${until(next)}><small>Δες επίσης</small>${esc(next.title)} →</a>`:''}</div>
    </article>`;
  };
  return wrap(`<div id="themes">
    <h1 tabindex="-1"><mark class="hl">Παραθυράκι</mark></h1>
    <p class="sub">Τι αλλάζει αν κάνεις την ίδια κίνηση με άλλο τρόπο; Σύγκρινε δύο σενάρια με τα δικά σου ποσά.</p>
    <p class="small">Δεν χρειάζεσαι λογαριασμό ή ΑΦΜ. Μπορείς να ξεκινήσεις με παράδειγμα.</p>
    <p id="unavailable" class="warnbox" hidden>Αυτό το εργαλείο δεν είναι πλέον διαθέσιμο. Δες τα ενεργά θέματα.</p>
    <div class="topics">${links}</div>
    <a class="explore" href="/kiniseis/">Δεν βλέπεις την περίπτωσή σου; Δες όλες τις Έξυπνες Κινήσεις →</a></div>
    <noscript>Για να συγκρίνεις ποσά χρειάζεται JavaScript. Παρακάτω θα βρεις τους όρους, τα δικαιολογητικά και τις πηγές.</noscript>
    ${tools.map(panel).join('')}`,'hero desk');
};
