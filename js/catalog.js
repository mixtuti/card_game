"use strict";
const GAMES=[{id:"poker",name:"ポーカー",symbol:"♠",skills:SKILLS},{id:"df",name:"大富豪",symbol:"♣",skills:DF_SKILLS},{id:"seven",name:"7並べ",symbol:"♥",skills:S7_SKILLS}];
const types={discard:"手札軽減",send:"手札移動",swap:"交換",trick:"交換",split:"同時出し",outrestore:"パス操作",tribute:"階級交換・交換",recycle:"捨て札回収",peek:"情報戦",wild:"特殊配置・変化",counter:"特殊配置・変化",pair:"同時出し",step:"特殊配置・変化",bridge:"特殊配置・変化",chain:"同時出し",extra:"追加手番",lead:"場を流す",clear:"場を流す",lock:"封鎖・縛り",lockall:"封鎖・縛り",skip:"妨害",pressure:"妨害",undo:"妨害",open:"強制配置",revolt:"革命・反転",reverse:"革命・反転",flip:"革命・反転",guard:"防御・救済",fallguard:"防御・救済",revive:"防御・救済",soft:"パス操作",freepass:"パス操作",restore:"パス操作",share:"パス操作",bonus:"得点"};
const $c=id=>document.getElementById(id);
let gameFilter="all";
function skillType(game,sk){if(game.id!=="poker")return types[sk.effect]||"その他";if(sk.canExtraDraw||sk.onExtraDraw||sk.canAttract)return "手札交換";if(/確認|見る|覗|公開/.test(sk.desc))return "情報戦";if(/上がり|ジョーカー/.test(sk.desc))return "特殊条件";return "得点・効果"}
function skillScope(game,sk){return game.id==="poker"?(sk.charges?"match":"repeat"):sk.scope}
function activeSkill(game,sk){return game.id==="poker"?!!(sk.canExtraDraw||sk.onExtraDraw||sk.canPeek||sk.canAttract):sk.when==="active"}
function allowedGames(){return GAMES.filter(g=>gameFilter==="all"||g.id===gameFilter)}
function setKinds(){const sel=$c("catalogKind"),old=sel.value,kinds=[...new Set(allowedGames().flatMap(g=>Object.values(g.skills).map(s=>skillType(g,s))))].sort((a,b)=>a.localeCompare(b,"ja"));sel.innerHTML='<option value="all">すべて</option>'+kinds.map(t=>'<option value="'+t+'">'+t+'</option>').join("");sel.value=kinds.includes(old)?old:"all"}
function renderCatalog(){
 const games=allowedGames(),q=$c("catalogSearch").value.trim().toLowerCase(),kind=$c("catalogKind").value,timing=$c("catalogTiming").value,scope=$c("catalogScope").value;
 let charCount=0,skillCount=0;
 $c("catalogList").classList.toggle("single",gameFilter!=="all");
 $c("catalogList").innerHTML=CHARACTER_CONFIG.map(c=>{
  const entries=games.map(g=>({g,s:g.skills[c.name]})).filter(({g,s})=>s&&(scope==="all"||scope===skillScope(g,s))&&(kind==="all"||kind===skillType(g,s))&&(timing==="all"||(timing==="active")===activeSkill(g,s))&&(!q||[c.name,c.icon,s.name,s.desc,skillType(g,s),g.name].some(x=>x.toLowerCase().includes(q))));
  if(!entries.length)return "";charCount++;skillCount+=entries.length;
  return '<article class="catalog-card" style="--accent:'+c.color+'"><header class="catalog-character"><img src="assets/icons/'+c.icon+'.webp" alt=""><h2>'+c.name+'</h2></header><div class="catalog-skills" style="--columns:'+entries.length+'">'+entries.map(({g,s})=>'<section class="catalog-skill '+g.id+'"><div class="catalog-game">'+g.symbol+' '+g.name+'</div><h3>'+s.name+'</h3><div class="catalog-badges"><span>'+skillType(g,s)+'</span><span>'+(activeSkill(g,s)?(s.effect==="tribute"?"任意・自動発動":"任意発動"):"自動発動")+'</span><span>'+(g.id==="poker"?(s.charges?"試合中"+s.charges+"回":"条件に応じて"):skillLimitLabel(s))+'</span></div><p>'+s.desc+'</p></section>').join("")+'</div></article>'
 }).join("")||'<div class="panel catalog-empty">該当するスキルはありません。検索条件を変えてください。</div>';
 $c("catalogCount").textContent=charCount+" / 32組 · "+skillCount+"件のスキル";
}
document.querySelectorAll(".catalog-tabs button").forEach(b=>b.onclick=()=>{gameFilter=b.dataset.game;document.querySelectorAll(".catalog-tabs button").forEach(x=>x.setAttribute("aria-pressed",x===b));setKinds();renderCatalog()});
$c("catalogSearch").oninput=renderCatalog;$c("catalogKind").onchange=renderCatalog;$c("catalogTiming").onchange=renderCatalog;$c("catalogScope").onchange=renderCatalog;
setKinds();renderCatalog();
