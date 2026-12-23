'use strict';
// Local, read-only adapter for already-authorized Oikos records. Personal
// answers are scoped to this record and person. No uploads, links with IDs,
// cookies, external APIs, or eligibility decisions.
const guides=Object.freeze({
  change:'e9-allages-2026-eos-31-ianouariou',
  insurance:'enfia-ekptosi-asfalismeni-katoikia',
  residence:'enfia-ekptosi-xamilo-eisodima-mikroi-oikismoi',
  lease:'kleisto-spiti-36-mines-xoris-foro-enoikiou',
  family:'goniki-paroxi-dorea-800000-mesw-trapezas',
  inheritance:'klironomia-me-xrei-apopoiisi-4-mines',
  damage:'arogi-aitisi-meta-katastrofi',
  purchase:'proti-katoikia-apallagi-forou-metavivasis'
});
const links=Object.freeze({
  map:'https://ktimatologio.gr/maps',
  registry:'https://www.ktimatologio.gr/e-services/14',
  e9:'https://www.aade.gr/dilosi-e9-enfia',
  rent:'https://www.aade.gr/polites/eisodima/misthotiria-akiniton',
  short:'https://aade.gr/exypiretisi-enimerosi/hristikoi-odigoi/agora-akinitoy/thelo-na-misthoso-akinito-moy-brahyhronia-misthosi'
});
const key=x=>{
  if(typeof x!=='string')return null;
  const m=x.normalize('NFKC').replace(/[.\s-]/g,'').match(/^(\d{12})(?:\/(\d{1,5})\/(\d{1,5}))?$/);
  return m&&m[1]!=='000000000000'?m[1]+(m[2]?'/'+Number(m[2])+'/'+Number(m[3]):''):null;
};
function propertyPlan({record,personId,answers={},moves,tools,asOf}){
  if(typeof record?.id!=='string'||!record.id||typeof personId!=='string'||!personId||!Array.isArray(record.rights)||!Array.isArray(moves)||!Array.isArray(tools))
    throw Error('Missing context');
  if(!/^\d{4}-\d\d-\d\d$/.test(asOf)||new Date(asOf).toISOString().slice(0,10)!==asOf)
    throw Error('Use an Athens calendar date');
  const mine=record.rights.filter(r=>r.person===personId);
  if(!mine.length)throw Error('Missing right');
  if(answers.recordId!==record.id||answers.personId!==personId)throw Error('Wrong answers');
  if(record.cc!=='GR')return [{kind:'review',code:'country',label:'Οι ελληνικοί οδηγοί χρειάζονται χωριστό έλεγχο για αυτό το ακίνητο.'}];
  const cards=[];
  const review=(code,label,href)=>cards.push({kind:'review',code,label,...(href?{href}:{})});
  const direct=(code,label,href)=>cards.push({kind:'official',code,label,href});
  const guide=(code,label,tool=null)=>{
    const g=moves.find(m=>m.id===guides[code]);
    // Policy for this pilot. Disable automatic routing when the reviewed
    // snapshot is stale. Never invent or roll a deadline into another year.
    const age=(Date.parse(asOf)-Date.parse(g?.checkedOn))/86400000;
    if(!g||g.until&&g.until<asOf||g.kind==='pending'||!(age>=0&&age<=31)||!g.sources?.some(x=>/^https:\/\//.test(x.url)))
      return review(code,'Ελέγξτε την ενημερωμένη πηγή για «'+label+'»',g?.sources?.find(s=>/^https:\/\//.test(s.url))?.url);
    const card={kind:'guide',code,label,checkedOn:g.checkedOn,href:'/kiniseis/#mv-'+g.id};
    if(tool&&tools.some(t=>t.id===tool&&t.move===g.id))card.compare='/parathyraki/#'+tool;
    cards.push(card);
  };
  const home=['apt','house'].includes(record.type),plot=['land','plot'].includes(record.type);
  const a=answers,k=key(record.kaek);
  if(!k)review('kaek','Έλεγξε τον ΚΑΕΚ στο Κτηματολόγιο.',links.registry);
  else if(home&&!k.includes('/'))review('unit','Επιβεβαίωσε αν υπάρχει ξεχωριστός ΚΑΕΚ ιδιοκτησίας.',links.registry);
  if(a.changedYear===2026&&asOf.startsWith('2026-')&&a.event!=='inheritance')
    guide('change','Έλεγξε τη μεταβολή στο Ε9');
  else if(a.changedYear!=null)review('e9','Έλεγξε το έτος και το είδος της μεταβολής στην ΑΑΔΕ.',links.e9);
  if(a.event==='inheritance')guide('inheritance','Κληρονομιά και πιθανές οφειλές');
  if(a.event==='gift')guide('family','Γονική παροχή ακινήτου με συμβολαιογράφο');
  if(a.damage===true&&home)guide('damage','Έλεγχος μετά από φυσική καταστροφή');
  if(plot)direct('terms','Δες χάρτη και διαθέσιμους όρους δόμησης. Έλεγχος από μηχανικό.',links.map);
  const sum=right=>record.rights.filter(r=>r.right===right).reduce((n,r)=>n+r.share,0);
  const owners=new Set(record.rights.map(r=>JSON.stringify([r.person,r.right])));
  const badRight=owners.size!==record.rights.length||record.rights.some(r=>!r.person||
    !Number.isFinite(r.share)||r.share<=0||r.share>100||!['full','bare','use'].includes(r.right))||
    sum('full')+Math.max(sum('bare'),sum('use'))>100.00001||mine.length!==1;
  const mismatch=a.otherKaek!=null&&(!key(a.otherKaek)||!k||key(a.otherKaek)!==k);
  // Only like-for-like checks: a parcel's area is never an apartment area.
  const shareDiff=a.otherShare!=null&&a.sameRightAndDate===true&&
    (!Number.isFinite(a.otherShare)||Math.abs(a.otherShare-mine[0].share)>.00001);
  const sizeDiff=a.otherArea!=null&&a.sameAreaBasis===true&&
    (!Number.isFinite(record.area)||!Number.isFinite(a.otherArea)||Math.abs(record.area-a.otherArea)>.01);
  const unconfirmed=(a.otherArea!=null&&a.sameAreaBasis==null)||(a.otherShare!=null&&a.sameRightAndDate!==true);
  if(mismatch||shareDiff||sizeDiff||badRight||unconfirmed||a.conflict===true){
    review('reconcile','Έλεγξε ιδιοκτησία, δικαίωμα, ποσοστό και ημερομηνία πριν από οποιονδήποτε υπολογισμό.',links.registry);
    return cards;
  }
  if(a.event==='buy'&&home)guide('purchase','Πριν από αγορά πρώτης κατοικίας',a.firstHomeReview===true?'proti-katoikia':null);
  if(home&&a.insured===true)guide('insurance','Σύνδεσε το συμβόλαιο με το δικό σου δικαίωμα για έλεγχο ΕΝΦΙΑ');
  else if(home&&a.insured==null)review('policy','Υπάρχει ασφαλιστήριο για την κατοικία;');
  if(home&&a.primary===true)guide('residence','Έλεγξε τις προϋποθέσεις για μείωση ΕΝΦΙΑ');
  if(mine[0].right==='bare'||mine[0].right==='use'&&a.usufructConfirmed!==true){
    review('capacity','Επιβεβαίωσε ποιος δικαιούται να εκμισθώσει το ακίνητο.');
    return cards;
  }
  if(a.use==='long')direct('rent','Έλεγξε το μισθωτήριο στην ΑΑΔΕ',links.rent);
  if(home&&a.use==='short')direct('short','Έλεγξε το Μητρώο Βραχυχρόνιας Διαμονής',links.short);
  if(home&&a.wantsLong===true&&['vacant','short'].includes(a.use)){
    if(a.scopeConfirmed!==true||a.historyConfirmed!==true||a.termsConfirmed!==true||a.naturalPerson!==true||
       !Number.isFinite(record.area)||record.area<=0||a.areaConfirmed!==true)
      review('e2','Επιβεβαίωσε ολόκληρη την κατοικία, χρήση, Ε2 ή δηλώσεις βραχυχρόνιας, εμβαδόν, εκμισθωτή και όρους μίσθωσης.');
    else if(asOf>'2027-12-31')review('lease','Χρειάζεται επικαιροποίηση του κανόνα μίσθωσης.');
    else guide('lease','Σύγκρινε μακροχρόνια μίσθωση και εναλλακτική χρήση','kleisto-spiti');
  } else if(home&&!a.use)review('use','Πώς χρησιμοποιείς την κατοικία;');
  if(!cards.length)review('verify','Επιβεβαίωσε τα στοιχεία στο Ε9.',links.e9);
  return cards;
}
// Execute the EXISTING Nomosio calculator on the user's own device. Use only
// explicit assumptions. The result is a whole-unit scenario, never an award,
// tax bill, per-owner income or credited savings. Keep results out of logs.
function leaseScenario(context,raw,run){
  const cards=propertyPlan(context);
  const tool=context.tools.find(t=>t.id==='kleisto-spiti');
  if(!cards.some(c=>c.code==='lease'&&c.compare)||!tool)throw Error('Χρειάζεται έλεγχος στοιχείων και πηγών.');
  const wanted=context.answers.use==='vacant'?'empty':'short';
  if(raw?.history!==wanted||raw?.terms!=='yes')throw Error('Check use and terms');
  const builtArea=context.record.area;
  if(Math.abs(Math.round(builtArea*100)/100-builtArea)>1e-8)throw Error('Ελέγξτε την επιφάνεια με έως δύο δεκαδικά.');
  const result=run(tool,{...raw,area:builtArea.toFixed(2).replace('.',',')});
  return {scope:'whole-unit',conditional:true,metric:result.metric,valueCents:result.value,rows:result.rows,insight:result.insight};
}
module.exports={links,guides,propertyPlan,leaseScenario};
