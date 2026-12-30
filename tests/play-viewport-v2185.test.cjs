"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const ctx=vm.createContext({document:{addEventListener(){}},console});
vm.runInContext(read("js/mobile-ui.js"),ctx);
const size=(n,w,b,d=false,r=3)=>vm.runInContext(`viewportHandSizing(${n},${w},${b},${d},${r})`,ctx);
for(const [w,h] of [[320,568],[360,640],[375,667],[390,844],[430,932],[844,390],[1024,600],[1280,720],[1920,1080]]){
 const desktop=w>870,tableWidth=w-(desktop?330:16),tableHeight=h-55;
 const boardCell=desktop?Math.max(20,Math.min(45,Math.floor((tableWidth-38)/13*.9),Math.floor(h*.055))):Math.max(17,Math.min(28,Math.floor((tableWidth-26)/13*1.06)));
 const boardHeight=4*boardCell+21; // 4 suits, axis and gaps
 for(const n of [5,9,11,13,26]){
  const handBudget=Math.min(Math.floor(h*.32),tableHeight-boardHeight-172); // seats/status/prompt/controls/hand label
  if(handBudget<45)continue;
  const a=size(n,tableWidth,handBudget,desktop,h<460?2:3);
  assert(a.rows*a.cols>=n&&a.cardW>=25&&a.rows<=3);
  assert(a.rows*a.cardH+3*(a.rows-1)+8<=handBudget+2,JSON.stringify({w,h,n,handBudget,a}));
  if(n<=13&&w>=320&&h>=568)assert(!a.overflow,JSON.stringify({w,h,n,handBudget,a}));
 }
 console.log(w+"x"+h+": board reserved "+boardHeight+"px, hand layout budget OK");
}
const css=read("css/viewport-play-v2185.css");
assert.match(css,/\.main > \.stats-toolbar\{display:none!important\}/);
assert.match(css,/\.mobile-viewport-grid \.df-field\{flex:1 0 auto;min-height:min-content/);
assert.match(css,/\.mobile-viewport-grid \.s7-board-area\{flex:1 0 auto;min-height:min-content/);
assert.match(css,/\.mobile-viewport-grid \.s7-board-area \.s7-board-scroll\{[^}]*max-height:none!important/);
assert.match(css,/\.mobile-viewport-grid>\.side\{display:flex;flex-direction:column;min-height:0;max-height:100%;overflow:auto/);
assert.match(css,/\.table\.bridge-reversed\{background/);
assert.match(css,/\.mobile-compact-secondary/);
for(const file of ["poker","daifugo","seven","bridge","snack","sweets","blackjack","lan"])assert(read(file+".html").includes("css/viewport-play-v2185.css"),file);
console.log("Required field/board minimums, hidden footer, desktop side scrolling, shared pages OK");
