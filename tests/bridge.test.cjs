const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict"),ctx=vm.createContext({assert});
vm.runInContext(fs.readFileSync(path.join(__dirname,"../js/bridge/engine.js"),"utf8"),ctx);
console.log(vm.runInContext(`(()=>{
const c=(s,n)=>({s,n,id:s+n}),j={j:true,n:0,s:"★",id:"joker"};
assert(brMeld([c("♠",7)]));assert(!brMeld([c("♠",6)]));assert(!brMeld([c("♠",5),c("♠",6)]));
assert.equal(brMeld([c("♠",3),c("♣",3),j]).kind,"set");assert.equal(brMeld([c("♠",3),c("♠",5),j]).wild.n,4);assert(!brMeld([c("♠",3),c("♥",5),j]));
const m=brMeld([c("♠",6),c("♠",7),c("♠",8)]);assert(brAttach(m,c("♠",9)));assert(!brAttach(m,c("♥",9)));
let win=0,draw=0;for(let i=0;i<100;i++){const g=new BridgeGame(["a","b","c","d","e"].slice(0,2+i%4));let k=0;while(g.phase!=="result"){assert(g.cpu());assert(++k<2000);const cards=g.players.flatMap(p=>p.hand.concat(p.melds.flatMap(x=>x.cards))).concat(g.deck,g.discard);assert.equal(cards.length,53);assert.equal(new Set(cards.map(c=>c.id)).size,53)}if(g.winner!==null){win++;assert.equal(g.players[g.winner].hand.length,0)}else draw++}
return "セブンブリッジ：100局 / 勝利 "+win+"・流局 "+draw+" / 全札保存・役・付け札 OK"
})()`,ctx));
