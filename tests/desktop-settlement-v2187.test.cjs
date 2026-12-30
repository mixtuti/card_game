"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const ctx=vm.createContext({console,assert});
for(const f of ["config.js","common-ui.js"])vm.runInContext(read("js/"+f),ctx,{filename:f});
vm.runInContext(`
const rows=[
 {name:"天禄",role:"player",active:true,points:66,delta:6,outcome:"勝利",hands:[{total:21,outcome:"BLACK JACK",delta:6}]},
 {name:"核桃",role:"player",active:true,points:58,delta:-2,outcome:"スプリット精算",insurance:1,insuranceDelta:-1,hands:[{total:18,outcome:"敗北",delta:-4},{total:20,outcome:"勝利",delta:3}]},
 {name:"福仔",role:"dealer",active:true,points:60,delta:0,outcome:"精算",hands:[{total:19}]},
 {name:"辟邪",role:"player",active:false,points:0,delta:0,hands:[]},
 {name:"兔爷",role:"player",active:true,points:59,delta:-1,outcome:"サレンダー",hands:[{total:15,outcome:"サレンダー",delta:-1}]}
];
const s=bjSettlementHTML(rows,19);
assert.equal((s.match(/<article class="bj-settlement-cell/g)||[]).length,5);
assert.equal((s.match(/portrait-avatar/g)||[]).length,5);
for(const t of ["局の収支","福仔 19点","+6点","-2点","ハンド1","ハンド2","保険 -1点","サレンダー","休み","計 66点","bj-gain","bj-loss"])assert.ok(s.includes(t),t);
assert.ok(!s.includes("round-ranking"),"ranking must not duplicate sidebar");
`,ctx);
const css=read("css/viewport-play-v2185.css");
const hide=css.indexOf(".mobile-viewport-grid .opponent .avatar,.mobile-viewport-grid .df-seat .avatar");
assert.ok(hide>css.indexOf("@media (max-width:870px), (max-height:500px) and (pointer:coarse)"),"portrait hiding belongs to compact views only");
assert.match(css,/\.ct-seat img\{width:clamp\(30px,5\.4dvh,52px\)/);
assert.match(css,/\.bj-result:not\(\.hidden\):not\(\[hidden\]\)\{\s*flex:0 0 auto;max-height:30dvh/);
assert.match(css,/\.bj-settlement-grid\{grid-template-columns:repeat\(5,minmax\(0,1fr\)\)\}/);
assert.match(css,/:is\(#bjHeader,#bjHand,#bjPrivate\)\{display:none!important\}/);
for(const file of ["poker","daifugo","seven","bridge","snack","sweets","blackjack","lan"])assert.ok(read(file+".html").includes("css/viewport-play-v2185.css"),file);
assert.match(read("js/blackjack/ui.js"),/bjSettlementHTML\(g\.players/);
assert.match(read("js/lan-native-view.js"),/bjSettlementHTML\(ps\.map/);
assert.match(read("js/lan-engine.js"),/insuranceDelta:id==="blackjack"&&g\.phase==="result"/);
console.log("Desktop icons / mobile suppression / compact settlement / native + LAN / split, insurance, idle and signed points OK");
