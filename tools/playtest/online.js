/* Two copies of one online match over a bad network. "desync" must be [false,false]. RU=1 = 5v5. */
// two copies of one online match, joined by a bad network
process.env.FILES='potw_data,nl_data,season_data,futurestar_data,pfty_data,teampromo_data,links,database,gametrait,cl_data,cl,state,traits,top5,roles,coach,staff,brain,engine';
const M=Math;const calls={};let sim=false;const NAT={};['sin','cos','exp','pow','atan2','hypot','log','tan','acos','atan'].forEach(k=>{const f=M[k];NAT[k]=f;M[k]=function(){if(sim)calls[k]=(calls[k]||0)+1;return f.apply(M,arguments);};});
let NOW=0;globalThis.performance={now:()=>NOW};
const fs=require('fs');const R=require('./env.js');const E=R.Engine;R.Brain.load(R.brainData());
const [,,lat='60',jit='30',loss='0.03',fps2='60',skew='1',breakAt='0',secs='200']=process.argv;const L=+lat,J=+jit;
const TT=k=>{const u=new Set(),L=R.DB.all.filter(c=>c.promo===k);return R.State.FORMS[process.env.RU?'331':'331'].pos.map(p=>{const c=L.find(c=>!u.has(c.name)&&c.position===p)||L.find(c=>!u.has(c.name)&&c.altPositions.includes(p))||L.find(c=>!u.has(c.name)&&c.position!=='GK');u.add(c.name);return c})};
const cfg=me=>({home:{name:'P',short:'P',cards:TT('pfty')},away:Object.assign({name:'A',short:'A',cards:TT('lbay')},{sharp:1.5,smart:4.8,teamIQ:1.5}),humans:[0,1],halfSeconds:90,seed:777,hx:44,n8:true,knockout:true,extraTime:true,n7:!process.env.RU,rush:!!process.env.RU,pitch:!process.env.RU?[137,98]:process.env.RU?[98,70]:'huge'});
const ms=[0,1].map(i=>new E.Match(cfg(i)));const q=[];let sent=0,bytes=0;let s=5;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
const stalls=[0,0],frames=[0,0],maxStall=[0,0],hist=[[],[]];
ms.forEach((m,i)=>{m.tempo=+(process.env.TP||1.32);m.camMode='end';if(process.env.SO)m.shoStart(process.env.SO==='fk');m.netSetup({me:i,D:+(process.env.D0||6),pumpMs:16,rtt:()=>L*2,send:x=>{sent++;const j=JSON.stringify(x);bytes+=j.length;if(rnd()<+loss)return;q.push([NOW+L+rnd()*J+(rnd()<.01?J*4:0),1-i,j]);},sendState:(at,st)=>{const j=JSON.stringify({S:{at,st}});q.push([NOW+L,1-i,j]);console.log('state sent',i,at,j.length)}});});
let next=[0,3];const F=[1000/60,1000/+fps2];const lastT=[0,0];let moved=0,down=[{},{}];let broke=false;const dirs=['up','down','left','right'];
while(NOW<+secs*1000&&!ms[0].over){NOW+=1;
  for(let k=q.length-1;k>=0;k--)if(q[k][0]<=NOW){const [,to,j]=q.splice(k,1)[0];ms[to].netRecv(JSON.parse(j));}
  for(let i=0;i<2;i++)if(NOW>=next[i]){next[i]+=F[i]*(rnd()<.02?3:1);const m=ms[i],dt=Math.min(.1,(NOW-lastT[i])/1000*(i?+skew:1));lastT[i]=NOW;
    if(rnd()<.05){const d=dirs[rnd()*4|0];m.netIn(d,rnd()<.6);} if(rnd()<.03){const a=['pass','shoot','through','lob','sig','step','mom','lkt','lkt','lkt','gkr'][rnd()*11|0];m.netIn(a,true);m._rel=[NOW+200,a];} if(m._rel&&NOW>m._rel[0]){m.netIn(m._rel[1],false);m._rel=null;} m.netIn('sprint',rnd()<.5);
    sim=true;const t0=m.net.tick;m.netRun(dt);sim=false;m.netPump(NOW);frames[i]++;if(m.net.stall>0){stalls[i]++;maxStall[i]=Math.max(maxStall[i],m.net.stall);}hist[i].push(m.net.tick-t0);
    if(+breakAt&&!broke&&i===1&&m.net.tick>+breakAt){broke=true;m.players[5].x+=3;console.log('broke at',m.net.tick);} }
}
const T=Math.min(ms[0].net.tick,ms[1].net.tick),c=Math.floor(T/60)*60;console.log((process.env.SO||process.env.RU||'11v11'),'half',ms[0].half,ms[0].over,'pens',ms.map(m=>m.pens&&m.pens.sc.join('-')),'fouls',ms[0].stats.fouls,JSON.stringify({ticks:ms.map(m=>m.net.tick),of:Math.round(NOW*.06),score:ms.map(m=>m.score.join('-')),desync:ms.map(m=>m.net.desync),fixes:ms.map(m=>m.net.fixes),D:ms.map(m=>m.net.D),stallFrames:stalls,maxStall:maxStall.map(x=>x.toFixed(2)),kbps:(bytes*8/NOW/2).toFixed(0),jumpy:hist.map(h=>h.filter(x=>x>2).length),hash:[ms[0].net.hashes[c],ms[1].net.hashes[c]],native:calls}));
