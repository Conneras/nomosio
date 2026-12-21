'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomBytes,createHash}=require('node:crypto');
const {edition}=require('./mail');
const random=()=>randomBytes(24).toString('base64url');
const hash=value=>createHash('sha256').update(value).digest('hex');
const now=()=>Math.floor(Date.now()/1000);
const today=require('../content/calendar').today;
function open(file,cfg) {
  const db=new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL;
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS settings(mode TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS orders(
      id TEXT PRIMARY KEY, email TEXT NOT NULL, plan TEXT NOT NULL, price TEXT NOT NULL,
      consent INTEGER, terms TEXT, checkout TEXT UNIQUE, sub TEXT UNIQUE, customer TEXT UNIQUE,
      state TEXT DEFAULT 'pending', until INTEGER DEFAULT 0, invoice TEXT,
      guest TEXT, muted INTEGER DEFAULT 0, guestMuted INTEGER DEFAULT 0, created INTEGER
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_owner ON orders(email)
      WHERE state IN ('pending','active','paused','withdrawal');
    CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS refunds(invoice TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY, reference TEXT, email TEXT, name TEXT, received INTEGER);
    CREATE TABLE IF NOT EXISTS tokens(
      digest TEXT PRIMARY KEY, purpose TEXT, ref TEXT, email TEXT, expiry INTEGER
    );
    CREATE TABLE IF NOT EXISTS throttle(bucket TEXT PRIMARY KEY, attempts INTEGER, expiry INTEGER);
    CREATE TABLE IF NOT EXISTS outbox(
      id TEXT PRIMARY KEY, recipient TEXT, subject TEXT, body TEXT, tries INTEGER DEFAULT 0,
      ready INTEGER, expires INTEGER, membership TEXT, day TEXT, attachment TEXT, sent INTEGER
    );`);
  const run=(q,...args)=>db.prepare(q).run(...args);
  const get=(q,...args)=>db.prepare(q).get(...args);
  const all=(q,...args)=>db.prepare(q).all(...args);
  if(!get('SELECT mode FROM settings'))run('INSERT INTO settings VALUES (?)',cfg.mode);
  if(get('SELECT mode FROM settings').mode!==cfg.mode)throw Error('Wrong database mode');
  const atomic=fn=>{
    db.exec('BEGIN IMMEDIATE');
    try{const result=fn();db.exec('COMMIT');return result}
    catch(e){db.exec('ROLLBACK');throw e}
  };
  const order=id=>get('SELECT * FROM orders WHERE id=?',id);
  const active=o=>o?.state==='active'&&o.until>now();
  const allowed=email=>cfg.mode==='live'||cfg.allow.includes(email);
  function maySend(to){
    if(!allowed(to))return false;
    const bucket=hash(to);
    run('DELETE FROM throttle WHERE expiry<=?',now());
    run('INSERT INTO throttle VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1',bucket,now()+900);
    return get('SELECT attempts FROM throttle WHERE bucket=?',bucket).attempts<=4;
  }
  function token(purpose,ref,email,expiry=now()+1200) {
    const value=random();
    run('INSERT INTO tokens VALUES (?,?,?,?,?)',hash(value),purpose,ref,email,expiry);
    return cfg.base+'/membership/link/'+value;
  }
  function lookup(value) {
    return get('SELECT * FROM tokens WHERE digest=? AND expiry>?',hash(value),now());
  }
  function enqueue(id,to,subject,body,options={}) {
    if(!allowed(to))throw Error('Recipient outside test group');
    const prefix=cfg.mode==='test'?'[ΔΟΚΙΜΗ • ΧΩΡΙΣ ΧΡΕΩΣΗ] ':'';
    return run(`INSERT OR IGNORE INTO outbox(id,recipient,subject,body,ready,expires,membership,day,attachment)
      VALUES (?,?,?,?,?,?,?,?,?)`,id,to,prefix+subject,body,now(),options.expires??null,
      options.membership??null,options.day??null,options.attachment??null).changes;
  }
  function queueEdition(day,ids) {
    if(!cfg.digests||today()!==day||!ids?.length||ids.length>5)throw Error('Edition closed');
    const body=edition(day,ids);
    if(!body)throw Error('No current, verified edition');
    return atomic(()=>{
      let count=0;
      for(const row of all("SELECT * FROM orders WHERE state='active' AND until>?",now())){
        for(const [to,muted] of [[row.email,row.muted],[row.guest,row.guestMuted]]) {
          if(to&&!muted)count+=enqueue('daily:'+day+':'+hash(to),to,'Νομόσιο • '+day,
            body+'\n\nΔιαχείριση και παύση email\n'+cfg.base+'/membership/manage',{day,membership:row.id});
        }
      }
      return count;
    });
  }
  let busy=false;
  async function deliver(send) {
    if(busy)return;
    busy=true;
    try{
      run('DELETE FROM tokens WHERE expiry<=?',now());
      run("UPDATE orders SET state='abandoned' WHERE state='pending' AND checkout IS NULL AND created<?",now()-3600);
      run("DELETE FROM orders WHERE state='abandoned' AND created<?",now()-86400*7);
      run("DELETE FROM outbox WHERE sent IS NOT NULL AND sent<?",now()-86400*7);
      for(const {id} of all('SELECT id FROM outbox WHERE sent IS NULL AND ready<=? AND tries<8 ORDER BY ready LIMIT 50',now())){
        const m=get('SELECT * FROM outbox WHERE id=? AND sent IS NULL',id);
        if(!m)continue;
        if(m.day&&!cfg.digests)continue;
        const o=m.membership&&order(m.membership);
        const paused=m.day&&(m.day!==today()||(m.recipient===o?.email?o.muted:o?.guestMuted));
        if(paused||m.expires&&m.expires<=now()||m.membership&&(!active(o)||![o.email,o.guest].includes(m.recipient))){
          run("UPDATE outbox SET sent=?,body='',recipient='',attachment=NULL WHERE id=?",now(),id);
          continue;
        }
        try {
          if(!allowed(m.recipient))throw Error('Recipient outside test group');
          await send({to:m.recipient,subject:m.subject,text:m.body,
            attachments:m.attachment?[{filename:'Nomosio-Oroi.txt',content:m.attachment,contentType:'text/plain; charset=utf-8'}]:[],
            messageId:'<'+hash(id)+'@tradevessel.com>'});
          run("UPDATE outbox SET sent=?,body='',recipient='',attachment=NULL WHERE id=?",now(),id);
        } catch {
          run('UPDATE outbox SET tries=tries+1,ready=? WHERE id=?',now()+Math.min(3600,30*2**m.tries),id);
          console.error('Email delivery failed. Attempt',m.tries+1);
        }
      }
    }finally{busy=false}
  }
  return {db,run,get,all,atomic,order,active,allowed,maySend,token,lookup,enqueue,queueEdition,deliver};
}
module.exports={open,random,now,today};
