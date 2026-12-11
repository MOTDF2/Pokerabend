// Test: Pause ohne Sprung des Timers, PKO-Bounty
// Aufruf aus dem Repo-Ordner: node tests/06_pause_pko.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
(async()=>{
 const S=process.argv[2]||require('os').tmpdir();
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 13']});
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); p.on('dialog',d=>{if(d.message().includes('gewinnt'))console.log('Dialog:',d.message());d.accept()});
 await p.goto('file://'+process.cwd()+'/index.html'); await p.waitForTimeout(400);
 const names=['Anna','Beat','Carla','Dario'];
 await p.evaluate(async(names)=>{
  D={members:names.map((n,i)=>({id:'m'+i,name:n})),groups:[groupDefaults({id:'g',name:'Test',memberIds:names.map((n,i)=>'m'+i),buyIn:2000})],sessions:[]};
  G('g').tour.on=true; await save(); go({v:'group',id:'g',sub:'settings'});
 }, names);
 await p.check('input[data-ts=bountyOn]'); await p.selectOption('select[data-ts=bountyType]','pko');
 console.log('Einstellung:', await p.evaluate(()=>JSON.stringify(G('g').tour.bounty)), await p.textContent('label:has([data-ts=bountyAuto])'));
 await p.click('button[data-t=nights]'); await p.click('text=+ Neuer Abend'); await p.click('#sheet button[data-k=tour]'); await p.click('#sheet button[data-a=nsNext]'); await p.click('#sheet button[data-a=createSession]'); await p.waitForTimeout(1200);
 // Pause-Test kurz
 const clk=()=>p.textContent('.clock');
 const before=await clk(); await p.click('.clkbar [data-a=pause]'); await p.waitForTimeout(4000); await p.click('.clkbar [data-a=resume]'); await p.waitForTimeout(1100);
 console.log('Kurze Pause: vorher', before, 'nachher', await clk());
 // lange Pause (simuliert 3 min)
 const b2=await clk(); await p.click('.clkbar [data-a=pause]'); await p.evaluate(()=>{const s=D.sessions[0]; const pz=s.pauses.find(x=>!x.to); pz.from-=180000; if (s.tour.clock.t>pz.from) s.tour.clock.t-=180000;}); await p.waitForTimeout(1100); await p.click('.clkbar [data-a=resume]'); await p.waitForTimeout(1100);
 console.log('Lange Pause: vorher', b2, 'nachher', await clk());
 // PKO: Anna wirft Beat raus, Anna wirft Carla raus, Dario wirft Anna raus -> Dario gewinnt
 const bust=async(n,by)=>{ await p.click(`.pc:has-text("${n}") button[data-a=bust]`); if(by) await p.click(`#sheet .chip:has-text("${by}")`); await p.click('#sheet button[data-a=bustSave]'); };
 await bust('Beat','Anna'); await bust('Carla','Anna');
 console.log('Live Anna:', (await p.textContent('.pc:has-text("Anna") .mu')).trim());
 await bust('Anna','Dario');
 await p.click('button[data-a=tourFinish]'); await p.waitForTimeout(100);
 console.log('Resultat:', await p.evaluate(()=>{const s=D.sessions[0], st=sessStats(s); return s.players.map(x=>`${mName(x.memberId)}:P${x.place}:${x.end}:b${x.bounty||0}`).join(' ')+` | pot ${st.pot} end ${st.endSum}`;}));
 // Fix-Modus gleiche Daten
 console.log('Fix gleiche Daten:', await p.evaluate(()=>{const s=D.sessions[0]; s.tour.bounty.type='fix'; const r=bountyCalc(s,'m3'); s.tour.bounty.type='pko'; return JSON.stringify(r.cash);}));
 // Grossanzeige mit Chips, Blau ersetzt
 await p.evaluate(()=>{A.reopen(); });
 await p.evaluate(()=>{D.sessions[0].tour.cu=['blau']; render();});
 await p.click('.clkbar [data-a=bigOpen]'); await p.waitForTimeout(300);
 console.log('Gross Chips:', await p.$$eval('#big .bigchips b',e=>e.map(x=>x.textContent).join(',')));
 await p.screenshot({path:S+'/big2.png'});
 console.log('Fehler:', JSON.stringify(errs));
 await b.close();
})();
