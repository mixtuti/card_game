"use strict";
// 本番ページの実際のUI関数と固定配牌アダプターを接続するDOMスタブテスト。
const fs=require("fs"),path=require("path"),vm=require("vm"),assert=require("assert/strict");
const root=path.resolve(__dirname,"..");
const games={poker:["poker","hand","controls"],df:["daifugo","dfHand","dfControls"],seven:["seven","s7Hand","s7Controls"],bridge:["bridge","brHand","brControls"],snack:["snack","snHand","snControls"],sweets:["sweets","ctHand","ctControls"]};
function makeContext(id,[page,hand,controls],skill=false){
 const html=fs.readFileSync(path.join(root,page+".html"),"utf8"),nodes=new Map(),listeners={},store=new Map(),cutinTitles=[];
 const parseAttrs=s=>Object.fromEntries([...s.matchAll(/([\w-]+)(?:="([^"]*)"|='([^']*)')?/g)].map(m=>[m[1],m[2]??m[3]??""]));
 function node(tag="div",attrs={}){
  const classes=new Set((attrs.class||"").split(" ")),events={};let inner="";
  const x={tagName:tag.toUpperCase(),id:attrs.id||"",value:attrs.value||"",checked:Object.hasOwn(attrs,"checked"),disabled:Object.hasOwn(attrs,"disabled"),hidden:false,open:false,children:[],textContent:"",style:{setProperty(){}},dataset:Object.fromEntries(Object.entries(attrs).filter(([k])=>k.startsWith("data-")).map(([k,v])=>[k.slice(5).replace(/-([a-z])/g,(_,l)=>l.toUpperCase()),v])),classList:{add(c){classes.add(c)},remove(c){classes.delete(c)},contains(c){return classes.has(c)},toggle(c,v){v??=!classes.has(c);v?classes.add(c):classes.delete(c)}},setAttribute(){},append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},before(y){this.beforeNode=y},after(y){this.afterNode=y},contains(y){return this===y||this.children.some(z=>z?.contains?.(y))||(["gameScreen","dfGame","s7Game","brGame","snGame","ctGame"].includes(this.id)&&y?.native===true)},closest(sel){if(sel==="button")return this.tagName==="BUTTON"?this:null;return this},focus(){},remove(){},addEventListener(k,f){events[k]=f},showModal(){this.open=true;const titleId=({cutinDialog:"cutinSkill",dfCutin:"cutinName",s7Cutin:"s7CutName",brCutin:"brCutName",snCutin:"snCutName",ctCutin:"ctCutName"})[this.id];if(titleId)cutinTitles.push(get(titleId).textContent)},close(){this.open=false;events.close?.()},insertAdjacentHTML(pos,s){this.innerHTML+=s},querySelectorAll(sel){return this.children.filter(b=>sel==="button"?b.tagName==="BUTTON":sel===".br-attach"?b.classList?.contains("br-attach"):sel.startsWith("[data-")?Object.hasOwn(b.dataset||{},sel.slice(6,-1).split("=")[0]):false)},querySelector(sel){if(sel.startsWith("#"))return get(sel.split(/[ ,]/)[0].slice(1));return this.querySelectorAll(sel)[0]||null}};
  Object.defineProperty(x,"innerHTML",{get:()=>inner,set:s=>{inner=s; x.children=[...String(s).matchAll(/<button\b([^>]*)>/g)].map(m=>{const b=node("button",parseAttrs(m[1]));b.native=true;if(b.id)nodes.set(b.id,b);return b})}});
  return x
 }
 function get(id){if(!nodes.has(id))nodes.set(id,node("div",{id}));return nodes.get(id)}
 for(const m of html.matchAll(/<([a-z][\w-]*)\b([^>]*\bid="[^"]+"[^>]*)>/g)){const attrs=parseAttrs(m[2]);if(attrs.id)nodes.set(attrs.id,node(m[1],attrs))}
 let guide=null;
 const document={getElementById:get,createElement:tag=>{const x=node(tag);return x},createTextNode:s=>s,querySelectorAll:()=>[],addEventListener(k,fn,capture){if(k==="click"&&capture)listeners.click=fn},documentElement:node("html")};
 // All genuine page-level native action buttons run through capture, just as in a browser.
 const press=b=>{assert.ok(b,"native control missing");let stopped=false;b.native=true;listeners.click({target:b,preventDefault(){},stopImmediatePropagation(){stopped=true}});if(!stopped){if(b.onclick)b.onclick();else if(id==="sweets"&&b.dataset.act)get("ctControls").onclick({target:b})}};
 const ctx=vm.createContext({document,console,assert,URLSearchParams,location:{search:"?tutorial=1"+(skill?"&lesson=skill":""),pathname:"/"+page+".html"},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},sessionStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},confirm:()=>true,takeSelectionPreview:()=>{},placeSelectionPreview:()=>{},turnPortrait:(n,l)=>n+" "+l,victoryPortraits:(ns,l)=>ns.join("・")+l,compactRoundRanking:()=>"<ranking>",setTimeout(fn){queueMicrotask(fn);return 1},clearTimeout(){},performance:{now:()=>0},press,findButton:(key)=>get(controls).children.find(b=>b.id===key||b.dataset.act===key),nativeHand:()=>get(hand).children,findAttach:()=>get("brMelds").children.find(b=>b.classList.contains("br-attach")),guideNext:()=>get(id==="sweets"?"ctHandZone":controls).beforeNode.children[3].children[0],cutinTitles,guideRestart:()=>get(id==="sweets"?"ctHandZone":controls).beforeNode.children[3].children[1],get});
 for(const f of ["tutorial-mode.js","config.js","progress.js","stats-core.js",...(id==="poker"?["poker.js","common-ui.js","game.js"]:[page+"/skills.js","common-ui.js",page+"/engine.js",...(id==="sweets"?["card-renderers.js"]:[]),page+"/ui.js"]),"tutorial-data.js","tutorial-engine.js","tutorial-native.js"]){vm.runInContext(fs.readFileSync(path.join(root,"js",f),"utf8"),ctx,{filename:f})}
 return ctx
}
(async()=>{
 let count=0;
 for(const skill of [false,true])for(const [id,g] of Object.entries(games)){
  const ctx=makeContext(id,g,skill);
  const result=await vm.runInContext(`(async()=>{
   const M=TutorialMode,session=M.getSession();assert.ok(session,"起動失敗");ltValidate(LIVE_TUTORIALS);ltValidate({...LIVE_TUTORIALS,skillGames:undefined});
   for(let i=0;i<300;i++)await Promise.resolve(); const initial=JSON.stringify(session.g.players.map(p=>session.codes(p.hand))), pause=async()=>{for(let i=0;i<300;i++)await Promise.resolve()};
   const buttons={poker:{bet:"dealBtn",exchange:"revealBtn",skill:"peekBtn"},df:{play:"dfPlay",pass:"dfPass",skill:"dfActivate"},seven:{play:"s7Play",pass:"s7Pass",skill:"s7Activate"},bridge:{draw:"brDrawBtn",meld:"brMeldBtn",drop:"brDropBtn",skill:"brSkill"},snack:{choose:"snConfirm"},sweets:{play:"play",draw:"draw",pass:"pass",skill:"skill"}};
   for(const step of session.lesson.steps){
    const action=step.action;assert.equal(M.getStage(),"input");const uses=session.human.uses,handBefore=session.human.hand.length;
    if(action.op==="reveal"){guideNext().onclick()}
    else{
     if(action.cards?.length){
      const btn=findButton(buttons[session.id][action.op]);if(btn&&action.op!=="skill"){const prev=JSON.stringify(session.human.hand);press(btn);await pause();assert.equal(M.getStage(),"input");assert.equal(JSON.stringify(session.human.hand),prev)}
      // Select by real hand-button handlers. ctHand uses an event-delegated handler.
      const used=new Set();
      for(const code of action.cards){const c=session.human.hand.find(c=>ltCode(c,session.id)===code&&!used.has(c.id));assert.ok(c,code);used.add(c.id);
       const b=nativeHand().find(b=>session.id==="poker"?Number(b.dataset.card)===session.human.hand.indexOf(c):String(b.dataset.card??b.dataset.id)===String(c.id));assert.ok(b,session.id+" card "+code);
       if(session.id==="sweets")get("ctHand").onclick({target:b});else b.onclick();
      }
     }
     if(action.declared){get("ctDeclare").onchange({target:{checked:true}})}
     const b=action.op==="attach"?findAttach():findButton(buttons[session.id][action.op]);assert.ok(b,session.id+" "+action.op+" controls "+get(({bridge:"brControls"})[session.id]||"controls").innerHTML+" guide "+get(({bridge:"brControls"})[session.id]||"controls").beforeNode?.children[2]?.textContent);assert.ok(!b.disabled,session.id+" "+action.op+" がクリック不可");press(b);
     if(action.op==="skill"&&session.id==="bridge"){assert.ok(get("brChoice").open);press(get("brChoices").children.find(x=>+x.dataset.choice===action.choice))}
     if(action.op==="skill"&&session.id==="sweets"){assert.ok(get("ctInfo").open);get("ctSkillChoice").value="0";press(get("ctSkillConfirm"))}
    }
    await pause();assert.equal(M.getStage(),"feedback",session.id+" "+action.op+" "+get(({poker:"controls",df:"dfControls",seven:"s7Controls",bridge:"brControls",snack:"snControls",sweets:"ctHandZone"})[session.id]).beforeNode.children[2].textContent);if(session.lesson.skills&&action.op==="skill"){
     const g=session.g,p=session.human;
     if(session.id==="poker"){assert.equal(g.peekCards.length,3);assert.equal(p.uses,uses-1)}
     if(session.id==="df"){assert.equal(p.flip,true);assert.equal(p.uses,uses-1)}
     if(session.id==="seven"){assert.ok(g.board.has("♠5"));assert.ok(!g.board.has("♠6"));assert.equal(p.uses,uses-1)}
     if(session.id==="bridge"){assert.ok(session.codes(p.hand).includes("♦10"));assert.equal(p.hand.length,handBefore+1);assert.equal(p.uses,uses-1)}
     if(session.id==="sweets"){assert.equal(p.hand.length,handBefore-1);assert.ok(!session.codes(p.hand).includes("抹茶2"));assert.equal(g.turn,0)}
    }
    if(session.lesson.skills&&session.id==="snack"&&session.index<2)assert.equal(session.human.points,7);
    guideNext().onclick();await pause();
    if(step.opponentFeedback){assert.equal(M.getStage(),"opponent");guideNext().onclick();await pause()}
   }
   assert.equal(M.getStage(),"done");assert.equal(session.phase,session.id==="poker"?"finish":"result");if(session.lesson.skills){assert.equal(session.g.players[0].name,session.lesson.names[0]);assert.ok(session.g.options?.skills||session.g.skills||session.g.skillsEnabled);
    assert.ok(cutinTitles.includes({poker:"鹿人店のおもてなし",df:"双尾と幻狐",seven:"双尾と幻狐",bridge:"招財宝珠",snack:"鹿人店のおもてなし",sweets:"小さな友の絆"}[session.id]),session.id+" bond cutin: "+cutinTitles.join(",")); const g=session.g,expected={poker:"摩尼宝珠",df:"双尾の連携",seven:"双尾の同調",bridge:"豊穣の種",snack:"月からの差し入れ",sweets:"豊穣のお守り"}[session.id];
    assert.ok(cutinTitles.includes(expected),session.id+" 相手の能力カットイン: "+cutinTitles.join(","));
    if(session.id==="poker"){assert.ok(g.players.find(p=>p.name==="吐宝鼠").gems===1&&g.skillEvents.some(e=>e.actor==="吐宝鼠"&&e.title===expected&&e.delta===0&&e.message.includes("1/2")));assert.ok(g.winners.includes(0))}
    if(session.id==="df"){assert.ok(g.log.some(e=>e.actor===1&&e.skill===expected));assert.equal(g.finish[0],0);assert.ok(g.finished)}
    if(session.id==="seven"){assert.ok(g.log.some(e=>e.actor===1&&e.skill===expected&&e.message.includes(s7Label({s:"♦",n:8}))));assert.equal(g.finish[0],0);assert.ok(g.log.some(e=>e.skill==="双尾と幻狐"));assert.ok(cutinTitles.includes("双尾と幻狐"));assert.ok(g.finished)}
    if(session.id==="bridge"){assert.ok(g.log.some(e=>e.includes("福仔")&&e.includes(expected)));assert.ok(session.codes(g.players[1].hand).includes("♠J"));assert.equal(g.winner,0)}
    if(session.id==="snack"){assert.equal(g.history.length,7);assert.ok(g.finished);assert.ok(g.history[1].events.some(e=>e.name==="兔爷"&&e.skill===expected&&e.message.includes("+3点")));for(const r of [2,5])assert.ok(g.history[r].events.some(e=>e.name==="四不像"&&e.skill==="鹿人店のサービス"&&e.message.includes("+2点")));assert.ok(cutinTitles.includes("鹿人店のサービス"))}
    if(session.id==="sweets"){assert.ok(g.logs.some(e=>e.i===1&&e.text.includes(expected)&&e.text.includes("無効化")));assert.equal(g.history[0].winner,0);assert.ok(g.finished)}
   }assert.equal(GameStats.getRecords().length,0);assert.equal(DeerProgress.exportData().coins,0);assert.equal(DeerProgress.pool().length,8);assert.ok(!DeerProgress.allowed("美美"));
   guideRestart().onclick();assert.equal(JSON.stringify(M.getSession().g.players.map(p=>session.codes(p.hand))),initial);
   return session.lesson.steps.length;
  })()`,ctx);
  count+=result;console.log(id+(skill?" skill":" basic")+": native UI, fixed scenario, no reward, restart OK");
 }
 assert.equal(count,60);console.log("native tutorial: 6 games / 12 lessons / "+count+" steps OK");
})().catch(e=>{console.error(e);process.exitCode=1});
