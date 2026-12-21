/* Η ενημερωτική έκδοση λειτουργεί αυτόνομα. */
module.exports = ({SITE,wrap,more,esc})=>{
  const policy=require('../content/subscription');
  const paragraphs=t=>t.split('\n\n').map(s=>`<p>${esc(s)}</p>`).join('');
  const checkout=require('./billing')(SITE);
  const OPEN=!!checkout;
  const MAIL = '<a href="mailto:info@tradevessel.com">info@tradevessel.com</a>';
  const SELLER = `TRADE VESSEL ΙΚΕ, ${esc(SITE.ADDRESS || 'Άγιος Γεώργιος Θήρας')}, ΑΦΜ 800720400, ${SITE.GEMI ? `ΓΕΜΗ ${esc(SITE.GEMI)}, ` : ''}${SITE.PHONE ? `τηλέφωνο ${esc(SITE.PHONE)}, ` : ''}${MAIL}`;
  const imerologio=require('./offer')({wrap,more});
  const syndromi=require('./pricing')({wrap,more,esc,checkout});
  const ypanaxorisi=()=>wrap(`<h1>Υπαναχώρηση</h1>
   <p>Για να δηλώσεις υπαναχώρηση από τη συνδρομή σου, άνοιξε τη φόρμα. Θα λάβεις επιβεβαίωση με email.</p>
   <div class="btns"><a class="btn" href="${esc(SITE.WITHDRAW_URL)}">Πατήστε εδώ για υπαναχώρηση</a></div>
   <p>Για βοήθεια γράψε στο ${MAIL}.</p>`,'hero');
  const oroi=()=>wrap(`<h1>Όροι χρήσης</h1>
   <p class="sub">Η ανάγνωση στο Νομόσιο είναι δωρεάν. Δεν είναι δημόσια υπηρεσία.</p>
   <p>Οι επεξηγήσεις, οι υπολογισμοί και οι υπενθυμίσεις είναι ενδεικτικά. Οι νόμοι και οι προθεσμίες μπορεί να αλλάξουν. Έλεγξε την επίσημη πηγή και ζήτησε συμβουλή από ειδικό για τη δική σου υπόθεση.</p>
   <p>Δεν υποβάλλουμε αιτήσεις και δεν έχουμε πρόσβαση σε οφειλές. Για διόρθωση γράψε στο ${MAIL}.</p>
   ${OPEN?`<h2 id="subscription">Συνδρομή ενημέρωσης</h2>${paragraphs(policy.terms(SITE))}<p><a href="${esc(checkout.portal)}">Διαχείριση συνδρομής</a> · <a href="/ypanaxorisi">Πατήστε εδώ για υπαναχώρηση</a></p>`:'<p>Οι συνδρομές δεν έχουν ανοίξει. Δεν γίνονται πληρωμές.</p>'}
   <p>Μπορείς να αναδημοσιεύσεις δικά μας κείμενα με αναφορά στο Νομόσιο, σύνδεσμο προς την <a href="https://creativecommons.org/licenses/by/4.0/deed.el">άδεια CC BY 4.0</a> και επισήμανση τυχόν αλλαγών. Οι εξωτερικές πηγές έχουν τους δικούς τους όρους.</p>`,'hero');
  const aporrito=()=>wrap(`<h1>Τα προσωπικά σου στοιχεία</h1>
   <p class="sub">Η αναζήτηση, οι επιλογές και ο υπολογισμός προθεσμιών γίνονται στη συσκευή σου. Αν επιλέξεις να θυμάται τις επιλογές του ημερολογίου, η συσκευή σου αποθηκεύει μόνο τις κατηγορίες και πόσες μέρες πριν θέλεις υπενθύμιση. Βγάλε το σημάδι από το κουτάκι για να τις διαγράψεις. Σε κοινόχρηστη συσκευή άφησέ το κενό.</p>
   <p>Το Νομόσιο δεν βάζει διαφημιστικά cookies ή εικονοστοιχεία παρακολούθησης. ${OPEN?`Για την πληρωμή μεταφέρεσαι στη Stripe. Δες την <a href="#subscription">ενημέρωση για την επεξεργασία στοιχείων συνδρομής</a>.`:`Η σελίδα φιλοξενείται στο GitHub Pages. Για λόγους ασφαλείας, το GitHub <a href="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection">καταγράφει τη διεύθυνση IP</a> κατά την επίσκεψη.`}</p>
   ${OPEN?`<h2 id="subscription">Στοιχεία συνδρομής</h2>${paragraphs(policy.privacy(SITE))}`:''}
   <p>Τα αρχεία ημερολογίου δημιουργούνται στη συσκευή σου. Αν τα εισαγάγεις σε εφαρμογή που συγχρονίζεται, ισχύουν οι ρυθμίσεις της. Αν ανοίξεις εξωτερική πηγή, ισχύει η πολιτική της.</p>
   <p>Αν μας γράψεις, λαμβάνουμε τη διεύθυνση και το μήνυμά σου για να απαντήσουμε. Μη στέλνεις ΑΦΜ, κωδικούς, ιατρικά στοιχεία ή έγγραφα υποθέσεων.</p>
   <p>Για ερωτήσεις ή αίτημα σχετικά με τα στοιχεία σου, επικοινώνησε μαζί μας. ${SELLER}.</p>`,'hero');
  return { imerologio, syndromi, ypanaxorisi, oroi, aporrito, SELLER, OPEN };
};
