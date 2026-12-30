"use strict";
const L=id=>document.getElementById(id),escLan=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const LAN_SYMBOLS={poker:"♠",df:"♛",seven:"7",bridge:"♣",snack:"🍪",sweets:"✿",blackjack:"21"};
let roomGame="seven",roomName=rosterPool()[0],role=null,peer=null,channel=null,connected=false,guestName=null,guestPool=[],match=null,view=null,selected=[],pending=false,queryId=0,clock=null,seenEvent="",seenResult="",guestDev=false,shownActions=[];
let relayMode=false,relayAvailable=false,relay=null,relayPoll=null,relaySerial=Promise.resolve(),memberSeats=new Map(),guests=new Map(),relayStarting=false,relayFailures=0,ownSeat=null,matchEpoch=DeerProgress.generation?.()||"";
const status=t=>L("lanStatus").textContent=t;
const setVisible=(id,on)=>L(id).hidden=!on;
const setText=(id,t)=>L(id).textContent=t;
function launchOptions(){
 const base=[["skills","固有スキル",true],["bonds","連携スキル",true],["partner","連携相手を抽選で優遇",true],["cutins","カットイン演出",true]];
 const extras={poker:[["joker","ジョーカー",true],["multiplier","役による配当倍率",false]],df:[["joker","ジョーカー",true],["eight","8切り",true],["seven","7渡し",true],["ten","10捨て",true],["back","11バック",true],["run","階段出し",false],["revolution","革命",true],["spade","スペ3返し",true],["exchange","階級交換",true],["fall","都落ち",true]],seven:[["joker","ジョーカー",false],["tunnel","A↔Kトンネル",false]],bridge:[],snack:[],sweets:[["stack","追加ドロー累積",true],["multi","同数・記号の複数出し",true],["run","連番出し",false],["five","足して5・引いて5",false],["exchange","7・0の手札交換",false],["noFinish","記号上がり禁止",false],["freeBurst","満腹の先出し",false]],blackjack:[["surrender","サレンダー",true],["insurance","保険",true],["double","ダブルダウン",true],["split","スプリット",true]]};
 const rows=roomGame==="blackjack"?base.filter(x=>!["bonds","partner"].includes(x[0])):base;
 L("lanOptions").innerHTML='<label>対戦局数 <select id="lanRounds" '+(["bridge","snack"].includes(roomGame)?"disabled":"")+'>'+[...new Set([1,3,5,7,8,10,15,LAN_GAMES[roomGame].rounds])].sort((a,b)=>a-b).filter(n=>roomGame!=="sweets"||n<=9).map(n=>'<option '+(n===LAN_GAMES[roomGame].rounds?"selected":"")+'>'+n+'</option>').join("")+'</select></label>'+[...rows,...extras[roomGame]].map(([key,label,on])=>'<label><input type="checkbox" data-option="'+key+'" '+(on?"checked":"")+'>'+label+'</label>').join("")+(roomGame==="seven"?'<label>パス上限 <select id="lanPasses"><option>1</option><option selected>3</option><option>5</option></select></label>':"");
 L("lanOptions").onchange=updatePreview;
}
function getOptions(){const o=Object.fromEntries([...L("lanOptions").querySelectorAll("[data-option]")].map(x=>[x.dataset.option,x.checked]));o.rounds=+L("lanRounds").value;o.passes=+(L("lanPasses")?.value||3);if(roomGame==="sweets")o.rules=Object.fromEntries(Object.keys(CT_RULES).map(k=>[k,!!o[k]]));return o}
function drawSetup(){
 L("lanGameChoices").innerHTML=Object.entries(LAN_GAMES).map(([id,g])=>'<button type="button" class="lan-game-choice '+(roomGame===id?"selected":"")+'" data-game="'+id+'" '+(role?"disabled":"")+'><strong>'+LAN_SYMBOLS[id]+'</strong>'+g.title+'<small>2〜'+g.size+'人・空席はCPU</small></button>').join("");
 L("lanGameChoices").querySelectorAll("button").forEach(b=>b.onclick=()=>{roomGame=b.dataset.game;launchOptions();drawSetup()});
 const filter=L("lanSearch").value.trim().toLowerCase();
 L("lanCharacters").innerHTML=rosterCharacters().filter(c=>c.name.toLowerCase().includes(filter)||c.icon.toLowerCase().includes(filter)).map(c=>!rosterAllowed(c.name)?rosterLockedButton(c.name):'<button class="character-option '+(c.name===roomName?"selected":"")+'" type="button" data-name="'+escLan(c.name)+'" '+(role?"disabled":"")+' style="--accent:'+c.color+'"><img src="'+gamePortraitPath(c.name)+'" alt=""><span>'+escLan(c.name)+'</span></button>').join("");
 L("lanCharacters").querySelectorAll("[data-name]").forEach(b=>b.onclick=()=>{if(role||!rosterAllowed(b.dataset.name))return;roomName=b.dataset.name;drawSetup()});updatePreview();
}
function updatePreview(){const sk=lanSkill(roomGame,roomName),o=getOptions();L("lanPreview").innerHTML="<strong>"+escLan(roomName)+" · "+escLan(sk.name)+"</strong><small>"+escLan(sk.desc)+"</small>"+(roomGame==="blackjack"?"<small>ディーラー："+escLan(lanSkill(roomGame,roomName,"dealer").name)+" · "+escLan(lanSkill(roomGame,roomName,"dealer").desc)+"</small>":bondPreview(roomName,roomGame));if(roomGame!=="blackjack")renderBondSetup(L("lanBondSetup"),[roomName,...[...guests.values()].map(g=>g.name)],LAN_GAMES[roomGame].size,o.skills&&o.bonds,o.partner);else L("lanBondSetup").textContent=""}
L("lanIntroArt").innerHTML=["天禄","四不像","福仔"].map(n=>'<img src="'+gamePortraitPath(n)+'" alt="">').join("");launchOptions();drawSetup();L("lanSearch").oninput=drawSetup;
function signalEncode(d){return btoa(unescape(encodeURIComponent(JSON.stringify({type:d.type,sdp:d.sdp}))))}
function signalDecode(s,type){const d=JSON.parse(decodeURIComponent(escape(atob(s.trim()))));if(d.type!==type||typeof d.sdp!=="string"||d.sdp.length>100000)throw Error("コードが正しくありません");return d}
function waitIce(p){return new Promise((resolve,reject)=>{if(p.iceGatheringState==="complete"){resolve();return}const timeout=setTimeout(()=>{p.removeEventListener("icegatheringstatechange",change);reject(Error("接続情報の準備がタイムアウトしました"))},18000);function change(){if(p.iceGatheringState==="complete"){clearTimeout(timeout);p.removeEventListener("icegatheringstatechange",change);resolve()}}p.addEventListener("icegatheringstatechange",change)})}
// 短いコード方式はLANサーバーに接続し、各端末の固有トークンで宛先を分離する。
// 静的サイト／file: では従来のWebRTC直接接続を利用可能。
async function relayRequest(command,data={}){
 const res=await fetch("api/lan/"+command,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),cache:"no-store"});
 const result=await res.json();if(!res.ok||result.error)throw Error(result.error||"部屋サーバーの応答エラー");return result
}
function relayAuth(){return {code:relay.code,token:relay.token}}
function sendTo(id,m){
 if(relayMode&&relay){
  const a=relayAuth();relaySerial=relaySerial.catch(()=>{}).then(()=>relayRequest("send",{...a,to:id,message:m})).catch(e=>{console.error("LAN送信",e);status("送信を再試行してください："+e.message)});return true
 }
 if(channel?.readyState==="open"){channel.send(JSON.stringify(m));return true}return false
}
function send(m){return sendTo(role==="host"?1:0,m)}
function fail(t){connected=false;pending=false;clearTimeout(clock);lanSkipEffects();status(t);setText("lanGameStatus",t);L("lanStart").hidden=true;renderActions()}
function showLobby(rows,capacity,own=0){setVisible("lanLobby",true);L("lanMembers").innerHTML=rows.map(x=>'<div class="lan-member"><img src="'+gamePortraitPath(x.name)+'" alt=""><span>'+escLan(x.name)+'</span><small>'+(x.id===0?"ホスト":x.id===own?"あなた":"参加者")+'</small></div>').join("");setText("lanRoomCount",rows.length+" / "+capacity+"人 · 残りはCPU")}
function lobby(){
 const rows=[{id:0,name:roomName},...[...guests].map(([id,g])=>({id,name:g.name}))];
 showLobby(rows,LAN_GAMES[roomGame].size);
 if(role==="host"){guestName=rows[1]?.name||null;L("lanStart").hidden=rows.length<2||!!match;L("lanStart").disabled=relayStarting;updatePreview();for(const id of guests.keys())sendTo(id,{type:"lobby",rows,game:roomGame})}
}
function handleMessage(id,m){
 try{
 if(role==="host"){
  if(m.type==="hello"&&!match){
   if(m.protocol!==LAN_PROTOCOL){sendTo(id,{type:"notice",message:"バージョンが違います。全端末をv2.18.7に更新してください。"});return}
   const pool=Array.isArray(m.pool)?[...new Set(m.pool.filter(n=>NAMES.includes(n)))]:[];
   if(!DeerProgress.INITIAL.every(n=>pool.includes(n))||!pool.includes(m.name))return;
   const used=new Set([roomName,...[...guests].filter(([k])=>k!==id).map(([,g])=>g.name)]),name=used.has(m.name)?pool.find(n=>!used.has(n)):m.name;
   if(!name||!guests.has(id)&&guests.size>=LAN_GAMES[roomGame].size-1)return;
   guests.set(id,{name,pool,dev:!!m.dev,costume:DeerProgress.COSTUMES?.[m.costume]?.character===name?m.costume:null});guestDev=[...guests.values()].some(g=>g.dev);
   status("接続成功！ "+name+" が参加しました。");sendTo(id,{type:"notice",message:"参加神獣："+name+" · ホストの開始を待っています。"});lobby();return
  }
  const seat=memberSeats.get(id);
  if(!match||seat===undefined)return;
  if(m.type==="resync"){sendSnapshot(seat,id);return}
  if(m.seq!==match.seq){if(["query","action"].includes(m.type))sendSnapshot(seat,id);return}
  if(m.type==="query"&&Array.isArray(m.selected)&&m.selected.length<=52&&m.selected.every(x=>typeof x==="string"&&x.length<=48))replyActions(seat,m.selected,!!m.preview,m.request);
  else if(m.type==="action"&&typeof m.key==="string")execute(seat,m.key)
 }else if(m.type==="state"&&m.protocol===LAN_PROTOCOL&&Number.isInteger(m.seat)&&m.seat>0&&m.seat<m.players?.length&&LAN_GAMES[m.game]&&m.players.every(p=>NAMES.includes(p.name))){
  if(ownSeat!==null&&m.seat!==ownSeat||view&&m.seq<view.seq)return;
  ownSeat=m.seat;acceptView(m)
 }else if(m.type==="actions"&&view&&m.seq===view.seq&&m.request===queryId){pending=false;shownActions=m.actions;renderActions()}
 else if(m.type==="lobby"&&!view&&LAN_GAMES[m.game]&&Array.isArray(m.rows)&&m.rows.length<=LAN_GAMES[m.game].size&&m.rows.every(x=>Number.isInteger(x.id)&&NAMES.includes(x.name)))showLobby(m.rows,LAN_GAMES[m.game].size,relay?.id||1);
 else if(m.type==="notice")status(m.message)
 }catch(err){console.error(err);fail("通信データの処理に失敗しました。")}
}
function hello(){send({type:"hello",name:roomName,pool:rosterPool(),costume:DeerProgress.activeCostume?.(roomName),protocol:LAN_PROTOCOL,dev:!!DeerProgress.devUnlock||!!globalThis.BalanceLab?.active})}
function attach(c){channel=c;c.onopen=()=>{connected=true;status("接続成功！");if(role==="guest")hello()};c.onclose=()=>fail("接続を終了しました。");c.onerror=()=>fail("通信エラー。接続をやり直してください。");c.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}handleMessage(role==="host"?1:0,m)}}
function prepareUI(which){role=which;L("lanHost").disabled=L("lanGuest").disabled=true;L("lanReset").hidden=false;L("lanCopy").disabled=true;L("lanTransport").disabled=true;drawSetup();if(which==="guest")L("lanOptions").querySelectorAll("input,select").forEach(x=>x.disabled=true)}
function prepare(which){if(!window.RTCPeerConnection){status("このブラウザはWebRTCに未対応です。");return false}prepareUI(which);peer=new RTCPeerConnection({iceServers:[]});peer.onconnectionstatechange=()=>{if(["failed","closed","disconnected"].includes(peer.connectionState))fail("接続が切れました。Wi-Fiや接続コードを確認してください。")};L("lanExchange").hidden=false;return true}
function relayLeft(id){
 const old=guests.get(id);if(!old)return;guests.delete(id);
 if(!match){guestDev=[...guests.values()].some(g=>g.dev);lobby();status(old.name+" が退出しました。");return}
 const seat=memberSeats.get(id);memberSeats.delete(id);if(seat!==undefined){match.humanSeats.delete(seat);if(match.g.players[seat])match.g.players[seat].human=false;status(old.name+" が退出したためCPUが代行します。");publish()}
}
async function pollRoom(){
 if(!relay)return;try{
  const r=await relayRequest("poll",relayAuth());if(!relay)return;relayFailures=0;
  for(const e of r.messages){if(e.system==="left"&&role==="host")relayLeft(e.from);else if(e.message)handleMessage(e.from,e.message)}
 }catch(e){if(!relay)return;if(++relayFailures<4){status("部屋との通信を再試行中…");relayPoll=setTimeout(pollRoom,1000);return}fail("部屋への接続が終了しました："+e.message);relay=null;return}
 relayPoll=setTimeout(pollRoom,350)
}
async function relayCreate(){
 prepareUI("host");relayMode=true;status("部屋を作成中…");
 relay=await relayRequest("create",{game:roomGame,protocol:LAN_PROTOCOL});connected=true;L("lanShortCode").textContent=relay.code;setVisible("lanShortHost",true);setVisible("lanLobby",true);lobby();status("6文字の部屋コードを参加者に伝えてください。");pollRoom()
}
async function relayJoin(){
 const code=L("lanShortInput").value.trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(code)){status("英数字6文字の部屋コードを入力してください。");return}
 L("lanShortJoin").disabled=true;try{
  relay=await relayRequest("join",{code,protocol:LAN_PROTOCOL});roomGame=relay.game;launchOptions();prepareUI("guest");relayMode=true;connected=true;setVisible("lanShortGuest",false);setVisible("lanLobby",true);setText("lanRoomCount","部屋 "+code+" · ホストの開始待ち");L("lanMembers").innerHTML='<div class="lan-member"><img src="'+gamePortraitPath(roomName)+'" alt=""><span>'+escLan(roomName)+'</span><small>あなた</small></div>';hello();pollRoom();status("参加しました。ホストの開始を待っています。")
 }catch(e){status(e.message)}finally{L("lanShortJoin").disabled=false}
}
function usingRelay(){return relayAvailable&&L("lanTransport").value==="relay"}
L("lanTransport").onchange=()=>{setVisible("lanShortGuest",false);setText("lanMethodNote",usingRelay()?"6文字コード · 定員まで参加できます。":"直接接続は2端末のみ。長い招待・応答コードを使用します。")};
L("lanHost").onclick=async()=>{try{if(usingRelay()){await relayCreate();return}if(!prepare("host"))return;attach(peer.createDataChannel("deer-games-v11"));status("招待コードを準備中…");await peer.setLocalDescription(await peer.createOffer());await waitIce(peer);L("lanOutput").value=signalEncode(peer.localDescription);setText("lanOutputLabel","① 招待コードを相手に送る");setText("lanInputLabel","② 応答コードを貼り付ける");setText("lanAccept","応答コードを受け取る");L("lanCopy").disabled=false;status("招待コードを送ってください。")}catch(e){fail(e.message)}};
L("lanGuest").onclick=()=>{try{if(usingRelay()){setVisible("lanShortGuest",true);L("lanShortInput").focus();status("ホストの部屋コードを入力してください。");return}if(!prepare("guest"))return;peer.ondatachannel=e=>attach(e.channel);setText("lanInputLabel","① 招待コード");setText("lanOutputLabel","② 応答コードをホストに送る");setText("lanAccept","応答コードを作る");status("招待コードを貼り付けてください。")}catch(e){fail(e.message)}};
L("lanShortJoin").onclick=relayJoin;
L("lanShortInput").onkeydown=e=>{if(e.key==="Enter")relayJoin()};
L("lanShortCopy").onclick=async()=>{try{await navigator.clipboard.writeText(relay.code);status("部屋コードをコピーしました。")}catch{status("表示された6文字を手動で共有してください。")}};
L("lanAccept").onclick=async()=>{try{L("lanAccept").disabled=true;await peer.setRemoteDescription(signalDecode(L("lanInput").value,role==="host"?"answer":"offer"));if(role==="guest"){await peer.setLocalDescription(await peer.createAnswer());await waitIce(peer);L("lanOutput").value=signalEncode(peer.localDescription);L("lanCopy").disabled=false;status("応答コードをホストに送ってください。")}else status("接続中…")}catch(e){status("接続エラー："+e.message);L("lanAccept").disabled=false}};
L("lanCopy").onclick=async()=>{L("lanOutput").select();try{await navigator.clipboard.writeText(L("lanOutput").value);status("コードをコピーしました。")}catch{status("選択したコードを手動でコピーしてください。")}};
function leaveRoom(){if(relay){try{navigator.sendBeacon("api/lan/leave",new Blob([JSON.stringify(relayAuth())],{type:"application/json"}))}catch{}relay=null}clearTimeout(relayPoll);peer?.close()}
L("lanReset").onclick=()=>{leaveRoom();location.reload()};
L("lanLeave").onclick=()=>gameConfirmExit(()=>{leaveRoom();location.reload()},!!view?.finished,"通信対戦から退出します。ホストが退出すると部屋を終了します。",false);
if(typeof window.addEventListener==="function")window.addEventListener("pagehide",leaveRoom);
// 利用可能な通信方式をページの実際の配信元から判定する。
if(typeof fetch==="function"&&location.protocol!=="file:")fetch("api/lan/info",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(r=>{if(r?.service==="deer-shop-lan"&&r.protocol===LAN_PROTOCOL&&!role){relayAvailable=true;L("lanTransport").querySelector('[value="relay"]').disabled=false;L("lanTransport").value="relay";L("lanTransport").onchange()}}).catch(()=>{});
L("lanStart").onclick=async()=>{
 if(!connected||!guests.size||match||relayStarting)return;relayStarting=true;L("lanStart").disabled=true;
 try{
  const o=getOptions(),entries=[...guests].sort((a,b)=>a[0]-b[0]),names=[roomName,...entries.map(([,v])=>v.name)];
  const pool=rosterPool().filter(n=>entries.every(([,v])=>v.pool.includes(n))),size=LAN_GAMES[roomGame].size;
  if(o.skills&&o.bonds&&o.partner)includeBondPartner(names,size,Math.random,pool);
  const rest=pool.filter(n=>!names.includes(n));for(let i=rest.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]]}
  names.push(...rest.slice(0,size-names.length));if(names.length!==size)throw Error("参加者全員に共通する解放済み神獣が不足しています。");
  if(relayMode)await relayRequest("start",{...relayAuth(),members:[0,...entries.map(([k])=>k)]});
  memberSeats=new Map(entries.map(([k],i)=>[k,i+1]));o.humans=entries.length+1;o.costumes=Object.fromEntries([[roomName,DeerProgress.activeCostume?.(roomName)||null],...entries.map(([,g])=>[g.name,g.costume])]);matchEpoch=DeerProgress.generation?.()||"";match=new LanMatch(roomGame,names,o);publish()
 }catch(e){console.error(e);status("対戦を開始できません："+e.message)}finally{relayStarting=false;L("lanStart").disabled=false}
};
function snapshotFor(seat){const v=match.snapshot(seat);v.cutins=match.opt.cutins!==false;v.adjusted=v.adjusted||guestDev;return v}
function sendSnapshot(seat,id){sendTo(id,snapshotFor(seat))}
function publish(){
 if(!match||!connected)return;
 clearTimeout(clock);match.step();
 const a=snapshotFor(0);for(const [id,seat] of memberSeats)sendSnapshot(seat,id);
 if(match.game!=="poker"&&Array.isArray(match.g.events))match.g.events.length=0;
 if(!match.result&&(match.actor===null||!match.humanSeats.has(match.actor)))clock=setTimeout(()=>{try{if(match.cpu()===false)throw Error("CPU進行不可");publish()}catch(e){console.error(e);fail("進行に失敗しました："+e.message)}},650);
 acceptView(a)
}
function replyActions(seat,cards,preview,request){const actions=match.actions(seat,cards,preview);if(seat!==0){const id=[...memberSeats].find(([,v])=>v===seat)?.[0];if(id!==undefined)sendTo(id,{type:"actions",seq:match.seq,request,actions})}else if(request===queryId){pending=false;shownActions=actions;renderActions()}}
function execute(seat,key){try{if(match.execute(seat,key))publish();else if(seat===0)acceptView(snapshotFor(0));else{const id=[...memberSeats].find(([,v])=>v===seat)?.[0];if(id!==undefined)sendSnapshot(seat,id)}}catch(e){console.error(e);fail("操作処理エラー："+e.message)}}
function query(preview=false){if(!view||view.turn!==view.seat||view.result||!connected)return;pending=true;const request=++queryId;renderActions();if(role==="host")replyActions(0,selected,preview,request);else send({type:"query",seq:view.seq,request,selected,preview})}
function doAction(key){if(pending||!connected||!view)return;pending=true;renderActions();if(role==="host")execute(0,key);else send({type:"action",seq:view.seq,key})}
function lanNextRound(){if(!connected||role!=="host"||!match||!match.result||match.finished)return;try{lanSkipEffects();if(match.next())publish()}catch(e){console.error(e);fail("次の局に進めませんでした："+e.message)}}
function lanSelectCard(id){if(!view||!lnOwnTurn(view)||id==null)return;id=String(id);const multi=["df","poker","bridge","sweets"].includes(view.game);selected=selected.includes(id)?selected.filter(x=>x!==id):multi?[...selected,id]:[id];lanUpdateSelection();query()}
function lanUpdateSelection(){const hand=lnEl(LAN_NATIVE_IDS[view.game].hand);hand?.querySelectorAll("button").forEach(b=>{const yes=selected.includes(String(b.dataset.card??b.dataset.id));b.classList.toggle("selected",yes);b.setAttribute("aria-pressed",String(yes))})}
function acceptView(v){
 const changed=view?.matchId!==v.matchId||view?.round!==v.round;if(view?.matchId!==v.matchId)matchEpoch=DeerProgress.generation?.()||"";view=v;pending=false;selected=[];shownActions=v.actions||[];queryId++;
 if(changed)lanSkipEffects();
 renderGame()
}
function renderActions(){try{if(view)lanNativeActions(view)}catch(e){showLanError("操作表示："+e.message)}}
function showLanError(message){console.error(message);const e=L("lanError");e.hidden=false;e.textContent=message+"（ゲーム状態は維持しています。演出を閉じ、状態の再取得をお試しください。）";const b=document.createElement("button");b.className="ghost";b.textContent="状態を再取得";b.onclick=()=>{lanSkipEffects();if(role==="host"&&match)acceptView({...match.snapshot(0),cutins:match.opt.cutins!==false});else if(view)send({type:"resync",seq:view.seq})};e.append(b)}
function renderGame(){
 if(!view)return;const v=view,me=v.players[v.seat];
 L("lanSetup").hidden=true;L("lanGame").hidden=false;L("lanError").hidden=true;
 setText("lanGameTitle",LAN_GAMES[v.game].title+" · 通信対戦");setText("lanGameStatus",connected?"第 "+v.round+" / "+v.rounds+" 局 · "+me.name+(v.adjusted?" · 調整対戦（報酬なし）":" · "+(v.skills?"神獣バトル":"クラシック")):"通信切断");L("lanProgress").style.width=100*v.round/Math.max(1,v.rounds)+"%";
 try{lanNativeRender(v)}catch(e){showLanError("画面表示エラー："+e.message);return}
 try{lanQueueEffects(v)}catch(e){console.error(e);lanSkipEffects()}
 if(v.result){const resultKey=v.matchId+"-"+v.round;if(seenResult!==resultKey){seenResult=resultKey;globalThis.GameAudio?.se("win")}}
 // 報酬は即座に保存するが、演出キューが空になるまで待つ。最後のカットインを破棄しない。
 if(v.finished&&v.result){
  const key=v.matchId+"-"+v.seat;
  if(lanRewardKey!==key){lanRewardKey=key;const r=v.adjusted?{debug:true}:DeerProgress.claim(key,DeerProgress.rankFor(v.game,v.players,v.winners,v.seat),v.players.length,0,matchEpoch);if(r)lanPendingReward={key,r}}
  lanMaybePresentReward()
 }
}

let lanRewardKey="",lanPendingReward=null;
function lanMaybePresentReward(){
 const v=view,p=lanPendingReward;if(!p||!v?.finished||!v.result||p.key!==v.matchId+"-"+v.seat||lanFxBusy||lanFxQueue.length)return;
 lanPendingReward=null;DeerProgress.showResult(p.r,{valid:()=>view?.matchId===v.matchId&&view?.seat===v.seat&&view?.finished&&view?.result})
}
