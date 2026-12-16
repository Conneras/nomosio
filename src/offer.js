const {groups}=require('../content/profiles');
const fields=()=>groups.map(([name,items],i)=>`<details class="prefs"><summary>${name}</summary>
  <div class="grid">${items.map(([v,label])=>`<label class="tick"><input name="${i===3?'vat':'topic'}" type="${i===3?'radio':'checkbox'}" value="${v}">${label}</label>`).join('')}</div></details>`).join('');
module.exports=({wrap,more})=>()=>wrap(`<h1><mark class="hl">Ημερολόγιο</mark></h1>
  <p class="sub">Κράτησε τις ημερομηνίες που σε αφορούν. Δωρεάν, χωρίς εγγραφή.</p>
  <noscript><p>Για να διαλέξεις ημερομηνίες, ενεργοποίησε τη JavaScript ή δες το ημερολόγιο πληρωμών παρακάτω.</p></noscript>
  <div id="planner" hidden>
  <p class="small">Ξεκίνα με ένα παράδειγμα.</p>
  <div class="who examples"><button type="button" data-demo="car,enfia" aria-pressed="true">Σπίτι και όχημα</button><button type="button" data-demo="senior,pensionB" aria-pressed="false">Σύνταξη</button><button type="button" data-demo="solo,monthly,insurance" aria-pressed="false">Ατομική επιχείρηση</button><button type="button" data-demo="firm,staff,quarterly,fiscal" aria-pressed="false">Εταιρεία</button></div>
  <p id="chosen-topics" class="small"></p>
  <details class="prefs"><summary>Προσάρμοσε τις επιλογές σου</summary>
  <form id="topics" autocomplete="off">${fields()}<button type="reset" class="clear">Καθαρισμός επιλογών</button></form></details>
  <label class="tick remember"><input type="checkbox" id="remember-topics" autocomplete="off">Να θυμάται κατηγορίες και υπενθύμιση σε αυτή τη συσκευή</label>
  <span id="remember-feedback" role="status" class="small"></span>
  <div class="letter-preview" id="sample"></div>
  </div>
  <p><a href="/prothesmia#imerologio">Δες το ημερολόγιο πληρωμών και δηλώσεων</a></p>
  <div id="import-guide">
  ${more('Πώς το ανοίγω στο κινητό ή στον υπολογιστή;',`<p><strong>Google Calendar</strong> · Από υπολογιστή άνοιξε Ρυθμίσεις → Εισαγωγή και εξαγωγή → Επιλογή αρχείου. Διάλεξε το αρχείο nomosio.ics και το ημερολόγιό σου. <a href="https://support.google.com/calendar/answer/37118?hl=el" rel="noreferrer" target="_blank">Οδηγίες Google</a></p>
    <p><strong>Άλλη εφαρμογή</strong> · Άνοιξε το αρχείο από τις λήψεις και επίλεξε εισαγωγή. Αν ο browser του Instagram δεν ανοίγει το αρχείο, δοκίμασε τον κανονικό browser του κινητού.</p>
    <p>Προτίμησε ξεχωριστό ιδιωτικό ημερολόγιο. Άνοιξε μία εγγραφή και έλεγξε αν η εφαρμογή κράτησε την ειδοποίηση. Αν η εφαρμογή συγχρονίζεται, οι εγγραφές μπορεί να φανούν και σε άλλες συσκευές ή σε κοινόχρηστο ημερολόγιο.</p>
    <p>Το αρχείο δεν ενημερώνεται αυτόματα. Έλεγξε για αλλαγές στην επίσημη πηγή πριν από κάθε ενέργεια. Η ένδειξη «Έλεγχος» είναι υπενθύμιση που προτείνουμε εμείς. Δεν καλύπτουμε όλες τις υποχρεώσεις.</p>`)}
  </div>
  <div id="email" class="calendar-offer"><a href="/syndromi">Θέλεις ενημέρωση με email; Δες τη συνδρομή →</a></div>`,'hero');
module.exports.fields=fields;
