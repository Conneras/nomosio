'use strict';
const norm=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/ς/g,'σ').replace(/[^\p{L}\d]+/gu,' ').trim();
function num(v){
 if(v==null||!String(v).trim())return null;
 let s=String(v).trim().replace(/\s*%$/,'').replace(/(?<=\d)[\s\u00a0](?=\d{3}(?:\D|$))/g,'');
 if(!/^[+-]?(?:\d+[.,\d]*|[.,]\d+)$/.test(s)||/[.,]$/.test(s))return null;
 if(s.includes(',')&&s.includes('.')){
  if(/^[+-]?\d{1,3}(,\d{3})+\.\d+$/.test(s))s=s.replace(/,/g,'');
  else if(/^[+-]?\d{1,3}(\.\d{3})+,\d+$/.test(s))s=s.replace(/\./g,'').replace(',','.');
  else return null
 }else s=s.replace(',','.');
 return Number.isFinite(+s)?+s:null
}
function areaNum(v,greek=false){
 const raw=String(v??'').trim();
 if(greek&&/^[1-9]\d{0,2}(?:\.\d{3})+$/.test(raw))return num(raw.replace(/\./g,''));
 return num(raw)
}
function shareNum(v){
 let fraction=String(v||'').trim().match(/^(\d+)\s*\/\s*(\d+)$/);
 return fraction?(+fraction[2]?+fraction[1]*100/+fraction[2]:null):num(v)
}
const uuid=()=>crypto.randomUUID();
const coords=(lat,lng)=>num(lat)!==null&&num(lng)!==null&&Math.abs(num(lat))<=85&&Math.abs(num(lng))<=180;
const placeKey=p=>norm(p.place)+'|'+p.cc;
const canon=x=>norm(x).replaceAll(' ','');
const toPlace=a=>({place:a[0],el:a[1],cc:a[2],lat:a[3],lng:a[4],approx:true});
const nameIndex=new Map(),quick=[];
function indexPlaces(rows){
 for(let a of rows){
   let keys=[...new Set([a[0],a[1],...a[6].split('|')].filter(Boolean).map(norm))];
   quick.push({a,keys});
   for(let k of keys){if(!nameIndex.has(k))nameIndex.set(k,[]);nameIndex.get(k).push(a)}
 }
}
function matchTown(name,cc){
 let k=norm(name).replace(/^(δημοσ|δημου|δ η μ ο σ|dimos) /,'');
 return nameIndex.get(k)?.find(x=>!cc||x[2]===cc)
}
function townOptions(term,country){
 const k=norm(term);if(!k)return [];
 let list=[],exact=nameIndex.get(k)||[];
 for(let a of exact)if(!country||a[2]===country)list.push(a);
 for(let {a,keys} of quick){
  if(list.length>35)break;
  if((!country||a[2]===country)&&keys.some(t=>t.startsWith(k))&&!list.includes(a))list.push(a);
 }
 return list.filter((a,i)=>list.findIndex(b=>a[2]===b[2]&&Math.abs(a[3]-b[3])+Math.abs(a[4]-b[4])<.025)===i).slice(0,8);
}
function townIn(s,cc='GR'){
 let w=norm(s).split(' ').slice(0,90),best=null,rank=-1;
 for(let i=0;i<w.length;i++)for(let n=1;n<=Math.min(w.length-i,5);n++){
   let k=w.slice(i,i+n).join(' ');
   if(k.length<3||/^(του|τον|τωv|και|στο|στη|την|αστικη|οδου|οικοπεδο|αγρου|ανω|κατω|νεα|νεο|αγιοσ|αγια|κυρια|δημου|περιοχη|χωρα|ελλαδα|οροσ|ακινητο|μονοκατοικια|θεση|πεδιο|δημοσ|δικαιωμα|here|house|land|for|the)$/.test(k))continue;
   let a=nameIndex.get(k)?.find(a=>a[2]===cc);if(!a)continue;
   let score= (i>0&&/^δημο[υσ]$/.test(w[i-1])?20:0)+n*3+Math.log10(a[5]+1)*.8-i*.05+(a[5]===0?-1:0);
   if(score>rank){rank=score;best=a}
 }
 return best;
}
const typeCode={1:'apt',2:'house',3:'shop',4:'plot',5:'store',6:'parking',7:'parking',8:'shop',9:'shop',10:'other',11:'other',12:'other',13:'other'};
const rightCode={1:'full',2:'bare',3:'use'};
function typeOfRow(s){
 let t=norm(s);
 if(typeCode[t])return typeCode[t];if(/^4[1-7]$/.test(t))return 'plot';
 for(let [r,k] of [[/αγροτεμαχ|χωραφι|ελαιων|γηπεδ|farm|αγροσ|αγρου|rural|field/,'land'],[/οικοπεδ|\bplot\b|\bland\b/,'plot'],[/διαμερισμ|apartment|flat|\bapt\b|κατοικια η διαμερισμα/,'apt'],[/μονοκατοικ|κατοικι|μεζον|βιλα|\bhouse\b|home|villa|residence/,'house'],[/καταστημα|επαγγελματ|καταλυμα|γραφειο|commercial|shop|office/,'shop'],[/αποθηκη|storage|warehouse/,'store'],[/σταθμευσ|parking/,'parking']])if(r.test(t))return k;
 return 'other'
}
function rightOfRow(s){
 let t=norm(s);return rightCode[t]||(/ψιλ|bare/.test(t)?'bare':/επικαρπ|usufruct|οικηση/.test(t)?'use':/πληρ|full/.test(t)?'full':'unknown')
}
function clean(s){return String(s??'').trim().slice(0,170)}
function inferCountry(s){
 let k=norm(s);if(!k)return '';
 if(k==='uk')return 'GB';if(k==='el')return 'GR';if(k.length===2)return k.toUpperCase();
 return Object.keys(countries).find(c=>countries[c].slice(0,2).some(a=>norm(a)===k))||({'uk':'GB','united states':'US','united kingdom':'GB','usa':'US','ελλασ':'GR'})[k]||''
}
function csvGrid(s,delimiter){
 let q=false,cell='',rows=[],r=[];
 for(let i=0;i<=s.length;i++){
  const c=s[i]??'\n';
  if(c==='"'&&q&&s[i+1]==='"'){cell+='"';i++}
  else if(c==='"')q=!q;
  else if((c===delimiter||c==='\n'||c==='\r')&&!q){r.push(cell.trim());cell='';if(c!==delimiter){if(r.some(Boolean))rows.push(r);r=[]}}
  else cell+=c;
 }
 if(q){r.push(cell.trim());r.malformed=true;rows.push(r)}
 return rows
}
// Comparison details are device-only. Only parse labelled columns or
// a consistent E9 building sequence. Keep uncertain floor codes empty.
function marketFloor(raw){
 const s=String(raw??'').trim();
 if(!s)return null;
 if(/^-?\d{1,2}$/.test(s))return +s>=-1&&+s<=30?+s:null;
 if(/^(ισογειο|ι|ground|ground floor)$/.test(norm(s)))return 0;
 if(/^(υπογειο|υ|basement)$/.test(norm(s)))return -1;
 return null
}
function floorName(level){
 return level===0?T('Ground floor','Ισόγειο'):level===-1?T('Basement','Υπόγειο'):T('Floor ','Όροφος ')+level
}
function marketYear(raw){
 const s=String(raw??'').trim();
 return /^\d{4}$/.test(s)&&+s>=1750&&+s<=new Date().getFullYear()?+s:null
}
function marketInfo(type,y,f){
 if(!['apt','shop','house'].includes(type))return {};
 const built=marketYear(y),floor=type==='house'?null:marketFloor(f);
 return built==null&&floor==null?{}:{market:{built,floor}}
}
function tableRows(s){
 let example=s.trim().split('\n')[0]||'';
 let d=['\t',';','|',','].sort((a,b)=>example.split(b).length-example.split(a).length)[0];
 if(!example.includes(d))return [];
 const rows=csvGrid(s,d),head=rows.shift()?.map(norm)||[];
 const fields={built:/^(year built|built|construction year|ετοσ κατασκευησ|χρονολογια κατασκευησ)$/,floor:/^(οροφοσ|floor|floor number)$/,place:/^(municipality|town|city|place|location|περιοχη|πολη|δημοσ|δημοσ κοινοτητα|κοινοτητα|τοποθεσια|οικισμοσ)$/,address:/^(street|address|διευθυνση|οδοσ|διευθυνση ακινητου|θεση)/,number:/^(αριθμοσ|αριθ|no|number)$/,title:/^(property|title|name|τιτλοσ|ονομα|ονομασια)$/,cc:/^(country|χωρα|cc)$/,type:/^(type|kind|property type|ειδοσ ακινητου|κατηγορια|τυποσ|ειδοσ$)/,area:/^(size|m2|area|sq|τ μ|τμ|επιφανεια|κυριοι χωροι|εμβαδ)/,share:/^(share|ownership share|ownership percentage|percentage|percent|ποσοστο|συνιδιοκτησια)/,right:/^(right|ownership right|δικαιωμα|ειδοσ δικαιωμ|εμπραγματο δικαιωμ)/,kaek:/^(καεκ|κ α ε κ|kaek|k a e k)(?: |$)/,lat:/^(lat|γεωγραφικο πλατοσ)/,lng:/^(lon|lng|γεωγραφικο μηκοσ)/};
 let ix=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,head.findIndex(h=>v.test(h))]));
 if(ix.share<0)ix.share=head.indexOf('ownership');
 if(!rows.length||new Set(Object.values(ix).filter(i=>i>=0)).size<2||head.some(c=>/\d{4,}/.test(c)))return [];
 if(ix.place<0&&ix.address<0&&ix.lat<0&&ix.kaek<0)return [];
 return rows.map(row=>{
  let r=Object.fromEntries(Object.entries(ix).map(([k,i])=>[k,clean(row[i])]));
  const raw=row.join(' · ').slice(0,620);
  if(row.malformed||row.length>head.length)return {raw,cc:'GR',type:'other',flag:'columns'};
  let country=inferCountry(r.cc),name=r.place,loc=matchTown(name,country||'GR')||matchTown(name,country)||(!name&&townIn(r.address,country||'GR'));
  let p=loc?toPlace(loc):{place:name,cc:country||(r.cc?'':'GR')};
  const area=areaNum(r.area,/[α-ω]/.test(head[ix.area]||'')),share=shareNum(r.share);
  const flag=r.area&&!(area>0)||r.share&&!(share>0&&share<=100)||(r.lat||r.lng)&&!coords(r.lat,r.lng)||r.cc&&!Object.hasOwn(countries,country)?'fields':'';
  if(coords(r.lat,r.lng))Object.assign(p,{lat:num(r.lat),lng:num(r.lng),approx:false});
  const meta=marketInfo(typeOfRow(r.type),r.built,r.floor);
  const mixedRights=[/ψιλ|bare/,/επικαρπ|usufruct|οικηση/,/πληρ|full/].filter(rx=>rx.test(norm(r.right))).length>1;
  const mismatch=mixedRights||(r.built&&marketYear(r.built)==null)||(r.floor&&marketFloor(r.floor)==null);
  return {...p,...meta,title:r.title,address:[r.address,r.number].filter(Boolean).join(' '),type:typeOfRow(r.type),area,share,right:rightOfRow(r.right),kaek:r.kaek,raw,flag:mismatch?'fields':flag}
 })
}
function parseLine(text,table=0){
 const raw=text.replace(/\s+/g,' ').trim(),n=norm(raw);
 const share=raw.match(/(?<![\d.,])(\d{1,3}(?:[.,]\d{1,7})?)\s*%/)||raw.match(/(?:ποσοστ[οό]|share)\s*[:=]?\s*(\d{1,3}\s*\/\s*\d{1,3})(?![\d/])/i)||raw.match(/(?<![\d/])(\d{1,3}\s*\/\s*\d{1,3})\s+(?:share|εξ αδιαιρ)/i)||raw.match(/(?:^|\s)(\d{1,3}[.,]\d{4,6})(?=\s|$)/);
 const area=raw.match(/((?<!\d)\d{1,3}(?: \d{3})+(?:[.,]\d+)?|\d[\d.,]*)\s*(?:τ\.?\s*μ\.?|m²|m2|sq\.?\s*m|στρ(?:[εέ]μμ(?:α|ατα))?\.?)/i);
 const k=raw.match(/[KΚ]\.?\s*[AΑ]\.?\s*[EΕ]\.?\s*[KΚ]\.?\s*[:.]?\s*((?:\d[.\s-]?){11}\d(?:\s*\/\s*\d{1,5}\s*\/\s*\d{1,5})?)(?![\d/])/i)||
  (table&&raw.match(/(?:^|\s)\d{10,11}\s+(\d{12}(?:\/\d{1,5}\/\d{1,5})?)(?=\s|$)/))||
  raw.match(/(?:^|\s)(\d{12}\/\d{1,5}\/\d{1,5})(?=\s|$)/);
 const ad=raw.match(/(?:διεύθυνση|διευθυνση|οδός|οδος|address|street)\s*[:.]?\s*([^;|,\n]{3,48}?)(?=\s*\d+(?:[.,]\d+)?\s*(?:τμ|τ\.μ|m²|%)|[;,|]|$)/i);
 let town=townIn(raw);
 let meta={};let right=rightOfRow(raw),type=table===2?'land':typeOfRow(raw);
 let val=area?areaNum(area[1],/[τμσ]/i.test(area[0]))*(area[0].toLowerCase().includes('στρ')?1000:1):null;
 if(share&&table){
  let before=raw.slice(0,share.index).trim(),last=before.split(/\s+/).pop();
  if(right==='unknown'&&rightCode[last])right=rightCode[last];
  let amounts=[...before.matchAll(/(?:^|\s)(\d[\d.]*[.,]\d{1,2})(?=\s|$)/g)].map(a=>areaNum(a[1],true)).filter(a=>a>0);
  if(!val&&amounts.length&&(table===1||amounts.length===1))val=amounts[0];
  const coded=before.match(/\b([1-9]|1[012]|4[1-7])\s+(?:\d{1,2}|[ΙΥΗΑ])\s+\d[\d.]*[.,]\d\d?\s/);
  if(type==='other'&&coded&&table===1)type=typeOfRow(coded[1]);
  const building=before.match(/(?:^|\s)([123])\s+(\d{1,2}|[ΙΥ])\s+(\d[\d.]*[.,]\d{1,2})(?:\s+\d[\d.]*[.,]\d{1,2})?\s+(\d{4})\s+[123]$/u);
  if(table===1&&building&&type===typeOfRow(building[1])&&val===areaNum(building[3],true))meta=marketInfo(type,building[4],building[2]);
  if(type==='other'&&table===1&&/(?:^|\s)4\s+\d[\d.]*[.,]\d\d?\s+[1-3]$/.test(before))type='plot'
 }
 let address=clean(ad?.[1]);
 if(!address&&town&&table){
  const words=raw.split(/\s+/),zip=words.findIndex((w,i)=>i>1&&/^\d{5}$/.test(w)),names=[town[0],town[1],...town[6].split('|')].map(norm);
  if(zip>1){
   let end=-1;
   for(let j=1;j<zip;j++)for(let n=1;n<=Math.min(zip-j,4);n++)if(names.includes(norm(words.slice(j,j+n).join(' '))))end=j+n;
   if(end>0&&end<zip&&words.slice(end,zip).some(w=>/\p{L}/u.test(w)))address=clean(words.slice(end,zip).join(' '));
  }
 }
 const pct=share?shareNum(share[1]):null;
 return {...(town?toPlace(town):{cc:'GR',place:''}),...meta,title:'',address,kaek:clean(k?.[1]),type,area:val,share:pct,right,raw:raw.slice(0,620)}
}
// Join complementary labelled lines without folding two property rows into one.
function blocks(s){
 const out=[];
 let buf=[],tags=new Set();
 const flush=()=>{if(buf.length)out.push(buf.join(' '));buf=[];tags.clear()};
 for(let line of s.split(/\r?\n|\r/)){
  line=line.trim();if(!line){flush();continue}
  const n=norm(line);
  if(/^(πινακασ|αφμ|α φ μ|ονοματεπωνυμο|σελιδα|συνολο)|^\d{10,12} /.test(n)){flush();out.push(line);continue}
  const labels=[['code',/^(καεκ|κ α ε κ|kaek|k a e k) /],['addr',/^(διευθυνση|οδοσ|address|street) /],['area',/^(επιφανεια|εμβαδον|area|size|κυριοι χωροι) /],['share',/^(ποσοστο|συνιδιοκτησια|share) /],['right',/^(ειδοσ δικαιω|δικαιωμα|right|ownership right)/],['town',/^(δημοσ|πολη|τοποθεσια|town|city) /],['type',/^(τυποσ|κατηγορια|type|property type) /]];
  const key=labels.find(([,r])=>r.test(n))?.[0],fields=[key].filter(Boolean);
  if(/(?:καεκ|κ α ε κ|kaek|k a e k) \d/.test(n))fields.push('code');
  if(/\d\s*(?:τ\.?\s*μ|m²|m2|sqm|στρ)/i.test(line))fields.push('area');
  if(/\d\s*%/.test(line))fields.push('share');
  if(typeOfRow(line)!=='other')fields.push('type');
  if(!key||fields.some(k=>tags.has(k))||buf.length>9)flush();
  buf.push(line);fields.forEach(k=>tags.add(k));
 }
 flush();return out
}
function parseText(s,initial=0){
 s=s.replace(/^\uFEFF/,'').trim();if(!s)return [];
 let tab=tableRows(s);if(tab.length)return tab;
 let table=initial,result=[],carry='';
 for(let line of blocks(s)){
  let n=norm(line);
  if(/πινακασ [12]/.test(n)){table=n.includes('πινακασ 2')?2:1;carry='';if(!/\d{9,}/.test(line))continue}
  if(/αριθμοσ δηλωσησ|α φ μ|ονοματεπωνυμο|ημερομηνια εκτυπωσησ|φορολογουμενου|σελιδα [0-9]|αφμ |συνολο/.test(n)&&!/\d[.,]\d\d/.test(line))continue;
  if(/ειδοσ δικαιωματοσ|ποσοστο συνιδιοκτησιασ/.test(n)&&!/\d/.test(line))continue;
  const signal=/\d+\s*(%|τ\.?\s*μ|m²|m2|sqm|στρ)|\d+[.,]\d{4,6}\b/i.test(line);
  const atak=/(?:^|\s)\d{10,12}(?=\s|$)/.test(line);
  if(!signal&&!atak&&typeOfRow(line)==='other'&&!/καεκ |κ α ε κ |kaek |k a e k |\d{12} \d+ \d+/.test(n)){carry=line.slice(-140);continue}
  let p=parseLine(line,table);
  if(!p.place&&carry&&signal&&townIn(carry))p=parseLine(carry+' '+line,table);
  if((p.place&&(p.type!=='other'||signal||atak||p.kaek))||(signal&&p.type!=='other')||p.kaek||(table&&atak&&n.length>18)||(table&&signal&&p.share!=null&&/\d+[.,]\d\d/.test(line)))result.push(p);
  carry='';
 }
 return result
}
function textLines(items){
 let bits=items.filter(x=>x.str.trim()).map(x=>({x:x.transform[4],y:x.transform[5],h:x.height||7,v:x.str.trim()})).sort((a,b)=>b.y-a.y||a.x-b.x);
 let lines=[];
 for(let t of bits){
  let row=lines.at(-1);
  if(!row||Math.abs(row.y-t.y)>Math.min(t.h*.45,3.8))lines.push(row={y:t.y,v:[]});
  row.v.push(t);
 }
 return lines.map(a=>a.v.sort((a,b)=>a.x-b.x).map(x=>x.v).join(' '));
}
function pdfRows(items,initial=0){
 const lines=textLines(items),s=lines.join('\n'),n=norm(s);
 if(!initial&&!/πινακασ [12]|περιουσιακησ καταστασησ|α τ ακ|ατακ|στοιχεια κτισματων|ε9/.test(n))return parseText(s);
 let table=initial||1,out=[],block=[];
 function flush(){
  const anchors=block.map((l,i)=>/(?:^|\s)\d{10,12}(?=\s|$)/.test(l)&&!/(παροχη|εκτυπωση|δηλωσησ|τηλεφωνο|αφμ|α φ μ)/.test(norm(l))&&!(i&&/^\d{12}(?:\s|$)/.test(l)&&/^\d{10,11}$/.test(block[i-1]))?i:-1).filter(i=>i>=0);
  if(!anchors.length){out.push(...parseText(block.join('\n'),table));block=[];return}
  for(let i=0;i<anchors.length;i++){
   let a=anchors[i],next=anchors[i+1]??block.length;
   let row=block.slice(a,Math.min(next,a+4)).filter((l,j)=>!j||!/(συνολο|σελιδα|σημειωσεισ|ειδοσ δικαιωματοσ|εκτυπωση)/.test(norm(l))).join(' ');
   if(!townIn(row)&&a&&!i&&townIn(block[a-1]))row=block[a-1]+' '+row;
   if(row.length>=17)out.push(parseLine(row,table));
  }
  block=[];
 }
 for(let l of lines){let k=norm(l);if(/πινακασ [12]/.test(k)){flush();table=k.includes('πινακασ 2')?2:1}else block.push(l)}
 flush();return out
}
const fullKey=p=>String(p.kaek||'').normalize('NFKC').toUpperCase().replace(/^[ΚK]\.?[ΑA]\.?[ΕE]\.?[ΚK]\.?\s*:?\s*/i,'').replace(/[.\s-]/g,'');
function unitKey(p){
 const raw=fullKey(p);
 return raw.replace(/^(\d{12})\/(\d{1,5})\/(\d{1,5})$/,(_,id,a,b)=>id+'/'+Number(a)+'/'+Number(b))
}
function sameParcelOrUnit(k1,k2){
 if(k1===k2)return !!k1;
 if(!k1||!k2)return false;
 return k1.split('/')[0]===k2.split('/')[0]&&(!k1.includes('/')||!k2.includes('/'))
}
function sameCandidates(p,records){
 const k=unitKey(p),ad=norm(p.address),title=norm(p.title);
 return records.filter(x=>k&&p.cc===x.cc&&sameParcelOrUnit(k,unitKey(x))||(!k||!x.kaek)&&placeKey(x)===placeKey(p)&&(ad&&norm(x.address)===ad||title&&norm(x.title)===title||p.area&&x.type===p.type&&p.area===x.area))
}
function validRights(rows){
 if(!rows.length||rows.some(r=>!r.person||r.share!=null&&!(Number.isFinite(r.share)&&r.share>0&&r.share<=100)))return 'invalid';
 if(new Set(rows.map(r=>r.person+'-'+r.right)).size!==rows.length)return 'repeat';
 let sum=k=>rows.filter(r=>r.right===k).reduce((a,r)=>a+(r.share||0),0);
 if(sum('full')+Math.max(sum('bare'),sum('use'))>100.00001)return 'over';
 return ''
}
function combine(old,rows){
 const keep=old.filter(a=>!rows.some(r=>r.person===a.person&&r.right===a.right));
 return [...keep,...rows.map(r=>{
  const prior=old.find(a=>a.person===r.person&&a.right===r.right);
  return prior&&r.share==null?prior:r
 })]
}

// A reimport can add missing data. Conflicting known information must be edited explicitly.
function mergeProblem(a,b){
 if(a.cc!==b.cc||fullKey(a)&&fullKey(b)&&unitKey(a)!==unitKey(b))return 'code';
 for(const r of b.rights){
  for(const prev of a.rights.filter(x=>x.person===r.person)){
   if(prev.right!==r.right&&[r.right,prev.right].includes('unknown'))return 'unclear';
   if(prev.right===r.right&&prev.share!=null&&r.share!=null&&Math.abs(prev.share-r.share)>.00001)return 'conflict'
  }
 }
 return validRights(combine(a.rights,b.rights))
}
function hasMultipleOwners(p){return new Set(p.rights.map(r=>r.person)).size>1}
function shareGap(p){return p.rights.some(r=>r.share==null||r.right==='unknown')}
