const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const ctx=vm.createContext({console,assert});
vm.runInContext(fs.readFileSync(path.join(__dirname,"../js/config.js"),"utf8"),ctx);
console.log(vm.runInContext(`(()=>{
 const seeded=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
 const pickUniform=(names,cap,rng)=>{
  const pool=NAMES.filter(n=>!names.includes(n));
  while(names.length<cap)names.push(pool.splice(Math.floor(rng()*pool.length),1)[0]);
  return names
 };
 const partners=bondPriorityCandidates(["美美"]);
 assert(partners.size===1&&partners.has("核桃")&&!partners.has("福仔")&&!partners.has("翔太"));
 const N=10000,results=[];
 for(const cap of [4,5]){
  const r1=seeded(183+cap),r2=seeded(183+cap),freq={},ordinaryFreq={},rosters=new Set();let partnerHits=0,ordinaryHits=0,allChain=0;
  for(let i=0;i<N;i++){
   const a=includeBondPartner(["美美"],cap,r1),b=pickUniform(["美美"],cap,r2);
   assert(a.length===cap&&a[0]==="美美"&&new Set(a).size===cap);
   rosters.add(a.slice(1).sort().join(","));
   for(const n of a.slice(1))freq[n]=(freq[n]||0)+1;
   for(const n of b.slice(1))ordinaryFreq[n]=(ordinaryFreq[n]||0)+1;
   if(a.includes("核桃"))partnerHits++;
   if(b.includes("核桃"))ordinaryHits++;
   if(["核桃","福仔","翔太"].every(n=>a.includes(n)))allChain++;
  }
  assert(Object.keys(freq).length===NAMES.length-1);
  assert(partnerHits>ordinaryHits*3&&partnerHits<N*.8&&partnerHits>0);
  // 連鎖先の福仔・翔太も他の非優遇候補と同程度に抽選されること。
  const counts=Object.entries(freq).filter(([n])=>n!=="核桃").map(([,v])=>v);
  const average=counts.reduce((a,b)=>a+b)/counts.length;
  assert(Math.abs(freq["福仔"]-average)<average*.15&&Math.abs(freq["翔太"]-average)<average*.15);
  assert(rosters.size>500&&allChain<N*.03);
  results.push({人数:cap,試行:N,通常抽選:ordinaryHits,連携優先:partnerHits,連鎖4名同卓:allChain,異なる組み合わせ:rosters.size,核桃:freq["核桃"],福仔:freq["福仔"],翔太:freq["翔太"]});
 }
 const rng=seeded(999);for(let i=0;i<1000;i++){
  const manual=["福仔","美美"],a=includeBondPartner(manual.slice(),5,rng);
  assert(a[0]==="福仔"&&a[1]==="美美"&&new Set(a).size===5);
  const random=includeBondPartner([],5,rng);
  assert(random.length===5&&new Set(random).size===5)
 }
 const full=["美美","天禄","二两","八斤"];assert(JSON.stringify(includeBondPartner(full.slice(),4,rng))===JSON.stringify(full));
 assert(bondSetupText(["美美"],4,true,true).includes("参加確定ではありません"));
 assert(!bondSetupText(["美美"],4,true,true).includes("福仔"));
 assert(bondSetupText(["美美"],4,true,false).includes("通常のランダム抽選"));
 return results
})()`,ctx));
