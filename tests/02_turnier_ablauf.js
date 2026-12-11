// Test: Turnier Grundablauf: Start, Rebuy, Raus, Abschluss, Plätze, Auszahlung
// Aufruf aus dem Repo-Ordner: node tests/02_turnier_ablauf.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
(async()=>{
 const S=process.argv[2]||require('os').tmpdir();
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 13']});
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); p.on('dialog',d=>d.accept());
 await p.goto('file://'+process.cwd()+'/index.html'); await p.waitForTimeout(400);
 const names=['Anna','Beat','Carla','Dario','Eva','Fabio','Gina'];
 await p.evaluate(async(names)=>{
  D={members:names.map((n,i)=>({id:'m'+i,name:n})),groups:[groupDefaults({id:'g',name:'Test',memberIds:names.map((n,i)=>'m'+i),buyIn:2000})],sessions:[]};
  // ein Cash-Abend, damit der Filter erscheint
  const c={id:'c1',groupId:'g',start:Date.now()-86400e3*7,end:Date.now()-86400e3*7+3*3600e3,status:'closed',players:[{memberId:'m0',end:3000},{memberId:'m1',end:1000}],events:[],blinds:{sb:10,bb:20},chips:[]};
  addBuy(c,'m0',2000,c.start); addBuy(c,'m1',2000,c.start); D.sessions.push(c);
  await save(); go({v:'group',id:'g',sub:'settings'});
 }, names);
 // Turniermodus einschalten
 await p.check('input[data-ts=on]'); await p.waitForTimeout(100);
 console.log('Einstellungen sichtbar:', await p.$$eval('#app h3',e=>e.map(x=>x.textContent.replace('ⓘ','')).join(' | ')));
 await p.screenshot({path:S+'/set1.png',fullPage:true});
 // Rebuys max 1, Ante klassisch ab 2
 await p.fill('input[data-ts=rebuyMax]','1'); await p.dispatchEvent('input[data-ts=rebuyMax]','change');
 await p.selectOption('select[data-ts=anteType]','all'); await p.fill('input[data-ts=anteFrom]','2'); await p.dispatchEvent('input[data-ts=anteFrom]','change');
 await p.fill('input[data-ts=payFix]','x').catch(()=>{});
 console.log('Tour gespeichert:', await p.evaluate(()=>JSON.stringify({r:G('g').tour.rebuy,a:G('g').tour.ante,stack:tStack(G('g').tour)})));
 // Neues Turnier
 await p.click('button[data-t=nights]'); await p.click('text=+ Neuer Abend');
 await p.click('#sheet button[data-k=tour]');
 await p.click('#sheet .chip:has-text("Gina")'); // Gina abwählen -> 6 Spieler
 await p.click('#sheet button[data-a=nsNext]'); await p.screenshot({path:S+'/step2.png'});
 console.log('Schritt 2:', (await p.textContent('#sheet .card.list')).replace(/\s+/g,' '));
 await p.click('#sheet button[data-a=createSession]'); await p.waitForTimeout(100);
 await p.screenshot({path:S+'/live1.png',fullPage:true});
 const card = n => `.card:has(.ttl:text-is("${n}"))`;
 // Level 2 -> Ante
 await p.click('button[data-a=lvMove][data-d="1"]');
 console.log('Level-Anzeige:', (await p.textContent('.card b[style*="19px"]')));
 // Fabio raus durch Anna (Raus-Knopf)
 await p.click('.pc:has-text("Fabio") button[data-a=bust]'); await p.click('#sheet .chip:has-text("Anna")'); await p.click('#sheet button[data-a=bustSave]');
 console.log('Toast:', await p.textContent('#toast'));
 // Rebuy Fabio
 await p.click('.card.gone:has-text("Fabio") button[data-a=tRebuy]');
 // Fabio nochmals raus über All-in verloren gegen Beat -> max 1 Rebuy, kein weiterer
 await p.click('.pc:has-text("Fabio") button[data-a=allin]'); await p.click('#sheet .chip:has-text("Beat")'); await p.click('#sheet button[data-won="0"][data-bust="1"]');
 console.log('Fabio Rebuy möglich:', await p.$$eval('.card.gone:has-text("Fabio") button[data-a=tRebuy]',e=>e.length));
 // Level 5 -> Rebuy-Phase vorbei
 for (let i=0;i<3;i++) await p.click('button[data-a=lvMove][data-d="1"]');
 console.log('Toast Level:', await p.textContent('#toast'));
 // Eva, Dario, Carla, Beat raus (ohne KO / mit KO)
 for (const [n,by] of [['Eva',null],['Dario','Anna'],['Carla','Beat'],['Beat','Anna']]) {
   await p.click(`.pc:has-text("${n}") button[data-a=bust]`); if (by) await p.click(`#sheet .chip:has-text("${by}")`); await p.click('#sheet button[data-a=bustSave]');
 }
 await p.screenshot({path:S+'/live2.png',fullPage:true});
 console.log('Abschluss-Knopf:', await p.textContent('button[data-a=tourFinish]'));
 await p.click('button[data-a=tourFinish]'); await p.waitForTimeout(100);
 const r = await p.evaluate(()=>{const s=D.sessions.find(x=>x.mode==='turnier'); return s.players.map(x=>`${mName(x.memberId)}:P${x.place}:${x.end}`).join(' ')+' pot '+sessStats(s).pot;});
 console.log('Resultat:', r);
 await p.screenshot({path:S+'/result.png',fullPage:true});
 console.log('Ausgleich:', (await p.$$eval('.card.list',e=>e[0].textContent.replace(/\s+/g,' '))));
 // Bild + PDF
 const img = await p.evaluate(()=>{const s=D.sessions.find(x=>x.mode==='turnier'); const cv=sessionImage(s); return cv.width+'x'+cv.height;});
 const pdf = await p.evaluate(()=>{const s=D.sessions.find(x=>x.mode==='turnier'); const b=sessionPdf(s); const t=String.fromCharCode(...b); return b.length+' '+(t.match(/\((Turnier[^)]*|Platz|Preisgeld CHF|TURNIERE)\)/g)||[]).join(',');});
 console.log('Bild', img, '| PDF', pdf);
 const pageImg = await p.evaluate(()=>sessionImage(D.sessions.find(x=>x.mode==='turnier')).toDataURL('image/png'));
 require('fs').writeFileSync(S+'/img.png', Buffer.from(pageImg.split(',')[1],'base64'));
 // Statistik
 await p.click('button[data-a=back]'); await p.click('button[data-t=stats]');
 console.log('Filter:', await p.$$eval('button[data-a=sKind]',e=>e.map(x=>x.textContent).join(',')));
 await p.click('button[data-a=sKind][data-k=tour]');
 console.log('Turniertabelle:', (await p.$$eval('#app table',e=>e.map(t=>t.rows[0].textContent+' / '+(t.rows[1]||{}).textContent).filter(x=>x.includes('Bubbles')).join(''))));
 await p.screenshot({path:S+'/stats.png',fullPage:true});
 // CSV
 const csv=await p.evaluate(()=>{let out;const o=shareOrDownload;shareOrDownload=c=>{out=c;return true};A.exportCsv();shareOrDownload=o;return out;});
 console.log('CSV:', csv.split('\r\n').slice(0,4).join(' || '));
 // Wieder öffnen und Turniereinstellungen im Turnier
 await p.evaluate(()=>{ go({v:'session',id:D.sessions.find(x=>x.mode==='turnier').id}); });
 await p.evaluate(()=>A.reopen());
 console.log('Nach Wiederöffnen:', await p.evaluate(()=>D.sessions.find(x=>x.mode==='turnier').players.map(x=>x.place??'-').join(',')), await p.$$eval('button[data-a=tourFinish]',e=>e.length));
 await p.evaluate(()=>A.tourSet());
 await p.fill('input[data-ts=bb][data-i="0"]','60'); await p.dispatchEvent('input[data-ts=bb][data-i="0"]','change');
 console.log('Session-Level geändert, Gruppe unverändert:', await p.evaluate(()=>[D.sessions.find(x=>x.mode==='turnier').tour.levels[0].bb, G('g').tour.levels[0].bb].join('/')));
 // Altes Backup ohne tour importierbar?
 console.log('groupDefaults alt:', await p.evaluate(()=>{const g=groupDefaults({id:'x',name:'x',memberIds:[],buyIn:2000}); return g.tour.on+' '+g.tour.levels.length;}));
 console.log('Fehler:', errs);
 await b.close();
})();
