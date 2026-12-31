/* Run with node --test tests/alpine.test.cjs. No browser or credentials needed. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html');
const worker = read('sw.js');

// The shipped app is a single static document. Test its helpers without starting Firebase.
function section(start, end) {
  const a = html.indexOf(start);
  const b = html.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, 'Missing section beginning ' + start);
  return html.slice(a, b);
}

const { ridgeProgress, splitSchedule, skySun, pStats } = vm.runInNewContext(`
  ${section('const clamp=', 'const DAYS=')}
  ${section('function ridgeProgress(', 'function bindRidge(')}
  ${section('function splitSchedule(', 'function rToday(')}
  ${section('function skySun(', 'function envOf(')}
  ${section('const counts=', '\n')}
  ${section('const isDue=', 'function logMove(')}
  ({ridgeProgress, splitSchedule,
    skySun: mode => { displayMode = mode; return skySun(new Date()); }, pStats})
`, {
  displayMode: 'auto', sunAt: () => ({ e: 0.12 }),
  tk: () => '2026-12-31', nowM: () => 720,
  dayAll: d => [
    { d, fr: 1, s: 480, e: 540 }, { d, fr: 0.5, s: 705, e: 735 },
    { d, fr: 0, s: 840, e: 870 }, { d, fr: 0, opt: true }, { d, fr: 0, bg: true }
  ]
});

test('all inline scripts and the service worker parse', () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0);
  for (const [, source] of scripts) new vm.Script(source);
  new vm.Script(worker);
});

test('the offline install includes local artwork, styles, fonts, icons and the app shell', () => {
  const { CORE, LABEL } = vm.runInNewContext(worker + '\n;({CORE,LABEL})', {
    self: { addEventListener() {} }
  });
  assert.equal(LABEL, html.match(/window\.BM_VER='([^']+)'/)[1]);
  for (const file of CORE) assert.ok(fs.existsSync(path.join(root, file)), file);
  const assets = [...read('alpine/ascend.css').matchAll(/url\(([^)]+)\)/g)].map(m => 'alpine/' + m[1]);
  const icons = JSON.parse(read('manifest.webmanifest')).icons.map(icon => icon.src);
  for (const file of ['index.html','alpine/ascend.css','alpine/summit.webp',...assets,...icons]) {
    assert.ok(CORE.includes('./' + file), file);
  }
});

test('the trail counts finished sessions and moves for partial tasks', () => {
  const day = { n: 4, full: 2, dn: 2.5 };
  const result = ridgeProgress(day, null, true);
  assert.equal(result.weekly, false);
  assert.equal(result.done, 2);
  assert.equal(result.q, 0.625);
  assert.equal(ridgeProgress({ n: 0, full: 0, dn: 0 }, null, false).q, 0);
  assert.equal(ridgeProgress({ n: 1, full: 1, dn: 1 }, null, false).q, 1);
});

test('weekly trail uses all planned sessions while the summary only counts those due', () => {
  const { all } = pStats(['2026-12-31']);
  const week = ridgeProgress({}, all, true);
  assert.equal(all.n, 2);
  assert.equal(week.count, 3);
  assert.equal(week.done, 1);
  assert.equal(week.q, 0.5);
});

test('current and completed blocks appear once, nested sessions stay in their band', () => {
  const current = { s: 20, fr: 0.5 };
  const band = { s: 100, e: 200, bg: true };
  const nested = { s: 105, fr: 1 };
  const done = { s: 200, fr: 1 };
  const next = { s: 220, fr: 0 };
  const { active, completed } = splitSchedule([current, band, nested, done, next], current);
  assert.deepEqual([...active], [band, nested, next]);
  assert.deepEqual([...completed], [done]);
});

test('fixed appearances and Auto use the intended light', () => {
  assert.equal(skySun('light').day, true);
  assert.equal(skySun('dark').day, false);
  assert.equal(skySun('auto').e, 0.12);
});

test('both languages have all of the new controls', () => {
  const strings = vm.runInNewContext(section('const STR={en:', 'const secAr=') + '\nSTR', { LEV: false });
  for (const lang of ['en','ar']) {
    for (const key of ['showDay','showWeek','schedule','finished','weekSoFar','appearance','themeAuto','themeLight','themeDark']) {
      assert.ok(strings[lang][key], lang + ' ' + key);
    }
    assert.match(strings[lang].ridgeCount(2, 5), /2.*5/);
  }
});
