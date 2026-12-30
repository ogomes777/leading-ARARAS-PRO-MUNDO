import { DatabaseSync } from 'node:sqlite';
import { visits } from './visitas.mjs';
import { localDate, virtualTables, reservationZones } from '../mapa-reservas.js';
import assert from 'node:assert/strict';
const db=new DatabaseSync(':memory:');
const visit=visits({db,transaction:fn=>{db.exec('BEGIN');try{let x=fn();db.exec('COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}},fail:(status,message)=>Object.assign(new Error(message),{status}),keyFrom:k=>k,sign:JSON.stringify});
const date=localDate(new Date(Date.now()+86400000)),criteria={date,time:'19:00',guests:1};
assert.equal(virtualTables.length,29);
assert.equal(new Set(virtualTables.map(t=>t.id)).size,29);
assert.deepEqual(new Set(reservationZones.flatMap(z=>z.tables.map(t=>t[0]))),new Set(virtualTables.map(t=>t.id)));
for(const z of reservationZones)for(const t of z.tables){assert(t[2]>=0&&t[2]<=100&&t[3]>=0&&t[3]<=100,JSON.stringify(t))}
assert.equal(visit.availability(criteria).available.length,29);
assert.deepEqual(visit.availability({...criteria,guests:20}).available,['T4']);
const req={...criteria,tableId:'T4',name:'Teste V3',phone:'00000000000',key:'v3-first'};
const [status,receipt]=visit.reserve(req);
assert.equal(status,201);assert.equal(receipt.table.id,'T4');assert.equal(receipt.status,'reserva_teste');
assert.equal(visit.reserve(req)[0],200);
assert(!visit.availability({...criteria,time:'19:30'}).available.includes('T4'));
assert.throws(()=>visit.reserve({...req,key:'v3-second'}),e=>e.status===409);
assert.throws(()=>visit.reserve({...req,key:'v3-third',tableId:'S1',guests:20}),e=>e.status===400);
assert(visit.availability(criteria).available.includes('C1'));assert(visit.availability(criteria).available.includes('P4'));
console.log('OK: 29 unique tables, 5 zones, matching shared catalogue, capacity, reservation, idempotency, conflict, outdoor tables.');

import vm from 'node:vm';
import fs from 'node:fs';
const listeners={},posts=[];
function make(tag='DIV'){return {tagName:tag,style:{},classList:{toggle(){},add(){},remove(){}},dataset:{},children:[],options:[],textContent:'',value:'',disabled:false,appendChild(o){this.children.push(o);this.options.push(o);return o},setAttribute(){},getBoundingClientRect(){return {width:800,height:600,left:0,top:0}},querySelectorAll(){return []},addEventListener(){}}}
const els=new Map();
function get(id){if(!els.has(id)){let e=make(id==='av-select'?'SELECT':'DIV');if(id==='av-select')e.options.push({value:'',textContent:'Todas'});els.set(id,e)}return els.get(id)}
const parent={postMessage:(data,origin)=>posts.push({data,origin})},win={addEventListener:(name,fn)=>listeners[name]=fn};
const context=vm.createContext({document:{getElementById:get,createElement:t=>make(t.toUpperCase())},window:win,parent,location:{origin:'http://test'},virtualTables,console});
let code=fs.readFileSync(new URL('../assets/araras-virtual-v3/tour.js',import.meta.url),'utf8').replace(/^import[^\n]*\n/,'');
vm.runInContext(code,context);
assert.equal(get('av-select').options.length,30);
let states=Object.fromEntries(virtualTables.map(t=>[t.id,'free']));states.T4='taken';states.S9='small';
listeners.message({origin:'http://evil',source:parent,data:{type:'araras-tour:state',states}});
get('av-select').onchange({target:{value:'T4'}});assert(!get('av-confirm').disabled);
listeners.message({origin:'http://test',source:parent,data:{type:'araras-tour:state',states}});
assert(get('av-confirm').disabled);get('av-confirm').onclick();assert(!posts.some(p=>p.data.type==='araras-tour:select'));
get('av-select').onchange({target:{value:'S9'}});assert(get('av-confirm').disabled);
get('av-select').onchange({target:{value:'P4'}});assert(!get('av-confirm').disabled);get('av-confirm').onclick();assert.equal(posts.at(-1).data.id,'P4');assert.equal(posts.at(-1).origin,'http://test');
listeners.message({origin:'http://test',source:parent,data:{type:'araras-tour:state',states,selected:'P4',busy:true}});assert(get('av-confirm').disabled);assert.match(get('av-notice').textContent,/Disponível/);
console.log('OK: child fallback, 29 selections, origin/source validation, taken/small/busy guards and parent message.');
