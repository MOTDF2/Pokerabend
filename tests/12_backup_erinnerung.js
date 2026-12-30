// Test: Backup-Erinnerung einstellbar (30/60/90/180/365 Tage oder keine), gespeichert und im Backup enthalten
// Aufruf aus dem Repo-Ordner: node tests/12_backup_erinnerung.js [Ausgabeordner]
const { chromium, devices } = require('playwright');
const fs = require('fs');
(async () => {
  const S = process.argv[2] || require('os').tmpdir(), errs = [];
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const eq = (n, i, s) => { const ok = JSON.stringify(i) === JSON.stringify(s); console.log(ok ? 'ok   ' : 'FALSCH', n, ok ? '' : JSON.stringify(i)); if (!ok) errs.push(n); };
  await p.goto('file://' + process.cwd() + '/index.html'); await p.waitForTimeout(400);
  const banner = tage => p.evaluate(t => { META.lastBackup = t == null ? null : Date.now() - t * 864e5; setTab('groups'); return /Letzte Datensicherung/.test($('app').textContent); }, tage);
  eq('Ohne Abende keine Erinnerung', await banner(null), false);
  await p.evaluate(async () => { D = { members: [{ id: 'A', name: 'A' }], groups: [groupDefaults({ id: 'g', name: 'G', memberIds: ['A'], buyIn: 2000 })], sessions: [{ id: 's', groupId: 'g', start: 1.7e12, end: 1.7e12 + 1e7, status: 'closed', players: [{ memberId: 'A', end: 0 }], events: [] }] }; await save(); });
  eq('Standard 90: Tag 89 / 91 / nie', [await banner(89), await banner(91), await banner(null)], [false, true, true]);
  const sel = 'select[data-f=bkDays]';
  await p.click('.tab[data-t=data]');
  eq('Auswahl', await p.$$eval(sel + ' option', o => o.map(x => x.textContent)), ['alle 30 Tage', 'alle 60 Tage', 'alle 90 Tage', 'alle 180 Tage', 'alle 365 Tage', 'keine Erinnerung']);
  await p.screenshot({ path: S + '/backup.png' });
  for (const n of [30, 60, 90, 180, 365]) { await p.click('.tab[data-t=data]'); await p.selectOption(sel, String(n)); eq('Intervall ' + n, [await banner(n - 1), await banner(n + 1)], [false, true]); }
  await p.click('.tab[data-t=data]'); await p.selectOption(sel, '0');
  eq('Keine Erinnerung', [await banner(5000), await banner(null)], [false, false]);
  await p.click('.tab[data-t=data]'); await p.selectOption(sel, '60'); await p.waitForTimeout(200);
  await p.reload(); await p.waitForTimeout(400); await p.click('.tab[data-t=data]');
  eq('Nach Neustart', await p.inputValue(sel), '60');
  await p.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=exportJson]')]), f = S + '/b12.json'; await dl.saveAs(f);
  const j = JSON.parse(fs.readFileSync(f, 'utf8')); eq('Im Backup', j.settings, { backupDays: 60, wake: false });
  await p.click('.tab[data-t=data]'); await p.selectOption(sel, '365');
  await p.setInputFiles('#importFile', f); await p.waitForTimeout(300); eq('Nach Import', await p.inputValue(sel), '60');
  delete j.settings; fs.writeFileSync(f, JSON.stringify(j)); await p.selectOption(sel, '180');
  await p.setInputFiles('#importFile', f); await p.waitForTimeout(300); eq('Altes Backup lässt Einstellung', await p.inputValue(sel), '180');
  console.log('Fehler:', JSON.stringify(errs));
  await b.close();
})();
