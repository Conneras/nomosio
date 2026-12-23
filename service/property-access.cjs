'use strict';
// Server-side policy predicate. No routes, login implementation or deployment.
// Only supply the current server session, fresh database records, and the result
// of the EXISTING Nomosio billing gate. No client flags, IDs or email headers.
const valid=s=>typeof s==='string' && s.length>0 && s.trim()===s;
const unexpired=(n,now)=>Number.isSafeInteger(n)&&n>now;

// All dates are Unix seconds. Read order, membership, property ACL and record
// under one transaction or consistent snapshot. Never send the order to Oikos.
function canRead({billing,mode,store,identity,grant,asset,now=Math.floor(Date.now()/1000)}={}){
  if(!['live','test'].includes(mode)||!billing||billing.test!==(mode==='test')||
     !Number.isSafeInteger(now)||now<1||!identity||identity.verified!==true||
     !valid(identity.userId)||!valid(identity.email)||!unexpired(identity.until,now)||
     !grant||grant.status!=='active'||grant.userId!==identity.userId||
     !valid(grant.orderId)||!valid(grant.householdId)||!valid(grant.recordId)||
     !valid(grant.personId)||grant.readInsights!==true||!unexpired(grant.until,now)||
     asset?.householdId!==grant.householdId||asset?.record?.id!==grant.recordId||
     !Array.isArray(asset.record.rights)||!asset.record.rights.some(r=>r?.person===grant.personId))
    return false;
  const order=store.order(grant.orderId);
  if(!order||order.id!==grant.orderId||!store.active(order)||order.state!=='active'||
     !unexpired(order.until,now)||!store.allowed(identity.email))return false;
  if(order.plan!=='month'&&order.plan!=='year')return false;
  const paidSeat=identity.email===order.email ||
    (order.plan==='year'&&valid(order.guest)&&identity.email===order.guest);
  return paidSeat;
}
module.exports={canRead};
