'use strict';
// An explicit search sends exactly two closed-list values. The budget,
// holdings, shortlist and source text never enter the request.
const nmLive=(()=>{
 const places={"agrinio":["Αγρίνιο","AHP"],"alexandroupoli":["Αλεξανδρούπολη","AHP"],"athens-center-kipseli":["Αθήνα · Κυψέλη","AHPS"],"athens-center-pagrati":["Αθήνα · Παγκράτι","AHPS"],"athens-western-suburbs-peristeri":["Περιστέρι","APS"],"athina-southern-suburbs-kallithea":["Καλλιθέα Αττικής","APS"],"chalkida":["Χαλκίδα","AHPS"],"chania-crete-chania":["Χανιά","AHOPS"],"chios":["Χίος","AP"],"glyfada":["Γλυφάδα","AP"],"ioannina-ioannina":["Ιωάννινα","AHPS"],"iraklio-kritis":["Ηράκλειο Κρήτης","AHOPS"],"kalamaria":["Καλαμαριά","AHPS"],"kalamata":["Καλαμάτα","AHPS"],"katerini":["Κατερίνη","AHPS"],"kavala-kavala":["Καβάλα","AH"],"kerkira":["Κέρκυρα","AHPS"],"komotini":["Κομοτηνή","A"],"korinthos":["Κόρινθος","APS"],"kozani-kozani":["Κοζάνη","AP"],"lamia":["Λαμία","AHPS"],"larisa":["Λάρισα","AHOPS"],"loutraki-perachora":["Λουτράκι · Περαχώρα","APS"],"mykonos":["Μύκονος","AHPS"],"nafplio":["Ναύπλιο","APS"],"naxos":["Νάξος","AHPS"],"palaio-faliro":["Παλαιό Φάληρο","A"],"paros":["Πάρος","AHPS"],"patra":["Πάτρα","AHOPS"],"piraeus-center-center":["Πειραιάς · Κέντρο","AP"],"rhodes":["Ρόδος","AHPS"],"santorini":["Σαντορίνη","AHPS"],"serres-serres":["Σέρρες","AS"],"thessaloniki-center-analipsi":["Θεσσαλονίκη · Ανάληψη","AS"],"thessaloniki-center-center":["Θεσσαλονίκη · Κέντρο","AOPS"],"trikala-trikala":["Τρίκαλα","AHPS"],"tripoli":["Τρίπολη","AP"],"volos":["Βόλος","AHOPS"],"xanthi-xanthi":["Ξάνθη","AP"],"acharnes-menidi":["Αχαρνές","P"],"artemida-loytsa":["Αρτέμιδα","P"],"athens-eastern-suburbs-marathonas":["Μαραθώνας","P"],"athens-northern-suburbs-kifisia":["Κηφισιά","P"],"kassandra":["Κασσάνδρα","P"],"keratea":["Κερατέα","P"],"nea-makri":["Νέα Μάκρη","P"],"sithonia":["Σιθωνία","P"],"thermi":["Θέρμη","P"],"thessaloniki-suburbs-oreokastro":["Ωραιόκαστρο","P"],"thessaloniki-suburbs-panorama":["Πανόραμα","P"]};
 const categories={A:['Διαμέρισμα','residential/apartment'],H:['Μονοκατοικία','residential/detached_house'],P:['Οικόπεδο','land/plot'],S:['Κατάστημα','commercial/store'],O:['Γραφείο','commercial/office']};
 const revision='1289dbcb4fe6c358d2499974e61f7e2d3b1d9703';
 // Only exact, reviewed matches from the same registry version.
 const villages={"acharnes-menidi":{"THRAKOMAKEDONES":197,"PARNITHA":186},"loutraki-perachora":{"LOUTRAKI":1507,"ISTHMIA":1505,"PALEO KALAMAKI":1506,"PERACHORA":1508,"PISIA":1510,"AGIA SOTIRA":1511,"SCHINOS":4204},"santorini":{"MESARIA":1597,"VOTHONAS":1590,"VOURVOULOS":1591,"EMPORIO":1592,"AGIOS GEORGIOS":1593,"KAMARI":1594,"IMEROVIGLI":1595,"KARTERADOS":1596,"PIRGOS":1598,"THIRA":1599,"MONOLITHOS":3391,"EXO GONIA":3389,"AKROTIRI":3388,"IA":1650,"FINIKIA":3400},"mykonos":{"CHORA":1629,"ANO MERA":1630,"KALAFATI":1632,"AGIOS IOANNIS DIAKOFTIS":1634,"ORNOS":1635,"TOURLOS":1636,"PLATIS GIALOS":3398},"paros":{"PARIKIA":1656,"MARMARA":3402,"ALIKI":1658,"AGERIA":1657,"KAMARI":1659,"MOLOS":1660,"PRODROMOS":1661,"KAKAPETRA":1663,"KAMPOS":1664,"KOSTOS":1666,"ISTERNI":1667,"MARATHI":1668,"ASPRO CHORIO":1670,"MARPISSA":1671,"DRIOS":1672,"PISO LIVADI":1673,"NAOUSA":1674,"KAMARES":1675,"POUNTA":1677,"AMPELAS":4222,"XIFARA":3404,"GLISIDIA":3403},"sithonia":{"AGIOS NIKOLAOS":2727,"NEOS MARMARAS":2729,"NIKITI":2731,"VOURVOUROU":3844,"ELIA":3846},"kassandra":{"MOLES KALIVES":2688,"KASSANDRINO":2687,"ELANI":3836,"FOURKA":2691,"NEA FOKEA":2690},"nafplio":{"ARIA":302,"AGIA KIRIAKI":301,"LEFKAKIA":303},"kalamata":{"MIKRI MANTINIA":3591,"LEIKA":3590,"ARTEMISIA":2129,"SPERCHOGIA":3592},"thermi":{"TAGARADES":1065,"NEA REDESTOS":1064},"agrinio":{"AGIOS KONSTANTINOS":95},"rhodes":{"CHORA":644,"CENTER":644},"kerkira":{"CHORA KERKIRAS":1318,"CENTER":1318},"chios":{"POLI CHIOU":2819},"volos":{"NEES PAGASES":2071},"athens-eastern-suburbs-marathonas":{"DIKASTIKA":225}};
 const towns={"athens-center-kipseli":20,"athens-center-pagrati":27,"athens-western-suburbs-peristeri":82,"athina-southern-suburbs-kallithea":63,"athens-northern-suburbs-kifisia":65,"palaio-faliro":79,"glyfada":53,"thessaloniki-suburbs-oreokastro":1142,"thessaloniki-suburbs-panorama":1110,"thessaloniki-center-center":1068,"thessaloniki-center-analipsi":1072,"kalamaria":1073,"patra":445,"volos":2070,"larisa":1831,"iraklio-kritis":969,"chania-crete-chania":2791,"kavala-kavala":1202,"alexandroupoli":653,"ioannina-ioannina":1156,"kalamata":2127,"chalkida":798,"lamia":2606,"kozani-kozani":1458,"katerini":2325,"serres-serres":2555,"trikala-trikala":2575,"agrinio":94,"korinthos":1504,"nafplio":300,"tripoli":351,"komotini":2463,"chios":2819,"xanthi-xanthi":2189,"artemida-loytsa":178,"acharnes-menidi":183,"nea-makri":231,"keratea":205,"athens-eastern-suburbs-marathonas":221,"thermi":1063,"piraeus-center-center":2245};
 const center=new Set(["patra","volos","kalamata","agrinio","larisa","nafplio","ioannina-ioannina","korinthos","lamia","tripoli","kavala-kavala","katerini","komotini","xanthi-xanthi","alexandroupoli","serres-serres","trikala-trikala","kozani-kozani","chios","nea-makri","keratea","athens-eastern-suburbs-marathonas","thermi","chania-crete-chania","artemida-loytsa","chalkida","iraklio-kritis"]);
 function district(area,loc,reg){
  if(reg?.upstream?.revision!==revision)return null;
  const site=loc.split(' - ').at(-1).trim().toUpperCase();
  const exact=villages[area]?.[site];
  const id=Number.isInteger(exact)?exact:center.has(area)&&!['CENTER','KENTRO'].includes(site)?null:towns[area];
  return Number.isInteger(id)&&reg.districts[id]?[...reg.districts[id]]:null
 }
 function source(area,kind){
  if(!Object.hasOwn(places,area)||!Object.hasOwn(categories,kind)||!places[area][1].includes(kind))throw Error('Επιλέξτε περιοχή και είδος.');
  return 'https://goldenhome.gr/en/property/for_sale/area-'+area+'/'+categories[kind][1]
 }
 async function query(area,kind,reg,today,signal){
  const origin=source(area,kind);
  const target=new URL('/nomosio/listings',nmService);
  if(target.protocol!=='https:')throw Error('service');
  target.searchParams.set('area',area);target.searchParams.set('kind',kind);
  const response=await fetch(target.href,{method:'GET',signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error(response.status===429?'wait':'service');
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error('type');
  const data=await response.json();
  if(!Array.isArray(data.items)||data.items.length>80||!Number.isSafeInteger(data.last)||data.last>Date.now()+120000||
     Date.now()-data.last>900000||data.url!==origin)throw Error('service');
  const stamp=new Date(data.last).toISOString();
  const day=nmCalendar.format(new Date(data.last));
  const items=[];
  for(const x of data.items){
   if(x?.area!==area||x.kind!==kind||x.date!==stamp||typeof x.loc!=='string'||!x.loc.trim()||x.loc.length>160||
     !/^\d{3,10}$/.test(x.id)||!Number.isFinite(x.price)||x.price<5000||!Number.isFinite(x.size)||x.size<10)continue;
   items.push({id:x.id,area,kind,size:x.size,price:x.price,loc:x.loc,year:x.year,floor:x.floor,date:day})
  }
  const {out}=nmExchange.unpack({items},reg,today);
  if(!out.length)throw Error('empty');
  for(const row of out){
   row.district=district(area,row.place,reg);
   row.title=(categories[kind][0]+' · '+row.place).slice(0,160);
   row.notes='Golden Home · Τιμή καταλόγου, χωρίς έλεγχο περιγραφής ή φωτογραφιών. Επιβεβαιώστε περιοχή, χρήση, έτος, όροφο και δικαιώματα. '+(kind==='P'?'Δεν περιλαμβάνεται ανέγερση ή τυχόν κατεδάφιση.':'Τα ποσά εργασιών είναι ενδεικτικά.');
   nmBuy.validate(row,today)
  }
  return {out,last:data.last,cached:data.cached===true}
 }
 // Text pasted by the user stays in this dialog. Ambiguous amounts, addresses
 // and dates remain empty and require review in the normal purchase form.
 function draft(raw,area,kind){
  source(area,kind);
  const text=raw.trim().replace(/[\u00a0\u202f]/g,' ');
  if(!text||text.length>12000||/<(?:html|script|iframe|img|object|a)\b/i.test(text))throw Error('Επικολλήστε το ορατό κείμενο μίας αγγελίας.');
  if(/πλειστηριασμ|ενοικι[άα]ζεται|προσ? ενοικ[ίι]αση|αντιπαροχ|\b(?:auction|for rent|foreclosure|sold out)\b/i.test(text))throw Error('Επιλέξτε απλή αγγελία πώλησης.');
  if(/(?:^|\s)(?:http:|javascript:|data:|file:)/i.test(text))throw Error('Χρησιμοποιήστε δημόσιο σύνδεσμο https.');
  const links=[...new Set(text.match(/https:\/\/[^\s<>"']+/ig)||[])];
  if(links.length>1)throw Error('Κρατήστε μόνο τον σύνδεσμο μίας αγγελίας.');
  const url=links.length?nmBuy.address(links[0]):'';
  const rest=text.replace(links[0]||'',' ');
  const only=a=>a.length===1&&Number.isFinite(a[0])&&a[0]>0?a[0]:null;
  const asks=Array.from(rest.matchAll(/(?:^|[^\d.,])(\d[\d., ]{0,16})\s*(?:€|ευρώ|EUR)(?!\s*\/)|(?:€|EUR)\s*(\d[\d., ]{0,16})(?![\d., ]|\s*\/)/gi),m=>eurosInput((m[1]||m[2]).trim()));
  const sizes=Array.from(rest.matchAll(/(?:^|[^\d.,])(\d[\d.,]{0,11})\s*(?:τ\.?\s*μ\.?|μ²|m²|m2|sqm|sq\.?\s*m)/gi),m=>eurosInput(m[1]));
  const place=places[area][0];
  const type={A:'apt',H:'house',S:'shop',O:'shop',P:'plot'}[kind];
  return {type,title:categories[kind][0]+' · '+place,place,url,ask:only(asks),area:only(sizes),
   notes:'Από επικόλληση. Ελέγξτε τίμημα, κύριους χώρους, δικαιώματα, περιοχή και ημερομηνία στην πηγή.'}
 }
 function open(edit,reg){
  const list=Object.entries(places).map(([k,v])=>[k,v[0]]).sort((a,b)=>a[1].localeCompare(b[1],'el'));
  const choices=area=>[...places[area][1]].map(k=>[k,categories[k][0]]);
  modal('Ζωντανή αναζήτηση',nmOp.picker('lv-goal')+
   '<div class="nmPair">'+field('Περιοχή',sel('lv-area',list,'santorini'))+field('Ακίνητο',sel('lv-type',choices('santorini'),'A'))+'</div>'+
   field('Ζητούμενη τιμή έως (€)',inp('lv-max','','Χωρίς όριο','inputmode="decimal"'))+
   '<small>Μόνο όταν πατήσετε αναζήτηση στέλνονται η περιοχή και το είδος στη διαδικτυακή υπηρεσία. Το όριο τιμής μένει στη συσκευή σας.</small>'+
   '<button type="button" class="btn primary" id="lv-search">Αναζήτηση στο Golden Home</button>'+
   '<div id="lv-origin"></div><div role="status" id="lv-message"></div><div id="lv-list"></div>'+
   '<details class="mkMore"><summary>Έχω ήδη αγγελία</summary><p>Επιλέξτε πρώτα περιοχή και είδος πιο πάνω. Επικολλήστε σύνδεσμο ή κείμενο μίας αγγελίας. Η ανάγνωση γίνεται στη συσκευή σας.</p>'+
   field('Κείμενο ή σύνδεσμος','<textarea id="lv-copy" rows="3" maxlength="12000" autocomplete="off" spellcheck="false"></textarea>')+
   '<button type="button" class="btn outline" id="lv-parse">Έλεγχος στοιχείων</button><div id="lv-error" role="alert"></div></details>'+
   '<details class="mkMore"><summary>Πώς γίνεται ο έλεγχος</summary><p>Διαβάζουμε μία δημόσια σελίδα ανά αναζήτηση, με προσωρινή αποθήκευση έως 5 λεπτά. Εμφανίζονται μόνο αναγνώσιμες εγγραφές. Η ώρα ανάγνωσης δεν πιστοποιεί την ημερομηνία της αγγελίας ή τη διαθεσιμότητα. Πριν από την αποθήκευση ανοίξτε την πηγή και επιβεβαιώστε τα στοιχεία.</p></details>',
   btn('close','Κλείσιμο','btn outline')+btn('buy-new','Χειροκίνητη εισαγωγή','btn outline'),'nmDialog mkDialog lvDialog');
  const area=$('lv-area'),kind=$('lv-type'),max=$('lv-max'),search=$('lv-search'),message=$('lv-message'),output=$('lv-list');
  let rows=null,request=null;
  $('lv-goal').onchange=()=>{
   nmOp.set(val('lv-goal'));
   if($('op-goal')){$('op-goal').value=nmOp.current();$('op-goal').onchange()}
   if(!request)show()
  };
  $('lv-parse').onclick=()=>{
   try{
    const x=draft($('lv-copy').value,area.value,kind.value);
    const old=x.url&&db.purchases?.find(t=>t.url===x.url);
    if(old||x.url&&db.records.some(t=>t.purchase?.url===x.url))throw Error('Υπάρχει ήδη αυτή η αγγελία. Ανοίξτε την αποθηκευμένη καταχώριση.');
    request?.abort();
    edit({...nmBuy.base(),...x,id:uuid()})
   }catch(e){$('lv-error').textContent=e.message}
  };
  function show(){
   output.textContent='';message.textContent='';
   const cap=eurosInput(max.value);
   if(cap!==null&&!(cap>0)){message.textContent='Ελέγξτε το όριο τιμής.';return false}
   if(!rows)return true;
   const rules=new Map(rows.out.map(x=>[x,nmOp.review(x)]));
   const picks=rows.out.filter(x=>cap===null||x.ask<=cap).sort((a,b)=>nmOp.order(rules.get(a),rules.get(b))||a.ask-b.ask);
   const time=new Date(rows.last).toLocaleString('el-GR',{timeZone:'Europe/Athens',day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});
   message.textContent=picks.length+' από '+rows.out.length+' στην πρώτη σελίδα · Ανάγνωση '+time+' ώρα Ελλάδας'+(rows.cached?' · προσωρινό αντίγραφο':'')+' · Σειρά με βάση τον στόχο και μετά την τιμή.';
   if(!picks.length){output.textContent='Καμία εμφανιζόμενη τιμή εντός ορίου. Δοκιμάστε μεγαλύτερο όριο ή δείτε την πηγή.';return true}
   output.innerHTML=picks.map((x,i)=>{
    const existing=db.purchases?.find(t=>t.url===x.url);
    const owned=db.records.some(t=>t.purchase?.url===x.url);
    const prior=existing&&existing.ask!==x.ask?' · αποθηκευμένη '+euro(existing.ask):'';
    const action=owned?'<small>Ήδη στα αποκτημένα</small>':'<button type="button" class="btn outline" data-live="'+i+'">'+(existing?'Σύγκριση τιμής':'Έλεγχος στο Acre')+'</button>';
    return '<section class="mkBox"><b>'+esc(x.title)+'</b><strong>'+esc(euro(x.ask)+prior)+'</strong><small>'+
     esc([fmt(x.area)+' τ.μ.',x.built&&'Έτος '+x.built,x.floor!=null&&'Όροφος '+x.floor].filter(Boolean).join(' · '))+'</small>'+nmOp.costLine(x,reg)+nmOp.detail(x)+'<div class="mkActions">'+
     nmLink(x.url,'Αγγελία '+x.url.split('/').at(-1))+action+'</div></section>'
   }).join('');
   output.onclick=e=>{
    const b=e.target.closest('button[data-live]');if(!b)return;
    const x=picks[Number(b.dataset.live)];if(!x)return;
    const old=db.purchases?.find(t=>t.url===x.url);
    if(old){
     if(old.type!==x.type||old.area!==x.area||norm(old.place)!==norm(x.place)){message.textContent='Η ίδια διεύθυνση αγγελίας έχει διαφορετικά στοιχεία. Ελέγξτε την αποθηκευμένη καταχώριση.';return}
     edit({...structuredClone(old),ask:x.ask,date:x.date,checked:false},old)
    }else edit(structuredClone(x))
   };
   return true
  }
  function change(){
   request?.abort();request=null;rows=null;search.disabled=false;
   $('lv-origin').innerHTML=nmLink(source(area.value,kind.value),'Όλα τα αποτελέσματα στην πηγή');
   show()
  }
  area.onchange=()=>{kind.innerHTML=options(choices(area.value),kind.value);change()};
  kind.onchange=change;max.oninput=()=>{if(!request)show()};
  search.onclick=async()=>{
   if(request||!show())return;
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),14500);
   request=controller;search.disabled=true;rows=null;output.textContent='';message.textContent='Γίνεται ανάγνωση της πρώτης σελίδας…';
   try{
    const result=await query(area.value,kind.value,reg,nmDate(),controller.signal);
    if(!search.isConnected||request!==controller)return;
    rows=result;show()
   }catch(e){
    if(search.isConnected&&request===controller){
     message.textContent=e.message==='wait'?'Άλλη αναζήτηση σε εξέλιξη. Δοκιμάστε ξανά σε λίγο.':'Δεν ήταν δυνατή η ανάγνωση. Ανοίξτε την πηγή από τον σύνδεσμο ή δοκιμάστε ξανά.';
    }
   }finally{
    clearTimeout(timer);
    if(request===controller){request=null;search.disabled=false}
   }
  };
  change()
 }
 return {open,query,district,source,draft}
})();
