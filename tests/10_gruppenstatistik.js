// Test: Gruppenstatistik als PDF, Spielerkarte nur mit Abenden der Gruppe
// Aufruf aus dem Repo-Ordner: node tests/10_gruppenstatistik.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
(async()=>{
 const S=process.argv[2]||require('os').tmpdir();
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 13']});
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); p.on('dialog',d=>d.accept());
 await p.goto('file://'+process.cwd()+'/index.html'); await p.waitForTimeout(400);
 await p.evaluate(async()=>{
  const names=['Anna','Beat','Carla','Dario','Eva'];
  D={members:names.map((n,i)=>({id:'m'+i,name:n})),groups:[groupDefaults({id:'g',name:'Freitagsrunde',memberIds:['m0','m1','m2','m3','m4'],buyIn:2000}),groupDefaults({id:'h',name:'Ferienhaus',memberIds:['m0','m1','m2'],buyIn:2000})],sessions:[]};
  const mk=(gid,k,ids,ends)=>{ const st=Date.now()-86400e3*(60-k*5); const s={id:gid+k,groupId:gid,start:st,end:st+3*3600e3,status:'closed',players:[],events:[],blinds:{sb:10,bb:20},chips:[],location:'Bern'};
    ids.forEach((m,i)=>{ s.players.push({memberId:m,end:ends[(i+k)%ends.length]}); addBuy(s,m,2000,st); });
    s.events.push({id:'a'+gid+k,t:st+3600e3,type:'allin',memberId:ids[0],won:k%2===0,opp:ids[1],oppBust:true,bust:true}); D.sessions.push(s); };
  for(let k=0;k<5;k++) mk('g',k,['m0','m1','m2','m3'],[3500,1000,2500,1000]);
  for(let k=0;k<3;k++) mk('h',k,['m0','m1','m2'],[6000,0,0]);
  // ein Turnier in g
  const st=Date.now()-86400e3*3; const t={id:'gt',groupId:'g',mode:'turnier',start:st,end:st+3*3600e3,status:'closed',players:[],events:[],blinds:{sb:10,bb:20},chips:[],tour:tourNorm(JSON.parse(JSON.stringify(G('g').tour)))};
  [['m0',1,6000],['m1',2,0],['m2',3,0]].forEach(([m,pl,e])=>{t.players.push({memberId:m,end:e,place:pl,out:pl>1?st+pl*1000:undefined}); addBuy(t,m,2000,st);}); D.sessions.push(t);
  normSessions && normSessions();
  await save(); go({v:'group',id:'g'});
 });
 // Mitglieder-Tab der Gruppe
 await p.click('.seg button[data-t=members]');
 console.log('Zeilen:', (await p.$$eval('#app [data-a=openPlayer]',e=>e.map(x=>x.textContent.replace(/\s+/g,' ').trim()))).join(' | '));
 await p.screenshot({path:S+'/gm.png'});
 await p.click('#app [data-a=openPlayer][data-id=m0]');
 console.log('Gesperrt:', await p.textContent('#app .sub'), '| Chips:', await p.$$eval('#app [data-a=pGroup]',e=>e.length));
 console.log('Abende-Kachel:', await p.$eval('#app .tile b',e=>e.textContent), '| Gruppen in Liste:', [...new Set(await p.$$eval('#app [data-a=openSession] .mu',e=>e.map(x=>x.textContent.split(' · ')[0])))].join(','));
 await p.evaluate(()=>{window.__got=null; shareOrDownload=(c,n,t)=>{window.__got={n,t,len:c.size||c.length,c}; return true;};});
 await p.click('[data-a=pExportPdf]'); console.log('Spieler-PDF:', await p.evaluate(()=>window.__got.n));
 // Ohne Daten: Mitglied m4
 await p.click('button[data-a=back]'); await p.click('#app [data-a=openPlayer][data-id=m4]');
 console.log('m4:', (await p.textContent('#app')).replace(/\s+/g,' ').trim().slice(0,120));
 // Global: Chips sichtbar
 await p.evaluate(()=>{stack=[{v:'members'},{v:'player',id:'m0'}];render();});
 console.log('Global Chips:', await p.$$eval('#app [data-a=pGroup]',e=>e.map(x=>x.textContent).join(',')), '| Abende', await p.$eval('#app .tile b',e=>e.textContent));
 // Statistik-PDF
 await p.evaluate(()=>{stack=[{v:'groups'},{v:'group',id:'g',sub:'stats'}];render();});
 const pdfTxt = async () => p.evaluate(()=>{ const t=String.fromCharCode(...window.__got.c); return (t.match(/\((Gruppenstatistik[^)]*|Titel \([^)]*|Rekorde \([^)]*)\)/g)||[]).join(' ; '); });
 await p.click('[data-a=gExportPdf]'); console.log('Gruppen-PDF alle:', await p.evaluate(()=>window.__got.n), '|', await pdfTxt());
 require('fs').writeFileSync(S+'/gpdf.pdf', Buffer.from(await p.evaluate(()=>Array.from(window.__got.c))));
 await p.click('[data-a=sKind][data-k=cash]'); await p.click('[data-a=gExportPdf]'); console.log('Cash:', await p.evaluate(()=>window.__got.n), '|', await pdfTxt());
 const opt = await p.$$eval('select[data-f=until] option',e=>e[3].value); await p.selectOption('select[data-f=until]',opt); await p.waitForTimeout(100);
 await p.click('[data-a=gExportPdf]'); console.log('Stichtag:', await p.evaluate(()=>window.__got.n), '|', await pdfTxt());
 await p.click('[data-a=sKind][data-k=tour]'); await p.click('[data-a=gExportPdf]'); console.log('Turniere:', await p.evaluate(()=>window.__got.n), '|', await pdfTxt());
 // Abend-PDF weiterhin mit Gruppenteil
 console.log('Abend-PDF:', await p.evaluate(()=>{const t=String.fromCharCode(...sessionPdf(S('g4'))); return (t.match(/\((Gruppenstatistik[^)]*)\)/g)||[]).join();}));
 console.log('Fehler:',JSON.stringify(errs)); await b.close();
})();
