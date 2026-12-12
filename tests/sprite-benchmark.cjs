'use strict';
const fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process'),{performance}=require('node:perf_hooks');
function bench(source){
 let renders=0;
 const c={console,Math,Date,Set,Map,document:{createElement:()=>({width:0,height:0,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){renders++;},drawImage(){}})})}};
 c.window=c;vm.createContext(c);
 for(const n of ['potw_data','nl_data','season_data','futurestar_data','database'])vm.runInContext(fs.readFileSync('js/'+n+'.js','utf8'),c);
 vm.runInContext(source,c);const P=c.RUT.PixelArt,card=c.RUT.DB.players[0],look=P.lookFor(card.name,c.RUT.DB.kitFor(card.club),false,0,{});
 P.setHD(false);const start=performance.now();
 for(let i=0;i<480;i++)P.sprite(look,'jog',(i%20)/20,Math.PI/2,0.45+0.04*Math.sin(i*0.13));
 return {milliseconds:Math.round(performance.now()-start),rasterizations:renders};
}
const before=bench(cp.execFileSync('git',['show','31d5f4c:js/pixelart.js'],{encoding:'utf8'}));
const after=bench(fs.readFileSync('js/pixelart.js','utf8'));
console.log(JSON.stringify({before,after,fewerRasterizationsPercent:Math.round((1-after.rasterizations/before.rasterizations)*100)}));
