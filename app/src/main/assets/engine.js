/* The planner: turns settings + what is already memorized into one row per day.
   No DOM here, so ci/engine.test.js can run it in node. Dates are "YYYY-MM-DD" strings. */
const Engine=(D=>{
  const NEW="new",CATCH="catch",RECITE="recite",FIRM="firm",RAM="r",ADHA="a",FREE="z",FINAL="final";
  const day=s=>Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8))/864e5;
  const str=n=>new Date(n*864e5).toISOString().slice(0,10);
  const wd=n=>(n+4)%7; // 0 = Sunday
  // Order of memorizing: Fatiha, juz 30, 29, 28, then from Baqarah on.
  const ORDER=[1];
  for(const [a,b] of [[582,604],[562,581],[542,561],[2,541]])for(let p=a;p<=b;p++)ORDER.push(p);
  const juzOf=p=>{let j=0;while(j<30&&D.juz[j]<=p)j++;return j};
  const juzPages=j=>{const e=j<30?D.juz[j]:605,o=[];for(let p=D.juz[j-1];p<e;p++)o.push(p);return o};
  const defaults=()=>({start:"2027-01-16",pace:1,days:[6,0,1,2,3],near:10,far:20,firm:true,pre:[],
    breaks:D.breaks.map(([t,from,to],i)=>({id:"b"+i,t,from,to}))});

  /* base: pages already memorized, oldest first. half: pages whose first half is done.
     carry: where the review cycle stood, so changing the plan does not restart it. */
  function generate(cfg,anchor,base=[],half=[],carry={}){
    const done=base.slice(),known=new Set(done),queue=[];
    for(const p of ORDER){
      if(known.has(p))continue;
      if(half.includes(p))queue.push([p,2]);
      else if(cfg.pace<1)queue.push([p,1],[p,2]);
      else queue.push([p,0]);
    }
    const B=cfg.breaks.map(b=>[b.t,day(b.from),day(b.to)]),on=(t,n)=>B.some(b=>b[0]===t&&b[1]<=n&&n<=b[2]);
    const perDay=Math.max(1,cfg.pace),week=Math.max(1,Math.ceil(cfg.pace*cfg.days.length));
    let since=carry.since||0,firm=carry.firm||0,fin=carry.fin||0,i=0,n=day(anchor);
    let fp=carry.far?Math.max(0,done.slice(0,Math.max(0,done.length-cfg.near)).indexOf(carry.far)):0;
    const rows=[];
    while(rows.length<9000){
      const w=wd(n),adha=on(ADHA,n);
      const pool0=done.slice(0,Math.max(0,done.length-cfg.near));
      const row={d:str(n),k:"",n:[],r:[],f:[],z:{since,firm,fin,far:pool0[fp>=pool0.length?0:fp]}};
      if(i>=queue.length&&!adha){
        if(fin>=60)break;
        row.k=FINAL;row.f=juzPages(fin%30+1);fin++;
        rows.push(row);n++;continue;
      }
      if(on(RAM,n)){row.k=RAM;since=0;firm=0}
      else if(adha)row.k=ADHA;
      else if(on(FREE,n))row.k=FREE;
      else{
        if(cfg.firm&&w===6&&since>=60&&!firm){firm=7;since=0}
        if(firm){row.k=FIRM;firm--}
        else if(cfg.days.includes(w))row.k=NEW;
        else row.k=w===5?RECITE:CATCH;
      }
      const last=done.slice(-cfg.near),pool=pool0;
      if(row.k===RECITE)row.r=done.slice(-week);
      else{
        row.r=last;
        if(row.k!==ADHA&&pool.length){
          const k=Math.min(cfg.far,Math.ceil(pool.length/6));
          if(fp>=pool.length)fp=0;
          row.f=pool.slice(fp,fp+k);fp+=k;
        }
      }
      if(row.k===NEW)for(let c=0;c<perDay&&i<queue.length;c++){
        const u=queue[i++];row.n.push(u);
        if(u[1]!==1)done.push(u[0]);
        since+=u[1]?.5:1;
      }
      rows.push(row);n++;
    }
    return rows;
  }

  const name=s=>D.surahs[s-1][0];
  function ayat(p){
    const [a,b,c,d]=D.pages[p-1];
    if(a===c)return `${name(a)} ${b} - ${d}`;
    if(b===1&&d===D.surahs[c-1][1])return c-a>1?`${name(a)} إلى ${name(c)} (كاملة)`:`${name(a)} و${name(c)} (كاملتان)`;
    return `${name(a)} ${b} إلى ${name(c)} ${d}`;
  }
  function range(ps){
    const o=[];
    for(const p of ps){const l=o[o.length-1];if(l&&p===l[1]+1)l[1]=p;else o.push([p,p])}
    return o.map(([a,b])=>a===b?""+a:a+"-"+b).join(" ، ");
  }
  return {NEW,CATCH,RECITE,FIRM,RAM,ADHA,FREE,FINAL,ORDER,day,str,wd,juzOf,juzPages,defaults,generate,ayat,range};
})(typeof DATA!=="undefined"?DATA:require("./data.js"));
if(typeof module!=="undefined")module.exports=Engine;
