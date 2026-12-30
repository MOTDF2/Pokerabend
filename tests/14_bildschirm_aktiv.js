// Test: Bildschirm während eines Abends aktiv lassen (Einstellung unter «Daten»), mit nachgebildetem Wake Lock
// Aufruf aus dem Repo-Ordner: node tests/14_bildschirm_aktiv.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
const fs = require('fs');
(async () => {
  const S = process.argv[2] || require('os').tmpdir(), errs = [];
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => {
    window.wach = 0; window.locks = [];
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
      const l = new EventTarget(); let on = true; wach++; locks.push(l);
      l.release = async () => { if (on) { on = false; wach--; l.dispatchEvent(new Event('release')); } }; return l;
    } } });
  });
  const eq = (n, i, s) => { const ok = JSON.stringify(i) === JSON.stringify(s); console.log(ok ? 'ok   ' : 'FALSCH', n, ok ? '' : `ist ${JSON.stringify(i)}`); if (!ok) errs.push(n); };
  const wach = async () => { await p.waitForTimeout(1300); return p.evaluate(() => wach); };
  await p.goto('file://' + process.cwd() + '/index.html'); await p.waitForTimeout(400);
  await p.evaluate(async () => { const n = ['A', 'B', 'C']; D = { members: n.map(x => ({ id: x, name: x })), groups: [groupDefaults({ id: 'g', name: 'G', memberIds: n, buyIn: 2000 })], sessions: [] }; await save(); });
  const neu = async () => { await p.evaluate(() => { stack = [{ v: 'groups' }, { v: 'group', id: 'g' }]; render(); }); await p.click('text=+ Neuer Abend'); await p.click('#sheet [data-a=nsNext]'); await p.click('#sheet [data-a=createSession]'); };
  const box = 'input[data-f=wakeOn]';
  await neu(); eq('Standard aus: Bildschirm normal', await wach(), 0);
  await p.click('.tab[data-t=data]'); eq('Schalter aus', await p.isChecked(box), false);
  await p.check(box); await p.screenshot({ path: S + '/bildschirm.png' });
  eq('Ohne geöffneten Abend', await wach(), 0);
  await neu(); eq('Neuer Abend: aktiv', await wach(), 1);
  await p.evaluate(() => locks[locks.length - 1].release()); eq('Vom System beendet: neu angefordert', await wach(), 1);
  await p.click('[data-a=pause]'); eq('Pause: bleibt aktiv', await wach(), 1); await p.click('[data-a=resume]');
  await p.click('[data-a=endSession]'); eq('Endbeträge: bleibt aktiv', await wach(), 1);
  await p.locator('.endInp').first().fill('60'); await p.click('[data-a=settleSave]'); eq('Abgeschlossen: normal', await wach(), 0);
  await p.click('[data-a=reopen]'); eq('Wieder geöffnet: aktiv', await wach(), 1);
  await p.click('.tab[data-t=wiki]'); eq('Abend verlassen: normal', await wach(), 0);
  await p.evaluate(() => { const s = D.sessions.find(x => x.status === 'open'); s.noTime = true; stack = [{ v: 'session', id: s.id }]; render(); }); eq('Nachgetragener Abend: normal', await wach(), 0);
  // Turnier: eigene Einstellung gilt unabhängig
  const tur = w => p.evaluate(w => { G('g').tour.on = true; const s = D.sessions.find(x => x.status === 'open'); delete s.noTime; s.mode = 'turnier'; s.tour = JSON.parse(JSON.stringify(G('g').tour)); s.tour.level = 0; s.tour.clock = { t: Date.now(), brk: false }; s.tour.timer.wake = w; stack = [{ v: 'session', id: s.id }]; render(); }, w);
  await tur(false); eq('Turnier ohne eigene Einstellung: aktiv', await wach(), 1);
  await p.evaluate(() => { META.wake = false; }); eq('Beides aus: normal', await wach(), 0);
  await tur(true); eq('Nur Turnier-Einstellung: aktiv', await wach(), 1);
  // gespeichert und im Backup
  await p.click('.tab[data-t=data]'); await p.check(box); await p.waitForTimeout(200); await p.reload(); await p.waitForTimeout(400); await p.click('.tab[data-t=data]');
  eq('Nach Neustart', await p.isChecked(box), true);
  await p.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=exportJson]')]), f = S + '/b14.json'; await dl.saveAs(f);
  await p.uncheck(box); await p.setInputFiles('#importFile', f); await p.waitForTimeout(300); eq('Nach Import', await p.isChecked(box), true);
  const j = JSON.parse(fs.readFileSync(f, 'utf8')); delete j.settings; fs.writeFileSync(f, JSON.stringify(j));
  await p.setInputFiles('#importFile', f); await p.waitForTimeout(300); eq('Altes Backup lässt Einstellung', await p.isChecked(box), true);
  console.log('Fehler:', JSON.stringify(errs));
  await b.close();
})();
