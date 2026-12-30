"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const ctx=vm.createContext({document:{addEventListener(){}},console});
vm.runInContext(read("js/mobile-ui.js"),ctx);
const size=(n,w,h,g)=>vm.runInContext(`mobileHandSizing(${n},${w},${h},${JSON.stringify(g)})`,ctx);
for(const [w,h] of [[320,568],[360,640],[375,667],[390,844],[430,932],[844,390]]){
 for(const game of ["poker","df","seven","bridge","snack","sweets"]){
  const n=game==="poker"?5:game==="df"||game==="seven"?26:game==="sweets"?18:7;
  const a=size(n,w-16,h,game);
  assert(a.rows*a.cols>=n);
  assert(a.cardW>=29&&a.cardH>=40);
  assert(a.rows<=3);
  assert(a.rows*a.cardH+a.rows*3<h*.47,JSON.stringify({w,h,game,a}));
  assert(!a.overflow,JSON.stringify({w,h,game,a}));
 }
 const large=size(80,w-16,h,"sweets");assert(large.overflow);assert(large.rows<=3);
 console.log(w+"x"+h+" normal hands fit; extreme hands use local horizontal scroll");
}
for(const file of ["poker","daifugo","seven","bridge","snack","sweets","blackjack","lan"]){
 const html=read(file+".html");assert(html.includes("css/viewport-play-v2185.css"),file);
 assert(html.includes("js/mobile-ui.js"),file);
}
assert(read("js/lan-native-view.js").includes('installMobilePlayViewport(m.querySelector(".gamegrid"),game)'));
const css=read("css/viewport-play-v2185.css");
for(const selector of [".mobile-viewport-grid .s7-board",".mobile-viewport-grid .bj-board-area",".mobile-viewport-grid .mobile-sized-hand",".mobile-viewport-grid .mobile-actions-open>.mobile-extra-actions",".mobile-viewport-grid .df-controls",".mobile-viewport-grid.mobile-info-open>.side"])assert(css.includes(selector));
console.log("All native games and LAN use shared viewport styling; sizing assertions passed.");
