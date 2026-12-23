'use strict';
// node tools/extract-zones.js /path/to/acre-nation.json [--write]
// Compares by default. Review the Acre revision and bytes together on each registry update.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const reg=require('../oikos/map/acre-transfers.json');
const file=path.resolve(__dirname,'../oikos/zones.js');
const [input,option]=process.argv.slice(2);
assert(input&&(!option||option==='--write')&&process.argv.length<=4,
 'Expected the Acre public/acre-nation.json path and optionally --write');
const bytes=fs.readFileSync(input);
const revision='1289dbcb4fe6c358d2499974e61f7e2d3b1d9703';
assert.equal(reg.upstream.revision,revision);
assert.equal(createHash('sha256').update(bytes).digest('hex'),
 '7b7239c11e31a311937ddbc8d1d1fdec13e46c7902ff74cd371fa28028024fc9','Unexpected Acre snapshot');
const acre=JSON.parse(bytes);
assert.equal(acre.rows.length,reg.upstream.count);
for(const name of ['districts','source','url','minDate','maxDate'])assert.deepEqual(acre[name],reg[name]);
assert.equal(reg.groups.length,acre.districts.length);
assert.equal(reg.kinds[0],'apt');
assert.deepEqual(reg.fields,['area','built','floor','eur','yyyymm']);
// Acre scripts/registry/nation.py and lib/evidence.ts. Column 7 is the zone rate,
// never the purchase amount (column 5). Preserve even identical apartment tuples.
const zones=acre.districts.map(()=>[]);
let count=0,unknown=0;
for(const row of acre.rows){
 const [district,kind]=row;
 if(kind!==0)continue;
 const rates=zones[district],i=rates.length;
 assert.deepEqual(reg.groups[district][0][i],row.slice(2,7),'Apartment mismatch in '+district+' at '+i);
 const rate=row[7]??null;
 assert(rate===null||Number.isFinite(rate)&&rate>0,'Invalid zone rate');
 rates.push(rate);
 if(rate===null)unknown++;
 count++;
}
for(const [i,rates] of zones.entries())assert.equal(rates.length,reg.groups[i][0].length);
const source="'use strict';\n// GSIS ΜΑΜΑ · Ministry of National Economy and Finance · CC BY 4.0\n"+
 '// '+reg.url+' · '+reg.license+'\n'+
 '// Zone €/m² by district and apartment index, extracted from Acre.\n'+
 'const nmZones='+JSON.stringify({revision,zones})+';\n';
if(option==='--write')fs.writeFileSync(file,source);
assert.equal(fs.readFileSync(file,'utf8'),source,'Zone module differs from pinned registry');
console.log({districts:zones.length,apartments:count,unknown,bytes:Buffer.byteLength(source)});
