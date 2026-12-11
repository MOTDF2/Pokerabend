// Test: Sitzplan in Schritt 2, Neu auslosen, Mitgliederstatistik als Bild/PDF
// Aufruf aus dem Repo-Ordner: node tests/08_sitzplan_mitgliederexport.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
(async()=>{
 const S=process.argv[2]||require('os').tmpdir();
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 13']});
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); p.on('dialog',d=>d.accept());
 await p.goto('file://'+process.cwd()+'/index.html'); await p.waitForTimeout(400);
 const names=Array.from({length:12},(_,i)=>['Anna','Beat','Carla','Dario','Eva','Fabio','Gina','Hans','Ida','Jan','Kurt','Lea'][i]);
 await p.evaluate(async(names)=>{
  D={members:names.map((n,i)=>({id:'m'+i,name:n})),groups:[groupDefaults({id:'g',name:'Freitagsrunde',memberIds:names.map((n,i)=>'m'+i),buyIn:2000})],sessions:[]};
  G('g').tour.on=true; G('g').tour.tables.seats=6;
  // 4 Cash-Abende fuer Statistik
  for (let k=0;k<4;k++){ const st=Date.now()-86400e3*(30-k*7); const s={id:'c'+k,groupId:'g',start:st,end:st+3*3600e3,status:'closed',players:[],events:[],blinds:{sb:10,bb:20},chips:[]};
    ['m0','m1','m2','m3'].forEach((m,i)=>{ s.players.push({memberId:m,end:[3500,1000,2500,1000][(i+k)%4]}); addBuy(s,m,2000,st); });
    s.events.push({id:'a'+k,t:st+3600e3,type:'allin',memberId:'m0',won:k%2===0,opp:'m1',oppBust:true,bust:true});
    D.sessions.push(s); }
  await save(); go({v:'group',id:'g'});
 }, names);
 await p.click('text=+ Neuer Abend'); await p.click('#sheet button[data-k=tour]'); await p.click('#sheet button[data-a=nsNext]');
 const plan = () => p.$$eval('#sheet [data-seats] ~ .card.list .li',e=>e.map(x=>x.textContent.replace(/\s+/g,' ').trim()).join(', '));
 console.log('Schritt 2 Sitzplan:', await p.$$eval('#sheet .lbl',e=>e.map(x=>x.textContent).join(' | ')));
 const p1 = await plan(); await p.screenshot({path:S+'/step2seat.png',fullPage:true});
 await p.click('#sheet [data-a=nsRedraw]'); const p2 = await plan();
 console.log('Neu ausgelost anders:', p1!==p2);
 const want = await p.evaluate(()=>JSON.stringify(M.draw.map));
 await p.click('#sheet button[data-a=createSession]'); await p.waitForTimeout(200);
 console.log('Übernommen:', await p.evaluate(w=>{const s=D.sessions.find(x=>x.mode==='turnier'), m=JSON.parse(w); return s.players.every(pl=>m[pl.memberId].tbl===pl.tbl&&m[pl.memberId].seat===pl.seat)+' tbls '+s.tour.tbls;}, want), '| Toast:', await p.textContent('#toast'));
 // Zurück und Weiter: neue Auslosung, nachgetragen ohne Sitzplan
 await p.click('button[data-a=back]'); await p.click('text=+ Neuer Abend'); await p.click('#sheet button[data-k=tour]');
 await p.check('#sheet [data-f=past]').catch(()=>{}); 
 // Mitgliederstatistik
 await p.evaluate(()=>{closeModal(); go({v:'player',id:'m0'});});
 console.log('Knöpfe:', await p.$$eval('[data-a=pShareImg],[data-a=pExportPdf]',e=>e.map(x=>x.textContent).join(' | ')));
 const r = await p.evaluate(()=>{const r=playerReport('m0',null); return JSON.stringify({name:r.name,scope:r.scope,tiles:r.tiles.length,hl:r.hl.length,titles:r.titles.length,opp:r.opp.length,nights:r.nights.length,file:reportName(r,'pdf')});});
 console.log('Report:', r);
 let got=null; await p.evaluate(()=>{window.__o=shareOrDownload; shareOrDownload=(c,n,t)=>{window.__got={n,t,len:c.size||c.length}; return true;};});
 await p.click('[data-a=pExportPdf]'); console.log('PDF:', JSON.stringify(await p.evaluate(()=>window.__got)));
 const pdfTxt = await p.evaluate(()=>{const b=playerPdf(playerReport('m0',null)); const t=String.fromCharCode(...b); return (t.match(/\((Mitgliederstatistik[^)]*|HÖHEN UND TIEFEN|H\S+HEN UND TIEFEN|DIREKTDUELLE|ABENDE|Nemesis)\)/g)||[]).join(',');});
 console.log('PDF-Inhalt:', pdfTxt);
 await p.click('[data-a=pShareImg]'); console.log('Bild:', JSON.stringify(await p.evaluate(()=>window.__got)));
 const img = await p.evaluate(()=>playerImage(playerReport('m0',null)).toDataURL('image/png'));
 require('fs').writeFileSync(S+'/pimg.png', Buffer.from(img.split(',')[1],'base64'));
 console.log('Fehler:', JSON.stringify(errs));
 await b.close();
})();
