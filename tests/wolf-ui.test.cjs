const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const els={},modes=["human","watch","local"].map(mode=>({dataset:{mode},setAttribute(k,v){this[k]=v}}));
const document={getElementById(id){return els[id]??={value:id==="wSize"?"9":id==="wHumans"?"2":id==="wDiscussion"?"2":id==="wSpeed"?"4":"",innerHTML:"",textContent:"",hidden:false,checked:false,addEventListener(){},showModal(){this.open=true},close(){this.open=false}}},querySelectorAll(){return modes}};
let ids=0,scheduled=new Map;const ctx=vm.createContext({document,console,confirm:()=>true,setTimeout(fn){scheduled.set(++ids,fn);return ids},clearTimeout(id){scheduled.delete(id)}});
for(const f of ["config.js","wolf/skills.js","wolf/engine.js","wolf/ui.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
const evalIn=s=>vm.runInContext(s,ctx);
assert.equal((els.wCharacters.innerHTML.match(/data-name=/g)||[]).length,42);
evalIn('wMode="human";wPicked=["黄四"];wStart()');assert.match(els.wPrivate.innerHTML,/wolf-private-card/);assert.equal(evalIn("wg.players[0].name"),"黄四");
evalIn('wExit();wMode="local";w$("wSize").value="4";w$("wHumans").value="4";wStart()');assert.equal(els.wPrivate.innerHTML,"");assert.match(els.wActions.innerHTML,/端末を渡/);
evalIn('wViewer=wg.turn;wRender()');assert.match(els.wPrivate.innerHTML,/wolf-private-card/);
evalIn('wg.night(wg.turn,wg.nightTargets()[0]?.i??null);wAfter()');assert.equal(els.wPrivate.innerHTML,"");assert.match(els.wActions.innerHTML,/端末を渡/);
evalIn('wExit();wMode="watch";w$("wSize").value="4";wStart()');assert.equal(els.wPrivate.innerHTML,"");assert.equal(evalIn('wg.players.filter(p=>p.human).length'),0);
evalIn('gameSetPaused("wolf-rules",true)');assert.equal(scheduled.size,0);evalIn('gameSetPaused("wolf-rules",false)');assert.equal(scheduled.size,1);
for(let i=0;i<400&&!evalIn("wg.ended");i++){const [id,fn]=scheduled.entries().next().value;scheduled.delete(id);fn()}
assert(evalIn("wg.ended"));assert.match(els.wResult.innerHTML,/勝利/);assert.match(els.wSeats.innerHTML,/人狼/);evalIn('wExit();wMode="local";wPicked=["黄四"];w$("wSize").value="4";w$("wHumans").value="4";w$("wSkills").checked=true;w$("wSkillCutins").checked=true;wStart();wg.startDiscussion();wg.order=wg.alive.map(p=>p.i);wg.pos=0;wg.turn=0;wViewer=0;wg.players[1].hand=["rebut"];wRender()');
assert.match(els.wPrivate.innerHTML,/人心の掌握/);assert.match(els.wSkillActions.innerHTML,/固有能力を使う/);
evalIn('wg.activateSkill(0,1);wSkillAfter()');assert(evalIn("wCutOpen"));assert.equal(els.wCutName.textContent,"人心の掌握");assert.equal(evalIn("wg.turn"),0);evalIn('wCutNext=undefined'.replace('wCutNext=undefined','w$("wCutNext").onclick()'));assert(!evalIn("wCutOpen"));
evalIn('wg.cutinEvents.push({actor:1,kind:"skill",title:"秘密",detail:"結果",privateTo:1});wVisibleEvents(0).length')===0||assert.fail("private skill cutin leaked");
evalIn('wg.players[0].hand=["suspect"];wg.speak(0,"suspect",1);wAfter()');assert(!evalIn("wCutOpen"));assert.equal(els.wPrivate.innerHTML,"");evalIn('w$("wCutSkip").onclick()');assert(!evalIn("wCutOpen"));assert.equal(els.wActions.innerHTML,"");assert(evalIn("wSceneWaiting"));evalIn("while(wSceneWaiting)wAdvanceScene()");assert.match(els.wActions.innerHTML,/端末を渡/);
console.log("Wolf UI: 42 selectable, private role, hotseat handoff, pause, CPU match/result OK");
// 質問は盤面の会話と回答カードで表示。役職カードは拡大でき、対戦を一時停止する。
evalIn('wExit();wMode="local";wPicked=["大发","黄四","帝江","葡萄"];w$("wSize").value="4";w$("wHumans").value="4";wStart();wg.startDiscussion();wg.order=[0,1,2,3];wg.pos=0;wg.turn=0;wg.players[0].hand=["question"];wg.players[1].hand=["rebut"];wViewer=0;wg.speak(0,"question",1);wAfter()');
assert(!evalIn("wCutOpen"));assert.equal(els.wActions.innerHTML,"");assert.equal(els.wPrivate.innerHTML,"");
assert.match(els.wLatestDialogue.innerHTML,/黄四/);assert.match(els.wLatestDialogue.innerHTML,/wolf-vn-next/);
evalIn('wAutoRead=false;wSchedule()');assert.equal(scheduled.size,0);assert(evalIn("wSceneWaiting"));evalIn('wAdvanceScene()');assert.match(els.wActions.innerHTML,/端末を渡/);
evalIn('wViewer=1;wRender()');assert.match(els.wActions.innerHTML,/何と答える/);assert.match(els.wActions.innerHTML,/point:/);assert.match(els.wActions.innerHTML,/反論札1枚/);
assert(!els.wSeats.innerHTML.includes('wolf-revealed-role'));assert.match(els.wRoleGuide.innerHTML,/assets\/roles\/wolf\.webp/);assert.match(els.wRoleGuide.innerHTML,/assets\/roles\/mad\.webp/);
evalIn('wRoleOpen("seer")');assert(els.wRoleDetail.open);assert.equal(els.wRoleDetailImg.src,"assets/roles/seer.webp");assert(evalIn('gamePaused()'));evalIn('w$("wRoleDetail").close();gameSetPaused("wolf-role-card",false)');
evalIn('wg.answer(1,"rebut");wAfter()');assert(!evalIn("wCutOpen"));assert.match(els.wLatestDialogue.innerHTML,/疑い -2/);
console.log("Question answer UI, role-card enlargement, role privacy and no speech modal OK");

// ノベル画面は発言・返事を1件ずつ表示して次のCPU処理を止める。
evalIn('wExit();wMode="human";wPicked=["天禄","黄四","帝江","葡萄"];w$("wSize").value="4";wStart();wg.startDiscussion();wg.order=[0,1,2,3];wg.pos=0;wg.turn=0;wg.players[0].hand=["question"];wCard="question";wTarget=1;wRender()');
assert.match(els.wActions.innerHTML,/wolf-speech-preview/);assert.match(els.wActions.innerHTML,/黄四/);
evalIn('wOpenPrivate()');assert(els.wPrivateDetail.open);assert.match(els.wPrivateDetailBody.innerHTML,/wolf-private-card/);assert(evalIn("gamePaused()"));evalIn('w$("wPrivateDetail").close();gameSetPaused("wolf-private",false)');
evalIn('wg.speak(0,"question",1);wAfter();wAutoRead=false;wSchedule()');assert(evalIn("wSceneWaiting"));assert.equal(scheduled.size,0);assert.equal(els.wActions.innerHTML,"");
evalIn('wAdvanceScene();wg.answer(1,"brief");wAfter()');assert(evalIn("wSceneWaiting"));assert.equal(evalIn("wSceneCurrent.kind"),"answer");assert.match(els.wLatestDialogue.innerHTML,/狼|黄四/);
evalIn('while(wSceneWaiting)wAdvanceScene()');assert(!evalIn("wSceneWaiting"));assert.equal(els.wLatestDialogue.hidden,false);
console.log("Visual novel scene preview, manual progression, privacy modal and named answers OK");
