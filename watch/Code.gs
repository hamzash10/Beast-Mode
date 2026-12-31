/* Ascend's helper for a Garmin watch, as a Google Apps Script. It runs inside your own Google account: free, no card, nothing to install.

   From the watch: Garmin's Personal API gives a person his own data, but it does not answer web pages, so the app asks here and this passes Garmin's answers on.
   To the watch: that key can only read, but a watch shows the phone's calendar and its reminders. So the plan goes to a calendar of its own, called Ascend,
   the phone has it within moments, and the watch has it from the phone.
   From the watch itself: with Ascend on the watch too, it leaves its numbers here every few minutes, so nobody has to open Garmin Connect for them,
   and it asks here what is on today, so that you can see it and tick it on your wrist.
   From Garmin Coach: what your plan holds for the coming days, from the calendar Garmin Connect publishes for you.

   It answers one person: you, signed in to Ascend with the same Google account it runs under. Your Garmin key is kept in this script's own properties, and it reads nothing else.

   Setting it up (on a computer):
   1. script.new, in the account you sign in to Ascend with. Paste this whole file over what is there, and save.
   2. Deploy, New deployment, the wheel beside "Select type", Web app. Execute as: Me. Who has access: Anyone. Deploy.
   3. Authorize access, your account. Google warns that it has not verified this app, because it is your own: Advanced, Go to ... Tick every permission it asks for.
   4. Copy the Web app URL, the one that ends in /exec, and paste it in Ascend together with your Garmin key: Settings, Watch.

   After changing this file: Deploy, Manage deployments, the pencil, Version: New version, Deploy. The address stays the same. */

const PROJECT = 'beast-mode-3b770';                           // the Firebase project Ascend signs in to
const REMIND = 10;                                            // minutes before a time that the phone, and the watch with it, remind you (5 or more)
const GARMIN = 'https://personal.connectapi.garmin.com';

const json = o => ContentService.createTextOutput(typeof o === 'string' ? o : JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
function doGet(e) {
  const r = e && e.parameter && e.parameter.r;
  if (!r) return ContentService.createTextOutput('Ascend: it works. Paste the address that ends in /exec in Ascend: Settings, Watch.');
  try { return json(toWatch(r)); } catch (x) { return json({ e: x && x.why || 'script' }); }
}

function doPost(e) {
  let out;
  try { const q = JSON.parse(e.postData.contents); out = q && q.w ? fromWatch(q) : answer(q); }
  catch (x) { out = { e: x && x.why ? x.why : denied() ? 'perm' : 'script' }; if (x && x.code) out.c = x.code; }
  return json(out);
}

/* if a permission was left out: choose this function above, press Run, and tick them all */
function allow() { Session.getEffectiveUser().getEmail(); CalendarApp.getDefaultCalendar().getName(); UrlFetchApp.fetch(GARMIN, { muteHttpExceptions: true }); }

const no = (why, code) => { const x = new Error(why); x.why = why; if (code) x.code = code; return x; };
/* what this script can do, in every answer to the app: cal the calendar, w the watch itself, c the coach and the day on the watch */
const ME = { v: 3, cal: 1, w: 1, c: 1 }, me = o => Object.assign({}, ME, o);
/* was a permission left out? Google's own error is written in your language, so it is not read; the script's papers are looked at instead */
const denied = () => { try { return ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL).getAuthorizationStatus() === ScriptApp.AuthorizationStatus.REQUIRED; } catch (x) { return false; } };

function answer(q) {
  owner(q.t);
  const b = q.b || {};
  if (q.p === '/key') return newKey(b.key);
  if (q.p === '/ok') { pass(); return me({ ok: 1 }); }
  if (q.p === '/live') return '{"v":3,"cal":1,"w":1,"c":1,"live":' + told() + ',"x":' + JSON.stringify(ticks()) + '}';
  if (q.p === '/watch') return watchKey(b.again === 1);
  if (q.p === '/day') return newDay(b);
  if (q.p === '/coach') return coach(b);
  if (q.p === '/ask') return ask(b.p);
  if (q.p === '/plan') return plan(b);
  throw no('dates');
}

/* ---------- who asks: you, by the sign-in Ascend already has ---------- */
function owner(t) {
  const P = String(t || '').split('.'), now = Date.now() / 1000; let p;
  try { p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(P[1] + '==='.slice((P[1].length + 3) % 4))).getDataAsString()); } catch (x) { throw no('signin'); }
  if (P.length !== 3 || p.aud !== PROJECT || p.iss !== 'https://securetoken.google.com/' + PROJECT || !/^[\w-]+$/.test(p.sub || '') || !(p.exp > now)) throw no('signin');
  if (p.email_verified !== true || String(p.email || '').toLowerCase() !== Session.getEffectiveUser().getEmail().toLowerCase()) throw no('owner');
  /* anyone could write those lines, so Google is asked whether they are its own: with a real sign-in your place in Ascend's database opens. The document asked for does not exist, so nothing is read */
  const C = CacheService.getScriptCache(), k = 'in:' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t)); if (C.get(k)) return;
  const at = 'projects/' + PROJECT + '/databases/(default)/documents', r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + at + ':batchGet', { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + t }, payload: JSON.stringify({ documents: [at + '/users/' + p.sub + '/bm/none'] }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw no('signin');
  C.put(k, '1', Math.max(1, Math.min(3600, Math.floor(p.exp - now))));
}

/* ---------- Garmin: the key buys a pass for a day ---------- */
const props = () => PropertiesService.getScriptProperties();
function buy(key) {
  let r; try { r = UrlFetchApp.fetch(GARMIN + '/personalapitoken-service/personal-api/personal-api-key/token', { method: 'post', headers: { Authorization: 'ApiKey ' + key, Accept: '*/*' }, muteHttpExceptions: true, followRedirects: false }); } catch (x) { throw no(denied() ? 'perm' : 'garmin'); }
  const c = r.getResponseCode(), t = r.getContentText().trim().replace(/^"|"$/g, '');
  if (c === 401 || c === 403) throw no('key'); if (c === 429) throw no('busy'); if (c >= 300) throw no('garmin'); if (!/^[\w-]+\.[\w-]+\.[\w-]*$/.test(t)) throw no('key');
  CacheService.getScriptCache().put('pass', t, 21600); return t;
}
function pass() { const k = props().getProperty('GARMIN_KEY'); if (!k) throw no('nokey'); return CacheService.getScriptCache().get('pass') || buy(k); }
/* a new key is kept only when Garmin takes it */
function newKey(k) { k = String(k || '').trim(); if (!/^[\x21-\x7e]{12,4000}$/.test(k)) throw no('key'); buy(k); props().setProperty('GARMIN_KEY', k); return me({ ok: 1 }); }

/* Garmin's answers to up to 40 questions, as they are: [[code, answer], ...]. Only questions, only to Garmin */
function ask(L, again) {
  if (!Array.isArray(L) || !L.length || L.length > 40 || !L.every(p => typeof p === 'string' && p.length < 400 && /^\/[a-z]+-service\/[\w\-\/.]+(\?[\w\-=&%]*)?$/i.test(p) && !/\.\.|personalapitoken/i.test(p))) throw no('dates');
  const t = pass(), R = [];
  for (let i = 0; i < L.length; i += 10) { let r; try { r = UrlFetchApp.fetchAll(L.slice(i, i + 10).map(p => ({ url: GARMIN + p, headers: { Authorization: 'Bearer ' + t, Accept: 'application/json' }, muteHttpExceptions: true, followRedirects: false }))); } catch (x) { if (denied()) throw no('perm'); r = L.slice(i, i + 10).map(() => null); } r.forEach(x => R.push(x)); }
  if (!again && R.some(r => r && r.getResponseCode() === 401)) { CacheService.getScriptCache().remove('pass'); return ask(L, true); }
  return '{"v":3,"cal":1,"w":1,"c":1,"live":' + told() + ',"r":[' + R.map(r => { if (!r) return '[599,null]'; const c = r.getResponseCode(); let s = 'null'; if (c === 200) { const x = r.getContentText(); try { JSON.parse(x); s = x; } catch (y) { s = 'null'; } } return '[' + c + ',' + s + ']'; }).join(',') + ']}';
}

/* ---------- the watch itself. With Ascend on it, it leaves its numbers here every few minutes. It signs with a key of its own, made here, and that key opens two doors only: putting numbers and ticks in, and, with its first half alone, reading what is on today.
   What it told last is kept in this script's properties: a line is a list of a minute (since 1970), the value then, a minute, a value ... of the last thirty hours ---------- */
const sha = s => Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s)));
const told = () => props().getProperty('LIVE') || 'null';
function watchKey(again) { const P = props(); let k = P.getProperty('WATCH'); if (!k || again) { k = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40); P.setProperty('WATCH', k); } return me({ k: k }); }
/* two lines into one: in order, nothing twice, one point in ten minutes and the last one */
function join(a, b, now) {
  const M = {}, R = []; for (const L of [a, b]) if (Array.isArray(L)) for (let i = 0; i + 1 < Math.min(L.length, 800); i += 2) { const m = Math.round(Number(L[i])), v = Math.round(Number(L[i + 1])); if (m > now - 1800 && m <= now + 3 && v >= 0 && v <= 250) M[m] = v; }
  const K = Object.keys(M).map(Number).sort((x, y) => x - y); K.forEach((m, i) => { if (!R.length || m - R[R.length - 2] >= 10 || i === K.length - 1) R.push(m, M[m]); }); return R;
}
/* st the steps of the day and sg their goal, im its active minutes, cl calories, ds centimetres, rr breaths, rc hours to recover, hn the pulse now, wb the watch's battery, av which of Ascend's watch apps it is */
const ONES = { st: 2e5, sg: 1e5, im: 3000, cl: 3e4, ds: 3e7, rr: 80, rc: 500, hn: 250, wb: 100, av: 99 };
function fromWatch(q) {
  const P = props(), k = P.getProperty('WATCH'), w = q.w; if (!k || typeof q.k !== 'string' || sha(q.k) !== sha(k)) throw no('key'); if (typeof w !== 'object') throw no('dates');
  const lock = LockService.getScriptLock(); if (!lock.tryLock(8000)) throw no('busy');
  try {
    let old = {}; try { old = JSON.parse(told()) || {}; } catch (x) { old = {}; }
    const now = Math.floor(Date.now() / 1000), t = Math.round(Number(w.t)), N = { t: t, at: now }; if (!(t > now - 86400 && t < now + 900)) throw no('dates');
    for (const c of ['b', 's', 'h']) N[c] = join(old[c], w[c], Math.floor(now / 60));
    /* one that comes late only fills in the lines */
    if (old.t > t) { N.t = old.t; for (const c in ONES) if (old[c] != null) N[c] = old[c]; } else for (const c in ONES) { const v = Math.round(Number(w[c])); if (w[c] != null && v >= 0 && v <= ONES[c]) N[c] = v; }
    const A = Array.isArray(w.a) && w.a.length % 4 === 0 && w.a.length <= 24 ? w.a.map(x => Math.round(Number(x))) : null; if (A && A.every(x => x >= 0)) N.a = A; else if (old.a) N.a = old.a;
    let s = JSON.stringify(N); while (s.length > 8600) { for (const c of ['b', 's', 'h']) N[c] = N[c].slice(Math.floor(N[c].length / 8) * 2); s = JSON.stringify(N); }
    P.setProperty('LIVE', s); keepTicks(w.x, now); return q.d === 1 ? '{"ok":1,"day":' + day() + '}' : { ok: 1 };
  } finally { lock.releaseLock(); }
}

/* ---------- the day on the watch. Ascend leaves here what is on today and tomorrow (a time's id, the minutes it begins and ends, whether it is done, its name), and the watch asks for it.
   What is ticked on the watch waits here, numbered, until Ascend has taken it ---------- */
const day = () => props().getProperty('DAY') || '{"at":0,"D":{}}', fits = s => Utilities.newBlob(s).getBytes().length < 8800, ticks = () => { try { const L = JSON.parse(props().getProperty('TICKS')); return Array.isArray(L) ? L : []; } catch (x) { return []; } };
function newDay(b) {
  if (!b.D || typeof b.D !== 'object') throw no('dates');
  const D = {}, K = Object.keys(b.D).filter(isDay).sort().slice(0, 3), whole = v => Math.max(0, Math.min(2880, Math.round(Number(v)) || 0)), c = {};
  /* a few numbers for the watch app itself, such as iv: how many minutes apart it sends */
  if (b.c && typeof b.c === 'object') for (const k of Object.keys(b.c).slice(0, 12)) if (/^[a-z]{1,3}$/.test(k) && Number.isFinite(b.c[k])) c[k] = b.c[k];
  for (const d of K) if (Array.isArray(b.D[d])) D[d] = b.D[d].slice(0, 32).filter(Array.isArray).map(x => [text(x[0], 48), whole(x[1]), whole(x[2]), Number(x[3]) || 0, text(x[4], 32)]);
  const say = () => JSON.stringify({ at: Math.floor(Date.now() / 1000), D: D, c: c }); let s = say(); while (!fits(s) && K.length) { const d = K[K.length - 1]; if (D[d] && D[d].length > 8) D[d] = D[d].slice(0, D[d].length - 4); else { delete D[d]; K.pop(); } s = say(); }
  const lock = LockService.getScriptLock(); if (!lock.tryLock(8000)) throw no('busy');
  try { props().setProperty('DAY', s); if (b.x > 0) { const L = ticks().filter(t => t[0] > b.x); if (L.length) props().setProperty('TICKS', JSON.stringify(L)); else props().deleteProperty('TICKS'); } } finally { lock.releaseLock(); }
  return me({ ok: 1 });
}
function toWatch(r) { const k = props().getProperty('WATCH'); if (!k || sha(r) !== sha(k.slice(0, 20))) throw no('key'); return day(); }
/* a tick from the watch: [a time's id, its day, when (seconds since 1970), 1 done or 0 not], one after the other. The same one twice is kept once */
function keepTicks(X, now) {
  if (!Array.isArray(X) || !X.length || X.length > 160) return; const L = ticks(); let n = Number(props().getProperty('TICKN')) || 0;
  for (let i = 0; i + 3 < X.length; i += 4) { const id = text(X[i], 48), d = X[i + 1], t = Math.round(Number(X[i + 2])), v = X[i + 3] ? 1 : 0; if (!id || !isDay(d) || !(t > now - 3 * 86400 && t < now + 900) || L.some(q => q[1] === id && q[2] === d && q[3] === t)) continue; L.push([++n, id, d, t, v]); }
  props().setProperty('TICKN', String(n)); while (L.length > 40 || !fits(JSON.stringify(L))) L.shift(); if (L.length) props().setProperty('TICKS', JSON.stringify(L));
}

/* ---------- the plan of Garmin Coach. Garmin's key does not open it, but Garmin Connect publishes a calendar of what is planned, days and names, at an address of its own. That address is kept here and nowhere else, and read at most every twenty minutes.
   Should Garmin not hand it to a script, your own Google Calendar may: when that address was added there (Other calendars, From URL), it is read from there. No other calendar of yours is opened ---------- */
function coach(b) {
  const P = props(), C = CacheService.getScriptCache(); if (b.off) { P.deleteProperty('COACH'); C.remove('coach'); return me({ off: 1 }); }
  let u = P.getProperty('COACH'); if (b.u != null) { const m = /^https:\/\/connect\.garmin\.com\/(?:modern|app)\/calendar\/export\/([0-9a-f]{16,64})\/?$/i.exec(String(b.u).trim()); if (!m) throw no('clink'); u = 'https://connect.garmin.com/modern/calendar/export/' + m[1].toLowerCase(); }
  if (!u) throw no('cnone'); if (b.u == null && !b.now) { const k = C.get('coach'); if (k) return k; }
  let c = 599, s = ''; try { const r = UrlFetchApp.fetch(u, { headers: { Accept: 'text/calendar, text/plain;q=0.9, */*;q=0.5' }, muteHttpExceptions: true }); c = r.getResponseCode(); s = r.getContentText(); } catch (x) { if (denied()) throw no('perm'); }
  const o = me({ at: Date.now() }); if (c === 200 && /^\s*BEGIN:VCALENDAR/.test(s)) o.ics = s.slice(0, 90000); else { const L = subscribed(u.slice(u.lastIndexOf('/') + 1)); if (!L) throw no('cgar', c); o.ev = L; }
  P.setProperty('COACH', u); const k = JSON.stringify(o); try { C.put('coach', k, 1200); } catch (x) { C.remove('coach'); } return k;
}
/* the days and names of Garmin's calendar, as Google Calendar has them; null when it is not there */
function subscribed(id) {
  const cal = CalendarApp.getAllCalendars().filter(c => (c.getName() + ' ' + c.getId()).toLowerCase().indexOf(id) >= 0)[0]; if (!cal) return null; const tz = Session.getScriptTimeZone(), now = Date.now();
  return cal.getEvents(new Date(now - 864e5), new Date(now + 32 * 864e5)).map(v => [Utilities.formatDate(v.isAllDayEvent() ? v.getAllDayStartDate() : v.getStartTime(), tz, 'yyyy-MM-dd'), text(v.getTitle(), 120)]);
}

/* ---------- the plan: the calendar Ascend is made to match it. What has begun is left as it is, and no other calendar of yours is ever written to ---------- */
const isDay = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d + 'T00:00:00Z')), text = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n);
/* a day and minutes from its midnight, on the clock of that place */
const when = (d, m, tz) => Utilities.parseDate(new Date(Date.parse(d + 'T00:00:00Z') + m * 6e4).toISOString().slice(0, 16).replace('T', ' '), tz, 'yyyy-MM-dd HH:mm');
/* the calendar asks for patience when much is changed at once */
const calmly = f => { for (let i = 0; ; i++) { try { return f(); } catch (x) { if (i > 2) throw no(denied() ? 'perm' : 'busy'); Utilities.sleep(900 * (i + 1)); } } };
function plan(b) {
  const P = props(), id = P.getProperty('CALENDAR'); let cal = id ? CalendarApp.getCalendarById(id) : null;
  if (b.off) { if (cal) cal.deleteCalendar(); P.deleteProperty('CALENDAR'); return { v: 1, cal: 1, n: 0, left: 0 }; }
  if (!isDay(b.from) || !isDay(b.to) || b.from > b.to || Date.parse(b.to) - Date.parse(b.from) > 31 * 864e5 || !Array.isArray(b.items) || b.items.length > 500 || typeof b.tz !== 'string' || !/^[\w+\-\/]{1,60}$/.test(b.tz)) throw no('dates');
  const lock = LockService.getScriptLock(); if (!lock.tryLock(25000)) throw no('busy');
  try {
    const now = Date.now(), want = {}, ops = [], n = { add: 0, del: 0 };
    const name = (s, e, t, d) => [s, e, t, d.replace(/\s+/g, ' ')].join('|');
    for (const x of b.items) {
      if (!x || !isDay(x.d) || x.d < b.from || x.d > b.to || !(x.s >= 0 && x.s < 1440 && x.e > x.s && x.e <= x.s + 1440) || !text(x.t, 200)) throw no('dates');
      const s = when(x.d, x.s, b.tz), e = when(x.d, x.e, b.tz), t = text(x.t, 200), d = text(x.n, 2000); if (s.getTime() > now) want[name(s.getTime(), e.getTime(), t, d)] = { s: s, e: e, t: t, d: d };
    }
    if (!cal) { cal = CalendarApp.createCalendar('Ascend', { timeZone: b.tz, color: '#0b8a5f' }); P.setProperty('CALENDAR', cal.getId()); }
    for (const v of cal.getEvents(new Date(now), when(b.to, 2880, b.tz))) { const s = v.getStartTime().getTime(); if (s <= now) continue; const k = name(s, v.getEndTime().getTime(), v.getTitle(), text(v.getDescription(), 2000)); if (want[k]) delete want[k]; else ops.push({ at: s, f: () => { v.deleteEvent(); n.del++; } }); }
    Object.keys(want).forEach(k => { const w = want[k]; ops.push({ at: w.s.getTime(), f: () => { cal.createEvent(w.t, w.s, w.e, { description: w.d }).addPopupReminder(REMIND); n.add++; } }); });
    /* the nearest first. A long list is done in several goes, so that nobody waits on one answer: left says how much is still to do */
    ops.sort((x, y) => x.at - y.at); let i = 0; for (; i < ops.length && Date.now() - now < 20000; i++) calmly(ops[i].f);
    return { v: 1, cal: 1, n: b.items.length, add: n.add, del: n.del, left: ops.length - i };
  } finally { lock.releaseLock(); }
}
