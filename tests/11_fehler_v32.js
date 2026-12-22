// Test: Laden/Import ohne Datenverlust, Bounty, Verlauf, Level/Timer, Rebuy, Statistik-Tempo, Entwurf, Ausgleich, Update-Suche
// Aufruf aus dem Repo-Ordner: node tests/11_fehler_v32.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const S = process.argv[2] || require('os').tmpdir(), root = process.cwd(), errs = [];
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
  const srv = http.createServer((q, r) => {
    let f = q.url.split('?')[0]; if (f === '/') f = '/index.html';
    fs.readFile(path.join(root, path.normalize(f)), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }); r.end(d); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = `http://localhost:${srv.address().port}/index.html`;
  const b = await chromium.launch(), ctx = await b.newContext({ ...devices['iPhone 13'] }), p = await ctx.newPage();
  const watch = x => { x.on('pageerror', e => errs.push(e.message)); x.on('dialog', d => d.accept()); };
  watch(p);
  const eq = (name, ist, soll) => { const a = JSON.stringify(ist), c = JSON.stringify(soll), ok = a === c; console.log(ok ? 'ok   ' : 'FALSCH', name, ok ? '' : `ist ${a}, soll ${c}`); if (!ok) errs.push(name); };
  const T = async (name, soll, f, a) => { try { eq(name, await p.evaluate(f, a), soll); } catch (e) { errs.push(name + ': ' + e.message.split('\n')[0]); } };
  await p.goto(url); await p.waitForTimeout(1200);
  const helfer = () => {
    window.mk = (o = {}) => {
      const n = ['A', 'B', 'C', 'D'];
      D = { members: n.map(x => ({ id: x, name: x })), groups: [groupDefaults({ id: 'g', name: 'G', memberIds: n.slice(), buyIn: 2000 })], sessions: [] };
      const st = o.start || Date.now() - 60000, s = { id: 's', groupId: 'g', start: st, end: null, status: 'open', players: n.map(x => ({ memberId: x, end: null })), events: [] };
      if (o.cash) { s.blinds = { sb: 10, bb: 20 }; s.chips = G('g').chips.map(c => ({ ...c })); }
      else { s.mode = 'turnier'; s.tour = JSON.parse(JSON.stringify(G('g').tour)); delete s.tour.on; s.tour.bounty.on = !o.noBounty; s.tour.level = 0; s.tour.clock = { t: Date.now(), brk: false }; }
      if (o.noTime) s.noTime = true;
      n.forEach(x => addBuy(s, x, 2000, st)); D.sessions.push(s); META.endMode = 'amt';
      stack = [{ v: 'groups' }, { v: 'session', id: 's' }]; render(); return s;
    };
    window.wait = ms => new Promise(r => setTimeout(r, ms));
    window.pl = (s, m) => s.players.find(x => x.memberId === m);
    window.raus = async (m, by) => { M = { m, opp: by || null }; A.bustSave(); await wait(3); };
  };
  await p.addInitScript(helfer); await p.evaluate(helfer);

  // Bounty und Knockouts
  for (const [n, me, won] of [['gewonnen', 'A', '1'], ['verloren', 'B', '0']])
    await T('Doch nicht raus nach All-in ' + n, { out: null, cash: 0, kopf: 500, ko: 0, allins: 1 }, ([me, won]) => {
      const s = mk(); M = { m: me, opp: me === 'A' ? 'B' : 'A' }; A.allinSave({ dataset: { won, bust: '1' } }); M = { m: 'B' }; A.unbust();
      const c = bountyCalc(s); return { out: pl(s, 'B').out, cash: c.cash.A, kopf: c.head.B, ko: nightKo(s, sessStats(s)).A || 0, allins: s.events.filter(e => e.type === 'allin').length };
    }, [me, won]);
  await T('Bounty bei Startzeit in der Zukunft', { cash: 500, kopf: 0 }, async () => { const s = mk({ noTime: true, start: Date.now() + 3 * 3600e3 }); await raus('B', 'A'); const c = bountyCalc(s); return { cash: c.cash.A, kopf: c.head.B }; });

  // Ganzes Turnier: Preisgeld, Bounty, Kontrollsumme; danach gesperrter Verlauf
  await T('Turnier: Endbeträge', { end: [8000, 0, 0, 0], platz: [1, 2, 3, 4], diff: 0, bounty: 2000 }, async () => {
    const s = mk(); await raus('D', 'A'); await raus('C', 'A'); await raus('B', 'A'); A.tourFinish();
    return { end: s.players.map(x => x.end), platz: s.players.map(x => x.place), diff: sessStats(s).diff, bounty: pl(s, 'A').bounty };
  });
  await T('Abgeschlossen: kein Löschen', { n: 4, knopf: 0, warnung: false }, () => { const s = S('s'), e = s.events[1]; A.delEvent({ dataset: { id: e.id } }); return { n: s.events.filter(e => e.type === 'buyin').length, knopf: document.querySelectorAll('[data-a=delEvent]').length, warnung: /Kontrollsumme/.test($('app').textContent) }; });
  await T('Alte Abweichung wird gemeldet und behoben', { warnung: true, diff: 0 }, () => { const s = S('s'); s.events.splice(1, 1); render(); const w = /Kontrollsumme stimmt nicht/.test($('app').textContent); document.querySelector('.banner [data-a=reopen]').click(); A.tourFinish(); return { warnung: w, diff: sessStats(s).diff }; });
  await T('Cash Game: Löschen am offenen Abend', 3, () => { const s = mk({ cash: true }); document.querySelector('[data-a=delEvent]').click(); return s.events.length; });

  // Level und Timer
  await T('Gespieltes/laufendes Level bleibt', { n: 12, bb: true, knoepfe: 7 }, () => { const s = mk(); s.tour.level = 4; const bb = s.tour.levels[4].bb; stack.push({ v: 'tourset', id: 's' }); render(); A.lvDel({ dataset: { i: '1' } }); A.lvDel({ dataset: { i: '4' } }); return { n: s.tour.levels.length, bb: s.tour.levels[tLv(s)].bb === bb, knoepfe: document.querySelectorAll('[data-a=lvDel]').length }; });
  await T('Künftiges Level löschbar', 11, () => { A.lvDel({ dataset: { i: '7' } }); return S('s').tour.levels.length; });
  await T('+1/−1 min und Neustart', [21, 20, 19, 20], () => { const s = mk(), r = () => Math.round(remain(s) / 60000), o = []; ['1', '-1', '-1', '0'].forEach(d => { A.clkAdj({ dataset: { d } }); o.push(r()); }); return o; });
  await T('+1 min gilt nur für dieses Level', 20, () => { const s = mk(); A.clkAdj({ dataset: { d: '1' } }); A.lvMove({ dataset: { d: '1' } }); return Math.round(remain(s) / 60000); });
  await T('+1 min während Pause', 21, () => { const s = mk(), t = Date.now(); s.tour.clock.t = t - 300000; s.pauses = [{ from: t - 300000, to: null }]; A.clkAdj({ dataset: { d: '1' } }); return Math.round(remain(s) / 60000); });

  // Rebuys
  await T('Zusatz-Einsatz holt zurück', { out: null, n: 2, kopf: 500 }, async () => { const s = mk(); await raus('B', 'A'); A.pmenu({ dataset: { m: 'B' } }); document.querySelector('[data-f=cAmt]').value = '20'; A.buyCustom(); return { out: pl(s, 'B').out, n: sessStats(s).map.B.buys.length, kopf: bountyCalc(s).head.B }; });
  await T('Rebuy gelöscht: wieder raus', { out: true, n: 1 }, () => { const s = S('s'), e = s.events.filter(e => e.type === 'buyin' && e.memberId === 'B').pop(); A.delEvent({ dataset: { id: e.id } }); return { out: pl(s, 'B').out === s.events.find(e => e.type === 'bust').t, n: sessStats(s).map.B.buys.length }; });
  await T('Bust gelöscht: wieder drin', null, () => { const s = S('s'); A.delEvent({ dataset: { id: s.events.find(e => e.type === 'bust').id } }); return pl(s, 'B').out; });

  // Entwurf der Endbeträge
  await T('Endbeträge nach Zurück', { wert: '33', summe: true }, async () => { mk({ cash: true }); await save(); A.endSession(); const i = document.querySelector('.endInp'); i.value = '33'; i.dispatchEvent(new Event('input', { bubbles: true })); back(); A.endSession(); await wait(400); return { wert: document.querySelector('.endInp').value, summe: /33\.00/.test(document.querySelector('[data-sum]').textContent) }; });
  await p.reload(); await p.waitForTimeout(500);
  await T('Endbeträge nach Neustart, danach Abschluss', { wert: '33', entwurf: false, status: 'closed', netto: [1300, 700, -2000, 0] }, () => {
    stack = [{ v: 'groups' }, { v: 'session', id: 's' }]; A.endSession(); const w = document.querySelector('.endInp').value;
    ['33', '27', '0', '20'].forEach((v, k) => { document.querySelectorAll('.endInp')[k].value = v; }); A.settleSave();
    const s = S('s'), st = sessStats(s); return { wert: w, entwurf: 'endDraft' in s, status: s.status, netto: ['A', 'B', 'C', 'D'].map(m => st.map[m].net) };
  });

  // Ausgleich: bekanntes Beispiel und Vergleich mit vollständiger Suche
  await T('Ausgleich 3 statt 4', 3, () => settleTx([{ id: 'a', net: 600 }, { id: 'b', net: 500 }, { id: 'c', net: -500 }, { id: 'd', net: -400 }, { id: 'e', net: -200 }]).length);
  await T('Ausgleich: 300 Zufallsfälle minimal und korrekt', 0, () => {
    const min = v => { v = v.filter(x => x); if (!v.length) return 0; let b = 99; for (let i = 1; i < v.length; i++) if (v[0] * v[i] < 0) { const w = v.slice(1); w[i - 1] += v[0]; b = Math.min(b, 1 + min(w)); } return b; };
    let bad = 0;
    for (let k = 0; k < 300; k++) {
      const n = 2 + k % 6, v = Array.from({ length: n - 1 }, () => Math.round(Math.random() * 12 - 6) * 100); v.push(-v.reduce((a, x) => a + x, 0));
      const tx = settleTx(v.map((net, i) => ({ id: i, net }))), r = v.slice(); tx.forEach(t => { r[t.from] += t.v; r[t.to] -= t.v; });
      if (r.some(x => x) || tx.some(t => !(t.v > 0)) || tx.length !== min(v)) bad++;
    }
    return bad;
  });
  await T('Ausgleich: 14 und 20 Spieler schnell und korrekt', [true, true], () => [14, 20].map(n => { const v = Array.from({ length: n - 1 }, (_, i) => (i % 2 ? 1 : -1) * (1000 + i * i * 37)); v.push(-v.reduce((a, x) => a + x, 0)); const t = performance.now(), tx = settleTx(v.map((net, i) => ({ id: i, net }))), ms = performance.now() - t; tx.forEach(x => { v[x.from] += x.v; v[x.to] -= x.v; }); return v.every(x => !x) && ms < 500; }));

  // Statistik mit 400 Abenden
  const ms = await p.evaluate(() => {
    mk({ cash: true }); D.sessions = [];
    for (let k = 0; k < 400; k++) { const st = Date.now() - k * 864e5, s = { id: 'x' + k, groupId: 'g', start: st, end: st + 1e7, status: 'closed', players: ['A', 'B', 'C', 'D'].map((m, i) => ({ memberId: m, end: [4000, 2000, 1000, 1000][(i + k) % 4] })), events: [] }; s.players.forEach(x => addBuy(s, x.memberId, 2000, st)); D.sessions.push(s); }
    const t = performance.now(); stack = [{ v: 'group', id: 'g', sub: 'stats' }]; render(); return Math.round(performance.now() - t);
  });
  console.log('Statistik 400 Abende:', ms, 'ms'); if (ms > 2000) errs.push('Statistik langsam');

  // Import: defekte Backups ändern nichts, gültiges und altes Backup gehen
  await p.evaluate(async () => { mk({ cash: true }); await save(); });
  const imp = async j => { await p.evaluate(() => { window.__al = ''; window.alert = m => { window.__al = m; }; }); await p.setInputFiles('#importFile', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(typeof j === 'string' ? j : JSON.stringify(j)) }); await p.waitForTimeout(150); return p.evaluate(async () => ({ n: D.sessions.length, gespeichert: (await Storage.get('data')).sessions.length, fehler: !!window.__al })); };
  const ok1 = { n: 1, gespeichert: 1, fehler: true };
  eq('Import: Gruppe defekt', await imp({ members: [], groups: [null], sessions: [] }), ok1);
  eq('Import: Abend ohne Spieler', await imp({ members: [], groups: [], sessions: [{ id: 'x', start: 1, events: [] }] }), ok1);
  eq('Import: abgeschnittene Datei', await imp('{"data":{"members":['), ok1);
  const alt = i => ({ id: 'a' + i, groupId: 'g', start: 1.7e12 + i, end: 1.7e12 + 1e7, status: 'closed', blinds: { sb: 10, bb: 20 }, players: [{ memberId: 'A', end: 2000 }], events: [{ id: 'e' + i, t: 1.7e12 + i, type: 'buyin', memberId: 'A', amount: 2000 }] });
  eq('Import: altes Backup', await imp({ app: 'pokerrunde', format: 1, data: { members: [{ id: 'A', name: 'A' }], groups: [{ id: 'g', name: 'G', memberIds: ['A'], buyIn: 2000 }], sessions: [alt(1), alt(2)] } }), { n: 2, gespeichert: 2, fehler: false });

  // Ladefehler: dauerhaft = Hinweis und kein Überschreiben, einmalig = lädt normal
  for (const [name, n, soll] of [['dauerhaft', 99, { hinweis: true, sichtbar: 0, gespeichert: 2 }], ['einmalig', 1, { hinweis: false, sichtbar: 2, gespeichert: 2 }]]) {
    const q = await ctx.newPage(); watch(q);
    await q.addInitScript(n => { const o = IDBObjectStore.prototype.get; let k = 0; window.__o = o; IDBObjectStore.prototype.get = function (x) { if (x === 'data' && k++ < n) throw new Error('Connection lost'); return o.call(this, x); }; }, n);
    await q.goto(url); await q.waitForTimeout(1300);
    if (n === 99) await q.screenshot({ path: S + '/ladefehler.png' });
    eq('Ladefehler ' + name, await q.evaluate(async () => { const h = /nicht gelesen/.test($('app').textContent), sicht = D.sessions.length; await save(); await saveMeta(); IDBObjectStore.prototype.get = window.__o; return { hinweis: h, sichtbar: sicht, gespeichert: (await Storage.get('data')).sessions.length }; }), soll);
    await q.close();
  }

  // Update-Suche: online, Server weg, offline; App startet weiterhin offline
  await p.reload(); await p.waitForTimeout(600);
  const upd = () => p.evaluate(async () => { await A.checkUpdate(); return $('toast').textContent; });
  eq('Update online', /ist aktuell/.test(await upd()), true);
  eq('Service Worker aktiv', await p.evaluate(() => !!navigator.serviceWorker.controller), true);
  srv.close(); srv.closeAllConnections();
  eq('Update, Server nicht erreichbar', await upd(), 'Update-Prüfung nicht möglich. Internetverbindung prüfen.');
  await ctx.setOffline(true);
  eq('Update offline', await upd(), 'Kein Internet: Update-Prüfung nicht möglich.');
  await p.reload(); await p.waitForTimeout(600);
  eq('Start offline', await p.evaluate(() => D.sessions.length), 2);
  console.log('Fehler:', JSON.stringify(errs));
  await b.close();
})();
