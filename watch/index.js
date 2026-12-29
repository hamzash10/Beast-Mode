/* Ascend's helper for a Garmin watch: one small program of your own that stands between the watch and the app.

   From the watch: Garmin's Personal API gives a person his own data, but it does not answer web pages, so the app asks here.
   To the watch: that key can only read, but a watch shows the phone's calendar and its reminders. So the plan goes to one calendar of your own, the phone has it within moments, and the watch has it from the phone.

   This program
   - holds the Garmin key (it comes from a secret, never from the code),
   - answers one Google account only: the owner's, proved by the same sign-in the app already has,
   - can write to one calendar, the one you shared with its account, and touches only the events it made itself,
   - keeps nothing, and writes no data in its log.

   Set: GARMIN_KEY (the Personal API key), OWNER (the Google address that signs in to the app), PROJECT (the Firebase project id).
   May be set: CALENDAR (the id of that calendar), ORIGIN (the page that may ask), PORT. Node 20 or later, no packages.

   GET /?from=2026-12-01&to=2026-12-27   the days, nights, workouts and weights in between, 45 days at most
        &fit=2025-12-28                   and how fit he is, from that day on
   GET /shape                             what Garmin answers, as names and kinds only, with no value in it: for when a field moves
   GET /ok                                that the key and the owner are right, and whether there is a calendar
   POST /plan                             the times of the coming days, {from, to, tz, items: [{k, d, s, e, t, n}]}: the calendar is made to match them */
'use strict';
const http = require('http'), crypto = require('crypto');

const E = process.env, ORIGIN = E.ORIGIN || 'https://hamzash10.github.io', BASE = E.GARMIN_BASE || 'https://personal.connectapi.garmin.com';
const CERTS = E.CERTS || 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const DAY = 864e5, MAX = 45;
class Say extends Error { constructor(code, why) { super(why); this.code = code; this.why = why; } }

/* ---------- who asks: a Firebase sign-in of this project, by the owner ---------- */
let certs = { at: 0, keys: [] };
async function keyOf(kid) {
  if (Date.now() - certs.at > 6 * 36e5 || !certs.keys.some(k => k.kid === kid)) {
    if (Date.now() - certs.at < 6e4 && certs.at) return null; // an unknown key does not send us to Google again and again
    const r = await fetch(CERTS, { signal: AbortSignal.timeout(8e3) }); if (!r.ok) throw new Say(503, 'google');
    certs = { at: Date.now(), keys: (await r.json()).keys || [] };
  }
  return certs.keys.find(k => k.kid === kid) || null;
}
const b64 = s => Buffer.from(String(s), 'base64url');
async function owner(req) {
  const m = /^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(req.headers.authorization || ''); if (!m) throw new Say(401, 'signin');
  let h, p; try { h = JSON.parse(b64(m[1])); p = JSON.parse(b64(m[2])); } catch { throw new Say(401, 'signin'); }
  const now = Date.now() / 1e3, jwk = h.alg === 'RS256' && h.kid ? await keyOf(h.kid) : null;
  const good = jwk && crypto.verify('RSA-SHA256', Buffer.from(m[1] + '.' + m[2]), crypto.createPublicKey({ key: jwk, format: 'jwk' }), b64(m[3]));
  if (!good || p.aud !== E.PROJECT || p.iss !== 'https://securetoken.google.com/' + E.PROJECT || !p.sub || !(p.exp > now) || !(p.iat <= now + 300)) throw new Say(401, 'signin');
  if (p.email_verified !== true || String(p.email || '').toLowerCase() !== String(E.OWNER || '').trim().toLowerCase()) throw new Say(403, 'owner');
}

/* ---------- Garmin: the key buys a pass for a day ---------- */
let pass = null, asking = null;
async function buy() {
  const r = await fetch(BASE + '/personalapitoken-service/personal-api/personal-api-key/token', { method: 'POST', headers: { Authorization: 'ApiKey ' + String(E.GARMIN_KEY || '').trim(), Accept: '*/*' }, redirect: 'error', signal: AbortSignal.timeout(15e3) });
  if (r.status === 401 || r.status === 403) throw new Say(502, 'key'); if (!r.ok) throw new Say(502, r.status === 429 ? 'busy' : 'garmin');
  const t = (await r.text()).trim().replace(/^"|"$/g, ''); let exp = Date.now() / 1e3 + 36e2;
  try { exp = JSON.parse(b64(t.split('.')[1])).exp || exp; } catch { throw new Say(502, 'key'); }
  return { t, exp };
}
async function token() {
  if (pass && pass.exp - Date.now() / 1e3 > 900) return pass.t;
  asking = asking || buy().then(p => (pass = p), e => { throw e; }).finally(() => { asking = null; }); return (await asking).t;
}
async function ask(path, again = true) {
  const r = await fetch(BASE + path, { headers: { Authorization: 'Bearer ' + await token(), Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(2e4) });
  if (r.status === 401 && again) { pass = null; return ask(path, false); }
  if (r.status === 429) throw new Say(502, 'busy'); if (r.status >= 500) { if (!again) return DOWN; await nap(700); return ask(path, false); } if (!r.ok || r.status === 204) return null;
  const s = await r.text(); try { return s ? JSON.parse(s) : null; } catch { return null; }
}
const DOWN = Symbol('down'), nap = ms => new Promise(r => setTimeout(r, ms));

/* ===== shared =====
   what is asked for and what is made of it. The app holds a copy of this part, for the helper that runs on Apps Script and only passes Garmin's answers on.
   Every name here was seen by people who use this API; where two are known both are tried, and what is missing stays missing */
const at = (o, p) => p.split('.').reduce((v, k) => (v == null ? undefined : v[k]), o);
const num = (o, ...ps) => { for (const p of ps) { const v = at(o, p); if (typeof v === 'number' && Number.isFinite(v)) return v; } return null; };
const rows = (x, k) => (Array.isArray(x) ? x : x && typeof x === 'object' ? (Array.isArray(x[k]) ? x[k] : Object.values(x).find(Array.isArray) || []) : []);
const dayOf = o => { const v = o && (typeof o.calendarDate === 'object' && o.calendarDate ? o.calendarDate.localDate : o.calendarDate || o.summaryDate || o.date); return /^\d{4}-\d\d-\d\d/.test(v || '') ? v.slice(0, 10) : null; };
const plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
/* a local time, as text or as milliseconds that already hold the local clock: minutes from the midnight that opens day d */
const mins = (v, d) => { const t = typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v.replace(' ', 'T').replace(/(\.\d+)?(Z)?$/, 'Z')) : NaN; return Number.isFinite(t) ? Math.round((t - Date.parse(d + 'T00:00:00Z')) / 6e4) : null; };
const spans = (a, b, n) => { const o = []; for (let s = a; s <= b; s = plus(s, n)) { const e = plus(s, n - 1); o.push([s, e < b ? e : b]); } return o; };
const kindOf = k => (/swim/.test(k) ? 'swim' : /strength|training|fitness|gym|hiit|cardio/.test(k) ? 'str' : /walk|hik/.test(k) ? 'walk' : /run/.test(k) ? 'run' : /cycl|bik/.test(k) ? 'bike' : 'other');
const put = (D, d) => D[d] || (D[d] = {}), set = (o, k, v, r = 0) => { if (v != null) o[k] = +v.toFixed(r); };
/* what a swim has more than other workouts: its seconds, its lengths and the pool (in centimetres), the strokes, the fastest hundred, the longest part without a stop, and the heart's zones */
const swim = x => { const w = {}, z = [1, 2, 3, 4, 5].map(i => num(x, 'hrTimeInZone_' + i)), I = rows(x.splitSummaries).filter(q => q && /INTERVAL_ACTIVE|SWIM_ACTIVE/.test(q.splitType || '')); for (const [k, r, ...p] of [['tm', 0, 'duration'], ['mv', 0, 'movingDuration'], ['v', 3, 'averageSpeed'], ['ln', 0, 'activeLengths'], ['pl', 0, 'poolLength'], ['wf', 1, 'averageSwolf'], ['sk', 1, 'avgStrokes'], ['st', 0, 'strokes'], ['cd', 1, 'averageSwimCadenceInStrokesPerMinute', 'avgStrokeCadence'], ['f1', 1, 'fastestSplit_100'], ['f4', 1, 'fastestSplit_400']]) set(w, k, num(x, ...p), r);
  if (I.length) { set(w, 'n', I.reduce((s, q) => s + (num(q, 'noOfSplits') || 0), 0)); set(w, 'mx', Math.max(...I.map(q => num(q, 'maxDistanceWithPrecision', 'maxDistance') || 0))); } if (z.some(v => v > 0)) w.z = z.map(v => Math.round(v || 0)); return w; };
/* O.D: the days, O.A: the workouts, O.W: the weights. A job is a path p and what to do with its answer f; it may give more jobs */
function jobs(a, b, O) {
  const { D, A, W } = O, q = [];
  /* the pulse at rest has a place of its own for each day; it is only asked for when the summary of that day did not have it */
  const rest = (d, v) => { if (v > 20 && v < 150) put(D, d).rh = v; }, pulse = d => ({ p: `/wellness-service/wellness/dailyHeartRate?date=${d}`, f: x => rest(d, num(x || {}, 'restingHeartRate')) });
  /* the night after day d: how long he needs (nd) and usually needs (nb), what moves it (nw: h short nights, v a pulse that varies less, t training, n a nap), and between which minutes of the clock Garmin would have him in bed (bw).
     It is told together with the night before it, and the day it carries may be the one he goes to bed on or the one he wakes up on */
  const coming = (d, x) => { const v = num(x, 'actual', 'baseline'), t = dayOf(x); if (!v || t && (t < d || t > plus(d, 1))) return; const o = put(D, plus(d, 1)), w = [num(x, 'recommendedBedtimeStartMins'), num(x, 'recommendedBedtimeEndMins')]; if (o.nd == null) set(o, 'nd', v); set(o, 'nb', num(x, 'baseline')); if (w.every(m => m != null && m >= 0 && m <= 2880)) o.bw = w.map(m => Math.round(m));
    o.nw = [['h', 'sleepHistoryAdjustment', /INCREAS/i], ['v', 'hrvAdjustment', /INCREAS/i], ['t', 'trainingFeedback', /INCREAS|CHRONIC|ACUTE/i], ['n', 'napAdjustment', /DECREAS/i]].filter(([, k, r]) => r.test(x[k] || '')).map(q => q[0]).join(''); };
  for (const [s, e] of spans(a, b, 28)) {
    q.push({ p: `/usersummary-service/v2/dailysummaries?startDate=${s}&endDate=${e}`, f: y => { const L = rows(y, 'data'), more = []; for (const x of L) { const d = dayOf(x); if (!d) continue; const o = put(D, d);
      set(o, 'st', num(x, 'movement.steps.value', 'movement.steps', 'totalSteps')); const im = [num(x, 'intensityMinutes.moderate', 'moderateIntensityMinutes'), num(x, 'intensityMinutes.vigorous', 'vigorousIntensityMinutes')]; if (im.some(v => v != null)) o.im = (im[0] || 0) + 2 * (im[1] || 0);
      set(o, 'sv', num(x, 'stress.avgLevel', 'averageStressLevel')); set(o, 'bn', num(x, 'bodyBattery.latestValue', 'bodyBatteryMostRecentValue')); set(o, 'bh', num(x, 'bodyBattery.maxValue', 'bodyBatteryHighestValue')); set(o, 'bl', num(x, 'bodyBattery.minValue', 'bodyBatteryLowestValue'));
      const t = mins(at(x, 'wellnessChronology.endTimestampLocal') || x.wellnessEndTimeLocal, d); if (t > 0 && t <= 1500) o.bt = t; /* the level now is from this minute of the day: the last thing the watch has told */
      rest(d, num(x, 'heartRate.restingValue', 'restingHeartRate')); if (o.rh == null) more.push(pulse(d)); }
      if (y == null) for (let d = s; d <= e; d = plus(d, 1)) more.push(pulse(d)); return more; } });
    q.push({ p: `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${s}&endDate=${e}`, f: r => { for (const y of rows(r)) { const x = y.dailySleepDTO || y, d = dayOf(x) || dayOf(y), m = num(x, 'sleepTimeSeconds'); if (!d || !m) continue; const o = put(D, d), t = [x.sleepStartTimestampLocal, x.sleepEndTimestampLocal].map(v => mins(v, d));
      o.mn = Math.round(m / 60); if (t[0] != null && t[1] != null) { o.a = t[0]; o.z = t[1]; } else { const g = [x.sleepStartTimestampGMT, x.sleepEndTimestampGMT].map(v => (typeof v === 'number' ? Math.round(v / 6e4) : mins(v, '1970-01-01'))); if (g[0] != null && g[1] != null) { o.ga = g[0]; o.gz = g[1]; } /* minutes since 1970: the app knows the local clock */ }
      const g = ['deep', 'light', 'rem', 'awake'].map(k => num(x, k + 'SleepSeconds')); if (g.some(v => v != null)) o.sg = g.map(v => Math.round((v || 0) / 60));
      set(o, 'sc', num(x, 'sleepScores.overall.value', 'sleepScores.overall')); set(o, 'nd', num(x, 'sleepNeed.actual', 'sleepNeed.baseline')); coming(d, x.nextSleepNeed); set(o, 'ss', num(x, 'avgSleepStress')); set(o, 'br', num(x, 'averageRespirationValue', 'averageRespiration'), 1); set(o, 'ox', num(x, 'averageSpO2Value', 'averageSpO2')); } } });
    q.push({ p: `/hrv-service/hrv/daily/${s}/${e}`, f: r => { for (const x of rows(r, 'hrvSummaries')) { const d = dayOf(x); if (d) set(put(D, d), 'hv', num(x, 'lastNightAvg')); } } });
    /* the energy through each day. Garmin cuts the day into as many parts as it is told, and of each it gives the lowest and the highest; left alone it gives six numbers a day.
       Some come twice, not always in order, and the last rows may hold nothing. One each quarter of an hour is all a line needs: [minutes since 1970, level] */
    const level = c => ({ p: `/wellness-service/wellness/bodyBattery/reports/daily?startDate=${s}&endDate=${e}${c}`, f: r => { let n = 0; for (const x of rows(r)) { const d = dayOf(x), V = Array.isArray(x.bodyBatteryValuesArray) ? x.bodyBatteryValuesArray.filter(Array.isArray) : []; if (!d || !V.length) continue; const J = x.bodyBatteryValueDescriptorDTOList || x.bodyBatteryValueDescriptors || [], ix = (re, i) => { const j = J.find(k => re.test(k.bodyBatteryValueDescriptorKey || k.key || '')) || {}; return j.bodyBatteryValueDescriptorIndex != null ? j.bodyBatteryValueDescriptorIndex : j.index != null ? j.index : i; }, it = ix(/timestamp/i, 0), il = ix(/level/i, V[0].length > 2 ? 2 : 1);
      const P = V.filter(p => p[il] != null).map(p => [Math.round((typeof p[it] === 'number' ? p[it] : Date.parse(p[it])) / 6e4), Number(p[il])]).filter(p => Number.isFinite(p[0]) && p[1] >= 0 && p[1] <= 100).sort((p, k) => p[0] - k[0]), L = [];
      P.forEach((k, i) => { const z = L[L.length - 1]; if (!z || k[0] - z[0] >= 15) L.push(k); else if (i === P.length - 1) { z[0] = k[0]; z[1] = k[1]; } }); if (L.length) { put(D, d).b = L; n++; } } return n || !c ? null : level(''); } });
    q.push(level('&chunks=96'));
    q.push({ p: `/weight-service/weight/range/${s}/${e}?includeAll=true`, f: r => { for (const x of rows(r, 'dailyWeightSummaries')) { const d = dayOf(x), g = num(x, 'latestWeight.weight', 'weight', 'allWeightMetrics.0.weight', 'maxWeight'); if (d && g > 2e4 && g < 4e5) W[d] = +(g / 1e3).toFixed(1); } } });
  }
  const page = s => ({ p: `/activitylist-service/activities/search/activities?start=${s}&limit=100&startDate=${a}&endDate=${b}`, f: r => { const L = rows(r); for (const x of L) { const t = String(x.startTimeLocal || ''), d = t.slice(0, 10), sec = num(x, 'elapsedDuration', 'duration'), id = String(x.activityId || ''); if (!/^\d{4}-\d\d-\d\d$/.test(d) || !sec || !id) continue; const m = mins(t, d), o = { i: id, d, s: m, e: m + Math.max(1, Math.round(sec / 60)), k: kindOf(String(at(x, 'activityType.typeKey') || '')) };
    set(o, 'm', num(x, 'distance')); set(o, 'hr', num(x, 'averageHR')); set(o, 'hx', num(x, 'maxHR')); if (typeof x.activityName === 'string') o.n = x.activityName.slice(0, 60); if (o.k === 'swim') o.w = swim(x); A[id] = o; } return L.length === 100 && s < 300 ? page(s + 100) : null; } }); q.push(page(0));
  return q;
}
/* how fit he is, asked for now and then up to day b, the first time over many months. F: from the day to begin at; the most oxygen his body can use, on the days it was measured (vo from runs, vc from rides); fa the age Garmin gives his body (f that age,
   c his own, a what it could be, and of what it is made of [now, aim, the age with that aim]). A stretch that is refused for its length is asked for in pieces. ok: it was answered, even with nothing in it. A run or a ride holds the number it gave as well: that one stands
   where nothing better was told */
function fitness(F, b) {
  const good = v => v > 10 && v < 100, runs = [], q = [], fill = () => { for (const [k, d, v] of runs) if (F[k][d] == null) set(F[k], d, v, 1); };
  const met = (s, e) => ({ p: `/metrics-service/metrics/maxmet/daily/${s}/${e}`, f: (r, c) => { if (r == null && c !== 204 && plus(s, 28) <= e) return spans(s, e, 28).map(x => met(...x)); if (r != null || c === 204) F.ok = 1;
    for (const x of rows(r)) for (const [k, g] of x && typeof x === 'object' ? [['vo', x.generic], ['vc', x.cycling]] : []) { const d = dayOf(g), v = num(g, 'vo2MaxPreciseValue', 'vo2MaxValue'); if (d && good(v)) set(F[k], d, v, 1); } fill(); } });
  for (const x of spans(F.from, b, 182)) q.push(met(...x));
  q.push({ p: `/fitnessage-service/fitnessage/v2/${b}?fullHistoryScan=true`, f: r => { const L = (Array.isArray(r) ? r : [r]).filter(x => x && typeof x === 'object'), x = L.filter(y => num(y, 'fitnessAge') != null).pop() || L.pop(); if (!x) return; const o = F.fa = {}; set(o, 'f', num(x, 'fitnessAge'), 1); set(o, 'c', num(x, 'chronologicalAge')); set(o, 'a', num(x, 'achievableFitnessAge'), 1); if (x.invalidReason) o.w = String(x.invalidReason).slice(0, 40);
    for (const [k, n] of [['vd', 'vigorousDaysAvg'], ['vm', 'vigorousMinutesAvg'], ['rh', 'rhr'], ['bf', 'bodyFat'], ['bm', 'bmi']]) { const v = ['value', 'targetValue', 'potentialAge'].map(m => num(x, `components.${n}.${m}`)); if (v[0] != null) o[k] = v.map(m => (m == null ? null : +m.toFixed(1))); } } });
  q.push({ p: `/activitylist-service/activities/search/activities?start=0&limit=100&startDate=${F.from}&endDate=${b}`, f: r => { for (const x of rows(r)) { const d = String(x && x.startTimeLocal || '').slice(0, 10), v = num(x, 'vO2MaxValue'), k = kindOf(String(at(x, 'activityType.typeKey') || '')); if (/^\d{4}-\d\d-\d\d$/.test(d) && good(v) && !/swim|str/.test(k)) runs.push([k === 'bike' ? 'vc' : 'vo', d, v]); } fill(); } });
  return q;
}
const tidy = (O, a, b) => ({ v: 1, at: Date.now(), from: a, to: b, d: O.D, a: Object.values(O.A).sort((x, y) => (x.d + String(x.s).padStart(5, '0') < y.d + String(y.s).padStart(5, '0') ? -1 : 1)), w: O.W });
/* names and kinds, no values: enough to see where a field went */
const shape = (v, n = 0) => (v === null ? 'null' : Array.isArray(v) ? (v.length ? [shape(v[0], n + 1), 'x' + v.length] : []) : typeof v === 'object' ? (n > 5 ? '…' : Object.fromEntries(Object.keys(v).sort().map(k => [k, shape(v[k], n + 1)]))) : typeof v);
const peek = t => { const a = plus(t, -6); return { summaries: `/usersummary-service/v2/dailysummaries?startDate=${a}&endDate=${t}`, sleep: `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${a}&endDate=${t}`, hrv: `/hrv-service/hrv/daily/${a}/${t}`, battery: `/wellness-service/wellness/bodyBattery/reports/daily?startDate=${plus(t, -1)}&endDate=${t}&chunks=96`, heart: `/wellness-service/wellness/dailyHeartRate?date=${plus(t, -1)}`, weight: `/weight-service/weight/range/${plus(t, -27)}/${t}?includeAll=true`, workouts: '/activitylist-service/activities/search/activities?start=0&limit=3', fitness: `/metrics-service/metrics/maxmet/daily/${plus(t, -181)}/${t}`, age: `/fitnessage-service/fitnessage/v2/${t}?fullHistoryScan=true` }; };
/* ===== end of shared ===== */
const some = async (list, f, n = 3) => { const q = list.slice(), out = []; await Promise.all(Array.from({ length: n }, async () => { while (q.length) out.push(await f(q.shift())); })); return out; };
async function read(a, b) {
  const O = { D: {}, A: {}, W: {} }, q = jobs(a, b, O); let all = 0, down = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) { const j = q.shift(), x = await ask(j.p); all++; if (x === DOWN) { down++; continue; } const m = j.f(x); if (m) q.push(...[].concat(m)); } }));
  if (down === all) throw new Say(502, 'garmin'); return { ...tidy(O, a, b), cal: E.CALENDAR ? 1 : 0 };
}
/* how fit he is, from day f on: whatever goes wrong with it, his days are not held up */
async function fit(f, b) { const F = { from: f, vo: {}, vc: {} }, q = fitness(F, b); while (q.length) { const j = q.shift(); let x = null; try { x = await ask(j.p); } catch (e) { if (e instanceof Say && e.why === 'busy') return F; throw e; } const m = j.f(x === DOWN ? null : x); if (m) q.push(...[].concat(m)); } return F; }
const shapes = async () => Object.fromEntries(await some(Object.entries(peek(new Date().toISOString().slice(0, 10))), async ([k, p]) => { const x = await ask(p); return [k, x === DOWN ? 'down' : shape(x)]; }));

/* ---------- the plan, on its way to the watch: one calendar is made to match it. Only events this program made are ever read or changed, and one that has begun is left as it is ---------- */
const CAL = E.CAL_BASE || 'https://www.googleapis.com/calendar/v3', META = E.META || 'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';
let gpass = null;
async function google() {
  if (gpass && gpass.exp > Date.now() + 6e4) return gpass.t;
  const r = await fetch(META + '?scopes=' + encodeURIComponent('https://www.googleapis.com/auth/calendar.events'), { headers: { 'Metadata-Flavor': 'Google' }, signal: AbortSignal.timeout(8e3) }).catch(() => null); if (!r || !r.ok) throw new Say(502, 'google');
  const j = await r.json(); gpass = { t: j.access_token, exp: Date.now() + (j.expires_in || 600) * 1e3 }; return gpass.t;
}
async function cal(method, path, body, n = 0) {
  const r = await fetch(`${CAL}/calendars/${encodeURIComponent(E.CALENDAR)}/events${path}`, { method, headers: { Authorization: 'Bearer ' + await google(), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(2e4) });
  if (r.ok) return r.status === 204 ? {} : r.json(); const why = await r.text().catch(() => '');
  if ((r.status === 429 || r.status >= 500 || r.status === 403 && /rateLimit|quota/i.test(why)) && n < 4) { await nap(300 * 2 ** n + Math.random() * 300); return cal(method, path, body, n + 1); }
  if (r.status === 409 || r.status === 410) return { gone: r.status }; if (r.status === 401) gpass = null; throw new Say(502, r.status === 403 || r.status === 404 ? 'calendar' : 'google');
}
const isDay = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d + 'T00:00:00Z')), txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n);
/* a day and minutes from its midnight, as the calendar writes a local time */
const clock = (d, m) => `${plus(d, Math.floor(m / 1440))}T${String(Math.floor(m % 1440 / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00`;
/* what the clock on the wall of that place says now, in the same form */
const wall = tz => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(E.NOW ? new Date(E.NOW) : new Date() /* NOW is for the tests */).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`; };
async function plan(b) {
  if (!E.CALENDAR) throw new Say(400, 'nocal'); let now; try { now = wall(b.tz); } catch { throw new Say(400, 'dates'); }
  if (!isDay(b.from) || !isDay(b.to) || b.from > b.to || (Date.parse(b.to) - Date.parse(b.from)) / DAY > 31 || !Array.isArray(b.items) || b.items.length > 500) throw new Say(400, 'dates');
  const want = new Map(); for (const x of b.items) { if (!x || !isDay(x.d) || x.d < b.from || x.d > b.to || !Number.isInteger(x.s) || !Number.isInteger(x.e) || x.s < 0 || x.s >= 1440 || x.e <= x.s || x.e > x.s + 1440 || !txt(x.t, 200)) throw new Say(400, 'dates');
    const start = clock(x.d, x.s); if (start <= now) continue; want.set(crypto.createHash('sha1').update(txt(x.k, 200)).digest('hex'), { summary: txt(x.t, 200), description: txt(x.n, 2000), start: { dateTime: start, timeZone: b.tz }, end: { dateTime: clock(x.d, x.e), timeZone: b.tz } }); }
  /* what is there now. The days are asked for with room on both sides, since a day begins at a different moment in each place */
  const have = new Map(); let page = ''; do { const j = await cal('GET', `?privateExtendedProperty=${encodeURIComponent('ascend=1')}&singleEvents=true&maxResults=2500&timeZone=${encodeURIComponent(b.tz)}&timeMin=${plus(b.from, -1)}T00:00:00Z&timeMax=${plus(b.to, 2)}T00:00:00Z${page}`); for (const v of j.items || []) have.set(v.id, v); page = j.nextPageToken ? '&pageToken=' + encodeURIComponent(j.nextPageToken) : ''; } while (page);
  const at = v => String(v && v.dateTime || '').slice(0, 19), same = (v, w) => v.summary === w.summary && (v.description || '') === w.description && at(v.start) === w.start.dateTime && at(v.end) === w.end.dateTime, q = [], n = { add: 0, put: 0, del: 0 };
  for (const [id, w] of want) { const v = have.get(id), body = { id, ...w, status: 'confirmed', extendedProperties: { private: { ascend: '1' } } }; if (!v) q.push(async () => { n.add++; const r = await cal('POST', '', body); /* one that was taken away before keeps its name: it is brought back */ if (r.gone) await cal('PUT', '/' + id, body); }); else if (!same(v, w)) q.push(async () => { n.put++; await cal('PUT', '/' + id, body); }); }
  for (const [id, v] of have) if (!want.has(id) && at(v.start) > now && at(v.start).slice(0, 10) >= b.from && at(v.start).slice(0, 10) <= b.to) q.push(async () => { n.del++; await cal('DELETE', '/' + id); });
  await some(q, f => f(), 4); return { v: 1, n: want.size, ...n };
}
const bodyOf = req => new Promise((ok, no) => { let s = '', n = 0; req.setEncoding('utf8'); req.on('data', c => { n += c.length; if (n > 4e5) { no(new Say(413, 'dates')); req.destroy(); } else s += c; }); req.on('end', () => { try { ok(JSON.parse(s)); } catch { no(new Say(400, 'dates')); } }); req.on('error', no); });

const server = http.createServer(async (req, res) => {
  const out = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff' }); res.end(o == null ? '' : JSON.stringify(o)); };
  try {
    if (req.method === 'OPTIONS') return out(204); const post = req.method === 'POST' && req.url === '/plan'; if (req.method !== 'GET' && !post) return out(405, { e: 'get' });
    if (!E.GARMIN_KEY || !E.OWNER || !E.PROJECT) return out(500, { e: 'setup' });
    await owner(req); if (post) { const b = await bodyOf(req); return out(200, await plan(b && typeof b === 'object' ? b : {})); } const u = new URL(req.url, 'http://x');
    if (u.pathname === '/ok') { await token(); return out(200, { ok: 1, cal: E.CALENDAR ? 1 : 0 }); }
    if (u.pathname === '/shape') return out(200, await shapes());
    const a = u.searchParams.get('from'), b = u.searchParams.get('to'), ok = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && !Number.isNaN(Date.parse(d + 'T00:00:00Z'));
    if (u.pathname !== '/' || !ok(a) || !ok(b) || a > b || (Date.parse(b) - Date.parse(a)) / DAY >= MAX) return out(400, { e: 'dates' });
    const r = await read(a, b), f = u.searchParams.get('fit'); if (ok(f) && f <= b && (Date.parse(b) - Date.parse(f)) / DAY < 400) try { r.f = await fit(f, b); } catch (e) { if (!(e instanceof Say)) console.error('failed:', e && e.name); } out(200, r);
  } catch (e) { if (!(e instanceof Say)) console.error('failed:', e && e.name); out(e instanceof Say ? e.code : 502, { e: e instanceof Say ? e.why : 'net' }); }
});
if (require.main === module) server.listen(E.PORT || 8080, () => console.log('ready')); else module.exports = { server, read, shape, plan };
