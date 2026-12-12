'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const saved=new Map();
const c={console,Math,Date,Set,Map,localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},document:{documentElement:{setAttribute(){}}}};
c.window=c;vm.createContext(c);
for(const n of ['potw_data','nl_data','season_data','futurestar_data','database','state','theme','packs'])vm.runInContext(fs.readFileSync('js/'+n+'.js','utf8'),c);
const {State:S,DB,Packs}=c.RUT;S.load();
const card=DB.all.find(p=>p.promo==='bdor');assert(card);
const item={id:'owned-bdor-test',cardId:card.id,promo:{baseId:card.baseId,type:'bdor',boost:card.bdorRank},untradeable:true,obtained:123};
S.data.items[item.id]=item;S.data.club.push(item.id);
const before=JSON.stringify(S.card(item));S.save();S.data=null;S.load();
assert(S.data.items[item.id]);assert(S.data.club.includes(item.id));
assert.equal(JSON.stringify(S.card(S.data.items[item.id])),before);
assert.equal(c.RUT.bdorPackable(),false);
for(const id of ['bdor','bdorg']){const snapshot=JSON.stringify(S.data);assert.equal(Packs.open(id).ok,false);assert.equal(JSON.stringify(S.data),snapshot);}
assert(!fs.readFileSync('js/main.js','utf8').includes("['bdorgal', 'Ballon"));
console.log('PASS owned Ballon card survives save/load with identical stats; retired packs cannot mutate inventory or coins.');
