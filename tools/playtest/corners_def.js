/* Forced corners by side 0: how well does side 1 (computer) defend them? */
process.env.FILES='potw_data,nl_data,season_data,futurestar_data,pfty_data,teampromo_data,links,database,gametrait,cl_data,cl,state,traits,top5,roles,coach,staff,brain,minds,engine';
const R=require('./env.js'),E=R.Engine;R.Brain.load(R.brainData());const RU=process.env.RU==='1',W=RU?120:137,H=RU?86:98;
const P=R.DB.all.filter(c=>c.rating>=84),GK=P.filter(c=>c.position==='GK'),O=P.filter(c=>c.position!=='GK');let sd=3;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,st=Date.now(),K={};let n=0;
for(let s=1;Date.now()-st<+(process.env.S||30)*1000;s++){const pick=()=>[GK[Math.floor(rnd()*GK.length)]].concat(O.slice().sort(()=>rnd()-.5).slice(0,7));
 const m=new E.Match({home:{name:'a',cards:pick()},away:{name:'b',cards:pick()},humans:[],halfSeconds:400,seed:s,hx:+process.env.HX||44,n7:!RU,n8:true,rush:RU,pitch:[W,H]});m.headless=true;for(let i=0;i<300;i++)m.update(1/60);
 for(let q=0;q<8;q++){m.phase='play';const d=m.teams[0].dir;m.ball.owner=null;m.ball.shot=null;m.restart(0,d>0?W-.5:.5,q%2?.5:H-.5,'CORNER');const sc=m.score[0],t0=m.t;let c=null;
 for(let f=0;f<60*16;f++){const inn=!!m.sp;m.update(1/60);if(inn&&!m.sp&&c==null)c=m.t;if(c!=null){const o=m.ball.owner;let r=null;if(m.score[0]>sc)r='goal';else if(m.ball.shot&&m.ball.shot.team===0&&m.t-c>.2){for(let j=0;j<120&&m.score[0]===sc;j++)m.update(1/60);r=m.score[0]>sc?'goal':'shot'}else if(o&&m.t-c>.7)r=o.team?'defended':'attackers keep it';else if(m.t-c>4||m.phase!=='play'||m.sp)r='cleared';if(r){n++;K[r]=(K[r]||0)+1;break}}}
 for(let i=0;i<120;i++)m.update(1/60)}}
console.log(RU?'5v5':'7v7','corners',n,Object.entries(K).map(([k,v])=>k+' '+Math.round(100*v/n)+'%').join(', '));
