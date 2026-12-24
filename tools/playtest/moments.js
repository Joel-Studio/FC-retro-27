/* How often does each moment work once a person has started it? S = seconds to play, SD = seed. */
process.env.FILES='potw_data,nl_data,season_data,futurestar_data,pfty_data,teampromo_data,links,database,gametrait,cl_data,cl,state,traits,top5,roles,coach,staff,brain,minds,engine';
const fs=require('fs');const R=require('./env.js'),E=R.Engine;R.Brain.load(R.brainData());
const HX=+process.env.HX||43,L=R.DB.all.filter(c=>c.promo==='pfty'||/^t(psg|afc)/.test(c.promo||'')),GK=L.filter(c=>c.position==='GK'),O=L.filter(c=>c.position!=='GK');let sd=+process.env.SD||5;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;const st=Date.now();
const SH=/^(cutf|cutl|outs|fakes|far|knuck|low|near|chip|first|vol|head)$/,PA=/^(thru|triv|ping|hook|swi|cross|crosse|cutb|wall|roll|throw|punt)$/,DR=/^(push|turn|pause|hold|carry)$/;const K={};let z=[];
for(let s=1;Date.now()-st<+(process.env.S||40)*1000;s++){const pick=()=>[GK[s%GK.length]].concat(O.slice().sort(()=>rnd()-.5).slice(0,HX>=41?7:6));const m=new E.Match({home:{name:'a',cards:pick()},away:{name:'b',cards:pick()},humans:[0],halfSeconds:120,seed:s,hx:HX,n7:true,n8:HX>=41,pitch:[137,98]});m.headless=true;m.smP=1e-9;m.smP3=1;m.smO=[null,null];m.smR=[null,null];const c=m.ctls[0];let ev=null;
const g0=m.smGo;m.smGo=function(p,mm){if(p.team===0&&!ev)ev={k:mm.k,p,t:m.t,sc:m.score[0],sh:m.stats.shots[0],pa:m.stats.passes[0],gk:p.isGK,why:''};return g0.apply(this,arguments)};
const u0=m.say;m.say=function(t){if(ev&&!ev.why&&/SAVE|SAFE|BLOCK|BAR|POST|WIDE|FINGER|WOOD/.test(t))ev.why=t.split(' ').slice(0,2).join(' ');return u0.apply(this,arguments)};
for(let f=0;f<60*300&&!m.over;f++){const p=c.controlled,b=m.ball;c.input={up:0,down:0,left:0,right:1,sprint:1};if(p&&b.owner===p){if(Math.abs(p.y-49)>25||p.x>118)c.input[p.y<49?'down':'up']=1;if(p.x>112)c.input.right=0;if(m.tk%200===0&&!m.smR[0]&&!ev){m.action(c,'pass',true);m.action(c,'pass',false)}}
if(!ev&&m.phase==='play'&&!m.sp&&m.tk%23===0){c.smCd=0;const q=m.smPick(c);if(q&&(SH.test(q.m.k)||rnd()<.5)){m.action(c,'mom',true);m.action(c,'mom',false)}}
const px=b.x,own0=b.owner;m.update(1/60);
if(ev){const x=K[ev.k]=K[ev.k]||{n:0,ok:0,why:{}},dt=m.t-ev.t,fin=(ok,w)=>{x.n++;if(ok)x.ok++;else x.why[w||ev.why||'?']=(x.why[w||ev.why||'?']||0)+1;ev=null;};const ow=b.owner;
if(b.shot&&b.shot.by===ev.p&&Math.abs(137-b.x)<1)ev.z=b.z;
if(SH.test(ev.k)){if(m.score[0]>ev.sc){if(ev.z!=null&&ev.k==='cutf')z.push(ev.z);fin(1)}else if(ow&&ow.team===1)fin(0,ev.why||(m.stats.shots[0]>ev.sh?'keeper/def has it':'robbed before shot'));else if(dt>5||m.phase!=='play'&&m.phase!=='goal')fin(0,ev.why||(m.stats.shots[0]>ev.sh?'wide/out':'never shot'))}
else if(PA.test(ev.k)){if(ow&&ow!==ev.p&&ow.team===0&&(ev.k!=='wall'||m.stats.passes[0]>ev.pa))fin(1);else if(ow&&ow.team===1)fin(0,m.stats.passes[0]>ev.pa?'cut out':'robbed');else if(dt>5||m.phase!=='play')fin(m.score[0]>ev.sc,m.stats.passes[0]>ev.pa?'nobody got it':'never passed')}
else if(DR.test(ev.k)){if(ow&&ow.team===1)fin(0,'lost ball');else if(dt>2.2)fin(ow&&ow.team===0,'loose');else if(m.phase!=='play')fin(0,'out')}
else {if(ev.gk?ow&&ow.team===0:ow===ev.p||ow&&ow.team===0)fin(1);else if(m.phase==='goal'||m.score[1]>(ev.s1||(ev.s1=m.score[1])))fin(0,'goal against');else if(dt>3)fin(0,'not won')}}}}
const T={};for(const k of Object.keys(K).sort()){const x=K[k],g=SH.test(k)?'SHOT':PA.test(k)?'PASS':DR.test(k)?'DRIB':'DEF';T[g]=T[g]||[0,0];T[g][0]+=x.ok;T[g][1]+=x.n;console.log(g,k.padEnd(7),(100*x.ok/x.n).toFixed(0).padStart(4)+'%','n'+x.n,JSON.stringify(x.why))}
console.log(Object.keys(T).map(g=>g+' '+(100*T[g][0]/T[g][1]).toFixed(1)+'% of '+T[g][1]).join(' | '),'curler height at goal',z.length?(z.reduce((a,b)=>a+b)/z.length).toFixed(2):'-');
