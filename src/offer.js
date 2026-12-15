const {groups,plans}=require('../content/profiles');
const fields=()=>groups.map(([name,items],i)=>`<details class="prefs"><summary>${name}</summary>
  <div class="grid">${items.map(([v,label])=>`<label class="tick"><input name="${i===3?'vat':'topic'}" type="${i===3?'radio':'checkbox'}" value="${v}">${label}</label>`).join('')}</div></details>`).join('');
module.exports=({wrap,more})=>()=>wrap(`<h1>Το δικό σου <mark class="hl">ημερολόγιο</mark></h1>
  <p class="sub">Διάλεξε τι σε αφορά. Αποθήκευσε τις ημερομηνίες στο κινητό ή στον υπολογιστή σου, δωρεάν και χωρίς εγγραφή.</p>
  <div id="planner" hidden>
  <p class="small">Διάλεξε ένα παράδειγμα και έλεγξε τις επιλογές του.</p>
  <div class="who examples"><button type="button" data-demo="car,enfia" aria-pressed="true">Σπίτι και όχημα</button><button type="button" data-demo="senior,pensionB" aria-pressed="false">Σύνταξη</button><button type="button" data-demo="solo,monthly,insurance" aria-pressed="false">Ατομική επιχείρηση</button><button type="button" data-demo="firm,staff,quarterly,fiscal" aria-pressed="false">Εταιρεία</button></div>
  <p id="chosen-topics" class="small"></p>
  <details class="prefs"><summary>Προσάρμοσε τις επιλογές σου</summary>
  <form id="topics" autocomplete="off">${fields()}<button type="reset" class="clear">Καθαρισμός επιλογών</button></form></details>
  <div class="letter-preview" id="sample" aria-live="polite"></div>
  </div>
  <p><a href="/prothesmia#imerologio">Δες το ημερολόγιο πληρωμών και δηλώσεων</a></p>
  ${more('Πώς λειτουργεί το αρχείο;',`<p>Άνοιξε το αρχείο .ics με την εφαρμογή ημερολογίου και έλεγξε τις ειδοποιήσεις της. Περιέχει μόνο τις επιλεγμένες καταχωρίσεις που εμφανίζονται εδώ. Αν η εφαρμογή συγχρονίζεται, οι εγγραφές μπορεί να φανούν και σε άλλες συσκευές ή σε κοινόχρηστο ημερολόγιο.</p>
    <p>Το αρχείο δεν ενημερώνεται αυτόματα. Έλεγξε για αλλαγές στην επίσημη πηγή πριν από κάθε ενέργεια. Η ένδειξη «Έλεγχος» είναι υπενθύμιση που προτείνουμε εμείς. Δεν καλύπτουμε όλες τις υποχρεώσεις.</p>`)}
  <div id="email">${more('Θα υπάρχουν υπενθυμίσεις με email;',`<p>Σχεδιάζουμε προαιρετικές ειδοποιήσεις με email. Οι εγγραφές δεν έχουν ξεκινήσει και δεν γίνονται χρεώσεις.</p>
    <p><strong>${plans.year.label}</strong> ή ${plans.month.label}. Το ετήσιο περιλαμβάνει δεύτερη θέση και κοστίζει 12 € λιγότερο (έκπτωση 16,7%) από 12 μηνιαίες πληρωμές για ένα άτομο (72 €).</p>`)}</div>`,'hero');
module.exports.fields=fields;
