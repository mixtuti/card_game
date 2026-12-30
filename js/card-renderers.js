"use strict";
const CT_MARKS={skip:"Ⅱ",reverse:"↶",draw2:"+2",share:"+1",wild:"✿",burst:"+3"};
const CT_ART={skip:"dafa",reverse:"bajin",draw2:"tianlu",share:"sibuxiang",wild:"panhu",burst:"taotao"};
function ctCardHTML(c,button=false,selected=false,can=false,disabled=false){
 const mark=c.kind==="number"?c.num:CT_MARKS[c.kind],flavor=c.color?CT_COLORS[c.color]:{name:"自由",mark:"◇"},tag=button?"button":"div";return '<'+tag+' class="ct-card '+(c.color||"wild")+(selected?" selected":"")+(can?" can-play":"")+'" '+(button?'type="button" data-card="'+c.id+'" aria-pressed="'+selected+'" '+(disabled?"disabled":""):"")+' aria-label="'+String(ctLabel(c)).replace(/&/g,"&amp;").replace(/"/g,"&quot;")+'"><small>'+flavor.name+' '+flavor.mark+'</small>'+(c.kind==="number"?'<i class="ct-flavor-art" aria-hidden="true"></i>':'<img class="ct-action-art" alt="" src="'+(globalThis.DeerProgress?.sweetsArt(c.kind,"assets/icons/"+CT_ART[c.kind]+".webp")||"assets/icons/"+CT_ART[c.kind]+".webp")+'">')+'<b>'+mark+'</b><span>'+(c.kind==="number"?flavor.mark:CT_ACTIONS[c.kind])+'</span></'+tag+'>'
}
