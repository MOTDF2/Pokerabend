// Test: Tische: Auslosung, Ausgleichen, Tisch auflösen, Finaltisch
// Aufruf aus dem Repo-Ordner: node tests/05_tische.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
(async()=>{
 const S=process.argv[2]||require('os').tmpdir();
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 13']});
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); p.on('dialog',d=>d.accept());
 await p.goto('file://'+process.cwd()+'/index.html'); await p.waitForTimeout(400);
 const names=Array.from({length:21},(_,i)=>'Spieler'+String(i+1).padStart(2,'0'));
 await p.evaluate(async(names)=>{
  D={members:names.map((n,i)=>({id:'m'+i,name:n})),groups:[groupDefaults({id:'g',name:'Test',memberIds:names.slice(0,18).map((n,i)=>'m'+i),buyIn:2000})],sessions:[]};
  G('g').tour.on=true; await save(); go({v:'group',id:'g'});
 }, names);
 await p.click('text=+ Neuer Abend'); await p.click('#sheet button[data-k=tour]');
 await p.click('#sheet button[data-a=nsNext]');
 console.log('Schritt 2 Tische:', (await p.textContent('#sheet .li:has-text("Tische")')).replace(/\s+/g,' '));
 await p.click('#sheet button[data-a=createSession]'); await p.waitForTimeout(200);
 console.log('Toast:', await p.textContent('#toast'));
 const info = () => p.evaluate(()=>{const s=D.sessions[0], o=tblOcc(s); return 'tbls '+s.tour.tbls.join(',')+' | '+Object.keys(o).map(t=>`T${t}:${o[t].length}`).join(' ')+' | ok '+s.players.filter(x=>!x.out).every(x=>x.tbl&&x.seat)+' dup '+Object.values(o).some(a=>new Set(a.map(x=>x.seat)).size!==a.length);});
 console.log('Start:', await info());
 console.log('Überschriften:', await p.$$eval('#app h3',e=>e.map(x=>x.textContent).join(' | ')));
 await p.screenshot({path:S+'/tbl1.png'});
 // 2 Spieler von Tisch 1 raus
 const bustAt = async (t, n) => { for (let k=0;k<n;k++){ const m = await p.evaluate(t=>tblOcc(D.sessions[0])[t][0].memberId, t); await p.click(`.pc button[data-a=bust][data-m=${m}]`); await p.click('#sheet button[data-a=bustSave]'); } };
 await bustAt(1,2);
 console.log('Nach 2 raus T1:', await info(), '| Hinweis:', (await p.textContent('.card:has([data-a=tblPlan])')).replace(/\s+/g,' '));
 await p.click('button[data-a=tblPlan]'); console.log('Plan:', (await p.textContent('#sheet')).replace(/\s+/g,' ').slice(0,300));
 await p.screenshot({path:S+'/tbl_plan.png'});
 await p.click('#sheet button[data-a=tblApply]');
 console.log('Nach Ausgleich:', await info(), '| Hinweis:', await p.$$eval('[data-a=tblPlan]',e=>e.length));
 // Rebuy eines Ausgeschiedenen
 await p.click('.card.gone button[data-a=tRebuy] >> nth=0'); console.log('Rebuy Toast:', await p.textContent('#toast')); console.log('Nach Rebuy:', await info());
 // Dazustossen 3 neue
 await p.click('button[data-a=addPlayers]'); for (const n of ['Spieler19','Spieler20','Spieler21']) await p.click(`#sheet .chip:has-text("${n}")`); await p.click('#sheet button[data-a=addPlayersSave]');
 console.log('Dazu Toast:', await p.textContent('#toast')); console.log('Nach Dazu:', await info());
 // Bis Tisch auflösen
 let adv; for (let k=0;k<12;k++){ adv = await p.evaluate(()=>JSON.stringify(tableAdvice(D.sessions[0]))); if (adv.includes('break')) break; const t = await p.evaluate(()=>{const o=tblOcc(D.sessions[0]);return Object.keys(o).sort((a,b)=>o[b].length-o[a].length)[0];}); await bustAt(Number(t),1); }
 console.log('Auflösen-Hinweis:', adv, await info());
 await p.click('button[data-a=tblPlan]'); console.log('Plan auflösen:', (await p.textContent('#sheet .card.list')).replace(/\s+/g,' ').slice(0,200)); await p.click('#sheet button[data-a=tblApply]');
 console.log('Nach Auflösen:', await info());
 // bis Finaltisch
 for (let k=0;k<20;k++){ adv = await p.evaluate(()=>JSON.stringify(tableAdvice(D.sessions[0]))); if (adv.includes('final')) break; if (adv.includes('balance')||adv.includes('break')) { await p.click('button[data-a=tblPlan]'); await p.click('#sheet button[data-a=tblApply]'); continue; } const t = await p.evaluate(()=>{const o=tblOcc(D.sessions[0]);return Object.keys(o).sort((a,b)=>o[b].length-o[a].length)[0];}); await bustAt(Number(t),1); }
 console.log('Final-Hinweis:', adv, await info());
 await p.click('button[data-a=tblPlan]'); await p.click('#sheet button[data-a=tblApply]');
 console.log('Nach Final:', await info(), '| Toast', await p.textContent('#toast'), '| h3', await p.$$eval('#app h3',e=>e.map(x=>x.textContent).join(' | ')));
 await p.screenshot({path:S+'/tbl_final.png'});
 // Sitzplan + Platz wechseln
 await p.evaluate(()=>A.seatPlan()); console.log('Sitzplan:', (await p.textContent('#sheet .sub')));
 await p.screenshot({path:S+'/tbl_plan2.png'}); await p.click('#sheet [data-a=modalClose]');
 await bustAt(1,1);
 const m0 = await p.evaluate(()=>tblOcc(D.sessions[0])[D.sessions[0].tour.tbls[0]][0].memberId);
 await p.click(`.pc button[data-a=pmenu][data-m=${m0}]`); await p.click('#sheet [data-a=seatMove]'); await p.click('#sheet [data-a=seatMoveSave]:not(.on) >> nth=0');
 console.log('Platz gewechselt:', await info(), await p.evaluate(()=>D.sessions[0].events.filter(e=>e.type==='tables').map(e=>e.txt.slice(0,60)).join(' || ')));
 // Tische aus -> keine Badges
 await p.evaluate(()=>{D.sessions[0].tour.tables.on=false; render();}); console.log('Aus: Sitz-Badges', await p.$$eval('.badge:text-matches("Sitz")',e=>e.length));
 // Alte Session ohne tables
 console.log('Alt:', await p.evaluate(()=>{const s=JSON.parse(JSON.stringify(D.sessions[0])); s.id='x'; delete s.tour.tables; delete s.tour.tbls; s.players.forEach(p=>{delete p.tbl;delete p.seat}); D.sessions.push(s); normSessions(); fixSeats(s); return s.tour.tables.on+' '+s.tour.tbls+' '+s.players.filter(p=>!p.out).every(p=>p.seat);}));
 console.log('Fehler:', JSON.stringify(errs));
 await b.close();
})();
