/* The planner: turns settings + what is already memorized into one row per day.
   No DOM here, so ci/engine.test.js can run it in node. Dates are "YYYY-MM-DD" strings.

   The mushaf is cut into "atoms": DATA.atoms[i] = [surah, from ayah, to ayah, page, size in
   thousandths of a page, half?]. An atom never crosses a surah or a page, and is at most about
   half a page, so a surah is always memorized from its first ayah on, whatever the order. */
const Engine=(D=>{
  const NEW="new",CATCH="catch",RECITE="recite",FIRM="firm",RAM="r",ADHA="a",FREE="z",FINAL="final";
  const day=s=>Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8))/864e5;
  const str=n=>new Date(n*864e5).toISOString().slice(0,10);
  const wd=n=>(n+4)%7; // 0 = Sunday
  const A=D.atoms,W=i=>A[i][4]/1000,total=ids=>ids.reduce((t,i)=>t+W(i),0);
  const bySurah=Array.from({length:115},()=>[]),byPage=Array.from({length:605},()=>[]);
  A.forEach((a,i)=>{bySurah[a[0]].push(i);byPage[a[3]].push(i)});
  const seq=(a,b)=>Array.from({length:Math.abs(b-a)+1},(_,i)=>a<b?a+i:a-i);
  const ORDERS={rev:seq(114,1),mix:[1,...seq(78,114),...seq(67,77),...seq(58,66),...seq(2,57)]};
  const order=k=>(ORDERS[k]||ORDERS.rev).flatMap(s=>bySurah[s]);
  const juzOf=p=>{let j=0;while(j<30&&D.juz[j]<=p)j++;return j};
  const juzPages=j=>{const e=j<30?D.juz[j]:605,o=[];for(let p=D.juz[j-1];p<e;p++)o.push(p);return o};
  const juzAtoms=j=>juzPages(j).flatMap(p=>byPage[p]);
  const defaults=()=>({start:"2027-01-16",order:"rev",pace:1,days:[6,0,1,2,3],near:10,far:20,firm:true,pre:[],
    breaks:D.breaks.map(([t,from,to],i)=>({id:"b"+i,t,from,to}))});
  const pagesOf=ids=>[...new Set(ids.map(i=>A[i][3]))].sort((a,b)=>a-b);
  const review=ids=>({p:pagesOf(ids),t:describe(ids)});

  /* One day's new portion: whole page-pieces of a surah where the pace allows it, joined with
     what follows while the day stays about the chosen size. */
  function portions(left,pace){
    const items=[];
    for(const i of left){
      const l=items[items.length-1],p=l&&A[l[0]];
      if(pace>=1&&l&&p[0]===A[i][0]&&p[3]===A[i][3])l.push(i);else items.push([i]);
    }
    const out=[];let cur=[],w=0;
    for(const it of items){
      const x=total(it);
      if(cur.length&&(w>=pace*.9||w+x>pace*1.4)){out.push(cur);cur=[];w=0}
      cur=cur.concat(it);w+=x;
    }
    if(cur.length)out.push(cur);
    return out;
  }

  /* base: atoms already memorized, oldest first.
     carry: where the review cycle stood, so changing the plan does not restart it. */
  function generate(cfg,anchor,base=[],carry={}){
    const done=base.slice(),known=new Set(done);
    const queue=portions(order(cfg.order).filter(i=>!known.has(i)),cfg.pace);
    const B=cfg.breaks.map(b=>[b.t,day(b.from),day(b.to)]),on=(t,n)=>B.some(b=>b[0]===t&&b[1]<=n&&n<=b[2]);
    // Index where the last `pages` pages' worth of memorized atoms begins.
    const tail=pages=>{let i=done.length,w=0;while(i>0&&w+W(done[i-1])<=pages+.4)w+=W(done[--i]);return i};
    let since=carry.since||0,firm=carry.firm||0,fin=carry.fin||0,i=0,n=day(anchor),farW=0,cut=0;
    const settle=()=>{const c=tail(cfg.near);while(cut<c)farW+=W(done[cut++])};
    settle();
    let fp=carry.far===undefined?0:Math.max(0,done.slice(0,cut).indexOf(carry.far));
    const rows=[];
    while(rows.length<9000){
      const w=wd(n),adha=on(ADHA,n);
      const row={d:str(n),k:"",n:[],r:null,f:null,z:{since,firm,fin,far:done[fp>=cut?0:fp]}};
      if(i>=queue.length&&!adha){
        if(fin>=60)break;
        row.k=FINAL;row.f=review(juzAtoms(fin%30+1));fin++;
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
      if(row.k===RECITE){const s=done.slice(tail(cfg.pace*cfg.days.length));if(s.length)row.r=review(s)}
      else{
        const s=done.slice(cut);if(s.length)row.r=review(s);
        if(row.k!==ADHA&&cut){
          const goal=Math.min(cfg.far,farW/6),take=[];let t=0;
          if(fp>=cut)fp=0;
          while(fp<cut&&t<goal){t+=W(done[fp]);take.push(done[fp++])}
          row.f=review(take);
        }
      }
      if(row.k===NEW){row.n=queue[i++];done.push(...row.n);since+=total(row.n);settle()}
      rows.push(row);n++;
    }
    return rows;
  }

  const name=s=>D.surahs[s-1][0];
  /* "النازعات 1 - 15، ..." for a list of atoms, in the order given. */
  function label(ids){
    const o=[];
    for(const i of ids){
      const [s,a,b,,,h]=A[i],l=o[o.length-1];
      if(l&&l[0]===s&&(l[2]===a-1||l[2]===b)){l[2]=b;l[3]=l[3]&&h&&l[1]===b?0:l[3]}else o.push([s,a,b,h||0]);
    }
    return o.map(([s,a,b,h])=>a===1&&b===D.surahs[s-1][1]?name(s)+(o.length>1?"":" كاملة"):name(s)+" "+(a===b?a:a+" - "+b)+(h?h===1?" (نصها الأول)":" (نصها التاني)":"")).join("، ");
  }
  function range(ps){
    const o=[];
    for(const p of ps){const l=o[o.length-1];if(l&&p===l[1]+1)l[1]=p;else o.push([p,p])}
    return o.map(([a,b])=>a===b?""+a:a+"-"+b).join(" ، ");
  }
  /* What to review, by name: each surah with its ayat, or "from ... to ..." when there are many. */
  function describe(ids){
    const l=label(ids).split("، ");
    return l.length<=5?l.join("، "):`من ${l[0]} إلى ${l[l.length-1]}`;
  }
  const names=v=>v.t||describe(v.p.flatMap(p=>byPage[p]));
  return {NEW,CATCH,RECITE,FIRM,RAM,ADHA,FREE,FINAL,ORDERS,A,total,byPage,bySurah,order,portions,day,str,wd,juzOf,juzPages,juzAtoms,pagesOf,defaults,generate,label,range,describe,names};
})(typeof DATA!=="undefined"?DATA:require("./data.js"));
if(typeof module!=="undefined")module.exports=Engine;
