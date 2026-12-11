// Test: Endbeträge per Chipzählung erfassen, speichern, bearbeiten, ohne Chips
// Aufruf aus dem Repo-Ordner: node tests/01_chipzaehlung.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
(async()=>{
 const S=process.argv[2]||require('os').tmpdir();
 const b=await chromium.launch(); const ctx=await b.newContext({...devices['iPhone 13']});
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>{console.log('DIALOG',d.message());d.accept()});
 await p.goto('file://'+process.cwd()+'/index.html'); await p.waitForTimeout(400);
 await p.evaluate(async()=>{
  D={members:['Anna','Beat','Carla'].map((n,i)=>({id:'abc'[i],name:n})),groups:[groupDefaults({id:'g',name:'Test',memberIds:['a','b','c'],buyIn:2000})],sessions:[]};
  const s={id:'s',groupId:'g',start:Date.now()-3600e3,end:null,status:'open',players:['a','b','c'].map(m=>({memberId:m,end:null})),events:[],pauses:[],chips:G('g').chips.map(c=>({...c})),blinds:{sb:10,bb:20}};
  ['a','b','c'].forEach(m=>addBuy(s,m,2000,s.start)); D.sessions.push(s); await save(); go({v:'session',id:'s'});
 });
 // Carla geht früher mit Chipzählung
 await p.click('.pc:has-text("Carla") button[data-a=pmenu]'); await p.click('text=Geht früher: auszahlen');
 await p.click('#sheet button[data-mode=chips]');
 const fill=async(root,mid,vals)=>{ for (const [k,v] of Object.entries(vals)) await p.fill(`${root} .cntInp[data-m="${mid}"][data-k="${k}"]`, String(v)); };
 await fill('#sheet','c',{blau:5,gruen:3,schwarz:2}); // 0.50+3+4=7.50
 console.log('Leave-Anzeige:', await p.textContent('#sheet [data-cv="c"]'));
 await p.screenshot({path:S+'/leave.png'});
 await p.click('#sheet button[data-a=leaveSave]'); await p.waitForTimeout(100);
 console.log('Carla:', await p.evaluate(()=>JSON.stringify(S('s').players[2])));
 // Endbeträge, Modus ist jetzt chips (gemerkt)
 await p.click('text=Abend beenden');
 console.log('Carla-Feld (gegangen) als Betrag:', await p.inputValue('.endInp[data-m="c"]'));
 await fill('#app','a',{blau:10,rot:10,weiss:10,gruen:6,schwarz:10}); // 1+2+5+6+20=34.00
 await p.fill('#app .cntInp[data-m="b"][data-k="weiss"]','x');
 console.log('Anna:', await p.textContent('[data-cv="a"]'), '| Beat ungültig:', await p.textContent('[data-cv="b"]'));
 await p.fill('#app .cntInp[data-m="b"][data-k="weiss"]','');
 // Umschalten auf Betrag und zurück
 await p.click('#app button[data-mode=amt]');
 console.log('Nach Umschalten Anna Betrag:', await p.inputValue('.endInp[data-m="a"]'));
 await p.fill('.endInp[data-m="b"]','18.50');
 console.log('Summe:', (await p.textContent('[data-sum]')).replace(/\s+/g,' '));
 await p.click('#app button[data-mode=chips]');
 console.log('Zurück zu Chips, Anna schwarz:', await p.inputValue('#app .cntInp[data-m="a"][data-k="schwarz"]'), '| Beat leer:', await p.inputValue('#app .cntInp[data-m="b"][data-k="weiss"]'));
 await fill('#app','b',{schwarz:9,weiss:1}); // 18+0.5=18.50
 await p.screenshot({path:S+'/settle.png',fullPage:true});
 console.log('Summe:', (await p.textContent('[data-sum]')).replace(/\s+/g,' '));
 await p.click('text=Abend abschliessen'); await p.waitForTimeout(100);
 console.log('Gespeichert:', await p.evaluate(()=>JSON.stringify(S('s').players.map(x=>[x.memberId,x.end,x.chipCount]))), S===0||'', await p.evaluate(()=>S('s').status));
 // Bearbeiten: Zählung wieder da
 await p.evaluate(()=>A.editEnds());
 console.log('Edit Anna schwarz:', await p.inputValue('#app .cntInp[data-m="a"][data-k="schwarz"]'));
 // Abend ohne Chips: kein Umschalter
 await p.evaluate(()=>{ S('s').chips=[]; G('g').chips=[]; stack.pop(); A.editEnds(); });
 console.log('Ohne Chips Umschalter:', await p.$$eval('#app button[data-a=endMode]',e=>e.length), 'Felder:', await p.$$eval('.endInp',e=>e.length));
 console.log('Fehler:', errs);
 await b.close();
})();
