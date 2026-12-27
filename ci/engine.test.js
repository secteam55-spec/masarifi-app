// Checks the planner: every plan covers the whole mushaf once, each surah from its beginning.
const assert=require("assert"),D="../app/src/main/assets/",E=require(D+"engine.js"),L=require(D+"legacy.js"),V=require(D+"videos.js"),DATA=require(D+"data.js");
const run=(ch={},...a)=>{const c={...E.defaults(),...ch};return E.generate(c,c.start,...a)};
const got=g=>g.flatMap(r=>r.n);
// The atoms tile the mushaf: every ayah once (an ayah longer than half a page comes as two halves).
let next=[1,1];
E.A.forEach(([s,a,b,p,,h])=>{if(h===2)return;assert.deepEqual([s,a],next);assert(a<=b);
  const [s0,a0,s1,b1]=DATA.pages[p-1];assert((s>s0||s===s0&&a>=a0)&&(s<s1||s===s1&&b<=b1));
  next=b===DATA.surahs[s-1][1]?[s+1,1]:[s,b+1]});
assert.deepEqual(next,[115,1]);
let g=run();
assert.equal(g.length,1210);assert.equal(g[0].d,"2027-01-16");assert.equal(E.label(g[0].n),"الناس، الفلق، الإخلاص");
assert.equal(g[g.length-1].d,"2030-05-09");assert.equal(g.filter(r=>r.n.length).pop().d,"2030-03-05");
assert.deepEqual(got(g),E.order("rev"));
const seen=[...new Set(got(g).map(i=>E.A[i][0]))];assert.deepEqual(seen,E.ORDERS.rev);
for(const ch of [{pace:.5},{pace:2},{order:"mix"},{days:[5]},{firm:false},{near:20,far:30},{days:[0,1,2,3,4,5,6]}]){
  g=run(ch);assert.deepEqual(got(g),E.order(ch.order||"rev"),JSON.stringify(ch));assert.equal(g[g.length-1].k,"final");
  const p=ch.pace||1;for(const r of g)assert(E.total(r.n)<=Math.max(p*1.41,.75),r.d)}
// Nothing memorized goes too long without review while memorizing.
g=run();{const last={};let worst=0;const stop=g.findIndex(r=>r.k==="final");
  g.slice(0,stop).forEach((r,i)=>{for(const p of [...E.pagesOf(r.n),...(r.r?r.r.p:[]),...(r.f?r.f.p:[])]){if(last[p]!==undefined)worst=Math.max(worst,i-last[p]);last[p]=i}});
  assert(worst<=40,"longest gap "+worst);console.log("longest gap",worst,"days")}
const pre=E.juzAtoms(30);g=run({},pre);assert.equal(got(g).length,E.A.length-pre.length);assert(g[0].f&&g[0].r);
g=run({},E.order("rev"));assert.equal(g.filter(r=>r.k==="final").length,60);
assert.equal(L.generate(L.defaults(),"2027-01-16").length,1210); // the version 1.1 plan, for its saved progress
assert.equal(Object.keys(V.JUZ_LISTS).length,30);assert.equal(Object.keys(V.PAGE_VIDEOS).length,23);
g=run();for(const x of g)for(const v of [x.r,x.f])if(v)assert(v.t&&/[ء-ي]/.test(v.t),x.d);
assert.equal(g[1].r.t,"الناس، الفلق، الإخلاص");
console.log("planner ok");
