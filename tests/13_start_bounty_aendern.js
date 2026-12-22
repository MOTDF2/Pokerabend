// Test: Start bei langsamem Netz aus dem Cache, Bounty-Änderung im laufenden Turnier
// Aufruf aus dem Repo-Ordner: node tests/13_start_bounty_aendern.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const errs = [], root = process.cwd(); let delay = 0, extra = '';
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
  const srv = http.createServer((q, r) => {
    let f = q.url.split('?')[0]; if (f === '/') f = '/index.html';
    setTimeout(() => fs.readFile(path.join(root, path.normalize(f)), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }); r.end(f === '/index.html' ? String(d).replace('</body>', extra + '</body>') : d); }), delay);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = `http://localhost:${srv.address().port}/index.html`;
  const b = await chromium.launch(), ctx = await b.newContext({ ...devices['iPhone 13'] }), p = await ctx.newPage();
  let fragen = 0, ja = true;
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { fragen++; ja ? d.accept() : d.dismiss(); });
  const eq = (n, i, s) => { const ok = JSON.stringify(i) === JSON.stringify(s); console.log(ok ? 'ok   ' : 'FALSCH', n, ok ? '' : `ist ${JSON.stringify(i)}, soll ${JSON.stringify(s)}`); if (!ok) errs.push(n); };
  await p.goto(url); await p.waitForFunction(() => !!navigator.serviceWorker.controller); await p.waitForTimeout(500);

  // Start: schnelles Netz = neue Version, langsames Netz = nach rund 4 s gespeicherte, späte Antwort landet im Cache
  const marke = () => p.evaluate(() => (document.documentElement.innerHTML.match(/MARKE-\d/) || ['ohne'])[0]);
  extra = '<!--MARKE-1-->'; await p.reload(); eq('Schnelles Netz: neue Version', await marke(), 'MARKE-1');
  extra = '<!--MARKE-2-->'; delay = 7000; let t = Date.now(); await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => typeof LOADED !== 'undefined' && LOADED); const ms = Date.now() - t;
  console.log('Start bei langsamem Netz:', ms, 'ms'); eq('Start nach rund 4 s', ms > 3500 && ms < 6500, true); eq('Langsames Netz: gespeicherte Version', await marke(), 'MARKE-1');
  await p.waitForTimeout(4500); delay = 0; srv.close(); srv.closeAllConnections(); await p.reload();
  eq('Danach offline: späte Antwort gespeichert', await marke(), 'MARKE-2');

  // Bounty: Einsatz 20, Bounty 5
  await p.evaluate(() => {
    window.mk = async () => {
      const n = ['A', 'B', 'C', 'D'];
      D = { members: n.map(x => ({ id: x, name: x })), groups: [groupDefaults({ id: 'g', name: 'G', memberIds: n.slice(), buyIn: 2000 })], sessions: [] };
      const st = Date.now() - 60000, s = { id: 's', groupId: 'g', mode: 'turnier', start: st, end: null, status: 'open', tour: JSON.parse(JSON.stringify(G('g').tour)), players: n.map(x => ({ memberId: x, end: null })), events: [] };
      delete s.tour.on; Object.assign(s.tour.bounty, { on: true, auto: false, amt: 500 }); s.tour.level = 0; s.tour.clock = { t: Date.now(), brk: false };
      n.forEach(x => addBuy(s, x, 2000, st)); D.sessions.push(s); stack = [{ v: 'groups' }, { v: 'session', id: 's' }, { v: 'tourset', id: 's' }]; render();
    };
    window.raus = async (m, by) => { M = { m, opp: by }; A.bustSave(); await new Promise(r => setTimeout(r, 3)); };
    window.st = () => { const s = S('s'), c = bountyCalc(s); return { A: c.cash.A, kopf: ['A', 'B', 'C', 'D'].map(m => c.head[m]), total: bountyTotal(s) }; };
  });
  const setz = async v => { await p.fill('[data-ts=bountyAmt]', v); await p.locator('[data-ts=bountyAmt]').blur(); };
  await p.evaluate(() => mk()); await setz('8');
  eq('Vor dem ersten Ausscheiden: gilt für alle', await p.evaluate(() => st()), { A: 0, kopf: [800, 800, 800, 800], total: 3200 });
  await p.evaluate(() => mk()); await p.evaluate(() => raus('B', 'A')); await setz('8');
  eq('Hinweis', await p.textContent('#toast'), 'Bounty CHF 8.00 gilt nur für neue Einsätze.');
  eq('Danach: bisherige bleiben', await p.evaluate(() => st()), { A: 500, kopf: [500, 0, 500, 500], total: 2000 });
  await p.evaluate(() => { stack.pop(); render(); A.tRebuy({ dataset: { m: 'B' } }); stack.push({ v: 'tourset', id: 's' }); render(); });
  eq('Rebuy mit neuem Bounty', await p.evaluate(() => st()), { A: 500, kopf: [500, 800, 500, 500], total: 2800 });
  await setz('10');
  eq('Zweite Änderung', await p.evaluate(() => st()), { A: 500, kopf: [500, 800, 500, 500], total: 2800 });
  eq('Abschluss: Summe stimmt', await p.evaluate(async () => { stack.pop(); render(); await raus('D', 'A'); await raus('C', 'A'); await raus('B', 'A'); A.tourFinish(); const s = S('s'), a = s.players[0]; return { bounty: a.bounty, end: a.end, diff: sessStats(s).diff }; }), { bounty: 2800, end: 10000, diff: 0 });
  // von automatisch (1/4 des Einsatzes) auf eigenen Betrag
  await p.evaluate(async () => { await mk(); S('s').tour.bounty.auto = true; await raus('B', 'A'); stack = [{ v: 'groups' }, { v: 'session', id: 's' }, { v: 'tourset', id: 's' }]; render(); });
  eq('Auto-Bounty nach Umstellung auf eigenen Betrag', await (async () => { await p.click('[data-ts=bountyAuto]'); await setz('3'); return p.evaluate(() => st()); })(), { A: 500, kopf: [500, 0, 500, 500], total: 2000 });
  // Art und Ein/Aus: Rückfrage, Abbrechen ändert nichts
  fragen = 0; ja = false; await p.selectOption('[data-ts=bountyType]', 'pko'); await p.click('[data-ts=bountyOn]');
  eq('Abgelehnt: unverändert', [fragen, await p.evaluate(() => [S('s').tour.bounty.type, S('s').tour.bounty.on]), await p.inputValue('[data-ts=bountyType]'), await p.isChecked('[data-ts=bountyOn]')], [2, ['fix', true], 'fix', true]);
  ja = true; await p.selectOption('[data-ts=bountyType]', 'pko'); eq('Bestätigt: PKO', await p.evaluate(() => st()), { A: 250, kopf: [750, 0, 500, 500], total: 2000 });
  console.log('Fehler:', JSON.stringify(errs));
  await b.close();
})();
