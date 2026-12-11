// Test: Wiki-Seiten, Handbewertung, Übung «Wer gewinnt?»
// Aufruf aus dem Repo-Ordner: node tests/09_wiki.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
(async()=>{
 const S=process.argv[2]||require('os').tmpdir();
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 13']});
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto('file://'+process.cwd()+'/index.html'); await p.waitForTimeout(400);
 // Bewertung pruefen
 const ev=await p.evaluate(()=>{
  const P=s=>s.split(' ').map(c=>RN.indexOf(c[0])*4+SN.indexOf(c[1]));
  const n=s=>handName(best7(P(s)).s), sc=s=>best7(P(s)).s;
  return {
   royal:n('As Ks Qs Js Ts 2c 3d'), wheel:n('Ah 2c 3d 4s 5h Kd 9c'), wheelSF:n('Ah 2h 3h 4h 5h Kd 9c'),
   fh:n('Jh Js Jd 4c 4s 4d 2c'), quads:n('Qc Qd Qh Qs 7d 7c 2s'), flush:n('Ad Jd 8d 6d 2d Kc Kh'),
   twop:n('Kh Ks 5c 5d 9s 9c 2h'), kick: sc('Ad Kc Ah 9c 7d 4s 2h')>sc('As Qd Ah 9c 7d 4s 2h'),
   board: sc('Qs Jh Kh Kd 9s 9c Ac')===sc('8d 2c Kh Kd 9s 9c Ac'),
   strHi: sc('Ts 9h 8c 7d 6s 2h 2c')>sc('9d 5c 8c 7d 6s 2h 2c'), wheelLow: sc('Ah 2c 3d 4s 5h Kd 9c')<sc('6h 2c 3d 4s 5h Kd 9c')
  };});
 console.log(JSON.stringify(ev));
 await p.click('[data-t=wiki]'); await p.waitForTimeout(200);
 console.log('Liste:', (await p.$$eval('#app .card .ttl',e=>e.map(x=>x.textContent))).join(' | '));
 await p.screenshot({path:S+'/w_list.png',fullPage:true});
 const ids=await p.$$eval('#app [data-a=wikiOpen]',e=>e.map(x=>x.dataset.id));
 for(const id of ids){ await p.evaluate(id=>{stack=[{v:'wiki'},{v:'wikiPage',id}];render();},id);
   const t=await p.textContent('#title'); const w=await p.evaluate(()=>document.documentElement.scrollWidth); console.log(id,t,'breite',w);
   if(['ranking','start','odds','l1'].includes(id)) await p.screenshot({path:S+'/w_'+id+'.png',fullPage:true}); }
 // Weiter-Knopf
 await p.evaluate(()=>{stack=[{v:'wiki'},{v:'wikiPage',id:'l1'}];render();});
 await p.click('text=Weiter: Position'); console.log('Weiter ->',await p.textContent('#title'), 'stack', await p.evaluate(()=>stack.length));
 // Quiz
 await p.evaluate(()=>{stack=[{v:'wiki'},{v:'wikiPage',id:'quiz'}];render();});
 for(let i=0;i<3;i++){ await p.click('[data-a=quizPick][data-k=a]'); const r=await p.textContent('.banner'); console.log('Quiz',i,r.trim(), (await p.$$eval('#app .card .mu',e=>e.map(x=>x.textContent))).join(' / ')); if(i===0) await p.screenshot({path:S+'/w_quiz.png',fullPage:true}); await p.click('[data-a=quizNext]'); }
 console.log('Stand:', await p.textContent('.sub'));
 await ctx.close(); const ctx2=await b.newContext({...devices['iPhone 13'],colorScheme:'dark'}); const p2=await ctx2.newPage();
 await p2.goto('file://'+process.cwd()+'/index.html'); await p2.waitForTimeout(300);
 await p2.evaluate(()=>{stack=[{v:'wiki'},{v:'wikiPage',id:'l4'}];render();}); await p2.screenshot({path:S+'/w_dark.png'});
 console.log('Fehler:',JSON.stringify(errs)); await b.close();
})();
