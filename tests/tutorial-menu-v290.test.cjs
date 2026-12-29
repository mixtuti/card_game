"use strict";
// メニューのDOM、基本・能力練習への遷移先と全素材の存在を確認。
const fs=require("fs"),path=require("path"),vm=require("vm"),assert=require("assert/strict"),root=path.resolve(__dirname,"..");
const node=tag=>({tag,children:[],append(...children){this.children.push(...children)}});
const list=node("section"),html=fs.readFileSync(path.join(root,"tutorial.html"),"utf8"),css=fs.readFileSync(path.join(root,"css/tutorial-native.css"),"utf8");
assert.ok(html.includes('class="tutorial-menu-grid"'));assert.ok(!html.includes('class="collection-grid"'));assert.ok(html.includes('unified-topbar'));
assert.match(css,/\.tutorial-menu-grid\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);assert.match(css,/@media\(max-width:900px\).*repeat\(2,minmax\(0,1fr\)\)/);assert.match(css,/@media\(max-width:570px\).*grid-template-columns:minmax\(0,1fr\)/);
const ctx=vm.createContext({console,assert,URLSearchParams,location:{search:""},document:{createElement:node,getElementById:()=>list}});
for(const f of ["tutorial-data.js","tutorial-ui.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",f),"utf8"),ctx,{filename:f});
function walk(n){return [n,...n.children.flatMap(walk)]}
assert.equal(list.children.length,7);
for(const card of list.children.slice(0,6)){const nodes=walk(card),links=nodes.filter(x=>x.tag==="a");assert.equal(links.length,2);assert.ok(links[0].href.endsWith("?tutorial=1"));assert.ok(links[1].href.endsWith("?tutorial=1&lesson=skill"));assert.ok(links.every(l=>fs.existsSync(path.join(root,l.href.split("?")[0]))));for(const img of nodes.filter(x=>x.tag==="img"))assert.ok(fs.existsSync(path.join(root,img.src)),img.src)}
assert.equal(walk(list.children[6]).filter(x=>x.tag==="a").length,6);console.log("Tutorial menu: seven responsive cards, 18 lesson links, assets OK");
