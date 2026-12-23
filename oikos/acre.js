'use strict';
// Local comparison with Acre's national ΜΑΜΑ extract. No property data in network requests.
// Optional local comparison settings never affect saved financial amounts.
const acreMarket=(()=>{
 const kinds=['apt','house','plot','shop'];
 const eligible=p=>p&&p.cc==='GR'&&kinds.includes(p.type)&&Number.isFinite(p.area)&&p.area>0;
 const inView=()=>db.records.filter(p=>eligible(p)&&(!wealthOwner||p.rights.some(r=>r.person===wealthOwner)));
 const caption=()=>T('Compare prices','Σύγκριση τιμών');
 const icon=()=>I('chart-no-axes-column',19);
 const idAttr=p=>'data-id="'+esc(p.id)+'"';
 const detail=p=>eligible(p)?btn('acre-detail',icon()+caption()+' · Acre','btn outline acreDetail',idAttr(p)):'';
 function home(){
  const rows=inView();
  if(!rows.length)return '';
  return btn('acre-home',icon()+'<span class="flex"><b>'+caption()+' · Acre</b><small>'+
   T('See declared transfers for similar properties in Greece.','Δείτε τιμές μεταβίβασης για παρόμοια ακίνητα στην Ελλάδα.')+'</small></span>'+I('chevron-right'),'acreHome');
 }
 let registry,loading;
 function load(){
  if(!loading)loading=fetch('map/acre-transfers.json?v=9',{credentials:'omit',referrerPolicy:'no-referrer'}).then(async response=>{
   if(!response.ok)throw Error('registry');
   const data=await response.json();
   if(data.version!==1||!data.adjustment?.models||data.kinds.join()!==kinds.join()||data.districts.length!==data.groups.length||
     data.groups.reduce((n,g)=>n+g.reduce((s,a)=>s+a.length,0),0)!==data.count||!data.count)throw Error('registry');
   registry=data;
   return data;
  }).catch(err=>{loading=null;throw err});
  return loading;
 }
 // Same matched(), quant() and minimum evidence rule as Acre lib/evidence.ts.
 // Data grouped by district & kind during export. Rows = [area, built, floor, EUR, YYYYMM].
 function compare(rows,area,built=null,floor=null){
  const months=new Set(),units=[];
  for(const [a,b,f,amount,month] of rows){
   if(!(a>=area*.8&&a<=area*1.2&&a>0&&amount>0&&Number.isFinite(amount)))continue;
   if(built!==null&&(b===null||Math.abs(b-built)>15))continue;
   if(floor!==null&&(f===null||Math.min(1,f)!==Math.min(1,floor)||Math.abs(f-floor)>2))continue;
   units.push(amount/a);months.add(month);
  }
  const n=units.length,dates=Array.from(months).sort();
  const stats={n,months:months.size,from:dates[0],to:dates.at(-1)};
  if(n<5||months.size<3)return stats;
  units.sort((a,b)=>a-b);
  function quant(p){
   const at=(n-1)*p,i=Math.floor(at);
   return units[i]+((units[i+1]??units[i])-units[i])*(at-i);
  }
  const q1=quant(.25),mid=quant(.5),q3=quant(.75);
  return {...stats,q1,mid,q3,wide:(q3-q1)/mid>.5};
 }
 // Never borrow a price from a different district. The local ±20% sample
 // must qualify on its own. Older and larger district samples reduce noise.
 function previous(rows,area,built=null,floor=null,model=registry?.adjustment){
  const nearby=compare(rows,area);
  if(!nearby.mid||!model||!(area>0))return nearby;
  const [A,B,F,Y]=model.models[(built===null?0:1)+(floor===null?0:2)];
  const end=Math.floor(model.through/100);
  const offset=(x,y,z,year)=>(A[Math.min(140,Math.max(20,Math.floor(x/10)*10))]||0)+
    (B[y==null?null:Math.max(1955,Math.min(2020,Math.floor(y/5)*5))]||0)+(F[z===null?null:Math.min(6,z)]||0)+(Y[Math.min(year,end)]||0);
  const reference=offset(area,built,floor,end),near=[],all=[];
  for(const [x,y,z,value,t] of rows){
   if(!(x>0&&Number.isFinite(value)&&value>0))continue;
   const rate=value/x*Math.exp(reference-offset(x,y,z,Math.floor(t/100)));
   all.push(rate);
   if(x>=.8*area&&x<=1.2*area)near.push(rate)
  }
  for(const a of [near,all])a.sort((x,y)=>x-y);
  const quant=(a,p)=>{
   const j=(a.length-1)*p,i=Math.floor(j);
   return a[i]+((a[i+1]??a[i])-a[i])*(j-i)
  };
  const blend=p=>quant(near,p)**.4*quant(all,p)**.6;
  const q1=blend(.25),mid=blend(.5),q3=blend(.75);
  return {...nearby,adjusted:true,total:all.length,q1,mid,q3,wide:(q3-q1)/mid>.5}
 }
 // This model adjusts the comparison only. Neither list prices, users'
 // estimates, buyer limits nor actual yields are features or changed by it.
 // Generated from the registry alone with tools/fit-valuation.py.
 const snapshot='1289dbcb4fe6c358d2499974e61f7e2d3b1d9703';
 const correction={"bias":0.049757486609056475,"trees":[[[3,0.24700189026690866,1,12],[0,-0.1431008436406733,2,5],[1,1.3250000000000002,3,4],[0.000637547],[-0.013297894],[1,-0.225,6,9],[3,0.011206880790671114,7,8],[0.002706749],[-0.007115792],[0,0.3937523321345924,10,11],[0.007496076],[-0.001872808],[3,0.37292382465642104,13,14],[-0.003921335],[-0.010495112]],[[3,0.24700189026690866,1,12],[0,-0.1431008436406733,2,5],[1,1.3250000000000002,3,4],[0.000586543],[-0.012234063],[1,-0.225,6,9],[3,0.011206880790671114,7,8],[0.002490209],[-0.006546528],[0,0.3937523321345924,10,11],[0.00689639],[-0.001722983],[0,0.6669739403738407,13,14],[-0.007526],[0.006701489]],[[3,0.366015578991687,1,14],[3,0.12853960024162436,2,13],[0,-0.1127954941453444,3,6],[1,1.3250000000000002,4,5],[0.000353733],[-0.011255338],[1,-0.225,7,10],[3,0.011206880790671114,8,9],[0.002835779],[-0.003994441],[1,1.525,11,12],[0.006597185],[-0.007619598],[-0.001824632],[-0.008940929]],[[3,0.366015578991687,1,14],[3,0.004951742936194048,2,11],[0,-0.1127954941453444,3,4],[-0.000218187],[1,-0.32499999999999996,5,8],[3,-0.1450163634028412,6,7],[0.000128232],[0.006701342],[0,0.4343764516025845,9,10],[0.007384611],[-0.00355247],[0,-0.4005770789867462,12,13],[0.003655366],[-0.001833547],[-0.008225654]],[[3,0.366015578991687,1,14],[1,1.525,2,13],[1,-0.225,3,6],[1,-0.275,4,5],[0.00059903],[-0.006185753],[0,0.4745763672288579,7,12],[0,-0.1764190111413408,8,9],[0.00064942],[3,0.1387321168649347,10,11],[0.006615791],[-0.001608092],[-0.004449526],[-0.005223344],[-0.007567602]],[[3,0.3188915773868688,1,14],[3,0.004951742936194048,2,13],[0,-0.1622836661317405,3,6],[1,0.32499999999999996,4,5],[0.000686233],[-0.006953927],[1,-0.32499999999999996,7,8],[0.000813444],[0,0.4343764516025845,9,12],[3,-0.5322652823303327,10,11],[0.012221987],[0.004572213],[-0.003018686],[-0.000589725],[-0.006592464]],[[3,0.366015578991687,1,14],[3,0.004951742936194048,2,11],[0,-0.2140187662766872,3,6],[0,-0.30326959579349455,4,5],[0.000482527],[-0.007991331],[1,-0.32499999999999996,7,8],[0.00110873],[1,1.275,9,10],[0.005898075],[-0.002838264],[0,-0.8675005677047231,12,13],[0.011781326],[-0.001206064],[-0.006434797]],[[3,0.24700189026690866,1,14],[1,1.525,2,13],[1,-0.225,3,4],[0.000201466],[0,-0.1764190111413408,5,10],[2,2.5,6,9],[3,-0.46321548495311005,7,8],[-0.004227242],[0.003718658],[-0.010749765],[0,0.36953851892161316,11,12],[0.005018249],[-0.001465023],[-0.007446935],[-0.004769716]],[[3,0.3252596344329679,1,10],[3,0.004951742936194048,2,7],[0,-0.1127954941453444,3,4],[-0.000180719],[0,0.1823215567939546,5,6],[0.004717101],[0.000590713],[0,-0.3471961999841886,8,9],[0.002722561],[-0.001554068],[3,0.6735712650505334,11,12],[-0.003322547],[3,0.9162588738088671,13,14],[-0.016066965],[0.001880589]],[[3,0.366015578991687,1,14],[0,0.6669739403738407,2,13],[0,0.36953851892161316,3,10],[1,-0.175,4,5],[9.7615e-05],[0,-0.15860503017663852,6,7],[-0.00012558],[3,-0.45221309687609956,8,9],[0.009993554],[0.001593736],[2,1.5,11,12],[-0.005159315],[0.006172561],[0.012715035],[-0.005272632]],[[3,0.5441098916353146,1,12],[1,1.525,2,11],[3,0.024943896788638842,3,8],[0,-0.1127954941453444,4,5],[8.5537e-05],[1,0.275,6,7],[0.002018653],[0.006607971],[1,0.175,9,10],[-0.002548394],[0.001553246],[-0.005124949],[1,0.025,13,14],[0.003243348],[-0.010328094]],[[3,0.5441098916353146,1,12],[1,1.525,2,11],[3,0.12853960024162436,3,6],[1,-0.225,4,5],[0.000276551],[0.002742645],[1,0.725,7,8],[-0.00326436],[0,-0.6647541060587275,9,10],[0.029719828],[0.000675717],[-0.004714954],[1,0.575,13,14],[0.000869778],[-0.010150832]],[[3,0.5441098916353146,1,12],[1,1.525,2,11],[3,0.004951742936194048,3,6],[0,-0.1127954941453444,4,5],[6.9611e-05],[0.002824524],[1,0.175,7,10],[0,-0.4148086282056306,8,9],[0.001798236],[-0.002918945],[0.001287921],[-0.004337757],[1,0.575,13,14],[0.000800196],[-0.009338766]],[[3,0.5614794449666891,1,12],[0,0.7282879298739551,2,11],[3,0.035255614717313755,3,8],[0,-0.1764190111413408,4,7],[1,0.32499999999999996,5,6],[0.000429622],[-0.005914053],[0.002074667],[0,-0.8835009090511642,9,10],[0.007156561],[-0.001385097],[0.014231644],[1,0.675,13,14],[0.002092453],[-0.009249001]],[[3,0.5614794449666891,1,12],[0,0.7282879298739551,2,11],[0,0.3770656335864664,3,10],[1,1.525,4,9],[1,-0.175,5,8],[3,0.19319928480093962,6,7],[0.000134728],[-0.005094339],[0.002077271],[-0.004802624],[-0.002998796],[0.013093112],[1,0.575,13,14],[0.001973913],[-0.008529852]],[[3,0.24700189026690866,1,8],[2,-1.5,2,5],[1,1.125,3,4],[-0.000359681],[-0.013362086],[3,-0.5322652823303327,6,7],[0.004782353],[0.000610731],[0,0.6669739403738407,9,14],[3,0.6735712650505334,10,11],[-0.001920981],[3,0.9162588738088671,12,13],[-0.012156811],[0.000239817],[0.006957648]],[[3,0.5441098916353146,1,14],[0,0.6669739403738407,2,13],[0,0.5266989729222809,3,10],[1,-0.175,4,7],[3,0.19319928480093962,5,6],[4.0511e-05],[-0.00460787],[2,2.5,8,9],[0.001749588],[-0.002295921],[1,-0.07500000000000001,11,12],[-0.003122089],[-0.007926728],[0.007342609],[-0.005079784]],[[3,0.6735712650505334,1,12],[0,0.7282879298739551,2,11],[1,1.525,3,10],[0,0.5266989729222809,4,7],[1,-0.175,5,6],[-0.000247319],[0.001558058],[1,-0.025,8,9],[-0.000405059],[-0.008089647],[-0.005470213],[0.009077891],[3,0.9162588738088671,13,14],[-0.010765509],[0.002154341]],[[3,0.39114360932498915,1,14],[0,0.6669739403738407,2,13],[0,0.3520174204796928,3,4],[0.000570871],[2,2.5,5,12],[3,-0.0771810348993811,6,11],[0,0.5132625873144742,7,10],[2,-0.5,8,9],[-0.003763956],[0.005330973],[-0.006463013],[-0.005910736],[0.004331689],[0.010674736],[-0.003299995]],[[3,0.6735712650505334,1,12],[0,0.7282879298739551,2,11],[3,0.004951742936194048,3,4],[0.000762143],[0,-0.4148086282056306,5,10],[1,1.225,6,9],[1,0.975,7,8],[0.001428011],[0.01693429],[-0.005691211],[-0.00141529],[0.007595377],[3,0.9162588738088671,13,14],[-0.009640269],[0.002245993]],[[3,0.6735712650505334,1,12],[1,1.525,2,3],[0.000313696],[0,-0.6286086594223742,4,5],[-0.014068731],[0,-0.004008021397538822,6,11],[0,-0.1431008436406733,7,10],[3,0.12853960024162436,8,9],[-0.010943012],[0.004673345],[0.007011418],[-0.006068012],[3,0.9162588738088671,13,14],[-0.008869048],[0.002066314]],[[3,0.035255614717313755,1,12],[0,-0.1127954941453444,2,5],[1,0.32499999999999996,3,4],[0.00014108],[-0.00372217],[0,0.20484379414277645,6,7],[0.002874087],[3,-0.7153391864627832,8,11],[1,-0.125,9,10],[-0.002469589],[0.009877781],[-0.001184912],[0,-0.8835009090511642,13,14],[0.006695014],[-0.001238136]],[[3,0.24700189026690866,1,14],[1,-0.225,2,9],[0,-0.6870325795600913,3,4],[0.005725603],[0,-0.6370193160885662,5,6],[-0.018178142],[2,2.5,7,8],[-0.000837185],[0.005458385],[0,-0.5682193871042833,10,11],[-0.003493299],[0,0.3937523321345924,12,13],[0.002155903],[-0.001821355],[-0.001627736]],[[0,0.7282879298739551,1,14],[3,0.24700189026690866,2,13],[0,0.20484379414277645,3,8],[0,-0.1127954941453444,4,5],[-0.000111653],[3,-0.45221309687609956,6,7],[0.004999399],[0.000915622],[1,0.375,9,10],[-0.002504265],[3,-0.45221309687609956,11,12],[0.008915087],[-0.000279581],[-0.00189692],[0.008212203]],[[1,1.525,1,6],[3,0.12853960024162436,2,3],[0.000570926],[0,-0.40546510810816444,4,5],[0.002051043],[-0.001503499],[0,-0.6286086594223742,7,8],[-0.018544014],[3,0.12853960024162436,9,12],[3,-0.0900369875796696,10,11],[0.000155694],[-0.011603898],[3,0.34907505559355645,13,14],[0.005767944],[-0.002036952]],[[0,0.7282879298739551,1,14],[3,0.24700189026690866,2,13],[1,-0.225,3,8],[0,-0.6870325795600913,4,5],[0.005197024],[0,-0.6370193160885662,6,7],[-0.016760633],[-0.000608235],[2,2.5,9,12],[0,-0.5682193871042833,10,11],[-0.00200326],[0.002045416],[-0.005547069],[-0.001421652],[0.007675507]],[[3,0.004951742936194048,1,14],[0,-0.1127954941453444,2,3],[-0.000438047],[1,-0.32499999999999996,4,7],[3,-0.15796534265646178,5,6],[-0.001439168],[0.004370201],[1,1.275,8,13],[0,0.41104948640206496,9,10],[0.003345202],[2,-0.5,11,12],[-0.006451341],[0.001591417],[-0.001525196],[-0.000586987]],[[3,0.5614794449666891,1,10],[1,-0.225,2,9],[1,-0.275,3,8],[1,-0.32499999999999996,4,7],[0,-0.6870325795600913,5,6],[0.004806192],[-0.000736415],[0.00560434],[-0.005850268],[0.000625066],[1,-0.175,11,12],[0.005973952],[0,-0.2744368457017603,13,14],[-0.009764481],[-0.002812221]],[[1,1.525,1,8],[1,1.4249999999999998,2,7],[3,0.20934610875252968,3,6],[2,-1.5,4,5],[-0.000837234],[0.000846204],[-0.001125133],[0.002575829],[0,-0.6286086594223742,9,10],[-0.016801726],[1,1.5750000000000002,11,12],[-0.002099046],[0,0.1800968617718435,13,14],[0.008513394],[-0.005207914]],[[0,0.6669739403738407,1,14],[0,0.5266989729222809,2,11],[3,0.6735712650505334,3,8],[2,-1.5,4,7],[1,1.125,5,6],[-0.000412639],[-0.009212953],[0.000453824],[3,0.9162588738088671,9,10],[-0.007932373],[0.002426918],[1,-0.025,12,13],[-0.001565387],[-0.006388349],[0.00508032]]]};
 function localCentre(rows,area,built,floor,model){
  if(!model||!Number.isInteger(built)||!Number.isInteger(floor)||!(area>=15&&area<=350)||
    built<1850||built>Math.floor(model.through/100)+1||floor< -1||floor>12)return null;
  const [A,B,F,Y]=model.models[3],end=Math.floor(model.through/100);
  const effect=(a,b,f,t)=>(A[Math.min(140,Math.max(20,Math.floor(a/10)*10))]||0)+
   (B[Math.max(1955,Math.min(2020,Math.floor(b/5)*5))]||0)+(F[Math.min(6,f)]||0)+(Y[Math.min(t,end)]||0);
  const ref=effect(area,built,floor,end),pts=[];
  let sum=0,square=0,fourth=0;
  for(const [a,b,f,e,t] of rows){
   if(!(a>0&&e>0)||!Number.isInteger(b)||!Number.isInteger(f)||!Number.isFinite(a+e+t))continue;
   const size=Math.log(a/area),df=floor-f,level=Math.min(1,floor)-Math.min(1,f);
   const dist=Math.abs(size)/.48+Math.abs(built-b)/10+Math.abs(df)/3+1.5*Math.abs(level);
   const age=.006*(Math.min(1980,built)-Math.min(1980,b))+.012*(Math.max(1980,built)-Math.max(1980,b));
   const smooth=.15*size+age+.05*df+.16*level;
   // Average the original five-year bins with a continuous age effect.
   const log=Math.log(e/a)+.5*(smooth+ref-effect(a,b,f,Math.floor(t/100)));
   const w=Math.exp(-.4*dist);
   pts.push({log,w});sum+=w;square+=w*w;fourth+=w*w*w*w
  }
  if(pts.length<5||!(fourth>0))return null;
  pts.sort((a,b)=>a.log-b.log);
  let loose=0,tight=0,m=null,n=null;
  for(const {log,w} of pts){
   loose+=w;tight+=w*w;
   if(m===null&&loose>=sum/2)m=log;
   if(n===null&&tight>=square/2)n=log;
   if(m!==null&&n!==null)return {log:(m+n)/2,effective:square*square/fourth};
  }
  return null
 }
 function adjusted(rows,area,built=null,floor=null,model=registry?.adjustment){
  const basic=previous(rows,area,built,floor,model);
  if(!basic.adjusted||model.through!==202512||model.count!==27443||
     registry&&registry.upstream?.revision!==snapshot)return basic;
  const centre=localCentre(rows,area,built,floor,model);
  if(!centre)return basic;
  const clip=(n,a,b)=>Math.max(a,Math.min(b,n));
  const inputs=[clip(Math.log(area/75),-1,1),clip((built-1980)/20,-1.5,2),
   clip(floor,0,6)-2,clip(centre.log,6.1,8.5)-7.3];
  let residual=correction.bias;
  for(const tree of correction.trees){
   let node=tree[0];
   while(node.length>1)node=tree[inputs[node[0]]<=node[1]?node[2]:node[3]];
   residual+=node[0]
  }
  const mid=Math.exp(centre.log+residual),ratio=mid/basic.mid;
  // Keep the entire earlier interval, even when the new centre differs.
  // Never raise the historical lower bound because the model is more optimistic.
  const q1=basic.q1*Math.min(1,ratio),q3=basic.q3*Math.max(1,ratio);
  return {...basic,local:true,mid,q1,q3,wide:basic.wide||(q3-q1)/mid>.5,
   disagreement:Math.abs(ratio-1)>.2,thin:centre.effective<5}
 }
 // An address only auto-selects a registry district on an exact, place-scoped alias.
 // Match the district name too so a re-indexed extract cannot silently shift districts.
 const aliases=[
  ['Athens|Αθήνα|Αθηναίων','ΑΘΗΝΑΙΩΝ',[
   ['ΚΟΛΩΝΑΚΙΟΥ','Kolonaki|Κολωνάκι'],['ΚΟΥΚΑΚΙΟΥ','Koukaki|Κουκάκι'],
   ['ΠΑΓΚΡΑΤΙΟΥ','Pangrati|Pagrati|Παγκράτι'],['ΚΥΨΕΛΗΣ','Kipseli|Kypseli|Κυψέλη'],
   ['ΝΕΟΥ ΚΟΣΜΟΥ','Neos Kosmos|Νέος Κόσμος'],['ΕΞΑΡΧΕΙΩΝ','Exarchia|Εξάρχεια'],
   ['ΘΗΣΕΙΟΥ','Thiseio|Θησείο'],['ΠΕΤΡΑΛΩΝΩΝ','Petralona|Πετράλωνα']]],
  ['Santorini|Σαντορίνη|Θήρα|Thira','ΘΗΡΑΣ',[
   ['ΒΟΘΩΝΟΣ','Vothonas|Βόθωνας'],['ΒΟΥΡΒΟΥΛΟΥ','Vourvoulos|Βουρβούλος'],
   ['ΕΜΠΟΡΕΙΟΥ','Emporio|Εμπορείο|Εμπορειό'],['ΕΠΙΣΚΟΠΗΣ ΓΩΝΙΑΣ - ΚΑΜΑΡΙΟΥ','Kamari|Καμάρι'],
   ['ΗΜΕΡΟΒΙΓΛΙΟΥ','Imerovigli|Ημεροβίγλι'],['ΚΑΡΤΕΡΑΔΟΥ','Karterados|Καρτεράδος'],
   ['ΜΕΣΑΡΙΑΣ','Mesaria|Messaria|Μεσαριά|Μεσσαριά'],['ΠΥΡΓΟΥ ΚΑΛΛΙΣΤΗΣ','Pyrgos|Pirgos|Πύργος|Πύργος Καλλίστης'],
   ['ΘΗΡΑΣ (ΦΗΡΩΝ)','Fira|Φηρά'],['ΜΕΣΑΡΙΑΣ - ΜΟΝΟΛΙΘΟΥ','Monolithos|Μονόλιθος'],
   ['ΑΚΡΩΤΗΡΙΟΥ','Akrotiri|Ακρωτήρι'],['ΕΞΩ ΓΩΝΙΑΣ','Exo Gonia|Έξω Γωνιά']]],
  ['Santorini|Σαντορίνη|Θήρα|Thira','ΟΙΑΣ',[['ΟΙΑΣ','Oia|Ia|Οία'],['ΦΟΙΝΙΚΙΑΣ','Finikia|Φοινικιά']]],
  ['Athens|Αθήνα|Αθηναίων','ΚΗΦΙΣΙΑΣ',[['ΚΗΦΙΣΙΑΣ','Kifisia|Kifissia|Κηφισιά']]],
  ['Thessaloniki|Θεσσαλονίκη','ΚΑΛΑΜΑΡΙΑΣ',[['ΚΑΛΑΜΑΡΙΑΣ','Kalamaria|Καλαμαριά']]]
 ];
 const keys=s=>s.split('|').map(norm);
 let searchCache;
 function searchIndex(){
  if(searchCache)return searchCache;
  const items=registry.districts.map(([region,town,name],i)=>{
   const labels=[name,town,region].filter((v,j,arr)=>!arr.slice(0,j).some(w=>w.includes(v)));
   const aka=aliases.filter(a=>a[1]===town);
   const more=aka.flatMap(([places,,pairs])=>[...keys(places),...pairs
    .filter(([suffix])=>name===suffix||name===town+' - '+suffix).flatMap(([,a])=>keys(a))]);
   return {id:i,label:labels.join(' · '),text:norm([name,town,region,...more].join(' ')),town,name};
  });
  // Reuse Oikos town aliases for exact Greek place names, including English input.
  if(typeof quick!=='undefined'){
   const names=new Map();
   for(const {a,keys} of quick)if(a[2]==='GR')for(const k of keys)if(k)names.set(k,keys.join(' '));
   for(const item of items)item.text+=' '+(names.get(norm(item.town))||'');
  }
  searchCache=items;
  return items;
 }
 function exact(p){
  if(p.market?.district){
   const key=JSON.stringify(p.market.district);
   const id=registry.districts.findIndex(d=>JSON.stringify(d)===key);
   if(id>=0)return searchIndex()[id]
  }
  const places=[norm(p.place),norm(p.el)],address=norm(p.address);
  if(!address)return;
  for(const [where,town,pairs] of aliases){
   if(!keys(where).some(k=>places.includes(k)))continue;
   for(const [suffix,aka] of pairs)if(keys(aka).includes(address)){
    const hits=searchIndex().filter(d=>d.town===town&&(d.name===suffix||d.name===town+' - '+suffix));
    if(hits.length===1)return hits[0];
   }
  }
 }
 const title=()=>caption()+' · Acre';
 const info=p=>'<div class="acreTitle"><b>'+assetTitle(p)+'</b><small>'+esc(typeName(p.type))+' · '+assetSubtitle(p)+'</small></div>';
 const back=(a,t,p)=>btn(a,I('chevron-left',16)+t,'btn outline',p?idAttr(p):'');
 const date=s=>new Date(s+'T12:00:00').toLocaleDateString(lang==='el'?'el-GR':'en-GB');
 function source(){
  return '<details class="acreSource"><summary>'+T('Source & calculation','Πηγή και υπολογισμός')+'</summary><p>'+
   T('Acre uses declared transfer amounts, excluding listing prices. It groups full-ownership transfers by district, type and area (±20%). Similar plot records are counted once.',
   'Το Acre συγκρίνει δηλωμένα τιμήματα μεταβίβασης πλήρους κυριότητας, χωρίς τιμές αγγελιών. Ίδια περιοχή και κατηγορία, εμβαδόν ±20%. Παρόμοιες εγγραφές οικοπέδων μετρούν μία φορά.')+'</p><p>'+
   T('For apartments the starting point blends similar sizes (40%) and the wider district (60%). With both year and floor, a second comparison gives more weight to flats of similar size, age and floor. Its correction was trained on 2025 sales compared with 2024. The listing price never enters the model.',
    'Στα διαμερίσματα η αρχική σύγκριση συνδυάζει παρόμοια εμβαδά (40%) και όλη την ίδια περιοχή (60%). Αν γνωρίζουμε έτος και όροφο, η δεύτερη σύγκριση δίνει μεγαλύτερο βάρος σε παρόμοια επιφάνεια, ηλικία και όροφο. Η διόρθωση βασίζεται σε πωλήσεις του 2025 σε σχέση με το 2024. Η τιμή της αγγελίας δεν επηρεάζει το μοντέλο.')+'</p><p>'+
   T('The range starts with the middle half of adjusted prices. When the second comparison applies, we widen it to include both results. Condition, view and building rights can change the price substantially.',
    'Η αφετηρία είναι το μεσαίο 50% των συγκρίσιμων τιμών. Όταν υπάρχει δεύτερη σύγκριση, διευρύνουμε το εύρος για να καλύπτει και τις δύο. Η κατάσταση, η θέα και οι όροι δόμησης μπορούν να αλλάξουν σημαντικά την τιμή.')+'</p><p>'+
   (registry.upstream?.revision===snapshot&&registry.adjustment?.through===202512&&registry.adjustment?.count===27443?T(
   'Of 9,617 apartment sales in 2026, 8,146 had enough prior sales for a comparison using just the 2024–25 history. The median absolute percentage error fell from 27.4% to 26.4%. Overestimates above 30% rose from 1,995 to 2,119. Mean absolute error rose from €58,949 to €59,265. The price screen is calculated separately.',
   'Από 9.617 μεταβιβάσεις διαμερισμάτων του 2026, οι 8.146 είχαν αρκετά συγκριτικά στοιχεία από το 2024–25. Η διάμεση απόλυτη ποσοστιαία απόκλιση μειώθηκε από 27,4% σε 26,4%. Οι υπερεκτιμήσεις άνω του 30% αυξήθηκαν από 1.995 σε 2.119. Το μέσο απόλυτο σφάλμα αυξήθηκε από 58.949 € σε 59.265 €. Το όριο αναζήτησης υπολογίζεται χωριστά.')+'</p><p>':'')+
   T('Filtered by Acre and grouped by Oikos.','Επιλογή από το Acre και ομαδοποίηση από το Oikos.')+' '+date(registry.minDate)+' – '+date(registry.maxDate)+' · '+
   '<a href="https://webapps.gsis.gr/dsae2/trxregistry/faces/pages/mainmenu/edit.xhtml" target="_blank" rel="noopener noreferrer">'+T('Greek Ministry of Finance · GSIS ΜΑΜΑ','Υπουργείο Εθνικής Οικονομίας και Οικονομικών · ΜΑΜΑ')+'</a> · '+
   '<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></p></details>';
 }
 function selectProperty(){
  const rows=inView();
  if(rows.length===1)return open(rows[0],false);
  modal(title(),'<p>'+T('Choose a property with a known area in Greece.','Επιλέξτε ακίνητο στην Ελλάδα με γνωστό εμβαδόν.')+'</p>'+
   rows.map(p=>btn('acre-pick',info(p)+I('chevron-right',17),'acreOption',idAttr(p))).join(''),'','acreDialog');
 }
 function selectDistrict(p,fromDetail){
  const items=searchIndex(),place=norm(p.el||p.place),placeEN=norm(p.place);
  const own=items.filter(d=>[place,placeEN].some(s=>s&&d.text.includes(s)));
  const footer=fromDetail?back('detail',T('Property','Ακίνητο'),p):back('acre-list',T('Properties','Ακίνητα'));
  modal(title(),info(p)+'<label class="acreField">'+T('Choose the registry district','Επιλέξτε περιοχή μητρώου')+
    '<input type="search" autocomplete="off" id="acreSearch" placeholder="'+T('Search by district or municipality','Αναζήτηση περιοχής ή δήμου')+'"></label>'+
    '<div id="acreAreas"></div>'+source(),footer,'acreDialog');
  let limit=15;
  function refresh(){
   const query=norm($('acreSearch').value);
   const results=query?items.filter(d=>query.split(' ').every(s=>d.text.includes(s))):own;
   $('acreAreas').innerHTML=results.slice(0,limit).map(d=>btn('acre-district',esc(d.label)+I('chevron-right',17),'acreOption',
    idAttr(p)+' data-index="'+d.id+'" data-origin="'+(fromDetail?'detail':'list')+'"')).join('')+
    (results.length>limit?btn('acre-more',T('Show more','Περισσότερες περιοχές'),'btn outline'):'')+
    (!results.length?'<p>'+T('Try the first few Greek letters of the district. If it is missing, there are no comparable transfers here.',
     'Δοκιμάστε τα πρώτα γράμματα της περιοχής. Αν δεν υπάρχει στο μητρώο, δεν έχουμε συγκρίσιμες μεταβιβάσεις.')+'</p>':'');
   const more=$('acreAreas').querySelector('[data-a="acre-more"]');
   if(more)more.onclick=()=>{limit+=30;refresh()};
  }
  $('acreSearch').oninput=()=>{limit=15;refresh()};
  refresh();
 }
 const month=m=>String(m).slice(-2)+'/'+String(m).slice(0,4);
 function outcome(p,d,built,floor){
  const rows=registry.groups[d.id][kinds.indexOf(p.type)];
  const s=p.type==='apt'?adjusted(rows,p.area,built,floor):compare(rows,p.area,built,floor);
  const old=Date.now()-Date.parse(registry.maxDate)>180*86400000||s.to&&Date.now()-Date.UTC(Math.floor(s.to/100),s.to%100,0)>365*86400000;
  const limited=old||s.wide||s.disagreement||s.thin||s.n<8||p.type!=='apt'||built===null||floor===null;
  const range=()=>{
   const step=s.mid*p.area>=20000?1000:100;
   const lo=Math.floor(s.q1*p.area/step)*step,hi=Math.ceil(s.q3*p.area/step)*step;
   return '<span>'+euro(lo)+'</span> – <span>'+euro(hi)+'</span>';
  };
  const quality=!s.mid?T('Too few comparisons','Ανεπαρκή στοιχεία'):old?T('Older data · Low confidence','Παλαιά στοιχεία · Χαμηλή αξιοπιστία'):
   s.disagreement?T('Methods differ by over 20% · Low confidence','Απόκλιση μεθόδων άνω του 20% · Χαμηλή αξιοπιστία'):
   s.thin?T('A few transfers have high weight · Low confidence','Λίγες μεταβιβάσεις με μεγάλο βάρος · Χαμηλή αξιοπιστία'):
   s.wide?T('Wide spread · Low confidence','Μεγάλη απόκλιση · Χαμηλή αξιοπιστία'):
   limited?T('Limited confidence','Περιορισμένη αξιοπιστία'):T('Moderate confidence','Μέτρια αξιοπιστία');
  const note=s.local?T('Indicative range for the whole apartment. Check condition and view before relying on it.',
   'Ενδεικτικό εύρος για όλο το διαμέρισμα. Ελέγξτε την κατάσταση και τη θέα πριν το χρησιμοποιήσετε.'):s.adjusted?T('Indicative range for the whole apartment. Condition and view can change the price substantially.','Ενδεικτικό εύρος για όλο το διαμέρισμα. Η κατάσταση και η θέα μπορεί να αλλάξουν σημαντικά την τιμή.'):s.mid?T('Middle 50% of historical prices for the whole property. This is not an appraisal.','Μεσαίο 50% παλαιότερων τιμών για ολόκληρο το ακίνητο. Δεν αποτελεί εκτίμηση αξίας.'):
   T('No estimate. At least 5 similar transfers across 3 distinct months are needed.','Δεν δίνεται εκτίμηση. Χρειάζονται τουλάχιστον 5 παρόμοιες μεταβιβάσεις σε 3 διαφορετικούς μήνες.');
  return '<section class="acreResult"><b>'+quality+'</b>'+
   (s.mid?'<strong>'+range()+'</strong>':'')+'<p>'+note+'</p>'+
   '<div>'+T('Comparable transfers','Συγκρίσιμες μεταβιβάσεις')+' · <b>'+s.n+'</b>'+
   (s.n?' · '+month(s.from)+(s.from===s.to?'':' – '+month(s.to)):'')+'</div>'+
   (s.mid&&!s.wide&&!s.disagreement&&!s.thin?'<div>'+(s.local?T('Central estimate per m²','Κεντρική εκτίμηση ανά τ.μ.'):s.adjusted?T('Adjusted median per m²','Προσαρμοσμένη διάμεση τιμή ανά τ.μ.'):T('Median per m²','Διάμεση τιμή ανά τ.μ.'))+' · '+euro(Math.round(s.mid))+'</div>':'')+
   (s.adjusted?'<div>'+T('District total','Σύνολο περιοχής')+' · '+fmt(s.total)+'</div>':'')+
   '</section>'+comparisonEvidence(rows,p,s,built,floor)+'<small>'+T('Registry through ','Μητρώο έως ')+date(registry.maxDate)+' · '+
   T('Saved values stay unchanged.','Οι αποθηκευμένες αξίες δεν αλλάζουν.')+'</small>';
 }
 function comparisonEvidence(rows,p,s,built,floor){
  if(!s.mid)return '';
  const sales=rows.filter(([a,b,f,e])=>a>=p.area*.8&&a<=p.area*1.2&&e>0&&(s.adjusted||
   (built===null||b!==null&&Math.abs(b-built)<=15)&&(floor===null||f!==null&&Math.min(1,f)===Math.min(1,floor)&&Math.abs(f-floor)<=2)));
  sales.sort((a,b)=>b[4]-a[4]||Math.abs(a[0]-p.area)-Math.abs(b[0]-p.area));
  return '<details class="acreProof"><summary>'+T('Recent transfers','Πρόσφατες μεταβιβάσεις')+' · '+Math.min(5,sales.length)+'</summary>'+
    '<small>'+T('Declared prices for similar sizes, before adjustments.','Δηλωμένες τιμές για παρόμοια εμβαδά, πριν από προσαρμογές.')+'</small>'+
    sales.slice(0,5).map(([a,b,f,e,m])=>'<p><b>'+fmt(a)+' '+T('m²','τ.μ.')+' · '+euro(e)+'</b><small>'+[month(m),b?T('Built ','Κατασκευή ')+b:'',f!=null&&p.type==='apt'?floorName(f):''].filter(Boolean).join(' · ')+'</small></p>').join('')+'</details>'
 }
 function show(p,d,fromDetail){
  const built=p.market?.built??null,level=p.market?.floor??null;
  const details=(year,floor)=>year!==null||floor!==null?'<small>'+[year&&T('Built ','Κατασκευή ')+year,floor!==null&&floorName(floor)].filter(Boolean).map(esc).join(' · ')+'</small>':'';
  const saveButton=typeof portfolio!=='undefined'&&!demo&&db===portfolio?'<label class="acreRemember"><input type="checkbox" id="acreRemember" checked>'+T('Remember on this device','Να αποθηκευτούν εδώ')+'</label>':'';

  const filters='<details class="acreFilters"><summary>'+(p.type==='apt'?T('Year built & floor','Έτος κατασκευής και όροφος'):p.type==='plot'?T('Remember district','Αποθήκευση περιοχής'):T('Refine the comparison','Φίλτρα σύγκρισης'))+'</summary>'+(p.type==='plot'?'':
    '<label class="acreField">'+(p.type==='apt'?T('Year built','Έτος κατασκευής'):T('Year built (±15 years)','Έτος κατασκευής (±15 έτη)'))+'<input id="acreBuilt" inputmode="numeric" maxlength="4" placeholder="'+T('Optional','Προαιρετικό')+'"></label>'+
    (p.type==='house'?'':'<label class="acreField">'+(p.type==='apt'?T('Floor','Όροφος'):T('Floor (within 2 floors)','Όροφος (±2 όροφοι)'))+
    '<select id="acreFloor"><option value="">'+T('Any','Όλοι')+'</option><option value="-1">'+T('Basement','Υπόγειο')+'</option><option value="0">'+T('Ground floor','Ισόγειο')+'</option>'+
    Array.from({length:30},(_,i)=>'<option>'+(i+1)+'</option>').join('')+'</select></label>'))+saveButton+
    '<div class="error" id="acreError" role="alert"></div>'+btn('acre-filter',T('Update comparison','Ενημέρωση σύγκρισης'),'btn outline')+'</details>';
  const footer=fromDetail?back('detail',T('Property','Ακίνητο'),p):back('acre-list',T('Properties','Ακίνητα'));
  modal(title(),info(p)+btn('acre-change','<span>'+esc(d.label)+'</span>'+I('chevron-down',17),'acreOption',
    idAttr(p)+' data-origin="'+(fromDetail?'detail':'list')+'"')+
    '<div role="status" id="acreOutcome">'+outcome(p,d,built,level)+details(built,level)+'</div>'+filters+source(),footer,'acreDialog');
  if(filters){
   if(built!==null&&$('acreBuilt'))$('acreBuilt').value=String(built);
   if(level!==null&&$('acreFloor'))$('acreFloor').value=String(level);
   $('modal').querySelector('[data-a="acre-filter"]').onclick=()=>{
    const raw=$('acreBuilt')?.value?.trim()||'',floor=$('acreFloor')?.value||'';
    if(raw&&(!/^\d{4}$/.test(raw)||+raw<1750||+raw>new Date().getFullYear())){
     $('acreError').textContent=T('Check the year built.','Ελέγξτε το έτος κατασκευής.');return;
    }
    $('acreError').textContent='';
    const year=raw?+raw:null,level=floor?+floor:null;
    if($('acreRemember')?.checked){
     if(!db.records.includes(p))return warn(T('Reopen the property.','Ανοίξτε ξανά το ακίνητο.'));
     const next=structuredClone(db),record=next.records.find(r=>r.id===p.id);
     record.market={built:year,floor:level,district:[...registry.districts[d.id]]};
     if(!sameData(record.market,p.market)){
      if(!commit(next,false,'sync'))return;
      p=record;render()
     }
    }
    $('acreOutcome').innerHTML=outcome(p,d,year,level)+details(year,level);
    $('modal').querySelector('.acreFilters').open=false;
    $('modal').querySelector('.body').scrollTop=0;
   };
  }
 }
 async function open(p,fromDetail){
  if(!eligible(p))return;
  modal(title(),'<p id="acreWait" role="status">'+T('Loading local comparisons…','Φόρτωση τιμών μεταβίβασης…')+'</p>','','acreDialog');
  const marker=$('acreWait');
  try{await load()}catch{
   if(marker.isConnected)marker.innerHTML=T('Could not load comparison data.','Δεν φορτώθηκαν οι τιμές μεταβίβασης.')+' '+
     btn(fromDetail?'acre-detail':'acre-pick',T('Try again','Δοκιμή ξανά'),'btn outline',idAttr(p));
   return;
  }
  if(!marker.isConnected||!$('modal').open)return;
  if(!db.records.includes(p)){
   marker.textContent=T('The portfolio changed. Reopen this property for a fresh comparison.','Τα στοιχεία άλλαξαν. Ανοίξτε ξανά το ακίνητο για νέα σύγκριση.');
   return;
  }
  const district=exact(p);
  return district?show(p,district,fromDetail):selectDistrict(p,fromDetail);
 }
 function action(a,b){
  if(a==='acre-list'&&inView().length<=1)return dismiss();
  if(a==='acre-home'||a==='acre-list')return selectProperty();
  const p=db.records.find(x=>x.id===b.dataset.id);
  if(!eligible(p))return;
  if(a==='acre-detail'||a==='acre-pick')return open(p,a==='acre-detail');
  if(a==='acre-change')return selectDistrict(p,b.dataset.origin==='detail');
  if(a==='acre-district'){
   const district=searchIndex()[Number(b.dataset.index)];
   if(district)show(p,district,b.dataset.origin==='detail');
  }
 }
 return {home,detail,action,compare,previous,localCentre,adjusted,load,exact,outcome,searchIndex,source};
})();
Object.assign(globalThis,{acreHome:acreMarket.home,acreDetail:acreMarket.detail,acreAction:acreMarket.action});
