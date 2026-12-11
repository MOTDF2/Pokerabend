// Test: Add-on und Bounty (Fix), Preispool und Auszahlung
// Aufruf aus dem Repo-Ordner: node tests/04_addon_bounty.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
(async()=>{
 const S=process.argv[2]||require('os').tmpdir();
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 13']});
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); p.on('dialog',d=>{console.log('Dialog:',d.message());d.accept()});
 await p.goto('file://'+process.cwd()+'/index.html'); await p.waitForTimeout(400);
 const names=['Anna','Beat','Carla','Dario','Eva','Fabio'];
 await p.evaluate(async(names)=>{
  D={members:names.map((n,i)=>({id:'m'+i,name:n})),groups:[groupDefaults({id:'g',name:'Test',memberIds:names.map((n,i)=>'m'+i),buyIn:2000})],sessions:[]};
  await save(); go({v:'group',id:'g',sub:'settings'});
 }, names);
 await p.check('input[data-ts=on]');
 console.log('Abschnitte:', await p.$$eval('#app h3',e=>e.map(x=>x.textContent.replace('ⓘ','')).join(' | ')));
 await p.check('input[data-ts=addonOn]'); await p.check('input[data-ts=bountyOn]'); console.log('Auto-Bounty:', await p.evaluate(()=>bAmt(G('g').tour)), (await p.textContent('label:has([data-ts=bountyAuto])')).trim()); await p.uncheck('input[data-ts=bountyAuto]');
 await p.fill('input[data-ts=bountyAmt]','25'); await p.dispatchEvent('input[data-ts=bountyAmt]','change');
 console.log('Bounty >= Einsatz abgelehnt:', await p.textContent('#toast'), await p.evaluate(()=>G('g').tour.bounty.amt));
 await p.fill('input[data-ts=bountyAmt]','5'); await p.dispatchEvent('input[data-ts=bountyAmt]','change');
 console.log('Gruppe:', await p.evaluate(()=>JSON.stringify([G('g').tour.addon,G('g').tour.bounty,G('g').tour.colorUp])));
 console.log('ColorUp L1/L6/L11:', await p.evaluate(()=>{const t=G('g').tour; return [0,5,10].map(i=>colorUpList(t,i).map(x=>x.c.name).join('+')||'-').join(' | ');}));
 await p.click('button[data-t=nights]'); await p.click('text=+ Neuer Abend');
 await p.click('#sheet button[data-k=tour]'); await p.click('#sheet button[data-a=nsNext]'); await p.click('#sheet button[data-a=createSession]'); await p.waitForTimeout(200);
 console.log('Pool live:', (await p.textContent('.sum')).replace(/\s+/g,' '), '|', (await p.textContent('.card:has(.clock) > .mu')).trim());
 // Fabio raus durch Anna, Rebuy
 const bust=async(n,by)=>{ await p.click(`.pc:has-text("${n}") button[data-a=bust]`); if(by) await p.click(`#sheet .chip:has-text("${by}")`); await p.click('#sheet button[data-a=bustSave]'); };
 await bust('Fabio','Anna'); await p.click('.card.gone:has-text("Fabio") button[data-a=tRebuy]');
 // Level 4 -> Add-on
 for(let i=0;i<3;i++) await p.click('button[data-a=lvMove][data-d="1"]');
 console.log('Add-on Karte:', (await p.textContent('.card:has([data-a=tAddon])')).replace(/\s+/g,' '));
 await p.click('[data-a=tAddon][data-m=m0]'); await p.click('[data-a=tAddon][data-m=m1]'); await p.click('[data-a=tAddon][data-m=m0]');
 console.log('Doppelt:', await p.textContent('#toast'));
 await p.screenshot({path:S+'/addon.png',fullPage:true});
 // Level 6 -> Color-up
 await p.click('button[data-a=lvMove][data-d="1"]'); await p.click('button[data-a=lvMove][data-d="1"]');
 console.log('Add-on weg:', await p.$$eval('[data-a=tAddon]',e=>e.length), '| Color-up:', (await p.textContent('.card:has([data-a=cuDone])')).replace(/\s+/g,' '));
 await p.screenshot({path:S+'/colorup.png'});
 await p.click('[data-a=cuDone]'); console.log('Color-up erledigt:', await p.$$eval('[data-a=cuDone]',e=>e.length));
 // Bust rest: Eva ohne KO, Dario durch Anna, Carla durch Beat, Fabio durch Beat, Beat durch Anna
 await bust('Eva',null); await bust('Dario','Anna'); await bust('Carla','Beat'); await bust('Fabio','Beat'); await bust('Beat','Anna');
 await p.click('button[data-a=tourFinish]'); await p.waitForTimeout(100);
 const r = await p.evaluate(()=>{const s=D.sessions[0], st=sessStats(s); return s.players.map(x=>`${mName(x.memberId)}:P${x.place}:${x.end}:b${x.bounty||0}`).join(' ')+` | pot ${st.pot} end ${st.endSum}`;});
 console.log('Resultat:', r);
 console.log('Tabelle:', (await p.textContent('#app table')).replace(/\s+/g,' '));
 console.log('Titel:', (await p.$$eval('#app h3',e=>{const h=e.find(x=>x.textContent.includes('Titel'));return h?h.nextElementSibling.textContent.replace(/\s+/g,' '):'-'})));
 await p.screenshot({path:S+'/result3.png',fullPage:true});
 const pageImg = await p.evaluate(()=>sessionImage(D.sessions[0]).toDataURL('image/png'));
 require('fs').writeFileSync(S+'/img3.png', Buffer.from(pageImg.split(',')[1],'base64'));
 const pdf = await p.evaluate(()=>{const b=sessionPdf(D.sessions[0]); const t=String.fromCharCode(...b); return (t.match(/\((Bounty CHF|\+A = mit Add-on\.|Bubble|Knockout-K\S*)\)/g)||[]).join(',');});
 console.log('PDF:', pdf);
 // Statistik
 await p.click('button[data-a=back]'); await p.click('button[data-t=stats]');
 console.log('Gruppentitel:', (await p.$$eval('#app h3',e=>{const h=e.find(x=>x.textContent.startsWith('Titel'));return h?h.nextElementSibling.textContent.replace(/\s+/g,' '):'-'})));
 console.log('Rekorde:', (await p.$$eval('#app h3',e=>{const h=e.find(x=>x.textContent.startsWith('Rekorde'));return h?h.nextElementSibling.textContent.replace(/\s+/g,' '):'-'})));
 // Wieder öffnen
 await p.evaluate(()=>{go({v:'session',id:D.sessions[0].id}); A.reopen();});
 console.log('Nach Wiederöffnen bounty:', await p.evaluate(()=>D.sessions[0].players.map(x=>x.bounty??'-').join(',')));
 // Alte Session ohne addon/bounty
 console.log('Alt:', await p.evaluate(()=>{const t=JSON.parse(JSON.stringify(D.sessions[0].tour)); delete t.addon; delete t.bounty; delete t.colorUp; tourNorm(t); return JSON.stringify([t.addon.on,t.bounty.on,t.colorUp]);}));
 console.log('Fehler:', JSON.stringify(errs));
 await b.close();
})();
