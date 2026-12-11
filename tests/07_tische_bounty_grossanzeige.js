// Test: Gegner am selben Tisch, Bounty 1/4 automatisch, Grossanzeige mit Chips und Hinweisen
// Aufruf aus dem Repo-Ordner: node tests/07_tische_bounty_grossanzeige.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
(async()=>{
 const S=process.argv[2]||require('os').tmpdir();
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 13']});
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); p.on('dialog',d=>d.accept());
 await p.goto('file://'+process.cwd()+'/index.html'); await p.waitForTimeout(400);
 const names=Array.from({length:27},(_,i)=>'Sp'+String(i+1).padStart(2,'0'));
 await p.evaluate(async(names)=>{
  D={members:names.map((n,i)=>({id:'m'+i,name:n})),groups:[groupDefaults({id:'g',name:'Test',memberIds:names.map((n,i)=>'m'+i),buyIn:2000})],sessions:[]};
  G('g').tour.on=true; await save(); go({v:'group',id:'g',sub:'settings'});
 }, names);
 // Bounty auto
 await p.check('input[data-ts=bountyOn]');
 console.log('Bounty auto:', (await p.textContent('label:has([data-ts=bountyAuto])')).trim(), await p.evaluate(()=>bAmt(G('g').tour)));
 await p.fill('input[data-ts=fee]','30'); await p.dispatchEvent('input[data-ts=fee]','change'); await p.waitForTimeout(100);
 console.log('Einsatz 30:', (await p.textContent('label:has([data-ts=bountyAuto])')).trim(), await p.evaluate(()=>bAmt(G('g').tour)));
 await p.uncheck('input[data-ts=bountyAuto]'); await p.fill('input[data-ts=bountyAmt]','10'); await p.dispatchEvent('input[data-ts=bountyAmt]','change');
 console.log('Manuell:', await p.evaluate(()=>JSON.stringify(G('g').tour.bounty)+' '+bAmt(G('g').tour)));
 console.log('Altdaten:', await p.evaluate(()=>[tourNorm({fee:2000,bounty:{on:true,amt:500}}).bounty.auto, tourNorm({fee:2000,bounty:{on:true,amt:700}}).bounty.auto].join(',')));
 await p.check('input[data-ts=bountyAuto]');
 // Turnier 27 Spieler -> 3 Tische a 9
 await p.click('button[data-t=nights]'); await p.click('text=+ Neuer Abend'); await p.click('#sheet button[data-k=tour]'); await p.click('#sheet button[data-a=nsNext]'); await p.click('#sheet button[data-a=createSession]'); await p.waitForTimeout(200);
 const info = () => p.evaluate(()=>{const s=D.sessions[0], o=tblOcc(s); return Object.keys(o).map(t=>`T${t}:${o[t].length}`).join(' ');});
 // Gegnerliste Raus
 const m0 = await p.evaluate(()=>tblOcc(D.sessions[0])[1][0].memberId);
 await p.click(`.pc button[data-a=bust][data-m=${m0}]`);
 console.log('Raus-Liste:', (await p.textContent('#sheet .lbl')), await p.$$eval('#sheet .chip',e=>e.length), 'alle gleicher Tisch:', await p.evaluate(ids=>ids.every(id=>D.sessions[0].players.find(x=>x.memberId===id).tbl===1), await p.$$eval('#sheet .chip',e=>e.map(x=>x.dataset.id))));
 await p.click('#sheet [data-a=modalClose]');
 await p.click(`.pc button[data-a=allin][data-m=${m0}]`);
 console.log('All-in-Liste:', (await p.textContent('#sheet .lbl')), await p.$$eval('#sheet .chip',e=>e.length));
 await p.click('#sheet button[data-a=modalClose]');
 // Tisch 1: 4 raus -> 5/9/9 -> 2 Wechsel nötig (9->... )
 for (let k=0;k<4;k++){ const m = await p.evaluate(()=>tblOcc(D.sessions[0])[1][0].memberId); await p.click(`.pc button[data-a=bust][data-m=${m}]`); await p.click('#sheet button[data-a=bustSave]'); }
 console.log('Vorher:', await info(), '|', (await p.textContent('.card:has([data-a=tblPlan])')).replace(/\s+/g,' '));
 await p.click('button[data-a=tblPlan]');
 console.log('Plan:', (await p.textContent('#sheet')).replace(/\s+/g,' ').slice(0,400));
 await p.screenshot({path:S+'/bal.png'});
 // Auswahl ändern: Chip an Tisch 2 der nicht gewählt ist
 await p.click('#sheet [data-a=tblSel][data-t="2"]:not(.on) >> nth=0');
 console.log('Nach Auswahl:', (await p.$$eval('#sheet .lbl',e=>e.map(x=>x.textContent).join(' | '))));
 await p.click('#sheet [data-a=tblApply]');
 console.log('Nachher:', await info(), 'Hinweis:', await p.$$eval('[data-a=tblPlan]',e=>e.length), '|', await p.evaluate(()=>D.sessions[0].events.filter(e=>e.type==='tables').pop().txt));
 // Grossanzeige: Color-up + Tische-Hinweis
 for (let k=0;k<5;k++) await p.click('button[data-a=lvMove][data-d="1"]');
 for (let k=0;k<3;k++){ const m = await p.evaluate(()=>tblOcc(D.sessions[0])[2][0].memberId); await p.click(`.pc button[data-a=bust][data-m=${m}]`); await p.click('#sheet button[data-a=bustSave]'); }
 await p.click('.clkbar [data-a=bigOpen]'); await p.waitForTimeout(300);
 console.log('Gross Hinweise:', await p.$$eval('#big .bigtip',e=>e.map(x=>x.textContent).join(' || ')));
 await p.screenshot({path:S+'/big3.png'});
 console.log('Fehler:', JSON.stringify(errs));
 await b.close();
})();
