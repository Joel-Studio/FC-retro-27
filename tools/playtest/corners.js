/* Do the computer's corners get crossed in? Counts what happens within 4 seconds of a natural corner. S = seconds, SD = seed. */
process.env.FILES='potw_data,nl_data,season_data,futurestar_data,pfty_data,teampromo_data,links,database,gametrait,cl_data,cl,state,traits,top5,roles,coach,staff,brain,minds,engine';
const R=require('./env.js'),E=R.Engine;R.Brain.load(R.brainData());
const P=R.DB.all.filter(c=>c.rating>=84),GK=P.filter(c=>c.position==='GK'),O=P.filter(c=>c.position!=='GK');let sd=+process.env.SD||3;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,st=Date.now(),K={};
for(let s=1;Date.now()-st<+(process.env.S||60)*1000;s++){const pick=()=>[GK[Math.floor(rnd()*GK.length)]].concat(O.slice().sort(()=>rnd()-.5).slice(0,7));
  const m=new E.Match({home:{name:'a',cards:pick()},away:{name:'b',cards:pick()},humans:[],halfSeconds:120,seed:s,hx:+process.env.HX||41,n7:true,n8:true,pitch:[137,98]});m.headless=true;let c=null,was=false;
  for(let f=0;f<60*300&&!m.over;f++){const is=!!(m.sp&&m.sp.kind==='CORNER');if(is)was=m.sp.taker?m.sp.taker.team:was;m.update(1/60);if(!m.sp&&was!==false&&!c){c={t:m.t,team:was,sc:m.score.slice()};was=false}
    if(c){const o=m.ball.owner,fin=k=>{K[k]=(K[k]||0)+1;c=null};if(m.score[c.team]>c.sc[c.team])fin('goal');else if(o&&o.isGK&&o.team!==c.team)fin('straight to the keeper');else if(m.ball.shot&&m.t-c.t>.3)fin('shot');else if(o&&m.t-c.t>.8)fin(o.team===c.team?'won by the attackers':'won by the defenders');else if(m.t-c.t>4||m.phase!=='play')fin('other')}}}
console.log('corners',JSON.stringify(K));
