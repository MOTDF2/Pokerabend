// Test: All-in «Niemand geht mit»: Erfassung, Quote, Titel, Umstellung alter Einträge, Exporte
// Aufruf aus dem Repo-Ordner: node tests/15_niemand_geht_mit.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
const fs = require('fs');
(async () => {
  const S = process.argv[2] || require('os').tmpdir(), errs = [];
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const eq = (n, i, s) => { const ok = JSON.stringify(i) === JSON.stringify(s); console.log(ok ? 'ok   ' : 'FALSCH', n, ok ? '' : `ist ${JSON.stringify(i)}, soll ${JSON.stringify(s)}`); if (!ok) errs.push(n); };
  await p.goto('file://' + process.cwd() + '/index.html'); await p.waitForTimeout(400);
  // Alter Bestand: Anna 1x gegen Beat verloren, 3x ohne Gegner gewonnen, 1x gegen Beat gewonnen, 1x ohne Gegner verloren
  const alt = { members: ['Anna', 'Beat', 'Carla'].map(n => ({ id: n, name: n })), groups: [{ id: 'g', name: 'G', memberIds: ['Anna', 'Beat', 'Carla'], buyIn: 2000 }], sessions: [{ id: 's', groupId: 'g', start: 1.7e12, end: 1.7e12 + 1e7, status: 'closed', blinds: { sb: 10, bb: 20 }, players: [{ memberId: 'Anna', end: 3000 }, { memberId: 'Beat', end: 2000 }, { memberId: 'Carla', end: 1000 }],
    events: [...['Anna', 'Beat', 'Carla'].map((m, i) => ({ id: 'b' + i, t: 1.7e12, type: 'buyin', memberId: m, amount: 2000 })),
      ...[[false, 'Beat', { bust: false }], [true, null, { oppBust: false }], [true, null, {}], [true, null, { oppBust: false }], [true, 'Beat', { oppBust: false }], [false, null, { bust: false }]].map(([won, opp, x], i) => ({ id: 'a' + i, t: 1.7e12 + 1e5 * (i + 1), type: 'allin', memberId: 'Anna', won, opp, ...x }))] }] };
  const f = S + '/b15.json'; fs.writeFileSync(f, JSON.stringify({ app: 'pokerrunde', format: 1, data: alt }));
  const ai = (sid, m) => p.evaluate(([sid, m]) => { const q = sessStats(S(sid)).map[m]; return [q.allins, q.allinNo, q.allinWins]; }, [sid, m]);
  await p.setInputFiles('#importFile', f); await p.waitForTimeout(300);
  eq('Import: alte umgestellt [alle, ohne, gewonnen]', await ai('s', 'Anna'), [6, 3, 1]);
  eq('Nur gewonnene ohne Gegner', await p.evaluate(() => S('s').events.filter(e => e.type === 'allin').map(e => !!e.nocall)), [false, true, true, true, false, false]);
  await p.evaluate(async a => { await Storage.set('data', a); }, alt); await p.reload(); await p.waitForTimeout(400);
  eq('Laden: alte umgestellt', await ai('s', 'Anna'), [6, 3, 1]);
  const titel = id => p.evaluate(id => nightTitlesData(sessStats(S(id))).map(x => [x.name, x.who, x.val].join('|')).filter(x => /Kamikaze|Glück|Pech/.test(x)), id);
  eq('Titel alter Abend', await titel('s'), ['Kamikaze|Anna|6 All-ins', 'Pechvogel|Anna|33 %']);
  eq('Duelle unverändert', await p.evaluate(() => groupStats(G('g')).beats), { Beat: { Anna: 1 }, Anna: { Beat: 1 } });

  // Neuer Abend über die Oberfläche
  await p.evaluate(() => { stack = [{ v: 'groups' }, { v: 'group', id: 'g' }]; render(); });
  await p.click('text=+ Neuer Abend'); await p.click('#sheet [data-a=nsNext]'); await p.click('#sheet [data-a=createSession]');
  const id = await p.evaluate(() => cur().id);
  const allin = async (knopf, gegner) => { await p.click('.pc:has-text("Anna") [data-a=allin]'); if (gegner) await p.click(`#sheet .chip:has-text("${gegner}")`); if (knopf === 'Niemand geht mit' && gegner) await p.screenshot({ path: S + '/allin.png' }); await p.click(`#sheet button:text-is("${knopf}")`); };
  await allin('Niemand geht mit'); eq('Meldung', await p.textContent('#toast'), 'Anna: All-in ohne Mitgeher');
  eq('Karte nur ohne Mitgeher', /All-in 1 ohne Mitgeher/.test(await p.textContent('.pc:has-text("Anna")')), true);
  await allin('Niemand geht mit', 'Beat');
  eq('Gewählter Gegner wird ignoriert', await p.evaluate(id => S(id).events.filter(e => e.type === 'allin').map(e => e.opp), id), [null, null]);
  await allin('Gewonnen – Gegner noch Chips'); await allin('Gewonnen – Gegner noch Chips', 'Beat');
  eq('Karte', /All-in 2\/2 · 2 ohne Mitgeher/.test(await p.textContent('.pc:has-text("Anna")')), true);
  eq('Verlauf', (await p.$$eval('.list .li', e => e.map(x => x.textContent))).filter(x => /All-in ohne Mitgeher/.test(x)).length, 2);
  await p.waitForTimeout(200); await p.reload(); await p.waitForTimeout(400);
  eq('Nach Neustart: neuer Eintrag ohne Gegner bleibt gewonnen', await ai(id, 'Anna'), [4, 2, 2]);
  await p.evaluate(id => { S(id).players.forEach(x => { x.end = 2000; }); const s = S(id); s.status = 'closed'; s.end = s.start + 36e5; stack = [{ v: 'session', id }]; render(); }, id);
  eq('Titel neuer Abend', await titel(id), ['Kamikaze|Anna|4 All-ins', 'Glückspilz|Anna|100 %']);
  eq('Gruppe', await p.evaluate(() => { const q = groupStats(G('g')).arr.find(x => x.id === 'Anna'); return [q.allins, q.allinNo, q.allinWins, called(q)]; }), [10, 5, 3, 5]);
  eq('Spielerkarte', await p.evaluate(() => { stack = [{ v: 'player', id: 'Anna' }]; render(); return [...document.querySelectorAll('.tile')].map(x => x.textContent).filter(x => /All-ins/.test(x)); }), ['All-ins gewonnen3/5 (60 %)', 'All-ins ohne Mitgeher5']);

  // Turnier
  eq('Turnier: kein Knockout, niemand raus', await p.evaluate(() => { const s = S('s'); s.status = 'open'; s.mode = 'turnier'; s.tour = JSON.parse(JSON.stringify(groupDefaults(G('g')).tour)); s.tour.bounty.on = true; s.tour.clock = { t: Date.now(), brk: false }; stack = [{ v: 'session', id: 's' }]; render(); M = { m: 'Carla', opp: null }; A.allinSave({ dataset: { won: '1', bust: '0', nocall: '1' } }); return [nightKo(s, sessStats(s)).Carla || 0, s.players.filter(x => x.out).length, bountyCalc(s).cash.Carla]; }), [0, 0, 0]);

  // Exporte
  const pdf = await p.evaluate(async id => { const o = []; for (const x of [sessionPdf(S(id)), groupPdf(G('g')), playerPdf(playerReport('Anna', null))]) { const bl = x instanceof Blob ? x : new Blob([x]); const a = new Uint8Array(await bl.arrayBuffer()); let t = ''; a.forEach(c => { t += String.fromCharCode(c); }); o.push(t); } playerImage(playerReport('Anna', null)); sessionImage(S(id)); return o; }, id);
  pdf.forEach((t, i) => fs.writeFileSync(`${S}/nocall${i}.pdf`, Buffer.from(t, 'latin1')));
  eq('PDF Abend und Spielerkarte', [/ohne Mitg\./.test(pdf[0]), /ohne Mitgeher/.test(pdf[2])], [true, true]);
  const csv = await p.evaluate(async () => { let t = ''; shareOrDownload = c => { t = c; return true; }; const k = Object.keys(A).find(k => /csv/i.test(k)); stack = [{ v: 'group', id: 'g' }]; A[k]({ dataset: {} }); return t; });
  const z = csv.split('\r\n').map(x => x.split(';')); eq('CSV', [z[0][z[0].length - 1], z.find(r => r[2] === 'Anna').slice(-1)[0], z.every(r => r.length === z[0].length)], ['All-ins ohne Mitgeher', '2', true]);
  console.log('Fehler:', JSON.stringify(errs));
  await b.close();
})();
