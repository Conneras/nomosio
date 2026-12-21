/* Η σελίδα δεν λαμβάνει στοιχεία κάρτας ή στοιχεία συνδρομητών. */
const {plans}=require('../content/profiles');
const news=require('../content/news.json');
const eur=n=>new Intl.NumberFormat('el-GR',{maximumFractionDigits:2}).format(n/100)+' €';

function pricing({wrap,more,esc,checkout}){
  const {cadence}=require('../content/subscription');
  const annual=plans.year,monthly=plans.month;
  const total=monthly.cost*12, saved=total-annual.cost;
  const discount=(100*saved/total).toLocaleString('el-GR',{maximumFractionDigits:1});
  const sample=news.find(x=>x.id==='ergasia-platforma')||news.find(x=>!x.until);
  const date=new Date(sample.date+'T12:00Z').toLocaleDateString('el-GR',{timeZone:'Europe/Athens',dateStyle:'long'});
  const cta=(plan,label)=>checkout?`<a class="btn${plan==='month'?' line':''}" rel="noreferrer" href="${esc(checkout[plan])}">${label} <span aria-hidden="true">→</span></a>`:'';
  return ()=>wrap(`<div class="plans-heading">
    <h1>Το Νομόσιο <mark class="hl">στο email σου</mark></h1>
    <p class="sub">Τι αλλάζει, ποιον αφορά και τι κάνεις. ${esc(cadence)}</p>
    ${checkout?.test?'<p class="prelaunch">ΔΟΚΙΜΗ • Καμία πραγματική χρέωση.</p>':checkout?'':'<p class="prelaunch">Οι εγγραφές δεν έχουν ανοίξει ακόμη. Δεν γίνονται χρεώσεις.</p>'}
  </div>
  <div class="plans">
    <article class="plan best" aria-labelledby="annual">
      <div class="plan-title"><h2 id="annual">Ετήσια</h2><span class="saving">Κερδίζεις ${eur(saved)}</span></div>
      <p class="cost"><strong>${eur(annual.cost)}</strong> τον χρόνο</p>
      <p class="seats"><svg viewBox="0 0 32 24" aria-hidden="true"><circle cx="10" cy="7" r="4.3"/><path d="M2 21c0-10 16-10 16 0M20 3a4.4 4.4 0 0 1 0 8m1 3c5 0 8 3 8 7"/></svg>Για δύο άτομα συνολικά</p>
      <p>${eur(annual.cost/12)} τον μήνα για τους δύο, με μία ετήσια πληρωμή.</p>
      ${cta('year','Ετήσια με '+eur(annual.cost))}
    </article>
    <article class="plan single" aria-labelledby="monthly">
      <div class="plan-title"><h2 id="monthly">Μηνιαία</h2></div>
      <p class="cost"><strong>${eur(monthly.cost)}</strong> τον μήνα</p>
      <p class="seats"><svg viewBox="0 0 22 24" aria-hidden="true"><circle cx="11" cy="7" r="4.3"/><path d="M3 21c0-10 16-10 16 0"/></svg>Για ένα άτομο</p>
      <p>${eur(total)} σε 12 μήνες, με ξεχωριστή χρέωση κάθε μήνα.</p>
      ${cta('month','Μηνιαία με '+eur(monthly.cost))}
    </article>
  </div>
  <p class="compare"><b>${discount}% έκπτωση</b> στο ετήσιο σε σχέση με 12 μηνιαίες πληρωμές για ένα άτομο. Η δεύτερη θέση περιλαμβάνεται.</p>
  ${checkout?`<p class="payment-note">Τελικές τιμές με ΦΠΑ. Πληρώνεις στη Stripe. Αυτόματη ανανέωση με το ίδιο ποσό κάθε χρόνο ή μήνα έως τη διακοπή.</p>
  <div class="billing-links"><a href="${esc(checkout.portal)}" rel="noreferrer">Διαχείριση συνδρομής</a><a href="/membership/withdraw">Πατήστε εδώ για υπαναχώρηση</a><a href="/oroi">Όροι συνδρομής</a></div>`:''}
  ${checkout?'':'<p class="payment-note"><a href="/imerologio">Δοκίμασε το δωρεάν ημερολόγιο →</a></p>'}
  <div class="plan-faq">
  ${more('Δες ένα δείγμα email',`<div class="email-example"><p class="example-brand">${esc(sample.status)} · <time datetime="${esc(sample.date)}">${date}</time></p><h3>${esc(sample.title)}</h3><p><strong>Ποιον αφορά</strong><br>${esc(sample.who)}</p><p><strong>Τι αλλάζει</strong><br>${esc(sample.detail)}</p><p><strong>Τι κάνεις</strong><br>${esc(sample.action)}</p><p><a href="${esc(sample.url)}" rel="noopener noreferrer" target="_blank">${esc(sample.source)}</a></p></div>`)}
  ${more('Πώς λειτουργεί η δεύτερη θέση;',`<p>Με την ενεργοποίηση της ετήσιας συνδρομής θα πάρεις έναν σύνδεσμο πρόσκλησης. Τον στέλνεις σε ένα ακόμη άτομο, που επιβεβαιώνει το δικό του email. Οι δύο θέσεις έχουν κοινή ημερομηνία λήξης. Μόνο ο αγοραστής πληρώνει.</p>`)}
  ${more('Τι παραμένει δωρεάν;',`<p>Τα <a href="/">νέα</a>, οι <a href="/tekmiria/nomoi">νόμοι</a>, οι <a href="/kiniseis">οδηγοί</a> και το <a href="/imerologio">ημερολόγιο</a> παραμένουν δωρεάν. Η συνδρομή αφορά τις ενημερώσεις που έρχονται στο email σου.</p>`)}
  </div>`,'pricing');
}
module.exports=pricing;
