
function cancelRead(){
 job++;if(worker){worker.terminate();worker=null}
 clearTimeout(vaultTimer);review=null;working=null;offer=null;propertyDraft=null
}
function importForm(){
 review=null;
 const member=portfolio.people.length?'<label for="importer">'+T('Whose document is this?','Σε ποιον ανήκει το έγγραφο;')+'</label>'+selectMember('importer',portfolio.people):
 '<input type="hidden" id="importer" value="+"><label for="newperson">'+T('Name or nickname','Όνομα ή ψευδώνυμο')+'</label>';
 modal(T('Import E9 or document','Εισαγωγή Ε9 ή εγγράφου'),'<div class="docFields"><div class="field">'+member+newPersonInput('newperson')+'</div>'+
 '<label class="drop">'+I('file-up',28)+'<b id="fileName">'+T('Choose file or photo','Επιλογή αρχείου ή φωτογραφίας')+'</b><small>PDF · JPG · PNG · CSV · TXT</small><input type="file" id="file" aria-label="'+T('Choose a document','Επιλογή αρχείου')+'" accept=".pdf,.jpg,.jpeg,.png,.csv,.tsv,.txt,.webp"></label>'+
 '<div class="hint">'+I('shield-check',21)+(syncBase?T('The file stays here. Properties you save will be shared.','Το αρχείο μένει εδώ. Τα ακίνητα που αποθηκεύετε θα εμφανιστούν στην οικογένεια.'):T('The file is read here. Check each property before saving.','Η ανάγνωση γίνεται στη συσκευή σας. Ελέγχετε κάθε ακίνητο πριν το αποθηκεύσετε.'))+'</div>'+
 '<details class="nmHelp"><summary>'+T('Where do I find my E9?','Πού θα βρω το Ε9;')+'</summary><p>'+T('Open AADE and sign in there. Select the year, save the property statement as a PDF and choose it here.','Ανοίξτε την ΑΑΔΕ και συνδεθείτε εκεί. Επιλέξτε το έτος, αποθηκεύστε την περιουσιακή κατάσταση σε PDF και επιλέξτε το αρχείο εδώ.')+'</p>'+nmLink(nmCore.links.e9,'ΑΑΔΕ · Ε9 / ΕΝΦΙΑ')+'</details>'+
 '<details><summary>'+T('Paste text or spreadsheet rows','Επικόλληση κειμένου ή πίνακα')+'</summary><label class="field"><textarea id="paste" rows="4" placeholder="Αθήνα, Διαμέρισμα 84 τ.μ. 50%"></textarea></label>'+btn('template',I('file-down',16)+T('CSV template','Υπόδειγμα CSV'),'link')+'</details>'+
 error+'</div>',cancel()+btn('read',I('scan-text',18)+T('Read document','Ανάγνωση αρχείου'),'btn primary'));
 const change=()=>{$('newperson').hidden=val('importer')!=='+'};$('importer').onchange=change;change();
 const drop=q('.drop'),pick=$('file');
 pick.onchange=()=>{$('fileName').textContent=pick.files[0]?.name||T('Choose file or photo','Επιλογή αρχείου ή φωτογραφίας')};
 drop.ondragover=e=>e.preventDefault();drop.ondrop=e=>{e.preventDefault();pick.files=e.dataTransfer.files;pick.dispatchEvent(new Event('change',{bubbles:true}))};
 rememberChanges()
}
function progress(t){if($('progress'))$('progress').textContent=t}
// In scanned tables OCR sometimes joins a category digit and an adjacent floor.
// Only split if their boxes are separated by a word-sized gap. Keep IDs intact.
function scanText(data){
 const original=data.text||'';
 if(!/πινακασ [12]|περιουσιακησ καταστασησ|α τ ακ|ατακ|στοιχεια κτισματων|ε9/.test(norm(original)))return original;
 let lines=[];
 for(const block of data.blocks||[])for(const para of block.paragraphs||[])for(const line of para.lines||[]){
  const words=line.words||[];
  const row=words.map((word,i)=>{
   const symbols=word.symbols||[],text=word.text||'';
   if(!/^[1-9]\d$/.test(text)||symbols.length!==2||!/^\d[\d.]*[.,]\d{1,2}$/.test(words[i+1]?.text||''))return text;
   const a=symbols[0].bbox,b=symbols[1].bbox;
   if(!a||!b||b.x0-a.x1<=.48*Math.max(a.y1-a.y0,b.y1-b.y0))return text;
   return text[0]+' '+text[1]
  }).join(' ');
  lines.push(row)
 }
 const fixed=lines.join('\n');
 return fixed.replace(/\s/g,'')===original.replace(/\s/g,'')?fixed:original
}
// Keep the OCR text for visual review. Never prefill an amount from a
// fragment of an uncertain word (e.g. the 45 in a misread 745 m²).
function scanRows(data,initial=0){
 const text=scanText(data);
 const words=(data.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>(p.lines||[]).flatMap(l=>l.words||[])));
 const compact=x=>String(x||'').normalize('NFKC').replace(/\s/g,'');
 const numeric=words.filter(w=>/\d/.test(w.text));
 const uncertain=new Set(numeric.filter(w=>!Number.isFinite(w.confidence)||w.confidence<75||
   /[\p{L}\/]\d+[\s.]*[τΤmM]|[^\d.,]\d+%/u.test(w.text)).map(w=>compact(w.text)));
 const rows=parseText(text,initial).map(p=>{
   const raw=compact(p.raw);
   const dubious=!raw||!numeric.length||[...uncertain].some(w=>raw.includes(w))||
     /[\p{L}\/]\d+[\s.]*[τΤmM]/u.test(p.raw||'');
   if(!dubious)return {...p,scan:true};
   const row={...p,scan:true,uncertain:true,area:null,share:null,kaek:'',right:'unknown'};
   delete row.market;
   return row
 });
 return {rows,text}
}
async function ocr(img,ticket){
 if(!window.Tesseract)await new Promise((ok,fail)=>{let script=document.createElement('script');script.src='vendor/tesseract.min.js';script.onload=ok;script.onerror=fail;document.head.append(script)});
 if(ticket!==job)throw Error('cancel');
 progress(T('Reading a scan on this device…','Ανάγνωση σάρωσης στη συσκευή…'));
 if(!worker){
  const root=new URL('vendor/',location.href).href;
  let w=await Tesseract.createWorker('ell+eng',1,{workerPath:root+'worker.min.js',corePath:root+'tesseract-core-lstm.wasm.js',langPath:root,gzip:false,workerBlobURL:false,cacheMethod:'none',logger:m=>{if(ticket===job&&m.status==='recognizing text')progress(T('Reading scan','Ανάγνωση')+' · '+Math.round(m.progress*100)+'%')}});
  if(ticket!==job){w.terminate();throw Error('cancel')}worker=w;await w.setParameters({tessedit_pageseg_mode:'6'});
 }
 const result=(await worker.recognize(img,{},{text:true,blocks:true})).data;
 return result
}
async function readPDF(f,ticket){
 const pdf=await import('./vendor/pdf.min.mjs');pdf.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs',location.href).href;
 const doc=await pdf.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false,useSystemFonts:true,disableFontFace:true}).promise;
 let out=[],text=[],table=0;
 try{
 for(let i=1;i<=doc.numPages;i++){
  if(ticket!==job)throw Error('cancel');
  progress(T('Reading PDF page ','Σελίδα PDF ')+i+' / '+doc.numPages);
  const page=await doc.getPage(i),items=(await page.getTextContent()).items.filter(x=>x.str);
  let s=textLines(items).join('\n'),rows;
  if(s.trim().length<24||s.replace(/[^\p{L}\d]/gu,'').length<.22*s.length){
    const size=page.getViewport({scale:1}),v=page.getViewport({scale:Math.min(3.2,2700/Math.max(size.width,size.height))}),cn=document.createElement('canvas');
    cn.width=v.width;cn.height=v.height;await page.render({canvasContext:cn.getContext('2d'),viewport:v}).promise;
    const scan=scanRows(await ocr(cn,ticket),table);s=scan.text;rows=scan.rows;cn.width=cn.height=1;
  }else rows=pdfRows(items,table);
  for(const heading of norm(s).matchAll(/πινακασ ([12])\b/g))table=+heading[1];
  out.push(...rows);text.push(s);page.cleanup()
 }
 }finally{await doc.destroy()}
 return {rows:out,text:text.join('\n')}
}
async function readFile(f,pasted,ticket){
 await placeLoad;
 if(!f)return {rows:parseText(pasted),text:pasted};
 let ext=f.name.split('.').pop().toLowerCase();
 if(ext==='pdf')return readPDF(f,ticket);
 let s;
 if(['jpg','jpeg','png','webp'].includes(ext))return scanRows(await ocr(f,ticket));
 else if(['txt','csv','tsv'].includes(ext)){
   const bytes=await f.arrayBuffer();s=new TextDecoder().decode(bytes);if(s.includes('�'))s=new TextDecoder('windows-1253').decode(bytes)
 }else throw Error('format');
 return {rows:parseText(s),text:s}
}
async function importRecords(){
 let f=$('file').files[0],txt=val('paste'),id=val('importer'),name=clean(val('newperson'));
 if(!id)return warn(T('Choose the person on this document.','Επιλέξτε σε ποιον ανήκει το έγγραφο.'));
 if(id==='+'&&portfolio.people.some(p=>norm(p.name)===norm(name)))return warn(T('This name exists. Select it from the list or use another name.','Το όνομα υπάρχει ήδη. Επιλέξτε το από τη λίστα ή δώστε άλλο όνομα.'));
 let owner=portfolio.people.find(p=>p.id===id)||{id:uuid(),name};
 if(!norm(owner.name))return warn(T('Enter a member name or nickname.','Δώστε όνομα μέλους.'));
 if(!txt&&!f)return warn(T('Choose a file or paste text.','Επιλέξτε αρχείο ή επικολλήστε κείμενο.'));
 if(txt&&f)return warn(T('Use a file or pasted text one at a time.','Χρησιμοποιήστε μόνο αρχείο ή μόνο κείμενο.'));
 if(f&&f.size>35*1024*1024)return warn(T('For this device, select a file under 35 MB.','Το αρχείο πρέπει να είναι μικρότερο από 35 MB.'));
 const ticket=++job;
 modal(T('Reading locally','Τοπική ανάγνωση'),'<div class="loading"><h3 id="progress">'+T('Finding property records…','Εντοπισμός ακινήτων…')+'</h3><p class="hint">'+T('Scanned pages can take longer.','Οι σαρωμένες σελίδες χρειάζονται περισσότερο χρόνο.')+'</p></div>',cancel());
 try{
  let result=await readFile(f,txt,ticket);
  if(job!==ticket)return;
  let rows=result.rows;
  if(!rows.length){
   review={startPortfolio:portfolio,i:0,owner,rows:[{raw:result.text.slice(0,1200),cc:'GR',type:'other'}],saved:0};
   modal(T('No clear property rows','Δεν βρέθηκαν σαφείς εγγραφές'),'<p>'+T('Check the text below. You can enter the property manually, or try a clearer export.','Ελέγξτε το κείμενο. Δοκιμάστε καθαρότερο αρχείο ή προσθέστε το ακίνητο χειροκίνητα.')+'</p><div class="raw">'+esc(result.text.slice(0,1200))+'</div>',btn('import',T('Try again','Ξανά'),'btn')+btn('review-manual',T('Enter manually','Χειροκίνητα'),'btn primary'));return
  }
  review={startPortfolio:portfolio,i:0,owner,rows,saved:0};if(rows.length>1)importOverview();else pform(rows[0])
 }catch(e){
  if(ticket===job)modal(T('Could not read the file','Αδυναμία ανάγνωσης'),'<p>'+T('Try an unlocked PDF, a clearer scan or paste the property rows as text. No records have been added.','Δοκιμάστε ξεκλείδωτο PDF, καθαρότερη σάρωση ή επικόλληση κειμένου. Δεν έγινε εισαγωγή.')+'</p>',btn('new',T('Enter manually','Χειροκίνητα'),'btn')+btn('import',T('Try again','Επανάληψη'),'btn primary'))
 }finally{if(worker&&ticket===job){worker.terminate();worker=null}}
}
function download(name,text,type){
 let a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.href=u;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000)
}
function credits(){
 let imgs=[['Athens_Acropolis_at_Daybreak.jpg','Andrew Parlette','by/4.0'],['Oia_Santorini_Blue_Domes.jpg','Danbu14','by-sa/3.0'],['Tessaloniki_BW_2017-10-05_18-22-47.jpg','Berthold Werner','by-sa/3.0'],['Aerial_view_of_the_Old_Venetian_Harbour_in_Chania%2C_Greece.jpg','dronepicr','by/2.0'],['CapeDrastisCorfuJuly122022_02.jpg','Hagai Agmon-Snir','by-sa/4.0'],['Medieval_City_of_Rhodes_03.jpg','Bernard Gagnon','by-sa/4.0']];
 const link=(u,t)=>'<a href="'+u+'" target="_blank" rel="noopener noreferrer">'+t+'</a>';
 modal(T('About Oikos','Σχετικά με το Oikos'),'<div class="credits"><p>'+sourceBadge()+'</p><p>'+extentNote()+' '+link('https://www.ktimatologio.gr/oroi-xrisis',T('Source terms','Όροι χρήσης'))+'</p><p>'+T('Pins use matched parcels, entered coordinates or approximate town centres. For a shared property, review matching rights and link them to the same record. Check your documents for exact boundaries and legal rights.','Οι πινέζες δείχνουν εντοπισμένα γεωτεμάχια, συντεταγμένες ή ενδεικτικά κέντρα περιοχών. Για κοινό ακίνητο συνδέστε τα δικαιώματα στην ίδια εγγραφή. Ελέγξτε τους τίτλους για όρια και δικαιώματα.')+'</p><p>'+link('https://www.aade.gr/dilosi-e9-enfia','ΑΑΔΕ · Ε9 / ΕΝΦΙΑ')+'</p><hr><p>'+link('https://www.naturalearthdata.com/','Natural Earth')+' · '+link('https://www.geonames.org/','GeoNames')+' ('+link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')+') · '+T('Selected place names and simplified map data','Επιλεγμένα τοπωνύμια και απλοποιημένα δεδομένα')+'</p><p>© '+link('https://www.openstreetmap.org/copyright','OpenStreetMap contributors')+' · '+T('optional street layer','προαιρετικός οδικός χάρτης')+'</p><hr><h3>'+T('Location photos','Φωτογραφίες περιοχών')+'</h3>'+imgs.map(([f,n,l])=>'<p>'+link('https://commons.wikimedia.org/wiki/File:'+f,n)+' · '+link('https://creativecommons.org/licenses/'+l+'/','CC '+l.toUpperCase())+'</p>').join('')+'<p>'+link('vendor/licenses.txt','Leaflet · Lucide · Inter · PDF.js · Tesseract.js')+'</p></div>')
}
async function formAction(a,b){
 switch(a){
  case 'new':review=null;await placeLoad;pform();break;
  case 'member':memberForm();break;
  case 'person-edit':memberForm(b.dataset.id);break;
  case 'saveMember':memberSave();break;
  case 'dropMember':if(!mayRemove())return;confirmDelete(syncBase&&!demo?T('Remove this name from the family map?','Αφαίρεση του ονόματος από τον κοινό χάρτη;'):T('Remove this member?','Αφαίρεση του μέλους;'),'removeMember');break;
  case 'edit':review=null;await placeLoad;pform(db.records.find(p=>p.id===viewId),true);break;
  case 'focus':{const p=db.records.find(x=>x.id===viewId);if(lookupFor(p))return showParcel(lookupFor(p),p.kaek);dismiss();clearFilter();chosen=placeKey(p);tab='map';expanded=false;render();map.setView([p.lat,p.lng],p.approx?9:online?17:12);break}
  case 'delete':
   if(!mayRemove())return;
   if(getProperty(viewId)?.ledger?.length)return modal(T('Recorded payments','Καταχωρισμένες κινήσεις'),'<p>'+T('Back up your data and remove the recorded payments before deleting this property.','Κρατήστε αντίγραφο και αφαιρέστε τις κινήσεις πριν διαγράψετε το ακίνητο.')+'</p>',cancel()+ledgerDetail(getProperty(viewId)));
   if(getProperty(viewId)?.docs?.length)return modal(filesTitle(),'<p>'+T('Download and remove the attached documents before removing this property.','Κρατήστε και αφαιρέστε τα αρχεία πριν τη διαγραφή του ακινήτου.')+'</p>',cancel()+btn('documents',filesTitle(),'btn primary','data-id="'+esc(viewId)+'"'));
   confirmDelete(syncBase&&!demo?T('Remove this property for everyone in your family?','Να διαγραφεί το ακίνητο για όλη την οικογένεια;'):T('Remove this property and its family ownership entries?','Διαγραφή ακινήτου και των δικαιωμάτων του;'),'removeProperty');break;
  case 'removeMember':case 'removeProperty':removeItem(a);break;
  case 'pick-town':{let p=toPlace(suggestions[+b.dataset.idx]);selectedTown=p;$('town').value=displayPlace(p);$('cc').value=p.cc;$('suggest').innerHTML='';$('modal').dataset.changed='yes';$('lat').value='';$('lng').value='';break}
  case 'continue-property':await continueProperty();break;
  case 'step-back':changeStep(false);break;
  case 'set-share':chooseShare(b);break;
  case 'add-right':addRight();$('modal').dataset.changed='yes';$('ownership').lastElementChild.scrollIntoView({block:'nearest'});break;
  case 'remove-right':if(qa('.rightrow').length>1){b.closest('.rightrow').remove();$('modal').dataset.changed='yes';$('offer').innerHTML=''}break;
  case 'save':saveProperty();break;case 'join':saveProperty(b.dataset.id);break;case 'separate':saveProperty('new');break;
  case 'import':importForm();break;case 'read':importRecords();break;case 'review-manual':pform(review.rows[0]);break;
  case 'template':download('Oikos-template.csv','\uFEFFCity;Country;Address;Type;Area;Right;Share;KAEK;Latitude;Longitude;Year built;Floor\nΑθήνα;GR;Παράδειγμα 1;Διαμέρισμα;84,5;Πλήρης κυριότητα;50;;;;1994;2\n','text/csv');break;
  case 'begin-review':if(review)pform(review.rows[0]);break;
  case 'save-reviewed':if(review)saveReviewed(b);break;
  case 'skip':nextReview();break;
  case 'credits':credits();break;case 'data':backup();break;
  case 'raw-copy':if(broken)download('Oikos-recovery.txt',saved,'text/plain');break;
  case 'export':download('Oikos-Acre-'+todayLocal()+'.json',JSON.stringify(transferData(portfolio),null,2),'application/json');break;
  case 'finance':valueForm(getProperty(b.dataset.id));break;
  case 'cash-save':saveAmounts();break;
  case 'documents':docGate(getProperty(b.dataset.id));break;
  case 'protected':protectedBackup();break;
  case 'restore-open':restoreOpen();break;
  case 'transfer':transferModal();break;
  case 'undo-open':undoOpen();break;
  case 'undo-now':undoNow();break;
  case 'purge':confirmDelete(T('Permanently remove every personal property, family member, estimate and document from this browser? Download a protected backup first.','Οριστική διαγραφή όλων των ακινήτων, μελών, εκτιμήσεων και εγγράφων από αυτή τη συσκευή; Κρατήστε πρώτα προστατευμένο αντίγραφο.'),'erase-now');break;
  case 'erase-now':await erasePersonal(b);break;
 }
}
