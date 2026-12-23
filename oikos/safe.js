'use strict';
// A protected backup authenticates the manifest and all encrypted attachments.
// Working records remain local browser data. The vault password is never persisted.
const utf=new TextEncoder(),readUtf=new TextDecoder('utf-8',{fatal:true});
const safeTag=utf.encode('OIKOS04\n'), maxFile=12*1024*1024, maxVault=48*1024*1024;
const fileCount=d=>d.records.reduce((n,r)=>n+(r.docs?.length||0),0);
const fileList=d=>d.records.flatMap(p=>(p.docs||[]).map(id=>({id,owner:p.id})));
const bytesToHex=u=>Array.from(u,n=>n.toString(16).padStart(2,'0')).join('');
function hexBytes(s){if(!/^(?:[a-f0-9]{2})+$/.test(s))throw Error('format');return Uint8Array.from(s.match(/../g),x=>parseInt(x,16))}
function joinBytes(...arrays){
 const result=new Uint8Array(arrays.reduce((n,x)=>n+x.length,0));
 let start=0;for(const x of arrays){result.set(x,start);start+=x.length}return result
}
function manifest(data,body=[]){
 const json=utf.encode(JSON.stringify(data)),pre=new Uint8Array(4);new DataView(pre.buffer).setUint32(0,json.length);
 return joinBytes(pre,json,...body)
}
function splitManifest(bytes,max=7000000){
 if(bytes.length<4)throw Error('format');
 const n=new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0);
 if(!n||n>max||n>bytes.length-4)throw Error('size');
 return [JSON.parse(readUtf.decode(bytes.subarray(4,n+4))),bytes.subarray(n+4)]
}
async function deriveSafe(password,salt){
 const base=await crypto.subtle.importKey('raw',utf.encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function seal(k,data,scope){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const buffer=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf.encode(scope)},k,data);
 return joinBytes(iv,new Uint8Array(buffer))
}
async function unseal(k,data,scope){
 if(data.length<28)throw Error('truncated');
 return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12),additionalData:utf.encode(scope)},k,data.subarray(12)))
}
async function createSafe(password){
 const salt=crypto.getRandomValues(new Uint8Array(16)),k=await deriveSafe(password,salt);
 const info={salt:bytesToHex(salt),check:bytesToHex(await seal(k,utf.encode('Oikos'),'vault-check/v1')),bucket:uuid()};
 return {info,k}
}
async function openSafe(password,info){
 const k=await deriveSafe(password,hexBytes(info.salt));
 if(readUtf.decode(await unseal(k,hexBytes(info.check),'vault-check/v1'))!=='Oikos')throw Error('password');
 return k
}
function fileKind(bytes){
 const signature=bytesToHex(bytes.subarray(0,8));
 if(signature.startsWith('255044462d'))return 'pdf';
 if(signature.startsWith('ffd8ff'))return 'jpg';
 if(signature==='89504e470d0a1a0a')return 'png';
 throw Error('format')
}
function safeName(name,ext){
 const base=String(name).replace(/\.[^.]+$/,'').replace(/[^\p{L}\d _()\-]/gu,'_').trim().slice(0,100);
 return (base||'Document')+'.'+ext
}
async function encodeDoc(k,id,owner,name,bytes){
 const ext=fileKind(bytes);if(bytes.length>maxFile)throw Error('size');
 return seal(k,manifest({name:safeName(name,ext)},[bytes]),'attachment/v1/'+owner+'/'+id)
}
async function decodeDoc(k,id,owner,encrypted){
 const data=await unseal(k,encrypted,'attachment/v1/'+owner+'/'+id),[info,bytes]=splitManifest(data,1024);
 const ext=fileKind(bytes);if(bytes.length>maxFile)throw Error('size');
 return {name:safeName(info.name,ext),bytes,type:ext==='pdf'?'application/pdf':ext==='png'?'image/png':'image/jpeg'}
}
function keepFields(obj,names){return Object.fromEntries(names.filter(k=>Object.hasOwn(obj,k)).map(k=>[k,obj[k]]))}
function transferData(d,withOrganizer=false){
 return {version:1,people:d.people.map(o=>keepFields(o,['id','name'])),records:d.records.map(p=>({...keepFields(p,['id','place','el','cc','lat','lng','approx','title','address','kaek','type','area']),autoParcel:false,...(withOrganizer&&Object.hasOwn(p,'organizer')?{organizer:structuredClone(p.organizer)}:{}),rights:p.rights.map(r=>keepFields(r,['person','right','share']))}))}
}
function validPortfolio(data,withPrivate=false){
 function ensure(test){if(!test)throw Error('format')}
 const validId=k=>typeof k==='string'&&/^[\w-]{1,60}$/.test(k);
 const string=x=>typeof x==='string'&&x.length<=512;
 ensure(Array.isArray(data.records)&&Array.isArray(data.people)&&data.version===(withPrivate?4:1));
 const ids=new Set(),records=new Set(),files=new Set();
 const next=fresh();
 for(const m of data.people){
  ensure(validId(m.id)&&m.id!=='new'&&!ids.has(m.id)&&string(m.name)&&norm(m.name));
  ids.add(m.id);next.people.push({id:m.id,name:m.name})
 }
 if(withPrivate&&data.vault){
  const v=data.vault;
  ensure(/^[a-f0-9]{32}$/.test(v.salt)&&/^[a-f0-9]{66}$/.test(v.check));
  next.vault={salt:v.salt,check:v.check,bucket:uuid()}
 }
 for(const x of data.records){
  ensure(validId(x.id)&&x.id!=='new'&&!records.has(x.id)&&Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&coords(x.lat,x.lng)&&typeof x.approx==='boolean'&&
   ['place','el','cc','title','address','kaek'].every(k=>string(x[k]))&&x.place.trim()&&/^[A-Z]{2}$/.test(x.cc)&&Object.hasOwn(types,x.type)&&
   (x.area===null||Number.isFinite(x.area)&&x.area>0)&&Array.isArray(x.rights)&&!validRights(x.rights)&&x.rights.every(r=>ids.has(r.person)&&typeof r.right==='string'&&Object.hasOwn(rights,r.right)&&(r.share===null||Number.isFinite(r.share))));
  records.add(x.id);
  if(Object.hasOwn(x,'organizer'))ensure(organizerValid(x.organizer));
  const p=transferData({people:[],records:[x]},true).records[0];
  if(withPrivate&&x.nomosio!=null){ensure(nmValid(x.nomosio,p));p.nomosio=structuredClone(x.nomosio)}
  if(withPrivate&&x.market!=null){
   const {built,floor,district}=x.market;
   ensure(typeof x.market==='object'&&!Array.isArray(x.market)&&Object.keys(x.market).every(k=>['built','floor','district'].includes(k)));
   ensure(built===null||Number.isInteger(built)&&built>=1750&&built<=2199);
   ensure(floor===null||Number.isInteger(floor)&&floor>=-1&&floor<=30);
   ensure(district===undefined||Array.isArray(district)&&district.length===3&&district.every(string));
   p.market=structuredClone(x.market)
  }
  if(withPrivate&&x.ledger!=null){ensure(ledgerValid(x.ledger));p.ledger=structuredClone(x.ledger)}
  if(withPrivate&&x.money){ensure(goodMoney(x.money));p.money=keepFields(x.money,[...amountFields,'date'])}
  if(withPrivate&&x.docs!=null)ensure(Array.isArray(x.docs));
  if(withPrivate&&x.docs?.length){
   ensure(next.vault&&Array.isArray(x.docs));
   for(const id of x.docs){ensure(validId(id)&&!files.has(id));files.add(id)}
   p.docs=[...x.docs]
  }
  if(withPrivate&&x.purchase!=null)p.purchase=structuredClone(nmBuy.validate(x.purchase,nmDate()));
  next.records.push(p)
 }
 if(withPrivate){
  if(data.purchases!=null)next.purchases=structuredClone(nmBuy.validList(data.purchases,nmDate()));
  nmBuy.validList([...(next.purchases||[]),...next.records.flatMap(p=>p.purchase?[p.purchase]:[])],nmDate())
 }
 return next
}
// Validate before rendering. Keep the existing file bucket and the user's
// saved lookup preference only on this device. Restores always start offline.
function loadLocalPortfolio(raw){
 if(raw===null)return fresh();
 const d=JSON.parse(raw);
 const data=validPortfolio({...d,version:4},true);
 if(data.vault){
  if(typeof d.vault.bucket!=='string'||!/^[\w-]{1,60}$/.test(d.vault.bucket))throw Error('storage');
  data.vault.bucket=d.vault.bucket
 }
 data.records.forEach((p,i)=>{p.autoParcel=d.records[i].autoParcel===true});
 return data
}
async function archivePortfolio(data,secret,getFile){
 const key=secret.k,files=[],sizes=[];let total=0;
 for(const {id,owner} of fileList(data)){
  const stored=await getFile(id);
  await decodeDoc(key,id,owner,stored);
  total+=stored.length;if(total>maxVault)throw Error('size');
  files.push(stored);sizes.push(stored.length)
 }
 const meta={version:4,purchases:data.purchases||[],records:data.records,people:data.people,vault:data.vault||null,sizes};
 validPortfolio(meta,true);
 const encrypted=await seal(key,manifest(meta,files),'OIKOS04');
 return joinBytes(safeTag,hexBytes(secret.info.salt),encrypted)
}
async function readArchive(bytes,password){
 if(bytes.length>maxVault+7600000||bytes.length<52||!safeTag.every((b,i)=>bytes[i]===b))throw Error('format');
 const salt=bytes.slice(8,24),k=await deriveSafe(password,salt);
 const [meta,content]=splitManifest(await unseal(k,bytes.subarray(24),'OIKOS04'));
 const data=validPortfolio(meta,true),listed=fileList(data),files=new Map();
 if(data.vault&&(data.vault.salt!==bytesToHex(salt)||readUtf.decode(await unseal(k,hexBytes(data.vault.check),'vault-check/v1'))!=='Oikos'))throw Error('vault');
 if(!Array.isArray(meta.sizes)||meta.sizes.length!==listed.length||content.length>maxVault)throw Error('size');
 let at=0;
 for(const [i,{id,owner}] of listed.entries()){
  const n=meta.sizes[i];if(!Number.isInteger(n)||n<28||n>maxFile+1200||n+at>content.length)throw Error('size');
  const bytes=content.slice(at,at+n);at+=n;
  await decodeDoc(k,id,owner,bytes);files.set(id,bytes)
 }
 if(at!==content.length)throw Error('size');
 return {data,files}
}
let storageHandle=null;
function fileStore(){
 if(storageHandle)return storageHandle;
 storageHandle=new Promise((ok,fail)=>{
  const req=indexedDB.open('oikos-files-1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('attachments');
  req.onsuccess=()=>{req.result.onversionchange=()=>{req.result.close();storageHandle=null};ok(req.result)};
  req.onerror=req.onblocked=()=>{storageHandle=null;fail(Error('storage'))}
 });
 return storageHandle
}
async function documentIO(mode,run){
 const db=await fileStore();
 return new Promise((ok,fail)=>{
  const tx=db.transaction('attachments',mode);
  const req=run(tx.objectStore('attachments'));
  tx.oncomplete=()=>ok(req?.result);tx.onabort=tx.onerror=()=>fail(Error('storage'))
 })
}
async function storedFile(info,id){
 const bytes=await documentIO('readonly',s=>s.get(info.bucket+'/'+id));
 if(!(bytes instanceof Uint8Array))throw Error('missing');
 return bytes
}
const storeFiles=(info,files)=>documentIO('readwrite',s=>{for(const [id,value] of files)s.add(value,info.bucket+'/'+id)});
const removeFiles=(info,ids)=>documentIO('readwrite',s=>{for(const id of ids)s.delete(info.bucket+'/'+id)});
async function clearOldFiles(d){
 const ids=fileList(d).map(m=>m.id);if(ids.length)await removeFiles(d.vault,ids)
}
