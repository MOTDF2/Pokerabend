// Test: Blind-Timer: Levels, Pause, Warnung, Rückwirkendes Weiterschalten
// Aufruf aus dem Repo-Ordner: node tests/03_turnier_timer.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
(async()=>{
 const S=process.argv[2]||require('os').tmpdir();
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 13']});
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); p.on('dialog',d=>d.accept());
 await p.goto('file://'+process.cwd()+'/index.html'); await p.waitForTimeout(400);
 console.log('Version:', await p.evaluate(()=>APP_VERSION));
 const names=['Anna','Beat','Carla','Dario'];
 await p.evaluate(async(names)=>{
  D={members:names.map((n,i)=>({id:'m'+i,name:n})),groups:[groupDefaults({id:'g',name:'Test',memberIds:names.map((n,i)=>'m'+i),buyIn:2000})],sessions:[]};
  await save(); go({v:'group',id:'g',sub:'settings'});
 }, names);
 await p.check('input[data-ts=on]'); await p.waitForTimeout(100);
 console.log('Abschnitte:', await p.$$eval('#app h3',e=>e.map(x=>x.textContent.replace('ⓘ','')).join(' | ')));
 console.log('Gruppe:', await p.evaluate(()=>JSON.stringify([G('g').tour.breaks,G('g').tour.timer])));
 await p.click('button[data-t=nights]'); await p.click('text=+ Neuer Abend');
 await p.waitForTimeout(300); console.log('Modal:', await p.$eval('#modal',e=>e.className+' '+getComputedStyle(e).zIndex), await p.$eval('#sheet',e=>e.getBoundingClientRect().top)); await p.screenshot({path:S+'/dbg.png'}); await p.click('#sheet button[data-k=tour]'); await p.click('#sheet button[data-a=nsNext]');
 await p.click('#sheet button[data-a=createSession]'); await p.waitForTimeout(1200);
 console.log('Uhr Start:', await p.textContent('.clock'));
 const ev = f => p.evaluate(f);
 const sid = await ev(()=>D.sessions[0].id);
 // Warnung
 await ev(()=>{D.sessions[0].tour.clock.t=Date.now()-19.5*60000}); await p.waitForTimeout(1100);
 console.log('Warnung:', await p.textContent('.clock'), await p.$eval('.clock',e=>e.className));
 // 85 min vorspulen -> Pause nach Level 4, Rest 5 min
 await ev(()=>{const s=D.sessions[0]; s.tour.clock={t:Date.now()-85*60000,brk:false}}); await p.waitForTimeout(1200);
 console.log('Nach 85 min:', (await p.textContent('.card:has(.clock) .grow')).replace(/\s+/g,' '), await p.textContent('.clock'), '| Toast:', await p.textContent('#toast'));
 console.log('Ereignisse:', await ev(()=>D.sessions[0].events.filter(e=>e.type==='level'||e.type==='break').map(e=>e.type+(e.lv+1)).join(',')));
 await p.screenshot({path:S+'/timer_break.png'});
 // Pause hält Timer an
 await p.click('.clkbar button[data-a=pause]'); const a1=await p.textContent('.clock'); await p.waitForTimeout(2200); const a2=await p.textContent('.clock');
 console.log('Angehalten:', a1, a2, a1===a2);
 await p.click('.clkbar button[data-a=resume]');
 // › in Pause -> Level 5
 await p.click('button[data-a=lvMove][data-d="1"]');
 console.log('Nach ›:', (await p.textContent('.card:has(.clock) .grow b')), await p.textContent('.clock'), '| Toast:', await p.textContent('#toast'));
 await p.click('.clkbar button[data-d="-1"]'); console.log('−1 min:', await p.textContent('.clock'));
 await p.click('.clkbar button[data-d="1"]'); console.log('+1 min:', await p.textContent('.clock'));
 await p.screenshot({path:S+'/timer_live.png'});
 await p.click('.clkbar button[data-a=bigOpen]'); await p.waitForTimeout(1100);
 console.log('Gross:', (await p.textContent('#big')).replace(/\s+/g,' '));
 await p.screenshot({path:S+'/timer_big.png'});
 await p.click('#big'); console.log('Gross zu:', await p.$eval('#big',e=>e.classList.contains('hidden')));
 // Sessionsettings Timer aus
 await ev(()=>A.tourSet()); await p.uncheck('input[data-ts=timerOn]'); await p.click('button[data-a=back]');
 console.log('Timer aus: Uhr', await p.$$eval('.clock',e=>e.length), 'Pause-Knopf', await p.$$eval('#app > button[data-a=pause]',e=>e.length));
 // Altes Turnier aus 1.22 importieren
 const r = await ev(()=>{const s=JSON.parse(JSON.stringify(D.sessions[0])); s.id='old'; delete s.tour.timer; delete s.tour.breaks; delete s.tour.clock; s.tour.level=1; s.events=[{id:'x',t:Date.now()-5*3600e3,type:'level',lv:1}]; D.sessions.push(s); normSessions(); timerLoop(); return s.tour.level+' '+JSON.stringify(s.tour.timer)+' '+fClock(remain(s));});
 console.log('Altes Turnier:', r);
 // wallAfter mit Pause
 console.log('wallAfter:', await ev(()=>{const s={pauses:[{from:1000,to:2000}]}; return [wallAfter(s,0,500),wallAfter(s,0,1500),wallAfter(s,1500,100),wallAfter({pauses:[{from:100,to:null}]},0,500)].join(',');}));
 console.log('Fehler:', JSON.stringify(errs));
 await b.close();
})();
