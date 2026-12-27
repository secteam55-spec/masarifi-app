// Checks the planner: the default plan is the agreed one, and every plan covers the whole mushaf once.
const assert=require("assert"),E=require("../app/src/main/assets/engine.js"),V=require("../app/src/main/assets/videos.js");
const run=(ch={},...a)=>{const c={...E.defaults(),...ch};return E.generate(c,c.start,...a)};
const pages=g=>g.flatMap(r=>r.n.filter(u=>u[1]!==1).map(u=>u[0]));
let g=run();
assert.equal(g.length,1210);assert.equal(g[0].d,"2027-01-16");assert.equal(g[1209].d,"2030-05-09");
assert.equal(g.filter(r=>r.n.length).pop().d,"2030-03-05");
assert.deepEqual(pages(g),E.ORDER);
assert.equal(E.ayat(582),"النبإ 1 - 30");
for(const ch of [{pace:.5},{pace:2},{days:[5]},{firm:false},{near:20,far:30},{days:[0,1,2,3,4,5,6]}]){g=run(ch);assert.deepEqual(pages(g),E.ORDER,JSON.stringify(ch));assert.equal(g[g.length-1].k,"final")}
const pre=E.juzPages(30);g=run({},pre);assert.equal(pages(g).length,604-pre.length);assert(g[0].f.length);
g=run({},E.ORDER);assert.equal(g.filter(r=>r.k==="final").length,60);
assert.equal(Object.keys(V.JUZ_LISTS).length,30);assert.equal(Object.keys(V.PAGE_VIDEOS).length,23);
for(const v of Object.values(V.PAGE_VIDEOS))assert(/^[\w-]{11}$/.test(v),v);
console.log("planner ok");
