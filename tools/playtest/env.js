/* Loads the game's own files into Node, without a browser. Used by the playtests in this folder. */
const ROOT = require('path').resolve(__dirname, '../..');
// loads the game's engine in node, without a page
const fs=require('fs'),vm=require('vm'),path=ROOT+'/js/';
const noop=()=>{}; const el=()=>new Proxy(function(){},{get:(t,k)=>k==='style'||k==='classList'||k==='dataset'?el():k===Symbol.toPrimitive?()=>'' : typeof k==='string'&&/^(width|height|length)$/.test(k)?0:el(),set:()=>true,apply:()=>el()});
const store={}; const g=globalThis; g.window=g; g.self=g; 
Object.defineProperty(g,'navigator',{value:{userAgent:'node',hardwareConcurrency:8,deviceMemory:8,maxTouchPoints:0},configurable:true});
g.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v},removeItem:k=>{delete store[k]}}; g.location={search:'',hash:'',href:''}; g.screen={width:1920,height:1080};
g.document={createElement:()=>el(),documentElement:el(),body:el(),head:el(),addEventListener:noop,querySelector:()=>null,querySelectorAll:()=>[],hidden:false,readyState:'loading'};
g.addEventListener=noop; g.matchMedia=()=>({matches:false,addEventListener:noop}); g.requestAnimationFrame=noop; g.Image=function(){};
const only=process.env.FILES?process.env.FILES.split(','):['potw_data','nl_data','season_data','futurestar_data','pfty_data','database','cl_data','cl','state','traits','top5','roles','coach','staff','engine'];
for(const f of only){ try{ vm.runInThisContext(fs.readFileSync(path+f+'.js','utf8'),{filename:f+'.js'}); }catch(e){ console.error('LOAD',f,e.message.slice(0,160)); } }
vm.runInThisContext(fs.readFileSync(path+'brain_data.js','utf8')); g.RUT.brainData=()=>g.RUT_BRAIN;
module.exports=g.RUT;
