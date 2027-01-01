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
  for (const file of CORE) assert.ok(fs.existsSync(path.join(root, file.split('?')[0])), file);
  const assets = [...read('alpine/ascend.css').matchAll(/url\(([^)]+)\)/g)].map(m => 'alpine/' + m[1]);
  const icons = JSON.parse(read('manifest.webmanifest')).icons.map(icon => icon.src);
  for (const file of ['index.html',html.match(/href="(alpine\/ascend\.css[^"]*)"/)[1],'alpine/summit.webp','alpine/terrain.js',...assets,...icons]) {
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

test('each route reaches the flag and mirrors across the screen in Arabic', () => {
  const terrain = vm.runInNewContext(read('alpine/terrain.js') + '\nsummitTerrain');
  for (const width of [320, 390, 1360]) {
    for (const [night, twilight, haze] of [[false,false,0], [false,true,0.8], [true,false,0.1]]) {
      const dimensions = { width, height: width < 600 ? 240 : 360, top: 60 };
      const options = { ...dimensions, seed: 17, night, twilight, haze, season: 0.5,
        id: 'test', sky: ['#13234a','#274380','#526f99'] };
      const a = terrain({ ...options, rtl: false });
      const b = terrain({ ...options, rtl: true });
      for (const scene of [a,b]) {
        assert.doesNotMatch(scene.distant + scene.middle + scene.foreground, /NaN|undefined|Infinity/);
        assert.deepEqual(scene.trail.at(-1), scene.peak);
        assert.ok(scene.trail.every(([x,y]) => x > 0 && x < width &&
          y > dimensions.top && y < dimensions.height));
      }
      a.trail.forEach(([x,y], i) => {
        assert.ok(Math.abs(x + b.trail[i][0] - width) < 0.11);
        assert.equal(y, b.trail[i][1]);
      });
    }
  }
});
