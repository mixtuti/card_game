"use strict";
// Usage: node tests/balance-v250.cjs <v2.4.0 project> [count=120]
const fs = require("node:fs"),
    vm = require("node:vm"),
    path = require("node:path"),
    assert = require("node:assert/strict");

function setup(root) {
    const cache = new Map(),
        ctx = vm.createContext({
            console,
            assert,
            sessionStorage: {
                getItem: k => cache.get(k) || null,
                setItem: (k, v) => cache.set(k, v)
            },
            document: {
                getElementById() {
                    return null
                }
            },
            setTimeout() {
                throw Error("unexpected timer")
            },
            clearTimeout() {}
        });
    for (const f of ["config.js", "stats-core.js", "poker.js", "debug-poker-adapter.js", "game.js", "daifugo/skills.js", "daifugo/engine.js", "seven/skills.js", "seven/engine.js", "bridge/skills.js", "bridge/engine.js", "snack/skills.js", "snack/engine.js", "sweets/skills.js", "sweets/engine.js", "debug-runner.js"]) vm.runInContext(fs.readFileSync(path.join(root, "js", f), "utf8"), ctx, {
        filename: f
    });
    return ctx;
}

function audit(root, count) {
    const ctx = setup(root);
    ctx.count = count;
    const ret = vm.runInContext(`(()=>{
  const maps=[SKILLS,DF_SKILLS,S7_SKILLS,BRIDGE_SKILLS,SN_SKILLS,CT_SKILLS],data={};let k=0;
  for(const game of Object.keys(GameStats.GAMES)){
    GameStats.clear();GameStats.setBatch(true);let actions=0;
    for(let j=0;j<count;j++){const result=debugMatch({game,seed:83000+j,size:game==="poker"?4:5,rounds:game==="poker"?8:5,roster:[NAMES[j%NAMES.length]],skills:true,bonds:true,joker:true,tunnel:!!(j%2)});actions+=result.actions}
    GameStats.setBatch(false);const m=GameStats.getRecords(),s=GameStats.summary(m);assert.equal(s.completed,count);const d={matches:s.completed,rounds:s.rounds,actions,stages:s.stages,characters:s.byCharacter,abilityCounts:{repeat:0,round:0,recharge:0,match:0},recoveries:m.flatMap(x=>x.rounds).flatMap(r=>r.events).filter(e=>e.kind==="recovery").reduce((n,e)=>n+e.count,0),abilities:s.abilities};
    for(const sk of Object.values(maps[k]))d.abilityCounts[k===0?pokerSkillScope(sk):sk.scope]++;
    data[game]=d;k++;
  }
  return data;
 })()`, ctx);
    return ret;
}
const n = +(process.argv[3] || 120),
    current = audit(path.resolve(__dirname, ".."), n),
    previous = process.argv[2] ? audit(path.resolve(process.argv[2]), n) : null;
console.log(JSON.stringify({
    count: n,
    previous,
    current
}, null, 2));