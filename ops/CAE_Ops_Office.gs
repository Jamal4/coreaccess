// ============================================================================
// CAE_Ops_Office.gs — 15th .gs file, appended LAST.
// Order: Code, PDF, UI, Reports, App, Sets, Order, QuoteReq, Site, Roles, Terms,
//        QuoteForm, QuoteForm2, QuoteApp, Office.  + HTML file "Office" (the web app page).
// W1 (16 Nov 2026): web app entry (doGet) + own login for office AND site staff.
//   - Logins are pre-registered by the admin: any email (personal ones allowed), a role, a password.
//   - Only the admin sets / resets passwords; users cannot change them. Block = all sessions end at once.
//   - 5 wrong passwords -> that email is locked 15 min. Sessions 8 h, or 30 days with "keep me signed in".
//   - Stored in Script Properties only (never in the sheet):
//       OL:<email>  login {email,name,role,status,alg,iters,salt,hash,epoch,created,last}
//       OS:<token>  session {email,epoch,exp}
//   - Failed tries {n,until,at}: registered logins keep them in their own OL: record (durable, bounded by
//     the number of logins); unknown addresses keep OF:<email> in CacheService (cannot fill the property store).
//   - Password hash = PBKDF2-HMAC-SHA256 (alg + iters stored per login; old 'v1' hashes upgrade on sign-in).
// Fixes after CodeRabbit review (PR #7, 16 Nov): KDF, cache fail counters, max password length on save,
//   onOpen fallback.  Round 2: lock state durable for registered logins; each try is booked under a short
//   lock and the slow password check runs outside it; max 5 sessions per login; sweep drops revoked sessions.
//   - Every later web-app server call starts with officeGate_(token, roles).
// Fail pass (16 Nov, before deploy): with "execute as me + access Anyone", google.script.run on the /exec page can
//   call ANY public function of the whole project (uiInit, uiDo, ieDo, o8Do ...), not only the login. So, as the
//   LAST file, this one wraps every public function: a call that starts an execution runs only if it is on
//   OFFICE_WEB_API_ (they gate themselves with officeSession_), on OFFICE_OPEN_ (triggers), or the caller is the
//   signed-in Google user the script runs as (sheet menus, panels, editor). Anonymous web callers get NOACCESS.
//   Also: huge email input cut before the regex, keep = true only, "Name, Role" split on the last comma.
//   This file must stay LAST: functions of a file after it would not be wrapped (self-test O72 catches it;
//   the web API then refuses everything and the sheet shows a warning on open = fails closed).
// Independent review (16 Nov 22:30): open handlers now need a real event (onOpen/onEdit: a Spreadsheet event
//   object with methods; appSweep: the triggerUid of one of this project's triggers) or the owner; constructors
//   are wrapped too (new still works); wrappers keep their names; at most 30 password checks a minute in total
//   (BUSY) so a flood cannot eat the owner's executions.
// CodeRabbit CLI review (16 Nov 22:55): the 30-a-minute total is one {m, n} record in Script Properties, read,
//   checked and counted under the script lock (the cache could drop it early; two parallel calls could both pass).
//   Known limit: a public function in a file AFTER this one is not wrapped, and a page that is already open could
//   call it directly. Code only goes live with a new deployment version, so: never make a new deployment version
//   unless selfTestLog shows 0 failed (O72 fails for any file after this one).
// W2 (17 Nov): access by department + level instead of one role. A login has depts = {SC:1, AC:2, ...}
//   (1 View, 2 Staff, 3 Head); Director = every department at 4. Old role logins are read through
//   OFFICE_ROLEMAP_ and moved to depts by officeMigrateLogins (editor or menu, run once, old sessions end).
//   officeGate_(token, {dept, level, money}). Prices / amounts only for SC, PR, AC (any level) and Directors.
//   HR > Users & access (Directors): officeUsersList, officeStaffList, officeUserSave, officeUserReset,
//   officeUserBlock, officeUserSignOutAll. Codes: DUP, SELF (own access / self-block), LASTDIR (never zero
//   enabled Directors), BADINPUT|field, NOTFOUND. Every admin change runs with the gate inside the script lock.
// D1 (17 Nov): QHSE > Document register. Tabs DocRegister + DocHistory (add-only), set up by officeDocSetup (editor
//   or menu, safe to repeat) with the 10 documents the system already prints. officeDocList (any QH level; non-Directors
//   see only their own departments' documents), officeDocSave / officeDocRevise / officeDocStatus (QH Head or Director,
//   gate in the lock). Codes: STALE, WITHDRAWN, SYSDOC, NOREG.
// D1 (c) (17 Nov): shared PDF footer. CAE Doc Base footers get {{DocCtl}} + {{DocRec}}: code, Rev, issue date (from
//   DocRegister), page x / y, record no. on every system PDF. Wraps every PDF_SPECS entry (spec.docCtl) and renderInto.
// D1 (c2) (17 Nov): Drive folders. Every system PDF goes to PDF > <type> > <year> (quotes, proformas, invoices, notes, POs),
//   PDF > Projects > Active > <JobNo> - <Client> - <Site> > Challans, or PDF > Yard > Transfers > <year>; Editable inside.
//   Wraps makePdf. One-time move of the older PDFs: officePdfMoveDry (plan) then officePdfMoveApply (editor or menu).
// CodeRabbit CLI review (17 Nov, W2 + D1): register writes go history first (oDocTx_: a failed register write adds a
//   "Not applied" entry, so no change is ever left without its history); detail edits send the old title / owner (STALE
//   if someone changed them meanwhile); a remade PDF never bins the new PDF / Doc itself.
// W3 (17 Nov): SC > Quotes. officeQuoteList / officeQuoteGet (any SC level), officeQuoteTerm + officeQuoteEmail (SC Staff+ or
//   Director, gate in the lock), officeQuotePdf. Reuses QT1 qtSave_ (terms), QF5 qf5Pdf_ (PDF), QF3 emailQuote. tv = terms version
//   (hash) -> STALE; PDF reused only when made here for the same tv (OQP:<no> in Script Properties). Wraps user_ (log = office login).
// W4 (18 Nov): SC > New / edit quote. officeQuoteForm, officeCustomerAdd, officeSiteAdd, officeQuoteSave (SC Staff+ or Director,
//   gate in the lock; the panel's saveQuoteFull reused). 7 columns, "/ month" unit = Unit + Billing Monthly + Months 1 (no new
//   column). Codes: DUP|id|what, QOLD|n (old-format lines), SLOW, SAVEFAIL|text. officeScopeItemsAdd (editor, run once).
// D2 (18 Nov): signatures + company stamp. officeSigGet / officeSigSave / officeSigRemove (own Staff record or a Director),
//   officeStampGet / officeStampSave (Directors). Every system PDF: sign block (preparer, signature image, stamp) + the line
//   "Digitally generated ...". Records OSG:<StaffID> / OSG_STAMP in Script Properties, images in the private Drive folder.
//   officeSigSeed (editor, run once). Codes: NOSTAFF, BADIMG|type/size/pixels/broken, SLOW.
// Replaces: doGet (if an earlier file had one — check before install).
// Wraps: onOpen (adds the "Web app" menu), selfTestAllParts_ (adds 'OF'), every PDF_SPECS entry + renderInto (D1 c footer), makePdf (D1 c2 folders),
//   PDF_SPECS.Quote again (W4: price grid in the 7 columns), every PDF_SPECS entry + makePdf + uiGetDb_ + UI_ACTIONS_.pdf again (D2),
//   BLOCKS_ (adds osign).
// ============================================================================

var OFFICE_ROLES_ = ['Admin', 'Accounts', 'Viewer', 'Yard', 'Field']; // old W1 roles (read + menu only)
var OFFICE_DEPTS_ = ['SC', 'PS', 'YW', 'PR', 'AC', 'HR', 'QH'];
var OFFICE_LVL_ = { 1: 'View', 2: 'Staff', 3: 'Head', 4: 'Director' };
var OFFICE_ROLEMAP_ = { Admin: 'D', Accounts: { AC: 2, PR: 2, SC: 1 }, Viewer: { SC: 1, PS: 1, AC: 1 }, Yard: { YW: 2, PS: 1 }, Field: { PS: 2, YW: 1 } };
var OFFICE_MONEY_ = ['SC', 'PR', 'AC']; // departments that see prices / amounts (PS, YW never)
var OFFICE_DB_ID_ = '130OrVMdQ2tjCa_FQac2ebbWcbWzgW6l4VX5sfNWrKCw';
var OFFICE_CFG_ = { maxFails: 5, lockMin: 15, shortH: 8, keepD: 30, iters: 300, kdfIters: 20000, minPw: 8, maxPw: 200, maxSess: 5, maxPerMin: 30 };
var OFFICE_KDF_ = 'pbkdf2-sha256';
var OFFICE_ENV_ = null; // self-tests put an in-memory env here
var OLK_ = { s: 0, g: 0, ls: null, np: false }; // s = script lock held by this execution (depth); g = lock taken / let go count (W4d); ls = tests' LockService; np = panel PDF action
function oLs_() { return OLK_.ls || LockService; }

function officeEnv_() {
  var P = PropertiesService.getScriptProperties();
  var hex = function () { return Utilities.getUuid().replace(/-/g, ''); };
  return {
    get: function (k) { var v = P.getProperty(k); if (!v) return null; try { return JSON.parse(v); } catch (e) { return null; } }, // a broken record reads as none
    put: function (k, o) { P.setProperty(k, JSON.stringify(o)); },
    del: function (k) { P.deleteProperty(k); },
    keys: function () { return P.getKeys(); },
    now: function () { return Date.now(); },
    rand: function () { return hex() + hex(); }, // 64 hex chars
    sha: function (s) {
      return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
    },
    bytes: function (s) { return Utilities.newBlob(String(s)).getBytes(); },
    hmac: oHmacJs_, // plain JS: Utilities.computeHmacSha256Signature costs ~1 ms a call, too slow for a KDF
    b64: function (b) { return Utilities.base64Encode(b.map(function (x) { return x << 24 >> 24; })); },
    cget: function (k) { var v = CacheService.getScriptCache().get(k); return v ? JSON.parse(v) : null; },
    cput: function (k, o, sec) { CacheService.getScriptCache().put(k, JSON.stringify(o), Math.max(1, Math.min(21600, Math.ceil(sec)))); },
    cdel: function (k) { CacheService.getScriptCache().remove(k); },
    lock: function (fn) { if (OLK_.s) return fn(); var l = oLs_().getScriptLock(); try { l.waitLock(30000); } catch (e) { oFail_('BUSY'); } OLK_.s++; OLK_.g++; var ok = false; try { var v = fn(); ok = true; return v; } finally { oLkEnd_(l, ok); } }, // flushed first: the next locked call reads these writes
    who: function () { return { active: Session.getActiveUser().getEmail() || '', effective: Session.getEffectiveUser().getEmail() || '' }; },
    triggerIds: function () { return ScriptApp.getProjectTriggers().map(function (x) { return String(x.getUniqueId()); }); },
    db: function () { // the CAE Ops DB (the bound sheet; by id if a web call has no active sheet)
      var ss = null; try { ss = SpreadsheetApp.getActive(); } catch (e) { ss = null; }
      return typeof SheetDb === 'function' ? oW4dOn_(new SheetDb(ss || SpreadsheetApp.openById(OFFICE_DB_ID_))) : null; // W4d: one batch read
    }
  };
}
function oEnv_() { return OFFICE_ENV_ || officeEnv_(); }
// CR14: the sheet panel's withLock (document lock) also takes the script lock first, so a panel write (e.g. job from a quote)
// and a web-app write (script lock; a web call has no document lock) never run at the same time. Order: script, then document.
if (typeof withLock === 'function' && !withLock.officeLk_) {
  var OLK_withLock0_ = withLock;
  withLock = function (fn) {
    if (OLK_.s || OLK_.np || (typeof LockService === 'undefined' && !OLK_.ls)) return OLK_withLock0_(fn); // a PDF (10-30 s) does not block the web app
    var l = oLs_().getScriptLock(); l.waitLock(30000); OLK_.s++; OLK_.g++;
    var ok = false; try { var v = OLK_withLock0_(fn); ok = true; return v; } finally { oLkEnd_(l, ok); } // flushed before the script lock is let go
  };
  withLock.officeLk_ = OLK_withLock0_;
}
if (typeof uiDo === 'function' && !uiDo.officeLk_) {
  var OLK_uiDo0_ = uiDo;
  uiDo = function (action, args) { var k = OLK_.np; OLK_.np = action === 'pdf' || action === 'quotePdf'; try { return OLK_uiDo0_(action, args); } finally { OLK_.np = k; } };
  uiDo.officeLk_ = OLK_uiDo0_;
}
function oEmail_(e) { var s = typeof e === 'string' ? e : ''; return s.length > 254 ? '' : s.trim().toLowerCase(); } // strings only; huge input never reaches the regex
function oEmailOk_(e) { return e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
function oHash_(env, salt, pw) { var h = salt + '|' + pw; for (var i = 0; i < OFFICE_CFG_.iters; i++) h = env.sha(salt + h); return h; } // old v1, verify only
// SHA-256 + HMAC in plain JS (FIPS 180-4 / RFC 2104). In: byte arrays (signed or not). Out: 32 bytes 0..255.
var OSHA_ = (function () {
  var K = [], H = [], n = 2, f = function (x) { return (x - Math.floor(x)) * 4294967296 | 0; };
  while (K.length < 64) { for (var d = 2; d * d <= n && n % d; d++); if (d * d > n) { if (H.length < 8) H.push(f(Math.sqrt(n))); K.push(f(Math.cbrt(n))); } n++; }
  return { K: K, H: H };
})();
function oSha256_(m) {
  var K = OSHA_.K, h = OSHA_.H.slice(), l = m.length, b = [], w = new Array(64), i, j;
  for (i = 0; i < l; i++) b.push(m[i] & 255);
  b.push(128); while (b.length % 64 !== 56) b.push(0);
  b.push(0, 0, 0, (l >>> 29) & 255, (l >>> 21) & 255, (l >>> 13) & 255, (l >>> 5) & 255, (l << 3) & 255);
  for (j = 0; j < b.length; j += 64) {
    for (i = 0; i < 16; i++) w[i] = b[j + 4 * i] << 24 | b[j + 4 * i + 1] << 16 | b[j + 4 * i + 2] << 8 | b[j + 4 * i + 3];
    for (i = 16; i < 64; i++) {
      var x = w[i - 15], y = w[i - 2];
      w[i] = (((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3)) + w[i - 16] + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10)) + w[i - 7]) | 0;
    }
    var a = h[0], c = h[1], e = h[2], g = h[3], p = h[4], q = h[5], r = h[6], s = h[7];
    for (i = 0; i < 64; i++) {
      var t1 = (s + ((p >>> 6 | p << 26) ^ (p >>> 11 | p << 21) ^ (p >>> 25 | p << 7)) + ((p & q) ^ (~p & r)) + K[i] + w[i]) | 0;
      var t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & c) ^ (a & e) ^ (c & e))) | 0;
      s = r; r = q; q = p; p = (g + t1) | 0; g = e; e = c; c = a; a = (t1 + t2) | 0;
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + c) | 0; h[2] = (h[2] + e) | 0; h[3] = (h[3] + g) | 0;
    h[4] = (h[4] + p) | 0; h[5] = (h[5] + q) | 0; h[6] = (h[6] + r) | 0; h[7] = (h[7] + s) | 0;
  }
  var out = []; for (i = 0; i < 8; i++) out.push(h[i] >>> 24 & 255, h[i] >>> 16 & 255, h[i] >>> 8 & 255, h[i] & 255);
  return out;
}
function oHmacJs_(v, k) {
  if (k.length > 64) k = oSha256_(k);
  var ip = [], op = [], i;
  for (i = 0; i < 64; i++) { var x = (k[i] || 0) & 255; ip.push(x ^ 54); op.push(x ^ 92); }
  return oSha256_(op.concat(oSha256_(ip.concat(v))));
}
// PBKDF2-HMAC-SHA256, one 32-byte block (RFC 8018).
function oPbkdf2_(env, pw, salt, iters) {
  var P = env.bytes(pw), u = env.hmac(env.bytes(salt).concat([0, 0, 0, 1]), P), t = u.slice();
  for (var i = 1; i < iters; i++) { u = env.hmac(u, P); for (var j = 0; j < t.length; j++) t[j] ^= u[j]; }
  return env.b64(t);
}
function oSetPw_(env, L, pw) { L.alg = OFFICE_KDF_; L.iters = OFFICE_CFG_.kdfIters; L.salt = env.rand().slice(0, 32); L.hash = oPbkdf2_(env, pw, L.salt, L.iters); }
function oPwOk_(env, L, pw) {
  if (!L || !L.hash) return false;
  if (L.alg === OFFICE_KDF_) return oSame_(oPbkdf2_(env, pw, L.salt, L.iters), L.hash);
  return oSame_(oHash_(env, L.salt, pw), L.hash);
}
function oSame_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var d = 0; for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
// ----------------------------------------------------------------- access = {dept: level}
function oHas_(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function oDir_() { var o = {}; OFFICE_DEPTS_.forEach(function (d) { o[d] = 4; }); return o; }
function oIsDir_(a) { return !!a && OFFICE_DEPTS_.every(function (d) { return a[d] === 4; }); }
// Valid: Director (all 7 at 4) or levels 1-3 per department (0 = none). Anything else (unknown key, 4 on only
// some, text, 1.5, array, empty) -> null.
function oAccClean_(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  var ks = Object.keys(m), o = {}, n = 0, four = 0;
  if (ks.length > OFFICE_DEPTS_.length) return null;
  for (var i = 0; i < ks.length; i++) {
    var d = ks[i], v = m[d];
    if (OFFICE_DEPTS_.indexOf(d) < 0 || typeof v !== 'number' || v !== Math.floor(v) || v < 0 || v > 4) return null;
    if (v) { o[d] = v; n++; if (v === 4) four++; }
  }
  if (!n || (four && four !== OFFICE_DEPTS_.length)) return null;
  return o;
}
function oRoleAcc_(r) { var m = typeof r === 'string' && oHas_(OFFICE_ROLEMAP_, r) ? OFFICE_ROLEMAP_[r] : null; return m === 'D' ? oDir_() : m ? JSON.parse(JSON.stringify(m)) : null; }
// Stored: Director = L.dir true (so a department added later is theirs too), else L.depts; old logins: L.role.
function oAcc_(L) { return L ? (L.dir === true ? oDir_() : oAccClean_(L.depts) || oRoleAcc_(L.role) || {}) : {}; } // a copy
function oSetAcc_(L, a) { if (oIsDir_(a)) { L.dir = true; delete L.depts; } else { delete L.dir; L.depts = a; } delete L.role; }
function oHasAcc_(L) { return L.dir === true || !!oAccClean_(L.depts); }
function oSameAcc_(a, b) { return OFFICE_DEPTS_.every(function (d) { return (a[d] || 0) === (b[d] || 0); }); }
function oLevel_(a) { if (oIsDir_(a)) return 4; var t = 0; OFFICE_DEPTS_.forEach(function (d) { if ((a[d] || 0) > t) t = a[d]; }); return Math.min(t, 3); }
function oCanSeeMoney_(a) { return oIsDir_(a) || OFFICE_MONEY_.some(function (d) { return (a && a[d] || 0) >= 1; }); }
function oAccText_(a) {
  if (oIsDir_(a)) return 'Director';
  return OFFICE_DEPTS_.filter(function (d) { return a[d]; }).map(function (d) { return d + ' ' + OFFICE_LVL_[a[d]]; }).join(', ') || 'none';
}
// Menu text -> access: "Director", an old role name, or "AC Staff, PR Staff, SC View" / "ac2 sc:1".
// Strict: every word must be understood, each department once.
function oParseAccess_(s) {
  s = String(s || '').trim(); var low = s.toLowerCase(), o = {}, re = /\b([A-Za-z]{2})\s*[:=]?\s*([1-3]|view|staff|head)\b/gi, m, bad;
  if (low === 'director' || low === 'l4') return oDir_();
  var r = OFFICE_ROLES_.filter(function (x) { return x.toLowerCase() === low; })[0];
  if (r) return oRoleAcc_(r);
  var help = '. Write Director, or departments ' + OFFICE_DEPTS_.join(' ') + ' each with View / Staff / Head, e.g. AC Staff, SC View';
  if (s.length > 200) throw new Error('Access text is too long' + help);
  var rest = s.replace(re, ' ').replace(/[\s,;]+/g, '');
  if (rest) throw new Error('Not understood: "' + rest.slice(0, 30) + '"' + help);
  while ((m = re.exec(s))) {
    var d = m[1].toUpperCase();
    if (OFFICE_DEPTS_.indexOf(d) < 0) bad = 'Not understood: "' + m[1] + '"';
    else if (o[d]) bad = d + ' is given twice';
    else o[d] = { view: 1, staff: 2, head: 3 }[m[2].toLowerCase()] || +m[2];
  }
  if (bad) throw new Error(bad + help);
  if (!Object.keys(o).length) throw new Error('Access is empty' + help);
  return o;
}
function oPublic_(L) { var a = oAcc_(L); return { email: L.email, name: L.name, depts: a, level: OFFICE_LVL_[oLevel_(a)] || '', money: oCanSeeMoney_(a), staff: String(L.staff || '') }; }
function oFail_(code) { throw new Error(code); }

// ----------------------------------------------------------------- web app entry
function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('Office')
    .setTitle('Core Access · Office')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .addMetaTag('mobile-web-app-capable', 'yes')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL); // the page may sit in the company site's /office/ frame: Google shows its "created by a Google Apps Script user" bar only when the app is opened on its own
}

// ----------------------------------------------------------------- sign in / session
// Errors reach the page as message codes: BAD|<tries left>, LOCKED|<minutes>, BLOCKED, NOSESSION, NOACCESS.
function oFGet_(env, email, L) { var f = L ? L.fails : env.cget('OF:' + email); return f && f.n != null ? f : { n: 0, until: 0, at: 0 }; }
function oFPut_(env, email, L, f) {
  if (L) { if (f.n || f.until) L.fails = f; else delete L.fails; env.put('OL:' + email, L); }
  else if (f.n || f.until) env.cput('OF:' + email, f, OFFICE_CFG_.lockMin * 60); else env.cdel('OF:' + email);
}
function officeLogin(email, pw, keep) {
  var env = oEnv_(), C = OFFICE_CFG_, win = C.lockMin * 6e4;
  email = oEmail_(email); pw = typeof pw === 'string' ? pw : ''; keep = keep === true;
  if (!oEmailOk_(email) || !pw || pw.length > C.maxPw) oFail_('BAD|' + C.maxFails);
  // 1) short lock: 0) all addresses together at most maxPerMin password checks a minute (a flood cannot eat the owner's
  //    executions; one {m, n} record in Script Properties, the cache may drop it early); then refuse while locked,
  //    else book this try first (parallel guesses still count: max 5 per window)
  var snap = env.lock(function () {
    var now = env.now(), m = Math.floor(now / 6e4), t = env.get('OT') || {};
    if (t.m === m && t.n >= C.maxPerMin) oFail_('BUSY|1');
    env.put('OT', { m: m, n: t.m === m ? (+t.n || 0) + 1 : 1 });
    var L = env.get('OL:' + email), f = oFGet_(env, email, L);
    if (f.until > now) oFail_('LOCKED|' + Math.ceil((f.until - now) / 6e4));
    if (f.until || (f.at && now - f.at >= win)) f = { n: 0, until: 0, at: 0 };
    f.n++; f.at = now; if (f.n >= C.maxFails) f.until = now + win;
    oFPut_(env, email, L, f);
    return L;
  });
  // 2) slow password check outside the lock (same work for unknown emails)
  var ok = snap ? oPwOk_(env, snap, pw) : (oPbkdf2_(env, pw, 'x', C.kdfIters), false), up = null;
  if (ok && (snap.alg !== OFFICE_KDF_ || snap.iters !== C.kdfIters)) { up = {}; oSetPw_(env, up, pw); } // upgrade old hash, same password
  // 3) short lock: apply the result to the record as it is now
  return env.lock(function () {
    var now = env.now(), L = env.get('OL:' + email);
    if (ok && (!L || L.hash !== snap.hash || L.salt !== snap.salt)) ok = false; // password changed meanwhile
    if (!ok) {
      var f = oFGet_(env, email, snap ? L : null); // the try is already counted
      if (f.until > now) oFail_('LOCKED|' + Math.ceil((f.until - now) / 6e4));
      oFail_('BAD|' + Math.max(0, C.maxFails - f.n));
    }
    delete L.fails; env.cdel('OF:' + email);
    if (up) { L.alg = up.alg; L.iters = up.iters; L.salt = up.salt; L.hash = up.hash; }
    if (L.status !== 'Active') { env.put('OL:' + email, L); oFail_('BLOCKED'); } // only told after a correct password
    oSweep_(env, now);
    oCapSessions_(env, email, C.maxSess - 1);
    var token = env.rand();
    env.put('OS:' + token, { email: email, epoch: L.epoch || 0, at: now, exp: now + (keep ? C.keepD * 864e5 : C.shortH * 36e5) });
    L.last = now; env.put('OL:' + email, L);
    return { token: token, user: oGdUser_(oPublic_(L)) }; // B27: + rules, hints
  });
}
function officeSession_(token) {
  var env = oEnv_(); token = typeof token === 'string' ? token : '';
  if (!/^[a-f0-9]{64}$/.test(token)) oFail_('NOSESSION');
  var s = env.get('OS:' + token), now = env.now();
  if (!s || s.exp <= now) { if (s) env.del('OS:' + token); oFail_('NOSESSION'); }
  var L = env.get('OL:' + s.email);
  if (!L || L.status !== 'Active' || (L.epoch || 0) !== s.epoch) oFail_('NOSESSION'); // refused; the sweep (under the lock) removes it
  return L;
}
// need = {dept, level, money}: the login needs at least that level in that department (no dept: in any one),
// money: true = must be cleared for prices / amounts. Directors pass everything.
function officeGate_(token, need) {
  var L = officeSession_(token);
  if (need) {
    var a = oAcc_(L), lv = typeof need.level === 'number' ? need.level : 1;
    if ((need.dept ? (a[need.dept] || 0) : oLevel_(a)) < lv || lv < 1) oFail_('NOACCESS');
    if (need.money && !oCanSeeMoney_(a)) oFail_('NOACCESS');
  }
  return L;
}
function officeMe(token) { var L = officeGate_(token, null); return oGdUser_(oPublic_(L)); } // B27: + rules, hints (gate with no need = the session check)
function officeLogout(token) {
  token = typeof token === 'string' ? token : '';
  if (/^[a-f0-9]{64}$/.test(token)) oEnv_().del('OS:' + token);
  return true;
}
// Drops expired sessions and revoked ones (login gone / blocked / epoch changed).
function oSweep_(env, now) {
  var seen = Object.create(null);
  env.keys().forEach(function (k) {
    if (k.indexOf('OS:') !== 0) return;
    var s = env.get(k), L = null;
    if (s) { if (!(s.email in seen)) seen[s.email] = env.get('OL:' + s.email); L = seen[s.email]; }
    if (!s || s.exp <= now || !L || L.status !== 'Active' || (L.epoch || 0) !== s.epoch) env.del(k);
  });
}
// Keeps at most 'keep' sessions of one login (the newest).
function oCapSessions_(env, email, keep) {
  env.keys().filter(function (k) { return k.indexOf('OS:') === 0; })
    .map(function (k) { return { k: k, s: env.get(k) }; })
    .filter(function (x) { return x.s && x.s.email === email; })
    .sort(function (x, y) { return (y.s.at || 0) - (x.s.at || 0); })
    .slice(Math.max(0, keep)).forEach(function (x) { env.del(x.k); });
}

// ----------------------------------------------------------------- admin: logins (sheet menu; the web screen is below)
// o = {email, name, depts | access (menu text) | role (old), password, status}. Blank values keep the old ones.
// An access change, a password change or Block ends all sessions of that login.
function oSaveLogin_(env, o) {
  var email = oEmail_(o.email);
  if (!oEmailOk_(email)) throw new Error('Not a valid email: ' + (typeof o.email === 'string' ? o.email.slice(0, 60) : '?'));
  var acc = null;
  if (o.depts != null) { acc = oAccClean_(o.depts); if (!acc) throw new Error('Access is not valid.'); }
  else if (o.access != null && String(o.access).trim()) acc = oParseAccess_(o.access);
  else if (o.role != null && String(o.role).trim()) {
    var r = OFFICE_ROLES_.filter(function (x) { return x.toLowerCase() === String(o.role).trim().toLowerCase(); })[0];
    if (!r) throw new Error('Role must be one of: ' + OFFICE_ROLES_.join(', '));
    acc = oRoleAcc_(r);
  }
  return env.lock(function () {
    var L = env.get('OL:' + email), isNew = !L;
    L = L || { email: email, name: '', status: 'Active', salt: '', hash: '', epoch: 0, created: env.now(), last: 0 };
    var ep0 = L.epoch;
    if (o.name != null && String(o.name).trim()) { L.name = oName_(String(o.name)); if (!L.name) throw new Error('Name is not valid (letters or digits, at most 80 characters).'); }
    var wasDir = !isNew && L.status === 'Active' && oIsDir_(oAcc_(L));
    if (acc) { if (isNew || !oSameAcc_(oAcc_(L), acc)) L.epoch++; oSetAcc_(L, acc); }
    if (!L.name) throw new Error('Name is needed for a new login.');
    if (!oHasAcc_(L) && !oRoleAcc_(L.role)) throw new Error('Access is needed for a new login.');
    if (o.password != null && o.password !== '') {
      var pw = String(o.password);
      if (pw.length < OFFICE_CFG_.minPw) throw new Error('Password must be at least ' + OFFICE_CFG_.minPw + ' characters.');
      if (pw.length > OFFICE_CFG_.maxPw) throw new Error('Password must be at most ' + OFFICE_CFG_.maxPw + ' characters.');
      oSetPw_(env, L, pw); L.epoch++;
      delete L.fails; env.cdel('OF:' + email);
    }
    if (isNew && !L.hash) throw new Error('A password is needed for a new login.');
    if (o.status != null && o.status !== L.status) {
      if (o.status !== 'Active' && o.status !== 'Blocked') throw new Error('Status must be Active or Blocked.');
      L.status = o.status; L.epoch++;
    }
    if (wasDir && !(L.status === 'Active' && oIsDir_(oAcc_(L))) && !oOtherDir_(env, email)) throw new Error('There must always be at least one enabled Director. Make another Director first.');
    if (isNew) { L.epoch = env.now(); oCapSessions_(env, email, 0); } // a re-added email never revives old sessions
    env.put('OL:' + email, L);
    if (L.epoch !== ep0) oSweep_(env, env.now()); // revoked sessions go at once
    return oPublic_(L);
  });
}
function oListLogins_(env) {
  var live = oLive_(env, env.now());
  return env.keys().filter(function (k) { return k.indexOf('OL:') === 0; }).map(function (k) { return env.get(k); }).filter(function (L) { return L && L.email; }).map(function (L) {
    return { email: L.email, name: L.name, access: oAccText_(oAcc_(L)), status: L.status, last: L.last || 0, sessions: live[L.email] || 0 };
  }).sort(function (a, b) { return a.email < b.email ? -1 : 1; });
}
// 10 characters, no look-alikes (0 O 1 l I), no bias: random bytes from the hex of env.rand() (the fixed
// version / variant digits of each UUID are skipped), a byte is used only if < 216 = 4 x 54.
function oMakePassword_(env) {
  var cs = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789', out = '', guard = 0;
  while (out.length < 10 && guard++ < 50) {
    var h = String(env.rand()).replace(/[^0-9a-f]/gi, ''), d = '';
    for (var i = 0; i < h.length; i++) if (i % 32 !== 12 && i % 32 !== 16) d += h.charAt(i);
    for (var j = 0; j + 1 < d.length && out.length < 10; j += 2) { var b = parseInt(d.substr(j, 2), 16); if (b < 216) out += cs.charAt(b % 54); }
  }
  if (out.length < 10) throw new Error('No random source');
  return out;
}

// ----------------------------------------------------------------- HR > Users & access (web screen, Directors only)
var OFFICE_ADMIN_ = { dept: 'HR', level: 4 };
// Name: no control, zero-width, text-direction or blank-looking characters (name spoofing), at most 2
// combining marks in a row, at least one letter or digit, at most 80 characters. Else ''.
function oName_(v) {
  if (typeof v !== 'string' || v.length > 400) return '';
  var s = v.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ')
    .replace(/[\u00ad\u034f\u061c\u115f\u1160\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2069\u2800\u3164\ufeff\uffa0]/g, '')
    .replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim();
  return s.length <= 80 && /[\p{L}\p{N}]/u.test(s) ? s : '';
}
function oStaffId_(v) { if (v == null || v === '') return ''; return typeof v === 'string' && /^[A-Za-z0-9._-]{1,40}$/.test(v.trim()) ? v.trim() : null; }
// Open sessions per login, by the same rules as officeSession_ (not expired, login Active, same epoch).
function oLive_(env, now) {
  var n = Object.create(null), seen = Object.create(null);
  env.keys().forEach(function (k) {
    if (k.indexOf('OS:') !== 0) return;
    var s = env.get(k); if (!s || !(s.exp > now) || typeof s.email !== 'string') return;
    if (!(s.email in seen)) seen[s.email] = env.get('OL:' + s.email);
    var L = seen[s.email]; if (L && L.status === 'Active' && (L.epoch || 0) === s.epoch) n[s.email] = (n[s.email] || 0) + 1;
  });
  return n;
}
function oOtherDir_(env, email) { // another enabled Director than this email?
  return env.keys().some(function (k) { if (k.indexOf('OL:') !== 0) return false; var L = env.get(k); return !!L && L.email !== email && L.status === 'Active' && oIsDir_(oAcc_(L)); });
}
// The caller's session + Director check run INSIDE the script lock, so two Directors acting at once see each
// other's changes (a Director demoted a moment ago is refused). read = true: no lock (list only).
function oAdmin_(token, fn, read) {
  var env = oEnv_(), run = function () { var me = officeGate_(token, OFFICE_ADMIN_); return fn(env, me, env.now()); };
  if (read) return run();
  officeGate_(token, OFFICE_ADMIN_); // first without the lock: strangers and non-Directors never wait for it
  return env.lock(run);
}
function oTarget_(env, email) { var e = oEmail_(email), L = oEmailOk_(e) ? env.get('OL:' + e) : null; if (!L) oFail_('NOTFOUND'); return L; }
// After an epoch change: this caller's own session (if it is that login) is kept, all others end.
function oEndOthers_(env, L, token, now) {
  if (token) { var s = env.get('OS:' + token); if (s && s.email === L.email) { s.epoch = L.epoch; env.put('OS:' + token, s); } }
  oSweep_(env, now);
}
function officeUsersList(token) {
  return oAdmin_(token, function (env, me, now) {
    var live = oLive_(env, now);
    var rows = env.keys().filter(function (k) { return k.indexOf('OL:') === 0; }).map(function (k) { return env.get(k); })
      .filter(function (L) { return L && typeof L.email === 'string'; }).map(function (L) {
        var on = L.status === 'Active';
        return { name: String(L.name || ''), email: L.email, depts: oAcc_(L), status: on ? 'Enabled' : 'Blocked', last: +L.last || 0, sessions: on ? (live[L.email] || 0) : 0, staff: String(L.staff || ''), sig: !!L.staff && !!oSgRec_(env, 'OSG:' + String(L.staff)) };
      }).sort(function (a, b) { return a.email < b.email ? -1 : 1; });
    return { me: me.email, rows: rows };
  }, true);
}
function officeStaffList(token) {
  officeGate_(token, OFFICE_ADMIN_);
  var db = oEnv_().db();
  if (!db || !db.hasTab('Staff')) return [];
  var seen = {};
  var out = [];
  db.rows('Staff').forEach(function (r) { // only rows the save accepts: a plain id (oStaffId_) and a clean name
    var id = oStaffId_(String(r.StaffID == null ? '' : r.StaffID)), name = oName_(String(r.Name == null ? '' : r.Name));
    if (!id || !name || seen[id] || String(r.Status || '') === 'Inactive' || out.length >= 1000) return;
    seen[id] = true; out.push({ id: id, name: name });
  });
  return out;
}
// r = {email, name, depts, staff, isNew}. New -> {password} (shown once). Edit -> {ok, ended}.
function officeUserSave(token, r) {
  return oAdmin_(token, function (env, me, now) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    var name = oName_(r.name), email = oEmail_(r.email), acc = oAccClean_(r.depts), staff = oStaffId_(r.staff);
    if (!name) oFail_('BADINPUT|name');
    if (!oEmailOk_(email) || (r.isNew === true && !/^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email))) oFail_('BADINPUT|email'); // new logins: plain addresses only
    if (!acc) oFail_('BADINPUT|departments');
    if (staff === null) oFail_('BADINPUT|staff');
    var L = env.get('OL:' + email);
    if (r.staff === undefined) staff = L && L.staff || ''; // not sent: keep the link
    if (r.isNew === true) {
      if (L) oFail_('DUP');
      var pw = oMakePassword_(env);
      L = { email: email, name: name, staff: staff, status: 'Active', salt: '', hash: '', epoch: now, created: now, last: 0, by: me.email }; // epoch = now: a re-added email never revives old sessions
      oSetAcc_(L, acc); oSetPw_(env, L, pw); oCapSessions_(env, email, 0);
      env.put('OL:' + email, L);
      return { password: pw };
    }
    if (!L) oFail_('NOTFOUND');
    var cur = oAcc_(L), same = oSameAcc_(cur, acc), ended = 0;
    if (!same && email === me.email) oFail_('SELF');
    if (!same && L.status === 'Active' && oIsDir_(cur) && !oIsDir_(acc) && !oOtherDir_(env, email)) oFail_('LASTDIR');
    if (!same) ended = oLive_(env, now)[email] || 0;
    L.name = name; L.staff = staff; oSetAcc_(L, acc);
    if (!same) L.epoch = (L.epoch || 0) + 1;
    env.put('OL:' + email, L);
    if (!same) oSweep_(env, now);
    return { ok: true, ended: ended };
  });
}
// New password (shown once); the old one stops at once; all sign-ins end (own reset: this one is kept).
function officeUserReset(token, email) {
  return oAdmin_(token, function (env, me, now) {
    var L = oTarget_(env, email), self = L.email === me.email;
    var ended = Math.max(0, (oLive_(env, now)[L.email] || 0) - (self ? 1 : 0)), pw = oMakePassword_(env);
    oSetPw_(env, L, pw); L.epoch = (L.epoch || 0) + 1; delete L.fails; env.cdel('OF:' + L.email);
    env.put('OL:' + L.email, L);
    oEndOthers_(env, L, self ? token : '', now);
    return { password: pw, ended: ended };
  });
}
function officeUserBlock(token, email, block) {
  return oAdmin_(token, function (env, me, now) {
    if (block !== true && block !== false) oFail_('BADINPUT|block');
    var L = oTarget_(env, email), to = block ? 'Blocked' : 'Active';
    if (L.email === me.email) oFail_('SELF');
    if (L.status === to) return { ok: true, ended: 0 };
    if (block && L.status === 'Active' && oIsDir_(oAcc_(L)) && !oOtherDir_(env, L.email)) oFail_('LASTDIR');
    var ended = block ? (oLive_(env, now)[L.email] || 0) : 0;
    L.status = to; L.epoch = (L.epoch || 0) + 1;
    env.put('OL:' + L.email, L);
    oSweep_(env, now);
    return { ok: true, ended: ended };
  });
}
function officeUserSignOutAll(token, email) {
  return oAdmin_(token, function (env, me, now) {
    var L = oTarget_(env, email), self = L.email === me.email;
    var ended = Math.max(0, (oLive_(env, now)[L.email] || 0) - (self ? 1 : 0));
    L.epoch = (L.epoch || 0) + 1; env.put('OL:' + L.email, L);
    oEndOthers_(env, L, self ? token : '', now);
    return { ended: ended };
  });
}
// Old role logins -> depts by the role map; epoch +1 so their old sessions end. Safe to repeat.
function oMigrate_(env) {
  return env.lock(function () {
    var n = 0;
    env.keys().forEach(function (k) {
      if (k.indexOf('OL:') !== 0) return;
      var L = env.get(k), a = L && !oHasAcc_(L) && oRoleAcc_(L.role);
      if (!a) return;
      oSetAcc_(L, a); L.epoch = (L.epoch || 0) + 1; env.put(k, L); n++;
    });
    if (n) oSweep_(env, env.now());
    return n;
  });
}
// Editor (or menu) > run once after installing W2.
function officeMigrateLogins() { var n = oMigrate_(oEnv_()); Logger.log('Logins moved to departments + level: ' + n); return n; }

// Sheet menu "Web app" (admin only — the sheet itself is admin-only).
if (typeof onOpen === 'function') {
  var OF_onOpen0_ = onOpen;
  onOpen = function (e) { OF_onOpen0_(e); officeMenu_(); };
} else {
  onOpen = function (e) { officeMenu_(); }; // no earlier onOpen: still add the menu
}
function officeMenu_() {
  var late = oUnguarded_(OFFICE_G_);
  if (late.length) SpreadsheetApp.getActive().toast('Not protected: ' + late.slice(0, 8).join(', ') + '. Move CAE_Ops_Office.gs to the end of the file list. The web app refuses all sign-ins until then.', 'Web app guard', 60);
  SpreadsheetApp.getUi().createMenu('Web app')
    .addItem('Add / change a login', 'menuOfficeLogin')
    .addItem('Block / unblock a login', 'menuOfficeBlock')
    .addItem('List logins', 'menuOfficeList')
    .addItem('Move old logins to departments (run once)', 'menuOfficeMigrate')
    .addItem('Set up document register (safe to repeat)', 'menuOfficeDocSetup')
    .addItem('PDF folders: plan the move (nothing changes)', 'menuOfficePdfDry')
    .addItem('PDF folders: move the older PDFs now', 'menuOfficePdfApply')
    .addItem('Web app link', 'menuOfficeLink')
    .addItem('Sent = PDF exists: preview (nothing changes)', 'menuSentPreview')
    .addItem('Sent = PDF exists: mark old Drafts that have a PDF as Sent', 'menuSentApply')
    .addItem('Speed cache: clear (after editing the DB by hand)', 'menuB24Reset')
    .addToUi();
}
function oAsk_(ui, title, text) {
  var r = ui.prompt(title, text, ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return null;
  return r.getResponseText().trim();
}
function menuOfficeLogin() {
  var ui = SpreadsheetApp.getUi(), env = oEnv_();
  var email = oAsk_(ui, 'Web app login', 'Email of the person (personal email is fine):'); if (email == null) return;
  var old = env.get('OL:' + oEmail_(email));
  var nm = oAsk_(ui, 'Web app login', (old ? 'Now: ' + old.name + '. Leave blank to keep.\n' : '') + 'Name (e.g. Jamal Uddin):'); if (nm == null) return;
  var ac = oAsk_(ui, 'Web app login', (old ? 'Now: ' + oAccText_(oAcc_(old)) + '. Leave blank to keep.\n' : '') +
    'Access: Director, or departments with a level, e.g.  AC Staff, PR Staff, SC View\nDepartments: ' + OFFICE_DEPTS_.join(' ') + '   Levels: View, Staff, Head'); if (ac == null) return;
  var pw = oAsk_(ui, 'Web app login', (old ? 'New password (blank = keep the old one, type NEW to make one):' : 'Password (blank = make one for me):'));
  if (pw == null) return;
  var made = '';
  if (!old && !pw || /^new$/i.test(pw)) { made = oMakePassword_(env); pw = made; }
  try {
    var u = oSaveLogin_(env, { email: email, name: nm, access: ac, password: pw });
    ui.alert('Saved', u.email + ' · ' + u.name + ' · ' + oAccText_(u.depts) + (made ? '\n\nPassword: ' + made + '\n(shown once — give it to the person)' : (pw ? '\n\nPassword changed. Old sign-ins have ended.' : '')), ui.ButtonSet.OK);
  } catch (err) { ui.alert('Not saved', err.message, ui.ButtonSet.OK); }
}
function menuOfficeBlock() {
  var ui = SpreadsheetApp.getUi(), env = oEnv_();
  var email = oAsk_(ui, 'Block / unblock', 'Email of the login:'); if (email == null) return;
  var L = env.get('OL:' + oEmail_(email));
  if (!L) { ui.alert('No login for ' + email); return; }
  var on = L.status === 'Active', to = on ? 'Blocked' : 'Active';
  if (ui.alert(L.name + ' is ' + (on ? 'Enabled' : 'Blocked'), 'Change to ' + (on ? 'Blocked' : 'Enabled') + '?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  oSaveLogin_(env, { email: L.email, status: to });
  ui.alert(L.email + ' is now ' + (on ? 'Blocked. All sign-ins have ended.' : 'Enabled.'));
}
function menuOfficeList() {
  var rows = oListLogins_(oEnv_()).map(function (x) {
    return x.email + ' · ' + x.name + ' · ' + x.access + ' · ' + (x.status === 'Active' ? 'Enabled' : 'Blocked') + ' · signed in now: ' + (x.sessions ? 'yes (' + x.sessions + ')' : 'no') +
      ' · last sign-in ' + (x.last ? Utilities.formatDate(new Date(x.last), Session.getScriptTimeZone(), 'd MMM yyyy HH:mm') : 'never');
  });
  SpreadsheetApp.getUi().alert('Web app logins (' + rows.length + ')', (rows.join('\n') || 'None yet.') + '\n\nThe web app has a screen for this: HR › Users & access (Directors).', SpreadsheetApp.getUi().ButtonSet.OK);
}
function menuOfficeMigrate() {
  var ui = SpreadsheetApp.getUi(), n = oMigrate_(oEnv_());
  ui.alert('Logins moved to departments + level: ' + n + (n ? '. Those logins sign in again once.' : ' (all done already).'));
}
// the live web app (deployment edited in place, same link). ScriptApp.getService().getUrl() gave an old, dead deployment link.
var OFFICE_EXEC_URL_ = 'https://script.google.com/macros/s/AKfycbzuf7yk0kLHC7sN_QISNnn58ioXMHIZzss_BPAoOM5VahN0E0UG645NLcGsAlkUvBfrag/exec';
function menuOfficeLink() {
  var u = OFFICE_EXEC_URL_, h = HtmlService.createHtmlOutput('<div style="font:14px Arial,sans-serif">' +
    '<p><a href="' + u + '" target="_blank" rel="noopener" style="font-size:16px;font-weight:bold">Open the Core Access web app</a></p>' +
    '<p style="font-size:12px;color:#555">If Google says it cannot open the file: open the link in an Incognito / Private window (several Google accounts signed in).</p>' +
    '<p style="font-size:11px;color:#777;word-break:break-all">' + u + '</p></div>').setWidth(480).setHeight(190);
  SpreadsheetApp.getUi().showModalDialog(h, 'Web app');
}

// Editor › run officeKdfBench: time of one password check at the current work factor (aim ≈ 0.5–1 s).
function officeKdfBench() {
  var t = Date.now(); oPbkdf2_(officeEnv_(), 'bench-password', 'bench-salt', OFFICE_CFG_.kdfIters);
  var ms = Date.now() - t; Logger.log('PBKDF2 ' + OFFICE_CFG_.kdfIters + ' iterations: ' + ms + ' ms'); return ms;
}

// ----------------------------------------------------------------- D1 QHSE > Document register (ISO 9001 7.5)
// Tabs (made at the end of the sheet by officeDocSetup, safe to repeat): DocRegister (one row per document) and
// DocHistory (add-only: every add, edit, revise, approve, withdraw). Only this file writes them.
// Read: any QH level; a non-Director sees only documents of their own departments. Write: QH Head (L3) or Director,
// only documents they can see; a new document only in one of their departments. Every write checks the gate before
// and again inside the script lock. Codes: STALE (Rev changed meanwhile), WITHDRAWN, SYSDOC, BADINPUT|field,
// NOTFOUND, NOREG (tabs not set up yet).
var ODOC_REG_ = 'DocRegister', ODOC_HIST_ = 'DocHistory';
var ODOC_H_ = ['Code', 'Title', 'Dept', 'Type', 'Rev', 'RevDate', 'Owner', 'Status', 'Sys', 'ByHand', 'Notes'];
var ODOC_HH_ = ['At', 'Code', 'Rev', 'Date', 'By', 'Note'];
var ODOC_TYPES_ = { Form: 'F', Procedure: 'P', Record: 'R' };
var ODOC_STAT_ = ['Active', 'Draft', 'Withdrawn'];
var ODOC_SYS_ = ['Quote', 'PI', 'Invoice', 'Note', 'Challan', 'PO']; // PDF_SPECS kinds the system prints
var ODOC_NEED_ = { dept: 'QH', level: 1 };
var ODOC_START_ = '2026-11-17';
// [code, title, dept, type, owner, status, sys, by-hand record numbers]
var ODOC_SEED_ = [
  ['CAE-QH-P01', 'Control of documents and records', 'QH', 'Procedure', 'QHSE Head', 'Draft', '', ''],
  ['CAE-SC-F01', 'Quotation (Rental / Project / Service / Sale)', 'SC', 'Form', 'Head of Sales', 'Active', 'Quote', ''],
  ['CAE-AC-F01', 'Proforma invoice', 'AC', 'Form', 'Accounts Head', 'Active', 'PI', ''],
  ['CAE-AC-F02', 'Invoice (Mushak-6.3)', 'AC', 'Form', 'Accounts Head', 'Active', 'Invoice', ''],
  ['CAE-AC-F03', 'Debit note', 'AC', 'Form', 'Accounts Head', 'Active', 'Note', ''],
  ['CAE-AC-F04', 'Credit note', 'AC', 'Form', 'Accounts Head', 'Active', 'Note', ''],
  ['CAE-PS-F01', 'Delivery challan', 'PS', 'Form', 'Projects Head', 'Active', 'Challan', ''],
  ['CAE-PS-F02', 'Return challan', 'PS', 'Form', 'Projects Head', 'Active', 'Challan', ''],
  ['CAE-YW-F01', 'Stock transfer note', 'YW', 'Form', 'Yard Head', 'Active', 'Challan', ''],
  ['CAE-YW-F02', 'Rent-in receipt (goods in from a rental supplier)', 'YW', 'Form', 'Yard Head', 'Active', 'Challan', ''],
  ['CAE-YW-F03', 'Off-hire note (return to a rental supplier)', 'YW', 'Form', 'Yard Head', 'Active', 'Challan', ''],
  ['CAE-PR-F01', 'Purchase order', 'PR', 'Form', 'Procurement Head', 'Active', 'PO', 'CAE/PO/2026/001'] // first PO to Robi, made by hand (user OK, 17 Nov)
];
// Issued count = record numbers in the source tab that have a PDF link, plus the by-hand numbers (no double count).
var ODOC_SRC_ = {
  'CAE-SC-F01': ['Quotes', 'QuoteNo'], 'CAE-AC-F01': ['Proformas', 'PINo'], 'CAE-AC-F02': ['Invoices', 'InvNo'],
  'CAE-AC-F03': ['Notes', 'NoteNo', function (r) { return String(r.Kind) !== 'CN'; }], 'CAE-AC-F04': ['Notes', 'NoteNo', function (r) { return String(r.Kind) === 'CN'; }],
  'CAE-PS-F01': ['Challans', 'ChallanNo', function (r) { return r.Kind === 'Delivery' || r.Kind === 'Sale'; }],
  'CAE-PS-F02': ['Challans', 'ChallanNo', function (r) { return r.Kind === 'Return'; }],
  'CAE-YW-F01': ['Challans', 'ChallanNo', function (r) { return r.Kind === 'Transfer'; }],
  'CAE-YW-F02': ['Challans', 'ChallanNo', function (r) { return r.Kind === 'Hire-in'; }],
  'CAE-YW-F03': ['Challans', 'ChallanNo', function (r) { return r.Kind === 'Off-hire'; }],
  'CAE-PR-F01': ['POs', 'PONo']
};
// Text for a cell: no control / zero-width / text-direction characters, spaces collapsed; a leading = + - @ is kept
// as text (no formula). '' if empty, too long or without a letter / digit.
function oText_(v, max) {
  if (typeof v !== 'string' || v.length > 4 * max) return '';
  var s = v.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ')
    .replace(/[\u00ad\u034f\u061c\u115f\u1160\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2069\u2800\u3164\ufeff\uffa0]/g, '')
    .replace(/\p{Cf}/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim();
  return s.length <= max && /[\p{L}\p{N}]/u.test(s) ? s : '';
}
function oCell_(s) { s = String(s == null ? '' : s); return /^[=+\-@']/.test(s) ? "'" + s : s; }
function oUncell_(v) { return String(v == null ? '' : v); } // the sheet drops the leading quote itself (tests: oSheetLike_)
var ODOC_TEXT_ = { DocRegister: ['Title', 'Owner', 'ByHand', 'Notes'], DocHistory: ['By', 'Note'] };
function oTextCols_(db) { // free-text columns as plain text, so 1/2, TRUE, 1e5, 50 % or a date-like title stay text
  if (!db.ss || typeof db.sheet !== 'function') return;
  Object.keys(ODOC_TEXT_).forEach(function (t) { var s = db.sheet(t), h = db.headers(t);
    ODOC_TEXT_[t].forEach(function (k) { var j = h.indexOf(k); if (j >= 0) s.getRange(2, j + 1, Math.max(1, s.getMaxRows() - 1), 1).setNumberFormat('@'); }); });
}
function oTz_() { try { return Session.getScriptTimeZone() || 'Asia/Dhaka'; } catch (e) { return 'Asia/Dhaka'; } }
function oDayOf_(ms) {
  try { if (typeof Utilities !== 'undefined') return Utilities.formatDate(new Date(ms), oTz_(), 'yyyy-MM-dd'); } catch (e) { /* below */ }
  return new Date(ms + 6 * 36e5).toISOString().slice(0, 10); // Dhaka, UTC+6 all year
}
function oDayOk_(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  var p = s.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
}
function oDay_(v) { // a cell (Date or yyyy-mm-dd text) -> yyyy-mm-dd or ''
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : v.getFullYear() + '-' + pad(v.getMonth() + 1, 2) + '-' + pad(v.getDate(), 2); // sheet + script both on Dhaka time
  var s = oUncell_(v).slice(0, 10); return oDayOk_(s) ? s : '';
}
function oDayCell_(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); } // a real date in the sheet
function oDocSee_(a, dept) { return oIsDir_(a) || (a[dept] || 0) >= 1; }
function oDocCan_(a) { return oIsDir_(a) || (a.QH || 0) >= 3; }
function oDocDb_(env) { var db = env.db(); if (!db || !db.hasTab(ODOC_REG_) || !db.hasTab(ODOC_HIST_)) oFail_('NOREG'); return db; }
function oDocHist_(db, env, code, rev, date, by, note) { db.insert(ODOC_HIST_, { At: new Date(env.now()), Code: code, Rev: rev, Date: oDayCell_(date), By: oCell_(by), Note: oCell_(note) }); }
// History first, then the register (DocHistory is add-only): if the register write fails, a correcting "Not applied"
// entry follows, so a register change can never stand without its history entry.
function oDocTx_(db, env, code, rev, date, by, note, write) {
  oDocHist_(db, env, code, rev, date, by, note);
  try { return write(); } catch (e) { try { oDocHist_(db, env, code, rev, date, by, 'Not applied (save failed): ' + note); } catch (x) { /* sheet down */ } throw e; }
}
function oDocRow_(db, code) { var c = typeof code === 'string' ? code : ''; return /^CAE-[A-Z]{2}-[FPR]\d{2,3}$/.test(c) ? find(db.rows(ODOC_REG_), 'Code', c) : null; }
function oDocIssued_(db, code, byHand) {
  var seen = {}, n = 0, add = function (x) { x = String(x == null ? '' : x).trim(); if (x && !seen[x]) { seen[x] = 1; n++; } };
  var src = oHas_(ODOC_SRC_, code) ? ODOC_SRC_[code] : null;
  if (src && db.hasTab(src[0]) && db.headers(src[0]).indexOf('PDF') >= 0) db.rows(src[0]).forEach(function (r) { if (!blank(r.PDF) && (!src[2] || src[2](r))) add(r[src[1]]); });
  oUncell_(byHand).split(/[,;]/).forEach(add);
  return n;
}
// Set-up: both tabs at the end of the sheet + any seed row not there yet. Safe to repeat; never changes a row.
function oDocSetup_(env, db) {
  db.ensureTab(ODOC_REG_, ODOC_H_); db.ensureTab(ODOC_HIST_, ODOC_HH_); oTextCols_(db);
  var have = {}, n = 0;
  db.rows(ODOC_REG_).forEach(function (r) { have[String(r.Code)] = 1; });
  ODOC_SEED_.forEach(function (x) {
    if (have[x[0]]) return;
    oDocTx_(db, env, x[0], 0, ODOC_START_, 'System', x[6] ? 'Registered (document the system already makes)' + (x[7] ? '; issued by hand before: ' + x[7] : '') : 'Added as draft', function () {
      db.insert(ODOC_REG_, { Code: x[0], Title: x[1], Dept: x[2], Type: x[3], Rev: 0, RevDate: oDayCell_(ODOC_START_), Owner: x[4], Status: x[5], Sys: x[6], ByHand: x[7], Notes: '' }); });
    n++;
  });
  return n;
}
// Editor (or menu) > run once after installing D1; safe to repeat.
function officeDocSetup() { var env = oEnv_(), n = env.lock(function () { return oDocSetup_(env, env.db()); }); Logger.log('Document register rows added: ' + n); return n; }
function menuOfficeDocSetup() { var n = officeDocSetup(); SpreadsheetApp.getUi().alert('Document register: ' + n + ' row' + (n === 1 ? '' : 's') + ' added' + (n ? '.' : ' (all there already).')); }
function oDocPub_(db, r, hist) {
  return { code: String(r.Code), title: oUncell_(r.Title), dept: String(r.Dept), type: String(r.Type), rev: +r.Rev || 0, revDate: oDay_(r.RevDate),
    owner: oUncell_(r.Owner), status: String(r.Status), sys: String(r.Sys || ''), issued: r.Sys ? oDocIssued_(db, String(r.Code), r.ByHand) : 0, hist: hist || [], blank: oDocBlank_(db, String(r.Code)) };
}
var ODOC_BLANK_ = { 'CAE-PS-F01': 'ChallanTemplateID', 'CAE-PS-F02': 'ChallanTemplateID', 'CAE-YW-F01': 'ChallanTemplateID' }; // D2: blank forms for hand use (Settings key -> Google Doc id)
function oDocBlank_(db, code) {
  var k = Object.prototype.hasOwnProperty.call(ODOC_BLANK_, code) && db.hasTab('Settings') ? ODOC_BLANK_[code] : '', id = k ? String(S(db, k, '')).trim() : '';
  return /^[A-Za-z0-9_-]{25,80}$/.test(id) ? 'https://docs.google.com/document/d/' + id + '/edit' : '';
}
function officeDocList(token) {
  var L = officeGate_(token, ODOC_NEED_), a = oAcc_(L), env = oEnv_(), db = env.db();
  var depts = OFFICE_DEPTS_.filter(function (d) { return oDocSee_(a, d); }), out = { can: oDocCan_(a), today: oDayOf_(env.now()), depts: depts, setup: true, rows: [] };
  if (!db || !db.hasTab(ODOC_REG_) || !db.hasTab(ODOC_HIST_)) { out.setup = false; return out; }
  var H = Object.create(null);
  db.rows(ODOC_HIST_).forEach(function (h) { var c = String(h.Code); (H[c] = H[c] || []).push({ rev: +h.Rev || 0, date: oDay_(h.Date), by: oUncell_(h.By), note: oUncell_(h.Note), at: h.At instanceof Date ? h.At.getTime() : 0 }); });
  out.rows = db.rows(ODOC_REG_).filter(function (r) { return r.Code && oDocSee_(a, String(r.Dept)); }).map(function (r) {
    var h = (H[String(r.Code)] || []).sort(function (x, y) { return x.at - y.at; }).map(function (x) { return { rev: x.rev, date: x.date, by: x.by, note: x.note }; });
    return oDocPub_(db, r, h);
  });
  return out;
}
// Write: gate before (no wait for strangers / readers) and again inside the lock; fresh sheet read inside the lock.
function oDocW_(token, fn) {
  var env = oEnv_(), pre = officeGate_(token, ODOC_NEED_);
  if (!oDocCan_(oAcc_(pre))) oFail_('NOACCESS');
  return env.lock(function () {
    var L = officeGate_(token, ODOC_NEED_), a = oAcc_(L);
    if (!oDocCan_(a)) oFail_('NOACCESS');
    return fn(env, oDocDb_(env), L, a, oDayOf_(env.now()));
  });
}
function oDocMine_(db, a, code) { var d = oDocRow_(db, code); if (!d || !oDocSee_(a, String(d.Dept))) oFail_('NOTFOUND'); return d; } // not seen = not there
// r = {isNew, dept, type, title, owner, status} -> {code} \u00b7 r = {code, rev, was, title, owner} -> {ok, same?} (rev / was as shown, else STALE)
function officeDocSave(token, r) {
  officeGate_(token, ODOC_NEED_);
  return oDocW_(token, function (env, db, L, a, day) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    var title = oText_(r.title, 120), owner = r.owner == null || r.owner === '' ? '' : oText_(r.owner, 60);
    if (!title) oFail_('BADINPUT|title');
    if (owner === '' && r.owner != null && r.owner !== '' ) oFail_('BADINPUT|owner');
    if (r.isNew === true) {
      if (typeof r.dept !== 'string' || OFFICE_DEPTS_.indexOf(r.dept) < 0 || !oDocSee_(a, r.dept)) oFail_('BADINPUT|department');
      if (typeof r.type !== 'string' || !oHas_(ODOC_TYPES_, r.type)) oFail_('BADINPUT|type');
      if (r.status !== 'Draft' && r.status !== 'Active') oFail_('BADINPUT|status');
      var p = 'CAE-' + r.dept + '-' + ODOC_TYPES_[r.type], n = 0;
      db.rows(ODOC_REG_).forEach(function (x) { var c = String(x.Code); if (c.indexOf(p) === 0 && /^\d{2,3}$/.test(c.slice(p.length))) n = Math.max(n, +c.slice(p.length)); });
      if (n >= 999) oFail_('BADINPUT|type');
      var code = p + pad(n + 1, 2);
      oDocTx_(db, env, code, 0, day, L.name, 'Added' + (r.status === 'Active' ? ' and approved' : ' as draft'), function () {
        db.insert(ODOC_REG_, { Code: code, Title: oCell_(title), Dept: r.dept, Type: r.type, Rev: 0, RevDate: oDayCell_(day), Owner: oCell_(owner), Status: r.status, Sys: '', ByHand: '', Notes: '' }); });
      return { code: code };
    }
    var d = oDocMine_(db, a, r.code), ch = [], q = function (x) { x = String(x); return '"' + (x.length > 60 ? x.slice(0, 57) + '...' : x) + '"'; };
    if (r.rev !== (+d.Rev || 0) || (r.was !== undefined && r.was !== String(d.Status))) oFail_('STALE');
    if (r.old !== undefined && (!r.old || typeof r.old !== 'object' || r.old.title !== oUncell_(d.Title) || (r.old.owner == null ? '' : r.old.owner) !== oUncell_(d.Owner))) oFail_('STALE'); // details changed meanwhile
    if (oUncell_(d.Title) !== title) ch.push('title ' + q(oUncell_(d.Title)) + ' -> ' + q(title));
    if (oUncell_(d.Owner) !== owner) ch.push('owner ' + q(oUncell_(d.Owner)) + ' -> ' + q(owner));
    if (!ch.length) return { ok: true, same: true };
    oDocTx_(db, env, d.Code, +d.Rev || 0, day, L.name, 'Details changed: ' + ch.join('; '), function () { db.update(ODOC_REG_, d, { Title: oCell_(title), Owner: oCell_(owner) }); });
    return { ok: true };
  });
}
// Rev +1 with what changed + issue date (from 2020 up to 30 days ahead). rev = the Rev the page showed.
function officeDocRevise(token, code, rev, note, date) {
  officeGate_(token, ODOC_NEED_);
  return oDocW_(token, function (env, db, L, a, day) {
    var d = oDocMine_(db, a, code), cur = +d.Rev || 0;
    if (rev !== cur) oFail_('STALE');
    if (d.Status !== 'Active' && d.Status !== 'Draft') oFail_('WITHDRAWN'); // Withdrawn or anything typed by hand
    note = oText_(note, 300); if (!note) oFail_('BADINPUT|what changed');
    var max = oDayOf_(env.now() + 30 * 864e5);
    if (!oDayOk_(date) || date < '2020-01-01' || date > max || date < oDay_(d.RevDate)) oFail_('BADINPUT|date'); // never before the current Rev
    oDocTx_(db, env, d.Code, cur + 1, date, L.name, note, function () { db.update(ODOC_REG_, d, { Rev: cur + 1, RevDate: oDayCell_(date) }); });
    return { rev: cur + 1 };
  });
}
// status Active (approve a Draft / make a Withdrawn one active again) or Withdrawn (not for system documents).
// rev + was = the Rev and status the page showed; anything else -> STALE (a late click never undoes a newer change).
function officeDocStatus(token, code, status, rev, was) {
  officeGate_(token, ODOC_NEED_);
  return oDocW_(token, function (env, db, L, a, day) {
    var d = oDocMine_(db, a, code), cur = +d.Rev || 0;
    if (rev !== cur || was !== String(d.Status)) oFail_('STALE'); // was = the status the page showed
    if (status !== 'Active' && status !== 'Withdrawn') oFail_('BADINPUT|status');
    if (status === 'Withdrawn' && d.Sys) oFail_('SYSDOC');
    if (d.Status === status) return { ok: true, same: true };
    var from = String(d.Status);
    oDocTx_(db, env, d.Code, cur, day, L.name, status === 'Active' ? (from === 'Draft' ? 'Approved' : 'Made active again') : 'Withdrawn', function () { db.update(ODOC_REG_, d, { Status: status }); });
    return { ok: true };
  });
}

// ----------------------------------------------------------------- D1 (c) shared PDF footer (ISO 9001 7.5)
// CAE Doc Base footers carry {{DocCtl}} and {{DocRec}}: every system PDF prints
//   <code> · Rev <n> · <issue date> · Page x / y · <record no.>   (line 1)
// Code by document kind (challan / note by their Kind); Rev + issue date from DocRegister as it is when the PDF is made
// (register not set up yet: the seed, Rev 0, 17 Nov 2026; row deleted / unknown kind: no code part, the page and
// record no. still print). Old PDFs keep their old footer (nothing is made again).
// Wraps: every PDF_SPECS entry (adds spec.docCtl; a register error never stops a PDF) and renderInto (fills the tokens).
var ODOC_PDF_ = {
  Quote: 'CAE-SC-F01', PI: 'CAE-AC-F01', Invoice: 'CAE-AC-F02', PO: 'CAE-PR-F01',
  Note: function (r) { return String(r.Kind) === 'CN' ? 'CAE-AC-F04' : 'CAE-AC-F03'; }, // r = the record's row (missing row: no code)
  Challan: function (r) { return r.Kind === 'Delivery' || r.Kind === 'Sale' ? 'CAE-PS-F01' : r.Kind === 'Return' ? 'CAE-PS-F02' : r.Kind === 'Transfer' ? 'CAE-YW-F01' : r.Kind === 'Hire-in' ? 'CAE-YW-F02' : r.Kind === 'Off-hire' ? 'CAE-YW-F03' : ''; }
}; // same split as ODOC_SRC_ (issued counts)
var ODOC_MON_ = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function oDayTxt_(s) { if (!oDayOk_(s)) return ''; var p = s.split('-').map(Number); return p[2] + ' ' + ODOC_MON_[p[1] - 1] + ' ' + p[0]; }
// -> {code, rev, date, text} or null. text ends with ' · ' (the footer goes on with 'Page x / y'). Rev only if a whole
// number 0-999 (else left out); several rows with the code: the Active one, else the first.
function oDocCtlFor_(db, what, spec) {
  var m = typeof what === 'string' && oHas_(ODOC_PDF_, what) ? ODOC_PDF_[what] : null;
  if (!m || !spec || typeof spec !== 'object') return null;
  var row = typeof m === 'function' ? find(db.rows(spec.kind), spec.key, spec.id) : null, code = typeof m === 'function' ? (row ? m(row) : '') : m;
  if (!code) return null;
  var rev, day, has = typeof db.hasTab === 'function' && db.hasTab(ODOC_REG_);
  if (has) {
    var rs = db.rows(ODOC_REG_).filter(function (x) { return String(x.Code) === code; }), r = rs.filter(function (x) { return x.Status === 'Active'; })[0] || rs[0];
    if (!r) return null;
    var rv = typeof r.Rev === 'number' ? r.Rev : /^\s*\d{1,3}\s*$/.test(oUncell_(r.Rev)) ? +oUncell_(r.Rev) : NaN;
    rev = rv === Math.floor(rv) && rv >= 0 && rv <= 999 ? rv : null; day = oDay_(r.RevDate);
  }
  else { var s = ODOC_SEED_.filter(function (x) { return x[0] === code; })[0]; if (!s) return null; rev = 0; day = ODOC_START_; }
  return { code: code, rev: rev, date: day, text: code + (rev == null ? '' : ' · Rev ' + rev) + (day ? ' · ' + oDayTxt_(day) : '') + ' · ' };
}
function oCtlWrap_(what, f) {
  if (typeof f !== 'function' || f.officeCtl_) return f;
  var w = function (db) {
    var s = f.apply(this, arguments);
    if (s && typeof s === 'object') { try { s.docCtl = oDocCtlFor_(db, what, s); } catch (e) { s.docCtl = null; } }
    return s;
  };
  w.officeCtl_ = f;
  return w;
}
// Fills {{DocCtl}} / {{DocRec}} in every header and footer section (replacement text escaped for replaceText).
// Never stops a PDF: an error here is logged and the PDF is made anyway.
function oFootFill_(doc, spec) {
  try { return oFootFill0_(doc, spec); } catch (e) { try { Logger.log('PDF footer: ' + e.message); } catch (x) { /* no logger */ } return doc; }
}
function oFootFill0_(doc, spec) {
  var c = spec && spec.docCtl && typeof spec.docCtl.text === 'string' ? spec.docCtl.text : '';
  var no = spec && spec.docNo != null && String(spec.docNo) !== '' ? ' · ' + String(spec.docNo) : '';
  var tok = { DocCtl: c, DocRec: no }, parent = doc.getBody().getParent(), T = DocumentApp.ElementType;
  for (var i = 0; i < parent.getNumChildren(); i++) {
    var ch = parent.getChild(i), ty = ch.getType(), sec = ty === T.HEADER_SECTION ? ch.asHeaderSection() : ty === T.FOOTER_SECTION ? ch.asFooterSection() : null;
    if (sec) Object.keys(tok).forEach(function (k) { sec.replaceText('\\{\\{' + k + '\\}\\}', tok[k].replace(/\\/g, '\\\\').replace(/\$/g, '\\$')); });
  }
  return doc;
}
if (typeof PDF_SPECS === 'object' && PDF_SPECS) Object.keys(PDF_SPECS).forEach(function (k) { PDF_SPECS[k] = oCtlWrap_(k, PDF_SPECS[k]); });
if (typeof renderInto === 'function') {
  var OF_render0_ = renderInto;
  renderInto = function (doc, spec, co) { var d = OF_render0_.apply(this, arguments); oFootFill_(doc, spec); return d; };
}

// ----------------------------------------------------------------- D1 (c2) Drive folders for every system PDF
// Under Core Access Ops > PDF (Decisions > Drive folder structure, user 17 Nov):
//   by year   Quotes / Proformas / Invoices / Notes / POs > <year>; stock transfers (no job) Yard > Transfers > <year>
//   by job    Projects > Active > <JobNo> - <Client> - <Site> > Challans (delivery + return); a job folder already moved to
//             Projects > Archive > <year> (G2) is found there. Editable Docs: an Editable folder inside each.
// Year = the year in the record number (numbers restart each year), else the record date, else this year.
// Folder names are made here only, cleaned (no / \ : * ? " < > |, no control / format characters). A job folder is
// found by its JobNo part, so a renamed client or site never makes a second folder.
// Wraps: makePdf (o.folder = the new folder; o.folder given by the caller, e.g. the sample set, is left alone; any
// error working out the folder -> the old folder, the PDF is still made).
// One-time move of the PDFs + Editable Docs made before (officePdfMoveDry, then officePdfMoveApply): PDFs
// directly in PDF > <type> and Google Docs in PDF > <type> > Editable go to the new folders (one that fails is listed, the rest go on); a Drive move keeps the file id, so the
// PDF links in the sheet keep working (checked after); safe to repeat. Other folders (_Samples, Labels, Templates,
// year folders) are not touched.
var OPDF_ = { // what: [tab, key, date column, folder under PDF]
  Quote: ['Quotes', 'QuoteNo', 'QuoteDate', 'Quotes'], PI: ['Proformas', 'PINo', 'PIDate', 'Proformas'],
  Invoice: ['Invoices', 'InvNo', 'InvDate', 'Invoices'], Note: ['Notes', 'NoteNo', 'NoteDate', 'Notes'],
  PO: ['POs', 'PONo', 'PODate', 'POs'], Challan: ['Challans', 'ChallanNo', 'ChallanDate', 'Challans']
};
var OPDF_DASH_ = ' – '; // " – " between the parts of a job folder name
function oFolderName_(v, max) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/\p{Cf}/gu, '')
    .replace(/[\\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
  s = s.slice(0, max || 60).trim();
  return /^\.+$/.test(s) ? '' : s;
}
function oPdfYear_(no, row, dateKey, now) {
  var m = String(no == null ? '' : no).match(/(?:^|[\/-])(20\d\d)(?=[\/-]|$)/);
  if (m) return m[1];
  var d = row && dateKey ? row[dateKey] : null;
  if (d instanceof Date && !isNaN(d.getTime())) return String(d.getFullYear());
  if (d && typeof toDate === 'function') { try { var t = toDate(d); if (t instanceof Date && !isNaN(t.getTime())) return String(t.getFullYear()); } catch (e) { /* below */ } }
  return oDayOf_(now == null ? Date.now() : now).slice(0, 4);
}
// Job folder name + the part it is found by.
function oJobFolder_(db, jobNo) {
  var key = oFolderName_(jobNo, 40); if (!key) return null;
  var job = (db.hasTab('Jobs') ? find(db.rows('Jobs'), 'JobNo', jobNo) : null) || {}, cu = db.hasTab('Customers') ? find(db.rows('Customers'), 'CustID', job.CustID) : null;
  var si = db.hasTab('Sites') ? find(db.rows('Sites'), 'SiteID', job.SiteID) : null;
  var name = [key, oFolderName_(cu && cu.Name, 50), oFolderName_(si && (blank(si.Project) ? si.Address : si.Project), 50)].filter(function (x) { return x; }).join(OPDF_DASH_);
  return { job: true, n: name, key: key };
}
// -> list of folder steps under the Core Access Ops folder ({n} or the job step), or null = keep the old folder.
function oPdfPath_(db, what, no, now) {
  var m = typeof what === 'string' && oHas_(OPDF_, what) ? OPDF_[what] : null;
  if (!m || no == null || String(no) === '') return null;
  var row = db.hasTab(m[0]) ? find(db.rows(m[0]), m[1], no) : null, y = oPdfYear_(no, row, m[2], now);
  if (what !== 'Challan') return [{ n: 'PDF' }, { n: m[3] }, { n: y }];
  if (!row) return null;
  if (row.Kind === 'Transfer' || blank(row.JobNo)) return [{ n: 'PDF' }, { n: 'Yard' }, { n: 'Transfers' }, { n: y }];
  var jf = oJobFolder_(db, row.JobNo);
  return jf ? [{ n: 'PDF' }, { n: 'Projects' }, { n: 'Active' }, jf, { n: 'Challans' }] : null;
}
function oPathText_(path) { return path.map(function (p) { return p.n; }).join(' › '); }
function oIt_(it) { var a = []; while (it.hasNext()) a.push(it.next()); return a; }
function oAlive_(f) { try { return !f.isTrashed(); } catch (e) { return true; } }
// One folder by name (job step: by its JobNo part). make = false: find only (null if missing).
// After making a folder, a second one of that name made at the same moment by another run -> both use the oldest.
function oOldest_(a) { return a.sort(function (x, y) { return x.getDateCreated() - y.getDateCreated(); })[0] || null; } // Drive lists in no fixed order
function oSubAll_(parent, step) {
  if (!step.job) return oIt_(parent.getFoldersByName(step.n)).filter(oAlive_);
  return oIt_(parent.getFolders()).filter(function (f) { var n = f.getName(); return oAlive_(f) && (n === step.key || n.indexOf(step.key + OPDF_DASH_) === 0); });
}
function oSubFind_(parent, step) { return oOldest_(oSubAll_(parent, step)); }
function oSub_(parent, step, make) {
  var f = oSubFind_(parent, step);
  if (f || !make) return f;
  var made = parent.createFolder(step.n);
  return oSubFind_(parent, step) || made; // two made at the same moment: both use the oldest; the list can lag behind a new folder
}
function oPdfDir_(base, path, make) {
  var f = base;
  for (var i = 0; i < path.length; i++) {
    var st = path[i], nx = path[i + 1];
    if (st.n === 'Active' && nx && nx.job) { // a job folder moved to Projects > Archive > <year> (G2) stays there
      var act = oSubFind_(f, st), g = act ? oSubFind_(act, nx) : null, arc = g ? null : oSubFind_(f, { n: 'Archive' });
      if (arc && !g) g = oOldest_(oIt_(arc.getFolders()).filter(oAlive_).map(function (yr) { return oSubFind_(yr, nx); }).filter(function (x) { return x; }));
      if (g) { f = g; i++; continue; }
    }
    f = oSub_(f, st, make);
    if (!f) return null;
  }
  return f;
}
// B23b (user 1 Dec 21:11 "all pdfs in a subfolder by year"): the reports too -> PDF > <report> > <year> (the month's year for
// expenses / VAT books, else this year). Challans stay in their job folder (17 Nov decision).
var OPDF_RPT_ = { Track: 'Track record', Recv: 'Receivables', Exp: 'Expenses', Vat: 'VAT books', Fa: 'Fixed assets' };
function oPdfRptPath_(what, now) {
  if (typeof what !== 'string' || !oHas_(OPDF_RPT_, what)) return null;
  var m = what === 'Exp' ? OB17_OPT_ : what === 'Vat' ? OB18_OPT_ : null, mo = m && typeof m.month === 'string' ? m.month : '';
  var y = /^20\d\d-\d\d$/.test(mo) ? mo.slice(0, 4) : oDayOf_(now == null ? Date.now() : now).slice(0, 4);
  return [{ n: 'PDF' }, { n: OPDF_RPT_[what] }, { n: y }];
}
// makePdf, new folders. make0 = the original makePdf, base() = the Core Access Ops folder.
function oPdfMake_(db, what, no, o, make0, base, self) {
  var args = [db, what, no, o];
  if (!(o && o.folder) && oPdfRptPath_(what)) { // B23b: reports by year
    var rd = null; try { rd = oPdfDir_(base(), oPdfRptPath_(what), true); } catch (e) { rd = null; }
    if (!rd) return make0.apply(self, args);
    var o3 = {}; if (o && typeof o === 'object') Object.keys(o).forEach(function (q) { o3[q] = o[q]; }); o3.folder = rd;
    return make0.call(self, db, what, no, o3);
  }
  if ((o && o.folder) || typeof what !== 'string' || !oHas_(OPDF_, what)) return make0.apply(self, args);
  var dir = null;
  try { var p = oPdfPath_(db, what, no); dir = p ? oPdfDir_(base(), p, true) : null; } catch (e) { try { Logger.log('PDF folder: ' + e.message); } catch (x) { /* no logger */ } dir = null; }
  if (!dir) return make0.apply(self, args);
  var o2 = {}; if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { o2[k] = o[k]; });
  o2.folder = dir;
  var r = make0.call(self, db, what, no, o2);
  try { oPdfOldBin_(base(), what, r && r.file, dir, [oPdfIdOf_(r && r.url), oPdfIdOf_(r && r.doc)]); } catch (e) { /* the new PDF is made; an old copy may stay */ }
  return r;
}
// A remade document: the same-named PDF + Doc made before the change (PDF > <type>, PDF > <type> > Editable) go to the bin.
function oPdfOldBin_(root, what, file, dir, mine) { // mine = ids of the PDF + Doc just made: never binned
  if (typeof file !== 'string' || !/\.pdf$/i.test(file)) return;
  var keep = (mine || []).filter(function (x) { return x; }), ok = function (f) { return oAlive_(f) && keep.indexOf(f.getId()) < 0; };
  var pdf = oSubFind_(root, { n: 'PDF' }), old = pdf ? oSubFind_(pdf, { n: OPDF_[what][3] }) : null;
  if (!old || old.getId() === dir.getId()) return;
  var ed = oSubFind_(old, { n: 'Editable' }), doc = file.replace(/\.pdf$/i, '');
  oIt_(old.getFiles()).forEach(function (f) { if (ok(f) && f.getName() === file) oBin_(f); });
  if (ed) oIt_(ed.getFiles()).forEach(function (f) { if (ok(f) && f.getName() === doc) oBin_(f); });
}
// CR run 9: while a PDF is made whose link is written only afterwards (office app: oQPdfMake_; sheet panel: oPeCheck_), the old same-named
// copies (makePdf's trashSame_, oPdfOldBin_) are only listed in OPDF_BIN_; oBinNow_ bins them once the new link is in. Refused -> they stay.
var OPDF_BIN_ = null;
function oBin_(f) { if (OPDF_BIN_) OPDF_BIN_.push(f); else f.setTrashed(true); }
function oBinNow_(a, keep) { (Array.isArray(a) ? a : []).forEach(function (f) { try { if ((keep || []).indexOf(f.getId()) < 0 && oAlive_(f)) f.setTrashed(true); } catch (e) { /* an old copy may stay */ } }); }
function oPdfIds_(r) { return [r && r.url, r && r.doc].map(function (u) { return oPdfIdOf_(u); }).filter(function (x) { return x; }); }
if (typeof trashSame_ === 'function' && !trashSame_.officeBin_) {
  var OF_trashSame0_ = trashSame_;
  trashSame_ = function (folder, name, keep) { if (!OPDF_BIN_) return OF_trashSame0_.apply(this, arguments); var it = folder.getFilesByName(name); while (it.hasNext()) { var f = it.next(); if (!keep || keep.indexOf(f.getId()) < 0) OPDF_BIN_.push(f); } }; // CR M8 run 2: keep = the new copy's ids
  trashSame_.officeBin_ = OF_trashSame0_;
}
if (typeof makePdf === 'function' && !makePdf.officePdf_) {
  var OF_makePdf0_ = makePdf;
  makePdf = function (db, what, no, o) { return oPdfMake_(db, what, no, o, OF_makePdf0_, function () { return opsFolder_(db); }, this); };
  makePdf.officePdf_ = OF_makePdf0_;
}
// ---- one-time move. drive = {base: Core Access Ops folder, file: id -> file}. apply false = plan only, nothing changes.
function oPdfIdOf_(url) { var m = String(url || '').match(/\/d\/([\w-]{20,})/) || String(url || '').match(/[?&]id=([\w-]{20,})/); return m ? m[1] : ''; }

// PDF in Drive (user 1 Dec): every PDF lives in Drive; the PDF / Print buttons open the Drive copy (nothing downloaded).
// This says where it is: the folder path under the Core Access Ops folder ('' = not a file of ours / not found).
function officePdfWhere(token, url) {
  officeGate_(token, null);
  var id = oPdfIdOf_(url); if (!id) return { path: '' };
  var db = oEnv_().db(); if (!db) return { path: '' };
  var root = String(S(db, 'DriveFolderID', '') || ''); if (!root) return { path: '' };
  try {
    var f = DriveApp.getFileById(id), it = f.getParents(), out = [];
    for (var i = 0; i < 10 && it.hasNext(); i++) { var p = it.next(); if (p.getId() === root) return { path: out.reverse().join(' › '), file: f.getName() }; out.push(p.getName()); it = p.getParents(); }
  } catch (e) { /* not ours / no access */ }
  return { path: '' };
}
function oPdfMove_(db, drive, apply, now) {
  var out = { moves: [], left: [], links: { ok: 0, bad: [] }, apply: !!apply };
  var pdf = oSubFind_(drive.base, { n: 'PDF' });
  if (!pdf) { out.left.push('No PDF folder'); return out; }
  var made = {}; // path text -> folder (apply) so each new folder is looked up once
  var dirFor = function (path) { var t = oPathText_(path); if (!(t in made)) made[t] = apply ? oPdfDir_(drive.base, path, true) : oPdfDir_(drive.base, path, false); return made[t]; };
  var expect = {}; // file id -> folder path text (for the link check)
  Object.keys(OPDF_).forEach(function (what) {
    var m = OPDF_[what], old = oSubFind_(pdf, { n: m[3] }); if (!old) return;
    var ed = oSubFind_(old, { n: 'Editable' });
    var recs = db.hasTab(m[0]) ? db.rows(m[0]).filter(function (r) { return !blank(r[m[1]]); }).map(function (r) { return { no: r[m[1]], pre: fileName_(r[m[1]]) }; })
      .sort(function (a, b) { return b.pre.length - a.pre.length; }) : [];
    var plan = function (f, isDoc) {
      var base = f.getName().replace(/\.pdf$/i, ''), r = recs.filter(function (x) { return base === x.pre || base.indexOf(x.pre + ' ') === 0; })[0], path = null;
      if (r) path = oPdfPath_(db, what, r.no, now);
      else if (what !== 'Challan') { var y = base.match(/^[A-Za-z]+-[A-Za-z]+-(20\d\d)-/); if (y) path = [{ n: 'PDF' }, { n: m[3] }, { n: y[1] }]; }
      if (!path) { out.left.push(m[3] + (isDoc ? ' \u203a Editable' : '') + ' \u203a ' + f.getName() + ' (no record found)'); return; }
      var full = isDoc ? path.concat([{ n: 'Editable' }]) : path, to = oPathText_(full), dest = apply ? dirFor(full) : oPdfDir_(drive.base, full, false);
      if (dest && oIt_(dest.getFiles()).some(function (x) { return oAlive_(x) && x.getName() === f.getName() && x.getId() !== f.getId(); })) {
        out.left.push(m[3] + (isDoc ? ' \u203a Editable' : '') + ' \u203a ' + f.getName() + ' (a newer copy is already in ' + to + ')'); return; }
      if (apply) f.moveTo(dest);
      if (!isDoc) expect[f.getId()] = { to: to, id: dest ? dest.getId() : '' };
      out.moves.push((isDoc ? 'Doc ' : 'PDF ') + f.getName() + '  ->  ' + to);
    };
    var safe = function (f, isDoc) { try { plan(f, isDoc); } catch (e) { out.left.push(m[3] + ' \u203a ' + f.getName() + ' (not moved: ' + String(e && e.message || e).slice(0, 80) + ')'); } };
    var mime = function (f) { try { return typeof f.getMimeType === 'function' ? String(f.getMimeType()) : ''; } catch (e) { return ''; } };
    oIt_(old.getFiles()).filter(oAlive_).filter(function (f) { return /\.pdf$/i.test(f.getName()); }).forEach(function (f) { safe(f, false); }); // PDFs only
    if (ed) oIt_(ed.getFiles()).filter(oAlive_).filter(function (f) { var t = mime(f); return !t || t === 'application/vnd.google-apps.document'; }).forEach(function (f) { safe(f, true); }); // Google Docs only
  }); // the emptied old folders stay (a fallback PDF may still be written there; an empty folder costs nothing)
  // links in the sheet: every PDF link still opens a file that is not in the bin (after apply: and is in its new folder)
  Object.keys(OPDF_).forEach(function (what) {
    var m = OPDF_[what]; if (!db.hasTab(m[0]) || db.headers(m[0]).indexOf('PDF') < 0) return;
    db.rows(m[0]).forEach(function (r) {
      if (blank(r.PDF)) return;
      var id = oPdfIdOf_(r.PDF), f = null, why = '';
      try { f = id ? drive.file(id) : null; } catch (e) { f = null; }
      if (!f) why = 'link does not open'; else if (!oAlive_(f)) why = 'file is in the bin';
      else if (apply && expect[id]) { var ps = oIt_(f.getParents()).map(function (x) { return x.getId(); });
        if (!expect[id].id || ps.indexOf(expect[id].id) < 0) why = 'not in ' + expect[id].to; }
      if (why) out.links.bad.push(String(r[m[1]]) + ': ' + why); else out.links.ok++;
    });
  });
  return out;
}
function oPdfMoveRun_(apply) {
  var db = oEnv_().db(); // no script lock: a long Drive job must not hold up sign-ins and the sweep
  return (function () {
    var r = oPdfMove_(db, { base: opsFolder_(db), file: function (id) { return DriveApp.getFileById(id); } }, apply);
    var txt = (apply ? 'PDF folders: moved ' : 'PDF folders, plan only (nothing changed): ') + r.moves.length + ' file(s)\n' + r.moves.join('\n') +
      (r.left.length ? '\nLeft where they are: ' + r.left.length + '\n' + r.left.join('\n') : '') +       '\nSheet PDF links OK: ' + r.links.ok + (r.links.bad.length ? '\nLinks to check: ' + r.links.bad.length + '\n' + r.links.bad.join('\n') : '');
    if (apply) log_(db, 'PDF folders', '', r.moves.length + ' moved · ' + r.left.length + ' left · links OK ' + r.links.ok + (r.links.bad.length ? ' · ' + r.links.bad.length + ' to check' : ''));
    Logger.log(txt);
    return r;
  })();
}
// Editor: first officePdfMoveDry (the list), then officePdfMoveApply. Both safe to repeat.
function officePdfMoveDry() { return oPdfMoveRun_(false); }
function officePdfMoveApply() { return oPdfMoveRun_(true); }
// Editor: live check without touching a real record: one TEST quote PDF from the self-test data (in memory, real
// Settings) is made in its new folder (Quotes > <year>), checked, then both files go to the bin.
function officePdfFolderCheck() {
  var sdb = oEnv_().db(), db = pdfTestDb_();
  db.t.Settings = sdb.rows('Settings').map(function (r) { return Object.assign({}, r); });
  var q = find(db.rows('Quotes'), 'QuoteNo', 'CAE/Q/2026/001'), c = find(db.rows('Customers'), 'CustID', q.CustID);
  c.Name = 'TEST – folder check'; q.QuoteNo = 'CAE/Q/2026/T01'; db.rows('QuoteLines').forEach(function (l) { if (l.QuoteNo === 'CAE/Q/2026/001') l.QuoteNo = 'CAE/Q/2026/T01'; });
  var r = makePdf(db, 'Quote', 'CAE/Q/2026/T01', { noLink: true, noLog: true }), ids = [oPdfIdOf_(r.url), r.doc ? oPdfIdOf_(r.doc) : ''], txt = 'NOT OK', ok = false;
  try {
    var pdf = DriveApp.getFileById(ids[0]), par = oIt_(pdf.getParents())[0], gp = oIt_(par.getParents())[0];
    var doc = ids[1] ? DriveApp.getFileById(ids[1]) : null, dpar = doc ? oIt_(doc.getParents())[0] : null;
    ok = par.getName() === oPdfYear_('CAE/Q/2026/T01') && gp.getName() === 'Quotes' && (!doc || (dpar.getName() === 'Editable' && oIt_(dpar.getParents())[0].getId() === par.getId()));
    txt = (ok ? 'OK' : 'NOT OK') + ': ' + r.file + ' in ' + gp.getName() + ' \u203a ' + par.getName() + (doc ? '; Doc in ' + par.getName() + ' \u203a ' + dpar.getName() : '');
  } finally { ids.forEach(function (id) { if (id) try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* already gone */ } }); }
  Logger.log(txt + ' (both TEST files are in the bin now)');
  return ok;
}
function menuOfficePdfDry() { var r = officePdfMoveDry(); SpreadsheetApp.getUi().alert('PDF folders (plan, nothing changed)', r.moves.length + ' file(s) to move, ' + r.left.length + ' left, ' + r.links.ok + ' links OK' + (r.links.bad.length ? ', ' + r.links.bad.length + ' to check' : '') + '.\nFull list: Extensions › Apps Script › Executions.', SpreadsheetApp.getUi().ButtonSet.OK); }
function menuOfficePdfApply() { var ui = SpreadsheetApp.getUi(); if (ui.alert('Move the PDFs into the new folders?', 'Year folders + job folders. Links in the sheet stay the same. Safe to repeat.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  var r = officePdfMoveApply(); ui.alert('PDF folders', r.moves.length + ' moved, ' + r.left.length + ' left, ' + r.links.ok + ' links OK' + (r.links.bad.length ? ', ' + r.links.bad.length + ' to check' : '') + '.', ui.ButtonSet.OK); }

// ----------------------------------------------------------------- W3 (17 Nov): SC > Quotes (list, view, terms, PDF, email)
// Reuses QT1 (terms: Terms tab by QuoteType + per-quote QuoteTerms rows, saved by qtSave_), QF5 (quote PDF, one file per quote)
// and QF3 (email). Any SC level reads; SC Staff (L2) / Head or Director changes the terms and emails. tv = a terms
// version (hash of everything the terms view shows) -> STALE when it changed meanwhile. Clause text: {{Token}} in the sheet
// = {Token} on the page. Codes: QLOCKED (job / not Draft-Sent), QSTATE|status, TOFILL|n, STALE, NOTFOUND, BADINPUT|field, BUSY.
var OQ_NEED_ = { dept: 'SC', level: 1 }, OQ_WRITE_ = { dept: 'SC', level: 2 };
var OQ_TOK_ = { AdvancePct: 'AdvancePct', PaymentDays: 'PaymentDays', ValidityDays: 'ValidityDays', LateInterestPct: 'LateInterest', MinMonths: 'MinMonths', NoticeDays: 'NoticeDays', PartPeriodRule: 'PartPeriod',
  HourRate: 'HourRate', DayHours: 'DayHours', OTMult: 'OTMult', MobFeet: 'MobFeet', BillCycle: 'BillCycle' }; // B39: the last five = Manpower / Subcontract quotes
var OQ_LIM_ = { AdvancePct: [0, 100], PaymentDays: [1, 365], ValidityDays: [1, 365], LateInterestPct: [0, 10], MinMonths: [1, 60], NoticeDays: [0, 90], HourRate: [1, 100000], DayHours: [1, 24], OTMult: [1, 5], MobFeet: [0, 5000] };
var OQ_FIXED_ = { PeriodDays: 'Hire month (days)', BillingSchedule: 'Billing schedule', OTRate: 'Overtime rate per hour (worked out)', DayRate: 'Day rate (hourly rate × paid hours, worked out)' };
var OQ_PH_ = /\[(?!to fill in Settings\]|verify with accountant\])[^\]"]*\]/g; // as makePdf counts them (any length, newlines, empty too)
var OQ_CLOSED_ = ['Lost', 'Expired', 'Cancelled'];
var OQ_ACT_ = ''; // the office login acting now (log + UpdatedBy), else the Google user
var OQ_user0_ = user_;
user_ = function () { return OQ_ACT_ || OQ_user0_(); };
function oQNo_(v) { return typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9\/._-]{0,39}$/.test(v) ? v : ''; }
function oQRow_(db, no) { var n = oQNo_(no); var q = n ? find(db.rows('Quotes'), 'QuoteNo', n) : null; if (!q) oFail_('NOTFOUND'); return q; }
function oQDn_(v) { try { return dayNum(v); } catch (e) { return null; } }
function oQDay_(n) { return n == null ? '' : oDay_(fromDay(n)); }
function oQHash_(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h + 1; }
function oQType_(q) { return String(q.QuoteType || 'Rental'); }
function oQOv_(db, no) { return qtRows_(db, no).slice().sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); }); }
function oQJob_(db, no) { return find(db.rows('Jobs'), 'QuoteNo', no); }
function oQLocked_(db, q) { if (OB33_QOPEN_) return ''; return oQJob_(db, q.QuoteNo) ? 'JOB' : ['Draft', 'Sent'].indexOf(String(q.Status)) < 0 ? 'STATUS' : ''; }
function oQLines_(db, no) { return db.rows('QuoteLines').filter(function (l) { return String(l.QuoteNo) === String(no); }).sort(function (a, b) { return num(a.LineNo) - num(b.LineNo); }); }
function oQTv_(db, q) { // everything the terms view + email depend on (not the PDF link)
  var no = q.QuoteNo, cu = find(db.rows('Customers'), 'CustID', q.CustID) || {}, type = oQType_(q), j = oQJob_(db, no);
  var st = ['AdvancePct', 'MinHireMonths', 'PaymentDaysDefault', 'QuoteValidityDays', 'LateInterestPctMonth', 'OffHireNoticeDays', 'PartPeriodRule', 'HirePeriodDays', 'ManHourRate', 'ManDayHours', 'ManOTMult', 'ManBillCycle', 'SubMobFeet'].map(function (k) { return String(S(db, k, '')); });
  var f = ['Rev', 'Status', 'QuoteType', 'CustID', 'SiteID', 'QuoteDate', 'PreparedBy', 'AdvancePct', 'MinMonths', 'PaymentDays', 'ValidityDays', 'NoticeDays', 'LateInterestPct', 'PartPeriodRule', 'HourRate', 'DayHours', 'OTMult', 'BillCycle', 'MobFeet', 'VATPct', 'ATPct', 'AITPct'].map(function (k) { var v = q[k]; return v instanceof Date ? v.getTime() : String(v == null ? '' : v); });
  var ov = oQOv_(db, no).map(function (o) { return [o.Action, o.ClauseID, o.Section, o.ClauseNo, o.Title, o.Text, o.SortOrder].map(String).join('\u0001'); });
  var base = QT_termsFor0_(db, type).map(function (r) { return [r.ClauseID, r.Section, r.ClauseNo, r.Title, r.Text, r.SortOrder].map(String).join('\u0001'); });
  var ln = oQLines_(db, no).map(function (l) { return [l.LineNo, l.ItemCode, l.Description, l.Unit, l.Qty, l.Months, l.Billing, l.Rate, l.Optional, l.Selected].map(String).join('\u0001'); });
  return oQHash_(JSON.stringify([f, String(cu.PaymentDays == null ? '' : cu.PaymentDays), j ? String(j.JobNo) : '', st, ov, base, ln]));
}
function oQTok_(s) { return String(s == null ? '' : s).replace(/\{\{(\w{1,31})\}\}/g, '{$1}'); } // sheet -> page
function oQUntok_(s, keys) { // page -> sheet; any other { } is refused
  var bad = false, out = String(s).replace(/\{([A-Za-z]\w{0,30})\}/g, function (m, k) { if (keys.indexOf(k) < 0) { bad = true; return m; } return '{{' + k + '}}'; });
  if (bad || /[{}]/.test(out.replace(/\{\{[A-Za-z]\w{0,30}\}\}/g, ''))) return null;
  return out;
}
function oQClauseText_(v) { // one clause: 1..1000 chars, no control chars, at least one letter / digit; newlines kept as spaces
  if (typeof v !== 'string' || v.length > 4000) return '';
  var s = v.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\p{Cf}/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/[ \t]+/g, ' ').trim();
  return s.length <= 1000 && /[\p{L}\p{N}]/u.test(s) ? s : '';
}
function oQRaw_(v) { var s = oUncell_(v); return s ? "'" + s : ''; } // CR run 17: a stored cell put back as it was (text mark, no trim)
function oQCell_(v) { var s = String(v == null ? '' : v).trim(); return s ? "'" + s : ''; } // always text in the sheet (no formula, no date / number guess)
function oQFill_(s) { var m = String(s).match(OQ_PH_); return m ? m.length : 0; }
// the terms as the page shows them + what qtSave_ needs to write them back
function oQTerms_(db, q, C) { // C (list only): {base: {type: rows}, ov: {no: rows}} read once for all quotes, no tokens
  var no = q.QuoteNo, type = oQType_(q), std = qtStd_(db, q), tok = C ? {} : quoteTokens(db, q), by = {};
  var base = C ? (C.base[type] = C.base[type] || QT_termsFor0_(db, type)) : QT_termsFor0_(db, type);
  var ov = C ? (C.ov[String(no)] || []).slice().sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); }) : oQOv_(db, no);
  ov = ov.filter(function (o) { return o.Action === 'Remove' || !blank(o.Text) && String(o.Text).trim() !== ''; }); // a blank Replace / Add row = standard (QT1 refuses empty wording)
  ov.forEach(function (o) { if (o.Action !== 'Add' && !blank(o.ClauseID)) by[String(o.ClauseID)] = o; });
  var vars = qtFieldsFor_(type).map(function (f) {
    var k = f[0], cur = qtCustom_(f, q, std), lim = OQ_LIM_[k];
    var pk = !!qtOpts_(f), v = { k: OQ_TOK_[k], field: k, label: f[1], unit: pk ? '' : f[2].trim(), kind: pk ? 'pick' : 'num', std: qtShow_(f, std[k][0]),
      from: /^customer/.test(std[k][1]) ? 'Customer' : 'Company settings', value: cur === '' ? null : cur, tok: String(tok[OQ_TOK_[k]] == null ? '' : tok[OQ_TOK_[k]]) };
    if (v.kind === 'pick') v.opts = qtOpts_(f).slice(); else { v.min = lim[0]; v.max = lim[1]; }
    return v;
  });
  var keys = vars.map(function (v) { return v.k; }), seen = {};
  Object.keys(tok).forEach(function (k) { if (keys.indexOf(k) < 0 && /^[A-Za-z]\w{0,30}$/.test(k)) { vars.push({ k: k, label: OQ_FIXED_[k] || k, unit: '', kind: 'fixed', std: '', from: 'Company settings', value: null, tok: String(tok[k]) }); keys.push(k); } });
  if (!C) base.concat(ov).forEach(function (r) { String(r.Text || '').replace(/\{\{([A-Za-z]\w{0,30})\}\}/g, function (m, k) { // a token the PDF does not know stays as it is
    if (keys.indexOf(k) < 0) { vars.push({ k: k, label: k, unit: '', kind: 'fixed', std: '', from: 'Company settings', value: null, tok: m }); keys.push(k); } return m; }); });
  var secs = [], sOf = {}, special = qtSections_(base, []).special;
  base.forEach(function (r) {
    var s = String(r.Section);
    if (!seen[s]) { seen[s] = 1; sOf[s] = secs.length; secs.push({ no: s, t: String(r.SectionTitle || ''), cl: [] }); }
    var o = by[String(r.ClauseID)], st = !o ? 'std' : o.Action === 'Remove' ? 'removed' : 'changed';
    secs[sOf[s]].cl.push({ id: String(r.ClauseID), no: String(r.ClauseNo), title: String(r.Title || ''), text: oQTok_(st === 'changed' ? o.Text : r.Text), std: oQTok_(r.Text), st: st });
  });
  var nBase = secs.length, added = ov.filter(function (o) { return o.Action === 'Add'; });
  added.forEach(function (o, i) {
    var s = seen[String(o.Section)] ? String(o.Section) : special;
    if (sOf[s] == null) { sOf[s] = secs.length; secs.push({ no: s, t: QT_SPECIAL_, cl: [], special: true }); }
    secs[sOf[s]].cl.push({ id: 'A' + i, no: String(o.ClauseNo), title: String(o.Title || ''), text: oQTok_(o.Text), std: '', st: 'added' });
  });
  var fill = 0, changed = ov.length;
  vars.forEach(function (v) { if (v.kind !== 'fixed' && v.value !== null) changed++; });
  secs.forEach(function (s) { s.cl.forEach(function (c) { if (c.st !== 'removed') fill += oQFill_(c.text); }); });
  return { view: { set: type, vars: vars, secs: secs }, fill: fill, changed: changed, keys: keys, nBase: nBase, base: base, by: by, added: added, special: special, std: std, ov: ov };
}
// PDF version = hash of the quote PDF spec (everything printed: lines, terms, customer, site, company, footer) + [ ] left in it
function oQPdfVer_(db, no) {
  var sp = PDF_SPECS.Quote(db, no), j = JSON.stringify({ b: sp.blocks, c: sp.docCtl || '', f: sp.file || '' });
  var left = (JSON.stringify(sp.blocks).match(/\[[^\]"]*\]/g) || []).filter(function (x) { return !/^\[(to fill in Settings|verify with accountant)\]$/.test(x); }).length;
  return { v: oQHash_(j), left: left };
}
function oQFid_(u) { var m = String(u || '').match(/\/d\/([\w-]{6,})/) || String(u || '').match(/[?&]id=([\w-]{6,})/); return m ? m[1] : String(u || ''); }
// the stored PDF is current unless it was made here (OQP:<no> = {v, f}) and the quote changed since. A PDF made elsewhere
// (sheet panel: QF5 remakes it on every save) is trusted.
function oQPdfFresh_(env, q, ver, okNi) { // okNi: a PDF made without the images (export fallback) counts as current
  if (blank(q.PDF)) return '';
  var p = env.get('OQP:' + q.QuoteNo), fid = oQFid_(q.PDF);
  if (!p || p.f !== fid) { var pn = env.get('OQPN:' + q.QuoteNo); if (pn && pn.f === fid) p = pn; } // CR run 13: an office PDF whose link write threw yet went in
  if (!p || p.f !== fid) return String(q.PDF);
  if (p.v !== ver) return '';
  return p.ni && !okNi && env.now() - (+p.at || 0) > 600000 * Math.pow(2, Math.min(+p.k || 0, 7)) ? '' : String(q.PDF); // CR4: tried again with images after 10 min, 20, 40 ... (max ~21 h)
}
// CR7: an edit here makes a PDF from elsewhere (panel, no OQP record) out of date: the next Open / Save & make PDF makes a new one
var OQ_SENT_ = false; // CR15: set once Gmail has taken the message (QF3 send)
if (typeof qf3Mail_ === 'function' && !qf3Mail_.officeMk_) {
  var OQ_mail0_ = qf3Mail_;
  qf3Mail_ = function () {
    var m = OQ_mail0_.apply(this, arguments); if (!m || typeof m.send !== 'function') return m;
    var w = Object.create(m); w.send = function () { var r = m.send.apply(m, arguments); OQ_SENT_ = true; return r; }; return w;
  };
  qf3Mail_.officeMk_ = OQ_mail0_;
}
function oQPdfStale_(env, db, no, nb) { // nb: the caller counted the change already (oPeBump_). true = it has a PDF (marked old)
  if (!nb) oPeBump_(env, [no]);
  var q = find(db.rows('Quotes'), 'QuoteNo', no), u = oPdfNow_(db, 'Quotes', q); if (!u) return false; // the cell as it is now (CR run 3)
  var p = env.get('OQP:' + no); if (!p || p.f !== oQFid_(u)) env.put('OQP:' + no, { v: 0, f: oQFid_(u) });
  return true;
}
// CR10: a Sent quote whose edited lines were saved but whose Rev +1 / Draft was not written: completed on the next action
// CR15: an email that went out while its recording failed (OQES nr) is recorded here: Sent + SentAt + Log.
function oQRevFix_(env, db, no) {
  var k = 'OQRV:' + no, p = env.get(k), rk = 'OQES:' + no, rc = env.get(rk), q = (p || rc) ? find(db.rows('Quotes'), 'QuoteNo', no) : null;
  if (p) {
    if (q && String(q.Status) === 'Sent' && num(q.Rev) < num(p.rev) && env.now() - (+p.at || 0) < 864e5) {
      oPeBump_(env, [no]); uiPutRow_(db, 'Quotes', q, { Rev: num(p.rev), Status: 'Draft' }); oQPdfStale_(env, db, no, true); // CR run 4: counted before the write
      try { log_(db, 'Quote revised', no, 'Rev ' + num(p.rev) + ' (edited in the web app; completed)'); } catch (e) { /* log only */ }
    }
    env.del(k);
  }
  if (rc && rc.nr && !rc.done) {
    if (q && (blank(q.Status) || String(q.Status) === 'Draft')) {
      var pt = { Status: 'Sent' }; if (db.headers('Quotes').indexOf('SentAt') >= 0) pt.SentAt = new Date(+rc.at || env.now());
      uiPutRow_(db, 'Quotes', q, pt);
      try { log_(db, 'Quote emailed', no, 'recorded later (the send went out, its recording had failed)' + (rc.by ? ' · ' + rc.by : '')); } catch (e) { /* log only */ }
    }
    rc.done = 1; env.put(rk, rc);
  }
  if (rc && env.now() - (+rc.at || 0) > 600000 && (!rc.nr || rc.done)) env.del(rk); // receipts are kept 10 min only
}
function oQView_(db, env, q, L) {
  var a = oAcc_(L), M = oCanSeeMoney_(a), no = q.QuoteNo, cu = find(db.rows('Customers'), 'CustID', q.CustID) || {}, site = blank(q.SiteID) ? null : find(db.rows('Sites'), 'SiteID', q.SiteID);
  var T = oQTerms_(db, q), tv = oQTv_(db, q), job = oQJob_(db, no), items = {}, t = M ? quoteTotals(db, no) : null, pv = oQPdfVer_(db, no);
  db.rows('Items').forEach(function (i) { items[String(i.ItemCode)] = i; });
  var stf = blank(q.PreparedBy) ? null : find(db.rows('Staff'), 'StaffID', q.PreparedBy), d0 = oQDn_(q.QuoteDate);
  var vd = qtHas_(q, 'ValidityDays') ? num(q.ValidityDays) : num(S(db, 'QuoteValidityDays', 30));
  var lines = oQLines_(db, no).map(function (l, i) {
    var it = items[String(l.ItemCode)] || {}, dim = typeof qfDimTxt_ === 'function' ? qfDimTxt_(l) : '';
    var o = { n: num(l.LineNo) || i + 1, desc: String(l.Description || it.Name || ''), size: oQeSizeOf_(l, items), unit: String(l.Unit || ''), qty: num(l.Qty),
      months: blank(l.Months) ? '' : num(l.Months), billing: String(l.Billing || ''), optional: l.Optional === 'Yes', selected: l.Selected === 'Yes' };
    if (oIPicOf_(db, items[String(l.ItemCode)])) { o.code = String(l.ItemCode); o.pic = true; } // B2: the line's item photo (officeItemThumbs)
    if (M) { o.rate = num(l.Rate); o.amount = lineAmt(l); }
    return o;
  });
  return {
    no: no, rev: num(q.Rev), date: oQDay_(d0), type: oQType_(q), status: String(q.Status || 'Draft'),
    cust: String(cu.Name || q.CustID || ''), contact: String(q.Attention || cu.ContactPerson || ''), phone: String(cu.Phone || ''), email: String(cu.Email || ''),
    project: site && !blank(site.Project) ? String(site.Project) : String(q.Subject || ''), site: site ? String(site.Address || '') : '', subject: String(q.Subject || ''), sc: oB9Sc_(q),
    job: job ? String(job.JobNo) : '', ct: !!(job && oCtLive_(job)), preparedBy: stf ? String(stf.Name || '') : String(q.PreparedBy || ''), valid: d0 == null ? '' : oQDay_(d0 + vd),
    pdf: oQPdfFresh_(env, q, pv.v, true) || (oQLocked_(db, q) ? String(q.PDF || '') : ''), myEmail: String(L.email), tv: tv, money: M, can: oQCan_(a), locked: oQLocked_(db, q), lines: lines,
    tot: t ? { sub: t.subtotal, vatPct: r2(num(t.vatPct) * 100), vat: t.vat, incl: !!t.incl, cash: cashOk_(q), atPct: r2(num(t.atPct) * 100), at: t.at || 0, aitPct: r2(num(t.aitPct) * 100), ait: t.ait || 0,
      total: t.total, advPct: r2(num(t.advancePct) * 100), advance: t.advance, words: typeof qf4Words_ === 'function' ? qf4Words_(t.total) : takaWords(t.total) } : null,
    terms: T.view, fill: T.fill, changed: T.changed, sug: (function () { try { return oB22Sug_(db, q, T); } catch (e) { return {}; } })() // B22
  };
}
function oQCan_(a) { return oIsDir_(a) || (a.SC || 0) >= 2; }
function officeQuoteList(token) {
  var L = officeGate_(token, OQ_NEED_), a = oAcc_(L), M = oCanSeeMoney_(a), env = oEnv_(), db = env.db();
  if (!db) oFail_('BUSY');
  var cus = {}, sites = {}, jobs = {};
  db.rows('Customers').forEach(function (c) { cus[String(c.CustID)] = c; });
  db.rows('Sites').forEach(function (s) { sites[String(s.SiteID)] = s; });
  db.rows('Jobs').forEach(function (j) { if (!blank(j.QuoteNo) && !jobs[String(j.QuoteNo)]) jobs[String(j.QuoteNo)] = String(j.JobNo); });
  var C = { base: {}, ov: {} };
  if (db.hasTab('QuoteTerms')) db.rows('QuoteTerms').forEach(function (o) { var k = String(o.QuoteNo); (C.ov[k] = C.ov[k] || []).push(o); });
  var rows = db.rows('Quotes').filter(function (q) { return oQNo_(String(q.QuoteNo)); }).map(function (q) {
    var no = String(q.QuoteNo), s = blank(q.SiteID) ? null : sites[String(q.SiteID)], d0 = oQDn_(q.QuoteDate), T = null;
    try { T = oQTerms_(db, q, C); } catch (e) { T = { fill: 0, changed: 0 }; }
    var vd = qtHas_(q, 'ValidityDays') ? num(q.ValidityDays) : num(S(db, 'QuoteValidityDays', 30)), o = {
      no: no, rev: num(q.Rev), date: oQDay_(d0), type: oQType_(q), status: String(q.Status || 'Draft'),
      cust: String((cus[String(q.CustID)] || {}).Name || q.CustID || ''), project: s && !blank(s.Project) ? String(s.Project) : String(q.Subject || ''),
      valid: d0 == null ? '' : oQDay_(d0 + vd), job: jobs[no] || '', pdf: !blank(q.PDF), fill: T.fill, changed: T.changed, sc: oB9Sc_(q) };
    if (M) { try { o.total = typeof q.Total === 'number' && isFinite(q.Total) ? q.Total : quoteTotals(db, no).total; } catch (e) { o.total = null; } } // Total = sheet formula
    return o;
  });
  return { can: oQCan_(a), money: M, rows: rows };
}
function officeQuoteGet(token, no) {
  var L = officeGate_(token, OQ_NEED_), env = oEnv_(), db = env.db();
  if (!db) oFail_('BUSY');
  return oQView_(db, env, oQRow_(db, no), L);
}
// write: gate before (strangers / viewers never wait) and again inside the lock; the sheet is read fresh inside the lock
function oQW_(token, fn) {
  var env = oEnv_(), pre = officeGate_(token, OQ_NEED_);
  if (!oQCan_(oAcc_(pre))) oFail_('NOACCESS');
  return env.lock(function () {
    var L = officeGate_(token, OQ_NEED_);
    if (!oQCan_(oAcc_(L))) oFail_('NOACCESS');
    var db = env.db(); if (!db) oFail_('BUSY');
    var prev = OQ_ACT_; OQ_ACT_ = 'office:' + L.email;
    try { return fn(env, db, L); } finally { OQ_ACT_ = prev; }
  });
}
// op = {k:'var', key, value|null} | {k:'clause', id, text | reset | remove | back} | {k:'add', sec (index, -1 = special), text} | {k:'resetAll'}
function officeQuoteTerm(token, no, tv, op) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) {
    var q = oQRow_(db, no); oQRevFix_(env, db, q.QuoteNo); q = oQRow_(db, no);
    if (oQLocked_(db, q)) oFail_('QLOCKED');
    if (typeof tv !== 'number' || tv !== oQTv_(db, q)) oFail_('STALE');
    var pb = oUncell_(q.PreparedBy).trim(); // D2: the preparer signs the PDF -> only they (or a Director) change the terms
    if (pb && !oIsDir_(oAcc_(L)) && pb !== String(L.staff || '')) oFail_('QPREP');
    if (!op || typeof op !== 'object' || Array.isArray(op)) oFail_('BADINPUT|change');
    return oQTermApply_(env, db, q, no, oB22Ops_(db, q, op), L);
  });
}
// one or more term changes in one write (B22: Fill all / auto-fill = many clause changes, one save)
function oQTermApply_(env, db, q, no, ops, L, noView) {
  {
    var T = oQTerms_(db, q), type = oQType_(q), fields = qtFieldsFor_(type), set = {}, cls = [], add = [];
    fields.forEach(function (f) { set[f[0]] = qtCustom_(f, q, T.std); });
    // qtSave_ writes every row of the quote again: texts read back from the sheet get their text mark again (no formula ever)
    T.base.forEach(function (r) { var o = T.by[String(r.ClauseID)]; if (o) cls.push(o.Action === 'Remove' ? { id: String(r.ClauseID), mode: 'remove' } : { id: String(r.ClauseID), mode: 'edit', text: oQCell_(o.Text) }); });
    T.ov.filter(function (o) { return o.Action === 'Add'; }).forEach(function (o) { add.push({ section: String(o.Section), title: oQCell_(o.Title), text: oQCell_(o.Text) }); });
    var stdOf = function (id) { var r = T.base.filter(function (x) { return String(x.ClauseID) === id; })[0]; return r ? String(r.Text).trim() : null; };
    var txt = function (s) { var c = oQClauseText_(s); if (!c) oFail_('BADINPUT|wording'); var u = oQUntok_(c, T.keys); if (u === null) oFail_('BADINPUT|wording'); return u; };
    var mine = function (id) { for (var i = 0; i < cls.length; i++) if (cls[i].id === id) return i; return -1; };
    ops.forEach(function (op) {
    var cid = function () { var id = typeof op.id === 'string' ? op.id : ''; if (/^A\d{1,3}$/.test(id) && +id.slice(1) < add.length) return { added: +id.slice(1) };
      if (id && T.base.some(function (r) { return String(r.ClauseID) === id; })) return { base: id }; oFail_('NOTFOUND'); };
    if (op.k === 'var') {
      var f = fields.filter(function (x) { return OQ_TOK_[x[0]] === op.key; })[0]; if (!f) oFail_('BADINPUT|field');
      if (op.value === null) set[f[0]] = '';
      else if (qtOpts_(f)) { if (qtOpts_(f).indexOf(op.value) < 0) oFail_('BADINPUT|' + f[1]); set[f[0]] = op.value; }
      else { var lim = OQ_LIM_[f[0]], n = op.value; if (typeof n !== 'number' || !isFinite(n) || n < lim[0] || n > lim[1] || (f[3] === 'int' && n !== Math.floor(n)) || Math.abs(Math.round(n * 100) - n * 100) > 1e-6) oFail_('BADINPUT|' + f[1]); set[f[0]] = String(n); }
    } else if (op.k === 'clause') {
      var w = cid(), i = w.base ? mine(w.base) : -1, cur = w.base ? (i < 0 ? 'std' : cls[i].mode) : 'added';
      if (op.reset === true) { if (w.added != null) oFail_('BADINPUT|clause'); if (i >= 0) cls.splice(i, 1); }
      else if (op.remove === true) { if (w.added != null) add.splice(w.added, 1); else if (i >= 0) cls[i] = { id: w.base, mode: 'remove' }; else cls.push({ id: w.base, mode: 'remove' }); }
      else if (op.back === true) { if (cur !== 'remove') oFail_('BADINPUT|clause'); cls.splice(i, 1); }
      else { if (cur === 'remove') oFail_('BADINPUT|clause'); var t2 = txt(op.text);
        if (w.added != null) add[w.added].text = oQCell_(t2);
        else if (t2 === stdOf(w.base)) { if (i >= 0) cls.splice(i, 1); } // same as the standard = standard
        else if (i >= 0) cls[i].text = oQCell_(t2); else cls.push({ id: w.base, mode: 'edit', text: oQCell_(t2) }); }
    } else if (op.k === 'add') {
      if (add.length >= 40) oFail_('BADINPUT|clause');
      var si = op.sec, sec = si === -1 ? T.special : (typeof si === 'number' && si >= 0 && si === Math.floor(si) && si < T.view.secs.length ? T.view.secs[si].no : null);
      if (sec === null) oFail_('BADINPUT|section');
      add.push({ section: sec, title: '', text: oQCell_(txt(op.text)) });
    } else if (op.k === 'resetAll') { Object.keys(set).forEach(function (k) { set[k] = ''; }); cls = []; add = []; }
    else oFail_('BADINPUT|change');
    });
    // qtSave_ deletes this quote's QuoteTerms rows and writes them again: if the sheet fails in between, the old rows go back
    var raw = qtRows_(db, q.QuoteNo), keep = raw.map(function (o) { /* CR run 16: all stored rows (T.ov leaves out blank ones) */ var x = {}; QT_HEAD_.forEach(function (k) { x[k] = o[k]; }); x.Title = oQRaw_(o.Title); x.Text = oQRaw_(o.Text); return x; });
    var hd = db.headers('Quotes'), h0 = {}; // CR16: qtSave_ writes the quote row first; on a failure it goes back too
    qtFieldsFor_(oQType_(q)).forEach(function (f) { if (hd.indexOf(f[0]) >= 0) h0[f[0]] = q[f[0]] == null ? '' : q[f[0]]; });
    oPeBump_(env, [String(q.QuoteNo)]); // CR run 4: counted before qtSave_ writes (a sheet-panel PDF made meanwhile does not keep its link)
    try { qtSave_(db, { quoteNo: q.QuoteNo, settings: set, clauses: cls, added: add }); }
    catch (e) {
      try { var d2 = env.db() || db; uiPutRow_(d2, 'Quotes', oQRow_(d2, q.QuoteNo), h0); } catch (e1) { /* the error below says try again */ }
      try { var d3 = env.db() || db, left = qtRows_(d3, q.QuoteNo); if (oQtSig_(left) !== oQtSig_(raw)) { uiDelRows_(d3, 'QuoteTerms', left); if (keep.length) d3.insert('QuoteTerms', keep); } } catch (e2) { /* the error below says try again */ } // CR run 15: also a part delete / part write
      oFail_('BUSY');
    }
    oQPdfStale_(env, env.db() || db, q.QuoteNo, true);
    if (noView) return null; // B22: auto-fill inside a save (the save sends the view)
    var fresh = env.db() || db; // the sheet as it is now (a row cache can still hold the text marks)
    return oQView_(fresh, env, oQRow_(fresh, no), L);
  }
}
// PDF: the stored one while it is current; a locked quote (job, Accepted / Lost ...) never gets a new one; only SC Staff+ make one.
// Made outside the script lock (a PDF takes ~10 s); one make per quote at a time (BUSY, flag set under the lock).
function oQPdfMake_(env, db, q) { // -> {url, made}
  var key = 'OQPB:' + q.QuoteNo, tok = env.rand().slice(0, 24), hold = {}; // CR12: a lease in Script Properties with an owner token
  try { // CR run 9: the lease is taken inside the try: a failure after it went in (the flush when the lock is let go) lets it go again (owner token checked)
    var d0 = db; // CR run 10: read again once the lease is held (an edit saved after the click is in the render and its fingerprint: no needless BUSY)
    env.lock(function () { var l = env.get(key); if (l && +l.u > env.now()) oFail_('BUSY'); d0 = env.db() || db; oQRevFix_(env, d0, q.QuoteNo); // CR run 8: the revision fix before the lease: a failing fix leaves no lease (no BUSY for 6 min)
      var q1 = find(d0.rows('Quotes'), 'QuoteNo', q.QuoteNo); if (q1 && oQLocked_(d0, q1)) { if (blank(q1.PDF)) oFail_('PDFLOCK'); /* CR run 15: locked with no PDF: none made */ hold.keep = String(q1.PDF); return; } // CR run 14: locked since the click: its PDF stays
      env.put(key, { t: tok, u: env.now() + 360000 }); });
    if (hold.keep) return { url: hold.keep, made: false };
    var v = oQPdfVer_(d0, q.QuoteNo).v, st = QF5_STUB_ || {}, r; OSG_FELL_ = false; // CR8: the fingerprint of the spec this PDF is made from
    try { r = qf5Pdf_(d0, q.QuoteNo, { drive: st.drive, make: function (d, w, n) { var k0 = OPDF_BIN_, bin = OPDF_BIN_ = [], r0; try { r0 = (st.make || makePdf)(d, w, n, { noLink: true }); } finally { OPDF_BIN_ = k0; } oQPdfLinkIf_(env, d, n, r0, v, bin, hold); return r0; } }); }
    catch (e) { if (hold.keep) return { url: hold.keep, made: false }; throw e; } // CR run 14: locked during the render (oQPdfLinkIf_: new files binned, BUSY): qf5Pdf_ binned nothing
    var f = oQFid_(r.url); // CR run 15: the record becomes final holding the script lock, only while it is as this run's publication
    // left it (an out-of-date mark or another office PDF since keeps its own; records are per file, so a newer panel link is not affected)
    if (hold.pub != null) try { oScrLock_(function () { var pn = env.get('OQPN:' + q.QuoteNo);
      if (pn && pn.f === f && JSON.stringify(env.get('OQP:' + q.QuoteNo) || null) === hold.pub) { env.put('OQP:' + q.QuoteNo, oQPdfRec_(env, q.QuoteNo, v, f)); env.del('OQPN:' + q.QuoteNo); } }); } catch (e) { /* the pending record stands for this file (oQPdfFresh_) */ }
    return { url: String(r.url), made: true };
  } finally {
    OSG_FELL_ = false;
    var rel = function () { var l = env.get(key); if (l && l.t === tok) env.del(key); };
    try { env.lock(rel); } catch (e) { try { rel(); } catch (e2) { /* the lease runs out by itself */ } }
  }
}
// CR run 8: the link goes in only if the quote still prints as this PDF was made (read again from the sheet, holding the script lock: a save
// during the ~10 s render found no new link to mark old). Otherwise no link, the new file to the bin, BUSY (try again: made from the new data).
// CR run 9: the row is found again in that fresh read (rows can move during the render); bin = the old same-named copies makePdf listed
// (OPDF_BIN_): they go to the bin only once the new link is in, so a refused PDF leaves the cell's link still opening.
function oQtSig_(a) { return a.map(function (o) { return JSON.stringify(['ClauseID', 'Action', 'Section', 'ClauseNo', 'Title', 'Text', 'SortOrder'].map(function (k) { return oUncell_(o[k]); })); }).sort().join('\n'); } // CR run 15: a quote's override rows, order-free
function oQPdfRec_(env, no, v, f) { var p0 = env.get('OQP:' + no), k = p0 && p0.ni ? (+p0.k || 0) + 1 : 0; return OSG_FELL_ ? { v: v, f: f, ni: 1, at: env.now(), k: k } : { v: v, f: f }; } // CR4: made without the images
function oQPnUp_(env, no, cur) { var pn = env.get('OQPN:' + no); if (pn && pn.f && pn.f === oQFid_(cur)) env.put('OQP:' + no, pn); } // CR run 14: the cell's file keeps its record before the next pending one
function oQPdfLinkIf_(env, d, no, r0, v, bin, hold) { // hold.keep: the quote got locked (its PDF stays)
  var ok = false, pub = false, wr = false, lk = false, fl = false, url = String(r0 && r0.url || ''), ids = oPdfIds_(r0); // CR run 10: pub = the link went in (only then the old copies go)
  var drop = function () { ids.forEach(function (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* an unlinked copy may stay */ } }); };
  try {
    oScrLock_(function () {
      var d1 = env.db() || d, r = find(d1.rows('Quotes'), 'QuoteNo', no); ok = !!url && oQPdfVer_(d1, no).v === v; // CR run 16: the lock rule first (also when the print changed)
      if (r && oQLocked_(d1, r)) { ok = false; if (blank(r.PDF)) lk = true; else if (hold) hold.keep = String(r.PDF); } else if (ok && r && d1.headers('Quotes').indexOf('PDF') >= 0) { if (oPdfNewer_(r.PDF, url)) ok = false; else { oQPnUp_(env, no, r.PDF); env.put('OQPN:' + no, oQPdfRec_(env, no, v, oQFid_(url))); wr = true; fl = oSentPut_(d1, 'Quotes', r, url); pub = true; if (hold) hold.pub = JSON.stringify(env.get('OQP:' + no) || null); } } // CR run 13: pending fingerprint first (a write that threw yet went in)
    });
  } catch (e) { if (!wr) drop(); throw e; } // CR run 12: lock refused (BUSY) / the fresh read failed: nothing linked -> the new files go; the write or the flush threw (the link may be in) -> both kept
  if (pub) { oBinNow_(bin, ids); oSentAfter_(env.db() || d, 'Quotes', no, fl); return; }
  if (ok) return; // no PDF column / no row: nothing to link, the old same-named copies kept
  drop();
  oFail_(lk ? 'PDFLOCK' : 'BUSY'); // CR run 15: locked during the render, no PDF to keep
}
function oQPdfUse_(env, db, q, L) { // -> {url, made}
  var stored = String(q.PDF || ''), fresh = oQPdfFresh_(env, q, oQPdfVer_(db, q.QuoteNo).v);
  if (fresh) return { url: fresh, made: false };
  var head = oB31Can_(oAcc_(L)) && oQCan_(oAcc_(L)); // B33 (CodeRabbit): a stale PDF of a corrected (locked) quote can be remade by a head, so the 'press PDF' retry works; every other login keeps the lock
  if (stored && ((oQLocked_(db, q) && !head) || !oQCan_(oAcc_(L)))) return { url: stored, made: false };
  if (!oQCan_(oAcc_(L))) oFail_('NOPDF');
  var prev = OQ_ACT_, k9 = OB33_QOPEN_; OQ_ACT_ = 'office:' + L.email; if (head) OB33_QOPEN_ = true;
  try { return oQPdfMake_(env, db, q); } finally { OQ_ACT_ = prev; OB33_QOPEN_ = k9; }
}
function officeQuotePdf(token, no) {
  var L = officeGate_(token, OQ_NEED_), env = oEnv_(), db = env.db();
  if (!db) oFail_('BUSY');
  return oQPdfUse_(env, db, oQRow_(db, no), L);
}
// o = {to, cc, note}. Checks first (nothing sent on a refusal), a fresh PDF, then QF3 sends + Draft -> Sent + Log.
function officeQuoteEmail(token, no, tv, o) {
  var L = officeGate_(token, OQ_NEED_), env = oEnv_(), L0 = L;
  if (!oQCan_(oAcc_(L0))) oFail_('NOACCESS');
  o = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  var list = function (s, what) { if (s != null && typeof s !== 'string') oFail_('BADINPUT|' + what); var a = qf3List_(String(s || '').slice(0, 2000)).map(function (x) { return x.toLowerCase(); });
    if (a.length > 10 || !a.every(function (x) { return x.length <= 120 && QF3_RE_.test(x); })) oFail_('BADINPUT|' + what); return a; };
  var to = list(o.to, 'to'), cc = list(o.cc, 'cc'), note = o.note == null ? '' : o.note, own = oB21Body_(o); // B21: own = the whole message typed in the box
  if (!to.length) oFail_('BADINPUT|to');
  if (typeof note !== 'string' || note.length > 2000) oFail_('BADINPUT|message');
  note = note.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();
  var check = function (db, env3) {
    var q = oQRow_(db, no);
    if (env3) { // CR15: durable receipt when the recording of a send failed (10 min); then pending fixes
      var rc = env3.get('OQES:' + q.QuoteNo);
      var held = env3.cget('OQE:' + q.QuoteNo) || (rc && env3.now() - (+rc.at || 0) < 600000);
      oQRevFix_(env3, db, q.QuoteNo); q = oQRow_(db, no);
      if (held) oFail_('SENTNOW'); // a second click / another person a moment ago (an unrecorded send is recorded first)
    }
    if (OQ_CLOSED_.indexOf(String(q.Status)) >= 0) oFail_('QSTATE|' + String(q.Status));
    if (typeof tv !== 'number' || tv !== oQTv_(db, q)) oFail_('STALE');
    var n = oQPdfVer_(db, q.QuoteNo).left; if (n && q.Status !== 'Accepted') oFail_('TOFILL|' + n); // as the PDF counts them
    return q;
  };
  var db0 = env.db(); if (!db0) oFail_('BUSY');
  oQPdfUse_(env, db0, check(db0, null), L0);
  return oQW_(token, function (env2, db, L) {
    var q = check(db, env2), d = qf3Draft_(db, q.QuoteNo), sid = 'CO', ss = qf3Signers_(db).map(function (s) { return s.id; });
    var day = Math.floor((env2.now() + 216e5) / 864e5), mk = 'OQM:' + L.email, sent = env2.get(mk); // CR18: Dhaka day, Script Properties
    if (!sent || sent.d !== day) sent = { d: day, n: 0 };
    if (!oQPdfFresh_(env2, q, oQPdfVer_(db, q.QuoteNo).v, true) && !(oQLocked_(db, q) && !blank(q.PDF))) oFail_('STALE'); // changed while the PDF was made
    if (sent.n >= 30) oFail_('LIMIT'); // per login per day (Gmail quota)
    if (!blank(q.PreparedBy) && ss.indexOf(String(q.PreparedBy)) >= 0) sid = String(q.PreparedBy); else if (L.staff && ss.indexOf(String(L.staff)) >= 0) sid = String(L.staff);
    var body = d.body, cut = body.indexOf('\n\n');
    if (qtHas_(q, 'ValidityDays')) body = body.replace(/valid for \d+ days/, 'valid for ' + num(q.ValidityDays) + ' days'); // QF3 says the company default
    if (note) body = cut > 0 ? body.slice(0, cut) + '\n\n' + note + body.slice(cut) : note + '\n\n' + body;
    if (own != null) body = own;
    var was = String(q.Status || 'Draft');
    OQ_SENT_ = false;
    try { UI_ACTIONS_.emailQuote(db, { quoteNo: q.QuoteNo, to: to.join(', '), cc: cc.join(', '), subject: d.subject, body: body, signAs: sid }); }
    catch (e) {
      if (!OQ_SENT_) throw e; // Gmail did not take it: nothing went out
      env2.put('OQES:' + q.QuoteNo, { at: env2.now(), nr: 1, by: L.email }); env2.cput('OQE:' + q.QuoteNo, 1, 60); env2.put(mk, { d: day, n: sent.n + 1 });
      try { Logger.log('Quote ' + q.QuoteNo + ' emailed, recording failed: ' + (e && e.message)); } catch (x) { /* no log */ }
      oFail_('SENTNOREC');
    } finally { OQ_SENT_ = false; }
    env2.cput('OQE:' + q.QuoteNo, 1, 60); env2.put(mk, { d: day, n: sent.n + 1 });
    var d3 = env2.db() || db, q2 = oQRow_(d3, no);
    return { to: to, status: String(q2.Status), was: was };
  });
}

// ----------------------------------------------------------------- W4 new / edit quote (SC Staff+ or Director)
// officeQuoteForm(token, no)   everything the screen needs in one read: customers, projects, items (rates only with money
//                              clearance), sets (KitParts), staff, company rates, today and, for an edit, the quote + ev
//                              (= hash of the quote row + lines the form shows; officeQuoteSave says STALE when it changed).
// officeCustomerAdd(token, c)  registered at once. Same name (case, spaces, punctuation, Ltd / Co / PLC ... ignored), same
//                              phone (last 10 digits) or same email as a customer already there -> DUP|<CustID>|name|phone|email.
// officeSiteAdd(token, s)      same customer + project name + address as one already there -> DUP|<SiteID>|project.
// officeQuoteSave(token, d)    everything checked first, then the panel's own save (UI_ACTIONS_.saveQuoteFull: QF1b measures,
//                              QF4 rates, type guard) inside the script lock. The 7 columns: # Description Size Qty Unit Rate
//                              Amount; Amount = Qty x Rate. No new column: a "<unit> / month" line is stored as Unit (in Lists >
//                              Unit) + Billing Monthly + Months 1 (= one month's hire, as Months > 0 is the monthly flag
//                              everywhere and hire billing counts the months from the job dates); every other line One-off,
//                              Months blank. Lump sum = Qty 1, lot. Lines of the old format (Months other than 1, Milestone,
//                              stages) -> QOLD (edit those in the sheet panel). A Sent quote edited here becomes Rev n+1 and
//                              Draft (as Revise in the panel); its next PDF replaces the old one (QF5). Kept from the quote
//                              row on an edit: VAT / AT / AIT, YourRef, Notes, hire months. PDF (if asked) after the lock.
// Quote PDF: the price grid prints the same 7 columns; Size = the QF1b measure, else Items.Size.
// officeScopeItemsAdd (editor only, run once after install): the 5 Project scope Items rows (user OK 18 Nov).
var OQE_TYPES_ = ['Rental', 'Sale', 'Project', 'Manpower', 'Subcontract']; // B39: the last two
var OQE_MAXL_ = 200; // lines on one quote
var OQE_SCOPES_ = [['SV-EXT', 'External scaffold'], ['SV-INT', 'Internal scaffold'], ['SV-MOB', 'Mobile scaffold'], ['SV-ALU', 'Aluminium mobile scaffold'], ['SV-TWR', 'Tower scaffold']];
var OQE_SCOPE_CAT_ = 'Project scope';
var OQE_RATE_ = { n: 60, sec: 600 }; // writes per login per 10 min (customers, projects, quotes)
function oQeYes_(v) { return String(v) === 'Yes'; }
function oQeActive_(it) { var s = String(it.Status == null ? '' : it.Status).trim(); return s === '' || s === 'Active'; }
function oQeUnit_(u) { var s = String(u == null ? '' : u).trim(), m = s.match(/^(.*?)\s*\/\s*(month|week|day)$/i); return m ? { u: m[1].trim(), mo: m[2].toLowerCase() === 'month', wk: m[2].toLowerCase() === 'week', dy: m[2].toLowerCase() === 'day' } : { u: s, mo: false, wk: false, dy: false }; }
function oQeKey_(v) {
  var s = oUncell_(v).normalize('NFC').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
  var k = (' ' + s + ' ').replace(/ (the|ltd|limited|co|company|plc|pvt|private|inc|llc|corp|corporation)(?= )/g, ' ').replace(/\s+/g, '');
  return k || s.replace(/\s+/g, '');
}
function oQePhones_(v) { return oUncell_(v).split(/[,;\/]/).map(function (p) { var d = p.replace(/\D/g, ''); return d.length >= 7 ? d.slice(-10) : ''; }).filter(function (x) { return x; }); }
function oQeMails_(v) { return oUncell_(v).toLowerCase().split(/[,;\s]+/).filter(function (x) { return /^[^@]+@[^@]+$/.test(x); }); }
function oQeTxt_(v, max, what, need) { // one line of text: '' allowed unless need; any other shape / no letter or digit / too long -> BADINPUT
  if (v == null || (typeof v === 'string' && !v.trim())) { if (need) oFail_('BADINPUT|' + what); return ''; }
  if (typeof v !== 'string') oFail_('BADINPUT|' + what);
  var s = oText_(v, max); if (!s) oFail_('BADINPUT|' + what); return s;
}
function oQeDesc_(v, what) { // description: up to 500 chars, newlines kept (max 12 lines), each line cleaned like oText_
  if (typeof v !== 'string' || v.length > 2000) oFail_('BADINPUT|' + what);
  var parts = v.replace(/\r\n?/g, '\n').split('\n').map(function (x) { return x.trim() ? oText_(x, 500) : ''; });
  if (v.replace(/\r\n?/g, '\n').split('\n').some(function (x, i) { return x.trim() && !parts[i]; })) oFail_('BADINPUT|' + what);
  var s = parts.join('\n').replace(/\n{2,}/g, '\n').trim();
  if (!s || s.length > 500 || s.split('\n').length > 12) oFail_('BADINPUT|' + what);
  return s;
}
function oQeNum_(v, lo, hi, dp, what) { if (typeof v !== 'number' || !isFinite(v) || v < lo || v > hi || Math.abs(Math.round(v * Math.pow(10, dp)) - v * Math.pow(10, dp)) > 1e-6) oFail_('BADINPUT|' + what); return v; }
function oQeRate_(env, L) { // a flood of writes from one login is refused (SLOW); counted under the script lock
  var k = 'OQEW:' + L.email, c = env.cget(k), now = env.now();
  if (!c || now - c.t > OQE_RATE_.sec * 1000) c = { t: now, n: 0 };
  if (c.n >= OQE_RATE_.n) oFail_('SLOW');
  c.n++; env.cput(k, c, OQE_RATE_.sec);
}
function oQeCustOut_(c) { return { id: String(c.CustID), name: oUncell_(c.Name), contact: oUncell_(c.ContactPerson), phone: oUncell_(c.Phone), email: oUncell_(c.Email), address: oUncell_(c.Address) }; }
function oQeSiteOut_(s) { return { id: String(s.SiteID), cust: String(s.CustID), project: oUncell_(s.Project), address: oUncell_(s.Address) }; }
function oQeDupCust_(db, f, ex) { // -> [row, 'name' | 'phone' | 'email'] or null; ex = own CustID (an edit)
  var k = oQeKey_(f.name), ph = oQePhones_(f.phone), em = oQeMails_(f.email), hit = null;
  db.rows('Customers').some(function (r) {
    if (blank(r.CustID) || (ex && String(r.CustID) === ex)) return false;
    var w = k && oQeKey_(r.Name) === k ? 'name' : ph.length && oQePhones_(r.Phone).some(function (p) { return ph.indexOf(p) >= 0; }) ? 'phone'
      : em.length && oQeMails_(r.Email).some(function (e) { return em.indexOf(e) >= 0; }) ? 'email' : '';
    if (w) hit = [r, w];
    return !!w;
  });
  return hit;
}
function oQeDupSite_(db, cust, project, address, ex) { // ex = own SiteID (an edit)
  var p = oQeKey_(project), a = oQeKey_(address);
  return db.rows('Sites').filter(function (s) { return !blank(s.SiteID) && (!ex || String(s.SiteID) !== ex) && String(s.CustID) === cust && oQeKey_(s.Project) === p && oQeKey_(s.Address) === a; })[0] || null;
}
function oQeOldLine_(l) { var m = blank(l.Months) ? 0 : num(l.Months); return String(l.Billing) === 'Milestone' || (m !== 0 && m !== 1); }
function oQeOld_(db, no) { // lines the 7 columns can't show without changing the total -> edit in the sheet panel
  var n = oQLines_(db, no).filter(oQeOldLine_).length;
  if (!n && typeof milestoneRows === 'function' && milestoneRows(db, no).length) n = 1;
  if (n) oFail_('QOLD|' + n);
}
function oQeEv_(db, q) {
  var L = oQLines_(db, q.QuoteNo).map(function (l) { return [l.ItemCode, l.Description, l.Unit, l.Qty, l.Months, l.Billing, l.Rate, l.Optional, l.Selected, l.DimL, l.DimW, l.DimH, l.DimN, l.RateBasis].concat(oQeSzTxt_(l) ? ['S:' + oQeSzTxt_(l)] : []).map(function (x) { return x instanceof Date ? x.getTime() : String(x == null ? '' : x); }); });
  var h = ['Rev', 'Status', 'QuoteType', 'CustID', 'SiteID', 'QuoteDate', 'AdvancePct', 'VATPct', 'Attention', 'Subject', 'PreparedBy', 'ValidityDays', 'YourRef', 'Notes', 'PicID', 'VATIncl', 'CashOK'].map(function (k) { var x = q[k]; return x instanceof Date ? x.getTime() : String(x == null ? '' : x); });
  if (oB9Sc_(q)) h.push(oB9Sc_(q)); // B9: only when set (the ev of every other quote stays as it was)
  if (oD10Sec_(q)) h.push('S:' + oD10Sec_(q)); // D10: the same way
  return oQHash_(JSON.stringify([h, L]));
}
// B37: an aluminium / tower set line carries its own Size text (QuoteLines.SizeText, typed by hand: the height); the item's Size is never used for it (it only said "set on quotation")
function oQeTower_(it) { return !!it && (oQeYes_(it.IsSet) || /alu/i.test(String(it.Category == null ? '' : it.Category).trim())) && /tower/i.test(oUncell_(it.Name)); }
function oQeSzTxt_(l) { return String(l.SizeText == null ? '' : l.SizeText).trim(); }
function oQeSizeOf_(l, items) {
  var t = oQeSzTxt_(l); if (t) return oUncell_(t);
  var d = typeof qfDimTxt_ === 'function' ? qfDimTxt_(l) : '', it = items[String(l.ItemCode)];
  return d || (!oQeTower_(it) && it && !blank(it.Size) ? String(it.Size) : '');
}
// B37: the SizeText column (idempotent, no data touched); upgradeB37Live = the same from the editor
function oSzUp_(db) { if (db.headers('QuoteLines').indexOf('SizeText') >= 0) return false; oB4Col_(db, 'QuoteLines', 'SizeText'); log_(db, 'Upgrade B37', '', 'QuoteLines + SizeText'); return true; }
function upgradeB37Live() {
  var env = oEnv_(), o = env.lock(function () { var db = env.db(); if (!db) throw new Error('BUSY'); return oSzUp_(db); });
  SpreadsheetApp.flush(); Logger.log('B37: ' + JSON.stringify(o));
}
function oQeMpReady_(db) { // B39: the Manpower / Subcontract set-up (officeManpowerSetup) has run: units + both clause sets
  var u = uiList_(db, 'Unit'), t = db.rows('Terms');
  return QT_MPUNITS_.every(function (x) { return u.indexOf(x) >= 0; }) && QT_MPTYPES_.every(function (ty) { return t.some(function (r) { return String(r.QuoteType).split(',').map(function (x) { return x.trim(); }).indexOf(ty) >= 0; }); });
}
function oQeMpRates_(db, q) { // B39: default rates offered on a new Manpower / Subcontract line (BDT): the quote's own hourly terms, else the company's
  var n = function (k, sk, d) { return num(q && !blank(q[k]) ? q[k] : S(db, sk, d)); }, hr = n('HourRate', 'ManHourRate', 150), dh = n('DayHours', 'ManDayHours', 10), om = n('OTMult', 'ManOTMult', 1.5);
  return { hour: r2(hr), day: r2(hr * dh), ot: r2(hr * om), m3: r2(num(S(db, 'SubM3Rate', 150))) };
}
function oQeSet_(db, q) { // company rates (a new quote) or the quote's own (an edit), in %
  var p = function (k, d) { return r2(num(q && !blank(q[k]) ? q[k] : S(db, k, d)) * 100); };
  return { vat: p('VATPct', 0.15), vatStd: r2(num(S(db, 'VATPct', 0.15)) * 100), at: p('ATPct', 0), ait: p('AITPct', 0), adv: r2(num(S(db, 'AdvancePct', 0.5)) * 100), validDays: num(S(db, 'QuoteValidityDays', 30)) };
}
function officeQuoteForm(token, no, cor) {
  var L = officeGate_(token, OQ_NEED_), a = oAcc_(L);
  if (!oQCan_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY');
  var M = oCanSeeMoney_(a), q = null, items = {};
  if (no != null && no !== '') { q = oQRow_(db, no); if (oQLocked_(db, q)) { if (!(cor === true && oArHead_(a)) || ['Cancelled', 'Lost', 'Expired'].indexOf(String(q.Status)) >= 0) oFail_('QLOCKED'); } oQeOld_(db, q.QuoteNo); } // B33: cor = Correct quote (a head, a locked quote)
  db.rows('Items').forEach(function (i) { items[String(i.ItemCode)] = i; });
  var list = db.rows('Items').filter(function (i) { return !blank(i.ItemCode) && oQeActive_(i); }).map(function (i) {
    var o = { code: String(i.ItemCode), name: oUncell_(i.Name || i.ItemCode), cat: String(i.Category == null ? '' : i.Category).trim() || 'Other', size: blank(i.Size) ? '' : String(i.Size),
      unit: String(i.Unit || 'pc'), forSale: oQeYes_(i.ForSale), forHire: oQeYes_(i.ForHire), isSet: oQeYes_(i.IsSet) };
    var rk = qtMpRateKind_(i.ItemCode); if (rk) o.rk = rk; // B39: which default rate a Manpower / Subcontract scope item gets
    if (oIPicOf_(db, i)) o.pic = true; // B2: a photo on the quote line
    if (M) { o.sale = num(i.SalePrice) > 0 ? num(i.SalePrice) : null; o.hire = num(i.HireRateMonth) > 0 ? num(i.HireRateMonth) : null; }
    return o;
  });
  var kits = {};
  list.forEach(function (i) { if (i.isSet && typeof kitParts_ === 'function') { try { kits[i.code] = kitParts_(db, i.code).map(function (p) { return [p.item, p.qty]; }); } catch (e) { /* a set without parts: no kit */ } } });
  var units = uiList_(db, 'Unit').map(String);
  var out = { sectors: oD10List_(db), secDef: oD10Def_(db), scTypes: OB9_SC_.slice(), picOk: db.headers('Quotes').indexOf('PicID') >= 0, money: M, today: oDayOf_(env.now()), myStaff: String(L.staff || ''), set: oQeSet_(db, q), mpReady: oQeMpReady_(db), mp: M ? oQeMpRates_(db, q) : null, units: units, items: list, kits: kits,
    customers: db.rows('Customers').filter(function (c) { return !blank(c.CustID) && (oCuSt_(c) === 'Active' || (q && String(c.CustID) === String(q.CustID))); }).map(oQeCustOut_), // M1: Inactive ones are not offered (an edit keeps its own)
    sites: db.rows('Sites').filter(function (s) { return !blank(s.SiteID); }).map(oQeSiteOut_),
    staff: db.rows('Staff').filter(function (s) { return !blank(s.StaffID) && !blank(s.Name); }).map(function (s) { return { id: String(s.StaffID), name: oUncell_(s.Name) }; }), quote: null, last: q ? {} : oB22Last_(db, '') }; // B22: a new quote follows the customer's last one
  if (q) {
    var d0 = oQDn_(q.QuoteDate), vd = qtHas_(q, 'ValidityDays') ? num(q.ValidityDays) : out.set.validDays;
    out.quote = { no: String(q.QuoteNo), rev: num(q.Rev), status: String(q.Status || 'Draft'), type: oQType_(q) === 'Service' ? 'Project' : oQType_(q), cust: String(q.CustID || ''), site: String(q.SiteID || ''),
      attention: oUncell_(q.Attention), subject: oUncell_(q.Subject), date: oQDay_(d0), valid: d0 == null ? '' : oQDay_(d0 + vd), prep: String(q.PreparedBy || ''), adv: r2(num(q.AdvancePct) * 100), ev: oQeEv_(db, q), svc: oQType_(q) === 'Service', pic: oQPicView_(db, q), vat: oB4Mode_(q), cash: cashOk_(q), sc: oB9Sc_(q), sector: oD10Sec_(q),
      lines: oQLines_(db, q.QuoteNo).map(function (l) {
        var mo = num(l.Months) > 0, lump = String(l.RateBasis) === 'Lump sum', dim = !blank(l.DimL) || !blank(l.DimH);
        var o = { code: String(l.ItemCode || ''), desc: oUncell_(l.Description), size: oQeSizeOf_(l, items), qty: num(l.Qty), unit: String(l.Unit || '') + (mo ? ' / month' : String(l.Billing) === 'Daily' ? ' / day' : String(l.Billing) === 'Weekly' ? ' / week' : ''),
          opt: l.Optional === 'Yes', chosen: l.Optional === 'Yes' && l.Selected === 'Yes', basis: lump ? 'lump' : 'unit', dim: dim && !lump ? { L: blank(l.DimL) ? '' : num(l.DimL), W: blank(l.DimW) ? '' : num(l.DimW), H: blank(l.DimH) ? '' : num(l.DimH), N: blank(l.DimN) ? '' : num(l.DimN) } : null };
        if (M) o.rate = num(l.Rate);
        return o;
      }) };
  }
  return out;
}
function officeCustomerAdd(token, c) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) {
    c = c && typeof c === 'object' && !Array.isArray(c) ? c : {};
    var f = oCuF_(c);
    oQeRate_(env, L); // every try counts (a flood of refused tries too)
    oCuChk_(f);
    var dup = oQeDupCust_(db, f); if (dup) oFail_('DUP|' + dup[0].CustID + '|' + dup[1]);
    var cp; try { cp = qfCustPlan_(db, { mode: 'new', fields: oCuPatch_(f) }); }
    catch (e) { oFail_('BADINPUT|details'); }
    qfReadyUp_(db);
    var w = qfCustWrite_(db, cp);
    return oQeCustOut_(must(env.db() || db, 'Customers', 'CustID', w.id));
  });
}
function officeSiteAdd(token, s) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) {
    s = s && typeof s === 'object' && !Array.isArray(s) ? s : {};
    var cust = typeof s.cust === 'string' && s.cust ? find(db.rows('Customers'), 'CustID', s.cust) : null;
    if (!cust) oFail_('BADINPUT|customer');
    oQeRate_(env, L);
    var f = oSiF_(s);
    var dup = oQeDupSite_(db, String(cust.CustID), f.project, f.address); if (dup) oFail_('DUP|' + dup.SiteID + '|project');
    var sp; try { sp = qfSitePlan_(db, { mode: 'new', fields: oSiPatch_(f) }, { row: cust, patch: {} }); }
    catch (e) { oFail_('BADINPUT|details'); }
    qfReadyUp_(db);
    var w = qfSiteWrite_(db, sp, String(cust.CustID));
    return oQeSiteOut_(must(env.db() || db, 'Sites', 'SiteID', w.id));
  });
}
// ======================================================================= M1 customers & projects (SC)
function oCuSt_(c) { return String(c && c.Status == null ? '' : c.Status).trim() === 'Inactive' ? 'Inactive' : 'Active'; }
function oCuF_(c) { // the customer fields of the web forms, checked; absent = ''
  var f = { name: oQeTxt_(c.name, 120, 'name', true), contact: oQeTxt_(c.contact, 80, 'contact'), designation: oQeTxt_(c.designation, 80, 'designation'), phone: oQeTxt_(c.phone, 40, 'phone'),
    email: oQeTxt_(c.email, 160, 'email'), address: oQeTxt_(c.address, 200, 'address'), bin: oQeTxt_(c.bin, 40, 'BIN'), paymentDays: '' };
  var pd = c.paymentDays;
  if (pd != null && pd !== '') { if (typeof pd !== 'number' || !isFinite(pd) || pd < 0 || pd > 365 || Math.round(pd) !== pd) oFail_('BADINPUT|payment days'); f.paymentDays = pd; }
  return f;
}
function oCuChk_(f) {
  if (f.phone && (!/\d/.test(f.phone) || /[^\d\s+\-\/,().]/.test(f.phone) || !/^[\d+(]/.test(f.phone))) oFail_('BADINPUT|phone'); // +880... is kept as text by cellVal_
  if (f.email) { if (/(^|[,;]\s*)[=+\-@]/.test(f.email)) oFail_('BADINPUT|email'); try { f.email = qfEmail_(f.email); } catch (e) { oFail_('BADINPUT|email'); } if (f.email.length > 160) oFail_('BADINPUT|email'); }
}
function oCuPatch_(f) { // -> QF_CF_ keys (payment days '' = company default)
  return { name: oCell_(f.name), contact: oCell_(f.contact), designation: oCell_(f.designation), phone: f.phone, email: f.email, address: oCell_(f.address), bin: oCell_(f.bin), paymentDays: f.paymentDays === '' ? '' : String(f.paymentDays) };
}
function oSiF_(s) { // the project fields of the web forms, checked; absent = ''
  var f = { project: oQeTxt_(s.project, 120, 'project', true), address: oQeTxt_(s.address, 200, 'address'), siteRep: oQeTxt_(s.siteRep, 80, 'site rep'), siteRepPhone: oQeTxt_(s.siteRepPhone, 40, 'site rep phone'), startDate: '' };
  if (f.siteRepPhone && (!/\d/.test(f.siteRepPhone) || /[^\d\s+\-\/,().]/.test(f.siteRepPhone) || !/^[\d+(]/.test(f.siteRepPhone))) oFail_('BADINPUT|site rep phone');
  if (s.startDate != null && s.startDate !== '') { if (!oDayOk_(s.startDate)) oFail_('BADINPUT|start date'); f.startDate = s.startDate; }
  return f;
}
function oSiPatch_(f) { return { project: oCell_(f.project), address: oCell_(f.address), siteRep: oCell_(f.siteRep), siteRepPhone: f.siteRepPhone, startDate: f.startDate }; }
// CR-M1: ev = hash of the row as the form was opened (STALE when someone saved meanwhile); old panel PDFs of open quotes marked out of date
function oCuEv_(r, defs, ex) { return oQHash_(JSON.stringify(defs.map(function (d) { return d[1]; }).concat(ex || []).map(function (k) { var x = r[k]; return x instanceof Date ? x.getTime() : String(x == null ? '' : x); }))); }
function oCuPdfOld_(env, db, key, id) {
  var nos = db.rows('Quotes').filter(function (q) { return oQNo_(String(q.QuoteNo)) && String(q[key]) === id && !oQLocked_(db, q); }).map(function (q) { return String(q.QuoteNo); });
  oPeBump_(env, nos); nos.forEach(function (no) { oQPdfStale_(env, db, no, true); });
}
function oCuQTot_(db, q, no) { try { return typeof q.Total === 'number' && isFinite(q.Total) ? q.Total : quoteTotals(db, no).total; } catch (e) { return null; } } // Total = sheet formula
function officeCustList(token) {
  var L = officeGate_(token, OQ_NEED_), env = oEnv_(), db = env.db();
  if (!db) oFail_('BUSY');
  var ns = {}, pj = {}, nq = {}, lq = {};
  db.rows('Sites').forEach(function (s) { if (blank(s.SiteID)) return; var k = String(s.CustID); ns[k] = (ns[k] || 0) + 1; (pj[k] = pj[k] || []).push(oUncell_(s.Project)); });
  db.rows('Quotes').forEach(function (q) { if (!oQNo_(String(q.QuoteNo))) return; var k = String(q.CustID), d = oQDn_(q.QuoteDate); nq[k] = (nq[k] || 0) + 1; if (d != null && (lq[k] == null || d > lq[k])) lq[k] = d; });
  var rows = db.rows('Customers').filter(function (c) { return !blank(c.CustID); }).map(function (c) {
    var k = String(c.CustID), o = oQeCustOut_(c);
    o.status = oCuSt_(c); o.projects = pj[k] || []; o.sites = ns[k] || 0; o.quotes = nq[k] || 0; o.last = lq[k] == null ? '' : oQDay_(lq[k]);
    return o;
  });
  return { can: oQCan_(oAcc_(L)), rows: rows };
}
function officeCustGet(token, id) {
  var L = officeGate_(token, OQ_NEED_), a = oAcc_(L), M = oCanSeeMoney_(a), env = oEnv_(), db = env.db();
  if (!db) oFail_('BUSY');
  var c = typeof id === 'string' && id ? find(db.rows('Customers'), 'CustID', id) : null;
  if (!c || blank(c.CustID)) oFail_('NOTFOUND');
  var k = String(c.CustID), jobs = {}, sites = {}, sq = {};
  db.rows('Jobs').forEach(function (j) { if (!blank(j.QuoteNo) && !jobs[String(j.QuoteNo)]) jobs[String(j.QuoteNo)] = String(j.JobNo); });
  var ss = db.rows('Sites').filter(function (s) { return !blank(s.SiteID) && String(s.CustID) === k; });
  ss.forEach(function (s) { sites[String(s.SiteID)] = s; });
  var quotes = db.rows('Quotes').filter(function (q) { return oQNo_(String(q.QuoteNo)) && String(q.CustID) === k; }).map(function (q) {
    var no = String(q.QuoteNo), sid = blank(q.SiteID) ? '' : String(q.SiteID), s = sites[sid] || null;
    if (sid) sq[sid] = (sq[sid] || 0) + 1;
    var o = { no: no, date: oQDay_(oQDn_(q.QuoteDate)), project: s && !blank(s.Project) ? oUncell_(s.Project) : oUncell_(q.Subject), type: oQType_(q), status: String(q.Status || 'Draft'), job: jobs[no] || '' };
    if (M) o.total = oCuQTot_(db, q, no);
    return o;
  });
  var o = oQeCustOut_(c);
  o.designation = oUncell_(c.Designation); o.bin = oUncell_(c.BIN); o.paymentDays = blank(c.PaymentDays) ? '' : num(c.PaymentDays); o.status = oCuSt_(c);
  o.money = M; o.can = oQCan_(a); o.quotes = quotes; o.ev = oCuEv_(c, QF_CF_, ['Status']);
  o.sites = ss.map(function (s) {
    var x = oQeSiteOut_(s);
    x.siteRep = oUncell_(s.SiteRep); x.siteRepPhone = oUncell_(s.SiteRepPhone); x.start = oDay_(s.StartDate); x.status = String(s.Status || 'Planned'); x.quotes = sq[x.id] || 0; x.ev = oCuEv_(s, QF_SF_);
    return x;
  });
  return o;
}
// c = {id, ev, name, contact, designation, phone, email, address, bin, paymentDays, status: Active | Inactive}
function officeCustomerSave(token, c) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) {
    c = c && typeof c === 'object' && !Array.isArray(c) ? c : {};
    var row = typeof c.id === 'string' && c.id ? find(db.rows('Customers'), 'CustID', c.id) : null;
    if (!row || blank(row.CustID)) oFail_('NOTFOUND');
    if (c.ev !== oCuEv_(row, QF_CF_, ['Status'])) oFail_('STALE');
    var f = oCuF_(c);
    if (c.status !== 'Active' && c.status !== 'Inactive') oFail_('BADINPUT|status');
    oQeRate_(env, L);
    oCuChk_(f);
    var id = String(row.CustID), dup = oQeDupCust_(db, f, id); if (dup) oFail_('DUP|' + dup[0].CustID + '|' + dup[1]);
    var cp; try { cp = qfCustPlan_(db, { mode: 'existing', id: id, fields: oCuPatch_(f) }); }
    catch (e) { oFail_('BADINPUT|details'); }
    if (oCuSt_(row) !== c.status) cp.patch.Status = c.status;
    qfReadyUp_(db);
    if (Object.keys(cp.patch).some(function (k) { return k !== 'Status'; })) oCuPdfOld_(env, db, 'CustID', id); // CR7 rule: before the write
    qfCustWrite_(db, cp);
    var r = must(env.db() || db, 'Customers', 'CustID', id), o = oQeCustOut_(r); o.status = oCuSt_(r);
    return o;
  });
}
// s = {id, ev, project, address, siteRep, siteRepPhone, startDate: yyyy-mm-dd | ''}
function officeSiteSave(token, s) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) {
    s = s && typeof s === 'object' && !Array.isArray(s) ? s : {};
    var row = typeof s.id === 'string' && s.id ? find(db.rows('Sites'), 'SiteID', s.id) : null;
    if (!row || blank(row.SiteID)) oFail_('NOTFOUND');
    var cust = find(db.rows('Customers'), 'CustID', row.CustID);
    if (!cust) oFail_('NOTFOUND');
    if (s.ev !== oCuEv_(row, QF_SF_)) oFail_('STALE');
    oQeRate_(env, L);
    var f = oSiF_(s), id = String(row.SiteID);
    var dup = oQeDupSite_(db, String(cust.CustID), f.project, f.address, id); if (dup) oFail_('DUP|' + dup.SiteID + '|project');
    var sp; try { sp = qfSitePlan_(db, { mode: 'existing', id: id, fields: oSiPatch_(f) }, { row: cust, patch: {} }); }
    catch (e) { oFail_('BADINPUT|details'); }
    qfReadyUp_(db);
    if (Object.keys(sp.patch || {}).length) oCuPdfOld_(env, db, 'SiteID', id); // CR7 rule: before the write
    qfSiteWrite_(db, sp, String(cust.CustID));
    return oQeSiteOut_(must(env.db() || db, 'Sites', 'SiteID', id));
  });
}
// ----------------------------------------------------------------- M2 (21 Nov): SC > Contracts (PO / WO) = Jobs rows made from a quote
// Reuses quoteToJob / quoteTotals / quoteToPI (Code.gs). New columns (added in the lock on the first write, safe to repeat):
// Jobs.OrderKind (PO / WO / LOI), Jobs.AdvancePct (blank = the quote's), QuoteLines.NeedsFab (Yes / blank; never printed).
// officeContractList(token)          -> {can, money, rows: [contract card], free: [Sent quotes without a job] (writers only), staff}
// officeContractGet(token, job)      -> one contract (+ ev = hash of the row as shown; money only for money logins)
// officeContractMake(token, d)       d = {quote, kind, no, date, adv (%), pm} -> {job}; quote must be Sent, no job (else EXISTS|job)
// officeContractSave(token, d)       d = {job, ev, kind, no, date, pm, status, notes, adv, sdAmount, sdCheque, sdStatus} (ev old -> STALE)
// officeContractFab(token, d)        d = {job, line, fab: true | false} -> sets QuoteLines.NeedsFab (planning only, no PDF change)
// officeContractAdvance(token, d)    d = {job, amount, date} -> {pi} Draft advance PI (one per contract, else PIMADE)
// Codes: NOTFOUND, EXISTS|job, QSTATE|status, CLOSED, PIMADE, NOTOTAL, STALE, BADINPUT|field, NOACCESS, BUSY.
var OCT_KINDS_ = ['PO', 'WO', 'LOI', 'Verbal']; // B4: Verbal = a cash deal with no paper order
var OCT_EV_ = ['ClientWONo', 'ClientWODate', 'OrderKind', 'AdvancePct', 'PM', 'Status', 'Notes', 'SecDepAmount', 'SecDepChequeNo', 'SecDepStatus', 'ContractValue'];
function oCtUp_(db) { // idempotent; columns at the end (formulas / panels find columns by name)
  var done = [];
  if (db.ensureColumn('Jobs', 'OrderKind')) done.push('Jobs + OrderKind');
  if (db.ensureColumn('Jobs', 'AdvancePct')) done.push('Jobs + AdvancePct');
  if (db.ensureColumn('QuoteLines', 'NeedsFab')) done.push('QuoteLines + NeedsFab');
  if (done.length) log_(db, 'Upgrade M2', '', done.join('; '));
}
function oCtEv_(j) { return oCuEv_(j, [], OCT_EV_); }
function oCtEvX_(db, j) { // ev = the row + the effective advance % and value (they can follow the quote / Settings)
  var qn = String(j.QuoteNo == null ? '' : j.QuoteNo), q = qn ? find(db.rows('Quotes'), 'QuoteNo', qn) : null;
  return oQHash_(oCtEv_(j) + '|' + oCtPct_(db, j, q) + '|' + oCtValue_(db, j, q));
}
function oCtKind_(j) { var k = String(j.OrderKind == null ? '' : j.OrderKind); return OCT_KINDS_.indexOf(k) >= 0 ? k : 'WO'; }
function oCtClosed_(j) { return String(j.Status) === 'Closed' || String(j.Status) === 'Cancelled'; } // ac1b: a cancelled contract is read only too
function oCtIs_(j) { return !blank(j.OrderKind) || !blank(j.ClientWONo); } // ac1b: a contract = a job with a client order (PO / WO / signed quote) recorded; a job a challan made from a quote is not one
function oCtLive_(j) { return oCtIs_(j) && String(j.Status) !== 'Cancelled'; }
function oCtRow_(db, no) { var n = oQNo_(no), j = n ? find(db.rows('Jobs'), 'JobNo', n) : null; if (!j || blank(j.JobNo)) oFail_('NOTFOUND'); return j; }
function oCtDay_(v, env, what) { // '' or yyyy-mm-dd from 2020 to a year ahead -> a sheet date
  if (v == null || v === '') return '';
  var d = oDayOk_(v) ? oQDn_(oDayCell_(v)) : null, now = oQDn_(new Date(env.now()));
  if (d == null || d < oQDn_(new Date(2020, 0, 1)) || (now != null && d > now + 366)) oFail_('BADINPUT|' + what);
  return oDayCell_(v);
}
function oCtNotes_(v) { return v == null || (typeof v === 'string' && !v.trim()) ? '' : oQeDesc_(v, 'notes'); }
function oCtValue_(db, j, q) { // contract value = ContractValue, else the quote total (incl. VAT); null when unknown
  if (typeof j.ContractValue === 'number' && isFinite(j.ContractValue)) return j.ContractValue;
  if (!blank(j.ContractValue) && isFinite(num(j.ContractValue))) return num(j.ContractValue);
  return q ? oCuQTot_(db, q, String(q.QuoteNo)) : null;
}
function oCtPct_(db, j, q) { // advance share 0-1: the contract's, else the quote's, else Settings 50 %
  if (!blank(j.AdvancePct) && isFinite(num(j.AdvancePct))) return num(j.AdvancePct);
  return q && !blank(q.AdvancePct) ? num(q.AdvancePct) : num(S(db, 'AdvancePct', 0.5));
}
// B4 (29 Nov, user): VAT per quote / contract — vat = add (on top) / incl (in the prices) / none; cash = the printed terms accept cash
var OB4_VAT_ = ['add', 'incl', 'none'];
function oB4Mode_(q) { return !q ? 'add' : vatIncl_(q) ? 'incl' : blank(q.VATPct) || num(q.VATPct) ? 'add' : 'none'; }
function oB4Args_(d) { // null = keep as it is
  var v = d.vat == null || d.vat === '' ? null : OB4_VAT_.indexOf(d.vat) >= 0 ? d.vat : oFail_('BADINPUT|VAT');
  return { vat: v, cash: d.cash == null ? null : typeof d.cash === 'boolean' ? d.cash : oFail_('BADINPUT|cash') };
}
function oB4Patch_(db, q, a) { // the Quotes cells this choice changes ({} = nothing)
  var p = {};
  if (a.vat && a.vat !== oB4Mode_(q)) { var cur = num(q.VATPct); p.VATPct = a.vat === 'none' ? 0 : cur > 0 ? cur : num(S(db, 'VATPct', 0.15)); if (a.vat === 'incl' || vatIncl_(q)) p.VATIncl = a.vat === 'incl' ? 'Yes' : ''; }
  if (a.cash != null && a.cash !== cashOk_(q)) p.CashOK = a.cash ? 'Yes' : '';
  return p;
}
function oB4Col_(db, t, c) { if (db.headers(t).indexOf(c) >= 0) return; if (db.ensureColumn(t, c) && db.ss) { var s = db.sheet(t), j = db.headers(t).indexOf(c) + 1; s.getRange(2, j, Math.max(s.getMaxRows() - 1, 1), 1).clearDataValidations(); } }
function oB4Cols_(db, p) { if ('VATIncl' in p) { oB4Col_(db, 'Quotes', 'VATIncl'); oB4Col_(db, 'Invoices', 'VATIncl'); } if ('CashOK' in p) oB4Col_(db, 'Quotes', 'CashOK'); }
// a row written before its VATIncl column existed has a VAT / Total formula without it: rewritten once VATIncl is set on it (small tab, a few calls)
function oB4Refill_(db, p) { if ('VATIncl' in p && typeof db.fillFormulas === 'function') db.fillFormulas('Quotes'); }
function oB4Out_(q) { return { vat: oB4Mode_(q), cash: cashOk_(q) }; }
// B9 (29 Nov, user): scaffold type per project = one cell, Quotes.ScaffType (contracts / challans / track record read it from the job's quote); small catalog pictures embedded (no Drive call per row)
var OB9_PIC_ = 14; // pt, the type's picture in a track record PDF cell
var OB9_SC_ = ['Ringlock scaffold', 'Tubular scaffold', 'Frame scaffold', 'Aluminium scaffold'];
var OB9_IMG_ = {"Ringlock scaffold": "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCABIAEgDASIAAhEBAxEB/8QAHAAAAgIDAQEAAAAAAAAAAAAAAAYBBQIDBAcI/8QAPhAAAQMDAgIGBggDCQAAAAAAAQIDBAAFEQYhEjEHEyJBUWEUMkJygbEVYnGFkaGywUNShBYXIzM2Y3OCwv/EABYBAQEBAAAAAAAAAAAAAAAAAAABAv/EABwRAQEAAwADAQAAAAAAAAAAAAABAhExITJBYf/aAAwDAQACEQMRAD8A+lbpqGFZ5kOLMK2/S1FKHSAG0kfzEnbNapGpY6lLYtyHLjJG3DHTxJSfrK9UfE0va501b71frO1NaWtqU91boS6pPEEpUQNjt8KY29Oxo7SW2JE1htA7KESCEp+wcq1ZJIErQSdVt3u9urRBXEU+orZU5wq6wnIIIBGydudPHpt3TztbSvdkj9wKXdIw1SpN3CbjKb4JIA6otgqHCNz2d/tpjNqlp9S8zR7yWz/5pl0AuNyHrWZ0+6+2fmRR9LSk+vZpw90tq+Sqj6PuifVvCj78dJ+RFcl0kzrLBcmS7xHDTY9qJuo9wGF7moOpd/S0OJ633BseKmtvxzUm/wAdAy5GuDY8VRV4H5V59rSDq+ba0T59ygtwDxH0H0UpWklJ4CrJOVJO+NsU8xtN9a00bzNeujyUjiCx1bJPiG07fjmrqa2KDTvSE9ftZP2z0SRHhhjiaC2cqUcjtqKc8A57Kx3UVZx20M69DTSEobRb1BKUjAA4m+Qopl+Dl1VMfa1TYkIt8l4IkdlSFIwvKVZxlQxjzx5ZpvUhLiChaQpKhgpIyCPClvUf+p9Pf86v0LpkWVBtRQkKUBsknAJ8M91MuQKehoEOLNva48VhlQlBsFDYSQnhB4du7ypupP0I9Mcm3oSIjbKfSQSpL3H2+EZTjA28/wAqbnHEMtqccUEoSMknkBTPo1zJjECM5JkuJbabTxKUo4AFL1qiP6knN3y4tqbiNHigRVjl/urHifZHdz54xrjNr1pMTMkIIskdeWGjymLB9c/UHcO8+Q3a6nAq9I77DenVocebbWpWUpUsAqABzjPhTOy62+0h1paXG1gFKkEEKHiCKWukZlp3TjhcabWQsAFSQcc/GmZtCW0JQhKUpSMBKRgCrfWBRZjSh0jFRuDhQIi1lHVI3SVI7GcZwPHntzoqI92gr6R1tJlNlxURbITvnjBQSPyNFMgant6XtXWJZkzEcbxylt4pSMIVyHd545040m6nuCGdYWNBjy1lt3m2wpQVlKuRHPHf4U4LQl1tTahlKhwkZxsaZcgWNGHhk30q2Ambk7Y7ArB5xetZ64jJUmxxV8MhwbGW4P4aT/KPaPw55wvWOzOybrdrTbSqPGU+kSpaHVFSGgkYaTknCjvv3DfvAPo8OHHt8VqJFaQyw0kIQhI2SBVy8UbG20NIS22lKEJACUpGAAOQArKiisBS6S1y06eV1CGFN8XbLiyCDg4xgH400xy8WGzIS2l7hHGGySkHyJAOKXOkUZ0y7t7Y+RpnrV9YFhgk9IboydoCv1N0VyRG7h/eQ8VSIpbEVRIDKgSjLeE54ufLf8qKZDdqN1KNY6fSc5Liv0ro1ZqlMZ8WWDIS3LdTxPO8yw2e8D2lnklPefIGl/pFhm86jt0Ji6XWI51g4jGiLUUAJJPAQnJ5jOCcZ8qurTolvS0BQj3VhhS8l6W4wEuuqJ3Kl8QOd6vjUC90ZXKfb5l2iuWGeInXFRkBJUpTgwBxZwSSnBJI5+WK9B+nW/ag3JPmYqz8hSTYoqn5E4x9QsRXBIU3wpdwXgACF777/tV6mzXNXO7dd/WuJ+Qplq0XP9oYQ9cSke9GcH7VA1JauRlhPvJUPmKrBY7hjdPXfesgftUKsr/t2hTn3m6fmayK3pBl2S62Fz/EhyX0bIJIKkpPrY7+7em6NIgRmG2Y62WmUAJQlOyUjuArzbXtvuMaKn0bTbLMUtqDj6pIWsrIOE7k4T4nnTPG0cqc02q4R7fb+yOKPCaClA45F1Qz+AH21qyagrrFqa23jpIliFLQ4gRltdocPEoFHq59b1Ty8KKmyWJ+368fUhq2oCYwKlYcccUgqGO0o7K258tztRUyFveo1+k3WNMgw4g9D6wNl1/PHxAjJGNu6uD0K+zO1eLO7PPPqkzWw0P+uBn40UVkWLL8qMgIRpnqEjbCEIVj8FVmZqz/AJlqWn7vKvkqiigxVJi/xI5a+20u1gZdsB7UwN/0biPnRRQLus2rFPt+89Ul9tScNpKwQgntbDyzVnCjSLhGSzYHbhFiIylLrr/AlI+qjBJ+NFFX4Le2aWchyxNk3edKlFIQpZKUhSRyBAHKiiioP//Z", "Tubular scaffold": "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCABIAEgDASIAAhEBAxEB/8QAHAAAAwEAAwEBAAAAAAAAAAAAAAUGBAIDBwEI/8QAPRAAAgEDAwEEBwQHCQEAAAAAAQIDBAURAAYSIRMxQVEHFCJSYXGRIzJCgRUWgqGiwdEXJkNGU2JykpSy/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAH/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwD9A7pu9Raavb8iPL2VRdI6SVFbAYSRuoz8A3E/lp/zb3j9deaekjfu2YUtlNJeKeOro7xR1DwyK6sEScB2AI6gAnqPLVJ/aVs/2M7go15rzXlyHJckZGR3ZB0FPzb3j9dAdiccj9dTqekLaT924rd+cmP5a7V31tbkD+sNs7/9caDRVbgWAW+dWIpakSM7Mp5AKpIwPnrXJXSJdYqL8LwSSls9QVZRj+I/TUDX7qsJtFqh/TFD2kaSq69sMqSDgHyJ07k3tth9yxMNwWriKSVSTUqACZEOO/vwDoK3m3vH664moVZUiMuJHBKrnqwGM4+WR9dKBvHbZ/zBaf8A1x/11kk3RYZL1SyLe7WY0p5suKqPAJZOmc/A6B5PcBBV0tK3MvU8+JHcOK5OdGkpvtpr9z22nprpQzyrDUNwiqFZskKAMA9TjJ/I6NAo9LVktlXtxrvU0FNNW0E1M0VQ8YaSNPWIywBPcCO8aqLpZKe4SrUIz0tbESIqqHAdevcfBlPipyNQ3pn3jRWrbdfZ5opGlqoMLJnCo49tR17/ALvhnTeD0g1VZEssO2rgQ4DAESA9evhGdVDmG5vRSpS3uGCF2PGKrRfsJz4Dr9xv9rdPInXKtpoLrc4rc0ETU9OVqKkFBhmz9mh/Mcj8FXz0lrd31/qknrG1KiSFhwaOUvh8nAXrFjqSB+esFlq9z2NClPYJqiOVg7ROWHB/Eq5GeIAACnPcMHQYazZe3v1eoR+hqHNU0stRiIfbOucFvPB8D007s+07JtzeNRBS22206VNNJLThIVDY5rzTGO5T1GPB/hqHum9NxQ2OjJ29G0aTmmi4Sknk7EHn7hyQOJHjkkDTkbk3FuXcDR0235aS522IShaiMxge31GS2CG9pTgnIOfLQelNb6JvvUdKfnCv9NT9z2dt28bigavslvqOxpC684RgHngHA+BP11wpLruy40sVVTUVtEUqhlLN1x5Ec+hHcR5jWNG3wdyh1ispjSnQTRuzKWQuxHFhnByD4HpordDtGwUu6KWSms1FC9PAalGjiAxLy4K+fMKXA/5HRrLFfNwQ7rkFbtlmgFKEaShqROyLyypIIX7x5dO8cfHRqDb6RrNQ3jZ93NXRwVEtPQVL07yIGML9k3tLnuPxGnVnqDVWihn5E9pTRP8AVAdR3pgvUtm21I8c1xpw/GJpIURoGDuqssmepJXlgL56V7aNcdl2WVbdfpjPR08cJmu4jR3ZAFwqPnj44wDgddEX5U3K7BQC1NbyGPTo05HQfsqc/Nh5aY8kiILlUAPexxqOodqVMNNHE9noXcDLy1FzmkMjn7zEBcZJ662xbXkyAbbtuP50rzH+IjQTt6e2Cz0FZDcKWkqgZA8yuntqHYKrjPVc58j5EadUu76Bb2VudZRU8vq/ZK8U4kimbmDlCPE5Hsnr8+/UNuHYswt1NU0EVsPrU5aeFaVUJKOw7RCTgSAdxOB0Hz1V022L9WbgudFfr56xbjSoKc00aRyMvM9HHAgEEZBHXJz07tUM6PcVut91npY5Z5KasJqIezppW4y/4iABfH74/b0Rbrt0W556aoWtpjNBCqSVFK8UeQZCcswAXvGM4z4Z66xXnbVyo4Xkgrbvc4Ew8INS5npXAwCAMdop6g/jAY45a52C32DcrVlUIDVU8iwDsqieSTiSmWVwzd4JwQR0xoKCkYPfLiwIOIqdR1z4Of56NJLHs+227cdxuNsEtvMciQNDTkCKROAYqVIOOrZyuDo1FNd0XG02u2NVXiIyQRZlUimaYoygkMMA8SPeOMeeo70cXipqdt2Nv0Jdp4qChWmgKRIqO4yruGZwCMAKD8W89P8A0mC7ts25x2iCOoklp3ieLg7yOGHEBAvjk956DSb0a2zcU2zqD1i6LakUyqlNT0sTsiiRsZdiwJ/IaorRcrxKcR2Ax/GorY1/cobXL+8chBEVoph5s0suP3KNdY24z9am+Xuo8x6yIgfyjVdfRtSzE5lozUnzqZpJf/pjqDzK+XDcFJbxS1V4t8YgkeeCSKBQzxdq3NPafpJ09kHoRjqeuKeh3DZ7rdHeHc1xrs0yEmkT28lmPFhHHlcdOhwQSR8tFz9HFgqxabfLC2IJpJkn7TjUch7QIYAZwT4+HTTO00Viod5XpreaSO5VEEEtZHG32h6vhmGegPTVR0tDRz91p3JXfGeWRQf+8ij92p59tV013q7ltm0LYrpBKI+3qJQI3UqvJXQKwlU9TyU5z+Lpr0nRqKldlV99qay8RXu2wUzrOCJqWQvDI4UKwBJyMYHQjx79Gnlpp6ynhnFa1K0j1EkimnVgCrHIzy/Fjv8ADRoGAVwc8T066S7SguUVkjiuNrS2zJJLxp0nWXCFyVJZQBk57h9dGjQOeD+6dHB/dOjRoM09oo6qtpq6ehglq6Tl2E7xgvDy6NxPeM+OtPZHOeHU+OOujRoDg/unRwf3To0aA4P7p0aNGg//2Q==", "Frame scaffold": "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCABIAEgDASIAAhEBAxEB/8QAGwAAAwADAQEAAAAAAAAAAAAAAAUGAgMEAQj/xABDEAACAQMCAwQFBgkNAAAAAAABAgMABBEFEgYhMQcTFEEiMlFhcRYkNIGxshUXQkVkdJGh0SMzNVNWYmNzg4SUotL/xAAVAQEBAAAAAAAAAAAAAAAAAAAAAf/EABURAQEAAAAAAAAAAAAAAAAAAAAB/9oADAMBAAIRAxEAPwD6Pn4mSDiYaGbZ8+F8UZtwxjLDAHn6pz8RW6a5h1nR47q1vbi1gmCSR3MSgPtOMEBgcZzjmPPyqduoLx+0g3AiVYvBdwjGdCx9Fm3hQdy8ztORz9Eg9aZWySLwLai5JdvCRbtzBieS9SAM/HA+FB0eIsv7UMP9eD/zWm/i03UbCezn4j3pMAMtPEChDBgRtA55FbLvSrUWlsTZWAlaVFDC3UqM+41v/AWeosD/ALJf40EtccG6Pd2U0DcSxpJM8jtLFIq+vKknq7iMjZjPvyedbPkxaDA+XepY6/T+re31v3dPdVFNw4k0TxMLDa6lT8yTz+ugcOIABs03AGPoK/xoB7izdiw4lKAn1VmhwPhlaxle2ZGUcTTgsMDZLCWBPsGzrWR4cU/k6b/wE/jXDPo1kvDadzYWMfogswhAI9LquByOaBxaXkNtNBpT3Es113PeBnXnIoIBckDGckezr0orz89248vCP99KKCXksJLftGm1Wa2uIrEQMpmeJBCJO6XMhfOQNo2cxzORnA5uJGB4IiKkH5pHzByOg9lHaDJFHwZq5l24a3ZQGbbknkAD7c1y2kqv2dQSpIJVNmrBwQd3TnQOr76NZf58P2imNJprGKCGykV58iaLk0zsDk+wnFOaAooooCklw2OF9w/q1+8Kd1M3VrGOF1uQ8wbu0bHettPMfk5xihTX8+W/6o/30orjTV7WTi1dNVJ/ExWW9mwO7CswI55zn0D5UUGHHe35NXAdo1UyRAtI4UKDIo6lW+wn2c65Wdm7PS72/hz4Qnut4baM8uYAB+oCqqpjU5XPZ88jszMbEEsxyScDnmga330OyP8AjwfeFMqQ3Ud8trYPLdQtH4i3yiwkH1hjnuP2U+oCiiigG5A/Cpq+OOBVbp82jP71qkf1T8KjtRt7leB1m8fIYxbxN3fdpjGV5Zxn680HJa3Am7V5vQz3VkIATjK4UOSD7DvHog7uWSACDRTbT9Flg4wu9SeAbJlBSV5IyT6CA7V2blAxgndz9nSigZtxDajiEaF3cxuTALgvgbApJAGc5z6J8qT6wdvZrKfZp6/YK550uvxmJePZXAto7PuEmcDYWwzkqfMHOD5ggciDkGrXHedlszt3YPgFBMcgkToByYcmHvFA81NsaZp/6zaj/utOKR2bS65DaMLeS3somjlVphtkmK81wvVVyAcnmcdPOvdd4x0fhu4gt9SneKScExARs2/Hsx78D4so8xQO6Klx2lcMG4SD8I+k4Uhu6coAf7wGPic4H1HHZfcZaVp9zLbzm63xSPG+y2dsMsQlPQc/RIORmgdSfzbfA1J6q2OzZW/RIftWnWj8R6dr015BZSs72biOZWQrgkZHXqOR/ZU9xsLvR+E7u2EIuLEKiJKrAPAN64DA+sByGRz93nQU7/0vZ/q033oqK8Jzqtkf0ab70VFBKC27vtQku3jmEBgZdxt3wZO7X8vONu0HlgDceQJBIy1/dc9k8y2kEjSGwQLEsTBs+jy24yD7sUUUFfpizLYwCcrv2LnapHkPIk86m+K4uJHv+90zRtI1KCJE7tbsgSbjuLYJ6DcsJ8uaj4gooJ+K34qe8uIYOD9Ct3iRmMkkClJWYEKFbIzgYzy6DB68n2raXrl1dC5t7PS+/CRMsstshZWMbiZWJJODtiXI8j5gUUUGzg631+3vLo6rp9naxSorboY40aRxyBbYxy231vIYAUkZrd2i6Xfavwle2mnJJLcPs2woVG/+UUnmfYAT1FFFAyZpE1myTuJWjW2lVpQBtViY8A885OD+w0UUUSP/2Q==", "Aluminium scaffold": "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCABIAEgDASIAAhEBAxEB/8QAGwABAAIDAQEAAAAAAAAAAAAAAAUGAgMECAf/xAAyEAABAwMCBAUDAwQDAAAAAAABAgMEAAUREiEGEzFBFCJRcYEHMmEVI4IIUnKRM0JD/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAH/xAAWEQEBAQAAAAAAAAAAAAAAAAAAEQH/2gAMAwEAAhEDEQA/APVNKUoFVyddZL1zfhIDzjbSgOTBUOcryg5cUcBtOTgYIJxVjr4B9ZXfqu9fZ7HCrEtuyIUnS/a4yVylL0JKgVZ1DfppxQfV7c8mKylpLUqKpJUP2XObjzH7kK8xx6gfNSSL1ymlOurjvso+5xpYSpH+SFHI/wB5/FeSZ31D+ovCctTQvd3jxkobCWbrby8wohCckFST1OScdyalbR/UNxE48kz7FYLy4SNLsZ9Tb6QOzYWVBJ2zsOtWJXrGHMZnxkSY6itpwZSSkpJ+Dgit2RUJwTcDduFbdcC1IZMprnFuQvU4jUScKPcjPWpuopSlKBSlKATgZNVFuTb7w9IcVb71OBfUlLRQtLBAxggEhBB67kn2qdvDheS1bmyQuWSlRHVLQ+8/6wn3UKqN4XIamvl3iAM2xLy0rgRXGmH0Y75UcrGP+o0n/LpQSMVarTEbERKCtermWfOvbUdkYzoOP4H8fdXFFj22SJ06FYYUR4y20vLcS2iQghSAAU6cA+5367g1P8IPQnbEwuEtDiDkakjClbnBUMDBxg7iq1fGo8iRNfiWxDs1uanTNbUjKN0bKJGkjthRpBaeEZjU2wRltOtO6ctqLZ2SoEgj3FTFVThFb0SJBcfS2gTEFpxLZyhLyc4I90gj+Iq11MClKVQpSou/ySI6ITbnLdmEt6845bYGXF57YTnf1IoMIL7ThlXp9YSyoaGVK6BlJPm/kcn8jTUbZnZz3j5Eewso1y3fNLfDa3O2cBKsDt17dBUjBZFzU0/y+XbmMeEZxjmY6OEen9o+fTFdduEQXKRCUblFfcku4fJkhC/Of+JKDpUR8b9jQcVqaiG2Mqvch6zyF6koCCA2s61HlFf/AK4O2hWO+B3rdFQVt3JblmdSWZ7aEPjS02McvBS0pXlG4zkHcnrjFTHBcGJJshcdb8UpTjzSlyE6lKSFkbhXTPUjA361CXOF+kCfJipleHampHKddyyTlvARleQe2ClQPpQS/CwRc+GXISAuO+064pvWgJKSHCULATsRkDcfkVZLfL8fCbf0lClDC0HqhQOFJ+CCPiq7whGVK4ZivsIcjSULcW2HuqcqJKVYJ8p9PY7EVJ22WlNwdbKS0JBKlNq6tvJA1p+RpUPXBNBMUpSgGqyzCf4gvMiXJQkWxGGWRqz4hKTlWR2SVjf+7QntnMpfpLzMNDEYO8+W4mOhaEFXK1dVnHQAAnJ2zgd67ozDcWO2w0jQ22kIQn0AGBQbKrMeNInNTGkzre4z4p4KjSIwcCf3FdcKB/O471ZqofDfB9k4gjT7jeOFUxZsmdK5niUFLjqearSrr0KcY9tqDm4burlsgqjQpsZTyH3NUd9YDCEk51cwnUnvgeY7dO9YsLRcETpUpuc7LTOSgLa/cjJypvITg6cepOD6msfpvYbTd+HUSoUx/wAKXFJQGAlrYbbkDOdvX81YLZ9P7bF/UBcB+qJlSlPtiTqXyWyE4b8yjqwUk5/NVHVwQpKrCkpUVAPOjJGOiyMfHSuq9Wt2QEzISw3MYKVpyMh0JOdB98kA9tR6gkVycGWiVY4U6E/EixYyJ76obcb7RHUrKCR2O5yKsFRWqJJbmRmpDRyh1IWnPXBpWuDDVC56eYFNOOqcbRpxywrBI67+bUfnHalB00pSgU2NKUEPY48SBKuMCFGbisMuI0tNN6EJBbB8oG3XPTvUxSlAoKUoFKUoP//Z"}; // 72 px JPEG: img ringlock bay (ops/test/image29.png), eq-tubular, items/FR-H-17, eq-mobile-tower
function oB9Sc_(q) { var v = q ? String(q.ScaffType == null ? '' : q.ScaffType).trim() : ''; return OB9_SC_.indexOf(v) >= 0 ? v : ''; }
function oB9Arg_(d) { var v = d ? d.sc : null; return v == null ? null : v === '' ? '' : OB9_SC_.indexOf(v) >= 0 ? v : oFail_('BADINPUT|scaffold type'); } // null = keep as it is
function oB9Put_(db, qn, v) { // the quote's scaffold type -> true when written (no new revision: not printed on the quote)
  var q = find(db.rows('Quotes'), 'QuoteNo', qn); if (v == null || !q || v === oB9Sc_(q)) return false;
  if (db.headers('Quotes').indexOf('ScaffType') < 0) { oB4Col_(db, 'Quotes', 'ScaffType'); q = must(db, 'Quotes', 'QuoteNo', qn); }
  db.update('Quotes', q, { ScaffType: v }); return true;
}
// D10 (4 Dec, user): sector per project = one cell, Quotes.Sector (quote form: searchable list, default Construction); contracts and the track record read it
// from the job's quote (no Jobs column). Not printed on the quote (no new revision). List = Settings › QuoteSectors (comma-separated; blank = the standard list).
var OD10_SEC_ = ['Construction', 'Industrial', 'Petrochemical', 'Power', 'Commercial', 'Infrastructure', 'Other'], OD10_DEF_ = 'Construction';
function oD10List_(db) { var L = []; oUncell_(S(db, 'QuoteSectors', '')).split(/\s*[,;\n]\s*/).forEach(function (x) { x = x.trim(); if (x && L.indexOf(x) < 0) L.push(x.slice(0, 40)); }); return L.length ? L : OD10_SEC_.slice(); }
function oD10Def_(db) { var L = oD10List_(db); return L.indexOf(OD10_DEF_) >= 0 ? OD10_DEF_ : L[0]; }
function oD10Sec_(q) { return q ? oUncell_(q.Sector == null ? '' : q.Sector).trim() : ''; }
function oD10Arg_(db, d, q) { // typed sector -> the list's spelling; '' = cleared; null = keep as it is; an unchanged old value stays even if no longer listed
  var v = d ? d.sector : null; if (v == null) return null; if (typeof v !== 'string') oFail_('BADINPUT|sector'); v = v.trim(); if (!v) return '';
  var L = oD10List_(db), i = L.map(function (x) { return x.toLowerCase(); }).indexOf(v.toLowerCase()); if (i >= 0) return L[i];
  return q && v === oD10Sec_(q) ? v : oFail_('BADINPUT|sector');
}
function oD10Put_(db, qn, v) { // the quote's sector -> true when written
  var q = find(db.rows('Quotes'), 'QuoteNo', qn); if (v == null || !q || v === oD10Sec_(q)) return false;
  if (db.headers('Quotes').indexOf('Sector') < 0) { oB4Col_(db, 'Quotes', 'Sector'); q = must(db, 'Quotes', 'QuoteNo', qn); }
  db.update('Quotes', q, { Sector: v ? "'" + v : v }); q.Sector = v; return true; // D10b (CR): text mark for the sheet only ("1/2", "3-4" would turn into dates); the cached row keeps the plain value
}
function oB9Blob_(id) { var k = String(id).slice(3), b = OB9_IMG_[k]; return b ? Utilities.newBlob(Utilities.base64Decode(b), 'image/jpeg', k + '.jpg') : null; } // 'b9:<type>' -> picture for a PDF cell
function oB4VatLock_(db, q, jn, p) { // a VAT change once an advance PI / an invoice is made would put the documents out of step
  if (!('VATPct' in p) && !('VATIncl' in p)) return;
  if (oCtPis_(db, String(q.QuoteNo)).length) oFail_('VATLOCK|PI');
  if (jn && db.rows('Invoices').some(function (i) { return String(i.JobNo) === jn && String(i.Status) !== 'Cancelled'; })) oFail_('VATLOCK|INV');
}
function oCtQn_(j) { return j.QuoteNo == null ? '' : String(j.QuoteNo); }
function oCtPis_(db, qno) { return db.rows('Proformas').filter(function (p) { return !blank(p.PINo) && String(p.QuoteNo) === qno && p.Status !== 'Cancelled'; }); }
function oCtMoney_(db, j, q, pis) { // value, advance, PI, paid, set off (all numbers or null)
  var v = oCtValue_(db, j, q), pct = oCtPct_(db, j, q), no = pis.map(function (p) { return String(p.PINo); });
  var paid = r2(sum(db.rows('Allocations').filter(function (a) { return a.DocType === 'PI' && no.indexOf(String(a.DocNo)) >= 0; }), function (a) { return num(a.Amount); }));
  var set = r2(sum(db.rows('Invoices').filter(function (i) { return String(i.JobNo) === String(j.JobNo) && i.Status !== 'Cancelled'; }), function (i) { return num(i.AdvanceAdjusted); }));
  var p = pis[0] || null;
  return { value: v, advPct: pct, adv: v == null ? null : r2(v * pct), paid: paid, set: set, pi: p ? { no: String(p.PINo), status: String(p.Status || 'Draft'), amount: num(p.Amount) } : null };
}
function oCtLines_(db, qno, M) {
  var items = {}; db.rows('Items').forEach(function (i) { items[String(i.ItemCode)] = i; });
  return oQLines_(db, qno).filter(function (l) { return l.Selected === 'Yes'; }).map(function (l, i) {
    var it = items[String(l.ItemCode)] || {}, dim = typeof qfDimTxt_ === 'function' ? qfDimTxt_(l) : '';
    var o = { id: String(l.LineID), n: num(l.LineNo) || i + 1, desc: oUncell_(l.Description || it.Name || ''), size: oQeSizeOf_(l, items), unit: String(l.Unit || ''), qty: num(l.Qty),
      months: blank(l.Months) ? '' : num(l.Months), fab: String(l.NeedsFab) === 'Yes' };
    if (M) { o.rate = num(l.Rate); o.amount = lineAmt(l); }
    return o;
  });
}
function oCtQv_(db, q) { // version of a quote as offered in the picker: a revision / resend / other total or terms -> another number
  var n = String(q.QuoteNo);
  return oQHash_([q.Rev, q.Status, oCuQTot_(db, q, n), q.AdvancePct, q.CustID, q.SiteID, q.QuoteType].map(function (x) { return String(x == null ? '' : x); }).join('|'));
}
function oCt4_(x) { return Math.round(num(x) * 1e4); } // shares compared at the 2-decimal % shown in the form
function oCtLog_(db, a, r, t) { try { log_(db, a, r, t); return ''; } catch (e) { return 'LOG'; } } // audit line after a committed write: a failure is reported, not thrown
function oCtStaff_(db) { return db.rows('Staff').filter(function (s) { return !blank(s.StaffID) && !blank(s.Name); }).map(function (s) { return { id: String(s.StaffID), name: oUncell_(s.Name) }; }); }
function officeContractList(token) {
  var L = officeGate_(token, OQ_NEED_), a = oAcc_(L), M = oCanSeeMoney_(a), C = oQCan_(a), env = oEnv_(), db = env.db();
  if (!db) oFail_('BUSY');
  var cus = {}, sites = {}, qs = {}, stf = {}, fab = {}, has = {};
  db.rows('Customers').forEach(function (c) { cus[String(c.CustID)] = c; });
  db.rows('Sites').forEach(function (s) { sites[String(s.SiteID)] = s; });
  db.rows('Quotes').forEach(function (q) { if (oQNo_(String(q.QuoteNo))) qs[String(q.QuoteNo)] = q; });
  db.rows('Staff').forEach(function (s) { stf[String(s.StaffID)] = s; });
  db.rows('QuoteLines').forEach(function (l) { if (l.Selected === 'Yes' && String(l.NeedsFab) === 'Yes') fab[String(l.QuoteNo)] = (fab[String(l.QuoteNo)] || 0) + 1; });
  var rows = db.rows('Jobs').filter(function (j) { return !blank(j.JobNo) && oCtIs_(j); }).map(function (j) {
    var qn = String(j.QuoteNo == null ? '' : j.QuoteNo), q = qs[qn] || null, s = sites[String(j.SiteID)] || null, pm = stf[String(j.PM)];
    if (qn && oCtLive_(j)) has[qn] = 1;
    var o = { job: String(j.JobNo), quote: qn, custId: String(j.CustID), cust: oUncell_((cus[String(j.CustID)] || {}).Name || j.CustID), project: s && !blank(s.Project) ? oUncell_(s.Project) : q ? oUncell_(q.Subject) : '',
      type: String(j.JobType || (q ? oQType_(q) : '')), kind: oCtKind_(j), no: oUncell_(j.ClientWONo), date: oDay_(j.ClientWODate), pm: pm ? oUncell_(pm.Name) : '', status: String(j.Status || 'Awaiting order'), fab: fab[qn] || 0, sc: oB9Sc_(q) };
    if (M) { try { var m = oCtMoney_(db, j, q, oCtPis_(db, qn)); o.value = m.value; o.adv = m.adv; o.paid = m.paid; o.pi = m.pi ? m.pi.amount : null; } catch (e) { o.value = null; o.adv = null; o.paid = 0; o.pi = null; } }
    return o;
  });
  var out = { can: C, money: M, rows: rows, today: oDayOf_(env.now()), scTypes: OB9_SC_.slice() };
  if (C) {
    out.free = Object.keys(qs).filter(function (n) { return !has[n] && String(qs[n].Status) !== 'Cancelled'; }).map(function (n) { // ac1b: any quote without a live contract (Draft too: it may have gone out as a PDF)
      var q = qs[n], s = sites[String(q.SiteID)] || null, x = { no: n, st: String(q.Status || 'Draft'), cust: oUncell_((cus[String(q.CustID)] || {}).Name || q.CustID), project: s && !blank(s.Project) ? oUncell_(s.Project) : oUncell_(q.Subject), type: oQType_(q),
        advPct: !blank(q.AdvancePct) ? num(q.AdvancePct) : num(S(db, 'AdvancePct', 0.5)), qv: oCtQv_(db, q), sc: oB9Sc_(q) };
      if (M) { x.total = oCuQTot_(db, q, n); x.vat = oB4Mode_(q); x.cash = cashOk_(q); }
      return x;
    });
    out.staff = oCtStaff_(db);
  }
  return out;
}
function officeContractGet(token, no) {
  var L = officeGate_(token, OQ_NEED_), a = oAcc_(L), M = oCanSeeMoney_(a), env = oEnv_(), db = env.db();
  if (!db) oFail_('BUSY');
  var j = oCtRow_(db, no), qn = String(j.QuoteNo == null ? '' : j.QuoteNo), q = qn ? find(db.rows('Quotes'), 'QuoteNo', qn) : null;
  var cu = find(db.rows('Customers'), 'CustID', j.CustID) || {}, s = find(db.rows('Sites'), 'SiteID', j.SiteID) || null, pm = blank(j.PM) ? null : find(db.rows('Staff'), 'StaffID', j.PM);
  var cl = oCtClosed_(j), lines = q ? oCtLines_(db, qn, M) : [];
  var o = { job: String(j.JobNo), quote: qn, custId: String(j.CustID), cust: oUncell_(cu.Name || j.CustID), project: s && !blank(s.Project) ? oUncell_(s.Project) : q ? oUncell_(q.Subject) : '', site: s ? oUncell_(s.Address) : '',
    type: String(j.JobType || (q ? oQType_(q) : '')), kind: oCtKind_(j), no: oUncell_(j.ClientWONo), date: oDay_(j.ClientWODate), pm: blank(j.PM) ? '' : String(j.PM), pmName: pm ? oUncell_(pm.Name) : '',
    status: String(j.Status || 'Awaiting order'), notes: oUncell_(j.Notes), closed: cl, ev: oCtEvX_(db, j), money: M, can: oQCan_(a) && !cl, cor: oQCan_(a) && oB31Can_(a) && String(j.Status) !== 'Cancelled', lines: lines, qStatus: q ? String(q.Status || '') : '', today: oDayOf_(env.now()),
    fab: lines.filter(function (l) { return l.fab; }).length, lists: { status: uiList_(db, 'JobStatus'), sd: uiList_(db, 'SecDepStatus') }, staff: oCtStaff_(db), sc: oB9Sc_(q), scTypes: OB9_SC_.slice(), sector: oD10Sec_(q) || (q ? '' : oD10Def_(db)) }; // D10
  if (oStSee_(a)) o.ch = oChOfJob_(db, o.job); // C5: this job's challans (no prices), for logins that see Stock
  if (M) { var b4 = oB4Out_(q); o.vat = b4.vat; o.cash = b4.cash;
    var m = oCtMoney_(db, j, q, qn ? oCtPis_(db, qn) : []);
    o.value = m.value; o.advPct = m.advPct; o.adv = m.adv; o.paid = m.paid; o.set = m.set; o.pi = m.pi;
    o.sd = { amount: blank(j.SecDepAmount) ? 0 : num(j.SecDepAmount), cheque: oUncell_(j.SecDepChequeNo), status: String(j.SecDepStatus || 'None') };
  }
  return o;
}
function officeContractMake(token, d) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) {
    d = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    oQRevFix_(env, db, String(oQRow_(db, d.quote).QuoteNo)); // CR10: a half-saved revision is completed (-> Draft) before the Sent check
    var q = oQRow_(db, d.quote), qn = String(q.QuoteNo), ex = oQJob_(db, qn);
    if (ex && (oCtLive_(ex) || String(ex.Status) === 'Closed')) oFail_('EXISTS|' + ex.JobNo);
    if (String(q.Status) === 'Cancelled') oFail_('QSTATE|Cancelled'); // ac1b: any other status may take the client's order
    if (typeof d.qv !== 'number' || d.qv !== oCtQv_(db, q)) oFail_('STALE'); // the quote changed since the picker was shown
    if (OCT_KINDS_.indexOf(d.kind) < 0) oFail_('BADINPUT|order kind');
    var wo = oQeTxt_(d.no, 60, 'order no.'), wd = oCtDay_(d.date, env, 'order date');
    var pm = d.pm == null || d.pm === '' ? '' : (typeof d.pm === 'string' && find(db.rows('Staff'), 'StaffID', d.pm) ? d.pm : oFail_('BADINPUT|project manager'));
    var qp = !blank(q.AdvancePct) ? num(q.AdvancePct) : num(S(db, 'AdvancePct', 0.5)), pct = '';
    if (oCanSeeMoney_(oAcc_(L)) && d.adv != null && d.adv !== '') { var p = Math.round(oQeNum_(d.adv, 0, 100, 2, 'advance') * 100) / 1e4; if (oCt4_(p) !== oCt4_(qp)) pct = p; }
    var bp = oCanSeeMoney_(oAcc_(L)) ? oB4Patch_(db, q, oB4Args_(d)) : {}; oB4VatLock_(db, q, ex ? String(ex.JobNo) : '', bp); // B4
    var b9 = oB9Arg_(d); // B9
    var tot = oCuQTot_(db, q, qn); if (typeof tot !== 'number' || !isFinite(tot) || tot <= 0) oFail_('NOTOTAL');
    oQeRate_(env, L);
    oCtUp_(db);
    if (Object.keys(bp).length) { oPeBump_(env, [qn]); oB4Cols_(db, bp); uiPutRow_(db, 'Quotes', q, bp); oB4Refill_(db, bp); oQPdfStale_(env, db, qn, true); tot = quoteTotals(db, qn).total; }
    var jn;
    if (ex) { // ac1b: the quote already has a job (made by a challan, or a cancelled contract): the order goes on that row, no second job
      jn = String(ex.JobNo);
      var pt = { ClientWONo: oCell_(wo), ClientWODate: wd, OrderKind: d.kind, AdvancePct: pct, ContractValue: tot };
      if (pm) pt.PM = pm;
      if (String(ex.Status) === 'Cancelled') pt.Status = 'Awaiting order';
      uiPutRow_(db, 'Jobs', ex, pt);
      if (String(q.Status) !== 'Accepted') db.update('Quotes', q, { Status: 'Accepted' });
    } else jn = quoteToJob(db, qn, { woNo: oCell_(wo), woDate: wd || '', pm: pm, extra: { ContractValue: tot, OrderKind: d.kind, AdvancePct: pct } }); // one row write (ContractValue stays the sheet formula live)
    var s9 = oB9Put_(db, qn, b9); // B9: on the quote
    var w = oCtLog_(db, 'Contract made', jn, qn + ' · ' + d.kind + (s9 && b9 ? ' · ' + b9 : '') + (wo ? ' ' + wo : '') + (pct !== '' ? ' · advance ' + r2(pct * 100) + ' %' : '') + (Object.keys(bp).length ? ' · VAT ' + oB4Mode_(q) + (cashOk_(q) ? ' · cash' : '') : ''));
    return w ? { job: jn, warn: w } : { job: jn };
  });
}
function oCtPdfOld_(db, jn, und) { // und: undo list filled as it goes (CR run 11). Documents of the job still open (Draft) that print the WO no.: their PDF link is cleared (old URL kept in the Log)
  var n = 0, nos = [], clr = [];
  [['Invoices', 'InvNo'], ['Challans', 'ChallanNo'], ['Notes', 'NoteNo']].forEach(function (t) {
    if (!db.hasTab(t[0]) || db.headers(t[0]).indexOf('PDF') < 0) return;
    db.rows(t[0]).forEach(function (r) {
      if (String(r.JobNo) !== jn || !(blank(r.Status) || String(r.Status) === 'Draft')) return;
      nos.push(String(r[t[1]])); clr.push([t, r]); // CR run 3: all of them, not only those this read showed with a link
    });
  });
  oPeBump_(oEnv_(), nos); // first: a sheet-panel PDF of one of them being made right now does not keep its link (also those with no PDF yet)
  // CR run 11: undo kept as it goes; a throw part way puts back the links cleared so far (the contract is not written yet) and rethrows
  var u = und || [];
  try {
    clr.forEach(function (c) { var t = c[0][0], no = String(c[1][c[0][1]]), was = oPdfNow_(db, t, c[1]); if (was) { log_(db, 'PDF out of date', no, 'WO no. of ' + jn + ' changed; old PDF ' + was); u.push([t, c[1], no, was]); } db.update(t, c[1], { PDF: '' }); if (was) n++; });
  } catch (e) { oPdfUndo_(db, u, 'WO no. of ' + jn + ' not saved'); throw e; }
  return n;
}
// CR run 11: the contract write threw -> the links cleared for the WO change go back, only when a fresh read shows the WO no. as it was
function oCtPdfBack_(env, db, u, jn, wo0) {
  if (!u.length) return;
  var s = function (x) { return blank(x) ? '' : String(x); };
  try { var d = env.db(); if (!d) return; var r = find(d.rows('Jobs'), 'JobNo', jn); if (!r || s(r.ClientWONo) !== s(wo0)) return; } catch (e) { return; }
  oPdfUndo_(db, u, 'WO no. of ' + jn + ' not saved');
}
function officeContractSave(token, d) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) { return oCtSave_(env, db, L, d, false); });
}
// B31: the same save, as a correction (cor = true): after a PI / invoice / payment, on a Closed contract, advance % + VAT / cash too; reason + before -> after in the Log
function oCtSave_(env, db, L, d, cor) {
    d = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    var j = oCtRow_(db, d.job), jn = String(j.JobNo), M = oCanSeeMoney_(oAcc_(L));
    if (typeof d.ev !== 'number' || d.ev !== oCtEvX_(db, j)) oFail_('STALE');
    if (cor ? String(j.Status) === 'Cancelled' : oCtClosed_(j)) oFail_(cor ? 'CANCELLED' : 'CLOSED');
    var why = cor ? oWhy_(d.why) : '';
    if (OCT_KINDS_.indexOf(d.kind) < 0) oFail_('BADINPUT|order kind');
    var wo = oQeTxt_(d.no, 60, 'order no.'), wd = oCtDay_(d.date, env, 'order date'), notes = oCtNotes_(d.notes);
    var pm = d.pm == null || d.pm === '' ? '' : (typeof d.pm === 'string' && (d.pm === String(j.PM == null ? '' : j.PM) || find(db.rows('Staff'), 'StaffID', d.pm)) ? d.pm : oFail_('BADINPUT|project manager')); // the PM already on the contract stays even if its Staff row is gone
    if (typeof d.status !== 'string' || (d.status !== String(j.Status || '') && uiList_(db, 'JobStatus').indexOf(d.status) < 0)) oFail_('BADINPUT|status'); // an unchanged status stays even if no longer listed
    var p = { ClientWONo: oCell_(wo), ClientWODate: wd, PM: pm, Status: d.status, Notes: oCell_(notes) }, lg = { ClientWONo: wo, Notes: notes };
    if (db.headers('Jobs').indexOf('OrderKind') >= 0 || d.kind !== 'WO') p.OrderKind = d.kind;
    if (M) {
      var qn = String(j.QuoteNo == null ? '' : j.QuoteNo), q = qn ? find(db.rows('Quotes'), 'QuoteNo', qn) : null;
      var cur = oCtPct_(db, j, q), pct = Math.round(oQeNum_(d.adv, 0, 100, 2, 'advance') * 100) / 1e4;
      if (oCt4_(pct) !== oCt4_(cur)) { if (!cor && qn && oCtPis_(db, qn).length) oFail_('PIMADE'); var qp = q && !blank(q.AdvancePct) ? num(q.AdvancePct) : num(S(db, 'AdvancePct', 0.5)); p.AdvancePct = oCt4_(pct) !== oCt4_(qp) ? pct : ''; }
      var sa = d.sdAmount == null || d.sdAmount === '' ? '' : oQeNum_(d.sdAmount, 0, 1e9, 2, 'deposit amount');
      if (typeof d.sdStatus !== 'string' || (d.sdStatus !== String(j.SecDepStatus || 'None') && uiList_(db, 'SecDepStatus').indexOf(d.sdStatus) < 0)) oFail_('BADINPUT|deposit status');
      if (d.sdStatus !== 'None' && !(sa > 0)) oFail_('BADINPUT|deposit amount');
      p.SecDepAmount = sa === 0 ? '' : sa; lg.SecDepChequeNo = oQeTxt_(d.sdCheque, 40, 'cheque no.'); p.SecDepChequeNo = oCell_(lg.SecDepChequeNo); p.SecDepStatus = d.sdStatus;
    }
    var nv = function (k, x) { return k === 'ClientWODate' ? oDay_(x) : String(x == null ? '' : x).replace(/^'/, ''); };
    var cur = function (k) { return String(j[k] == null ? '' : j[k]); }; // text fields: compared as text, a literal leading apostrophe counts
    var ch = Object.keys(p).filter(function (k) { return k in lg ? !(cur(k) === String(lg[k]) || cur(k) === p[k]) : nv(k, p[k]) !== nv(k, j[k]); });
    var q4 = M && !blank(j.QuoteNo) ? find(db.rows('Quotes'), 'QuoteNo', String(j.QuoteNo)) : null, bp = q4 ? oB4Patch_(db, q4, oB4Args_(d)) : {}; // B4: VAT / cash on the contract = on its quote
    if (q4 && !cor) oB4VatLock_(db, q4, jn, bp);
    var b9 = oB9Arg_(d), q9 = blank(j.QuoteNo) ? null : find(db.rows('Quotes'), 'QuoteNo', String(j.QuoteNo)); if (!q9 || b9 === oB9Sc_(q9)) b9 = null; // B9: scaffold type = on its quote (any contract editor)
    if (!ch.length && !Object.keys(bp).length && b9 == null) return cor ? oFail_('NOTHING') : { ok: true, same: true, old: 0 };
    var qq = oCtQn_(j) ? find(db.rows('Quotes'), 'QuoteNo', oCtQn_(j)) : null;
    var cl = ch.map(function (k) { if (k === 'AdvancePct') return 'advance %: ' + r2(oCtPct_(db, j, qq) * 100) + ' → ' + r2(num(blank(p.AdvancePct) ? (qq && !blank(qq.AdvancePct) ? qq.AdvancePct : S(db, 'AdvancePct', 0.5)) : p.AdvancePct) * 100); var a = k in lg ? String(lg[k]) : nv(k, p[k]); return k + ': ' + (nv(k, j[k]) || '–') + ' → ' + (a || '–'); }), bpb = Object.keys(bp).length ? JSON.stringify(oB4Out_(q4)) : ''; // B31: before values, taken before the write
    var pis0 = oCtQn_(j) ? oCtPis_(db, oCtQn_(j)) : [];
    oQeRate_(env, L);
    oCtUp_(db); j = must(db, 'Jobs', 'JobNo', jn);
    var patch = {}; ch.forEach(function (k) { patch[k] = p[k]; });
    var cu = [], wo0 = j.ClientWONo, old = ch.indexOf('ClientWONo') >= 0 ? oCtPdfOld_(db, jn, cu) : 0; // CR7 rule: before the write
    try { if (ch.length) uiPutRow_(db, 'Jobs', j, patch); } catch (e) { oCtPdfBack_(env, db, cu, jn, wo0); throw e; } // CR run 11
    if (Object.keys(bp).length) { var qn4 = String(q4.QuoteNo); oPeBump_(env, [qn4]); oB4Cols_(db, bp); q4 = must(db, 'Quotes', 'QuoteNo', qn4); uiPutRow_(db, 'Quotes', q4, bp); oB4Refill_(db, bp); oQPdfStale_(env, db, qn4, true); ch = ch.concat(Object.keys(bp)); }
    if (b9 != null && oB9Put_(db, String(q9.QuoteNo), b9)) ch = ch.concat(['ScaffType']);
    if (bpb) cl.push('VAT / cash ' + bpb + ' → ' + JSON.stringify(oB4Out_(q4)));
    if (b9 != null) cl.push('scaffold type → ' + b9);
    var w = oCtLog_(db, cor ? 'Correct contract' : 'Contract updated', jn, cor ? (cl.join('; ') + ' — ' + why).slice(0, 900) : ch.join(', ')), out = { ok: true, old: old };
    if (w) out.warn = w;
    if (cor) { out.follow = oB31Follow_(db, j, ch, bp, pis0); out.ev = oCtEvX_(db, must(db, 'Jobs', 'JobNo', jn)); }
    return out;
}
function officeContractFab(token, d) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) {
    d = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    var j = oCtRow_(db, d.job); if (oCtClosed_(j)) oFail_('CLOSED');
    if (typeof d.fab !== 'boolean') oFail_('BADINPUT|fabrication');
    var l = typeof d.line === 'string' && d.line ? find(db.rows('QuoteLines'), 'LineID', d.line) : null;
    if (!l || blank(j.QuoteNo) || String(l.QuoteNo) !== String(j.QuoteNo) || l.Selected !== 'Yes') oFail_('NOTFOUND');
    var v = d.fab ? 'Yes' : '';
    if (String(l.NeedsFab == null ? '' : l.NeedsFab) === v) return { ok: true, same: true };
    oQeRate_(env, L);
    oCtUp_(db);
    l = find(db.rows('QuoteLines'), 'LineID', d.line);
    uiPutRow_(db, 'QuoteLines', l, { NeedsFab: v });
    var w = oCtLog_(db, 'Contract line', String(j.JobNo), 'Line ' + num(l.LineNo) + (d.fab ? ': needs fabrication' : ': from stock'));
    return w ? { ok: true, warn: w } : { ok: true };
  });
}
// ac1b: officeContractCancel(token, d) d = {job, ev, reason} -> {ok}. Refused while a challan of the job is Posted (cancel it first), an invoice is
// open or advance money came in. Its unpaid PIs are cancelled, the job turns Cancelled (read only), the quote goes back to Sent (can take an order again).
function officeContractCancel(token, d) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) {
    d = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    var j = oCtRow_(db, d.job), jn = String(j.JobNo);
    if (!oCtIs_(j)) oFail_('NOTFOUND');
    if (typeof d.ev !== 'number' || d.ev !== oCtEvX_(db, j)) oFail_('STALE');
    if (String(j.Status) === 'Cancelled') oFail_('CANCELLED');
    if (oCtClosed_(j)) oFail_('CLOSED');
    var why = oQeTxt_(d.reason, 200, 'reason', true);
    var ch = db.hasTab('Challans') ? db.rows('Challans').filter(function (c) { return String(c.JobNo) === jn && String(c.Status) === 'Posted'; }).length : 0;
    if (ch) oFail_('CHALLANS|' + ch);
    var inv = db.hasTab('Invoices') ? db.rows('Invoices').filter(function (i) { return String(i.JobNo) === jn && !blank(i.InvNo) && i.Status !== 'Cancelled'; }).length : 0;
    if (inv) oFail_('INVOICED|' + inv);
    var qn = String(j.QuoteNo == null ? '' : j.QuoteNo), q = qn ? find(db.rows('Quotes'), 'QuoteNo', qn) : null, pis = qn ? oCtPis_(db, qn) : [];
    if (oCtMoney_(db, j, q, pis).paid > 0) oFail_('PAID');
    oQeRate_(env, L);
    if (db.ss && typeof ensureAllowed_ === 'function') { try { ensureAllowed_(db, 'Jobs', 'Status', ['Completed', 'Cancelled']); } catch (e) { /* no dropdown there */ } } // B21: not only after the B14 set-up (live 30 Nov: the strict list refused Cancelled)
    pis.forEach(function (p) { db.update('Proformas', p, { Status: 'Cancelled' }); });
    var nt = oUncell_(j.Notes), line = 'Cancelled ' + oDayOf_(env.now()) + ': ' + why;
    uiPutRow_(db, 'Jobs', j, { Status: 'Cancelled', Notes: oCell_(nt ? nt + '\n' + line : line) });
    if (q && String(q.Status) === 'Accepted') db.update('Quotes', q, { Status: 'Sent' });
    var w = oCtLog_(db, 'Contract cancelled', jn, (qn ? qn + ' · ' : '') + why + (pis.length ? ' · PI cancelled: ' + pis.map(function (p) { return String(p.PINo); }).join(', ') : ''));
    return w ? { ok: true, warn: w } : { ok: true };
  });
}
function officeContractAdvance(token, d) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) {
    if (!oCanSeeMoney_(oAcc_(L))) oFail_('NOACCESS');
    d = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    var j = oCtRow_(db, d.job), qn = String(j.QuoteNo == null ? '' : j.QuoteNo), q = qn ? find(db.rows('Quotes'), 'QuoteNo', qn) : null;
    if (!q) oFail_('NOTFOUND');
    if (typeof d.ev !== 'number' || d.ev !== oCtEvX_(db, j)) oFail_('STALE');
    if (oCtClosed_(j)) oFail_('CLOSED');
    if (oCtPis_(db, qn).length) oFail_('PIMADE');
    var v = oCtValue_(db, j, q); if (typeof v !== 'number' || !isFinite(v) || v <= 0) oFail_('NOTOTAL');
    var amt = oQeNum_(d.amount, 0.01, v, 2, 'amount'), dt = oCtDay_(d.date, env, 'PI date') || new Date(env.now());
    oQeRate_(env, L);
    var pct = oCtPct_(db, j, q);
    var ds = Math.abs(amt - r2(v * pct)) < 0.005 ? 'Advance payable on order: ' + r2(pct * 100) + '% of contract value (' + String(j.JobNo) + ')' : 'Advance payable on order (' + String(j.JobNo) + ')';
    var pi = quoteToPI(db, qn, { amount: amt, date: dt, description: ds }); // one row write
    return { pi: pi };
  });
}
// ----------------------------------------------------------------- B31 (9 Dec 2026, user 8 Dec): correct / revise a posted PI, correct a contract at any stage
// officePiCorrect(token, no, ev, d, why)  d = {amt, date, desc, terms, cust, quote} (only what changes; any status but Cancelled) -> {no, ev, st, rev, over, after, url | pdfErr}
// officePiRevise(token, no, ev, d, why)   d = {amt | pct, date, desc} -> {no (the new PI), old, ev, st, moved, url | pdfErr}: allocations move to the new PI, the old one is stored Cancelled + ReplacedBy
// officeContractCorrect(token, d)         d = officeContractSave's fields + why -> as officeContractSave + {follow: [codes], ev}
// Who: oArHead_ (Directors / AC level 3). Below the money received = overpaid (never blocked); the PDF is remade outside the lock and replaces the linked one.
// Codes: NOTFOUND, STALE, INVSTATE|Cancelled, BADINPUT|field, NOTHING, PARTYRCT|receipt, QUOTEPI|pi, NOTOTAL, NOACCESS, BUSY, SLOW, CANCELLED.
function oWhy_(v) { var t = oQeTxt_(v, 200, 'reason', true); if (t.length < 5) oFail_('BADINPUT|reason (at least 5 characters)'); return t; } // B34 (CodeRabbit): one rule for every correction reason
function oB34R3_(x) { return Math.round(num(x) * 1000) / 1000; } // stock quantities keep 3 decimals
function oB34DocNet_(db, t, n) { var m = {}; db.rows('Allocations').forEach(function (a) { if (a.DocType === t && String(a.DocNo) === n) { var k = String(a.PayID); m[k] = r2((m[k] || 0) + num(a.Amount)); } }); return m; } // receipt -> its net money on one document (a full release = 0)
var OB31_EV_ = ['PINo', 'QuoteNo', 'PIDate', 'CustID', 'Description', 'Amount', 'DueTerms', 'Status', 'Rev', 'AfterSent', 'ReplacedBy'];
function oB31Can_(a) { return oArHead_(a); }
function oB31Up_(db) { var d = []; ['Rev', 'AfterSent', 'ReplacedBy', 'Replaces'].forEach(function (c) { if (db.ensureColumn('Proformas', c)) d.push(c); }); if (d.length) log_(db, 'Upgrade B31', '', 'Proformas + ' + d.join(', ')); }
function oB31Ev_(p) { return oQHash_(JSON.stringify(OB31_EV_.map(function (k) { var v = p[k]; return k === 'PIDate' ? oDay_(v) : String(v == null ? '' : v); }))); }
function oB31Pi_(db, no) { var p = typeof no === 'string' && /^CAE\/PI\/20\d\d\/\d{3,6}$/.test(no) ? find(db.rows('Proformas'), 'PINo', no) : null; if (!p || blank(p.PINo)) oFail_('NOTFOUND'); return p; }
function oB31Emailed_(db, no) { return db.hasTab('Log') && db.rows('Log').some(function (r) { return String(r.Ref) === no && /emailed$/.test(String(r.Action)); }); }
function oB31Cap_(db, p) { // the most a PI may ask: the contract value (job), else the quote total
  var qn = oUncell_(p.QuoteNo), q = qn ? find(db.rows('Quotes'), 'QuoteNo', qn) : null, j = qn ? find(db.rows('Jobs'), 'QuoteNo', qn) : null;
  var v = j && q ? oCtValue_(db, j, q) : q ? quoteTotals(db, qn).total : null; return typeof v === 'number' && isFinite(v) ? v : null;
}
function oB31Out_(db, no) { var r = find(db.rows('Proformas'), 'PINo', no), x = docInfo(db, 'PI', no); return { no: no, ev: oB31Ev_(r), st: String(r.Status || 'Draft'), rev: num(r.Rev) || 0, over: r2(Math.max(0, x.paid - x.total)), after: String(r.AfterSent) === 'Yes' }; }
function oB31Pdf_(token, res, no) { try { var f = oArPdf_(token, 'PI', no); res.url = f.url; } catch (e) { res.pdfErr = 1; } return res; } // outside the lock; a failed PDF never undoes the correction (Press PDF)
function officePiCorrect(token, no, ev, d, why) {
  officeGate_(token, null);
  var res = oStW_(token, oB31Can_, function (env, db, L) {
    d = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    oB31Up_(db); var p = oB31Pi_(db, no), n = String(p.PINo), st = String(p.Status || 'Draft');
    if (st === 'Cancelled') oFail_('INVSTATE|Cancelled');
    if (typeof ev !== 'number' || ev !== oB31Ev_(p)) oFail_('STALE');
    var r = oWhy_(why), patch = {}, ln = [], x = docInfo(db, 'PI', n);
    var cust = oUncell_(p.CustID), qn = oUncell_(p.QuoteNo), put = function (k, nv, show) { var o = oUncell_(p[k]); if (String(nv) !== o) { patch[k] = typeof nv === 'string' ? oCell_(nv) : nv; ln.push(k + ': ' + (o || '–') + ' → ' + (show == null ? nv : show)); } };
    if (d.cust != null) { var c = oArCust_(db, d.cust); cust = String(c.CustID);
      var an = oB34DocNet_(db, 'PI', n); Object.keys(an).forEach(function (id) { if (Math.abs(an[id]) > 0.005) { var pay = find(db.rows('Payments'), 'PayID', id); if (pay && String(pay.PartyID) !== cust) oFail_('PARTYRCT|' + id); } }); // net per receipt: a fully released one no longer blocks
      put('CustID', cust); }
    if (d.quote != null) { var nq = typeof d.quote === 'string' ? d.quote.trim() : ''; var q = nq ? find(db.rows('Quotes'), 'QuoteNo', nq) : null; if (!q) oFail_('BADINPUT|quote');
      if (String(q.CustID) !== cust) oFail_('BADINPUT|quote customer'); var other = oCtPis_(db, nq).filter(function (z) { return String(z.PINo) !== n; })[0]; if (other) oFail_('QUOTEPI|' + String(other.PINo));
      put('QuoteNo', nq); qn = nq; }
    if (d.amt != null || d.quote != null) { var a = d.amt != null ? oQeNum_(d.amt, 0.01, OAC_MAX_, 2, 'amount') : r2(num(p.Amount)), cap = oB31Cap_(db, { QuoteNo: qn }); if (cap != null && a > cap + 0.005) oFail_('BADINPUT|amount above the contract value'); // the final amount against the final quote's cap, also when only the quote moves
      if (d.amt != null && r2(a) !== r2(num(p.Amount))) { patch.Amount = a; ln.push('Amount: ' + r2(num(p.Amount)) + ' → ' + a); } }
    if (d.date != null) { var dt = oCtDay_(d.date, env, 'PI date'); if (!dt) oFail_('BADINPUT|PI date'); if (oDay_(dt) !== oDay_(p.PIDate)) { patch.PIDate = dt; ln.push('PIDate: ' + (oDay_(p.PIDate) || '–') + ' → ' + oDay_(dt)); } }
    if (d.desc != null) put('Description', oQeTxt_(d.desc, 200, 'description', true));
    if (d.terms != null) put('DueTerms', oQeTxt_(d.terms, 60, 'terms', true));
    if (!ln.length) oFail_('NOTHING');
    oQeRate_(env, L);
    var sent = ['Sent', 'Part paid', 'Paid'].indexOf(st) >= 0 || String(p.AfterSent) === 'Yes' || oB31Emailed_(db, n);
    patch.Rev = (num(p.Rev) || 0) + 1; if (sent) patch.AfterSent = 'Yes';
    db.update('Proformas', p, patch); refreshDoc(db, 'PI', n);
    var o = oB31Out_(db, n), w = oCtLog_(db, 'Correct PI', n, (ln.join('; ') + ' — ' + r).slice(0, 900)); if (w) o.warn = w; return o;
  });
  return oB31Pdf_(token, res, no);
}
function officePiRevise(token, no, ev, d, why) {
  officeGate_(token, null);
  var res = oStW_(token, oB31Can_, function (env, db, L) {
    d = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    oB31Up_(db); oCtUp_(db); var p = oB31Pi_(db, no), n = String(p.PINo), qn = oUncell_(p.QuoteNo), q = qn ? find(db.rows('Quotes'), 'QuoteNo', qn) : null;
    var done = db.rows('Proformas').filter(function (z) { return String(z.Replaces) === n; })[0]; // a retry of a revise that stopped half-way: finish it, never a second PI
    if (String(p.Status) === 'Cancelled') oFail_('INVSTATE|Cancelled'); // replaced or cancelled already
    if (!done && (typeof ev !== 'number' || ev !== oB31Ev_(p))) oFail_('STALE');
    var r = oWhy_(why), j = qn ? find(db.rows('Jobs'), 'QuoteNo', qn) : null;
    var v = oB31Cap_(db, p); if (!(v > 0)) oFail_('NOTOTAL');
    var pct = d.pct == null || d.pct === '' ? null : Math.round(oQeNum_(d.pct, 0.01, 100, 2, 'advance %') * 100) / 1e4;
    var amt = d.amt != null ? oQeNum_(d.amt, 0.01, v, 2, 'amount') : pct != null ? r2(v * pct) : oFail_('BADINPUT|amount');
    var dt = d.date != null && d.date !== '' ? oCtDay_(d.date, env, 'PI date') : p.PIDate, npct = pct != null ? pct : (j ? oCtPct_(db, j, q) : q ? quoteTotals(db, qn).advancePct : 0);
    var ds = d.desc != null ? oQeTxt_(d.desc, 200, 'description', true) : Math.abs(amt - r2(v * npct)) < 0.005 ? 'Advance payable on order: ' + r2(npct * 100) + '% of ' + (j ? 'contract value (' + String(j.JobNo) + ')' : 'quotation total') : 'Advance payable on order' + (j ? ' (' + String(j.JobNo) + ')' : '');
    oQeRate_(env, L);
    var nn;
    if (done) nn = String(done.PINo);
    else nn = quoteToPI(db, qn, { amount: amt, date: dt, description: ds, force: true, replaces: n, terms: oUncell_(p.DueTerms) ? oCell_(oUncell_(p.DueTerms)) : '' }); // Replaces is written by the insert itself
    var moved = 0, m0 = 0; db.rows('Allocations').forEach(function (a) { if (a.DocType === 'PI' && String(a.DocNo) === n) { db.update('Allocations', a, { DocNo: nn }); moved = r2(moved + num(a.Amount)); m0++; } });
    if (pct != null) { if (j) { var qp = q && !blank(q.AdvancePct) ? num(q.AdvancePct) : num(S(db, 'AdvancePct', 0.5)); uiPutRow_(db, 'Jobs', j, { AdvancePct: oCt4_(pct) !== oCt4_(qp) ? pct : '' }); } else if (q) db.update('Quotes', q, { AdvancePct: pct }); }
    var old = find(db.rows('Proformas'), 'PINo', n); if (String(old.Status) !== 'Cancelled') db.update('Proformas', old, { Status: 'Cancelled', ReplacedBy: nn, Rev: (num(old.Rev) || 0) + 1 });
    refreshDoc(db, 'PI', nn);
    var o = oB31Out_(db, nn); o.old = n; o.moved = moved;
    var w = oCtLog_(db, 'Revise PI', n, ('→ ' + nn + ': Amount ' + r2(num(p.Amount)) + ' → ' + amt + (pct != null ? '; advance % → ' + r2(pct * 100) : '') + (m0 ? '; receipts moved ' + moved : '') + ' — ' + r).slice(0, 900)); if (w) o.warn = w; return o;
  });
  return oB31Pdf_(token, res, res.no);
}
function officeContractCorrect(token, d) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) { if (!oB31Can_(oAcc_(L))) oFail_('NOACCESS'); return oCtSave_(env, db, L, d, true); });
}
function oB31Follow_(db, j, ch, bp, pis0) { // what to correct next (codes the screen turns into buttons)
  var f = [], q = oCtQn_(j) ? find(db.rows('Quotes'), 'QuoteNo', oCtQn_(j)) : null, pi = pis0 && pis0[0], v = q ? oCtValue_(db, j, q) : null;
  if (pi && v != null && (ch.indexOf('AdvancePct') >= 0 || Object.keys(bp).length)) f.push('PIREV|' + String(pi.PINo) + '|' + r2(num(pi.Amount)) + '|' + r2(v * oCtPct_(db, j, q)));
  if (Object.keys(bp).length) { var n = db.rows('Invoices').filter(function (i) { return String(i.JobNo) === String(j.JobNo) && i.Status !== 'Cancelled'; }).length; if (n) f.push('VATINV|' + n); }
  return f;
}
// ----------------------------------------------------------------- M3 (22 Nov): YW > Stock = Items + Locations + StockMoves (stock = running sum of the moves; never reset)
// Moves are written only by posts (challans, POs, opening stock). Owned = Yard + Sites + Repair; Lost / Scrap outside owned; Supplier / Sold not shown.
// See: YW, PS, SC, PR, AC (level 1+) and Directors. Prices / cost only for money logins (oCanSeeMoney_); written only by Directors.
// officeStockList(token)            -> {can, head, money, price, rows: [item card], cats, units, defs: [[category, for hire, for sale]], locs (Yard / Repair, head only), today}
// officeStockItem(token, code)      -> one item: groups, where (location -> job / customer), last 50 moves, parts (set) or sets it is in, ev
// officeItemSave(token, it)         it = {code, ev (none = new), name, cat, size, unit, kg, reorder, status, tracked, isSet, forHire, forSale (Yes / No), hire, sale, repl, repair} (YW 2+) -> {code, old (edits: PDFs marked old)}
// officeStockOpening(token, d)      d = {date, rows: [{item, loc, qty}]} -> {n}; once per item + location (YW 3+)
// officeLocList(token)              -> {can, rows: [location]};  officeLocSave(token, l)  l = {code, name, type: Yard | Repair} (YW 3+)
// An item edit marks the open documents that print a changed field as old (oStPdfOld_); a repair / replacement rate change waits for a Draft debit note of the item (DNOPEN|note).
// Codes: NOTFOUND, EXISTS|..., STALE, BADINPUT|field, DNOPEN|note, ONORDER|po, NOACCESS, SLOW, BUSY.
var OST_SEE_ = ['YW', 'PS', 'SC', 'PR', 'AC'];
var OST_GRP_ = { Yard: 'yard', Site: 'site', Repair: 'rep', Lost: 'lost', Scrap: 'lost' };
var OST_PRICE_ = { hire: 'HireRateMonth', sale: 'SalePrice', repl: 'ReplacementCost', repair: 'RepairRate' };
var OST_EV_ = ['ItemCode', 'Name', 'Category', 'Size', 'Unit', 'WeightKg', 'StockTracked', 'IsSet', 'ForHire', 'ForSale', 'ReorderLevel', 'Status', 'PicID']; // F3: + the picture
var OST_CODE_ = /^[A-Z0-9][A-Z0-9.-]{1,23}$/; // as the live codes (TC-TUBE-0.5)
// B2: a new item's code is made from its class: prefix + '-' + next free 4-digit no. (RL-0001); codes already there are kept (RL-STD-20 is not counted)
var OIC_CLS_ = [['RL', 'Ringlock'], ['CL', 'Cuplock'], ['TC', 'Tube & coupler'], ['STL', 'Steel'], ['ALU', 'Aluminium'], ['BD', 'Board / plank'], ['CON', 'Consumable'], ['RM', 'Raw material'], ['SCR', 'Scrap'], ['SV', 'Service'], ['OT', 'Other']];
function oIcNext_(db, pfx) {
  var re = new RegExp('^' + pfx + '-(\\d+)$'), n = 0;
  db.rows('Items').forEach(function (r) { var m = re.exec(String(r.ItemCode == null ? '' : r.ItemCode).trim().toUpperCase()); if (m) n = Math.max(n, +m[1]); });
  var t = String(n + 1); while (t.length < 4) t = '0' + t;
  return pfx + '-' + t;
}
var OST_MOVES_ = 50, OST_LINES_ = 200;
function oStSee_(a) { return oIsDir_(a) || OST_SEE_.some(function (d) { return (a[d] || 0) >= 1; }); }
function oStCan_(a) { return oIsDir_(a) || (a.YW || 0) >= 2; }
function oStHead_(a) { return oIsDir_(a) || (a.YW || 0) >= 3; }
function oStW_(token, can, fn) { // a write: checked before and again inside the script lock
  var env = oEnv_(), pre = officeGate_(token, null);
  if (!can(oAcc_(pre))) oFail_('NOACCESS');
  return env.lock(function () {
    var L = officeGate_(token, null);
    if (!can(oAcc_(L))) oFail_('NOACCESS');
    var db = env.db(); if (!db) oFail_('BUSY');
    var prev = OQ_ACT_; OQ_ACT_ = 'office:' + L.email;
    try { return fn(env, db, L); } finally { OQ_ACT_ = prev; }
  });
}
function oStCode_(v) { return typeof v === 'string' && OST_CODE_.test(v) ? v : ''; }
function oStItem_(db, code) { var c = oStCode_(code), it = c ? find(db.rows('Items'), 'ItemCode', c) : null; if (!it || blank(it.ItemCode)) oFail_('NOTFOUND'); return it; }
function oStYes_(v) { return String(v == null ? '' : v).trim() === 'Yes'; }
function oStSt_(it) { var s = String(it.Status == null ? '' : it.Status).trim(); return s || 'Active'; }
function oStN_(v) { return blank(v) || !isFinite(num(v)) ? null : num(v); }
function oStMap_() { return Object.create(null); } // maps keyed by sheet / page text: no prototype keys (__proto__, constructor)
function oStLocs_(db) { var m = oStMap_(); db.rows('Locations').forEach(function (l) { var k = String(l.LocID == null ? '' : l.LocID); if (!blank(l.LocID) && !m[k]) m[k] = l; }); return m; } // a repeated LocID: the first row wins (as find() in the challans)
function oStQty_(db) { // item -> loc -> qty, one read of StockMoves
  var m = oStMap_();
  db.rows('StockMoves').forEach(function (v) {
    if (blank(v.ItemCode) || !blank(v.Owner)) return; // M8: rented-in items (Owner = SupID) are not our stock
    var k = String(v.ItemCode), q = num(v.Qty), x = m[k] = m[k] || oStMap_();
    if (!isFinite(q) || !q) return;
    if (!blank(v.ToLoc)) x[String(v.ToLoc)] = (x[String(v.ToLoc)] || 0) + q;
    if (!blank(v.FromLoc)) x[String(v.FromLoc)] = (x[String(v.FromLoc)] || 0) - q;
  });
  return m;
}
function oStGroups_(q, locs) {
  var g = { yard: 0, site: 0, rep: 0, lost: 0 };
  // CR run 12: summed at full precision and rounded once, for the total shown (two racks of 0.004 = 0.01, not 0 + 0)
  Object.keys(q || {}).forEach(function (l) { var t = locs[l] ? OST_GRP_[String(locs[l].Type)] : ''; if (t) g[t] += q[l]; });
  g.raw = g.yard + g.site + g.rep; // CR run 13: owned value = raw balance x cost (not the rounded total)
  g.ry = g.yard; g.hz = { yard: Math.abs(g.yard) > 1e-9, site: Math.abs(g.site) > 1e-9, rep: Math.abs(g.rep) > 1e-9, lost: Math.abs(g.lost) > 1e-9 }; // CR run 14: raw (low, list filters)
  g.own = r2(g.raw); g.yard = r2(g.yard); g.site = r2(g.site); g.rep = r2(g.rep); g.lost = r2(g.lost);
  return g;
}
// set -> [{p, q}] (KitParts), empty when the tab is missing. CR run 5: read as the challan reads it (kitParts_, Sets.gs): rows of one part
// are added up; a row the challan refuses (part missing / blank, itself a set, not stock-tracked, qty not above 0) marks the set bad (.bad).
function oStKit_(db) {
  var m = oStMap_(); if (!db.hasTab('KitParts')) return m;
  var its = oStMap_(); db.rows('Items').forEach(function (i) { var k = String(i.ItemCode == null ? '' : i.ItemCode); if (!blank(i.ItemCode) && !its[k]) its[k] = i; });
  db.rows('KitParts').forEach(function (k) {
    var s = String(k.SetCode == null ? '' : k.SetCode); if (!s) return;
    var a = m[s] = m[s] || [], p = String(k.ItemCode == null ? '' : k.ItemCode), q = num(k.QtyPerSet), x = its[p];
    if (!x || String(x.IsSet) === 'Yes' || x.StockTracked !== 'Yes' || !(q > 0)) { a.bad = true; return; }
    for (var i = 0; i < a.length; i++) if (a[i].p === p) { a[i].q += q; return; }
    a.push({ p: p, q: q });
  });
  return m;
}
// CR run 11: counted from the raw yard balance (not the 2-place total shown) with the challan's own tolerance (Sets.gs: have >= need - 1e-9)
function oStMake_(parts, Q, locs) { // sets one challan can issue from the yard: max over yard locations of min over parts of floor(qty there / per set)
  if (!parts || !parts.length || parts.bad) return 0; // a parts list the challan refuses: none can go out
  var best = 0; // CR run 15: the challan checks each part at its one From location (Sets.gs: part|FromLoc), never summed over racks
  Object.keys(locs).forEach(function (l) { if (OST_GRP_[String(locs[l].Type)] !== 'yard' || String(locs[l].Status || 'Active') !== 'Active') return; // CR M8 run 2: an Active yard only (as oChHdr_)
    var n = Math.min.apply(null, parts.map(function (p) { var x = (Q[p.p] || {})[l] || 0; return Math.floor((x + 1e-9) / p.q); })); if (n > best) best = n; });
  return best;
}
function oStRentHas_(db, code) { // CR M8 run 2: supplier-owned units of this item still with us (any stock location, as oStHas_ for own)
  if (!chOwnCol_(db)) return false; var m = chOwnMap_(db), q = oStMap_();
  Object.keys(m).forEach(function (k) { var i = k.indexOf('|'); if (k.slice(0, i) !== code) return; var l = k.slice(i + 1); Object.keys(m[k]).forEach(function (o) { if (o) q[l] = (q[l] || 0) + m[k][o]; }); });
  return oStHas_(q, oStLocs_(db));
}
function oStYard_(q, locs) { var y = 0; Object.keys(q || {}).forEach(function (l) { if (locs[l] && OST_GRP_[String(locs[l].Type)] === 'yard') y += q[l]; }); return y; }
function oStHas_(q, locs) { return Object.keys(q || {}).some(function (l) { return !!(locs[l] && OST_GRP_[String(locs[l].Type)]) && Math.abs(q[l]) > 1e-9; }); } // CR run 16: Supplier / Sold are not stock // CR run 13: stock (or a shortfall) somewhere
function oStLow_(it, g) { var r = oStN_(it.ReorderLevel); return !oStYes_(it.IsSet) && oStSt_(it) === 'Active' && r != null && r > 0 && (g.ry != null ? g.ry : g.yard) < r; }
function oStEv_(it, M) { return oCuEv_(it, [], M ? OST_EV_.concat(['HireRateMonth', 'SalePrice', 'ReplacementCost', 'RepairRate']) : OST_EV_); } // no prices in a hash sent to a login that may not see them (a guess could be checked against it)
function oStCard_(it, g, kit, Q, locs, M) {
  var set = oStYes_(it.IsSet), o = { code: String(it.ItemCode), name: oUncell_(it.Name), cat: oUncell_(it.Category), size: oUncell_(it.Size), unit: oUncell_(it.Unit), isSet: set, status: oStSt_(it),
    reorder: oStN_(it.ReorderLevel) || 0, tracked: oStYes_(it.StockTracked), yard: g.yard, site: g.site, rep: g.rep, lost: g.lost, own: g.own, low: oStLow_(it, g) && (oStYes_(it.StockTracked) || oStHas_(Q[String(it.ItemCode)], locs)), hz: g.hz }; // CR run 15: a catalogue-only item (untracked, no stock) is not low
  if (set) { o.parts = (kit[o.code] || []).length; o.make = oStMake_(kit[o.code], Q, locs); var kk = kit[o.code] || []; if (!kk.length || kk.bad) o.kitBad = true; } // kitBad: the challan refuses this set (no valid parts / a bad row)
  if (M) { o.cost = oStN_(it.ReplacementCost); if (o.cost != null && !set) o.val = r2(g.raw * o.cost); } // CR run 13: val only to a money login
  return o;
}
function oStSites_(db) { // SiteID -> {cust, jobs: open job nos.}
  var cus = oStMap_(), m = oStMap_();
  db.rows('Customers').forEach(function (c) { cus[String(c.CustID)] = c; });
  db.rows('Sites').forEach(function (s) { if (!blank(s.SiteID)) m[String(s.SiteID)] = { cust: oUncell_((cus[String(s.CustID)] || {}).Name || s.CustID || ''), project: oUncell_(s.Project), jobs: [] }; });
  db.rows('Jobs').forEach(function (j) { var s = m[String(j.SiteID)]; if (s && !blank(j.JobNo) && String(j.Status) !== 'Closed') s.jobs.push(String(j.JobNo)); });
  return m;
}
function oStLocOut_(l, sites) {
  var o = { code: String(l.LocID), name: oUncell_(l.Name), type: String(l.Type || ''), status: String(l.Status || 'Active') }, s = o.type === 'Site' && !blank(l.SiteID) ? sites[String(l.SiteID)] : null;
  if (s) { o.cust = s.cust; o.job = s.jobs.sort().join(', '); }
  return o;
}
function officeStockList(token) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oStSee_(a)) oFail_('NOACCESS');
  var M = oCanSeeMoney_(a), H = oStHead_(a), env = oEnv_(), db = env.db();
  if (!db) oFail_('BUSY');
  var locs = oStLocs_(db), Q = oStQty_(db), kit = oStKit_(db);
  var seen = oStMap_(), rows = db.rows('Items').filter(function (it) { var c = String(it.ItemCode == null ? '' : it.ItemCode); if (!oStCode_(c) || seen[c]) return false; seen[c] = 1; return true; }) // a repeated code: listed once, the first row (as find())
    .map(function (it) { var o = oStCard_(it, oStGroups_(Q[String(it.ItemCode)], locs), kit, Q, locs, M); if (!(oStYes_(it.StockTracked) || oStYes_(it.IsSet) || oStHas_(Q[String(it.ItemCode)], locs))) o.cata = true; return o; }); // cata: catalogue only (untracked, no stock; CR run 13: a balance, not move history): listed under "All items", not counted
  var out = { can: oStCan_(a), head: H, money: M, price: oIsDir_(a), rows: rows, cats: oStLs_(db, 'ItemCategory'), units: oStLs_(db, 'Unit'), sizes: oB30Ls_(db), defs: oStDefs_(db), classes: OIC_CLS_.map(function (c) { return [c[0], c[1], oIcNext_(db, c[0])]; }), today: oDayOf_(env.now()) };
  if (H) { var op = oStMap_(); db.rows('StockMoves').forEach(function (v) { if (String(v.RefType) !== 'Opening' || blank(v.ToLoc)) return; var c = String(v.ItemCode), a = op[c] = op[c] || []; if (a.indexOf(String(v.ToLoc)) < 0) a.push(String(v.ToLoc)); });
    rows.forEach(function (o) { if (op[o.code]) o.op = op[o.code]; }); } // CR run 15: item + location already opened (the post refuses them: EXISTS)
  if (H) out.locs = Object.keys(locs).filter(function (k) { var t = String(locs[k].Type); return (t === 'Yard' || t === 'Repair') && String(locs[k].Status || 'Active') === 'Active'; }).map(function (k) { return { code: k, name: oUncell_(locs[k].Name), type: String(locs[k].Type) }; });
  return out;
}
function oStDefs_(db) { // a new item's starting For hire / For sale: what most items of its category have (none / a tie: hire Yes, sale No)
  var c = oStMap_(), yn = function (v) { v = String(v == null ? '' : v).trim(); return v === 'Yes' ? 1 : v === 'No' ? -1 : 0; };
  db.rows('Items').forEach(function (it) { var k = oUncell_(it.Category).trim(); if (!k || blank(it.ItemCode)) return; var x = c[k] = c[k] || [0, 0]; x[0] += yn(it.ForHire); x[1] += yn(it.ForSale); });
  return Object.keys(c).sort().map(function (k) { return [k, c[k][0] >= 0 ? 'Yes' : 'No', c[k][1] > 0 ? 'Yes' : 'No']; });
}
function officeStockItem(token, code) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oStSee_(a)) oFail_('NOACCESS');
  var M = oCanSeeMoney_(a), env = oEnv_(), db = env.db();
  if (!db) oFail_('BUSY');
  var it = oStItem_(db, code), c = String(it.ItemCode), locs = oStLocs_(db), Q = oStQty_(db), kit = oStKit_(db), g = oStGroups_(Q[c], locs), sites = oStSites_(db), items = oStMap_();
  db.rows('Items').forEach(function (x) { var k = String(x.ItemCode); if (!blank(x.ItemCode) && !items[k]) items[k] = x; }); // CR run 17: the first row of a repeated code
  var o = oStCard_(it, g, kit, Q, locs, M), ord = { Yard: 0, Site: 1, Repair: 2, Lost: 3, Scrap: 4 };
  o.kg = oStN_(it.WeightKg); o.forHire = oStYes_(it.ForHire); o.forSale = oStYes_(it.ForSale); o.ev = oStEv_(it, M); o.can = oStCan_(a); o.head = oStHead_(a); o.money = M; o.price = oIsDir_(a);
  o.picOk = oIPicOk_(db); var pv = oIPicView_(db, it); if (pv) o.pic = pv; /* F3 */
  o.lists = { cats: oStLs_(db, 'ItemCategory'), units: oStLs_(db, 'Unit'), sizes: oB30Ls_(db) }; o.ulk = o.can && oStUnitUsed_(db, c); // ulk: the unit can't change (CR run 4); only for a login that edits items (no extra reads for viewers)
  if (M) { o.hire = oStN_(it.HireRateMonth); o.sale = oStN_(it.SalePrice); o.repl = oStN_(it.ReplacementCost); o.repair = oStN_(it.RepairRate); o.avg = oStN_(it.AvgCost); }
  o.where = Object.keys(Q[c] || {}).filter(function (l) { return Q[c][l] && locs[l] && OST_GRP_[String(locs[l].Type)]; })
    .map(function (l) { var x = oStLocOut_(locs[l], sites); x.qty = r2(Q[c][l]); return x; })
    .sort(function (x, y) { return (ord[x.type] - ord[y.type]) || (x.code < y.code ? -1 : x.code > y.code ? 1 : 0); });
  var mv = db.rows('StockMoves').filter(function (v) { return String(v.ItemCode) === c; }).map(function (v) { return { d: oDay_(v.MoveDate), id: String(v.MoveID || ''), f: String(v.FromLoc || ''), t: String(v.ToLoc || ''), q: isFinite(num(v.Qty)) ? num(v.Qty) : 0, ref: oUncell_(v.RefNo), k: String(v.RefType || ''), job: String(v.JobNo || '') }; });
  mv.sort(function (x, y) { return x.d !== y.d ? (x.d < y.d ? 1 : -1) : (x.id < y.id ? 1 : x.id > y.id ? -1 : 0); });
  o.moves = mv.slice(0, OST_MOVES_).map(function (m) { delete m.id; return m; }); o.nMoves = mv.length;
  var pi = function (p) { var x = items[p] || {}; return { code: p, name: oUncell_(x.Name), size: oUncell_(x.Size) }; };
  if (o.isSet) o.kit = (kit[c] || []).map(function (p) { var x = pi(p.p); x.q = p.q; x.yard = oStGroups_(Q[p.p], locs).yard; x.mk = oStMake_([p], Q, locs); return x; }); // CR run 12: mk = sets this part is enough for (raw balance, as the set total)
  else o.sets = Object.keys(kit).filter(function (s) { return kit[s].some(function (p) { return p.p === c; }); }).sort().map(function (s) { var x = pi(s); x.q = kit[s].filter(function (p) { return p.p === c; })[0].q; return x; });
  o.opened = db.rows('StockMoves').filter(function (v) { return String(v.ItemCode) === c && String(v.RefType) === 'Opening' && !blank(v.ToLoc); }).map(function (v) { return String(v.ToLoc); })
    .filter(function (x, i, A) { return A.indexOf(x) === i; });
  return o;
}
function oStLs_(db, k) { // Lists column k (ItemCategory is not one of uiLists_' keys, so it is read here)
  if (oHas_(UI_LISTS_DEFAULT_, k)) return uiList_(db, k);
  if (!db.hasTab('Lists') || db.headers('Lists').indexOf(k) < 0) return [];
  return db.rows('Lists').map(function (r) { return r[k]; }).filter(function (x, i, A) { return !blank(x) && A.indexOf(x) === i; }).map(String);
}
function oStList_(db, k, v, cur, what) { // a value from Lists (or the item's own current value); no list -> plain text
  var Ls = oStLs_(db, k);
  if (typeof v === 'string' && cur != null && v === String(cur) && v !== '') return v;
  if (!Ls.length) return oQeTxt_(v, 40, what, true);
  if (typeof v !== 'string' || Ls.indexOf(v) < 0) oFail_('BADINPUT|' + what);
  return v;
}
// ---- B30: one shared size list (Lists.SizeMM, text "<n> mm") for Items.Size + generic names for the length items (one Items row per size, codes unchanged)
var OB30_K_ = 'SizeMM', OB30_RE_ = /^([1-9]\d{0,4}) mm$/;
var OB30_SIZES_ = [500, 600, 900, 1000, 1200, 1500, 1570, 1800, 2000, 2070, 2100, 2400, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000];
var OB30_REN_ = [ // [code, generic name, size in mm]
  ['RL-STD-05', 'Ringlock standard', 500], ['RL-STD-10', 'Ringlock standard', 1000], ['RL-STD-15', 'Ringlock standard', 1500], ['RL-STD-20', 'Ringlock standard', 2000], ['RL-STD-25', 'Ringlock standard', 2500], ['RL-STD-30', 'Ringlock standard', 3000],
  ['RL-LED-600', 'Ringlock ledger', 600], ['RL-LED-900', 'Ringlock ledger', 900], ['RL-LED-1200', 'Ringlock ledger', 1200], ['RL-LED-1500', 'Ringlock ledger', 1500], ['RL-LED-1800', 'Ringlock ledger', 1800], ['RL-LED-2100', 'Ringlock ledger', 2100], ['RL-LED-2400', 'Ringlock ledger', 2400],
  ['RL-BJ-060', 'Adjustable base jack', 600], ['RL-UH-060', 'Adjustable U-head jack', 600], ['FT-JB-060', 'Adjustable jack base, dia. 34 mm', 600],
  ['BD-ST-157', 'Steel board', 1570], ['BD-ST-207', 'Steel board', 2070],
  ['BD-MD-100', 'Metal deck 240 × 1.2 mm', 1000], ['BD-MD-150', 'Metal deck 240 × 1.2 mm', 1500], ['BD-MD-200', 'Metal deck 240 × 1.2 mm', 2000], ['BD-MD-250', 'Metal deck 240 × 1.2 mm', 2500], ['BD-MD-300', 'Metal deck 240 × 1.2 mm', 3000], ['BD-MD-350', 'Metal deck 240 × 1.2 mm', 3500], ['BD-MD-400', 'Metal deck 240 × 1.2 mm', 4000],
  ['TC-TUBE-0.5', 'MS tube OD 48.3 × 2.65 mm', 500], ['TC-TUBE-1', 'MS tube OD 48.3 × 2.65 mm', 1000], ['TC-TUBE-1.5', 'MS tube OD 48.3 × 2.65 mm', 1500], ['TC-TUBE-2', 'MS tube OD 48.3 × 2.65 mm', 2000], ['TC-TUBE-2.5', 'MS tube OD 48.3 × 2.65 mm', 2500], ['TC-TUBE-3', 'MS tube OD 48.3 × 2.65 mm', 3000],
  ['TC-TUBE-3.5', 'MS tube OD 48.3 × 2.65 mm', 3500], ['TC-TUBE-4', 'MS tube OD 48.3 × 2.65 mm', 4000], ['TC-TUBE-4.5', 'MS tube OD 48.3 × 2.65 mm', 4500], ['TC-TUBE-5', 'MS tube OD 48.3 × 2.65 mm', 5000], ['TC-TUBE-5.5', 'MS tube OD 48.3 × 2.65 mm', 5500],
  ['TC-TUBE-6', 'Scaffold tube OD 48.3 mm', 6000], ['FT-LAD-30', 'Vertical ladder 300 mm wide', 3000]];
var OB30_REF_ = { QuoteLines: ['ItemCode'], ChallanLines: ['ItemCode'], StockMoves: ['ItemCode'], Damage: ['ItemCode'], InvoiceLines: ['ItemCode'], POLines: ['ItemCode'], KitParts: ['SetCode', 'ItemCode'],
  Conversions: ['FromItem'], ConvLines: ['ToItem'], StockIns: ['ItemCode'], ProdLines: ['ItemCode'], ScrapSales: ['ItemCode'], RFQLines: ['ItemCode'] };
var OB30_COLS_ = /^(ItemCode|FromItem|ToItem|SetCode)$/;
function oB30Mm_(v) { var m = OB30_RE_.exec(String(v == null ? '' : v)), n = m ? +m[1] : 0; return n >= 1 && n <= 20000 ? n : 0; }
function oB30Ls_(db) { // the size list, in number order (an entry not in "<n> mm" form: kept, at the end)
  return oStLs_(db, OB30_K_).map(function (v, i) { return [oB30Mm_(v) || 1e9, i, v]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
}
function oB30Size_(db, x, cur) { // item save: blank, a listed size, the item's own unchanged value, or (sizeNew) a new whole-mm size; no list yet -> free text as before
  var Ls = oB30Ls_(db), v = x.size;
  if (!Ls.length) return oQeTxt_(v, 40, 'size');
  if (v == null || v === '') return '';
  if (typeof v !== 'string') oFail_('BADINPUT|size');
  if ((cur != null && v === String(cur)) || Ls.indexOf(v) >= 0) return v;
  if (x.sizeNew === true && oB30Mm_(v) && v === oB30Mm_(v) + ' mm') return v;
  return oFail_('BADINPUT|size');
}
function oB30Col_(db) { if (!db.hasTab('Lists')) { db.ensureTab('Lists', [OB30_K_]); return true; } return !!db.ensureColumn('Lists', OB30_K_); }
function oB30Add_(db, v) { // a size into Lists.SizeMM: the first free cell below the list (the other lists' rows kept)
  oB30Col_(db);
  var R = db.rows('Lists'), last = -1, o = {}; o[OB30_K_] = v;
  if (R.some(function (r) { return String(r[OB30_K_] == null ? '' : r[OB30_K_]) === v; })) return false;
  R.forEach(function (r, i) { if (!blank(r[OB30_K_])) last = i; });
  if (last + 1 < R.length) db.update('Lists', R[last + 1], o); else db.insert('Lists', o);
  return true;
}
var OST_PRINT_ = { Quotes: ['Size', 'PicID'], Challans: ['Name', 'Size', 'Unit', 'WeightKg'], POs: ['Name', 'Unit'], Notes: ['Name'] }; // item fields each document prints (PDF.gs specs + the W4 quote grid)
function oStOpen_(r) { return blank(r.Status) || String(r.Status) === 'Draft'; }
function oStDraftDN_(db, code) { // a Draft debit note that prints this item's repair / replacement rate (specNote reads Items live; its Amount is stored)
  if (!db.hasTab('Damage') || !db.hasTab('Notes')) return '';
  var dn = oStMap_(); db.rows('Damage').forEach(function (d) { if (String(d.ItemCode) === code && !blank(d.DNNo)) dn[String(d.DNNo)] = 1; });
  var n = db.rows('Notes').filter(function (x) { return dn[String(x.NoteNo)] && oStOpen_(x); })[0];
  return n ? String(n.NoteNo) : '';
}
function oStPdfOld_(env, db, code, ch, draftOnly) { // CR7 rule (before the write): open documents that print a changed field -> quote PDFs marked old, Draft challan / PO / note PDF links cleared (old URL in the Log)
  var hit = function (t) { return OST_PRINT_[t].some(function (k) { return ch.indexOf(k) >= 0; }); }, n = 0, nos = [], qo = [], clr = [];
  // CR run 3: every open document is handled, not only those this execution's read showed with a link (a sheet-panel PDF may have written one since)
  if (hit('Quotes')) {
    var qs = oStMap_(); db.rows('QuoteLines').forEach(function (l) { if (String(l.ItemCode) === code) qs[String(l.QuoteNo)] = 1; });
    db.rows('Quotes').forEach(function (q) { var no = String(q.QuoteNo); if (qs[no] && oQNo_(no) && !oQLocked_(db, q) && (!draftOnly || String(q.Status) === 'Draft')) { nos.push(no); qo.push(no); } });
  }
  [['Challans', 'ChallanNo', 'ChallanLines', 'ChallanNo'], ['POs', 'PONo', 'POLines', 'PONo'], ['Notes', 'NoteNo', 'Damage', 'DNNo']].forEach(function (t) {
    if (!hit(t[0]) || !db.hasTab(t[0]) || !db.hasTab(t[2]) || db.headers(t[0]).indexOf('PDF') < 0) return;
    var ls = oStMap_(); db.rows(t[2]).forEach(function (l) { if (String(l.ItemCode) === code && !blank(l[t[3]])) ls[String(l[t[3]])] = 1; });
    db.rows(t[0]).forEach(function (r) { if (!ls[String(r[t[1]])] || !oStOpen_(r)) return; nos.push(String(r[t[1]])); clr.push([t[0], r, String(r[t[1]])]); });
  });
  oPeBump_(env, nos); // first: a sheet-panel PDF of one of them being made right now does not keep its link (also those with no PDF yet)
  // CR run 10: every "PDF out of date" line is logged before any cell is cleared (a failed log clears none); undo = the cleared links
  var cl = clr.map(function (c) { return [c, oPdfNow_(db, c[0], c[1])]; });
  cl.forEach(function (x) { if (x[1]) log_(db, 'PDF out of date', x[0][2], 'Item ' + code + ' changed; old PDF ' + x[1]); });
  // CR run 11: undo kept as it goes (an OQP marker written, a link about to be cleared); a throw part way puts back what was done (the item is not written yet)
  var po = { n: 0, undo: [], oqp: [] };
  try {
    qo.forEach(function (no) { var k = 'OQP:' + no, p0 = env.get(k); if (oQPdfStale_(env, db, no, true)) n++; var p1 = env.get(k); if (JSON.stringify(p1) !== JSON.stringify(p0)) po.oqp.push([k, p0, p1]); });
    cl.forEach(function (x) { if (x[1]) po.undo.push([x[0][0], x[0][1], x[0][2], x[1]]); db.update(x[0][0], x[0][1], { PDF: '' }); if (x[1]) n++; });
  } catch (e) { oStUndo_(env, db, po, code); throw e; }
  po.n = n; return po;
}
// CR run 10: the item write threw -> the links cleared for it go back, but only when a fresh read shows the item row as it was (a write
// that threw yet went in, e.g. a time-out, keeps them cleared: an old link never stays on changed printed data). Unreadable -> cleared.
var OST_NUMF_ = ['WeightKg', 'ReorderLevel', 'HireRateMonth', 'SalePrice', 'ReplacementCost', 'RepairRate', 'AvgCost']; // item number fields
function oStPdfBack_(env, db, po, code, prev) { // CR run 11: also the OQP markers (a quote PDF still current is not left "old")
  if (!po || !(po.undo.length || po.oqp.length)) return;
  // CR run 12: a text field compared as text ('10' and '+010' print differently); numeric equality only for the number fields
  var same = function (k, a, b) { var x = blank(a) ? '' : String(a), y = blank(b) ? '' : String(b); if (x === y) return true; x = x.trim(); y = y.trim(); return OST_NUMF_.indexOf(k) >= 0 && x !== '' && y !== '' && isFinite(+x) && isFinite(+y) && +x === +y; }; // CR run 17: text exactly (' 10 mm' is not '10 mm')
  try { var d = env.db(); if (!d) return; var r = find(d.rows('Items'), 'ItemCode', code); if (!r || Object.keys(prev).some(function (k) { return !same(k, r[k], prev[k]); })) return; } catch (e) { return; }
  oStUndo_(env, db, po, code);
}
// CR run 11: put back what oStPdfOld_ did for an item that did not change: an OQP marker only while it is still the one written there, a
// cleared link only while its cell is still blank (nothing written there since). One that fails stays as it is (old: made again).
function oStUndo_(env, db, po, code) {
  po.oqp.forEach(function (x) { try { if (JSON.stringify(env.get(x[0])) !== JSON.stringify(x[2])) return; if (x[1] == null) env.del(x[0]); else env.put(x[0], x[1]); } catch (e) { /* stays marked old */ } });
  oPdfUndo_(db, po.undo, 'Item ' + code + ' not saved');
}
function oPdfUndo_(db, u, why) { // [tab, row, doc no., old link]
  (u || []).forEach(function (x) { try { if (oPdfNow_(db, x[0], x[1])) return; db.update(x[0], x[1], { PDF: x[3] }); log_(db, 'PDF link kept', x[2], why + '; PDF ' + x[3]); } catch (e) { /* that one stays cleared: make it again */ } });
}
function oStPart_(db, code) { // listed as a part (KitParts.ItemCode) of some set: its "Is a set" can't change (a set's stock is kept as its parts)
  return db.hasTab('KitParts') && db.rows('KitParts').some(function (k) { return !blank(k.SetCode) && String(k.ItemCode == null ? '' : k.ItemCode).trim().toUpperCase() === code; });
}
// CR run 3: the PDF cell as the sheet holds it now (a sheet-panel PDF runs without the script lock and may have written it after this execution read the tab)
function oPdfNow_(db, t, r) {
  if (!r) return '';
  if (db.ss && r._r) { var c = db.headers(t).indexOf('PDF'); if (c >= 0) r.PDF = db.sheet(t).getRange(r._r, c + 1).getValue(); }
  return blank(r.PDF) ? '' : String(r.PDF);
}
// open document whose printed data changes: its PDF cell is cleared whatever this execution's read showed; a real link is logged first
// (a failed log stops before the clear). true = there was a link.
function oPdfClr_(db, t, r, no, why) {
  var u = oPdfNow_(db, t, r);
  if (u) log_(db, 'PDF out of date', no, why + '; old PDF ' + u);
  db.update(t, r, { PDF: '' }); // this cell only (SheetDb.update writes cell by cell)
  return !!u;
}
// CR run 4: the unit an item's quantities are counted in. Once moves (= any stock) / set parts / challan, damage or PO lines hold quantities
// of it (they print or post them in Items.Unit), the unit can't change: nothing converts those quantities. Quote lines keep their own unit.
function oStUnitUsed_(db, code) {
  if (oStSetRef_(db, code) || oStPart_(db, code)) return true;
  var cu = String(code).trim().toUpperCase(), me = function (r) { return String(r.ItemCode == null ? '' : r.ItemCode).trim().toUpperCase() === cu; };
  return ['StockMoves', 'ChallanLines', 'Damage', 'POLines'].some(function (t) { return db.hasTab(t) && db.rows(t).some(me); });
}
// CR run 8: KitParts rows that name this item as their set, valid or not (oStKit_ leaves out the rows a challan refuses; they still point here)
// CR run 9: the first open PO (Draft / Sent / Part received, as the reorder list counts them) that still has this item to receive; '' = none
function oStOnOrder_(db, code) {
  if (!db.hasTab('POs') || !db.hasTab('POLines')) return '';
  var C = function (v) { return String(v == null ? '' : v).trim().toUpperCase(); }, c = C(code), H = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); }, open = {}, ord = {}, got = {};
  db.rows('POs').forEach(function (p) { if (['Draft', 'Sent', 'Part received', ''].indexOf(String(p.Status == null ? '' : p.Status).trim()) >= 0 && !blank(p.PONo)) open[String(p.PONo)] = 1; });
  db.rows('POLines').forEach(function (l) { var k = String(l.PONo); if (H(open, k) && C(l.ItemCode) === c) ord[k] = (H(ord, k) ? ord[k] : 0) + num(l.Qty); });
  if (!Object.keys(ord).length) return '';
  db.rows('StockMoves').forEach(function (v) { var k = String(v.RefNo); if (String(v.RefType) === 'PO' && H(ord, k) && C(v.ItemCode) === c) got[k] = (H(got, k) ? got[k] : 0) + num(v.Qty); });
  return Object.keys(ord).filter(function (k) { return ord[k] > (H(got, k) ? got[k] : 0) + 1e-9; })[0] || '';
}
function oStSetRef_(db, code) {
  var cu = String(code).trim().toUpperCase();
  return db.hasTab('KitParts') && db.rows('KitParts').some(function (k) { return String(k.SetCode == null ? '' : k.SetCode).trim().toUpperCase() === cu; });
}
function oStYN_(v, what) { if (v !== 'Yes' && v !== 'No') oFail_('BADINPUT|' + what); return v; }
function oStNum_(v, lo, hi, dp, what) { return v == null || v === '' ? '' : oQeNum_(v, lo, hi, dp, what); }
function officeItemSave(token, x) {
  officeGate_(token, null);
  return oStW_(token, oStCan_, function (env, db, L) {
    x = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
    var nw = x.ev == null, row = null, code;
    var nk = '';
    if (nw && x.cls != null) { // B2: code by class (the form sends no code); nonce: a retry returns the item it made, never a 2nd one
      if (!OIC_CLS_.some(function (c) { return c[0] === x.cls; }) || (x.code != null && x.code !== '')) oFail_('BADINPUT|class');
      if (typeof x.nonce !== 'string' || !/^[\w-]{8,64}$/.test(x.nonce)) oFail_('BADINPUT|nonce');
      nk = 'OICN:' + x.nonce; var dn0 = env.cget(nk);
      if (dn0 && dn0.code && db.rows('Items').some(function (r) { return String(r.ItemCode) === dn0.code; })) return { code: dn0.code, again: true };
      x.code = oIcNext_(db, x.cls);
    }
    if (nw) {
      code = oStCode_(x.code); if (!code) oFail_('BADINPUT|item code');
      if (db.rows('Items').some(function (r) { return String(r.ItemCode == null ? '' : r.ItemCode).trim().toUpperCase() === code; })) oFail_('EXISTS|' + code);
    } else {
      row = oStItem_(db, x.code); code = String(row.ItemCode);
      if (typeof x.ev !== 'number' || x.ev !== oStEv_(row, oCanSeeMoney_(oAcc_(L)))) oFail_('STALE');
    }
    var cur = function (k) { return row ? row[k] : null; };
    var t = { Name: oQeTxt_(x.name, 80, 'name', true), Category: oStList_(db, 'ItemCategory', x.cat, cur('Category'), 'category'), Size: oB30Size_(db, x, cur('Size')), Unit: row && x.unit === '' && blank(row.Unit) ? '' : oStList_(db, 'Unit', x.unit, cur('Unit'), 'unit') }; // CR run 13: an unchanged blank unit (legacy item) passes on edit
    var n = { WeightKg: oStNum_(x.kg, 0, 10000, 3, 'weight'), ReorderLevel: oStNum_(x.reorder, 0, 1e6, 0, 'reorder level') };
    if (x.status !== 'Active' && x.status !== 'Inactive') oFail_('BADINPUT|status');
    var tr = oStYN_(x.tracked, 'stock tracked'), st = oStYN_(x.isSet, 'set'), fh = oStYN_(x.forHire, 'for hire'), fs = oStYN_(x.forSale, 'for sale'); // for hire / sale: the quote form offers the item on Rental / Sale quotes
    if (oIsDir_(oAcc_(L))) Object.keys(OST_PRICE_).forEach(function (k) { n[OST_PRICE_[k]] = oStNum_(x[k], 0, 1e9, 2, { hire: 'hire rate', sale: 'sale price', repl: 'replacement cost', repair: 'repair rate' }[k]); }); // others: kept
    if (row) { // stock already there must stay readable
      var q = oStQty_(db)[code] || {}, has = oStHas_(q, oStLocs_(db));
      var moved = db.rows('StockMoves').some(function (v) { return String(v.ItemCode) === code; }), kitN = oStSetRef_(db, code);
      if ((st === 'Yes') !== oStYes_(row.IsSet) && (moved || kitN || oStPart_(db, code))) oFail_('BADINPUT|set');
      if (tr === 'No' && oStYes_(row.StockTracked) && has) oFail_('BADINPUT|stock tracked');
      if (tr === 'No' && oStYes_(row.StockTracked) && oStRentHas_(db, code)) oFail_('BADINPUT|stock tracked'); // CR M8 run 2: rented-in items still with us (oStQty_ counts own only): off-hire needs tracking
      if (tr === 'No' && oStYes_(row.StockTracked) && oStPart_(db, code)) oFail_('BADINPUT|part tracked'); // CR run 6: a part of a set must stay tracked (the challan refuses the set)
      var po = tr === 'No' && oStYes_(row.StockTracked) ? oStOnOrder_(db, code) : ''; if (po) oFail_('ONORDER|' + po); // CR run 9: receivePO takes only tracked items
    }
    if (!row && st === 'Yes' && oStPart_(db, code)) oFail_('BADINPUT|set'); // listed as a part of a set already: a set can't be a part
    if (!row && tr === 'No' && oStPart_(db, code)) oFail_('BADINPUT|part tracked'); // listed as a part already: it must be tracked
    if (st === 'Yes' && tr === 'Yes') oFail_('BADINPUT|set tracked'); // CR run 15: a set's stock is its parts' (Sets.gs: sets StockTracked No; receivePO would post the set code)
    var p = {}, ch = [];
    Object.keys(t).forEach(function (k) { p[k] = oCell_(t[k]); if (!row || String(cur(k) == null ? '' : cur(k)) !== t[k]) ch.push(k); });
    Object.keys(n).forEach(function (k) { p[k] = n[k]; var a = cur(k); if (!row || (k === 'ReorderLevel' ? (n[k] || 0) !== (blank(a) ? 0 : num(a)) : n[k] === '' ? !blank(a) : blank(a) || num(a) !== n[k])) ch.push(k); }); // reorder: blank = 0
    p.Status = x.status; if (!row || oStSt_(row) !== x.status) ch.push('Status');
    p.StockTracked = tr; if (!row || oStYes_(row.StockTracked) !== (tr === 'Yes')) ch.push('StockTracked');
    p.IsSet = st === 'Yes' ? 'Yes' : ''; if (!row || oStYes_(row.IsSet) !== (st === 'Yes')) ch.push('IsSet');
    [['ForHire', fh], ['ForSale', fs]].forEach(function (f) { p[f[0]] = f[1]; if (!row || String(cur(f[0]) == null ? '' : cur(f[0])).trim() !== f[1]) ch.push(f[0]); }); // a blank cell becomes Yes / No
    if (oIPicOk_(db)) { var pc = oIPicArg_(db, x, row, env); p.PicID = pc; if (!row || pc !== oIPicOf_(db, row)) ch.push('PicID'); } else if (x.pic) oFail_('BADINPUT|picture'); /* F3: the item's picture */
    if (row && ch.indexOf('Unit') >= 0 && oStUnitUsed_(db, code)) oFail_('BADINPUT|unit'); // CR run 4: before any write
    if (row && !ch.length) return { code: code, same: true };
    var dn = row && (ch.indexOf('RepairRate') >= 0 || ch.indexOf('ReplacementCost') >= 0) ? oStDraftDN_(db, code) : '';
    if (dn) oFail_('DNOPEN|' + dn); // the draft note would print the new rate next to its stored amount: issue or cancel it first
    oQeRate_(env, L);
    if (x.sizeNew === true && oB30Mm_(t.Size) && oB30Ls_(db).length) oB30Add_(db, t.Size); // B30 (CR): a new size joins the shared list before the item is written (a failed append writes nothing; a retry adds the item once)
    var w, old = 0;
    if (!row) { var r = { ItemCode: code }; Object.keys(p).forEach(function (k) { r[k] = p[k]; }); db.insert('Items', r); w = oCtLog_(db, 'Item added', code, t.Name); }
    else { var patch = {}; ch.forEach(function (k) { patch[k] = p[k]; }); var prev = {}; ch.forEach(function (k) { prev[k] = row[k]; }); var po = oStPdfOld_(env, db, code, ch); old = po.n; try { uiPutRow_(db, 'Items', row, patch); } catch (e) { oStPdfBack_(env, db, po, code, prev); throw e; } w = oCtLog_(db, 'Item updated', code, ch.join(', ')); }
    if (nk) env.cput(nk, { code: code }, 21600);
    var o = { code: code }; if (row) o.old = old; if (w) o.warn = w;
    return o;
  });
}
function officeStockOpening(token, d) {
  officeGate_(token, null);
  return oStW_(token, oStHead_, function (env, db, L) {
    d = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    if (d.date == null || d.date === '') oFail_('BADINPUT|count date');
    var dt = oCtDay_(d.date, env, 'count date'); if (d.date > oDayOf_(env.now())) oFail_('BADINPUT|count date');
    if (!Array.isArray(d.rows) || !d.rows.length || d.rows.length > OST_LINES_) oFail_('BADINPUT|lines');
    var locs = oStLocs_(db), seen = oStMap_(), done = oStMap_();
    db.rows('StockMoves').forEach(function (v) { if (String(v.RefType) === 'Opening') done[String(v.ItemCode) + '|' + String(v.ToLoc)] = 1; });
    var rows = d.rows.map(function (r, i) {
      var n = 'line ' + (i + 1); r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
      var c = oStCode_(r.item), it = c ? find(db.rows('Items'), 'ItemCode', c) : null;
      if (!it || oStYes_(it.IsSet) || !oStYes_(it.StockTracked) || oStSt_(it) !== 'Active') oFail_('BADINPUT|' + n + ' item');
      var l = typeof r.loc === 'string' ? locs[r.loc] : null;
      if (!l || ['Yard', 'Repair'].indexOf(String(l.Type)) < 0 || String(l.Status || 'Active') !== 'Active') oFail_('BADINPUT|' + n + ' location');
      var q = oQeNum_(r.qty, 1, 1e6, 0, n + ' qty'), k = c + '|' + r.loc; if (!Number.isInteger(q)) oFail_('BADINPUT|' + n + ' qty'); // CR run 9: whole units only (oQeNum_ lets 1.0000001 through)
      if (seen[k]) oFail_('BADINPUT|' + n + ' (twice)');
      if (done[k]) oFail_('EXISTS|' + c + '|' + r.loc);
      seen[k] = 1;
      return { ItemCode: c, LocID: r.loc, Qty: q };
    });
    oQeRate_(env, L);
    var n0 = db.rows('StockMoves').length;
    try { postOpeningStock(db, rows, dt); }
    catch (e) { if (db.rows('StockMoves').length >= n0 + rows.length) return { n: rows.length, warn: 'LOG' }; throw e; } // the moves are in; only the audit line failed (SheetDb.insert writes all the moves in one setValues: never part of them)
    return { n: rows.length };
  });
}
function officeLocList(token) {
  var L = officeGate_(token, null); if (!oStSee_(oAcc_(L))) oFail_('NOACCESS');
  var env = oEnv_(), db = env.db();
  if (!db) oFail_('BUSY');
  var sites = oStSites_(db), ord = { Yard: 0, Repair: 1, Site: 2, Lost: 3, Scrap: 4 };
  var rows = db.rows('Locations').filter(function (l) { return !blank(l.LocID) && oHas_(ord, String(l.Type)); }).map(function (l) { return oStLocOut_(l, sites); })
    .sort(function (x, y) { return (ord[x.type] - ord[y.type]) || (x.code < y.code ? -1 : x.code > y.code ? 1 : 0); });
  return { can: oStHead_(oAcc_(L)), rows: rows };
}
function officeLocSave(token, x) {
  officeGate_(token, null);
  return oStW_(token, oStHead_, function (env, db, L) {
    x = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
    var code = oStCode_(x.code); if (!code || /^LOC-S\d+$/.test(code)) oFail_('BADINPUT|location code'); // LOC-S0001 ... = site locations (Sequences LOC)
    var name = oQeTxt_(x.name, 60, 'location name', true);
    if (x.type !== 'Yard' && x.type !== 'Repair') oFail_('BADINPUT|location type');
    var up = code.toUpperCase(); if (db.rows('Locations').some(function (l) { return String(l.LocID == null ? '' : l.LocID).trim().toUpperCase() === up; })) oFail_('EXISTS|' + code);
    oQeRate_(env, L);
    db.insert('Locations', { LocID: code, Name: oCell_(name), Type: x.type, SiteID: '', Status: 'Active' });
    var w = oCtLog_(db, 'Location added', code, x.type + ' · ' + name);
    return w ? { code: code, warn: w } : { code: code };
  });
}
// ----------------------------------------------------------------- Batch 8 (29 Nov): workshop — raw material in, production, repair to new sizes, scrap sale
// Raw material = item class RM (code RM-0001 …), counted in its own unit (Items.Unit: kg / tonne / m / nos …). Received on a GRN (StockIns):
//   StockMoves Supplier -> yard, RefType GRN; bought in another unit = converted (kg <-> tonne; weight <-> the item's unit via Items.WeightKg).
// Production order (Productions + ProdLines): inputs yard -> LOC-PROD (consumed), outputs LOC-PROD -> yard (made items, offcut back to raw =
//   an RM output), scrap LOC-PROD -> LOC-SCRAP as the scrap item (class SCR, kg). Input cost (GRN / earlier production unit costs, else
//   Items.AvgCost / ReplacementCost) is carried onto the outputs by weight (all outputs weighed) else by qty.
// Repair to new sizes = the existing Conversion engine (Sets.gs saveConversion / postConversion, Damage.Outcome): damaged item in Repair ->
//   output items to the yard, the rest written off at LOC-SCRAP; its scrap weight goes to LOC-SCRAP as the scrap item (RefType Conversion,
//   so cancelConversion reverses it too).
// Scrap sale (ScrapSales): scrap item LOC-SCRAP -> LOC-SOLD, RefType ScrapSale; amount = kg x rate (income, method Cash / bank / cheque).
// Bought for an order: a Sale challan with Material source "Bought for this order" (MatSource Vendor on a Sale): no stock in / out (Sets.gs).
// Every write: nonce kept durably on its row (a retry finishes the same record, never a 2nd); header row first, moves, then Posted.
var OB8_UNITS_ = ['nos', 'pc', 'set', 'm', 'ft', 'kg', 'tonne', 'sheet', 'length', 'bundle', 'lot'];
var OB8_W_ = { kg: 1, tonne: 1000 }; // weight units -> kg
var OB8_PROD_ = 'LOC-PROD';
var OB8_T_ = {
  StockIns: ['GRNNo', 'InDate', 'ItemCode', 'Qty', 'BuyQty', 'BuyUnit', 'LocID', 'UnitCost', 'Amount', 'SupID', 'BillID', 'Ref', 'Status', 'Notes', 'MadeBy', 'Nonce', 'CancelReason'],
  Productions: ['ProdID', 'ProdDate', 'LocID', 'Status', 'InCost', 'ScrapKg', 'Notes', 'MadeBy', 'Nonce', 'CancelReason'],
  ProdLines: ['ProdLineID', 'ProdID', 'Dir', 'ItemCode', 'Qty', 'UnitCost', 'Cost'],
  ScrapSales: ['SSID', 'SaleDate', 'ItemCode', 'Qty', 'Rate', 'Amount', 'Buyer', 'Method', 'Ref', 'Status', 'MadeBy', 'Nonce', 'CancelReason']
};
var OB8_SEQ_ = [['GRN', 'CAE/GRN/', 3], ['PRD', 'CAE/PRD/', 3], ['SS', 'CAE/SS/', 3]];
var OB8_METHODS_ = ['Cash', 'Bank transfer', 'Cheque'];
function oB8Ready_(db) {
  return Object.keys(OB8_T_).every(function (t) { return db.hasTab(t); }) && !!find(db.rows('Locations'), 'LocID', OB8_PROD_) && !!find(db.rows('Locations'), 'LocID', LOC.SCRAP) &&
    db.rows('Items').some(function (r) { return /^SCR-\d+$/.test(String(r.ItemCode || '')); }) && (!db.hasTab('Conversions') || db.headers('Conversions').indexOf('Nonce') >= 0) && !oB8UnitsMissing_(db).length;
}
function oB8UnitsMissing_(db) { var u = uiList_(db, 'Unit'); return OB8_UNITS_.filter(function (x) { return u.indexOf(x) < 0; }); }
function oB8Setup_(db) { // first workshop use: tabs, number series, workshop location, scrap item, units (safe to repeat)
  Object.keys(OB8_T_).forEach(function (t) { if (!db.hasTab(t)) db.ensureTab(t, OB8_T_[t]); else OB8_T_[t].forEach(function (c) { db.ensureColumn(t, c); }); });
  if (db.hasTab('Conversions')) db.ensureColumn('Conversions', 'Nonce');
  var yr = String(today().getFullYear()), seqs = db.rows('Sequences');
  OB8_SEQ_.forEach(function (s) { if (!seqs.some(function (x) { return String(x.SeqKey).indexOf(s[0] + '-') === 0; })) db.insert('Sequences', { SeqKey: s[0] + '-' + yr, Prefix: s[1], Year: yr, Pad: s[2], LastNo: 0 }); });
  if (!find(db.rows('Sequences'), 'SeqKey', 'PRL')) db.insert('Sequences', { SeqKey: 'PRL', Prefix: 'PRL-', Year: '', Pad: 5, LastNo: 0 });
  if (db.ss && typeof ensureAllowed_ === 'function') { try { ensureAllowed_(db, 'Locations', 'Type', ['Workshop', 'Scrap']); ensureAllowed_(db, 'StockMoves', 'RefType', ['GRN', 'GRN-Cancel', 'Production', 'Production-Cancel', 'ScrapSale', 'ScrapSale-Cancel', 'Conversion', 'Conversion-Cancel']); } catch (e) { /* no dropdown there */ } }
  if (!find(db.rows('Locations'), 'LocID', OB8_PROD_)) db.insert('Locations', { LocID: OB8_PROD_, Name: 'Workshop (production / repair)', Type: 'Workshop', SiteID: '', Status: 'Active' });
  if (!find(db.rows('Locations'), 'LocID', LOC.SCRAP)) db.insert('Locations', { LocID: LOC.SCRAP, Name: 'Scrap / write-off', Type: 'Scrap', SiteID: '', Status: 'Active' });
  if (!db.rows('Items').some(function (r) { return /^SCR-\d+$/.test(String(r.ItemCode || '')); })) db.insert('Items', { ItemCode: 'SCR-0001', Name: 'MS scrap (steel)', Category: '', Unit: 'kg', StockTracked: 'Yes', ForSale: 'Yes', ForHire: 'No', Status: 'Active' });
  var miss = oB8UnitsMissing_(db);
  if (miss.length && db.hasTab('Lists') && db.headers('Lists').indexOf('Unit') >= 0 && db.ss) { // the live Units list: added below the last unit
    var sh = db.sheet('Lists'), j = db.headers('Lists').indexOf('Unit') + 1, v = sh.getRange(2, j, Math.max(sh.getLastRow() - 1, 1), 1).getValues(), n = 0;
    for (var i = v.length - 1; i >= 0; i--) if (!blank(v[i][0])) { n = i + 1; break; }
    sh.getRange(2 + n, j, miss.length, 1).setValues(miss.map(function (u) { return [u]; }));
  }
}
function oB8Item_(db, code, what) { // a stock item the workshop can move (tracked, not a set, active)
  var c = oStCode_(code), it = c ? find(db.rows('Items'), 'ItemCode', c) : null;
  if (!it || oStYes_(it.IsSet) || !oStYes_(it.StockTracked) || oStSt_(it) !== 'Active') oFail_('BADINPUT|' + what);
  return it;
}
function oB8Scrap_(it) { return /^SCR-\d+$/.test(String(it.ItemCode)); }
function oB8Q_(v, what) { return oQeNum_(v, 0.001, 1e7, 3, what); } // up to 3 decimals (kg, m)
function oB8Wt_(it) { var w = num(it.WeightKg); return isFinite(w) && w > 0 ? w : 0; }
function oB8Conv_(it, q, u) { // qty bought in unit u -> the item's own unit; null = can't convert
  var iu = String(it.Unit || '').trim(); if (!u || u === iu) return q;
  if (OB8_W_[u] && OB8_W_[iu]) return q * OB8_W_[u] / OB8_W_[iu];
  var w = oB8Wt_(it); if (!w) return null;
  if (OB8_W_[u]) return q * OB8_W_[u] / w; // bought by weight, counted per piece / metre: kg per unit
  if (OB8_W_[iu]) return null; // counted by weight, bought per piece: the piece weight is not the item's
  return null;
}
function oB8Cost_(db, code, cache) { // unit cost of an item: GRNs + production outputs (weighted), else AvgCost (POs), else replacement cost
  if (cache && code in cache) return cache[code];
  var q = 0, v = 0;
  if (db.hasTab('StockIns')) db.rows('StockIns').forEach(function (r) { if (String(r.ItemCode) === code && String(r.Status) === 'Posted' && num(r.Qty) > 0 && !blank(r.UnitCost)) { q += num(r.Qty); v += num(r.Qty) * num(r.UnitCost); } });
  if (db.hasTab('Productions')) { // B20: a production's full unit cost (raw + direct costs − scrap value); made for a job = that job's, not stock
    var P20 = cache ? (cache.__p20 || (cache.__p20 = oB20Prods_(db))) : oB20Prods_(db);
    Object.keys(P20).forEach(function (id) { var o = P20[id]; if (o.kind === 'Job') return; o.outs.forEach(function (x) { if (x.code === code && x.q > 0) { q += x.q; v += x.q * x.uc; } }); }); }
  var it = find(db.rows('Items'), 'ItemCode', code) || {}, c = q > 0 ? v / q : num(it.AvgCost) > 0 ? num(it.AvgCost) : num(it.ReplacementCost) > 0 ? num(it.ReplacementCost) : 0;
  c = isFinite(c) ? Math.round(c * 10000) / 10000 : 0;
  if (cache) cache[code] = c; return c;
}
function oB8Moves_(db, ref, kind, date, mv) { // [item, qty, from, to] -> StockMoves (own stock)
  if (!mv.length) return;
  var ids = nextIds(db, 'MV', mv.length), now = new Date(), oc = chOwnCol_(db);
  db.insert('StockMoves', mv.map(function (m, i) { var r = { MoveID: ids[i], MoveDate: date, ItemCode: m[0], Qty: m[1], FromLoc: m[2], ToLoc: m[3], RefType: kind, RefNo: ref, JobNo: '', PostedBy: user_(), PostedAt: now }; if (oc) r.Owner = ''; return r; }));
}
function oB8Mine_(db, ref, kind) { return db.rows('StockMoves').filter(function (v) { return String(v.RefNo) === ref && String(v.RefType) === kind; }); }
function oB8Back_(db, ref, kind, date, why) { // reverse a record's moves; refused when the stock it put somewhere is gone
  var mv = kind === 'GRN' && oB8Mine_(db, ref, 'GRN-Correct').length ? oB33Net_(db, ref) : oB8Mine_(db, ref, kind), q = oStQty_(db), errs = [];
  mv.forEach(function (v) { var x = q[String(v.ItemCode)] || {}, t = String(v.ToLoc); if (t === OB8_PROD_ || t === LOC.SOLD) return; if ((x[t] || 0) < num(v.Qty) - 1e-9) errs.push(v.ItemCode + ' at ' + t); x[t] = (x[t] || 0) - num(v.Qty); });
  if (errs.length) oFail_('USED|' + errs.join(', '));
  oB8Moves_(db, ref, kind + '-Cancel', date, mv.map(function (v) { return [String(v.ItemCode), num(v.Qty), String(v.ToLoc), String(v.FromLoc)]; }));
}
function oB8Nonce_(x) { if (typeof x.nonce !== 'string' || !/^[\w-]{8,64}$/.test(x.nonce)) oFail_('BADINPUT|nonce'); return x.nonce; }
function oB8Again_(db, t, x) { return db.hasTab(t) ? db.rows(t).filter(function (r) { return String(r.Nonce || '') === x.nonce; })[0] || null : null; }
function oB8Reason_(v) { return oQeTxt_(v, 200, 'reason', true); }
function oB8W_(token, can, fn) { return oStW_(token, can, function (env, db, L) { if (!oB8Ready_(db)) { oB8Setup_(db); db = env.db() || db; } return fn(env, db, L); }); }
function oB8SaleX_(a) { return oStHead_(a) || oIsDir_(a) || (a.AC || 0) >= 3; }
function oB8SaleCan_(a) { return oStHead_(a) || oIsDir_(a) || (a.AC || 0) >= 2; }
function oB8Day_(x, env) { var d = oCtDay_(x.date, env, 'date'); if (!d || x.date > oDayOf_(env.now())) oFail_('BADINPUT|date'); return d; }

// the workshop screen: what can be picked + the latest records
function officeWsList(token) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oStSee_(a)) oFail_('NOACCESS');
  var M = oCanSeeMoney_(a), env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY');
  if (!oB8Ready_(db) && oStCan_(a)) { env.lock(function () { var d = env.db(); if (d && !oB8Ready_(d)) oB8Setup_(d); }); db = env.db() || db; }
  var locs = oStLocs_(db), Q = oStQty_(db), cc = {}, so = [], it = [];
  db.rows('Items').forEach(function (r) { if (blank(r.ItemCode) || oStYes_(r.IsSet) || !oStYes_(r.StockTracked) || oStSt_(r) !== 'Active' || it.some(function (x) { return x.code === String(r.ItemCode); })) return;
    var c = String(r.ItemCode), q = Q[c] || {}, g = oStGroups_(q, locs), o = { code: c, name: oUncell_(r.Name), size: oUncell_(r.Size), unit: oUncell_(r.Unit), kg: oB8Wt_(r), yard: g.yard, rep: r2(q[LOC.REPAIR] || 0), scrap: r2(q[LOC.SCRAP] || 0), at: {} };
    Object.keys(q).forEach(function (l) { if (locs[l] && ['Yard', 'Repair'].indexOf(String(locs[l].Type)) >= 0 && Math.abs(q[l]) > 1e-9) o.at[l] = r2(q[l]); });
    if (/^RM-/.test(c)) o.rm = true; if (oB8Scrap_(r)) o.scr = true; if (M) o.cost = oB8Cost_(db, c, cc); it.push(o); });
  var yl = Object.keys(locs).filter(function (k) { var t = String(locs[k].Type); return (t === 'Yard' || t === 'Repair') && String(locs[k].Status || 'Active') === 'Active'; }).map(function (k) { return { code: k, name: oUncell_(locs[k].Name), type: String(locs[k].Type) }; });
  if (db.hasTab('Suppliers')) db.rows('Suppliers').forEach(function (s) { if (!blank(s.SupID) && String(s.Status) !== 'Inactive') so.push({ id: String(s.SupID), name: oUncell_(s.Name) }); });
  var bills = !M || !db.hasTab('Bills') ? [] : db.rows('Bills').filter(function (b) { return !blank(b.BillID) && String(b.Status) !== 'Cancelled'; }).map(function (b) { return { id: String(b.BillID), sup: String(b.SupID || ''), ref: oUncell_(b.SupplierInvNo), job: oUncell_(b.JobNo) }; });
  var dmg = !db.hasTab('Damage') ? [] : db.rows('Damage').filter(function (d) { return String(d.Status) !== 'Cancelled' && num(d.QtyDamaged) > 0 && blank(d.Outcome); }).map(function (d) { return { id: String(d.DamageID), code: String(d.ItemCode), qty: num(d.QtyDamaged), job: oUncell_(d.JobNo) }; });
  var dd = function (v) { return oDay_(v); }, last = function (t, k, f) { if (!db.hasTab(t)) return []; return db.rows(t).filter(function (r) { return !blank(r[k]); }).map(f).sort(function (x, y) { return x.d < y.d ? 1 : x.d > y.d ? -1 : x.no < y.no ? 1 : -1; }).slice(0, 40); };
  var pl = {}; if (db.hasTab('ProdLines')) db.rows('ProdLines').forEach(function (l) { var k = String(l.ProdID); (pl[k] = pl[k] || []).push({ dir: String(l.Dir), code: String(l.ItemCode), q: num(l.Qty), uc: M && !blank(l.UnitCost) ? num(l.UnitCost) : null }); });
  var rec = {
    grn: last('StockIns', 'GRNNo', function (r) { var o = { ev: oB33GrnEv_(r), fk: oUncell_(r.ForKind), fj: oUncell_(r.ForJob), fq: oUncell_(r.ForQuote), no: String(r.GRNNo), d: dd(r.InDate), code: String(r.ItemCode), q: num(r.Qty), bq: num(r.BuyQty), bu: oUncell_(r.BuyUnit), loc: String(r.LocID), sup: String(r.SupID || ''), bill: String(r.BillID || ''), ref: oUncell_(r.Ref), st: String(r.Status) }; if (M) { o.amt = blank(r.Amount) ? null : num(r.Amount); o.uc = blank(r.UnitCost) ? null : num(r.UnitCost); } return o; }),
    prod: last('Productions', 'ProdID', function (r) { var o = { no: String(r.ProdID), d: dd(r.ProdDate), loc: String(r.LocID), st: String(r.Status), notes: oUncell_(r.Notes), lines: pl[String(r.ProdID)] || [], fk: oUncell_(r.ForKind), fj: oUncell_(r.ForJob), fq: oUncell_(r.ForQuote), asset: oUncell_(r.AssetID) }; if (M) o.cost = num(r.InCost); return o; }),
    conv: last('Conversions', 'ConvID', function (r) { var cl = db.rows('ConvLines').filter(function (l) { return String(l.ConvID) === String(r.ConvID); }).map(function (l) { return { code: String(l.ToItem), q: num(l.Qty), kind: String(l.Kind || 'Output') }; });
      var o = { no: String(r.ConvID), d: dd(r.ConvDate), code: String(r.FromItem), q: num(r.FromQty), dmg: String(r.DamageID || ''), st: String(r.Status), lines: cl }; if (M && !blank(r.WriteOff)) o.wo = num(r.WriteOff); return o; }),
    ss: last('ScrapSales', 'SSID', function (r) { var o = { no: String(r.SSID), d: dd(r.SaleDate), code: String(r.ItemCode), q: num(r.Qty), buyer: oUncell_(r.Buyer), method: String(r.Method || ''), ref: oUncell_(r.Ref), st: String(r.Status) }; if (M) { o.rate = num(r.Rate); o.amt = num(r.Amount); } return o; })
  };
  var F = oB20Pick_(db), o8 = { can: oStCan_(a), head: oStHead_(a), sale: oB8SaleCan_(a), sx: oB8SaleX_(a), money: M, today: oDayOf_(env.now()), units: uiList_(db, 'Unit'), items: it, locs: yl, sups: so, bills: bills, dmg: dmg, rec: rec, methods: OB8_METHODS_.slice(), jobs: F.jobs, qts: F.qts };
  if (M) o8.srate = oB20ScrapRate_(db); return o8;
}
// x = { nonce, date, item, qty, unit, loc, cost (Tk per bought unit; money logins), sup, bill, ref, notes }
function officeStockIn(token, x) {
  officeGate_(token, null);
  return oB8W_(token, oStCan_, function (env, db, L) {
    x = x && typeof x === 'object' && !Array.isArray(x) ? x : {}; oB8Nonce_(x);
    var was = oB8Again_(db, 'StockIns', x);
    if (was) { var no0 = String(was.GRNNo); if (String(was.Status) !== 'Posted') { if (!oB8Mine_(db, no0, 'GRN').length) oB8Moves_(db, no0, 'GRN', was.InDate, [[String(was.ItemCode), num(was.Qty), LOC.SUPPLIER, String(was.LocID)]]); db.update('StockIns', was, { Status: 'Posted' }); } return { no: no0, again: true }; }
    var d = oB8Day_(x, env), it = oB8Item_(db, x.item, 'item'), bq = oB8Q_(x.qty, 'qty'), u = typeof x.unit === 'string' && x.unit ? x.unit : String(it.Unit || '');
    if (uiList_(db, 'Unit').indexOf(u) < 0 && u !== String(it.Unit || '')) oFail_('BADINPUT|unit');
    var q = oB8Conv_(it, bq, u); if (q == null) oFail_('NOCONV|' + u + '|' + String(it.Unit || '')); q = Math.round(q * 1000) / 1000; if (!(q > 0)) oFail_('BADINPUT|qty');
    var locs = oStLocs_(db), l = typeof x.loc === 'string' ? locs[x.loc] : null; if (!l || String(l.Type) !== 'Yard' || String(l.Status || 'Active') !== 'Active') oFail_('BADINPUT|location');
    if (locType(db, LOC.SUPPLIER) !== 'Supplier') oFail_('BADINPUT|supplier location');
    var M = oCanSeeMoney_(oAcc_(L)), cost = x.cost == null || x.cost === '' || !M ? '' : oQeNum_(x.cost, 0, 1e9, 4, 'cost');
    var sup = '', bill = '';
    if (typeof x.sup === 'string' && x.sup) { var s = db.hasTab('Suppliers') ? find(db.rows('Suppliers'), 'SupID', x.sup) : null; if (!s) oFail_('BADINPUT|supplier'); sup = String(s.SupID); }
    if (typeof x.bill === 'string' && x.bill) { var b = db.hasTab('Bills') ? find(db.rows('Bills'), 'BillID', x.bill) : null; if (!b || String(b.Status) === 'Cancelled' || (sup && String(b.SupID) !== sup)) oFail_('BADINPUT|bill'); bill = String(b.BillID); if (!sup) sup = String(b.SupID || ''); }
    var tg = oB20Tag_(db, x, OB20_GFOR_); oB20Col_(db, 'StockIns', OB20_COLS_.StockIns); // B20: what it is for (required)
    oQeRate_(env, L);
    var no = nextId(db, 'GRN', d), amt = cost === '' ? '' : r2(cost * bq), uc = cost === '' ? '' : Math.round(amt / q * 10000) / 10000;
    var row = { ForKind: tg.ForKind, ForJob: tg.ForJob, ForQuote: tg.ForQuote, GRNNo: no, InDate: d, ItemCode: String(it.ItemCode), Qty: q, BuyQty: bq, BuyUnit: u, LocID: x.loc, UnitCost: uc, Amount: amt, SupID: sup, BillID: bill, Ref: oCell_(oQeTxt_(x.ref, 40, 'ref')), Status: 'Draft', Notes: oCell_(oQeTxt_(x.notes, 300, 'note')), MadeBy: oCell_(L.name || L.email), Nonce: x.nonce, CancelReason: '' };
    db.insert('StockIns', row);
    oB8Moves_(db, no, 'GRN', d, [[row.ItemCode, q, LOC.SUPPLIER, x.loc]]);
    db.update('StockIns', must(db, 'StockIns', 'GRNNo', no), { Status: 'Posted' });
    var w = oCtLog_(db, 'Stock received', no, row.ItemCode + ' ' + q + ' ' + (it.Unit || '') + (u !== String(it.Unit || '') ? ' (= ' + bq + ' ' + u + ')' : '') + ' → ' + x.loc + (sup ? ' · ' + sup : '') + (bill ? ' · ' + bill : ''));
    var o = { no: no, qty: q }; if (w) o.warn = w; return o;
  });
}
// x = { nonce, date, loc, ins: [{ item, qty }], outs: [{ item, qty }], scrap: { item, qty } (kg), notes }
function officeProdSave(token, x) {
  officeGate_(token, null);
  return oB8W_(token, oStCan_, function (env, db, L) {
    x = x && typeof x === 'object' && !Array.isArray(x) ? x : {}; oB8Nonce_(x);
    var was = oB8Again_(db, 'Productions', x);
    if (was) { var n0 = String(was.ProdID); if (String(was.Status) !== 'Posted') { if (!oB8Mine_(db, n0, 'Production').length) oB8Moves_(db, n0, 'Production', was.ProdDate, oB8ProdMv_(db, n0, String(was.LocID))); db.update('Productions', was, { Status: 'Posted' }); } return { no: n0, again: true }; }
    var d = oB8Day_(x, env), locs = oStLocs_(db), l = typeof x.loc === 'string' ? locs[x.loc] : null;
    if (!l || String(l.Type) !== 'Yard' || String(l.Status || 'Active') !== 'Active') oFail_('BADINPUT|location');
    var lines = function (a, what) { if (!Array.isArray(a) || a.length > 60) oFail_('BADINPUT|' + what); var seen = {}; return a.map(function (r, i) { r = r && typeof r === 'object' ? r : {}; var it = oB8Item_(db, r.item, what + ' line ' + (i + 1)), c = String(it.ItemCode); if (seen[c]) oFail_('BADINPUT|' + what + ' line ' + (i + 1) + ' (twice)'); seen[c] = 1; return { it: it, c: c, q: oB8Q_(r.qty, what + ' line ' + (i + 1) + ' qty') }; }); };
    var ins = lines(x.ins, 'used'), outs = lines(x.outs, 'made');
    if (!ins.length) oFail_('BADINPUT|used'); if (!outs.length) oFail_('BADINPUT|made');
    ins.forEach(function (a) { if (oB8Scrap_(a.it)) oFail_('BADINPUT|used ' + a.c); });
    outs.forEach(function (o) { if (oB8Scrap_(o.it)) oFail_('BADINPUT|made ' + o.c + ' (scrap goes in Scrap)'); if (ins.some(function (a) { return a.c === o.c; })) oFail_('BADINPUT|made ' + o.c + ' (also used: use less of it instead)'); });
    var sc = null; if (x.scrap && x.scrap.qty != null && x.scrap.qty !== '') { var si = oB8Item_(db, x.scrap.item, 'scrap item'); if (!oB8Scrap_(si)) oFail_('BADINPUT|scrap item'); sc = { c: String(si.ItemCode), q: oB8Q_(x.scrap.qty, 'scrap kg') }; }
    var Q = oStQty_(db), short = ins.filter(function (a) { return ((Q[a.c] || {})[x.loc] || 0) < a.q - 1e-9; }).map(function (a) { return a.c + ' ' + r2((Q[a.c] || {})[x.loc] || 0); });
    if (short.length) oFail_('SHORT|' + short.join(', '));
    var tg = oB20Tag_(db, x, OB20_FOR_), srt = !sc ? '' : x.scrapRate != null && x.scrapRate !== '' && oCanSeeMoney_(oAcc_(L)) ? oQeNum_(x.scrapRate, 0, 1e6, 2, 'scrap rate') : oB20ScrapRate_(db); // B20
    oB20Col_(db, 'Productions', OB20_COLS_.Productions);
    oQeRate_(env, L);
    var cc = {}, inCost = r2(ins.reduce(function (s, a) { return s + a.q * oB8Cost_(db, a.c, cc); }, 0));
    var byW = outs.every(function (o) { return oB8Wt_(o.it) > 0; }), base = outs.reduce(function (s, o) { return s + o.q * (byW ? oB8Wt_(o.it) : 1); }, 0);
    var no = nextId(db, 'PRD', d), ids = nextIds(db, 'PRL', ins.length + outs.length + (sc ? 1 : 0)), k = 0, pr = [];
    ins.forEach(function (a) { var u = oB8Cost_(db, a.c, cc); pr.push({ ProdLineID: ids[k++], ProdID: no, Dir: 'In', ItemCode: a.c, Qty: a.q, UnitCost: u, Cost: r2(a.q * u) }); });
    outs.forEach(function (o) { var share = base > 0 ? inCost * o.q * (byW ? oB8Wt_(o.it) : 1) / base : 0; pr.push({ ProdLineID: ids[k++], ProdID: no, Dir: 'Out', ItemCode: o.c, Qty: o.q, UnitCost: o.q ? Math.round(share / o.q * 10000) / 10000 : 0, Cost: r2(share) }); });
    if (sc) pr.push({ ProdLineID: ids[k++], ProdID: no, Dir: 'Scrap', ItemCode: sc.c, Qty: sc.q, UnitCost: '', Cost: '' });
    db.insert('Productions', { ForKind: tg.ForKind, ForJob: tg.ForJob, ForQuote: tg.ForQuote, ScrapRate: srt, AssetID: '', ProdID: no, ProdDate: d, LocID: x.loc, Status: 'Draft', InCost: inCost, ScrapKg: sc ? sc.q : '', Notes: oCell_(oQeTxt_(x.notes, 300, 'note')), MadeBy: oCell_(L.name || L.email), Nonce: x.nonce, CancelReason: '' });
    db.insert('ProdLines', pr);
    oB8Moves_(db, no, 'Production', d, oB8ProdMv_(db, no, x.loc));
    db.update('Productions', must(db, 'Productions', 'ProdID', no), { Status: 'Posted' });
    var wt = function (a) { return a.reduce(function (s, o) { return s + o.q * oB8Wt_(o.it); }, 0); }, kin = r2(wt(ins)), kout = r2(wt(outs) + (sc ? sc.q : 0));
    var w = oCtLog_(db, 'Production posted', no, ins.length + ' used → ' + outs.length + ' made' + (sc ? ' + ' + sc.q + ' kg scrap' : '') + ' · cost Tk ' + inCost);
    var o = { no: no, kgIn: kin, kgOut: kout }; if (w) o.warn = w; return o;
  });
}
function oB8ProdMv_(db, no, loc) { // the moves a production makes, from its lines
  return db.rows('ProdLines').filter(function (l) { return String(l.ProdID) === no; }).map(function (l) {
    var dir = String(l.Dir), c = String(l.ItemCode), q = num(l.Qty); return dir === 'In' ? [c, q, loc, OB8_PROD_] : dir === 'Out' ? [c, q, OB8_PROD_, loc] : [c, q, OB8_PROD_, LOC.SCRAP]; });
}
function officeProdCancel(token, id, reason) {
  officeGate_(token, null);
  return oB8W_(token, oStHead_, function (env, db, L) {
    var p = typeof id === 'string' && db.hasTab('Productions') ? find(db.rows('Productions'), 'ProdID', id) : null; if (!p) oFail_('NOTFOUND');
    if (String(p.Status) !== 'Posted') oFail_('STATE|' + String(p.Status)); var why = oB8Reason_(reason);
    var fa = oB20Fa_(db, id); if (fa) oFail_('FAPROD|' + String(fa.AssetID)); // B20: made into a fixed asset — cancel the asset first
    oQeRate_(env, L); oB8Back_(db, id, 'Production', p.ProdDate, why);
    db.update('Productions', p, { Status: 'Cancelled', CancelReason: oCell_(why) });
    var w = oCtLog_(db, 'Production cancelled', id, why); return w ? { no: id, warn: w } : { no: id };
  });
}
function officeStockInCancel(token, id, reason) {
  officeGate_(token, null);
  return oB8W_(token, oStHead_, function (env, db, L) {
    var g = typeof id === 'string' && db.hasTab('StockIns') ? find(db.rows('StockIns'), 'GRNNo', id) : null; if (!g) oFail_('NOTFOUND');
    if (String(g.Status) !== 'Posted') oFail_('STATE|' + String(g.Status)); var why = oB8Reason_(reason);
    oQeRate_(env, L); oB8Back_(db, id, 'GRN', g.InDate, why);
    db.update('StockIns', g, { Status: 'Cancelled', CancelReason: oCell_(why) });
    var w = oCtLog_(db, 'Stock receipt cancelled', id, why); return w ? { no: id, warn: w } : { no: id };
  });
}
// Repair to new sizes (the existing Conversion engine): x = { nonce, date, damageId | item, qty, outs: [{ item, qty }], scrap: { item, qty } (kg), notes }
function officeRepairSave(token, x) {
  officeGate_(token, null);
  return oB8W_(token, oStCan_, function (env, db, L) {
    x = x && typeof x === 'object' && !Array.isArray(x) ? x : {}; oB8Nonce_(x);
    var was = oB8Again_(db, 'Conversions', x);
    if (was) { if (String(was.Status) === 'Posted') { oB8ConvScrap_(db, String(was.ConvID), was.ConvDate); return { no: String(was.ConvID), again: true }; } oFail_('STATE|' + String(was.Status)); }
    var d = oB8Day_(x, env), dm = null, it;
    if (typeof x.damageId === 'string' && x.damageId) { dm = find(db.rows('Damage'), 'DamageID', x.damageId); if (!dm || String(dm.Status) === 'Cancelled' || !blank(dm.Outcome) || !(num(dm.QtyDamaged) > 0)) oFail_('BADINPUT|damage row'); it = oB8Item_(db, String(dm.ItemCode), 'item'); }
    else it = oB8Item_(db, x.item, 'item');
    var c = String(it.ItemCode), q = oB8Q_(x.qty, 'qty');
    if (dm && q > num(dm.QtyDamaged) + 1e-9) oFail_('BADINPUT|qty (damage row has ' + num(dm.QtyDamaged) + ')');
    var have = (oStQty_(db)[c] || {})[LOC.REPAIR] || 0; if (have < q - 1e-9) oFail_('SHORT|' + c + ' ' + r2(have) + ' in repair');
    if (!Array.isArray(x.outs) || x.outs.length > 30) oFail_('BADINPUT|made');
    var seen = {}, outs = x.outs.map(function (r, i) { r = r && typeof r === 'object' ? r : {}; var t = oB8Item_(db, r.item, 'made line ' + (i + 1)), tc = String(t.ItemCode); if (oB8Scrap_(t) || seen[tc]) oFail_('BADINPUT|made line ' + (i + 1)); seen[tc] = 1; return { toItem: tc, qty: oB8Q_(r.qty, 'made line ' + (i + 1) + ' qty'), kind: 'Output' }; });
    if (seen[c] && outs.filter(function (o) { return o.toItem === c; })[0].qty > q + 1e-9) oFail_('BADINPUT|made ' + c + ' (more than the qty)');
    var sc = null; if (x.scrap && x.scrap.qty != null && x.scrap.qty !== '') { var si = oB8Item_(db, x.scrap.item, 'scrap item'); if (!oB8Scrap_(si)) oFail_('BADINPUT|scrap item'); sc = { c: String(si.ItemCode), q: oB8Q_(x.scrap.qty, 'scrap kg') }; }
    oQeRate_(env, L);
    var lines = (outs.length ? outs : [{ toItem: c, qty: q, kind: 'Scrap' }]).concat(sc ? [{ toItem: sc.c, qty: sc.q, kind: 'Scrap' }] : []); // the scrap kg kept as a Scrap line (no move by the engine): a retry adds its move if missing
    var r = saveConversion(db, { date: x.date, locId: LOC.REPAIR, fromItem: c, fromQty: q, damageId: dm ? String(dm.DamageID) : '', notes: oQeTxt_(x.notes, 300, 'note'), post: false, lines: lines });
    var cv = must(db, 'Conversions', 'ConvID', r.ref); db.update('Conversions', cv, { Nonce: x.nonce, SubmittedBy: oCell_(L.name || L.email) });
    try { var p = postConversion(db, r.ref); } catch (e) { db.update('Conversions', must(db, 'Conversions', 'ConvID', r.ref), { Nonce: '' }); cancelConversion(db, r.ref); oFail_('NOTPOSTED|' + String(e.message || e).replace(/^Not posted:\n/, '').replace(/\n/g, '; ').slice(0, 300)); }
    oB8ConvScrap_(db, r.ref, d);
    var w = oCtLog_(db, 'Repair posted', r.ref, p.outcome + ' · ' + q + ' ' + c + (sc ? ' · ' + sc.q + ' kg scrap' : ''));
    var o = { no: r.ref, outcome: p.outcome }; if (oCanSeeMoney_(oAcc_(L))) o.wo = p.value; if (w) o.warn = w; return o;
  });
}
function oB8ConvScrap_(db, id, d) { // a posted repair's scrap kg (its Scrap line of a scrap item) -> LOC-SCRAP, once
  if (oB8Mine_(db, id, 'Conversion').some(function (v) { return String(v.FromLoc) === OB8_PROD_; })) return;
  var mv = convLines_(db, id).filter(function (l) { return String(l.Kind) === 'Scrap' && /^SCR-\d+$/.test(String(l.ToItem)) && num(l.Qty) > 0; }).map(function (l) { return [String(l.ToItem), num(l.Qty), OB8_PROD_, LOC.SCRAP]; });
  oB8Moves_(db, id, 'Conversion', d, mv);
}
function officeRepairCancel(token, id, reason) {
  officeGate_(token, null);
  return oB8W_(token, oStHead_, function (env, db, L) {
    var cv = typeof id === 'string' && db.hasTab('Conversions') ? find(db.rows('Conversions'), 'ConvID', id) : null; if (!cv) oFail_('NOTFOUND');
    if (String(cv.Status) !== 'Posted') oFail_('STATE|' + String(cv.Status)); var why = oB8Reason_(reason);
    var q = oStQty_(db), gone = oB8Mine_(db, id, 'Conversion').filter(function (v) { return String(v.ToLoc) === LOC.SCRAP && String(v.FromLoc) === OB8_PROD_; }).filter(function (v) { var x = q[String(v.ItemCode)] || {}; x[LOC.SCRAP] = (x[LOC.SCRAP] || 0) - num(v.Qty); return x[LOC.SCRAP] < -1e-9; });
    if (gone.length) oFail_('USED|' + String(gone[0].ItemCode) + ' at ' + LOC.SCRAP);
    oQeRate_(env, L);
    try { cancelConversion(db, id); } catch (e) { oFail_('USED|' + String(e.message || e).replace(/^Cannot cancel:\n/, '').replace(/\n/g, '; ').slice(0, 200)); }
    var w = oCtLog_(db, 'Repair cancelled', id, why); return w ? { no: id, warn: w } : { no: id };
  });
}
// x = { nonce, date, item (scrap), qty (kg), rate (Tk / kg), buyer, method, ref }
function officeScrapSale(token, x) {
  officeGate_(token, null);
  return oB8W_(token, oB8SaleCan_, function (env, db, L) {
    x = x && typeof x === 'object' && !Array.isArray(x) ? x : {}; oB8Nonce_(x);
    var was = oB8Again_(db, 'ScrapSales', x);
    if (was) { var n0 = String(was.SSID); if (String(was.Status) !== 'Posted') { if (!oB8Mine_(db, n0, 'ScrapSale').length) oB8Moves_(db, n0, 'ScrapSale', was.SaleDate, [[String(was.ItemCode), num(was.Qty), LOC.SCRAP, LOC.SOLD]]); db.update('ScrapSales', was, { Status: 'Posted' }); } return { no: n0, again: true }; }
    var d = oB8Day_(x, env), it = oB8Item_(db, x.item, 'scrap item'); if (!oB8Scrap_(it)) oFail_('BADINPUT|scrap item');
    var c = String(it.ItemCode), q = oB8Q_(x.qty, 'qty'), rate = oQeNum_(x.rate, 0, 1e7, 2, 'rate');
    if (OB8_METHODS_.indexOf(x.method) < 0) oFail_('BADINPUT|method');
    if (locType(db, LOC.SOLD) !== 'Sold') oFail_('BADINPUT|sold location');
    var have = (oStQty_(db)[c] || {})[LOC.SCRAP] || 0; if (have < q - 1e-9) oFail_('SHORT|' + c + ' ' + r2(have) + ' kg');
    oQeRate_(env, L);
    var no = nextId(db, 'SS', d), row = { SSID: no, SaleDate: d, ItemCode: c, Qty: q, Rate: rate, Amount: r2(q * rate), Buyer: oCell_(oQeTxt_(x.buyer, 80, 'buyer', true)), Method: x.method, Ref: oCell_(oQeTxt_(x.ref, 40, 'ref')), Status: 'Draft', MadeBy: oCell_(L.name || L.email), Nonce: x.nonce, CancelReason: '' };
    db.insert('ScrapSales', row);
    oB8Moves_(db, no, 'ScrapSale', d, [[c, q, LOC.SCRAP, LOC.SOLD]]);
    db.update('ScrapSales', must(db, 'ScrapSales', 'SSID', no), { Status: 'Posted' });
    var w = oCtLog_(db, 'Scrap sold', no, q + ' kg ' + c + ' × Tk ' + rate + ' = Tk ' + row.Amount + ' · ' + x.method);
    var o = { no: no, amt: row.Amount }; if (w) o.warn = w; return o;
  });
}
function officeScrapSaleCancel(token, id, reason) {
  officeGate_(token, null);
  return oB8W_(token, oB8SaleX_, function (env, db, L) {
    var s = typeof id === 'string' && db.hasTab('ScrapSales') ? find(db.rows('ScrapSales'), 'SSID', id) : null; if (!s) oFail_('NOTFOUND');
    if (String(s.Status) !== 'Posted') oFail_('STATE|' + String(s.Status)); var why = oB8Reason_(reason);
    oQeRate_(env, L); oB8Back_(db, id, 'ScrapSale', s.SaleDate, why);
    db.update('ScrapSales', s, { Status: 'Cancelled', CancelReason: oCell_(why) });
    var w = oCtLog_(db, 'Scrap sale cancelled', id, why); return w ? { no: id, warn: w } : { no: id };
  });
}
// ----------------------------------------------------------------- M8 (25 Nov): challans. PS: Delivery / Sale / Return; YW: Transfer / Hire-in / Off-hire (rent-in)
// Stock moves only on Post (Sets.gs postChallan: sets expand, From checked, owner split: StockMoves.Owner '' = own, SupID = rented in).
// See: as Stock (YW, PS, SC, PR, AC 1+, Directors). Make / edit / post: that kind's department level 2+; cancel a posted one: its head (3) or a Director.
// No prices anywhere. Numbering CAE/DC/YYYY/NNN (Sequences DC), the same for every kind.
// officeChallanList(token)            -> {can, rows: [card], jobs, sups, locs, items, kit, pool: item -> loc -> owner -> qty, hire: job -> item -> qty, hpool, rent, today}
// officeChallanGet(token, no)         -> one challan: header, lines, ev, al (posted: taken from, per owner), pdf, doc, can*
// officeChallanSave(token, c)         c = {no + ev (edit) | none (new), kind, job, from, to, sup, sref, date, veh, notes, lines: [{it, q}] | Return [{it, g, dm, l}]} -> {no, ev}
// officeChallanPost(token, no, ev, veh) -> {no, url};  officeChallanCancel(token, no, ev, why) -> {no, url};  officeChallanPdf(token, no) -> {url, doc}
// Codes: NOTFOUND, STALE, BADINPUT|field, CHSTATE|status, CHDATE, NOTPOSTED|text, NOCANCEL|text, POSTUNSURE, SAVEUNSURE|no|ev, NOPDF, NOACCESS, SLOW, BUSY.
var OCH_KINDS_ = ['Delivery', 'Sale', 'Return', 'Transfer', 'Hire-in', 'Off-hire'];
var OCH_YW_ = ['Transfer', 'Hire-in', 'Off-hire'];
var OCH_NEW_ = ['Delivery', 'Sale', 'Return', 'Transfer'], OCH_OUT_ = true; // r34 F5: Hire-in / Off-hire are no longer made (vendor items never enter our stock); old ones stay readable / cancellable. OCH_OUT_: an office Post takes what our stock has, the rest is from outside
var OCH_NO_ = /^CAE\/DC\/20\d\d\/\d{3,6}$/, OCH_LINES_ = 200;
var OCH_COLS_ = [['Challans', 'SupID'], ['Challans', 'SupplierRef'], ['Challans', 'MadeBy'], ['Challans', 'CancelReason'], ['StockMoves', 'Owner'], ['Challans', 'MadeByID'], ['Challans', 'QuoteNo'], ['Challans', 'MatSource'], ['ChallanLines', 'QtyOut']]; // r34 F5: QtyOut = qty from outside (not our stock); MadeByID: the maker's StaffID (signs the PDF); r28: QuoteNo (F1, no job yet), MatSource (F2, 'Vendor' = vendor rental)
var OCH_EVF_ = ['Kind', 'ChallanDate', 'JobNo', 'FromLoc', 'ToLoc', 'Vehicle', 'Status', 'Notes', 'SupID', 'SupplierRef'];
function oChDept_(k) { return OCH_YW_.indexOf(k) >= 0 ? 'YW' : 'PS'; }
function oChCan_(a, k) { return oIsDir_(a) || (a[oChDept_(k)] || 0) >= 2; }
function oChHead_(a, k) { return oIsDir_(a) || (a[oChDept_(k)] || 0) >= 3; }
function oChKind_(k) { if (typeof k !== 'string' || OCH_KINDS_.indexOf(k) < 0) oFail_('BADINPUT|kind'); return k; }
function oChRow_(db, no) { var c = typeof no === 'string' && OCH_NO_.test(no) ? find(db.rows('Challans'), 'ChallanNo', no) : null; if (!c || OCH_KINDS_.indexOf(String(c.Kind)) < 0) oFail_('NOTFOUND'); return c; }
function oChLines_(db, no) { return db.rows('ChallanLines').filter(function (l) { return String(l.ChallanNo) === no; }); }
function oChEv_(db, c) {
  var h = OCH_EVF_.map(function (k) { var x = c[k]; return x instanceof Date ? x.getTime() : String(x == null ? '' : x); });
  if (!blank(c.QuoteNo) || !blank(c.MatSource)) h.push('F~' + String(c.QuoteNo == null ? '' : c.QuoteNo) + '~' + String(c.MatSource == null ? '' : c.MatSource)); // r28: only when set (older challans keep their ev)
  oChLines_(db, String(c.ChallanNo)).forEach(function (l) { h.push(['LineID', 'ItemCode', 'Qty', 'QtyGood', 'QtyDamaged', 'QtyLost'].map(function (k) { return String(l[k] == null ? '' : l[k]); }).join('~')); });
  return oQHash_(JSON.stringify(h));
}
function oChSetup_(env, db) { // new columns at the end + the two new kinds valid in the Kind dropdown (once)
  if (OCH_COLS_.every(function (x) { return db.headers(x[0]).indexOf(x[1]) >= 0; }) && env.get('OCHSET') === 1) return;
  OCH_COLS_.forEach(function (x) { db.ensureColumn(x[0], x[1]); });
  if (db.ss && typeof ensureAllowed_ === 'function') ensureAllowed_(db, 'Challans', 'Kind', OCH_KINDS_);
  if (db.hasTab(ODOC_REG_)) oDocSetup_(env, db); // M8: the rent-in forms CAE-YW-F02 / F03 join the register
  env.put('OCHSET', 1);
}
function oChItems_(db) { var m = oStMap_(); db.rows('Items').forEach(function (i) { var k = String(i.ItemCode == null ? '' : i.ItemCode); if (oStCode_(k) && !m[k]) m[k] = i; }); return m; }
function oChKg_(it, q, kit, items) {
  if (!it) return 0;
  if (oStYes_(it.IsSet)) return (kit[String(it.ItemCode)] || []).reduce(function (s, p) { return s + p.q * q * num((items[p.p] || {}).WeightKg); }, 0);
  return q * num(it.WeightKg);
}
function oChCard_(c, lines, X) {
  var k = String(c.Kind), job = X.jobs[String(c.JobNo)] || null, qt = !job && !blank(c.QuoteNo) ? X.quotes[String(c.QuoteNo)] || null : null, sup = blank(c.SupID) ? '' : String(c.SupID), q = 0, kg = 0;
  lines.forEach(function (l) { var n = num(l.Qty); q += n; kg += oChKg_(X.items[String(l.ItemCode)], n, X.kit, X.items); });
  return { no: String(c.ChallanNo), kind: k, st: String(c.Status || 'Draft'), d: oDay_(c.ChallanDate), job: job ? String(job.JobNo) : '', cust: job ? X.cust(job) : qt ? X.cust(qt) : '',
    from: String(c.FromLoc || ''), to: String(c.ToLoc || ''), sup: sup, supName: sup ? oUncell_((X.sups[sup] || {}).Name || sup) : '', sref: oUncell_(c.SupplierRef),
    veh: oUncell_(c.Vehicle), n: lines.length, qty: r2(q), kg: Math.round(kg), dn: X.dn[String(c.ChallanNo)] || '', by: oUncell_(c.MadeBy),
    quote: !blank(c.QuoteNo) ? String(c.QuoteNo) : job && !blank(job.QuoteNo) ? String(job.QuoteNo) : '', src: String(c.MatSource || '') === 'Vendor' ? 'Vendor' : '' }; // r28 F1 / F2; r34 F5: a vendor Return too
}
function oChCtx_(db) {
  var X = { items: oChItems_(db), kit: oStKit_(db), jobs: oStMap_(), sups: oStMap_(), dn: oStMap_(), cus: oStMap_(), sites: oStMap_(), quotes: oStMap_() };
  if (db.hasTab('Quotes')) db.rows('Quotes').forEach(function (q) { if (!blank(q.QuoteNo) && !X.quotes[String(q.QuoteNo)]) X.quotes[String(q.QuoteNo)] = q; }); // r28 F1
  db.rows('Jobs').forEach(function (j) { if (!blank(j.JobNo) && !X.jobs[String(j.JobNo)]) X.jobs[String(j.JobNo)] = j; });
  if (db.hasTab('Suppliers')) db.rows('Suppliers').forEach(function (s) { if (!blank(s.SupID) && !X.sups[String(s.SupID)]) X.sups[String(s.SupID)] = s; });
  db.rows('Customers').forEach(function (c) { X.cus[String(c.CustID)] = c; });
  db.rows('Sites').forEach(function (s) { X.sites[String(s.SiteID)] = s; });
  db.rows('Damage').forEach(function (d) { if (!blank(d.DNNo) && String(d.Status) !== 'Cancelled' && !X.dn[String(d.ChallanNo)]) X.dn[String(d.ChallanNo)] = String(d.DNNo); });
  X.cust = function (j) { return oUncell_((X.cus[String(j.CustID)] || {}).Name || j.CustID || ''); };
  return X;
}
function oChPool_(db) { // item|loc -> {owner: qty} (no Owner column: all own)
  if (chOwnCol_(db)) return chOwnMap_(db);
  var m = {}, s = stockMap(db); Object.keys(s).forEach(function (k) { m[k] = { '': s[k] }; }); return m;
}
function officeChallanList(token) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oStSee_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY');
  var X = oChCtx_(db), locs = oStLocs_(db), byNo = oStMap_();
  db.rows('ChallanLines').forEach(function (l) { var k = String(l.ChallanNo); (byNo[k] = byNo[k] || []).push(l); });
  var seen = oStMap_(), rows = db.rows('Challans').filter(function (c) { var n = String(c.ChallanNo); if (!OCH_NO_.test(n) || OCH_KINDS_.indexOf(String(c.Kind)) < 0 || seen[n]) return false; seen[n] = 1; return true; })
    .map(function (c) { return oChCard_(c, byNo[String(c.ChallanNo)] || [], X); });
  var jobs = [], hire = {}, hpool = {}, P = oChPool_(db), oc = chOwnCol_(db);
  Object.keys(X.jobs).forEach(function (n) { var j = X.jobs[n]; if (String(j.Status) === 'Closed') return;
    var si = X.sites[String(j.SiteID)] || {}, sl = blank(si.LocID) ? '' : String(si.LocID);
    jobs.push({ no: n, cust: X.cust(j), site: sl, siteName: oUncell_(si.Project || si.Address || ''), type: String(j.JobType || ''), ref: oUncell_(j.ClientWONo), st: String(j.Status || ''), quote: blank(j.QuoteNo) ? '' : String(j.QuoteNo), sc: blank(j.QuoteNo) ? '' : oB9Sc_(X.quotes[String(j.QuoteNo)]) }); // r34 F5-a: + quote no.; B9: + scaffold type
    if (String(j.JobType) === 'Sale') return;
    var h = onHire(db, n), o = {}; Object.keys(h).forEach(function (k) { if (h[k] > 1e-9) o[k] = r2(h[k]); }); if (!Object.keys(o).length) return; hire[n] = o;
    if (sl && oc) { var jm = chOwnMap_(db, n), hp = {}; Object.keys(o).forEach(function (k) { var x = jm[k + '|' + sl]; if (x) { hp[k] = {}; Object.keys(x).forEach(function (w) { if (x[w] > 1e-9) hp[k][w] = r2(x[w]); }); } }); hpool[n] = hp; } });
  var qj = oStMap_(); db.rows('Jobs').forEach(function (j) { if (!blank(j.QuoteNo) && !qj[String(j.QuoteNo)]) qj[String(j.QuoteNo)] = j; }); // r28 F1: no PO needed; r34 F5-a: every open quote, with its job if it has one
  var quotes = Object.keys(X.quotes).filter(function (n) { return oChQOk_(X.quotes[n]) && !(qj[n] && String(qj[n].Status) === 'Closed'); }).sort().map(function (n) { var q = X.quotes[n], si = X.sites[String(q.SiteID)] || {};
    return { no: n, cust: X.cust(q), siteName: oUncell_(si.Project || si.Address || ''), type: String(q.QuoteType || ''), st: String(q.Status || ''), job: qj[n] ? String(qj[n].JobNo) : '', sc: oB9Sc_(q) }; });
  var vout = {}, VA = chVendorAll_(db); Object.keys(VA).forEach(function (n) { if (!X.jobs[n] || String(X.jobs[n].Status) === 'Closed') return; // r34 F5-b: vendor items still out per open job (vendor returns)
    Object.keys(VA[n]).forEach(function (s) { var m = VA[n][s], o = {}; Object.keys(m).forEach(function (k) { if (m[k] > 1e-9) o[k] = m[k]; }); if (Object.keys(o).length) (vout[n] = vout[n] || {})[s] = o; }); });
  var pool = {}, rent = oStMap_();
  Object.keys(P).forEach(function (k) { var p = k.split('|'), l = locs[p[1]], t = l ? String(l.Type) : ''; if (['Yard', 'Repair', 'Lost', 'Site', 'Scrap'].indexOf(t) < 0) return;
    Object.keys(P[k]).forEach(function (w) { var q = P[k][w]; if (Math.abs(q) < 1e-9) return;
      if (t !== 'Site') { var x = pool[p[0]] = pool[p[0]] || {}, y = x[p[1]] = x[p[1]] || {}; y[w] = r2(q); }
      if (w) { var rk = w + '|' + p[0], r = rent[rk] = rent[rk] || { sup: w, it: p[0], yard: 0, rep: 0, site: 0, lost: 0 }; r[OST_GRP_[t]] += q; } }); });
  var items = Object.keys(X.items).filter(function (c) { var i = X.items[c]; return oStSt_(i) === 'Active' && (oStYes_(i.StockTracked) || oStYes_(i.IsSet)); })
    .map(function (c) { var i = X.items[c]; return { code: c, name: oUncell_(i.Name), cat: oUncell_(i.Category), size: oUncell_(i.Size), unit: oUncell_(i.Unit), kg: num(i.WeightKg) || 0, set: oStYes_(i.IsSet) }; }); // r36: cat = challan name search
  var kit = {}; Object.keys(X.kit).forEach(function (s) { if (!X.kit[s].bad) kit[s] = X.kit[s].map(function (p) { return { p: p.p, q: p.q }; }); });
  return { can: { PS: oChCan_(a, 'Delivery'), YW: oChCan_(a, 'Transfer'), psH: oChHead_(a, 'Delivery'), ywH: oChHead_(a, 'Transfer') }, rows: rows, jobs: jobs, quotes: quotes, vout: vout, hire: hire, hpool: hpool, pool: pool,
    rent: Object.keys(rent).sort().map(function (k) { var r = rent[k]; ['yard', 'rep', 'site', 'lost'].forEach(function (g) { r[g] = r2(r[g]); }); return r; }).filter(function (r) { return r.yard || r.rep || r.site || r.lost; }),
    sups: Object.keys(X.sups).filter(function (s) { return String(X.sups[s].Status) !== 'Inactive' || Object.keys(rent).some(function (k) { var r = rent[k]; return r.sup === s && (r.yard > 1e-9 || r.rep > 1e-9 || r.lost > 1e-9); }); })
      .map(function (s) { var o = { id: s, name: oUncell_(X.sups[s].Name || s) }; if (String(X.sups[s].Status) === 'Inactive') o.off = true; return o; }), // CR M8 run 1: off = Off-hire only
    locs: Object.keys(locs).filter(function (k) { var t = String(locs[k].Type); return ['Yard', 'Repair', 'Lost', 'Site'].indexOf(t) >= 0 && String(locs[k].Status || 'Active') === 'Active'; }).map(function (k) { return { code: k, name: oUncell_(locs[k].Name), type: String(locs[k].Type) }; }),
    items: items, kit: kit, today: oDayOf_(env.now()), sup: LOC.SUPPLIER };
}
function oChOfJob_(db, jn) { // C5: cards of one job's challans, newest first (same card as the list)
  var seen = oStMap_(), cs = db.rows('Challans').filter(function (c) { var n = String(c.ChallanNo); if (String(c.JobNo) !== jn || !OCH_NO_.test(n) || OCH_KINDS_.indexOf(String(c.Kind)) < 0 || seen[n]) return false; seen[n] = 1; return true; });
  if (!cs.length) return [];
  var X = oChCtx_(db), by = oStMap_();
  db.rows('ChallanLines').forEach(function (l) { var k = String(l.ChallanNo); if (seen[k]) (by[k] = by[k] || []).push(l); });
  return cs.map(function (c) { return oChCard_(c, by[String(c.ChallanNo)] || [], X); }).sort(function (x, y) { return x.no < y.no ? 1 : x.no > y.no ? -1 : 0; });
}
function oChView_(env, db, c, a) {
  var X = oChCtx_(db), no = String(c.ChallanNo), lines = oChLines_(db, no), k = String(c.Kind), o = oChCard_(c, lines, X), st = o.st;
  o.lines = lines.map(function (l) { var d = num(l.QtyDamaged), lo = num(l.QtyLost), q = num(l.Qty);
    return k === 'Return' ? { it: String(l.ItemCode), g: blank(l.QtyGood) ? Math.max(0, q - d - lo) : num(l.QtyGood), dm: d, l: lo } : { it: String(l.ItemCode), q: q }; });
  o.notes = oUncell_(c.Notes); o.reason = oUncell_(c.CancelReason); o.ev = oChEv_(db, c);
  var job = X.jobs[String(c.JobNo)], si = job ? X.sites[String(job.SiteID)] || {} : {};
  if (job) { o.ref = oUncell_(job.ClientWONo); o.siteName = oUncell_(si.Project || si.Address || ''); o.jst = String(job.Status || ''); o.jtype = String(job.JobType || ''); }
  else if (!blank(c.QuoteNo)) { var qv = X.quotes[String(c.QuoteNo)] || {}, sq = X.sites[String(qv.SiteID)] || {}; o.siteName = oUncell_(sq.Project || sq.Address || ''); o.jtype = String(qv.QuoteType || ''); } // r28 F1
  if (st !== 'Draft') { var al = {}, mine = db.rows('StockMoves').filter(function (v) { return String(v.RefNo) === no && String(v.RefType) === 'Challan'; });
    mine.forEach(function (v) { var w = chOwnOf_(v), i = String(v.ItemCode), x = al[i] = al[i] || {};
      if (k === 'Return') { var t = locType(db, v.ToLoc), j = t === 'Repair' ? 1 : t === 'Lost' ? 2 : 0, y = x[w] = x[w] || [0, 0, 0]; y[j] = r2(y[j] + num(v.Qty)); } else x[w] = r2((x[w] || 0) + num(v.Qty)); });
    o.al = al;
    if (String(c.MatSource || '') !== 'Vendor' && OCH_NEW_.indexOf(k) >= 0 && k !== 'Transfer') { var ex = {}, mv = {}, sm = setMap_(db); // r34 F5-c: per item, the qty not from our stock (outside)
      lines.forEach(function (l) { var i = String(l.ItemCode); if (sm[i]) { try { kitParts_(db, i).forEach(function (pp) { ex[pp.item] = (ex[pp.item] || 0) + pp.qty * num(l.Qty); }); } catch (e) { /* a broken kit: nothing shown */ } } else if (num(l.QtyOut) > 0) o.out = o.out || {}, o.out[i] = r2((o.out[i] || 0) + num(l.QtyOut)); });
      mine.forEach(function (v) { if (!blank(v.SetCode)) mv[String(v.ItemCode)] = (mv[String(v.ItemCode)] || 0) + num(v.Qty); });
      Object.keys(ex).forEach(function (i) { var d = r2(ex[i] - (mv[i] || 0)); if (d > 1e-9) { o.out = o.out || {}; o.out[i] = r2((o.out[i] || 0) + d); } }); } }
  var p = env.get('OCHP:' + no);
  o.pdf = blank(c.PDF) ? '' : String(c.PDF); o.pdfOk = !!(o.pdf && oChPdfOk_(db, c, p)); o.doc = o.pdfOk && typeof p.d === 'string' ? p.d : ''; // CR M8 run 2: pdfOk as officeChallanPdf
  var can = st === 'Draft' && oChCan_(a, k); // CR M8 run 1: unfin = its moves went in, the post did not finish (Post finishes it); sheet = a Qty 0 set-part damage line
  o.unfin = st === 'Draft' && oChMoved_(db, no, 'Challan'); o.sheet = k === 'Return' && lines.some(function (l) { return !(num(l.Qty) > 0); });
  var nk = OCH_NEW_.indexOf(k) >= 0; o.canEdit = can && nk && !o.unfin && !o.sheet; o.canPost = can && (nk || o.unfin); /* r34 F5-b: an old Hire-in / Off-hire draft: Discard only */ o.canCancel = st === 'Posted' ? oChHead_(a, k) && !o.dn : can && !o.unfin;
  o.canReopen = st === 'Posted' && nk && oChHead_(a, k) && !o.dn; // 5 Dec: Edit challan (reopen)
  return o;
}
function officeChallanGet(token, no) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oStSee_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY');
  return oChView_(env, db, oChRow_(db, no), a);
}
function oChHdr_(env, db, k, x) { // the header fields of a save, checked
  var date = oCtDay_(x.date, env, 'date'); if (!date) oFail_('BADINPUT|date');
  var locs = oStLocs_(db), lt = function (id) { var l = typeof id === 'string' && id ? locs[id] : null; return l && String(l.Status || 'Active') === 'Active' ? String(l.Type) : ''; };
  var pick = function (id, types, what) { if (types.indexOf(lt(id)) < 0) oFail_('BADINPUT|' + what); return id; };
  var o = { ChallanDate: date, JobNo: '', FromLoc: '', ToLoc: '', Vehicle: oCell_(oQeTxt_(x.veh, 30, 'vehicle no.')), Notes: oCell_(oQeTxt_(x.notes, 300, 'note')), SupID: '', SupplierRef: '', QuoteNo: '', MatSource: '' }, sl = '', supNeed = false;
  var src = x.src == null || x.src === '' || x.src === 'Own' ? '' : x.src === 'Vendor' && (k === 'Delivery' || k === 'Return' || k === 'Sale') ? 'Vendor' : oFail_('BADINPUT|material source'); // r28 F2; r34 F5-b: a vendor Return (no stock moves)
  if (OCH_YW_.indexOf(k) < 0) { // r28 F1: a job, or a quote with no job yet (no PO needed: Post makes its job)
    var job = typeof x.job === 'string' && x.job ? find(db.rows('Jobs'), 'JobNo', x.job) : null, qt = null;
    if (!job && k !== 'Return' && typeof x.quote === 'string' && x.quote) {
      qt = find(db.rows('Quotes'), 'QuoteNo', x.quote); if (!oChQOk_(qt)) oFail_('BADINPUT|quote');
      job = find(db.rows('Jobs'), 'QuoteNo', qt.QuoteNo); if (job) qt = null; else if ((k === 'Sale') !== (String(qt.QuoteType) === 'Sale')) oFail_('BADINPUT|quote');
    }
    if (!qt && (!job || blank(job.JobNo) || String(job.Status) === 'Closed' || (k === 'Sale') !== (String(job.JobType) === 'Sale'))) oFail_('BADINPUT|job');
    if (qt) o.QuoteNo = String(qt.QuoteNo); else o.JobNo = String(job.JobNo);
    if (k !== 'Sale') { var si = find(db.rows('Sites'), 'SiteID', qt ? qt.SiteID : job.SiteID); if (!si) oFail_('BADINPUT|' + (qt ? 'quote' : 'job')); sl = ensureSiteLoc(db, si); }
  }
  if (src && k === 'Return') { // r34 F5-b: vendor items back from site to their vendor: no StockMoves, the vendor's own DO / ref optional
    if (locType(db, LOC.SUPPLIER) !== 'Supplier') oFail_('BADINPUT|vendor');
    var rv = typeof x.sup === 'string' && x.sup && db.hasTab('Suppliers') ? find(db.rows('Suppliers'), 'SupID', x.sup) : null; if (!rv || blank(rv.SupID)) oFail_('BADINPUT|vendor');
    o.FromLoc = sl; o.ToLoc = LOC.SUPPLIER; o.MatSource = 'Vendor'; o.SupID = String(rv.SupID); o.SupplierRef = oCell_(oQeTxt_(x.sref, 40, 'vendor\'s DO no.'));
  }
  else if (src && k === 'Sale') { // Batch 8: bought for this order — straight to the buyer as sold items, never our stock (no StockMoves); the supplier optional
    if (locType(db, LOC.SUPPLIER) !== 'Supplier' || locType(db, LOC.SOLD) !== 'Sold') oFail_('BADINPUT|to');
    o.FromLoc = LOC.SUPPLIER; o.ToLoc = LOC.SOLD; o.MatSource = 'Vendor'; o.SupplierRef = oCell_(oQeTxt_(x.sref, 40, 'supplier\'s DO no.'));
    if (typeof x.sup === 'string' && x.sup) { var bs = db.hasTab('Suppliers') ? find(db.rows('Suppliers'), 'SupID', x.sup) : null; if (!bs || blank(bs.SupID) || String(bs.Status) === 'Inactive') oFail_('BADINPUT|vendor'); o.SupID = String(bs.SupID); }
    else if (x.newSup) o._vendor = oChVendorIn_(x.newSup);
  }
  else if (src) { // r28 F2: vendor rental straight to site: not our stock (no StockMoves); the vendor is on the challan + PDF for the rent owed
    if (locType(db, LOC.SUPPLIER) !== 'Supplier') oFail_('BADINPUT|vendor');
    o.FromLoc = LOC.SUPPLIER; o.ToLoc = sl; o.MatSource = 'Vendor'; o.SupplierRef = oCell_(oQeTxt_(x.sref, 40, 'vendor\'s DO no.'));
    if (typeof x.sup === 'string' && x.sup) { var vs = db.hasTab('Suppliers') ? find(db.rows('Suppliers'), 'SupID', x.sup) : null; if (!vs || blank(vs.SupID) || String(vs.Status) === 'Inactive') oFail_('BADINPUT|vendor'); o.SupID = String(vs.SupID); }
    else o._vendor = oChVendorIn_(x.newSup);
  }
  else if (k === 'Delivery') { if (OCH_NEW_.indexOf('Hire-in') >= 0 && x.from === LOC.SUPPLIER && locType(db, LOC.SUPPLIER) === 'Supplier') { o.FromLoc = LOC.SUPPLIER; supNeed = true; } else o.FromLoc = pick(x.from, ['Yard'], 'from'); o.ToLoc = sl; } // r34 F5-b: 'direct from a rental supplier' only in the old rent-in mode (OCH_NEW_ with Hire-in); now Material source: Vendor rental
  else if (k === 'Sale') { o.FromLoc = pick(x.from, ['Yard'], 'from'); o.ToLoc = LOC.SOLD; if (locType(db, LOC.SOLD) !== 'Sold') oFail_('BADINPUT|to'); }
  else if (k === 'Return') { o.FromLoc = sl; o.ToLoc = pick(x.to == null || x.to === '' ? LOC.YARD : x.to, ['Yard'], 'to'); }
  else if (k === 'Transfer') { o.FromLoc = pick(x.from, ['Yard', 'Repair'], 'from'); o.ToLoc = pick(x.to, ['Yard', 'Repair'], 'to'); if (o.FromLoc === o.ToLoc) oFail_('BADINPUT|to'); }
  else { if (locType(db, LOC.SUPPLIER) !== 'Supplier') oFail_('BADINPUT|supplier');
    if (k === 'Hire-in') { o.FromLoc = LOC.SUPPLIER; o.ToLoc = pick(x.to, ['Yard'], 'received into'); supNeed = true; } else { o.FromLoc = pick(x.from, ['Yard', 'Repair', 'Lost'], 'from'); o.ToLoc = LOC.SUPPLIER; } }
  if (supNeed || k === 'Off-hire') {
    var s = typeof x.sup === 'string' && x.sup && db.hasTab('Suppliers') ? find(db.rows('Suppliers'), 'SupID', x.sup) : null;
    if (!s || blank(s.SupID) || (String(s.Status) === 'Inactive' && !(k === 'Off-hire' && oChHeld_(db, String(s.SupID))))) oFail_('BADINPUT|supplier');
    o.SupID = String(s.SupID); o.SupplierRef = oCell_(oQeTxt_(x.sref, 40, 'supplier\'s DO no.', supNeed));
  }
  return o;
}
function oChQOk_(q) { return !!q && !blank(q.QuoteNo) && !blank(q.CustID) && OQ_CLOSED_.indexOf(String(q.Status)) < 0; } // r28 F1: a quote a challan may pick (any not Lost / Expired / Cancelled)
function oChVendorIn_(v) { v = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; // r28 F2: a new vendor: name, phone, address needed
  return { Name: oCell_(oQeTxt_(v.name, 80, 'vendor name', true)), Phone: oCell_(oQeTxt_(v.phone, 30, 'vendor phone', true)), Address: oCell_(oQeTxt_(v.addr, 200, 'vendor address', true)) }; }
function oChVendorMake_(db, v) { // r28 F2: the same name (any case / spacing) = that vendor again, so a retried save never makes a second one
  if (!db.hasTab('Suppliers')) oFail_('BADINPUT|vendor');
  var key = function (s) { return oUncell_(s).toLowerCase().replace(/\s+/g, ' ').trim(); }, ex = db.rows('Suppliers').filter(function (s) { return !blank(s.SupID) && key(s.Name) === key(v.Name); })[0];
  if (ex) { if (String(ex.Status) === 'Inactive') oFail_('BADINPUT|vendor (inactive)'); return String(ex.SupID); }
  var id = oChFree_(db, 'Suppliers', 'SupID', function () { return nextId(db, 'SUP'); });
  db.insert('Suppliers', { SupID: id, Name: v.Name, Phone: v.Phone, Address: v.Address, Status: 'Active' }); oCtLog_(db, 'Vendor added', id, oUncell_(v.Name)); return id;
}
function oChHeld_(db, sup) { // CR M8 run 1: that supplier's items still with us (yard / repair / lost): an Inactive supplier can still be off-hired
  if (!chOwnCol_(db)) return false; var m = chOwnMap_(db);
  return Object.keys(m).some(function (k) { return (m[k][sup] || 0) > 1e-9 && ['Yard', 'Repair', 'Lost'].indexOf(locType(db, k.split('|')[1])) >= 0; });
}
function oChLinesIn_(db, k, ls) {
  if (!Array.isArray(ls) || !ls.length || ls.length > OCH_LINES_) oFail_('BADINPUT|lines');
  var items = oChItems_(db), seen = oStMap_();
  return ls.map(function (r, i) {
    var n = 'line ' + (i + 1); r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    var c = oStCode_(r.it), it = c ? items[c] : null;
    if (!it || oStSt_(it) !== 'Active' || !(oStYes_(it.StockTracked) || oStYes_(it.IsSet))) oFail_('BADINPUT|' + n + ' item');
    if (seen[c]) oFail_('BADINPUT|' + n + ' (twice)'); seen[c] = 1;
    var w = function (v, lo, what) { var q = v == null || v === '' ? 0 : oQeNum_(v, lo, 1e6, 0, n + ' ' + what); if (!Number.isInteger(q)) oFail_('BADINPUT|' + n + ' ' + what); return q; };
    if (k === 'Return') {
      var g = w(r.g, 0, 'good'), d = w(r.dm, 0, 'damaged'), lo = w(r.l, 0, 'lost');
      if (!(g + d + lo > 0)) oFail_('BADINPUT|' + n + ' qty');
      if (oStYes_(it.IsSet) && (d || lo)) oFail_('BADINPUT|' + n + ' (a set comes back whole)');
      return { ItemCode: c, Qty: g + d + lo, QtyGood: g, QtyDamaged: d || '', QtyLost: lo || '', Remarks: '' };
    }
    var fr = k === 'Off-hire' && !oStYes_(it.IsSet), q = fr ? oQeNum_(r.q == null || r.q === '' ? 0 : r.q, 0, 1e6, 2, n + ' qty') : w(r.q, 1, 'qty'); // CR M8 run 4: a loose off-hire line may be a part left from a set (0.5): 2 decimals
    if (!(q > 0) || (!fr && !(q >= 1))) oFail_('BADINPUT|' + n + ' qty');
    return { ItemCode: c, Qty: q, QtyGood: '', QtyDamaged: '', QtyLost: '', Remarks: '' };
  });
}
function oChCode_(e) { var m = String(e && e.message || e); return /^[A-Z][A-Z0-9]+(\||$)/.test(m) ? m : ''; } // one of our codes (passed on as it is)
function officeChallanSave(token, x) {
  var L = officeGate_(token, null); if (!oStSee_(oAcc_(L))) oFail_('NOACCESS');
  if (!x || typeof x !== 'object' || Array.isArray(x)) oFail_('BADINPUT|challan');
  var made = null; // a new challan whose header went in, then a later step / the lock-exit flush failed -> SAVEUNSURE|no|ev (Save again edits it)
  try {
    return oStW_(token, oStSee_, function (env, db, L) {
      var a = oAcc_(L), k = oChKind_(x.kind); if (!oChCan_(a, k)) oFail_('NOACCESS');
      if (OCH_NEW_.indexOf(k) < 0) oFail_('BADINPUT|kind'); // r34 F5-b
      oChSetup_(env, db);
      var old = null;
      if (x.no != null && x.no !== '') {
        old = oChRow_(db, x.no);
        if (String(old.Kind) !== k) oFail_('BADINPUT|kind');
        if (String(old.Status || 'Draft') !== 'Draft') oFail_('CHSTATE|' + String(old.Status));
        if (typeof x.ev !== 'number' || x.ev !== oChEv_(db, old)) oFail_('STALE');
        if (oChMoved_(db, String(old.ChallanNo), 'Challan')) oFail_('CHPART'); // CR M8 run 1: its moves are in -> Post finishes it, no edit
        if (k === 'Return' && oChLines_(db, String(old.ChallanNo)).some(function (l) { return !(num(l.Qty) > 0); })) oFail_('CHSHEET'); // a Qty 0 set-part damage line: the sheet panel edits it
      }
      var h = oChHdr_(env, db, k, x), ls = oChLinesIn_(db, k, x.lines), no, nv = h._vendor;
      oQeRate_(env, L);
      delete h._vendor; if (nv) h.SupID = oChVendorMake_(db, nv); // r28 F2: after every check, so a refused save makes no vendor
      if (!old) {
        no = oChFree_(db, 'Challans', 'ChallanNo', function () { return nextId(db, 'DC', h.ChallanDate); });
        var row = { ChallanNo: no, Kind: k, Status: 'Draft', Driver: '', ReceivedBy: '', MadeBy: oCell_(String(L.name || L.email)), MadeByID: oCell_(String(L.staff || '')) };
        Object.keys(h).forEach(function (f) { row[f] = h[f]; });
        // CR M8 run 4: the header went in, then the insert threw -> SAVEUNSURE with the number (fresh read), so Save again edits it
        try { db.insert('Challans', row); } catch (e) { var dI = null; try { dI = env.db() || db; } catch (x) { dI = null; } if (dI && find(dI.rows('Challans'), 'ChallanNo', no)) made = { no: no }; throw e; }
        made = { no: no };
        var ids = oChLineIds_(db, ls.length);
        db.insert('ChallanLines', ls.map(function (l, i) { l.LineID = ids[i]; l.ChallanNo = no; return l; }));
      } else {
        no = String(old.ChallanNo);
        oPeBump_(env, [no]); // CR M8 run 2: counted before anything is written (a sheet-panel PDF of it being made now does not keep its link)
        var prev = oChLines_(db, no).slice(), keep = { PDF: old.PDF == null ? '' : old.PDF }, nids = oChLineIds_(db, ls.length);
        Object.keys(h).forEach(function (f) { keep[f] = old[f] == null ? '' : old[f]; });
        try { db.insert('ChallanLines', ls.map(function (l, i) { l.LineID = nids[i]; l.ChallanNo = no; return l; })); // new lines first, then the old ones go; CR M8 run 2: an insert that wrote, then threw, is rolled back too
          var p = {}; Object.keys(h).forEach(function (f) { p[f] = h[f]; }); p.PDF = ''; uiPutRow_(db, 'Challans', old, p); uiDelRows_(db, 'ChallanLines', prev); }
        catch (e) {
          try { var d2 = env.db() || db, nw = d2.rows('ChallanLines').filter(function (l) { return nids.indexOf(String(l.LineID)) >= 0; }), o2 = find(d2.rows('Challans'), 'ChallanNo', no);
            var left = prev.map(function (l) { return find(d2.rows('ChallanLines'), 'LineID', l.LineID); }).filter(function (l) { return l; });
            if (left.length === prev.length) { uiDelRows_(d2, 'ChallanLines', nw); if (o2) uiPutRow_(d2, 'Challans', o2, keep); }
            else if (left.length) uiDelRows_(d2, 'ChallanLines', left); } catch (e2) { /* the error below says try again */ } // CR M8 run 1: part of the old lines went (the header is new): the rest go too
          oFail_('BUSY');
        }
        if (!blank(keep.PDF)) oCtLog_(db, 'Challan PDF out of date', no, String(keep.PDF));
      }
      var w = oCtLog_(db, old ? 'Challan edited' : 'Challan made', no, k + (h.JobNo ? ' · ' + h.JobNo : h.QuoteNo ? ' · ' + h.QuoteNo : '') + (h.MatSource ? ' · vendor ' + h.SupID : '') + ' · ' + ls.length + ' lines');
      var d3 = env.db() || db, out = { no: no };
      try { out.ev = oChEv_(d3, oChRow_(d3, no)); } catch (e) { /* the page opens the challan again */ }
      if (made) made.ev = out.ev;
      if (w) out.warn = w;
      return out;
    });
  } catch (e) { if (made) oFail_('SAVEUNSURE|' + made.no + '|' + (typeof made.ev === 'number' ? made.ev : '')); throw e; }
}
function oChFree_(db, t, col, next) { // next() until a number not already in the tab (a counter behind the sheet never reuses one; live 26 Nov: DC/004)
  for (var i = 0; i < 200; i++) { var v = next(); if (!find(db.rows(t), col, v)) return v; } oFail_('BUSY');
}
function oChLineIds_(db, n) { var out = []; while (out.length < n) { var v = oChFree_(db, 'ChallanLines', 'LineID', function () { return nextId(db, 'CL'); }); if (out.indexOf(v) < 0) out.push(v); } return out; }
function oChMoved_(db, no, t) { return db.rows('StockMoves').some(function (v) { return String(v.RefNo) === no && String(v.RefType) === t; }); }
function officeChallanPost(token, no, ev, veh) {
  officeGate_(token, null);
  var env = oEnv_(), res = oStW_(token, oStSee_, function (env2, db, L) {
    var a = oAcc_(L), c = oChRow_(db, no), k = String(c.Kind);
    if (!oChCan_(a, k)) oFail_('NOACCESS');
    if (String(c.Status || 'Draft') !== 'Draft') oFail_('CHSTATE|' + String(c.Status));
    if (typeof ev !== 'number' || ev !== oChEv_(db, c)) oFail_('STALE');
    var day = oDay_(c.ChallanDate); if (!day || day > oDayOf_(env2.now())) oFail_('CHDATE');
    var v0 = oUncell_(c.Vehicle), v = veh == null || veh === '' ? v0.trim() : oQeTxt_(veh, 30, 'vehicle no.');
    if (((k === 'Sale' || k === 'Delivery') && String(c.MatSource || '') !== 'Vendor') && !v) oFail_('BADINPUT|vehicle no.'); // r28 F2: the vendor's vehicle: optional
    oChSetup_(env2, db); c = oChRow_(db, no);
    oQeRate_(env2, L);
    if (oChMoved_(db, no, 'Challan')) { // an earlier post wrote its moves, then failed: CR M8 run 1: the rest of the post (Damage rows, job status, Posted), never moved twice
      oPeBump_(env2, [no]); // CR M8 run 2: counted before it writes (Posted prints differently); CR M8 run 2: its job may have closed meanwhile: it still finishes
      var f; try { f = chFinishPost_(db, no); } catch (e) { if (oChCode_(e)) throw e; oFail_('POSTUNSURE'); }
      oCtLog_(db, 'Challan post finished', no, 'moves were in' + (f.damage ? ' · ' + f.damage + ' damage/loss' : '')); return { no: no }; }
    if (OCH_NEW_.indexOf(k) < 0) oFail_('NOTPOSTED|' + k + ' is no longer used: vendor items never enter our stock. Discard this draft.'); // r34 F5-b
    var IT = oChItems_(db), skip = oChLines_(db, no).filter(function (l) { var it = IT[String(l.ItemCode)]; return it && !(oStYes_(it.StockTracked) || oStYes_(it.IsSet)); }); // CR M8 run 1: a line nothing would move for
    if (!blank(c.JobNo)) { var j = find(db.rows('Jobs'), 'JobNo', c.JobNo); if (!j || String(j.Status) === 'Closed') oFail_('BADINPUT|job'); } // CR M8 run 2: before new moves only
    if (skip.length) oFail_('NOTPOSTED|' + skip.map(function (l) { return String(l.ItemCode) + ': not a stock item now (stock tracking is off), nothing would move for it'; }).join('\n').replace(/\|/g, '/').slice(0, 1500));
    oPeBump_(env2, [no]); // CR M8 run 2: counted before the post writes (vehicle no., Posted)
    if (v !== v0) db.update('Challans', c, { Vehicle: oCell_(v) });
    try { postChallan(db, no, { outside: OCH_OUT_ }); } // r34 F5-c: qty above our stock = from outside (no moves)
    catch (e) {
      if (oChCode_(e)) throw e;
      var d2 = env2.db() || db; if (oChMoved_(d2, no, 'Challan')) oFail_('POSTUNSURE');
      try { if (v !== v0) d2.update('Challans', oChRow_(d2, no), { Vehicle: v0 }); } catch (x) { /* the vehicle no. stays; the challan is still a Draft */ }
      oFail_('NOTPOSTED|' + String(e && e.message || e).replace(/^Not posted:\s*/, '').replace(/\|/g, '/').slice(0, 1500));
    }
    var ot = 0; try { oChLines_(env2.db() || db, no).forEach(function (l) { ot += num(l.QtyOut); }); } catch (x) { ot = 0; } /* r34b: the page says how many came from outside */
    return ot > 1e-9 ? { no: no, out: r2(ot) } : { no: no };
  });
  try { var p = oChPdfAs_(env, no, token); res.url = p.url; res.doc = p.doc; } catch (e) { res.url = ''; res.pdfErr = 1; }
  return res;
}
// 5 Dec 2026: officeChallanReopen(token, no, ev, why) -> {no, ev}. A Posted challan goes back to Draft (same number): stock moves reversed, then Edit draft + Post.
// Same access and refusals as Cancel (head level, no damage note, items still on site), plus a reason.
function officeChallanReopen(token, no, ev, why) {
  officeGate_(token, null);
  var env = oEnv_();
  return oStW_(token, oStSee_, function (env2, db, L) {
    var a = oAcc_(L), c = oChRow_(db, no), k = String(c.Kind), st = String(c.Status || 'Draft');
    if (st !== 'Posted') oFail_('CHSTATE|' + st);
    if (!oChHead_(a, k)) oFail_('NOACCESS');
    if (OCH_NEW_.indexOf(k) < 0) oFail_('BADINPUT|kind');
    if (typeof ev !== 'number' || ev !== oChEv_(db, c)) oFail_('STALE');
    var r = oQeTxt_(why, 200, 'reason', true);
    oChSetup_(env2, db); c = oChRow_(db, no);
    oQeRate_(env2, L);
    oPeBump_(env2, [no]);
    try { reopenChallan(db, no); }
    catch (e) { if (oChCode_(e)) throw e; var d2 = env2.db() || db; if (oChMoved_(d2, no, 'Challan-Cancel')) oFail_('POSTUNSURE'); oFail_('NOCANCEL|' + String(e && e.message || e).replace(/^Cannot reopen:\s*/, '').replace(/\|/g, '/').slice(0, 300)); }
    var d3 = env2.db() || db; oCtLog_(d3, 'Challan reopened for edit', no, r);
    return { no: no, ev: oChEv_(d3, oChRow_(d3, no)) };
  });
}
function officeChallanCancel(token, no, ev, why) {
  officeGate_(token, null);
  var env = oEnv_(), res = oStW_(token, oStSee_, function (env2, db, L) {
    var a = oAcc_(L), c = oChRow_(db, no), k = String(c.Kind), st = String(c.Status || 'Draft');
    if (st !== 'Posted' && st !== 'Draft') oFail_('CHSTATE|' + st);
    if (st === 'Posted' ? !oChHead_(a, k) : !oChCan_(a, k)) oFail_('NOACCESS');
    if (typeof ev !== 'number' || ev !== oChEv_(db, c)) oFail_('STALE');
    if (st === 'Draft' && oChMoved_(db, no, 'Challan')) oFail_('CHPART'); // CR M8 run 1: its moves are in (a discard would not reverse them) -> Post finishes it
    var r = oQeTxt_(why, 200, 'reason', true);
    oChSetup_(env2, db); c = oChRow_(db, no);
    oQeRate_(env2, L);
    oPeBump_(env2, [no]); // CR M8 run 2: counted before the cancel writes (Cancelled prints differently)
    if (st === 'Posted' && oChMoved_(db, no, 'Challan-Cancel')) { // an earlier cancel reversed the moves, then failed: finished, never reversed twice
      db.rows('Damage').filter(function (x) { return String(x.ChallanNo) === no && String(x.Status) !== 'Cancelled'; }).forEach(function (x) { db.update('Damage', x, { Status: 'Cancelled' }); });
      db.update('Challans', c, { Status: 'Cancelled' });
    } else {
      try { cancelChallan(db, no); }
      catch (e) { if (oChCode_(e)) throw e; var d2 = env2.db() || db; if (oChMoved_(d2, no, 'Challan-Cancel')) oFail_('POSTUNSURE'); oFail_('NOCANCEL|' + String(e && e.message || e).replace(/^Cannot cancel:\s*/, '').replace(/\|/g, '/').slice(0, 1500)); }
    }
    var out = { no: no, posted: st === 'Posted' };
    try { var d3 = env2.db() || db; d3.update('Challans', oChRow_(d3, no), { CancelReason: oCell_(r) }); } catch (e) { out.warn = 'REASON'; }
    var w = oCtLog_(db, 'Challan cancel reason', no, r); if (w) out.warn = w;
    return out;
  });
  if (res.posted) try { var p = oChPdfAs_(env, no, token); res.url = p.url; res.doc = p.doc; } catch (e) { res.pdfErr = 1; }
  delete res.posted;
  return res;
}
// The PDF is made outside the script lock (~10 s) with no link; the link goes in holding the script lock only if the challan is still as it
// was rendered (OCHP:no = its ev + the editable Doc); otherwise the new files go to the bin and the old link stays.
function oChPdf_(env, no) {
  var db = env.db(); if (!db) oFail_('BUSY');
  var c = oChRow_(db, no), ev = oChEv_(db, c), fp = oChFp_(db, no), bin = [], k0 = OPDF_BIN_, st = QF5_STUB_ || {}, r, kept = null;
  OPDF_BIN_ = bin;
  try { r = (st.make || makePdf)(db, 'Challan', no, { noLink: true }); } finally { OPDF_BIN_ = k0; }
  var url = String(r && r.url || ''), ids = oPdfIds_(r), ok = false, wr = false;
  var drop = function () { ids.forEach(function (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* an unlinked copy may stay */ } }); };
  try {
    oScrLock_(function () {
      var d1 = env.db() || db, c1 = find(d1.rows('Challans'), 'ChallanNo', no);
      if (!url || !c1 || oChEv_(d1, c1) !== ev || d1.headers('Challans').indexOf('PDF') < 0 || oChFp_(d1, no) !== fp) return; // CR M8 run 1: + what it prints (job / site / customer) unchanged
      if (oPdfNewer_(c1.PDF, url)) { var p1 = env.get('OCHP:' + no); if (!blank(c1.PDF) && p1 && p1.e === ev) kept = { url: String(c1.PDF), doc: typeof p1.d === 'string' && p1.p === oPdfIdOf_(c1.PDF) ? p1.d : '' }; return; } // CR M8 run 2: its Doc only if OCHP is that PDF's // CR M8 run 1: a later render published first
      env.put('OCHP:' + no, { e: ev, d: String(r.doc || ''), p: oPdfIdOf_(url), f: fp }); wr = true; d1.update('Challans', c1, { PDF: url }); ok = true; // CR M8 run 2: OCHP + the PDF it belongs to and what it printed
    });
  } catch (e) { if (!wr) drop(); throw e; }
  if (!ok) { drop(); if (kept) return kept; oFail_('BUSY'); }
  oBinNow_(bin, ids);
  return { url: url, doc: String(r.doc || '') };
}
function oChPdfOk_(db, c, p) { return !!p && !blank(c.PDF) && p.e === oChEv_(db, c) && p.p === oPdfIdOf_(c.PDF) && p.f === oChFp_(db, String(c.ChallanNo)); } // CR M8 run 2: the linked PDF is the office's render of the challan as it prints now
function oChFp_(db, no) { return oQHash_(JSON.stringify(PDF_SPECS.Challan(db, no))); } // CR M8 run 1: what the challan PDF prints
function oChPdfAs_(env, no, token) { var L = officeGate_(token, null), prev = OQ_ACT_; OQ_ACT_ = 'office:' + L.email; try { return oChPdf_(env, no); } finally { OQ_ACT_ = prev; } }
function officeChallanPdf(token, no) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oStSee_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY');
  var c = oChRow_(db, no), p = env.get('OCHP:' + String(c.ChallanNo));
  if (oChPdfOk_(db, c, p)) return { url: String(c.PDF), doc: typeof p.d === 'string' ? p.d : '' }; // CR M8 run 2: same PDF + same printed data, not just ev
  if (!oChCan_(a, String(c.Kind))) { if (!blank(c.PDF)) return { url: String(c.PDF), doc: '' }; oFail_('NOPDF'); }
  var prev = OQ_ACT_; OQ_ACT_ = 'office:' + L.email;
  try { return oChPdf_(env, String(c.ChallanNo)); } finally { OQ_ACT_ = prev; }
}
// CR run 2: a sheet-panel PDF (pdf / quotePdf actions run without the script lock: a PDF takes 10-30 s) of a document an office edit
// changes meanwhile must not get a link made from the old data. Each edit counts its documents first (OPE: {n, d: [[no, n]], b}, under
// the script lock, before it writes); the panel reads n before it reads the sheet. CR run 9: the panel run makes the PDF without its link;
// after the run (its document lock let go) oPeCheck_ writes the link holding the script lock, only for a document not changed since n.
// The last 120 changes are kept by number; an older one dropped from the list lives on in b (256 buckets by document number: the highest
// change dropped there), so only a bucket clash makes another document's change count for this one.
var OPE_K_ = 'OPE', OPE_KEEP_ = 120, OPE_NB_ = 256, OPE_RUN_ = null; // OPE_RUN_ = {n, hit: [no], busy: [no], made: [{db, what, no, r, bin}]} while a panel PDF action runs
var OPE_DOC_ = { Quote: ['Quotes', 'QuoteNo'], Invoice: ['Invoices', 'InvNo'], Challan: ['Challans', 'ChallanNo'], PO: ['POs', 'PONo'], Note: ['Notes', 'NoteNo'] };
function oPeH_(no) { var s = String(no), h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003; return h % OPE_NB_; }
function oPeGet_(env) {
  var p = env.get(OPE_K_); p = p && typeof p === 'object' ? p : {};
  var n = isFinite(+p.n) ? +p.n : 0, d = Array.isArray(p.d) ? p.d : [], b = Array.isArray(p.b) && p.b.length === OPE_NB_ ? p.b.map(function (x) { return isFinite(+x) ? +x : n; }) : null;
  if (!b) { // a record without buckets (before run 9): what it may have dropped counts as changed, as it did then
    var f = d.length >= OPE_KEEP_ ? (Array.isArray(d[0]) && isFinite(+d[0][1]) ? +d[0][1] - 1 : n) : (d.length ? 0 : n); b = [];
    for (var i = 0; i < OPE_NB_; i++) b.push(f > 0 ? f : 0);
  }
  return { n: n, d: d, b: b };
}
function oPeBump_(env, nos) {
  var u = (nos || []).filter(function (x, i, A) { return typeof x === 'string' && x && A.indexOf(x) === i; }); if (!u.length) return;
  var p = oPeGet_(env); u.forEach(function (x) { p.d.push([x, ++p.n]); });
  while (p.d.length > OPE_KEEP_) { var e = p.d.shift(); if (Array.isArray(e)) { var h = oPeH_(e[0]); if (+e[1] > p.b[h]) p.b[h] = +e[1]; } }
  env.put(OPE_K_, { n: p.n, d: p.d, b: p.b });
}
// CR run 3: the count is read under the script lock (briefly, before the panel's document lock: same order as withLock). Office writes
// flush before the lock is let go (env.lock), so an edit is wholly before this read (its writes in the sheet) or wholly after it (counted).
function oPeN_() {
  var env = oEnv_(); if (OLK_.s || (typeof LockService === 'undefined' && !OLK_.ls)) return oPeGet_(env).n;
  var l = oLs_().getScriptLock(); try { l.waitLock(30000); } catch (e) { throw new Error('The office app is busy saving a change. Try the PDF again in a moment.'); }
  OLK_.s++; OLK_.g++; try { return oPeGet_(env).n; } finally { OLK_.s--; OLK_.g++; l.releaseLock(); }
}
function oPeSince_(env, n0, no) { // a change to document no after count n0 (a dropped one: its bucket)
  var p = oPeGet_(env); if (p.n <= n0) return false;
  if (p.b[oPeH_(no)] > n0) return true;
  return p.d.some(function (x) { return Array.isArray(x) && String(x[0]) === String(no) && +x[1] > n0; });
}
// CR run 7: the script lock for a short write that must not interleave with another holder of it. A web app gets no document lock
// (LockService.getDocumentLock() is null there), so the office app's PDF link write and the panel's after-check below both use this one.
// Held already by this execution -> just runs (no second lock). Flushed before the lock is let go (as env.lock).
function oScrLock_(fn) {
  if (OLK_.s || (typeof LockService === 'undefined' && !OLK_.ls)) return fn();
  var l = oLs_().getScriptLock(); try { l.waitLock(30000); } catch (e) { oFail_('BUSY'); }
  OLK_.s++; OLK_.g++; var ok = false; try { var v = fn(); ok = true; return v; } finally { oLkEnd_(l, ok); }
}
// CR run 10: the exit of a script lock this execution took: count down, flush, let the lock go. A flush that fails after a failed
// operation does not hide that operation's error (e.g. BUSY after a rollback); after a good one the flush failure is the error.
function oLkEnd_(l, ok) { OLK_.s--; OLK_.g++; try { SpreadsheetApp.flush(); b24Post_(); } catch (e) { if (ok) throw e; } finally { l.releaseLock(); } } // B24: written tabs bumped again once flushed
// CR run 6/7: a PDF link written by the office app (oQPdfMake_ makes outside the locks) goes in holding the script lock. The sheet panel's
// after-check (oPeCheck_) compares and clears holding the script lock too, after its PDF run let the document lock go -> the two never
// interleave, and the panel never holds both locks (no order inversion with its normal writes: script, then document).
// CR run 10: the cell already links a PDF made after this one (a later run published first and bins this one's file), or this file is in
// the bin already: this one must not be linked. Drive unreadable -> false (linked as before).
function oPdfNewer_(cur, url) {
  var a = oPdfIdOf_(cur), b = oPdfIdOf_(url); if (!b) return false;
  try { var B = DriveApp.getFileById(b); if (B.isTrashed() === true) return true; return !!a && a !== b && DriveApp.getFileById(a).getDateCreated().getTime() > B.getDateCreated().getTime(); } catch (e) { return false; }
}
function oPdfLinkSet_(db, t, k, no, url) {
  oScrLock_(function () { var r = find(db.rows(t), k, no); if (r && db.headers(t).indexOf('PDF') >= 0) { var up = oSentPut_(db, t, r, url); oSentAfter_(db, t, no, up); } });
}
// B35 (user 10 Dec 2026): "Sent" = the document has a PDF. Every place that saves a PDF link writes the link and Draft -> Sent in ONE update
// (the caller holds the script lock): quote (oQPdfLinkIf_), PI / invoice / receipt / PO / RFQ / note (oArPdf_), the sheet panel (oPePub_), makePdf
// with a link. Only Draft or blank turns Sent; Cancelled / Accepted / Paid / Part paid / ... never change; a challan keeps Draft -> Posted (posting
// decides; its PDF is separate). A PDF that fails writes no link, so the status stays Draft. SentAt (Quotes) = when the PDF was saved.
var B35_TAB_ = { Quotes: 1, Proformas: 1, Invoices: 1, POs: 1, RFQs: 1, Notes: 1 };
function oSentOk_(d, t, row) { return B35_TAB_[t] === 1 && d.headers(t).indexOf('Status') >= 0 && (blank(row.Status) || String(row.Status) === 'Draft'); }
function oSentPut_(d, t, row, url) { // -> true when this write turned Draft (or blank) into Sent
  var p = { PDF: url }, up = oSentOk_(d, t, row);
  if (up) { p.Status = 'Sent'; if (t === 'Quotes' && d.headers(t).indexOf('SentAt') >= 0) p.SentAt = new Date(); }
  d.update(t, row, p); return up;
}
function oSentAfter_(d, t, no, up) { // after the write, outside the lock: the invoice's derived fields + one Log line; a failure here changes nothing (the audit line is best effort)
  if (!up) return;
  try { if (t === 'Invoices') refreshDoc(d, 'INV', String(no)); } catch (e) { /* the next save recalculates it */ }
  oCtLog_(d, 'Sent (PDF made)', String(no), 'its PDF is saved');
}
// B35 one-off upgrade (Director, from the sheet menu): every Draft document that already has a PDF link -> Sent. The four live records are never touched.
var B35_KEEP_ = ['CAE/J/2026/001', 'CAE/PI/2026/001', 'CAE/INV/2026/001', 'CAE/PO/2026/001'], B35_UP_ = [['Quotes', 'QuoteNo'], ['Proformas', 'PINo'], ['Invoices', 'InvNo'], ['POs', 'PONo'], ['RFQs', 'RFQNo'], ['Notes', 'NoteNo']];
function oSentUpgrade_(db, apply) { // -> [{t, no}]
  var out = [];
  B35_UP_.forEach(function (x) {
    if (!db.hasTab(x[0]) || db.headers(x[0]).indexOf('PDF') < 0) return;
    db.rows(x[0]).forEach(function (r) {
      var no = String(r[x[1]] == null ? '' : r[x[1]]);
      if (!no || B35_KEEP_.indexOf(no) >= 0 || !oSentOk_(db, x[0], r) || blank(r.PDF)) return;
      out.push({ t: x[0], no: no });
      if (apply) { db.update(x[0], r, { Status: 'Sent' }); oSentAfter_(db, x[0], no, true); }
    });
  });
  return out;
}
function menuSentPreview() { var env = oEnv_(), n = oSentUpgrade_(env.db(), false); var m = n.length + ' Draft document(s) with a PDF would become Sent' + (n.length ? ': ' + n.map(function (x) { return x.no; }).join(', ') : '') + '.'; try { SpreadsheetApp.getUi().alert('Sent = PDF exists (preview, nothing changed)', m, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) { Logger.log(m); } return n; }
function menuSentApply() {
  var ui = null; try { ui = SpreadsheetApp.getUi(); } catch (e) { ui = null; }
  if (ui && ui.alert('Mark them Sent?', 'Every Draft document that already has a PDF becomes Sent (run the preview first).', ui.ButtonSet.YES_NO) !== ui.Button.YES) return [];
  var env = oEnv_(), n = []; oScrLock_(function () { n = oSentUpgrade_(env.db(), true); }); b24Bump_(['*']);
  var m = n.length + ' document(s) are now Sent.'; if (ui) ui.alert('Sent = PDF exists', m, ui.ButtonSet.OK); else Logger.log(m); return n;
}
// CR run 9: the panel PDF run's links, written once its document lock is let go, holding the script lock (as the office app's writes; the
// panel never holds both locks), in the rows as they are now: only for a document with no office change since the run's count. Changed,
// or the script lock busy for 30 s: no link (the cell keeps what it has now: blank after the change's clear, or a newer office link), the
// new files to the bin, the panel says to make it again. The old same-named copies go to the bin only once the new link is in.
function oPeCheck_(R) {
  var m = R && Array.isArray(R.made) ? R.made.splice(0) : []; if (!m.length) return;
  if (!Array.isArray(R.hit)) R.hit = []; if (!Array.isArray(R.busy)) R.busy = []; if (!Array.isArray(R.newer)) R.newer = [];
  var env = oEnv_(), bad = null;
  try {
    oScrLock_(function () {
      m.forEach(function (x) {
        if (bad) return;
        if (oPeSince_(env, R.n, x.no)) { x.st = 'old'; return; }
        try { var p = oPePub_(env, x); x.st = p === 'newer' ? 'newer' : p ? 'in' : 'none'; } catch (e) { x.st = 'fail'; bad = e; }
      });
    });
  } catch (e) { var em = String(e && e.message || e); if (em !== 'BUSY') throw new Error('The PDF was made, but its link may not have been saved (' + em + '). Make the PDF again.'); } // busy: nothing written; CR run 10: another failure (the flush) -> both copies kept, said plainly
  m.forEach(function (x) {
    var ids = oPdfIds_(x.r);
    if (x.st === 'in') { oBinNow_(x.bin, ids); oPeAfter_(x); oSentAfter_(env.db() || x.db, OPE_DOC_[x.what][0], x.no, x.sent === true); return; }
    oPeKeep_(R, x); // CR run 12: not linked -> the previous PDF qf5Pdf_ asked to bin stays (the cell still opens it)
    if (x.st === 'none') return; // no PDF column / no row: nothing to link (as makePdf)
    if (x.st === 'newer') { R.newer.push(x.no); ids.forEach(function (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* an unlinked copy may stay */ } }); return; } // CR run 10: a newer PDF is linked
    (x.st === 'old' ? R.hit : R.busy).push(x.no);
    if (x.st !== 'fail') ids.forEach(function (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* an unlinked copy may stay */ } });
    try { log_(x.db, 'PDF out of date', x.no, (x.st === 'old' ? 'Changed in the office app while this PDF was made' : 'The office app was busy when this PDF was made') + '; link not kept (' + x.r.url + ')'); } catch (e) { /* the panel is told */ }
  });
  if (bad) throw new Error('The PDF was made, but its link could not be saved (' + (bad && bad.message || bad) + '). Make the PDF again.');
}
// CR run 12: in a panel PDF run qf5Pdf_ bins the previous quote PDF through this drive: the bin waits for oPeCheck_ ('in' -> oPeAfter_);
// a link not kept (office edit, busy, newer, a failed check) keeps that file, so the cell never links a binned file
function oPeDrive_(R, d0) {
  var nm = '';
  return { officePe_: d0, name: function (u) { nm = d0.name(u); return nm; },
    trash: function (u, b, k) { var x = R.made[R.made.length - 1], a = { u: u, b: b, k: k, nm: nm, d: d0 }; if (x) (x.after = x.after || []).push(a); else (R.kept = R.kept || []).push(nm); } };
}
function oPeAfter_(x) { (x.after || []).forEach(function (a) { try { a.d.trash(a.u, a.b, a.k); } catch (e) { /* already gone or no access (as qf5Pdf_) */ } }); }
function oPeKeep_(R, x) { (x.after || []).forEach(function (a) { (R.kept = R.kept || []).push(a.nm); }); }
function oPePub_(env, x) { // the link written (true); false = no row / no PDF column; 'newer' = a newer PDF is linked already
  if (typeof x.what !== 'string' || !oHas_(OPE_DOC_, x.what) || !x.r || !x.r.url) return false;
  var t = OPE_DOC_[x.what], d = env.db() || x.db;
  if (!d.hasTab(t[0]) || d.headers(t[0]).indexOf('PDF') < 0) return false;
  var row = find(d.rows(t[0]), t[1], x.no); if (!row) return false;
  if (oPdfNewer_(row.PDF, x.r.url)) return 'newer'; // CR run 10
  x.sent = oSentPut_(d, t[0], row, String(x.r.url)); // B35: Draft -> Sent with the link
  return true;
}
if (typeof makePdf === 'function' && !makePdf.officePe_) {
  var OPE_makePdf0_ = makePdf;
  makePdf = function (db, what, no, o) { // CR run 9: in a panel PDF run its link is not written here: oPeCheck_ writes it after the run
    var R = OPE_RUN_;
    if (!R || (o && o.noLink) || typeof what !== 'string' || !oHas_(OPE_DOC_, what)) return OPE_makePdf0_.apply(this, arguments);
    var o2 = {}; if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { o2[k] = o[k]; });
    var lg = !o2.noLog, k0 = OPDF_BIN_, bin = OPDF_BIN_ = [], r; o2.noLink = true; o2.noLog = true;
    try { r = OPE_makePdf0_.call(this, db, what, no, o2); } finally { OPDF_BIN_ = k0; }
    if (r && r.url) R.made.push({ db: db, what: what, no: String(no), r: r, bin: bin });
    if (lg && r) { try { log_(db, 'PDF', no, r.file + (r.placeholders ? ' · ' + r.placeholders + ' placeholders' : '')); } catch (e) { /* the PDF and its link go on (as the panel's other log lines) */ } } // as makePdf logs it
    return r;
  };
  makePdf.officePe_ = OPE_makePdf0_; makePdf.officePdf_ = OPE_makePdf0_.officePdf_;
}
if (typeof uiDo === 'function' && !uiDo.officePe_) {
  var OPE_uiDo0_ = uiDo;
  uiDo = function (action, args) {
    if (action !== 'pdf' && action !== 'quotePdf') return OPE_uiDo0_.apply(this, arguments);
    var k = OPE_RUN_, R = { n: oPeN_(), hit: [], busy: [], newer: [], made: [], kept: [] }, r, ok = false; OPE_RUN_ = R; // the count is read before the sheet is
    var dv = typeof QF5_DRIVE_ === 'object' && QF5_DRIVE_ ? QF5_DRIVE_ : null; if (dv) QF5_DRIVE_ = oPeDrive_(R, dv.officePe_ || dv); // CR run 12
    try { r = OPE_uiDo0_.apply(this, arguments); ok = true; } finally {
      if (dv) QF5_DRIVE_ = dv;
      OPE_RUN_ = k; // the run's document lock is let go here
      if (!ok) { try { oPeCheck_(R); } catch (e) { /* a PDF made before the failure gets its link too; the run's own error is reported */ } }
    }
    oPeCheck_(R);
    if (r && typeof r === 'object' && typeof r.msg === 'string') R.kept.forEach(function (n) { r.msg = r.msg.split(' (the old ' + n + ' went to the bin)').join(' (the old ' + n + ' was kept)'); }); // CR run 12
    var U = function (a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }).join(', '); };
    if ((R.hit.length || R.busy.length || R.newer.length) && r && typeof r === 'object') {
      r.warn = true; r.links = []; // CR run 9: no Open PDF / Doc for files whose link was not kept (they went to the bin)
      r.msg = String(r.msg == null ? '' : r.msg) + (R.hit.length ? '\n' + U(R.hit) + ' was changed in the office app while this PDF was being made, so its link was not kept. Make the PDF again.' : '')
        + (R.busy.length ? '\n' + U(R.busy) + ': the office app was busy, so the link was not saved. Make the PDF again.' : '')
        + (R.newer.length ? '\n' + U(R.newer) + ': a newer PDF was made meanwhile and is the one linked; this one was not kept.' : '');
    }
    return r;
  };
  uiDo.officePe_ = OPE_uiDo0_; uiDo.officeLk_ = OPE_uiDo0_.officeLk_;
}
// d = {no, ev, type, cust, site, attention, subject, date, valid, prep, adv, pdf, lines: [{code, desc, qty, unit, rate, opt, basis, dim}]}
function oQeArgs_(db, d, q, env) {
  if (OQE_TYPES_.indexOf(d.type) < 0) oFail_('BADINPUT|type');
  var cu = typeof d.cust === 'string' && d.cust ? find(db.rows('Customers'), 'CustID', d.cust) : null; if (!cu) oFail_('BADINPUT|customer');
  var si = typeof d.site === 'string' && d.site ? find(db.rows('Sites'), 'SiteID', d.site) : null; if (!si || String(si.CustID) !== String(cu.CustID)) oFail_('BADINPUT|project');
  var now = oQDn_(new Date(env.now())), dd = oDayOk_(d.date) ? oQDn_(oDayCell_(d.date)) : null, dv = oDayOk_(d.valid) ? oQDn_(oDayCell_(d.valid)) : null;
  if (dd == null || dd < oQDn_(new Date(2020, 0, 1)) || (now != null && dd > now + 366)) oFail_('BADINPUT|date');
  if (dv == null || dv - dd < 1 || dv - dd > 365) oFail_('BADINPUT|valid until');
  var prep = d.prep == null || d.prep === '' ? '' : (typeof d.prep === 'string' && find(db.rows('Staff'), 'StaffID', d.prep) ? d.prep : oFail_('BADINPUT|prepared by'));
  var adv = oQeNum_(d.adv, 0, 100, 2, 'advance');
  var att = oQeTxt_(d.attention, 120, 'attention'), sub = oQeTxt_(d.subject, 200, 'subject');
  if (!Array.isArray(d.lines) || !d.lines.length || d.lines.length > OQE_MAXL_) oFail_('BADINPUT|lines');
  var type = d.type === 'Project' && q && oQType_(q) === 'Service' ? 'Service' : d.type; // an old Service quote keeps its type + terms (one-off lines only)
  var units = uiList_(db, 'Unit').map(String), items = {}, mine = {};
  db.rows('Items').forEach(function (i) { items[String(i.ItemCode)] = i; });
  if (q) oQLines_(db, q.QuoteNo).forEach(function (l) { mine[String(l.ItemCode)] = 1; });
  if (qtMp_(type) && !oQeMpReady_(db)) oFail_('BADINPUT|manpower set-up not run'); // B39 CR: the server needs the clause sets too, not only the quote picker
  var lines = d.lines.map(function (l, i) {
    var n = 'line ' + (i + 1) + ' ';
    if (!l || typeof l !== 'object' || Array.isArray(l)) oFail_('BADINPUT|' + n.trim());
    var code = l.code == null || l.code === '' ? '' : (typeof l.code === 'string' && Object.prototype.hasOwnProperty.call(items, l.code) && (oQeActive_(items[l.code]) || mine[l.code] === 1) ? l.code : oFail_('BADINPUT|' + n + 'item'));
    var desc = oQeDesc_(l.desc, n + 'description'), lump = l.basis === 'lump';
    if (l.basis != null && l.basis !== 'lump' && l.basis !== 'unit') oFail_('BADINPUT|' + n + 'rate basis');
    var u = typeof l.unit === 'string' && l.unit.length <= 40 ? oQeUnit_(l.unit) : oFail_('BADINPUT|' + n + 'unit');
    if (lump) u.u = 'lot';
    if (units.indexOf(u.u) < 0 || ((u.mo || u.dy || u.wk) && (type === 'Sale' || type === 'Service' || qtMp_(type)))) oFail_('BADINPUT|' + n + 'unit');
    var qty = lump ? 1 : oQeNum_(l.qty, 0.001, 1e7, 3, n + 'qty'); if (!(qty > 0)) oFail_('BADINPUT|' + n + 'qty');
    var rate = oQeNum_(l.rate, 0, 1e9, 2, n + 'rate');
    if (l.opt != null && typeof l.opt !== 'boolean') oFail_('BADINPUT|' + n + 'optional');
    if (l.chosen != null && typeof l.chosen !== 'boolean') oFail_('BADINPUT|' + n + 'optional');
    if (qty * rate > 1e12) oFail_('BADINPUT|' + n + 'amount'); // an optional line the client chose (chosen) stays in the total
    var o = { ItemCode: code, Description: oCell_(desc), Unit: u.u, Qty: qty, Rate: rate, Billing: u.mo ? 'Monthly' : u.dy ? 'Daily' : u.wk ? 'Weekly' : 'One-off', Months: u.mo ? 1 : '',
      Optional: l.opt === true ? 'Yes' : 'No', Selected: l.opt === true && l.chosen !== true ? 'No' : 'Yes', DimL: '', DimW: '', DimH: '', DimN: '', RateBasis: lump ? 'Lump sum' : '' };
    if (l.dim != null && !lump) {
      if (typeof l.dim !== 'object' || Array.isArray(l.dim)) oFail_('BADINPUT|' + n + 'size');
      var dn = function (k, whole) { var v = l.dim[k]; if (v === '' || v == null) return ''; return oQeNum_(v, 0.001, whole ? 1000 : 10000, whole ? 0 : 3, n + 'size'); };
      o.DimL = dn('L'); o.DimW = dn('W'); o.DimH = dn('H'); o.DimN = dn('N', true);
      if (o.DimL === '' || o.DimH === '') { if (o.DimL !== '' || o.DimW !== '' || o.DimH !== '' || o.DimN !== '') oFail_('BADINPUT|' + n + 'size'); }
      else o.RateBasis = 'Per unit';
      if (o.RateBasis && !(qfDim_(o, i).qty > 0 && qfDim_(o, i).qty <= 1e7 && qfDim_(o, i).qty * rate <= 1e12)) oFail_('BADINPUT|' + n + 'size');
      if (o.RateBasis && units.indexOf(qfDim_(o, i).unit) < 0) oFail_('BADINPUT|' + n + 'unit');
    }
    if (!lump && o.DimL === '' && oQeTower_(items[code]) && l.size != null && l.size !== '') o.SizeText = oCell_(oQeTxt_(l.size, 40, n + 'size')); // B37: a tower set's own size (height), typed
    return o;
  });
  if (!att && !blank(cu.ContactPerson)) att = oUncell_(cu.ContactPerson).trim() + (blank(cu.Designation) ? '' : ', ' + oUncell_(cu.Designation).trim()); // here, as text (qfSaveQuoteFull_ would copy it raw)
  var h = { QuoteType: type, QuoteDate: oDayCell_(d.date), CustID: String(cu.CustID), SiteID: String(si.SiteID), Attention: oCell_(att), Subject: oCell_(sub), AdvancePct: Math.round(adv * 1e4) / 1e6, PreparedBy: prep };
  if (q) { // kept as they are on an edit (the screen does not show them)
    ['YourRef', 'Notes'].forEach(function (k) { if (!blank(q[k])) h[k] = oCell_(oUncell_(q[k])); });
    if (!blank(q.HireMonths)) h.HireMonths = num(q.HireMonths);
    if (!blank(q.MinMonths) && (type === 'Rental' || type === 'Project')) h.MinMonths = num(q.MinMonths);
    ['VATPct'].concat(typeof QF4_COLS_ !== 'undefined' ? QF4_COLS_ : []).forEach(function (k) { if (!blank(q[k])) h[k] = num(q[k]); });
  }
  return { a: { quoteNo: q ? String(q.QuoteNo) : '', header: h, lines: lines, customer: { mode: 'existing', id: String(cu.CustID) }, site: { mode: 'existing', id: String(si.SiteID) } }, days: dv - dd, pic: type === 'Project' ? oQPicArg_(db, d, q, env) : '' }; /* r33 (user 28 Nov): the quote picture (tower / scaffold) is for Project quotes only */
}
// W4g: would this save change any cell? The same save (every wrapper of saveQuoteFull) runs on a copy-on-read shadow of the
// lock's batch (a tab's rows are copied when first read; writes stay in the copy). Any error, another type, other validity days,
// a new tab / column, another row count or any cell that would differ = changed -> the normal save runs as before. Log not compared.
function OW4gShadow_(db) { this.b = db; this.h = {}; this.t = {}; this.nt = {}; this.ow4gL_ = uiLists_(db); }
if (typeof MemDb === 'function') {
  OW4gShadow_.prototype = Object.create(MemDb.prototype);
  OW4gShadow_.prototype.hasTab = function (t) { return !!this.h[t] || this.b.hasTab(t); };
  OW4gShadow_.prototype.headers = function (t) { if (!this.h[t]) this.h[t] = this.b.headers(t).slice(); return this.h[t]; };
  OW4gShadow_.prototype.rows = function (t) { this.headers(t); if (!this.t[t]) this.t[t] = this.b.rows(t).map(function (r) { return Object.assign({}, r); }); return this.t[t]; };
  OW4gShadow_.prototype.wr = function (o) { if (!Object.prototype.hasOwnProperty.call(o, '__w4g')) Object.defineProperty(o, '__w4g', { value: {}, enumerable: false }); return o.__w4g; }; // cells this save wrote
  OW4gShadow_.prototype.update = function (t, o, patch) { var h = this.headers(t), w = this.wr(o); Object.keys(patch).forEach(function (k) { if (h.indexOf(k) < 0) throw new Error(t + ': no column ' + k); o[k] = patch[k]; w[k] = 1; }); }; // CR 3: the raw value stays in the row, as in the SheetDb cache
  OW4gShadow_.prototype.insert = function (t, objs) { if (t === 'Log' && !this.nt.Log) return objs; this.rows(t); var h = this.headers(t), self = this, r = MemDb.prototype.insert.call(this, t, objs); this.t[t].slice(-(Array.isArray(objs) ? objs.length : 1)).forEach(function (o) { var w = self.wr(o); h.forEach(function (k) { w[k] = 1; }); }); return r; }; // CR 2 + 3: the stored rows (whatever MemDb keeps) marked as written, raw values as in the cache // review M5: a Log row is not compared -> the Log tab is never read
  OW4gShadow_.prototype.ensureTab = function (t, headers) { if (this.hasTab(t)) return false; this.h[t] = headers.slice(); this.t[t] = []; this.nt[t] = 1; return true; };
  OW4gShadow_.prototype.ensureColumn = function (t, col, after) { this.rows(t); return MemDb.prototype.ensureColumn.call(this, t, col, after); };
}
// what the sheet keeps for a written value: the write adds a leading ' (cellVal_ / oCell_) that the sheet takes as "this is text" and drops
function oW4gStore_(v) { v = cellVal_(v); return typeof v === 'string' && v.charAt(0) === "'" ? v.slice(1) : v; }
function oW4gCell_(o, k) { return o.__w4g && o.__w4g[k] ? oW4gStore_(o[k]) : o[k]; } // a shadow cell as the sheet would hold it after the save
function oW4gEq_(a, b) { // a = what the save would store (oW4gStore_), b = the sheet's value now; strict (another type = a change)
  if (a == null) a = ''; if (b == null) b = '';
  if (a instanceof Date || b instanceof Date) return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  return a === b;
}
function oW4gSame_(db, q, x, ty0) {
  if (typeof MemDb !== 'function' || !(OW4gShadow_.prototype instanceof MemDb) || String(x.a.header.QuoteType) !== ty0) return false;
  try {
    if (db.headers('Quotes').indexOf('ValidityDays') >= 0) { var std = num(S(db, 'QuoteValidityDays', 30)), v = x.days === std ? '' : x.days; if (String(q.ValidityDays == null ? '' : q.ValidityDays) !== String(v)) return false; }
    var a = x.a, sh = new OW4gShadow_(db), cp = function (o) { return o && typeof o === 'object' ? Object.assign({}, o) : o; };
    UI_ACTIONS_.saveQuoteFull(sh, { quoteNo: a.quoteNo, header: cp(a.header), lines: a.lines.map(cp), customer: cp(a.customer), site: cp(a.site) });
    for (var t in sh.h) {
      if (t === 'Log') continue;
      if (sh.nt[t]) return false; // a new tab (the shadow read every other one from the batch)
      var h1 = sh.h[t]; if (db.headers(t).length !== h1.length) return false;
      if (!sh.t[t]) continue;
      var r0 = db.rows(t), r1 = sh.t[t]; if (r0.length !== r1.length) return false;
      for (var i = 0; i < r1.length; i++) for (var k = 0; k < h1.length; k++) if (!oW4gEq_(oW4gCell_(r1[i], h1[k]), r0[i][h1[k]])) return false;
    }
    return true;
  } catch (e) { return false; }
}
// QP (27 Nov): a picture on the quote for visual reference (PNG / JPG, max 1 MB). Quotes.PicID = its Drive file (folder Quote pictures).
// officeQuotePicPut uploads it (-> id, recorded OQPIC:<id>); Save then carries pic: that id ('' = none; no pic = kept). Set-up: upgradeQPLive.
var OQPIC_ADD_ = null; // tests: function (db, name, mime, bytes) -> file id
function oQPicOf_(db, q) { return q && db.headers('Quotes').indexOf('PicID') >= 0 && !blank(q.PicID) ? String(q.PicID).trim() : ''; }
function oQPicView_(db, q) {
  var id = oQPicOf_(db, q); if (!id) return null;
  var d = oSgDrv_(), i = d.info(id), b = i && /^image\/(png|jpeg)$/.test(i.mime) ? d.b64(id) : null;
  return { id: id, img: b ? 'data:' + i.mime + ';base64,' + b : '' };
}
function oQPicArg_(db, d, q, env) {
  var cur = oQPicOf_(db, q);
  if (d.pic === undefined || d.pic === null) return cur;
  if (typeof d.pic !== 'string' || d.pic.length > 80) oFail_('BADINPUT|picture');
  if (d.pic === '' || d.pic === cur) return d.pic;
  var i = db.headers('Quotes').indexOf('PicID') >= 0 && /^[\w-]{6,80}$/.test(d.pic) && env.get('OQPIC:' + d.pic) ? oSgDrv_().info(d.pic) : null;
  if (!i || !/^image\/(png|jpeg)$/.test(i.mime)) oFail_('BADINPUT|picture');
  return d.pic;
}
function officeQuotePicPut(token, b64) {
  var L = officeGate_(token, OQ_NEED_), env = oEnv_();
  if (!oCanSeeMoney_(oAcc_(L))) oFail_('NOACCESS');
  oSgSlow_(env, L.email);
  var bytes = oB64Dec_(b64);
  if (!bytes) oFail_(typeof b64 === 'string' && b64.length > Math.ceil(OSG_MAX_ / 3) * 4 + 4 ? 'BADIMG|size' : 'BADIMG|type');
  var im = oSgImg_(bytes);
  if (!oSgDrv_().decodes(bytes, im.mime)) oFail_('BADIMG|broken');
  var db = env.db(); if (!db) oFail_('BUSY');
  if (db.headers('Quotes').indexOf('PicID') < 0) oFail_('NOACCESS');
  var name = 'Quote_picture_' + env.now() + (im.mime === 'image/png' ? '.png' : '.jpg');
  var id = OQPIC_ADD_ ? OQPIC_ADD_(db, name, im.mime, bytes)
    : subFolder_(opsFolder_(db), 'Quote pictures').createFile(Utilities.newBlob(bytes.map(function (x) { return x << 24 >> 24; }), im.mime, name)).getId();
  env.put('OQPIC:' + id, { by: L.email, at: env.now() });
  return { id: id };
}
function upgradeQPLive() {
  var db = new SheetDb(), add = db.ensureColumn('Quotes', 'PicID');
  if (add) { var qs = db.sheet('Quotes'), qh = db.headers('Quotes'); qs.getRange(1, qh.indexOf('PicID') + 1, qs.getMaxRows(), 1).clearDataValidations(); log_(db, 'Upgrade QP', '', 'Quotes + PicID'); }
  SpreadsheetApp.flush(); Logger.log(add ? 'Done: Quotes + PicID' : 'Already up to date.');
}
// F3 (28 Nov): a picture per catalogue item (PNG / JPG, max 1 MB), shown on its quote lines (B2: screen + PDF). Items.PicID = its Drive file (folder Item pictures).
// officeItemPicPut uploads it (-> id, recorded OIPIC:<id>); officeItemSave then carries pic: that id ('' = none; no pic = kept). Set-up: upgradeF3Live.
var OIPIC_ADD_ = null; // tests: function (db, name, mime, bytes) -> file id
function oIPicOk_(db) { return db.headers('Items').indexOf('PicID') >= 0; }
function oIPicOf_(db, it) { return it && oIPicOk_(db) && !blank(it.PicID) ? String(it.PicID).trim() : ''; }
function oIPicView_(db, it) {
  var id = oIPicOf_(db, it); if (!id) return null;
  var d = oSgDrv_(), i = d.info(id), b = i && /^image\/(png|jpeg)$/.test(i.mime) ? d.b64(id) : null;
  return { id: id, img: b ? 'data:' + i.mime + ';base64,' + b : '' };
}
function oIPicArg_(db, x, row, env) {
  var cur = oIPicOf_(db, row);
  if (x.pic === undefined || x.pic === null) return cur;
  if (typeof x.pic !== 'string' || x.pic.length > 80) oFail_('BADINPUT|picture');
  if (x.pic === '' || x.pic === cur) return x.pic;
  var i = /^[\w-]{6,80}$/.test(x.pic) && env.get('OIPIC:' + x.pic) ? oSgDrv_().info(x.pic) : null;
  if (!i || !/^image\/(png|jpeg)$/.test(i.mime)) oFail_('BADINPUT|picture');
  return x.pic;
}
// B2: item photos on quote lines only (quote screen + quote PDF). officeItemThumbs(token, [codes]) -> {code: data URL | ''} (Drive's small preview, cached 6 h).
var OITH_MAX_ = 60000; // bytes: a bigger preview (or original without a preview) is not sent
function oIThumb_(env, id) {
  var k = 'OITH:' + id, c = env.cget(k); if (c && typeof c.u === 'string') return c.u;
  var d = oSgDrv_(), i = d.info(id), u = '';
  if (i && /^image\/(png|jpeg)$/.test(i.mime)) {
    var t = d.thumb ? d.thumb(id) : null;
    if (t) { var by = t.getBytes(), m = String(t.getContentType ? t.getContentType() : 'image/png').replace('image/jpg', 'image/jpeg'); if (by.length <= OITH_MAX_ && /^image\/(png|jpeg)$/.test(m)) u = 'data:' + m + ';base64,' + Utilities.base64Encode(by); }
    else if (i.size <= OITH_MAX_) { var b = d.b64(id); if (b) u = 'data:' + i.mime + ';base64,' + b; }
  }
  env.cput(k, { u: u }, u ? 21600 : 600); // none: asked again in 10 min (Drive makes the preview a little after the upload)
  return u;
}
function officeItemThumbs(token, codes) {
  officeGate_(token, OQ_NEED_);
  if (!Array.isArray(codes) || codes.length > 60 || codes.some(function (c) { return typeof c !== 'string' || c.length > 40; })) oFail_('BADINPUT|codes');
  var env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY');
  var out = {}; if (!oIPicOk_(db)) return out;
  var items = {}; db.rows('Items').forEach(function (i) { items[String(i.ItemCode == null ? '' : i.ItemCode).trim()] = i; });
  codes.forEach(function (c) { if (out[c] !== undefined) return; var id = oIPicOf_(db, items[c]); out[c] = id ? oIThumb_(env, id) : ''; });
  return out;
}
function officeItemPicPut(token, b64) {
  var L = officeGate_(token, null), env = oEnv_();
  if (!oStCan_(oAcc_(L))) oFail_('NOACCESS');
  oSgSlow_(env, L.email);
  var bytes = oB64Dec_(b64);
  if (!bytes) oFail_(typeof b64 === 'string' && b64.length > Math.ceil(OSG_MAX_ / 3) * 4 + 4 ? 'BADIMG|size' : 'BADIMG|type');
  var im = oSgImg_(bytes);
  if (!oSgDrv_().decodes(bytes, im.mime)) oFail_('BADIMG|broken');
  var db = env.db(); if (!db) oFail_('BUSY');
  if (!oIPicOk_(db)) oFail_('NOACCESS');
  var name = 'Item_picture_' + env.now() + (im.mime === 'image/png' ? '.png' : '.jpg');
  var id = OIPIC_ADD_ ? OIPIC_ADD_(db, name, im.mime, bytes)
    : subFolder_(opsFolder_(db), 'Item pictures').createFile(Utilities.newBlob(bytes.map(function (x) { return x << 24 >> 24; }), im.mime, name)).getId();
  env.put('OIPIC:' + id, { by: L.email, at: env.now() });
  return { id: id };
}
function upgradeF3Live() {
  var db = new SheetDb(), add = db.ensureColumn('Items', 'PicID');
  if (add) { var s = db.sheet('Items'), h = db.headers('Items'); s.getRange(1, h.indexOf('PicID') + 1, s.getMaxRows(), 1).clearDataValidations(); log_(db, 'Upgrade F3', '', 'Items + PicID'); }
  SpreadsheetApp.flush(); Logger.log(add ? 'Done: Items + PicID' : 'Already up to date.');
}
function officeQuoteSave(token, d) { officeGate_(token, OQ_NEED_); return oQSave_(token, d, null); }
var OB33_QOPEN_ = false, OB33_COR_ = false; // OB33_COR_: on only while the corrected quote is written (the lower layers refuse a quote that has a job / is Accepted) // B33: true only while a correction of a locked quote is saved / its PDF is made
function oQSave_(token, d, cor) { // cor = {why} (B33: Correct quote on an accepted / contract quote) or null (the normal save)
  officeGate_(token, OQ_NEED_);
  if (!d || typeof d !== 'object' || Array.isArray(d)) oFail_('BADINPUT|quote');
  // CR run 17 L2334: a new quote whose write went in, then a later step or the lock-exit flush failed -> SAVEUNSURE|no|ev: the page keeps
  // the number, so Save again edits that quote (no second Draft). A save that did not get that far keeps its own error.
  var made = null, res;
  try { res = oQW_(token, function (env, db, L) {
    if (!oCanSeeMoney_(oAcc_(L))) oFail_('NOACCESS');
    var no = d.no == null || d.no === '' ? '' : d.no, q = no ? oQRow_(db, no) : null;
    if (q) { oQRevFix_(env, db, q.QuoteNo); q = oQRow_(db, no); }
    if (cor) { if (!q) oFail_('NOTFOUND'); if (!oArHead_(oAcc_(L))) oFail_('NOACCESS'); if (!oQLocked_(db, q)) oFail_('QNOTLOCKED'); if (['Cancelled', 'Lost', 'Expired'].indexOf(String(q.Status)) >= 0) oFail_('QSTATE|' + String(q.Status)); if (typeof d.ev !== 'number' || d.ev !== oQeEv_(db, q)) oFail_('STALE'); oQeOld_(db, q.QuoteNo); oB33Up_(db); cor.r = oWhy_(cor.why); cor.b = oB33QSnap_(db, q); }
    else if (q) { if (oQLocked_(db, q)) oFail_('QLOCKED'); if (typeof d.ev !== 'number' || d.ev !== oQeEv_(db, q)) oFail_('STALE'); oQeOld_(db, q.QuoteNo); }
    oQeRate_(env, L);
    if (!oIsDir_(oAcc_(L)) && !(d.prep == null || d.prep === '' || (typeof d.prep === 'string' && !!L.staff && d.prep === String(L.staff)))) oFail_('BADINPUT|prepared by'); // D2: own name only
    var x = oQeArgs_(db, d, q, env), was = q ? String(q.Status || 'Draft') : '', ty0 = q ? oQType_(q) : '', b4 = oB4Args_(d), b9 = oB9Arg_(d), d10 = oD10Arg_(db, d, q);
    if (cor) { b9 = null; d10 = null; } // B33: scaffold type / sector are not corrected here
    if (q && x.pic === oQPicOf_(db, q) && !Object.keys(oB4Patch_(db, q, b4)).length && oB33Same_(cor, db, q, x, ty0)) { // W4g: nothing would change -> no row write, no Log, no refetch; the view from this lock's batch
      if (cor) oFail_('NOTHING');
      var o5 = { no: String(q.QuoteNo), rev: num(q.Rev), status: String(q.Status || 'Draft'), was: was, changed: false, ev: d.ev };
      if (oB9Put_(db, String(q.QuoteNo), b9)) { oCtLog_(db, 'Scaffold type', String(q.QuoteNo), b9 || 'cleared'); o5.ev = oQeEv_(db, must(db, 'Quotes', 'QuoteNo', String(q.QuoteNo))); } // B9: the type alone = no revision
      if (oD10Put_(db, String(q.QuoteNo), d10)) { oCtLog_(db, 'Sector', String(q.QuoteNo), d10 || 'cleared'); o5.ev = oQeEv_(db, must(db, 'Quotes', 'QuoteNo', String(q.QuoteNo))); } // D10: the same way
      if (d.pdf !== true) try { var db5 = env.db() || db; o5.view = oQView_(db5, env, oQRow_(db5, q.QuoteNo), L); } catch (e) { delete o5.view; }
      return o5;
    }
    if (q) oPeBump_(env, [String(q.QuoteNo)]); // CR run 4/6: counted before anything is written (the pending-revision record too; a new quote has no PDF yet)
    var r, rk = q ? 'OQRV:' + String(q.QuoteNo) : '';
    if (cor) oB33QParty_(db, q, x.a.header.CustID, x.a.header.SiteID);
    if (q && was === 'Sent' && !cor) env.put(rk, { rev: num(q.Rev) + 1, at: env.now() }); // CR10: before the lines are written; dropped below if nothing changed
    var had = null; if (!q) { had = oStMap_(); db.rows('Quotes').forEach(function (z) { had[String(z.QuoteNo)] = 1; }); } // CR M8 run 1: a new quote that went in, then a later step threw
    if (x.a.lines.some(function (l) { return !!l.SizeText; })) oSzUp_(db); // B37: the column first (only when a size is typed)
    if (b4.vat === 'incl') oB4Cols_(db, { VATIncl: 1 }); if (b4.cash) oB4Cols_(db, { CashOK: 1 }); // B4: the columns first, so a new row's formulas name them
    try { OB33_COR_ = !!cor; r = UI_ACTIONS_.saveQuoteFull(db, x.a); }
    catch (e) { if (rk) { var kp = true; try { var dR = env.db() || db, qR = find(dR.rows('Quotes'), 'QuoteNo', String(q.QuoteNo)); kp = !qR || oQeEv_(dR, qR) !== d.ev; } catch (e4) { kp = true; } if (!kp) env.del(rk); } // CR M8 run 4: dropped only when the quote is as it was
      if (had) try { var dN = env.db() || db, nq = dN.rows('Quotes').filter(function (z) { return !blank(z.QuoteNo) && !had[String(z.QuoteNo)]; }); if (nq.length === 1) made = { no: String(nq[0].QuoteNo) }; } catch (e3) { /* not known: the error as it is */ }
      var m = String(e && e.message || e); if (/^[A-Z]{3,}(\|.*)?$/.test(m)) throw e; oFail_('SAVEFAIL|' + m.replace(/[\r\n]+/g, ' ').slice(0, 160)); } finally { OB33_COR_ = false; }
    var ref = String(r.ref); if (!q) made = { no: ref };
    var d2 = env.db() || db, q2 = must(d2, 'Quotes', 'QuoteNo', ref), p = {};
    if (d2.headers('Quotes').indexOf('ValidityDays') >= 0) { var std = num(S(d2, 'QuoteValidityDays', 30)), v = x.days === std ? '' : x.days; if (String(q2.ValidityDays == null ? '' : q2.ValidityDays) !== String(v)) p.ValidityDays = v; }
    if (d2.headers('Quotes').indexOf('PicID') >= 0 && oQPicOf_(d2, q2) !== x.pic) p.PicID = x.pic; /* QP: the quote's picture */
    var bp = oB4Patch_(d2, q2, b4); Object.keys(bp).forEach(function (k) { p[k] = bp[k]; }); // B4: VAT / cash choice
    var changed = !q || oQeEv_(d2, q2) !== d.ev || ('ValidityDays' in p) || ('PicID' in p) || Object.keys(bp).length > 0; // a save that changed nothing makes no new Rev
    if (q && changed) oQPdfStale_(env, d2, ref, true); else if (rk) env.del(rk); // CR7 first, before any other write; CR10 record kept only for a change
    if (q && ty0 !== String(x.a.header.QuoteType)) { // CR11: another type = its standard terms (this quote's changes dropped)
      uiDelRows_(d2, 'QuoteTerms', qtRows_(d2, ref));
      ['PaymentDays', 'NoticeDays', 'LateInterestPct', 'PartPeriodRule'].concat(QT_COLS2_).forEach(function (k) { if (d2.headers('Quotes').indexOf(k) >= 0 && !blank(q2[k])) p[k] = ''; });
    }
    if (was === 'Sent' && changed && !cor) { p.Rev = num(q2.Rev) + 1; p.Status = 'Draft'; } // CR10
    if (cor && changed) { p.Rev = num(q2.Rev) + 1; if (['Sent', 'Accepted'].indexOf(was) >= 0 || String(q2.AfterSent) === 'Yes' || oB31Emailed_(d2, ref)) p.AfterSent = 'Yes'; } // the OQRV record above is kept until this is written
    if (Object.keys(p).length) { oB4Cols_(d2, p); uiPutRow_(d2, 'Quotes', q2, p); oB4Refill_(d2, bp); }
    if (p.Rev != null) { try { log_(d2, 'Quote revised', ref, 'Rev ' + p.Rev + ' (edited in the web app)'); } catch (e) { /* log only */ } env.del('OQRV:' + ref); }
    oB9Put_(d2, ref, b9); // B9: after the change check (the type alone makes no revision)
    oD10Put_(d2, ref, d10 == null && !q ? oD10Def_(d2) : d10); // D10: likewise; a new quote without one = the default
    if (cor) oB33QJob_(env.db() || d2, ref, x.a.header.CustID, x.a.header.SiteID);
    else oB22AfterSave_(env, env.db() || d2, ref, L); // B22: fill-ins worked out from the quote (the save stands either way)
    var d3 = env.db() || d2, q3 = must(d3, 'Quotes', 'QuoteNo', ref), out = { no: ref, rev: num(q3.Rev), status: String(q3.Status || 'Draft'), was: was, changed: changed };
    try { out.ev = oQeEv_(d3, q3); } catch (e) { /* W4g: the page then opens the form again for the next save */ }
    if (made) made.ev = out.ev;
    if (cor) { out.cor = oB33QOut_(env.db() || d3, ref, cor); var w9 = oCtLog_(env.db() || d3, 'Correct quote', ref, (cor.log + ' — ' + cor.r).slice(0, 900)); if (w9) out.warn = w9; }
    if (d.pdf !== true) try { var db4 = env.db(); if (db4) out.view = oQView_(db4, env, oQRow_(db4, ref), L); } catch (e) { delete out.view; } // W4f: in the lock = this lock's batch (no 4th read); the save stands either way
    return out;
  }); } catch (e) { if (made) oFail_('SAVEUNSURE|' + made.no + '|' + (typeof made.ev === 'number' ? made.ev : '')); throw e; }
  if (d.pdf === true) {
    try { var L2 = officeGate_(token, OQ_NEED_), env = oEnv_(), db = env.db(); res.pdf = String(oQPdfUse_(env, db, oQRow_(db, res.no), L2).url || ''); }
    catch (e) { res.pdf = ''; res.pdfErr = String(e && e.message || e).split('|')[0].slice(0, 40); }
  }
  if (cor) { var k9 = OB33_QOPEN_; OB33_QOPEN_ = true; try { var L9 = officeGate_(token, OQ_NEED_), env9 = oEnv_(), db9 = env9.db(), prev9 = OQ_ACT_; OQ_ACT_ = 'office:' + L9.email; try { res.pdf = String(oQPdfMake_(env9, db9, oQRow_(db9, res.no)).url || ''); } finally { OQ_ACT_ = prev9; } } catch (e) { res.pdf = ''; res.pdfErr = 1; } finally { OB33_QOPEN_ = k9; } } // a failed PDF never undoes the correction
  // W4c: the quote view comes back with the save (the page shows it without a second call); fresh read, same rules as officeQuoteGet
  if (!res.view) try { var L3 = officeGate_(token, OQ_NEED_), env3 = oEnv_(), db3 = env3.db(); if (db3) res.view = oQView_(db3, env3, oQRow_(db3, res.no), L3); }
  catch (e) { delete res.view; /* the save stands; the page loads the view itself (a session that ended meanwhile is told there) */ }
  return res;
}
// Quote PDF price grid: # Description Size Qty Unit Rate Amount (the same 7 columns as the screen)
function oQePdfGrid_(db, no, spec) {
  var g = null, note = null;
  (spec.blocks || []).forEach(function (b) { if (!g && b.t === 'grid' && b.cols && b.cols[1] && b.cols[1].h === 'Description') g = b; if (!note && b.t === 'p' && typeof b.text === 'string' && /^Amount = /.test(b.text)) note = b; });
  if (!g) return spec;
  var items = {}, lines = oQLines_(db, no).filter(function (l) { return l.Selected === 'Yes' || l.Optional === 'Yes'; }), more = false;
  db.rows('Items').forEach(function (i) { items[String(i.ItemCode)] = i; });
  g.cols = [{ h: 'No.', w: 24, al: 'C' }, { h: 'Description', w: 160 }, { h: 'Size', w: 70 }, { h: 'Qty', w: 36, al: 'R' }, { h: 'Unit', w: 50 }, { h: 'Rate (BDT)', w: 57, al: 'R' }, { h: 'Amount (BDT)', w: 85, al: 'R' }];
  g.rows = lines.map(function (l, i) {
    var amt = lineAmt(l), off = l.Selected !== 'Yes', m = blank(l.Months) ? 0 : num(l.Months), ms = typeof isMilestone === 'function' && isMilestone(l);
    var u = dash(l.Unit) + (ms ? ' (stages)' : m > 0 ? ' / month' : String(l.Billing) === 'Daily' ? ' / day' : String(l.Billing) === 'Weekly' ? ' / week' : '') + (m > 1 && !ms ? ' × ' + qtyTxt(m) : '');
    if (m > 1 && !ms) more = true;
    return [String(i + 1), (l.Optional === 'Yes' ? 'Optional: ' : '') + dash(l.Description), oQeSizeOf_(l, items) || '—', qtyTxt(l.Qty), u, tk(l.Rate), off ? '(' + tk(amt) + ')' : tk(amt)];
  });
  if (note) note.text = note.text.replace(/^Amount = [^.]*\./, 'Amount = Qty × Rate' + (more ? ' (× months where shown)' : '') + '.');
  return spec;
}
// inside the D1 footer wrapper (docCtl is added after the grid, the officeCtl_ marker stays). The self-tests of the earlier
// layers (PDF.gs P24, QF1b G26) check their own grid, so they run with the W4 grid off; O266 / O267 check the W4 grid.
var OQE_GRID_ = true;
if (typeof PDF_SPECS === 'object' && PDF_SPECS && typeof PDF_SPECS.Quote === 'function') {
  var OQE_spec0_ = PDF_SPECS.Quote.officeCtl_ || PDF_SPECS.Quote;
  PDF_SPECS.Quote = oCtlWrap_('Quote', function (db, no) { var sp = OQE_spec0_.apply(this, arguments); if (!OQE_GRID_) return sp; try { return oQePdfGrid_(db, no, sp); } catch (e) { return sp; } });
}
function oQeNoGrid_(f) { return typeof f !== 'function' ? f : function () { var k = OQE_GRID_; OQE_GRID_ = false; try { return f.apply(this, arguments); } finally { OQE_GRID_ = k; } }; }
if (typeof selfTestPdf === 'function') selfTestPdf = oQeNoGrid_(selfTestPdf);
if (typeof selfTestQF1b === 'function') selfTestQF1b = oQeNoGrid_(selfTestQF1b);
function oQeScopeAdd_(db) {
  var h = db.headers('Items'), have = {}, add = [];
  db.rows('Items').forEach(function (i) { have[String(i.ItemCode)] = 1; });
  OQE_SCOPES_.forEach(function (s) {
    if (have[s[0]]) return;
    var r = {}, v = { ItemCode: s[0], Name: s[1], Category: OQE_SCOPE_CAT_, Unit: 'm²', StockTracked: 'No', ForSale: 'No', ForHire: 'No', IsSet: 'No', Status: 'Active' };
    Object.keys(v).forEach(function (k) { if (h.indexOf(k) >= 0) r[k] = v[k]; });
    add.push(r);
  });
  if (add.length) { db.insert('Items', add); log_(db, 'Items added', add.map(function (r) { return r.ItemCode; }).join(', '), 'W4 project scopes'); }
  return add.length;
}
// B39 (editor only, run once after install, safe to repeat): Manpower / Subcontract set-up = 5 Quotes columns, the two standard clause sets, the scope items, units, Settings defaults.
function officeManpowerSetup() { var au = String(Session.getActiveUser().getEmail() || ''); if (!au || au !== String(Session.getEffectiveUser().getEmail() || '')) throw new Error('EDITOR_ONLY'); // B39 CR: run from the editor by the person running the script, never from the web app
  var env = oEnv_(), r = env.lock(function () { return upgradeMP(env.db()); }); Logger.log('B39 manpower set-up: ' + (r.join('; ') || 'up to date')); return r; }
function officeScopeItemsAdd() { var env = oEnv_(), n = env.lock(function () { return oQeScopeAdd_(env.db()); }); Logger.log('Project scope items added: ' + n); return n; }

// ----------------------------------------------------------------- D2 (18 Nov): signatures + company stamp on every system PDF
// Rules (user, 18 Nov): signer = the preparer. Commercial documents (quote, proforma, invoice, debit / credit note, PO) are
// signed by PreparedBy automatically (quote: its PreparedBy; proforma: its quote's; invoice / note / PO have no PreparedBy
// column -> the name picked when the PDF is made, else unsigned). Other documents (challans, transfer notes): optional, the
// person making the PDF picks a name or leaves it unsigned. Every PDF: company stamp + the line OSG_LINE_. No signature on
// file -> name + title + an empty sign line (never refused). A Staff row that is not Active never signs with an image.
// Store: private Drive folder "Signatures (directors)" (OSG_FOLDER_, owner only). Script Properties OSG:<StaffID> and
// OSG_STAMP = {f: file id, by, at, n: bytes, m: mime}. Images never go to other users' browsers: lists say on file yes / no;
// the image itself only to that person or a Director. Uploads: PNG / JPEG only (checked by their bytes, not the name),
// <= 1 MB, 16..8000 px a side, <= 25 megapixels; the old system-made file is binned on replace (seed files are left in the folder).
// officeSigSeed (editor, run once, safe to repeat): the 4 director signatures + the MOU stamp.
var OSG_FOLDER_ = '1QywJPfmepRZsiE5Ay6UPrvzdFuWVyBAr';
// 18 Nov (user): STF-002 + STF-004 = the signatures of the MOU soft copy (were Signature_3 ... Jamal_Uddin.png + ..._HD_black.png)
var OSG_SEED_ = [['STF-002', '1mXoXkAwuOT78-W-2liOmqwRMSvolwy7n'], ['STF-004', '1hbcIkXI5bK-gaaHRFgQkYYFd2fEzRGIf'],
  ['STF-005', '12UKYwC05dagdVlkFsE-qK34gVO2RtTFo'], ['STF-006', '1w7Qr_8zJ6TCWJ7RjpexSAMFdlLana7PP']];
var OSG_STAMP_SEED_ = '1-UaQigrHwvVFfn3SFv8MOGiDJlkJpYns';
var OSG_MAX_ = 1048576, OSG_PER_HOUR_ = 20;
var OSG_COMM_ = { Quote: 1, PI: 1, Invoice: 1, Note: 1, PO: 1 };
var OSG_LINE_ = 'Computer-generated document — no signature required.'; // Batch 1 (user 28 Nov 23:17): every document
var OSG_HEAD_ = 'For and on behalf of Core Access Engineering Ltd.', OSG_SIGN_ = false;
var OSG_DRV_ = null, OSG_PICK_ = null, OSG_NOIMG_ = false, OSG_IMGUSED_ = false, OSG_FELL_ = false; // tests set OSG_DRV_; OSG_PICK_ = signer picked for the PDF being made (StaffID)
function oSgDrv_() {
  return OSG_DRV_ || {
    file: function (id) { try { var f = DriveApp.getFileById(id); return f.isTrashed() ? null : f; } catch (e) { return null; } },
    info: function (id) { var f = this.file(id); return f ? { size: f.getSize(), mime: f.getMimeType(), name: f.getName() } : null; },
    blob: function (id) { var f = this.file(id); return f ? f.getBlob() : null; },
    b64: function (id) { var f = this.file(id); return f && f.getSize() <= 1.5 * OSG_MAX_ ? Utilities.base64Encode(f.getBlob().getBytes()) : null; },
    thumb: function (id) { var f = this.file(id); if (!f) return null; try { var b = f.getThumbnail(); return b && b.getBytes().length ? b : null; } catch (e) { return null; } }, // B2: Drive's small preview (~220 px)
    add: function (name, mime, bytes) {
      return DriveApp.getFolderById(OSG_FOLDER_).createFile(Utilities.newBlob(bytes.map(function (x) { return x << 24 >> 24; }), mime, name)).getId();
    },
    bin: function (id) { try { DriveApp.getFileById(id).setTrashed(true); return true; } catch (e) { return false; } },
    decodes: function (bytes, mime) { // CR5: Apps Script converts the picture (a full decode); a broken one throws
      try { var o = Utilities.newBlob(bytes.map(function (x) { return x << 24 >> 24; }), mime, 'check').getAs(mime === 'image/png' ? 'image/jpeg' : 'image/png'); return !!o && o.getBytes().length > 0; }
      catch (e) { return false; }
    }
  };
}
var OSG_B64_ = (function () { var m = {}, a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'; for (var i = 0; i < 64; i++) m[a.charAt(i)] = i; return m; })();
// base64 text -> bytes 0..255, or null. Strict: only the base64 alphabet, padding at the end, length a multiple of 4.
function oB64Dec_(s) {
  if (typeof s !== 'string' || s.length % 4 || s.length > Math.ceil(OSG_MAX_ / 3) * 4 + 4 || !/^[A-Za-z0-9+\/]*={0,2}$/.test(s)) return null;
  var out = [], pad = s.charAt(s.length - 1) === '=' ? (s.charAt(s.length - 2) === '=' ? 2 : 1) : 0;
  for (var i = 0; i < s.length; i += 4) {
    var n = (OSG_B64_[s.charAt(i)] << 18) | (OSG_B64_[s.charAt(i + 1)] << 12) | ((OSG_B64_[s.charAt(i + 2)] || 0) << 6) | (OSG_B64_[s.charAt(i + 3)] || 0);
    out.push(n >>> 16 & 255, n >>> 8 & 255, n & 255);
  }
  if (pad) out.length -= pad;
  return out;
}
// bytes -> {mime, w, h} or throws BADIMG|<why>. PNG: signature, IHDR first, IEND last. JPEG: SOI, a frame header (SOF), EOI.
function oSgImg_(b) {
  var bad = function (w) { oFail_('BADIMG|' + w); };
  if (!b || !b.length) bad('type');
  if (b.length > OSG_MAX_) bad('size');
  var u32 = function (i) { return ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0; }, w, h, mime;
  var png = [137, 80, 78, 71, 13, 10, 26, 10];
  if (png.every(function (x, i) { return b[i] === x; })) {
    if (b.length < 45 || String.fromCharCode(b[12], b[13], b[14], b[15]) !== 'IHDR' || u32(8) !== 13) bad('broken');
    var p = 8, idat = false, ty = '';
    while (p + 12 <= b.length) { // walk the chunks: each length must fit, IDAT present, IEND exactly at the end
      var n = u32(p); ty = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
      if (n > b.length - p - 12) bad('broken');
      if (ty === 'IDAT') idat = idat || n > 0;
      p += 12 + n;
      if (ty === 'IEND') break;
    }
    if (ty !== 'IEND' || p !== b.length || !idat) bad('broken');
    w = u32(16); h = u32(20); mime = 'image/png';
  } else if (b[0] === 255 && b[1] === 216 && b[2] === 255) {
    var end = b.length; while (end > 2 && b[end - 1] === 0) end--;
    if (end < 4 || b[end - 2] !== 255 || b[end - 1] !== 217) bad('broken');
    var i = 2, sos = false;
    while (i + 9 < end) {
      if (b[i] !== 255) bad('broken');
      var mk = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
      if (mk === 255) { i++; continue; }
      if (len < 2) bad('broken');
      if (i + 2 + len > end) bad('broken');
      if ((mk === 192 || mk === 193 || mk === 194) && !w) { if (len < 11) bad('broken'); h = (b[i + 5] << 8) | b[i + 6]; w = (b[i + 7] << 8) | b[i + 8]; }
      else if (mk >= 195 && mk <= 207 && mk !== 196 && mk !== 200 && mk !== 204) bad('type'); // lossless / arithmetic JPEG: not for Docs
      if (mk === 218) { sos = true; break; } // scan data starts
      i += 2 + len;
    }
    if (!w || !h || !sos) bad('broken');
    mime = 'image/jpeg';
  } else bad('type');
  if (w < 16 || h < 16 || w > 8000 || h > 8000 || w * h > 25e6) bad('pixels'); // Google Docs takes images up to 25 megapixels
  return { mime: mime, w: w, h: h };
}
function oSgStaff_(db, id) {
  id = typeof id === 'string' ? id.trim() : '';
  if (!id || id.length > 40) return null;
  return db.rows('Staff').filter(function (s) { return oUncell_(s.StaffID).trim() === id; })[0] || null;
}
function oSgActive_(s) { return !!s && (!oHas_(s, 'Status') || blank(s.Status) || /^active$/i.test(String(s.Status).trim())); }
function oSgRec_(env, key) { var r = env.get(key); return r && typeof r.f === 'string' && /^[\w-]{10,80}$/.test(r.f) ? r : null; }
// Who may see / change the signature of this Staff record: the login linked to it, or a Director.
function oSgMay_(L, staffId) { return oIsDir_(oAcc_(L)) || (!!L.staff && String(L.staff) === staffId); }
function oSgSlow_(env, email, read) { // writes 20 an hour, reads 120 an hour per login (cache count: may be a little loose under parallel calls)
  var k = (read ? 'OSG_R:' : 'OSG_N:') + email, c = env.cget(k) || { n: 0 }, n = (+c.n || 0) + 1;
  env.cput(k, { n: n }, 3600);
  if (n > (read ? 6 * OSG_PER_HOUR_ : OSG_PER_HOUR_)) oFail_('SLOW');
}
function oSgView_(env, staffId, row, withImg) {
  var r = oSgRec_(env, 'OSG:' + staffId), d = oSgDrv_(), i = r ? d.info(r.f) : null, o = { staff: staffId, name: row ? oUncell_(row.Name) : '', title: row ? oUncell_(row.Role) : '',
    on: !!i, at: r && i ? +r.at || 0 : 0, by: r && i ? String(r.by || '') : '', bytes: i ? i.size : 0, img: '' };
  if (withImg && i && /^image\/(png|jpeg)$/.test(i.mime)) { var b = d.b64(r.f); if (b) o.img = 'data:' + i.mime + ';base64,' + b; }
  return o;
}
function officeSigGet(token, staffId) {
  var L = officeGate_(token, null), env = oEnv_(); oSgSlow_(env, L.email, true);
  var db = env.db(), row = oSgStaff_(db, staffId);
  if (!row) oFail_(oIsDir_(oAcc_(L)) ? 'NOSTAFF' : 'NOACCESS');
  if (!oSgMay_(L, oUncell_(row.StaffID).trim())) oFail_('NOACCESS');
  return oSgView_(env, oUncell_(row.StaffID).trim(), row, true);
}
// Saves one image (base64 text) as this person's signature (kind 'sig') or the company stamp (kind 'stamp', Directors only).
function oSgPut_(token, pre, kind, staffId, b64) {
  var env = oEnv_();
  oSgSlow_(env, pre.email); // every try counts, refused ones too
  if (kind === 'stamp' ? !oIsDir_(oAcc_(pre)) : (typeof staffId !== 'string' || !staffId)) oFail_(kind === 'stamp' ? 'NOACCESS' : 'NOSTAFF');
  if (kind === 'seal' && !oIsDir_(oAcc_(pre))) oFail_('NOACCESS'); // B23: a director's seal / chop = Directors only
  if (kind === 'sig' && !oIsDir_(oAcc_(pre)) && String(pre.staff || '') !== staffId.trim()) oFail_('NOACCESS'); // before any work
  var bytes = oB64Dec_(b64);
  if (!bytes) oFail_(typeof b64 === 'string' && b64.length > Math.ceil(OSG_MAX_ / 3) * 4 + 4 ? 'BADIMG|size' : 'BADIMG|type');
  var im = oSgImg_(bytes);
  if (!oSgDrv_().decodes(bytes, im.mime)) oFail_('BADIMG|broken'); // before anything is written or binned
  return env.lock(function () {
    var L = officeSession_(token), now = env.now(), db = env.db(), key, name, row = null;
    if (kind === 'stamp') { if (!oIsDir_(oAcc_(L))) oFail_('NOACCESS'); key = 'OSG_STAMP'; name = 'CoreAccess_Company_Stamp_' + now; }
    else {
      row = oSgStaff_(db, staffId);
      if (!row) oFail_(oIsDir_(oAcc_(L)) ? 'NOSTAFF' : 'NOACCESS');
      staffId = oUncell_(row.StaffID).trim();
      if (!oSgMay_(L, staffId)) oFail_('NOACCESS');
      if (kind === 'seal' && !oIsDir_(oAcc_(L))) oFail_('NOACCESS');
      key = (kind === 'seal' ? 'OSG_SEAL:' : 'OSG:') + staffId; name = (kind === 'seal' ? 'Seal_' : 'Signature_') + staffId.replace(/[^\w-]/g, '') + '_' + now;
    }
    var d = oSgDrv_(), old = oSgRec_(env, key), id = d.add(name + (im.mime === 'image/png' ? '.png' : '.jpg'), im.mime, bytes);
    env.put(key, { f: id, by: L.email, at: now, n: bytes.length, m: im.mime, w: im.w, h: im.h, sys: 1 });
    if (old && old.sys === 1 && old.f !== id) d.bin(old.f); // seed files (user's own masters) stay in the folder
    try { log_(db, kind === 'stamp' ? 'Company stamp' : kind === 'seal' ? 'Director seal' : 'Signature', kind === 'stamp' ? '' : staffId, 'saved by ' + L.email + ' (' + bytes.length + ' bytes)'); } catch (e) { /* log only */ }
    return kind === 'stamp' ? oSgStampView_(env, false) : kind === 'seal' ? oB23SealView_(env, staffId, row, false) : oSgView_(env, staffId, row, false);
  });
}
function officeSigSave(token, staffId, b64) { var L = officeGate_(token, null); return oSgPut_(token, L, 'sig', staffId, b64); }
function officeStampSave(token, b64) { var L = officeGate_(token, null); return oSgPut_(token, L, 'stamp', '', b64); }
function officeSigRemove(token, staffId) {
  var L = officeGate_(token, null), env = oEnv_();
  oSgSlow_(env, L.email);
  if (!oIsDir_(oAcc_(L)) && String(L.staff || '') !== String(staffId || '').trim()) oFail_('NOACCESS');
  return env.lock(function () {
    var L = officeSession_(token), db = env.db(), row = oSgStaff_(db, staffId);
    if (!row) oFail_(oIsDir_(oAcc_(L)) ? 'NOSTAFF' : 'NOACCESS');
    var id = oUncell_(row.StaffID).trim();
    if (!oSgMay_(L, id)) oFail_('NOACCESS');
    var old = oSgRec_(env, 'OSG:' + id);
    env.put('OSG:' + id, { off: 1, by: L.email, at: env.now() }); // a removed one stays removed (the seed skips it)
    if (old && old.sys === 1) oSgDrv_().bin(old.f);
    try { log_(db, 'Signature', id, 'removed by ' + L.email); } catch (e) { /* log only */ }
    return oSgView_(env, id, row, false);
  });
}
function oSgStampView_(env, withImg) {
  var r = oSgRec_(env, 'OSG_STAMP'), d = oSgDrv_(), i = r ? d.info(r.f) : null, o = { on: !!i, name: i ? String(i.name) : '', bytes: i ? i.size : 0, at: r && i ? +r.at || 0 : 0, by: r && i ? String(r.by || '') : '', img: '' };
  if (withImg && i && /^image\/(png|jpeg)$/.test(i.mime)) { var b = d.b64(r.f); if (b) o.img = 'data:' + i.mime + ';base64,' + b; }
  return o;
}
function officeStampGet(token) { var L = officeGate_(token, null), env = oEnv_(); oSgSlow_(env, L.email, true); if (!oIsDir_(oAcc_(L))) oFail_('NOACCESS'); return oSgStampView_(env, true); }
// Editor, run once (safe to repeat): records for the 4 director signatures + the company stamp (files already in Drive).
function oSgSeed_(env) {
  var d = oSgDrv_(), out = [], now = env.now();
  OSG_SEED_.forEach(function (x) {
    var cur = env.get('OSG:' + x[0]);
    if (cur) { out.push(x[0] + (cur.off ? ' removed earlier (left off)' : ' kept')); return; }
    var i = d.info(x[1]);
    if (!i) { out.push(x[0] + ' FILE MISSING'); return; }
    env.put('OSG:' + x[0], { f: x[1], by: 'seed', at: now, n: i.size, m: i.mime }); out.push(x[0] + ' added');
  });
  if (env.get('OSG_STAMP')) out.push('stamp kept');
  else { var s = d.info(OSG_STAMP_SEED_); if (s) { env.put('OSG_STAMP', { f: OSG_STAMP_SEED_, by: 'seed', at: now, n: s.size, m: s.mime }); out.push('stamp added'); } else out.push('stamp FILE MISSING'); }
  return out.join(', ');
}
function officeSigSeed() { var env = oEnv_(), r = env.lock(function () { return oSgSeed_(env); }); Logger.log('Signatures: ' + r); return r; }
// Editor only: points records the seed made at the current OSG_SEED_ files (a record a person uploaded or removed is left alone).
function oSgReseed_(env) {
  var d = oSgDrv_(), out = [], now = env.now();
  OSG_SEED_.forEach(function (x) {
    var cur = env.get('OSG:' + x[0]);
    if (cur && (cur.by !== 'seed' || cur.off || cur.f === x[1])) { out.push(x[0] + ' left'); return; }
    var i = d.info(x[1]);
    if (!i) { out.push(x[0] + ' FILE MISSING'); return; }
    env.put('OSG:' + x[0], { f: x[1], by: 'seed', at: now, n: i.size, m: i.mime }); out.push(x[0] + (cur ? ' replaced' : ' added'));
  });
  return out.join(', ');
}
function officeSigReseed() { var env = oEnv_(), r = env.lock(function () { return oSgReseed_(env); }); Logger.log('Signatures: ' + r); return r; }

// ---- PDF side. Signer {id, name, title, sig: file id or ''} resolved when the spec is made (the file id is part of the spec,
// so a new signature gives a new PDF version). Names: StaffID first, else the Staff name (case / spaces ignored), else the
// text as typed (no title, no image).
function oSgSigner_(db, who) {
  var w = oUncell_(who).trim();
  if (!w) return null;
  var st = db.rows('Staff'), k = function (v) { return oUncell_(v).trim().replace(/\s+/g, ' ').toLowerCase(); };
  var m = st.filter(function (x) { return oUncell_(x.StaffID).trim() === w; });
  if (!m.length) m = st.filter(function (x) { return k(x.Name) && k(x.Name) === k(w); });
  var s = m[0];
  if (!s) return { id: '', name: w.slice(0, 80), title: '', sig: '' };
  var id = oUncell_(s.StaffID).trim(), one = m.length === 1 && st.filter(function (x) { return oUncell_(x.StaffID).trim() === id; }).length === 1;
  var r = one && oSgActive_(s) ? oSgRec_(oEnv_(), 'OSG:' + id) : null; // two rows with one id / name: name only, no image
  return { id: id, name: oUncell_(s.Name).trim(), title: oUncell_(s.Role).trim(), sig: r ? r.f : '' };
}
function oSgWho_(db, what, spec) {
  var q;
  if (what === 'Quote') { q = find(db.rows('Quotes'), 'QuoteNo', spec.id); return q ? q.PreparedBy : ''; }
  if (what === 'PI') { var p = find(db.rows('Proformas'), 'PINo', spec.id); q = p ? find(db.rows('Quotes'), 'QuoteNo', p.QuoteNo) : null; return q ? q.PreparedBy : ''; }
  if (what === 'Challan') { var c = find(db.rows('Challans'), 'ChallanNo', spec.id); return c ? (oUncell_(c.MadeByID).trim() || c.MadeBy) : ''; } // whoever made the challan signs it (StaffID, else the name)
  return '';
}
// CR M8 run 4: an office-made challan with no Staff ID prints the maker's name only (a Staff record with the same name never signs it)
function oSgByName_(db, what, spec, who) { if (what !== 'Challan' || !who) return false; var c = find(db.rows('Challans'), 'ChallanNo', spec.id); return !!c && !oUncell_(c.MadeByID).trim() && oUncell_(c.MadeBy).trim() === who; }
function oSgIsOurs_(b) { return !!b && b.t === 'sig' && Array.isArray(b.cols) && b.cols.length && /Core Access/.test(String(b.cols[0].head || '')); }
function oSgApply_(db, what, s) {
  if (!s || !Array.isArray(s.blocks)) return s;
  var env = oEnv_(), st = oSgRec_(env, 'OSG_STAMP'), comm = oHas_(OSG_COMM_, what), pick = typeof OSG_PICK_ === 'string' ? OSG_PICK_ : '';
  var who = comm || what === 'Challan' ? (oUncell_(oSgWho_(db, what, s)).trim() || pick) : pick;
  var sg = { t: 'osign', head: OSG_HEAD_, s: oSgByName_(db, what, s, who) ? { id: '', name: who.slice(0, 80), title: '', sig: '' } : oSgSigner_(db, who), role: comm ? (who ? 'Prepared by' : '') : (what === 'Challan' ? 'Issued by' : ''), stamp: st ? st.f : '' };
  var i = -1; s.blocks.forEach(function (b, j) { if (i < 0 && oSgIsOurs_(b)) i = j; });
  if (i >= 0 && what === 'Challan' && /^Received by/.test(String(s.blocks[i].cols[0].head))) sg.role = 'Received by'; // D1: return / rent-in receipt
  if (i >= 0) { // Batch 1 (user 28 Nov 23:17): computer-generated, no signature required -> our sign / stamp / name block goes; the other side's boxes stay
    var rest = s.blocks[i].cols.slice(1);
    s.blocks.splice.apply(s.blocks, [i, 1].concat(rest.length ? [{ t: 'sig', cols: rest }] : []));
  }
  if (OSG_SIGN_) s.blocks.splice(i >= 0 ? i : s.blocks.length, 0, sg); // off: kept for a later change of mind
  var es = OB23_ON_; // B23: an e-stamped copy (asked for in the office app) — one block at the very end, clear of the other side's boxes
  if (es && es.what === what) {
    s.blocks.push({ t: 'osign', head: OSG_HEAD_, headIn: true, s: es.s, role: '', date: es.d, stamp: es.seal });
    s.blocks.push({ t: 'p', text: 'E-stamped copy — signed electronically by ' + es.s.name + (es.s.title ? ', ' + es.s.title : '') + ', on ' + es.d + '.', size: 7.5, italic: true, color: 'grey', before: 6, after: 0 });
    if (typeof s.file === 'string') s.file = s.file + ' (e-stamp ' + es.tag + ')';
    return s;
  }
  s.blocks.push({ t: 'p', text: OSG_LINE_, size: 7.5, italic: true, color: 'grey', before: 6, after: 0 });
  return s;
}
function oSgWrap_(what, f) {
  if (typeof f !== 'function' || f.officeSg_) return f;
  var w = function (db) { var s = f.apply(this, arguments); try { return oSgApply_(db, what, s); } catch (e) { return s; } };
  w.officeSg_ = f; w.officeCtl_ = f.officeCtl_ || f; // a later layer must wrap the current entry, not .officeCtl_ (that drops D2)
  return w;
}
if (typeof PDF_SPECS === 'object' && PDF_SPECS) Object.keys(PDF_SPECS).forEach(function (k) { PDF_SPECS[k] = oSgWrap_(k, PDF_SPECS[k]); });
// One image into a paragraph, scaled to fit w x h points (ratio kept). Any error: no image (the PDF is still made).
function oSgImgInto_(p, fileId, w, h) {
  if (!fileId || OSG_NOIMG_) return false;
  OSG_IMGUSED_ = true;
  try {
    var bl = oSgDrv_().blob(fileId); if (!bl) return false;
    var im = p.appendInlineImage(bl), iw = im.getWidth(), ih = im.getHeight(), k = Math.min(w / iw, h / ih, 1);
    var fw = Math.max(1, Math.round(iw * k)); im.setWidth(fw).setHeight(Math.max(1, Math.round(ih * k)));
    return fw; // width in pt (truthy)
  } catch (e) { return false; }
}
function oSgImgAt_(p, fileId, w, h) { // B2: a small photo put at the start of paragraph p (a quote line's cell), the text after it
  if (!fileId || OSG_NOIMG_) return false;
  OSG_IMGUSED_ = true;
  try {
    var d = oSgDrv_(), bl = String(fileId).indexOf('b9:') === 0 ? oB9Blob_(fileId) : (d.thumb && d.thumb(fileId)) || d.blob(fileId); if (!bl) return false; // B9: an embedded type picture
    var im = p.insertInlineImage(0, bl), iw = im.getWidth(), ih = im.getHeight(), k = Math.min(w / iw, h / ih, 1);
    im.setWidth(Math.max(1, Math.round(iw * k))).setHeight(Math.max(1, Math.round(ih * k)));
    p.insertText(1, '  ');
    return true;
  } catch (e) { return false; }
}
function oSgTileAt_(cell, fileId, w, h) { // B21 (user 30 Nov): a quote line's item photo in a white tile (thin black border, padding) above the line's text; false = not done (inline photo then)
  if (!fileId || OSG_NOIMG_ || !cell || typeof cell.insertTable !== 'function') return false;
  var bl = null, t = null;
  try { var d = oSgDrv_(); bl = (d.thumb && d.thumb(fileId)) || d.blob(fileId); } catch (e) { bl = null; }
  if (!bl) return false;
  OSG_IMGUSED_ = true;
  try {
    t = cell.insertTable(0, [['']]); t.setBorderWidth(0.5); t.setBorderColor('#000000'); t.setColumnWidth(0, w + 8);
    var c = t.getCell(0, 0); c.setBackgroundColor('#FFFFFF'); c.setPaddingTop(3); c.setPaddingBottom(3); c.setPaddingLeft(4); c.setPaddingRight(4);
    var p = c.getChild(0).asParagraph(); p.setSpacingBefore(0); p.setSpacingAfter(0); p.setLineSpacing(1); p.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    var im = p.insertInlineImage(0, bl), iw = im.getWidth(), ih = im.getHeight(), k = Math.min(w / iw, h / ih, 1);
    im.setWidth(Math.max(1, Math.round(iw * k))).setHeight(Math.max(1, Math.round(ih * k)));
    return true;
  } catch (e) { try { if (t) t.removeFromParent(); } catch (x) { /* left as it is */ } return false; }
}
// B23b (user 1 Dec 21:45 "the whole sign block should stay in the same page, not split"): a table row runs across a page
// at a line break (live: the heading stayed at the foot of page 1); DocumentApp has no "keep together" and the Docs API is
// off in this project. A row whose other cell holds ONE picture as tall as the block has no line break to split at, so Docs
// moves the whole row to the next page (seen live on the B23 two-column block). Cell 2 = a 1 pt wide transparent PNG.
// Cell 1: heading, signature + 5 spaces of 20 pt Arial (= 1 cm) + seal / stamp on the line, then name, designation, date.
var OSG_GAP_PNG_ = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP4//8/AwAI/AL+eMSysAAAAABJRU5ErkJggg==';
function oSgBlockKeep_(body, b, s) {
  var tb = body.appendTable([['', '']]); tb.setBorderWidth(0); tb.setColumnWidth(0, 270); tb.setColumnWidth(1, 6);
  var c0 = tb.getCell(0, 0), c1 = tb.getCell(0, 1);
  [c0, c1].forEach(function (c) { c.setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(0).setPaddingRight(0); c.setVerticalAlignment(DocumentApp.VerticalAlignment.TOP); });
  var hd = b.head || OSG_HEAD_, p0 = c0.getChild(0).asParagraph(); p0.appendText(hd); styleP_(p0, hd, { size: 9, bold: true, color: 'teal', before: 6, after: 2 });
  var p1 = c0.appendParagraph(''), sw = oSgImgInto_(p1, s && s.sig, 150, 46), tw = 0, th = 0;
  styleP_(p1, '', { before: sw ? 4 : 40, after: 0, line: 1 });
  if (b.stamp && !OSG_NOIMG_) { var tx = p1.appendText(new Array((sw ? 5 : 32) + 1).join(' ')); tx.setFontFamily('Arial'); tx.setFontSize(20); tw = oSgImgInto_(p1, b.stamp, 76, 76); th = tw ? 76 : 0; }
  var lw = Math.max(150, (sw || 150) + (tw ? 28 + tw : 0)), ln = new Array(Math.round(lw / 5) + 1).join('_');
  styleP_(c0.appendParagraph(ln), ln, { size: 9, color: 'grey', after: 1 });
  var nm = s && s.name ? s.name : 'Name: ______________________'; styleP_(c0.appendParagraph(nm), nm, { size: 9.5, bold: !!(s && s.name), after: 0 });
  var t = s ? [s.title, b.role].filter(function (x) { return !!x; }).join(' · ') : '', tl = t || (s && s.name ? '' : 'Designation: ________________');
  if (tl) styleP_(c0.appendParagraph(tl), tl, { size: 8.5, color: 'grey', after: 0 });
  if (b.date) styleP_(c0.appendParagraph('Date: ' + b.date), 'Date: ' + b.date, { size: 8.5, color: 'grey', after: 0 });
  var hgt = 19 + Math.max(sw ? 50 : 52, th + 4) + 12 + 13 + (tl ? 12 : 0) + (b.date ? 12 : 0); // block height in pt (heading, picture line, line, name, designation, date)
  var q = c1.getChild(0).asParagraph(); styleP_(q, '', { before: 0, after: 0, line: 1 });
  if (!OSG_NOIMG_) { try { var im = q.appendInlineImage(Utilities.newBlob(Utilities.base64Decode(OSG_GAP_PNG_), 'image/png', 'gap.png')); im.setWidth(1).setHeight(hgt); OSG_IMGUSED_ = true; } catch (e) { /* no spacer: the block may split at a page foot */ } }
  return hgt;
}
if (typeof BLOCKS_ === 'object' && BLOCKS_) BLOCKS_.osign = function (body, b) { // B23b (user 1 Dec 21:11): signature and stamp side by side on one row, ~1 cm apart, both above the line; name / designation / date under the line
  var s = b.s || null;
  if (b.headIn) return oSgBlockKeep_(body, b, s); // B23 e-stamp: no table, kept on one page
  if (!b.headIn) para_(body, b.head || OSG_HEAD_, { size: 9, bold: true, color: 'teal', before: 6, after: 0 });
  var tb = body.appendTable([['']]); tb.setBorderWidth(0); tb.setColumnWidth(0, 270); // one cell: the block stays together
  var c0 = tb.getCell(0, 0); c0.setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(0).setPaddingRight(4); c0.setVerticalAlignment(DocumentApp.VerticalAlignment.BOTTOM);
  var p0 = c0.getChild(0).asParagraph(), sw = oSgImgInto_(p0, s && s.sig, 150, 46);
  var sp = function (n) { var tx = p0.appendText(new Array(n + 1).join(' ')); tx.setFontFamily('Arial'); tx.setFontSize(20); }; // a space of 20 pt Arial = 5.56 pt
  if (b.headIn) { var hd = b.head || OSG_HEAD_; styleP_(c0.insertParagraph(0, hd), hd, { size: 9, bold: true, color: 'teal', before: 6, after: 2 }); } // B23: the heading travels with the block (never left alone at a page foot)
  styleP_(p0, '', { before: sw ? 4 : 40, after: 0, line: 1 });
  var tw = 0;
  if (b.stamp && !OSG_NOIMG_) { sp(sw ? 5 : 32); tw = oSgImgInto_(p0, b.stamp, 76, 76); } // 5 spaces = 1 cm after the signature; no signature: 32 spaces = 178 pt of signing space first
  var lw = Math.max(150, (sw || 150) + (tw ? 28 + tw : 0)), ln = new Array(Math.round(lw / 5) + 1).join('_'); // the line runs under signature + stamp (underscore = 5 pt at 9 pt Arial)
  styleP_(c0.appendParagraph(ln), ln, { size: 9, color: 'grey', after: 1 });
  styleP_(c0.appendParagraph(s && s.name ? s.name : 'Name: ______________________'), s && s.name ? s.name : 'Name: ______________________', { size: 9.5, bold: !!(s && s.name), after: 0 });
  var t = s ? [s.title, b.role].filter(function (x) { return !!x; }).join(' · ') : '', tl = t || (s && s.name ? '' : 'Designation: ________________');
  if (tl) styleP_(c0.appendParagraph(tl), tl, { size: 8.5, color: 'grey', after: 0 });
  if (b.date) styleP_(c0.appendParagraph('Date: ' + b.date), 'Date: ' + b.date, { size: 8.5, color: 'grey', after: 0 }); // B23
};
// makePdf: o.signer (StaffID) = the name picked by whoever makes the PDF (optional documents, or commercial ones without
// PreparedBy). Panel "Make a PDF" passes it; the Docs list gets the signer names (_signers).
if (typeof makePdf === 'function' && !makePdf.officeSg_) {
  var OSG_makePdf0_ = makePdf;
  makePdf = function (db, what, no, o) {
    var k = OSG_PICK_, me = this, a = arguments; if (o && oHas_(o, 'signer')) OSG_PICK_ = typeof o.signer === 'string' && o.signer.length <= 40 ? o.signer : null;
    try {
      try { return OSG_makePdf0_.apply(me, a); }
      catch (e) { // an image Docs accepted but the PDF export refused must never stop PDFs: once more without images
        if (OSG_NOIMG_ || !OSG_IMGUSED_) throw e;
        OSG_NOIMG_ = true; try { Logger.log('PDF made again without signature / stamp images: ' + e.message); } catch (x) { /* no log */ }
        try { var r2 = OSG_makePdf0_.apply(me, a); OSG_FELL_ = true; return r2; } finally { OSG_NOIMG_ = false; } // OSG_FELL_: made without images
      }
    } finally { OSG_PICK_ = k; OSG_IMGUSED_ = false; }
  };
  makePdf.officeSg_ = OSG_makePdf0_; makePdf.officePdf_ = OSG_makePdf0_.officePdf_;
}
function oSgSigners_(db) {
  return db.rows('Staff').filter(function (s) { return !blank(s.StaffID) && !blank(s.Name) && oSgActive_(s); })
    .map(function (s) { var id = oUncell_(s.StaffID).trim(); return [id, oUncell_(s.Name).trim() + (oSgRec_(oEnv_(), 'OSG:' + id) ? '' : ' (no signature on file)')]; });
}
if (typeof uiGetDb_ === 'function') {
  var OSG_uiGet0_ = uiGetDb_;
  uiGetDb_ = function (db, kind, a) { var r = OSG_uiGet0_.apply(this, arguments); if (kind === 'docs' && r && typeof r === 'object') { try { r._signers = oSgSigners_(db); } catch (e) { r._signers = []; } } return r; };
}
// The panel's PDF action (QF5 sends quotes through its own PDF step) runs with the picked signer.
if (typeof UI_ACTIONS_ === 'object' && UI_ACTIONS_ && typeof UI_ACTIONS_.pdf === 'function' && !UI_ACTIONS_.pdf.officeSg_) {
  var OSG_uiPdf0_ = UI_ACTIONS_.pdf;
  UI_ACTIONS_.pdf = function (db, a) {
    var k = OSG_PICK_, g = a && typeof a.signer === 'string' && a.signer.length <= 40 ? a.signer : null;
    OSG_PICK_ = g; try { return OSG_uiPdf0_.apply(this, arguments); } finally { OSG_PICK_ = k; }
  };
  UI_ACTIONS_.pdf.officeSg_ = OSG_uiPdf0_;
}
// Editor: live look at the sign block without touching a real record: TEST quote (preparer STF-002) + TEST challan (picked
// STF-004) from the self-test data, real Settings / Staff / signatures / stamp, saved in PDF > _Samples (test folder).
function officeSigPdfCheck() {
  var sdb = oEnv_().db(), db = pdfTestDb_(), out = [], smp = pdfSampleList_(db); // sample challans made before the quote is renamed
  db.t.Settings = sdb.rows('Settings').map(function (r) { return Object.assign({}, r); });
  db.t.Staff = sdb.rows('Staff').map(function (r) { return Object.assign({}, r); });
  var q = find(db.rows('Quotes'), 'QuoteNo', 'CAE/Q/2026/001'), c = find(db.rows('Customers'), 'CustID', q.CustID);
  c.Name = 'TEST – signature check'; q.QuoteNo = 'CAE/Q/2026/T02'; q.PreparedBy = 'STF-002';
  db.rows('QuoteLines').forEach(function (l) { if (l.QuoteNo === 'CAE/Q/2026/001') l.QuoteNo = 'CAE/Q/2026/T02'; });
  var ch = { ChallanNo: smp.filter(function (x) { return x[0] === 'Challan'; })[0][1] }, folder = subFolder_(subFolder_(opsFolder_(sdb), 'PDF'), '_Samples');
  [['Quote', 'CAE/Q/2026/T02', {}], ['Challan', ch.ChallanNo, { signer: 'STF-004' }]].forEach(function (x) {
    var r = makePdf(db, x[0], x[1], Object.assign({ folder: folder, noLink: true, noLog: true }, x[2])); out.push('TEST ' + x[0] + ': ' + r.url);
  });
  Logger.log(out.join('\n'));
  return out;
}

// Editor only (CR5 live check): the real decode check takes a good 16 x 16 PNG and refuses one whose IDAT holds no image.
// Expected log: "good PNG decodes: true · broken PNG decodes: false". Nothing is written.
function officeSigImgCheck() {
  var g = oB64Dec_('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAGElEQVR42mNgYGD4TyEeNWDUgFEDhocBAJvM/wFK6ATsAAAAAElFTkSuQmCC');
  var b = oB64Dec_('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAklEQVR4AewaftIAAAAASUVORK5CYII=');
  var d = oSgDrv_(), out = 'good PNG decodes: ' + d.decodes(g, oSgImg_(g).mime) + ' · broken PNG decodes: ' + d.decodes(b, oSgImg_(b).mime);
  Logger.log(out); return out;
}

// ----------------------------------------------------------------- W4c (18 Nov): fewer sheet calls (speed)
// Measured 18 Nov (Executions, Version 13): officeQuoteSave 44 s (with PDF), officeQuoteForm 11 s, officeQuoteGet 8 s,
// officeQuoteList 6 s; every Spreadsheet call costs ~0.17 s from the web app, so the number of calls is the time.
// SheetDb (Code.gs) read a tab with 8 calls (sheet twice, last column, header row, last row, data) and insert read the
// whole tab first (Log, Sequences ...). Here, same results with fewer calls:
//   - one Sheet handle per tab and SheetDb (getSheetByName once);
//   - rows: headers + rows in one getDataRange().getValues() when neither is cached yet (same width / rows as before:
//     getLastColumn x getLastRow); headers() alone stays the old header-row read (appSweep reads headers before its
//     lock: rows must still be read inside the lock);
//   - insert into the Log tab (add-only, never read back to rewrite a row) does not read the whole tab first. Every
//     other tab keeps the old insert (the new rows stay in memory as written: '= text marks kept for a row rewrite).
// Nothing else changes: same values, same row numbers (_r), same writes. (Review 18 Nov: 2 High + 1 Medium fixed.)
var OW4C_NOREAD_ = { Log: 1 };
var OW4C_ON_ = true;
if (typeof SheetDb === 'function' && SheetDb.prototype && !SheetDb.prototype.ow4c_) {
  (function (P) {
    var sheet0 = P.sheet, hasTab0 = P.hasTab, headers0 = P.headers, rows0 = P.rows, insert0 = P.insert;
    var fill = function (db, t) { // one read: header row + data rows
      var v = b24Fill_(db, t, function () { return db.sheet(t).getDataRange().getValues(); }); // B24: from the read cache when the tab did not change
      if (!v.length || v[0].every(blank)) return false; // a blank tab: the old path (it throws as before)
      var h = db.hc[t] || v[0].map(String), out = [];
      if (!db.hc[t]) db.hc[t] = h;
      for (var i = 1; i < v.length; i++) {
        var r = v[i]; if (r.every(blank)) continue;
        var o = { _r: i + 1 }; h.forEach(function (k, j) { o[k] = j < r.length ? r[j] : ''; }); out.push(o);
      }
      db.c[t] = out; return true;
    };
    P.sheet = function (t) {
      if (!OW4C_ON_) return sheet0.call(this, t);
      var m = this.sc_ || (this.sc_ = {});
      if (!m[t]) { var s = this.ss.getSheetByName(t); if (!s) throw new Error('Missing tab ' + t); m[t] = s; }
      return m[t];
    };
    P.hasTab = function (t) {
      if (!OW4C_ON_) return hasTab0.call(this, t);
      var m = this.sc_ || (this.sc_ = {}); if (m[t]) return true;
      var s = this.ss.getSheetByName(t); if (s) m[t] = s; return !!s;
    };
    P.headers = headers0; // header row only (uses the cached Sheet handle)
    P.rows = function (t) {
      if (!OW4C_ON_ || this.c[t] || !fill(this, t)) return rows0.call(this, t);
      return this.c[t];
    };
    P.insert = function (t, objs) {
      if (OW4C_ON_ && OW4C_NOREAD_[t] && !Object.keys(CALC[t] || {}).length) { // CR run 13: Log = one atomic appendRow per row (no getLastRow + setValues)
        var ar = Array.isArray(objs) ? objs : [objs]; if (!ar.length) return objs;
        var sa = this.sheet(t), ha = this.hc[t] || headers0.call(this, t), ca = this.c[t];
        ar.forEach(function (o) { sa.appendRow(ha.map(function (k) { return cellVal_(o[k]); })); if (ca) ca.push(o); }); // read already: in memory as written
        return objs;
      }
      if (!OW4C_ON_ || this.c[t] || !OW4C_NOREAD_[t]) return insert0.call(this, t, objs);
      var arr = Array.isArray(objs) ? objs : [objs];
      if (!arr.length) return objs;
      var s = this.sheet(t), h = this.hc[t] || headers0.call(this, t), calc = CALC[t] || {}, self = this; // header row only
      var start = Math.max(s.getLastRow(), 1) + 1;
      var vals = arr.map(function (o, i) {
        o._r = start + i;
        return h.map(function (k) { return calc[k] ? resolveF(self, t, calc[k], o._r) : cellVal_(o[k]); });
      });
      s.getRange(start, 1, arr.length, h.length).setValues(vals);
      return objs;
    };
    P.ow4c_ = true;
  })(SheetDb.prototype);
}

// ----------------------------------------------------------------- W4d (19 Nov): one combined read (speed)
// Measured 19 Nov (editor probes, Executions): the time is the FIRST read of each tab, 0.26-0.70 s whatever its size; one
// Sheets API values:batchGet of 13 tabs = 0.6 s with the same values (5 019 cells checked). So a SheetDb made by the office
// env (env.db) reads the quote tabs below in one batch, at its first read of one of them. Same results as the tab reads:
//   - lazy: the batch runs where the old first read ran (inside the lock when that read was inside the lock);
//   - a tab comes from the batch only while nothing was written and no lock taken / let go since the batch: a sheet handle
//     used outside a read (insert, update, formulas, formats, direct writes) ends batching for that SheetDb (its later first
//     reads are tab reads, as before) and drops the batch of every other SheetDb (their next first read batches again, at
//     most OW4D_MAX_ times); a lock taken or let go since the batch drops it too;
//   - values as getDataRange().getValues() (W4c fill): UNFORMATTED_VALUE; date / time cells come as serial numbers and are
//     told apart by a second request (FORMATTED_STRING: those cells are text there) sent at the same time; missing trailing
//     cells = ''; header width = the widest row; _r = sheet row; blank rows skipped; a blank tab = the old read (throws);
//   - SpreadsheetApp.flush() before each batch (pending writes of this execution reach the sheet, as getValues sees them);
//   - any error (HTTP, missing tab, other shape, sheet time zone not the script's) = the old tab reads.
var OW4D_ON_ = true;
var OW4D_TABS_ = ['Customers', 'DocRegister', 'Items', 'Jobs', 'KitParts', 'Lists', 'Locations', 'Milestones', 'QuoteLines', 'QuoteTerms', 'Quotes',
  'Sequences', 'Settings', 'Sites', 'Staff', 'Terms']; // the tabs the quote calls read (traced 19 Nov: List, Get, Form, Save, Pdf, CustomerAdd, SiteAdd)
var OW4D_MAX_ = 3;      // batches per SheetDb
var OW4D_FETCH_ = null; // self-tests: function (id, tabs) -> {tz, a, b}
var OW4D_W_ = 0;        // sheet handles used outside a read in this execution (any SheetDb)
function oW4dOn_(db) { if (db && OW4D_ON_ && typeof SheetDb === 'function' && db instanceof SheetDb && SheetDb.prototype.ow4d_) { db.w4d_ = true; db.ow4e_ = true; oW4fSc_(db); } return db; } // W4e: ow4e_ = an office SheetDb (Lists from its rows)
function oW4dHttp_(id, tabs) { // 2 batchGets (serial / formatted dates) + the sheet's time zone, in parallel
  var h = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, base = 'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(id);
  var q = tabs.map(function (t) { return 'ranges=' + encodeURIComponent("'" + String(t).replace(/'/g, "''") + "'"); }).join('&');
  var u = function (dt) { return { url: base + '/values:batchGet?' + q + '&majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=' + dt, headers: h, muteHttpExceptions: true }; };
  var rs = UrlFetchApp.fetchAll([u('SERIAL_NUMBER'), u('FORMATTED_STRING'), { url: base + '?fields=properties.timeZone', headers: h, muteHttpExceptions: true }]);
  var j = rs.map(function (r) { if (r.getResponseCode() !== 200) throw new Error('batchGet HTTP ' + r.getResponseCode()); return JSON.parse(r.getContentText()); });
  return { tz: String((j[2].properties || {}).timeZone || ''), a: j[0].valueRanges, b: j[1].valueRanges };
}
function oW4dDate_(v) { // serial number -> the Date getValues gives (sheet time zone = script time zone)
  var d = new Date(Math.round((v - 25569) * 864e5)), y = d.getUTCFullYear();
  var r = new Date(y, d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds());
  if (y < 100) r.setFullYear(y);
  return r;
}
function oW4dTab_(range) { // "'Quote Terms'!A1:Z9" / "Quotes!A1:AF5" -> the tab name
  var s = String(range || ''), i = s.lastIndexOf('!'); if (i < 0) return null; s = s.slice(0, i);
  return /^'.*'$/.test(s) ? s.slice(1, -1).replace(/''/g, "'") : s;
}
function oW4dRead_(db, tabs) { // {tab: rows as getDataRange().getValues()} or null (= the old reads)
  SpreadsheetApp.flush(); // review H1: writes still held by SpreadsheetApp reach the sheet first (getValues sees them, the REST API would not)
  var R = (OW4D_FETCH_ || oW4dHttp_)(db.ss.getId(), tabs);
  if (!R || !Array.isArray(R.a) || !Array.isArray(R.b) || R.a.length !== tabs.length || R.b.length !== tabs.length) return null;
  if (!R.tz || R.tz !== Session.getScriptTimeZone()) return null;
  var out = {};
  for (var t = 0; t < tabs.length; t++) {
    if (oW4dTab_(R.a[t].range) !== tabs[t] || oW4dTab_(R.b[t].range) !== tabs[t]) return null;
    var a = R.a[t].values || [], b = R.b[t].values || [], w = 0, v = [];
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return null;
    for (var i = 0; i < a.length; i++) {
      var x = a[i] || [], y = b[i] || [];
      if (!Array.isArray(x) || !Array.isArray(y) || x.length !== y.length) return null;
      var r = [];
      for (var k = 0; k < x.length; k++) {
        var c = x[k], e = y[k];
        if (typeof c === 'number' && typeof e === 'string') { if (!/\d/.test(e)) return null; c = oW4dDate_(c); } // W4f (CR): a date / time text only (else a cell changed between the 2 reads); review L5: any digit (a 'Nov 2026' format keeps the batch)
        else if (c === null || c === undefined || c === '') { if (!(e === null || e === undefined || e === '')) return null; c = ''; }
        else if (typeof c !== 'number' && typeof c !== 'string' && typeof c !== 'boolean') return null;
        else if (c !== e) return null; // W4f (CR): the 2 reads differ -> the old tab reads
        r.push(c);
      }
      if (r.length > w) w = r.length;
      v.push(r);
    }
    v.forEach(function (r) { while (r.length < w) r.push(''); });
    if (v.length && !v[0].every(blank)) out[tabs[t]] = v; // a blank tab: not taken (the old read throws as before)
  }
  return out;
}
if (typeof SheetDb === 'function' && SheetDb.prototype && SheetDb.prototype.ow4c_ && !SheetDb.prototype.ow4d_) {
  (function (P) {
    var sheet1 = P.sheet, hasTab1 = P.hasTab, headers1 = P.headers, rows1 = P.rows, ensureTab1 = P.ensureTab;
    var old = function (db, f, t) { db.rd_ = (db.rd_ || 0) + 1; try { return f.call(db, t); } finally { db.rd_--; } }; // a read: keeps the batch
    var live = function (db) { var p = db.pl_; if (p && (p.lk !== OLK_.g || p.w !== OW4D_W_)) p = db.pl_ = null; return p; };
    var wrote = function (db, t) { if (B24_RD_) B24_RD_[t] = 1; if (!db.rd_) { OW4D_W_++; db.w4d_ = false; db.pl_ = null; oW4fDirty_(t); b24Mark_(t); } }; // W4f: t + the tabs whose formulas read t; B24: version bumped
    var get = function (db, t) { // tab t from the batch (made now if needed), or null
      var TT = db.w4dX_ ? OW4D_TABS_.concat(db.w4dX_) : OW4D_TABS_; // r35b: a screen may add its own tabs to the one batch (AC: bills, payments ...)
      if (!OW4D_ON_ || !db.w4d_ || TT.indexOf(t) < 0) return null;
      var p = live(db);
      if (!p) {
        if ((db.nb_ || 0) >= OW4D_MAX_) return null;
        var tabs = TT.filter(function (x) { return !db.c[x]; });
        db.nb_ = (db.nb_ || 0) + 1;
        var v = null; try { v = oW4fRead_(db, tabs); } catch (e) { v = null; } // W4f: from this lock's batch, only the written tabs fetched again
        if (!v) { db.w4d_ = false; return null; } // the old tab reads for the rest of this SheetDb
        p = db.pl_ = { lk: OLK_.g, w: OW4D_W_, v: v };
      }
      return Object.prototype.hasOwnProperty.call(p.v, t) ? p.v[t] : null;
    };
    P.sheet = function (t) { if (t === 'Lists' && !this.rd_) { this.ow4eLw_ = true; OW4E_LW_++; } wrote(this, t); return sheet1.call(this, t); }; // outside a read = maybe a write (W4e: of Lists -> uiLists_ reads the sheet again)
    P.ensureTab = function (t) { if (t === 'Lists') { this.ow4eLw_ = true; OW4E_LW_++; } wrote(this, t); return ensureTab1.apply(this, arguments); };
    P.hasTab = function (t) { if (B24_RD_) B24_RD_[t] = 1; var p = OW4D_ON_ && this.w4d_ ? live(this) : null; return p && Object.prototype.hasOwnProperty.call(p.v, t) ? true : hasTab1.call(this, t); };
    P.headers = function (t) {
      if (B24_RD_) B24_RD_[t] = 1;
      if (!this.hc[t]) { var v = get(this, t); if (v) this.hc[t] = v[0].map(String); }
      return this.hc[t] || old(this, headers1, t);
    };
    P.rows = function (t) {
      if (B24_RD_) B24_RD_[t] = 1;
      if (this.c[t]) return this.c[t];
      var v = get(this, t); if (!v) return old(this, rows1, t);
      var h = this.hc[t] || v[0].map(String), out = [];
      if (!this.hc[t]) this.hc[t] = h;
      for (var i = 1; i < v.length; i++) {
        var r = v[i]; if (r.every(blank)) continue;
        var o = { _r: i + 1 }; h.forEach(function (k, j) { o[k] = j < r.length ? r[j] : ''; }); out.push(o);
      }
      this.c[t] = out; return out;
    };
    P.ow4d_ = true;
  })(SheetDb.prototype);
}

// ----------------------------------------------------------------- W4f (19 Nov): one batch per lock (speed)
// Measured 19 Nov (editor probe, 2 saves of a TEST quote): a save made 4 batches (1.8-2.2 s): each new office SheetDb (the save,
// the re-read after the panel save, the Rev / Status re-read, the view after the lock) fetched all the tabs again, because any
// write dropped every batch. Now, inside one script lock (no other script writes meanwhile), a new office SheetDb takes this
// lock's batch and only the tabs written since it was fetched are fetched again (after SpreadsheetApp.flush, as before):
// a tab counts as written when a sheet handle of it is taken outside a read (as W4d) - and with it every tab whose CALC formulas
// read it (QuoteLines -> Quotes, Milestones -> Jobs ...), so formula results are fresh too. Outside a lock, another lock, another
// spreadsheet, a failed read = the W4d batch as before. The save's view is made inside the lock (not with "Save + PDF" = d.pdf
// true: the old path). Sheet handles are shared by the office SheetDbs of one lock (W4c cached them per SheetDb).
// Rule (review L3): write through a sheet handle right after taking it (insert / update / uiPutRow_ / uiDelRows_ do); a handle
// kept while another office SheetDb reads would write a tab that is no longer marked as written.
// Also (CodeRabbit on W4c-W4e): the 2 batchGets must agree cell by cell (a number + text pair only for a date / time text),
// else the old tab reads.
var OW4F_ON_ = true;
var OW4F_S_ = null;   // this lock's batch: {id, lk, f: tabs fetched, d: tabs written since, v: {tab: values}}
var OW4F_SC_ = null;  // this lock's sheet handles: {id, lk, m}
var OW4F_DEP_ = null; // tab -> {tabs whose CALC formulas read it}
function oW4fDeps_() {
  if (OW4F_DEP_) return OW4F_DEP_;
  var m = {}, C = typeof CALC === 'object' && CALC ? CALC : {};
  Object.keys(C).forEach(function (T) { Object.keys(C[T] || {}).forEach(function (k) { String(C[T][k]).replace(/\[(\w+)\./g, function (a, X) { (m[X] = m[X] || {})[T] = 1; return a; }); }); });
  return (OW4F_DEP_ = m);
}
function oW4fDirty_(t) { // t written: t and the tabs whose formulas read it (closure) are fetched again
  var S = OW4F_S_; if (!S) return;
  var st = [String(t)], dep = oW4fDeps_(), seen = {}; // review M1: always mark the whole closure (a dependent may have been fetched again meanwhile)
  while (st.length) { var x = st.pop(); if (seen[x]) continue; seen[x] = 1; S.d[x] = 1; Object.keys(dep[x] || {}).forEach(function (y) { st.push(y); }); }
}
function oW4fId_(db) { try { var id = db && db.ss && typeof db.ss.getId === 'function' ? db.ss.getId() : ''; return id ? String(id) : ''; } catch (e) { return ''; } }
function oW4fSc_(db) { // office SheetDbs of one lock share the sheet handles
  if (!OW4F_ON_ || !(OLK_.s > 0)) return;
  var id = oW4fId_(db); if (!id) return;
  if (!OW4F_SC_ || OW4F_SC_.id !== id || OW4F_SC_.lk !== OLK_.g) OW4F_SC_ = { id: id, lk: OLK_.g, m: {} };
  db.sc_ = OW4F_SC_.m;
}
function oW4fRead_(db, tabs) { // = oW4dRead_(db, tabs); inside a lock from this lock's batch, the written tabs fetched again
  var own = Object.prototype.hasOwnProperty, id = OW4F_ON_ && OLK_.s > 0 ? oW4fId_(db) : '', S = OW4F_S_;
  if (id && S && S.id === id && S.lk === OLK_.g) {
    var need = tabs.filter(function (t) { return S.d[t] || !S.f[t]; });
    if (need.length) {
      var n = oW4dRead_(db, need); if (!n) { OW4F_S_ = null; return null; }
      need.forEach(function (t) { S.f[t] = 1; delete S.d[t]; if (own.call(n, t)) S.v[t] = n[t]; else delete S.v[t]; });
    }
    S.n = (S.n || 0) + 1;
    var out = {}; tabs.forEach(function (t) { if (own.call(S.v, t)) out[t] = S.v[t]; });
    return out;
  }
  var v = oW4dRead_(db, tabs);
  OW4F_S_ = null;
  if (v && id) { var f = {}, c = {}; tabs.forEach(function (t) { f[t] = 1; if (own.call(v, t)) c[t] = v[t]; }); OW4F_S_ = { id: id, lk: OLK_.g, f: f, d: {}, v: c, n: 0 }; }
  return v;
}

// ----------------------------------------------------------------- W4e (19 Nov): Lists from the rows (speed)
// Measured 19 Nov (editor probe, self time per function, live): uiLists_ read the Lists tab with db.sheet('Lists').getDataRange()
// = 0.4 s each time (3 times in a save) AND, as a sheet handle used outside a read, it ended the W4d batch -> every later tab was
// read one by one again (form 3.3-4.0 s, save 5.8 s inside the call). For an office SheetDb (env.db) uiLists_ now takes the Lists
// tab from db.rows / db.headers (the batch, the rows already read, or one tab read that keeps the batch). Same result: a column
// per header (last one wins for a repeated header, as before), blank cells left out, values as String. The old read stays for
// any other SheetDb, MemDb, an office SheetDb that took a sheet handle of Lists outside a read (it may have written it), any
// SheetDb after a Lists handle was taken by ANY SheetDb of this execution (OW4E_LW_, review L1), and a read that fails (a blank
// Lists tab: the old read gives the defaults, review M1).
var OW4E_LW_ = 0; // Lists sheet handles taken outside a read in this execution (any SheetDb)
if (typeof uiLists_ === 'function' && !uiLists_.ow4e_) {
  var OW4E_lists0_ = uiLists_;
  var OW4E_old_ = function (db) { // the old read; its Lists handle is a read (does not count as a write, keeps a batch)
    if (!(typeof SheetDb === 'function' && db instanceof SheetDb)) return OW4E_lists0_(db);
    db.rd_ = (db.rd_ || 0) + 1; try { return OW4E_lists0_(db); } finally { db.rd_--; }
  };
  uiLists_ = function (db) {
    if (!(OW4D_ON_ && typeof SheetDb === 'function' && db instanceof SheetDb && db.ow4e_ && !db.ow4eLw_ && db.ss && OW4E_LW_ === 0)) return OW4E_old_(db);
    var out = {};
    try {
      Object.keys(UI_LISTS_DEFAULT_).forEach(function (k) { out[k] = UI_LISTS_DEFAULT_[k].slice(); });
      if ((db.c && db.c.Lists) || db.hasTab('Lists')) { // rows already read = the tab is there (no sheet call)
        var rs = db.rows('Lists');
        db.headers('Lists').forEach(function (k) { if (out[k]) out[k] = rs.map(function (r) { return r[k]; }).filter(function (x) { return !blank(x); }).map(String); });
      }
    } catch (e) { return OW4E_old_(db); }
    out.PayMethod = out.PayMethod.filter(function (m) { return PAY_METHODS.indexOf(m) >= 0; }); // no cash, ever
    return out;
  };
  uiLists_.ow4e_ = true;
}
if (typeof uiLists_ === 'function' && !uiLists_.ow4g_) { // W4g: the dry-run shadow sees the Lists of the batch it copies
  var OW4G_lists0_ = uiLists_;
  uiLists_ = function (db) { if (db && db instanceof OW4gShadow_ && db.ow4gL_) return JSON.parse(JSON.stringify(db.ow4gL_)); return OW4G_lists0_(db); };
  uiLists_.ow4e_ = true; uiLists_.ow4g_ = true;
}

// ----------------------------------------------------------------- project-wide gate (web app = execute as me, access Anyone)
// ----------------------------------------------------------------- AC1 (28 Nov): supplier bills + payments to suppliers (no PDF, no paperwork)
// User 28 Nov: the vendor's DO / invoice come from them; Accounts records the vendor invoice for payment (invoice / DO no. optional),
// linked to our quote / job / PO; a cash payment to a supplier needs no invoice / PO (direct payment = a paid bill line made with it).
// See: AC / PR level 1+, Directors. Bill write: AC or PR level 2+. Pay: AC 2+. Cancel a payment: AC head (3) or a Director.
// officeAcList(token)                 -> {can, today, bills, pays, sups, jobs, quotes, pos, vch}
// officeBillSave(token, x)            x = {id + ev (edit) | nonce (new), sup | newSup {name, phone, addr}, inv, dono, date, due, job | quote, po, amt, vat, notes} -> {id, ev}
// officeBillCancel(token, id, ev, why) -> {id}
// officePaySave(token, x)             x = {nonce, sup | newSup, date, method, ref, bank, amt, notes, mode 'bills' (alloc [{no, amt}] | none = oldest first) | 'direct' (job | quote, po, inv, dono)} -> {id, bill}
// officePayCancel(token, id, why)     -> {id}
// Codes: NOACCESS, BUSY, BADINPUT|field, NOTFOUND, STALE, DUP|bill, BILLSTATE|status, BILLPAID|amount, BILLDIRECT|PV, OVERPAY|open, PAYSTATE|status, SLOW.
var OAC_BILL_COLS_ = ['DONo', 'QuoteNo', 'Notes', 'MadeBy', 'CancelReason', 'PayID'], OAC_PAY_COLS_ = ['MadeBy', 'CancelReason'];
var OAC_METHODS_ = ['Bank transfer', 'Cheque', 'Pay order', 'Cash'];
var OAC_TABS_ = ['Bills', 'Payments', 'Allocations', 'Suppliers', 'POs', 'Challans', 'Damage']; // r35b: read in the W4d batch with the quote tabs (measured TEST V65: list 5.7-8.1 s, pay 11.4 s)
function oAcDb_(db) { if (db && !db.w4dX_) db.w4dX_ = OAC_TABS_; return db; }
var OAC_ID_ = /^BILL-\d{5,7}$/, OAC_PV_ = /^CAE\/PV\/20\d\d\/\d{3,6}$/, OAC_NONCE_ = /^[a-z0-9]{16,40}$/, OAC_MAX_ = 1e10;
function oAcSee_(a) { return oIsDir_(a) || (a.AC || 0) >= 1 || (a.PR || 0) >= 1; }
function oAcBillCan_(a) { return oIsDir_(a) || (a.AC || 0) >= 2 || (a.PR || 0) >= 2; }
function oAcPayCan_(a) { return oIsDir_(a) || (a.AC || 0) >= 2; }
function oAcHead_(a) { return oIsDir_(a) || (a.AC || 0) >= 3; }
function oAcObj_(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
function oAcSetup_(env, db) { // new columns at the end (no dropdown copied from the column before) + Cash / Cancelled valid in the dropdowns (once)
  var ok = OAC_BILL_COLS_.every(function (c) { return db.headers('Bills').indexOf(c) >= 0; }) && OAC_PAY_COLS_.every(function (c) { return db.headers('Payments').indexOf(c) >= 0; });
  if (ok && env.get('OACSET') === 1) return;
  var add = function (t, c) { if (db.ensureColumn(t, c) && db.ss) { var s = db.sheet(t), j = db.headers(t).indexOf(c) + 1; s.getRange(2, j, Math.max(s.getMaxRows() - 1, 1), 1).clearDataValidations(); } };
  OAC_BILL_COLS_.forEach(function (c) { add('Bills', c); }); OAC_PAY_COLS_.forEach(function (c) { add('Payments', c); });
  if (db.ss && typeof ensureAllowed_ === 'function') { ensureAllowed_(db, 'Payments', 'Method', OAC_METHODS_); ensureAllowed_(db, 'Payments', 'ChequeStatus', ['NA', 'Pending', 'Cleared', 'Dishonoured', 'Cancelled']); ensureAllowed_(db, 'Bills', 'Status', ['Unpaid', 'Part paid', 'Paid', 'Cancelled']); }
  env.put('OACSET', 1);
}
function oAcPaid_(db) { var m = oStMap_(); db.rows('Allocations').forEach(function (x) { if (String(x.DocType) === 'Bill') { var k = String(x.DocNo); m[k] = r2((m[k] || 0) + num(x.Amount)); } }); return m; } // bill -> paid (net of reversals)
function oAcBillEv_(b) { return oQHash_(JSON.stringify(['SupID', 'SupplierInvNo', 'DONo', 'BillDate', 'DueDate', 'PONo', 'JobNo', 'QuoteNo', 'Amount', 'VAT', 'Notes', 'Status', 'PayID'].map(function (k) { var v = b[k]; return v instanceof Date ? v.getTime() : String(v == null ? '' : v); }))); }
function oAcBill_(db, id) { var b = typeof id === 'string' && OAC_ID_.test(id) ? find(db.rows('Bills'), 'BillID', id) : null; if (!b) oFail_('NOTFOUND'); return b; }
function oAcBillOut_(b, P) {
  var id = String(b.BillID), tot = r2(num(b.Amount) + num(b.VAT)), paid = r2(P[id] || 0);
  return { id: id, sup: String(b.SupID || ''), inv: oUncell_(b.SupplierInvNo), dono: oUncell_(b.DONo), d: oDay_(b.BillDate), due: oDay_(b.DueDate), po: oUncell_(b.PONo), job: oUncell_(b.JobNo), quote: oUncell_(b.QuoteNo),
    amt: r2(num(b.Amount)), vat: r2(num(b.VAT)), tot: tot, paid: paid, bal: String(b.Status) === 'Cancelled' ? 0 : r2(tot - paid), st: String(b.Status || 'Unpaid'), notes: oUncell_(b.Notes), pv: oUncell_(b.PayID),
    by: oUncell_(b.MadeBy), reason: oUncell_(b.CancelReason), ev: oAcBillEv_(b) };
}
function oAcOpen_(db, sup, P) { // that supplier's bills with money still owed, oldest first
  return db.rows('Bills').filter(function (b) { return String(b.SupID) === sup && OAC_ID_.test(String(b.BillID)) && String(b.Status) !== 'Cancelled'; })
    .map(function (b) { var o = oAcBillOut_(b, P); o.dn = oQDn_(b.BillDate) || 0; return o; }).filter(function (o) { return o.bal > 0.005; })
    .sort(function (x, y) { return x.dn - y.dn || (x.id < y.id ? -1 : 1); });
}
function oAcVendorKey_(s) { return oUncell_(s).toLowerCase().replace(/\s+/g, ' ').trim(); }
function oAcSupIn_(db, x) { // an active supplier, or a new vendor (made only after every check: oChVendorMake_)
  if (x.newSup != null) { var v = oChVendorIn_(x.newSup), ex = db.rows('Suppliers').filter(function (s) { return !blank(s.SupID) && oAcVendorKey_(s.Name) === oAcVendorKey_(v.Name); })[0];
    if (ex && String(ex.Status) === 'Inactive') oFail_('BADINPUT|vendor (inactive)'); return ex ? { id: String(ex.SupID) } : { nv: v }; }
  var s = typeof x.sup === 'string' && x.sup ? find(db.rows('Suppliers'), 'SupID', x.sup) : null;
  if (!s || blank(s.SupID) || String(s.Status) === 'Inactive') oFail_('BADINPUT|supplier'); return { id: String(s.SupID) };
}
function oAcLinkIn_(db, x) { // optional: a job (any, closed too: late bills) or a quote (a quote that has a job books on the job); optional our PO
  var o = { JobNo: '', QuoteNo: '', PONo: '' };
  if (typeof x.job === 'string' && x.job) { var j = find(db.rows('Jobs'), 'JobNo', x.job); if (!j || blank(j.JobNo)) oFail_('BADINPUT|job'); o.JobNo = String(j.JobNo); }
  else if (typeof x.quote === 'string' && x.quote) { var q = find(db.rows('Quotes'), 'QuoteNo', x.quote); if (!q || blank(q.QuoteNo)) oFail_('BADINPUT|quote');
    var qj = find(db.rows('Jobs'), 'QuoteNo', q.QuoteNo); if (qj) o.JobNo = String(qj.JobNo); else if (oChQOk_(q)) o.QuoteNo = String(q.QuoteNo); else oFail_('BADINPUT|quote'); }
  else if (x.job != null && x.job !== '' || x.quote != null && x.quote !== '') oFail_('BADINPUT|job');
  if (typeof x.po === 'string' && x.po) { if (!db.hasTab('POs') || !find(db.rows('POs'), 'PONo', x.po)) oFail_('BADINPUT|PO'); o.PONo = x.po; } else if (x.po != null && x.po !== '') oFail_('BADINPUT|PO');
  return o;
}
function oAcDup_(db, sup, inv, id) { // the same vendor invoice no. twice (not cancelled)
  if (!sup || !inv) return; var k = oAcVendorKey_(inv);
  db.rows('Bills').forEach(function (b) { if (String(b.SupID) === sup && String(b.BillID) !== id && String(b.Status) !== 'Cancelled' && oAcVendorKey_(b.SupplierInvNo) === k) oFail_('DUP|' + String(b.BillID)); });
}
function oAcBillLocked_(b, P) { // a bill that can no longer be edited / cancelled from here
  if (String(b.Status) === 'Cancelled') oFail_('BILLSTATE|Cancelled');
  if (!blank(b.PayID)) oFail_('BILLDIRECT|' + String(b.PayID));
  var p = r2(P[String(b.BillID)] || 0); if (p > 0.005) oFail_('BILLPAID|' + p);
}
function officeAcList(token) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oAcSee_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oAcDb_(env.db()); if (!db) oFail_('BUSY');
  var X = oChCtx_(db), P = oAcPaid_(db), seen = oStMap_(), owed = oStMap_();
  var bills = db.rows('Bills').filter(function (b) { var n = String(b.BillID); if (!OAC_ID_.test(n) || seen[n]) return false; seen[n] = 1; return true; }).map(function (b) { return oAcBillOut_(b, P); });
  bills.forEach(function (b) { if (b.bal > 0.005) owed[b.sup] = r2((owed[b.sup] || 0) + b.bal); });
  var al = oStMap_(), was = oStMap_(), dbl = oStMap_(); db.rows('Allocations').forEach(function (x) { if (String(x.DocType) !== 'Bill') return; var p = String(x.PayID), m = al[p] = al[p] || oStMap_(), k = String(x.DocNo); m[k] = r2((m[k] || 0) + num(x.Amount));
    if (num(x.Amount) > 0) { var w = was[p] = was[p] || oStMap_(); w[k] = r2((w[k] || 0) + num(x.Amount)); } }); // r35c: what a cancelled / dishonoured payment had paid (reversed since)
  db.rows('Bills').forEach(function (b) { if (!blank(b.PayID)) dbl[String(b.PayID)] = String(b.BillID); }); // r35c: the bill a direct payment made
  var ps = oStMap_(), pays = db.rows('Payments').filter(function (p) { var n = String(p.PayID); if (!OAC_PV_.test(n) || ps[n] || String(p.Direction) !== 'Out' || String(p.PartyType) !== 'Supplier') return false; ps[n] = 1; return true; })
    .map(function (p) { var m = al[String(p.PayID)] || {}; return { ev: oB33PvEv_(p), id: String(p.PayID), d: oDay_(p.PayDate), sup: String(p.PartyID || ''), method: String(p.Method || ''), ref: oUncell_(p.RefNo), bank: oUncell_(p.Bank), amt: r2(num(p.Amount)),
      st: String(p.ChequeStatus || ''), notes: oUncell_(p.Notes), by: oUncell_(p.MadeBy), reason: oUncell_(p.CancelReason), free: r2(payAvailable(db, p)),
      al: Object.keys(m).filter(function (k) { return Math.abs(m[k]) > 0.005; }).sort().map(function (k) { return { no: k, amt: m[k] }; }), dbill: dbl[String(p.PayID)] || '',
      was: payVoid_(String(p.ChequeStatus)) ? Object.keys(was[String(p.PayID)] || {}).sort().map(function (k) { return { no: k, amt: was[String(p.PayID)][k] }; }) : [] }; });
  var sups = Object.keys(X.sups).map(function (s) { var r = X.sups[s], o = { id: s, name: oUncell_(r.Name || s), phone: oUncell_(r.Phone), owed: owed[s] || 0, email: oUncell_(r.Email), addr: oUncell_(r.Address), bin: oUncell_(r.BIN), contact: oUncell_(r.ContactPerson), terms: oUncell_(r.Terms), ev: oB13SupEv_(r) }; if (String(r.Status) === 'Inactive') o.off = true; return o; }); // B13: + details, ev
  var jobs = Object.keys(X.jobs).sort().map(function (n) { var j = X.jobs[n]; return { no: n, quote: blank(j.QuoteNo) ? '' : String(j.QuoteNo), cust: X.cust(j), st: String(j.Status || '') }; });
  var qj = oStMap_(); Object.keys(X.jobs).forEach(function (n) { var q = X.jobs[n].QuoteNo; if (!blank(q)) qj[String(q)] = n; });
  var quotes = Object.keys(X.quotes).filter(function (n) { return oChQOk_(X.quotes[n]) && !qj[n]; }).sort().map(function (n) { return { no: n, cust: X.cust(X.quotes[n]) }; });
  var pos = db.hasTab('POs') ? db.rows('POs').filter(function (p) { return !blank(p.PONo) && String(p.Status) !== 'Cancelled'; }).map(function (p) { return { no: String(p.PONo), sup: String(p.SupID || '') }; }) : [];
  var vch = db.rows('Challans').filter(function (c) { return String(c.MatSource || '') === 'Vendor' && String(c.Status) === 'Posted' && !blank(c.SupID) && String(c.Kind) !== 'Sale'; }) // vendor-rental challans: rent payable to that vendor
    .map(function (c) { var j = X.jobs[String(c.JobNo)]; return { no: String(c.ChallanNo), kind: String(c.Kind), sup: String(c.SupID), job: oUncell_(c.JobNo), quote: !blank(c.QuoteNo) ? String(c.QuoteNo) : j && !blank(j.QuoteNo) ? String(j.QuoteNo) : '', d: oDay_(c.ChallanDate), sref: oUncell_(c.SupplierRef) }; });
  return { can: { bill: oAcBillCan_(a), pay: oAcPayCan_(a), head: oAcHead_(a) }, today: oDayOf_(env.now()), bills: bills, pays: pays, sups: sups, jobs: jobs, quotes: quotes, pos: pos, vch: vch, methods: OAC_METHODS_.slice() };
}
function officeBillSave(token, x) {
  officeGate_(token, null);
  return oStW_(token, oAcBillCan_, function (env, db, L) {
    x = oAcObj_(x); oAcDb_(db); oAcSetup_(env, db);
    var b = null, K = '';
    if (x.id != null && x.id !== '') { b = oAcBill_(db, x.id); if (typeof x.ev !== 'number' || x.ev !== oAcBillEv_(b)) oFail_('STALE'); oAcBillLocked_(b, oAcPaid_(db)); }
    else { if (typeof x.nonce !== 'string' || !OAC_NONCE_.test(x.nonce)) oFail_('BADINPUT|nonce'); K = 'OACB:' + x.nonce;
      var was = env.cget(K), w0 = was ? find(db.rows('Bills'), 'BillID', was) : null; if (w0) return { id: String(w0.BillID), ev: oAcBillEv_(w0), again: true }; } // a retried save of a new bill: that bill, never a second
    oQeRate_(env, L);
    var sup = oAcSupIn_(db, x), date = oCtDay_(x.date, env, 'bill date'); if (!date) oFail_('BADINPUT|bill date');
    var due = oCtDay_(x.due, env, 'due date'); if (due && oQDn_(due) < oQDn_(date)) oFail_('BADINPUT|due date');
    var inv = oQeTxt_(x.inv, 40, 'invoice no.'), dono = oQeTxt_(x.dono, 40, 'DO no.'), notes = oQeTxt_(x.notes, 200, 'note');
    var amt = oQeNum_(x.amt, 0.01, OAC_MAX_, 2, 'amount'), vat = x.vat == null || x.vat === '' ? 0 : oQeNum_(x.vat, 0, OAC_MAX_, 2, 'VAT'), lk = oAcLinkIn_(db, x);
    oAcDup_(db, sup.id, inv, b ? String(b.BillID) : '');
    if (sup.nv) sup.id = oChVendorMake_(db, sup.nv); // after every check: a refused save makes no vendor
    var row = { SupID: sup.id, SupplierInvNo: oCell_(inv), DONo: oCell_(dono), BillDate: date, DueDate: due, PONo: lk.PONo, JobNo: lk.JobNo, QuoteNo: lk.QuoteNo, Amount: amt, VAT: vat, Notes: oCell_(notes) }, id;
    if (b) { id = String(b.BillID); db.update('Bills', b, row); }
    else { id = oChFree_(db, 'Bills', 'BillID', function () { return nextId(db, 'BILL'); }); env.cput(K, id, 21600); row.BillID = id; row.Status = 'Unpaid'; row.MadeBy = oCell_(String(L.name || L.email)); db.insert('Bills', row); }
    var w = oCtLog_(db, b ? 'Bill edited' : 'Bill recorded', id, sup.id + (inv ? ' · ' + inv : '') + ' · Tk ' + r2(amt + vat)), o = { id: id, ev: oAcBillEv_(find(db.rows('Bills'), 'BillID', id)) };
    if (w) o.warn = w; return o;
  });
}
function officeBillCancel(token, id, ev, why) {
  officeGate_(token, null);
  return oStW_(token, oAcBillCan_, function (env, db, L) {
    oAcDb_(db); oAcSetup_(env, db);
    var b = oAcBill_(db, id); if (typeof ev !== 'number' || ev !== oAcBillEv_(b)) oFail_('STALE');
    oAcBillLocked_(b, oAcPaid_(db)); var r = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    db.update('Bills', b, { Status: 'Cancelled', CancelReason: oCell_(r) });
    var w = oCtLog_(db, 'Bill cancelled', String(b.BillID), r); return w ? { id: String(b.BillID), warn: w } : { id: String(b.BillID) };
  });
}
function officePaySave(token, x) {
  officeGate_(token, null);
  return oStW_(token, oAcPayCan_, function (env, db, L) {
    x = oAcObj_(x); oAcDb_(db); oAcSetup_(env, db);
    if (typeof x.nonce !== 'string' || !OAC_NONCE_.test(x.nonce)) oFail_('BADINPUT|nonce');
    var K = 'OACP:' + x.nonce, R0 = env.cget(K); if (R0) return oAcPayDo_(env, db, R0); // a retry: finish what the first try started, never a second payment
    oQeRate_(env, L);
    var mode = x.mode === 'direct' || x.mode === 'bills' ? x.mode : oFail_('BADINPUT|mode');
    var date = oCtDay_(x.date, env, 'date'); if (!date || oQDn_(date) > oQDn_(new Date(env.now()))) oFail_('BADINPUT|date');
    var method = OAC_METHODS_.indexOf(x.method) >= 0 ? x.method : oFail_('BADINPUT|method');
    var ref = oQeTxt_(x.ref, 40, 'reference no.', method === 'Cheque' || method === 'Pay order'), bank = method === 'Cash' ? '' : oQeTxt_(x.bank, 60, 'bank');
    var amt = oQeNum_(x.amt, 0.01, OAC_MAX_, 2, 'amount'), notes = oQeTxt_(x.notes, 200, 'note', mode === 'direct'), sup = oAcSupIn_(db, x), als = [], bill = null;
    if (mode === 'bills') {
      if (!sup.id) oFail_('BADINPUT|supplier'); // a new vendor has no bills yet
      var open = oAcOpen_(db, sup.id, oAcPaid_(db)), tot = r2(open.reduce(function (s, o) { return s + o.bal; }, 0));
      if (Array.isArray(x.alloc) && x.alloc.length) {
        var seen = oStMap_();
        x.alloc.forEach(function (a, i) { a = oAcObj_(a); var o = open.filter(function (b) { return b.id === a.no; })[0]; if (!o || seen[o.id]) oFail_('BADINPUT|bill ' + (i + 1)); seen[o.id] = 1;
          var v = oQeNum_(a.amt, 0.01, OAC_MAX_, 2, 'bill ' + (i + 1) + ' amount'); if (v > o.bal + 0.005) oFail_('OVERPAY|' + o.bal); als.push({ no: o.id, amt: v }); });
        if (Math.abs(r2(als.reduce(function (s, a) { return s + a.amt; }, 0)) - amt) > 0.005) oFail_('BADINPUT|amount (≠ bills ticked)');
      } else {
        if (amt > tot + 0.005) oFail_('OVERPAY|' + tot);
        var left = amt; open.forEach(function (o) { if (left <= 0.005) return; var v = r2(Math.min(left, o.bal)); als.push({ no: o.id, amt: v }); left = r2(left - v); });
      }
    } else {
      var lk = oAcLinkIn_(db, x), inv = oQeTxt_(x.inv, 40, 'invoice no.'), dono = oQeTxt_(x.dono, 40, 'DO no.');
      oAcDup_(db, sup.id, inv, '');
      bill = { SupplierInvNo: oCell_(inv), DONo: oCell_(dono), PONo: lk.PONo, JobNo: lk.JobNo, QuoteNo: lk.QuoteNo, Amount: amt, VAT: 0, Notes: oCell_(notes), Status: 'Unpaid', MadeBy: oCell_(String(L.name || L.email)) };
    }
    if (sup.nv) sup.id = oChVendorMake_(db, sup.nv); // after every check
    var dc = date, pv = oChFree_(db, 'Payments', 'PayID', function () { return nextId(db, 'PV', dc); });
    if (bill) { bill.BillID = oChFree_(db, 'Bills', 'BillID', function () { return nextId(db, 'BILL'); }); bill.SupID = sup.id; bill.PayID = pv; als = [{ no: bill.BillID, amt: amt }]; }
    var R = { day: x.date, bill: bill, als: als, pay: { PayID: pv, Direction: 'Out', PartyType: 'Supplier', PartyID: sup.id, Method: method, RefNo: oCell_(ref), Bank: oCell_(bank), Amount: amt, VDSDeducted: '', Mushak66Received: 'NA',
      ChequeStatus: method === 'Bank transfer' || method === 'Cash' ? 'NA' : 'Pending', Notes: oCell_(notes), MadeBy: oCell_(String(L.name || L.email)) } };
    env.cput(K, R, 21600); // before any row: a retry with this nonce finishes these rows (same numbers)
    return oAcPayDo_(env, db, R);
  });
}
function oAcPayDo_(env, db, R) { // write what is missing: the direct bill, the payment, its allocations (each step once)
  var d = oDayCell_(R.day), b = R.bill, pv = R.pay.PayID;
  if (b && !find(db.rows('Bills'), 'BillID', b.BillID)) { var br = {}; Object.keys(b).forEach(function (k) { br[k] = b[k]; }); br.BillDate = d; db.insert('Bills', br); }
  var p = find(db.rows('Payments'), 'PayID', pv);
  if (!p) { var pr = {}; Object.keys(R.pay).forEach(function (k) { pr[k] = R.pay[k]; }); pr.PayDate = d; db.insert('Payments', pr); p = find(db.rows('Payments'), 'PayID', pv); oCtLog_(db, 'Payment recorded', pv, 'Out · ' + pr.PartyID + ' · ' + pr.Method + ' · Tk ' + pr.Amount); }
  var o = { id: pv, bill: b ? b.BillID : '' };
  if (payVoid_(String(p.ChequeStatus)) || db.rows('Allocations').some(function (a) { return String(a.PayID) === pv; })) return o;
  try { allocatePayment(db, pv, R.als.map(function (a) { return { type: 'Bill', no: a.no, amount: a.amt }; })); }
  catch (e) { o.warn = 'ALLOC'; } // a bill paid by someone else in between: the payment stays unallocated (shown; cancel it if wrong)
  return o;
}
function officePayCancel(token, id, why) {
  officeGate_(token, null);
  return oStW_(token, oAcHead_, function (env, db, L) {
    oAcDb_(db); oAcSetup_(env, db);
    var p = typeof id === 'string' && OAC_PV_.test(id) ? find(db.rows('Payments'), 'PayID', id) : null;
    if (!p || String(p.Direction) !== 'Out' || String(p.PartyType) !== 'Supplier') oFail_('NOTFOUND');
    if (payVoid_(String(p.ChequeStatus))) oFail_('PAYSTATE|' + String(p.ChequeStatus));
    var r = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    var net = oStMap_(); db.rows('Allocations').forEach(function (a) { if (String(a.PayID) === id) { var k = a.DocType + '|' + a.DocNo; net[k] = r2((net[k] || 0) + num(a.Amount)); } });
    var rev = Object.keys(net).filter(function (k) { return net[k] > 0.005; });
    if (rev.length) { var ids = nextIds(db, 'AL', rev.length); // reversals first: a retry after a failure finds nothing left to reverse, then marks it
      db.insert('Allocations', rev.map(function (k, i) { var s = k.split('|'); return { AllocID: ids[i], PayID: id, DocType: s[0], DocNo: s[1], Amount: -net[k] }; }));
      rev.forEach(function (k) { var s = k.split('|'); refreshDoc(db, s[0], s[1]); }); }
    db.update('Payments', p, { ChequeStatus: 'Cancelled', CancelReason: oCell_(r) });
    db.rows('Bills').forEach(function (b) { if (String(b.PayID) === id && String(b.Status) !== 'Cancelled') db.update('Bills', b, { Status: 'Cancelled', CancelReason: oCell_('Payment ' + id + ' cancelled') }); }); // its direct bill goes with it
    var w = oCtLog_(db, 'Payment cancelled', id, rev.length + ' allocations reversed · ' + r); return w ? { id: id, warn: w } : { id: id };
  });
}
// ----------------------------------------------------------------- Batch 13 (29 Nov): supplier odds and ends (AC > Supplier bills & payments)
// officePayCleared(token, id)           an outgoing cheque / pay order Pending -> Cleared (AC 2+ / Director) -> {id, st}
// officeSupSave(token, x)               x = {id, ev, name, phone, email, addr, bin, contact, terms}: edit a vendor (AC / PR 2+) -> {id, ev}
// officeSupActive(token, id, ev, on)    on false = deactivate (refused while we owe it money, a PO to it is open or its rented items are still on a site); on true = active again -> {id, ev, off}
// Codes: NOACCESS, BUSY, SLOW, NOTFOUND, STALE, BADINPUT|field, PAYSTATE|status, DUPNAME|SupID, SUPOWED|amount, SUPPO|PONo or RFQNo, SUPOUT|JobNo (open job).
var OB13_SUP_ = ['Name', 'Phone', 'Email', 'Address', 'BIN', 'ContactPerson', 'Terms', 'Status'], OB13_SID_ = /^SUP-\d{3,6}$/, OB13_EM_ = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function oB13SupEv_(r) { return oQHash_(JSON.stringify(OB13_SUP_.map(function (k) { return String(r[k] == null ? '' : r[k]); }))); }
function oB13Sup_(db, id) { var s = typeof id === 'string' && OB13_SID_.test(id) && db.hasTab('Suppliers') ? find(db.rows('Suppliers'), 'SupID', id) : null; if (!s || blank(s.SupID)) oFail_('NOTFOUND'); return s; }
function oB13Put_(db, s, row) { var h = db.headers('Suppliers'), o = {}; Object.keys(row).forEach(function (k) { if (h.indexOf(k) >= 0) o[k] = row[k]; }); db.update('Suppliers', s, o); } // only columns the sheet has
function officePayCleared(token, id) {
  officeGate_(token, null);
  return oStW_(token, oAcPayCan_, function (env, db, L) {
    oAcDb_(db); oAcSetup_(env, db);
    var p = typeof id === 'string' && OAC_PV_.test(id) ? find(db.rows('Payments'), 'PayID', id) : null;
    if (!p || String(p.Direction) !== 'Out' || String(p.PartyType) !== 'Supplier') oFail_('NOTFOUND');
    if (String(p.ChequeStatus) !== 'Pending') oFail_('PAYSTATE|' + String(p.ChequeStatus || 'NA')); oQeRate_(env, L);
    chequeCleared(db, id); return { id: id, st: 'Cleared' };
  });
}
function officeSupSave(token, x) {
  officeGate_(token, null);
  return oStW_(token, oAcBillCan_, function (env, db, L) {
    x = oAcObj_(x); oAcDb_(db); var s = oB13Sup_(db, x.id); if (typeof x.ev !== 'number' || x.ev !== oB13SupEv_(s)) oFail_('STALE');
    var name = oQeTxt_(x.name, 80, 'vendor name', true), phone = oQeTxt_(x.phone, 30, 'phone'), email = oQeTxt_(x.email, 80, 'email'), addr = oQeTxt_(x.addr, 200, 'address');
    var bin = oQeTxt_(x.bin, 30, 'BIN'), contact = oQeTxt_(x.contact, 60, 'contact person'), terms = oQeTxt_(x.terms, 100, 'terms');
    if (email && !OB13_EM_.test(email)) oFail_('BADINPUT|email');
    var key = oAcVendorKey_(name); db.rows('Suppliers').forEach(function (o) { if (!blank(o.SupID) && String(o.SupID) !== String(s.SupID) && oAcVendorKey_(o.Name) === key) oFail_('DUPNAME|' + String(o.SupID)); }); // one name = one vendor (New vendor finds it by name)
    oQeRate_(env, L);
    oB13Put_(db, s, { Name: oCell_(name), Phone: oCell_(phone), Email: oCell_(email), Address: oCell_(addr), BIN: oCell_(bin), ContactPerson: oCell_(contact), Terms: oCell_(terms) });
    var n = find(db.rows('Suppliers'), 'SupID', String(s.SupID)), w = oCtLog_(db, 'Vendor edited', String(s.SupID), name), o = { id: String(s.SupID), ev: oB13SupEv_(n) }; if (w) o.warn = w; return o;
  });
}
function officeSupActive(token, id, ev, on) {
  officeGate_(token, null);
  if (on !== true && on !== false) oFail_('BADINPUT|status');
  return oStW_(token, oAcBillCan_, function (env, db, L) {
    oAcDb_(db); var s = oB13Sup_(db, id), sid = String(s.SupID); if (typeof ev !== 'number' || ev !== oB13SupEv_(s)) oFail_('STALE');
    if (on === (String(s.Status) !== 'Inactive')) return { id: sid, ev: oB13SupEv_(s), off: !on }; // already so
    if (!on) {
      var owed = r2(oAcOpen_(db, sid, oAcPaid_(db)).reduce(function (t, b) { return t + b.bal; }, 0)); if (owed > 0.005) oFail_('SUPOWED|' + owed); // an inactive vendor can't be paid from here
      var po = db.hasTab('POs') ? db.rows('POs').filter(function (p) { return String(p.SupID) === sid && ['Draft', 'Sent', 'Part received'].indexOf(String(p.Status || 'Draft')) >= 0 && !blank(p.PONo); })[0] : null; if (po) oFail_('SUPPO|' + String(po.PONo));
      var rq = db.hasTab('RFQs') ? db.rows('RFQs').filter(function (r) { return ['Draft', 'Sent'].indexOf(String(r.Status || 'Draft')) >= 0 && !blank(r.RFQNo) && oUncell_(r.Sups).split(/\s+/).indexOf(sid) >= 0; })[0] : null; if (rq) oFail_('SUPPO|' + String(rq.RFQNo)); // its award would make a PO to it
      var VA = chVendorAll_(db), JS = oStMap_(); db.rows('Jobs').forEach(function (j) { JS[String(j.JobNo)] = String(j.Status || ''); });
      var out = Object.keys(VA).sort().filter(function (n) { if (JS[n] === 'Closed' || JS[n] === 'Cancelled') return false; var m = VA[n][sid] || {}; return Object.keys(m).some(function (k) { return m[k] > 1e-9; }); })[0]; if (out) oFail_('SUPOUT|' + out); // its rented items still on a site: the return needs the vendor
    }
    oQeRate_(env, L); oB13Put_(db, s, { Status: on ? 'Active' : 'Inactive' });
    var n = find(db.rows('Suppliers'), 'SupID', sid), w = oCtLog_(db, on ? 'Vendor active again' : 'Vendor deactivated', sid, oUncell_(s.Name)), o = { id: sid, ev: oB13SupEv_(n), off: !on }; if (w) o.warn = w; return o;
  });
}
// ----------------------------------------------------------------- AC2 (28 Nov): AC > Invoices + customer receipts (money receipts, MR)
// See: AC 1+ / Director. Make / send invoices, record / allocate receipts, cheque cleared, Mushak-6.6 received: AC 2+. Cancel an invoice / a receipt, cheque dishonoured: AC 3 / Director.
// Invoices only from the engine (Code.gs): hire (billJob_, monthly in advance up to a date, final account when off-hire), stages (milestones: reach + invoice), from quote (Sale / Service).
// officeArList(token)                 -> {can, today, invs, rcs, pis, dns, custs, jobs (billable), methods}
// officeInvGet(token, no)              -> {inv, lines, al}
// officeInvMake(token, x)              x = {nonce, job, kind: hire | stage | quote, date, stages: [StageNo]} -> {nos, again?}
// officeInvSend(token, no, ev, m63)    Draft -> Sent (+ Mushak-6.3 no.); a sent invoice: the Mushak-6.3 no. only
// officeInvCancel(token, no, ev, why)  head; refused when paid, or a hire / final invoice that is not the job's latest; stage invoice -> its stages Reached again
// officeRcSave(token, x)               x = {nonce, cust, date, method, ref, bank, amt, vds, m66, notes, alloc: [{type, no, amt}] | auto: true | neither (on account)} -> {id, warn?}
// officeRcAlloc(token, id, alloc) · officeRcM66(token, id) · officeRcCheque(token, id, 'Cleared' | 'Dishonoured') · officeRcCancel(token, id, why)
// officeInvPdf(token, no) · officeRcPdf(token, id) -> {url, doc}
// Codes: NOACCESS, BUSY, SLOW, BADINPUT|field, NOTFOUND, STALE, NOTHING, BILLERR|text, INVSTATE|status, INVPAID|amount, INVLATER|invoice, OVERPAY|open, RCSTATE|status, NOPDF.
var OAR_TABS_ = ['Invoices', 'InvoiceLines', 'Payments', 'Allocations', 'Proformas', 'Notes', 'Variations', 'Challans', 'ChallanLines', 'StockMoves', 'OffHire', 'Damage'];
var OAR_INV_ = /^CAE\/INV\/20\d\d\/\d{3,6}$/, OAR_MR_ = /^CAE\/MR\/20\d\d\/\d{3,6}$/, OAR_METHODS_ = ['Bank transfer', 'Cheque', 'Pay order', 'Cash'] /* B4 (29 Nov, user): cash accepted, no limit */, OAR_INV_COLS_ = ['MadeBy', 'CancelReason'];
var OAR_DOC_ = { PI: 1, INV: 1, DN: 1 }, OAR_KINDS_ = ['hire', 'stage', 'quote', 'advance'], OAR_NONCE_ = 'Nonce'; // CR AC2 F3: the nonce kept in the row (durable; the cache only speeds it up)
var OAR_F05_ = ['CAE-AC-F05', 'Money receipt (payment received from a customer)', 'AC', 'Form', 'Accounts Head', 'Active', 'Receipt', '']; // in the register by oArSetup_ (the D1 seed list stays as it was)
ODOC_SRC_['CAE-AC-F05'] = ['Payments', 'PayID', function (r) { return String(r.Direction) === 'In'; }];
ODOC_PDF_.Receipt = 'CAE-AC-F05'; OPDF_.Receipt = ['Payments', 'PayID', 'PayDate', 'Receipts']; OSG_COMM_.Receipt = 1; if (ODOC_SYS_.indexOf('Receipt') < 0) ODOC_SYS_.push('Receipt');
function oArDb_(db) { if (db && !db.w4dX_) db.w4dX_ = OAR_TABS_; return db; }
function oArSee_(a) { return oIsDir_(a) || (a.AC || 0) >= 1; }
function oArCan_(a) { return oIsDir_(a) || (a.AC || 0) >= 2; }
function oArHead_(a) { return oIsDir_(a) || (a.AC || 0) >= 3; }
function oArSetup_(env, db) { // Invoices + MadeBy / CancelReason, Payments + PDF (AC1's columns / lists too); the receipt form in the register (once)
  oAcSetup_(env, db);
  var ok = OAR_INV_COLS_.concat([OAR_NONCE_]).every(function (c) { return db.headers('Invoices').indexOf(c) >= 0; }) && ['PDF', OAR_NONCE_].every(function (c) { return db.headers('Payments').indexOf(c) >= 0; });
  if (ok && env.get('OARSET') === 1) return;
  var add = function (t, c) { if (db.ensureColumn(t, c) && db.ss) { var s = db.sheet(t), j = db.headers(t).indexOf(c) + 1; s.getRange(2, j, Math.max(s.getMaxRows() - 1, 1), 1).clearDataValidations(); } };
  OAR_INV_COLS_.forEach(function (c) { add('Invoices', c); }); add('Invoices', OAR_NONCE_); add('Payments', 'PDF'); add('Payments', OAR_NONCE_);
  if (db.ss && typeof ensureAllowed_ === 'function') ensureAllowed_(db, 'Invoices', 'Status', ['Draft', 'Sent', 'Part paid', 'Paid', 'Overdue', 'Cancelled']);
  if (db.hasTab(ODOC_REG_) && db.hasTab(ODOC_HIST_) && !find(db.rows(ODOC_REG_), 'Code', OAR_F05_[0])) { var x = OAR_F05_, day = oDayOf_(env.now());
    oDocTx_(db, env, x[0], 0, day, 'System', 'Registered (document the system already makes)', function () { db.insert(ODOC_REG_, { Code: x[0], Title: x[1], Dept: x[2], Type: x[3], Rev: 0, RevDate: oDayCell_(day), Owner: x[4], Status: x[5], Sys: x[6], ByHand: x[7], Notes: '' }); }); }
  env.put('OARSET', 1);
}
function oArNet_(db) { var m = oStMap_(); db.rows('Allocations').forEach(function (x) { var k = String(x.DocType) + '|' + String(x.DocNo); m[k] = r2((m[k] || 0) + num(x.Amount)); }); return m; } // doc -> paid (net of reversals)
function oArSubs_(db) { var m = oStMap_(); db.rows('InvoiceLines').forEach(function (l) { var k = String(l.InvNo); m[k] = r2((m[k] || 0) + lineAmt(l)); }); return m; }
function oArInvEv_(i) { return oQHash_(JSON.stringify(['InvNo', 'Kind', 'InvDate', 'CustID', 'JobNo', 'AdvanceAdjusted', 'VATPct', 'Mushak63No', 'Status', 'CancelReason'].map(function (k) { var v = i[k]; return v instanceof Date ? v.getTime() : String(v == null ? '' : v); }))); }
function oArInv_(db, no) { var i = typeof no === 'string' && OAR_INV_.test(no) ? find(db.rows('Invoices'), 'InvNo', no) : null; if (!i) oFail_('NOTFOUND'); return i; }
function oArInvOut_(db, i, SU, NET, X) {
  var no = String(i.InvNo), inc = vatIncl_(i), sub = r2(SU[no] || 0), vat = vatOf_(sub, i.VATPct, inc), tot = grossOf_(sub, i.VATPct, inc), adv = r2(num(i.AdvanceAdjusted)), paid = r2(NET['INV|' + no] || 0), cx = String(i.Status) === 'Cancelled', cn = r2((X.cnM_ || (X.cnM_ = oB12CnMap_(db)))[no] || 0); // B12: credit notes on it
  var j = X.jobs[String(i.JobNo)], cu = X.cus[String(i.CustID)], pd = cu && !blank(cu.PaymentDays) ? num(cu.PaymentDays) : num(S(db, 'PaymentDaysDefault', 7)), dn = oQDn_(i.InvDate);
  return { no: no, kind: String(i.Kind || ''), d: oDay_(i.InvDate), due: oDay_(i.DueDate) || (dn == null ? '' : oQDay_(dn + pd)), cust: String(i.CustID || ''), job: oUncell_(i.JobNo), quote: j && !blank(j.QuoteNo) ? String(j.QuoteNo) : '',
    from: oDay_(i.PeriodFrom), to: oDay_(i.PeriodTo), sub: sub, vat: vat, vatPct: r2(num(i.VATPct) * 100), incl: inc, tot: tot, adv: adv, amt: r2(tot - adv), paid: paid, cn: cn, bal: cx ? 0 : Math.max(0, r2(tot - adv - paid - cn)), over: cx ? 0 : Math.max(0, r2(paid + cn + adv - tot)), rev: num(i.Rev) || 0, after: String(i.AfterSent) === 'Yes' && !cx, st: String(i.Status || 'Draft'),
    m63: oUncell_(i.Mushak63No), pdf: !blank(i.PDF), by: oUncell_(i.MadeBy), reason: oUncell_(i.CancelReason), ev: oArInvEv_(i) };
}
function oArRcOut_(db, p, AL) {
  var id = String(p.PayID), m = AL[id] || {}, keys = Object.keys(m).sort(), vd = payVoid_(String(p.ChequeStatus));
  return { id: id, d: oDay_(p.PayDate), cust: String(p.PartyID || ''), method: String(p.Method || ''), ref: oUncell_(p.RefNo), bank: oUncell_(p.Bank), amt: r2(num(p.Amount)), vds: r2(num(p.VDSDeducted)),
    m66: String(p.Mushak66Received) === 'Yes', st: String(p.ChequeStatus || ''), notes: oUncell_(p.Notes), by: oUncell_(p.MadeBy), reason: oUncell_(p.CancelReason), free: vd ? 0 : r2(payAvailable(db, p)), cash: vd ? 0 : oB32Cash_(db, p), pdf: !blank(p.PDF), rev: num(p.Rev) || 0, after: String(p.AfterSent) === 'Yes' && !vd, ev: oB32RcEv_(db, p), refunded: oB32Refunded_(db, id),
    al: keys.filter(function (k) { return Math.abs(m[k].n) > 0.005; }).map(function (k) { var s = k.split('|'); return { type: s[0], no: s[1], amt: m[k].n }; }),
    was: vd ? keys.filter(function (k) { return m[k].p > 0.005; }).map(function (k) { var s = k.split('|'); return { type: s[0], no: s[1], amt: m[k].p }; }) : [] };
}
function oArRcAl_(db) { var al = oStMap_(); db.rows('Allocations').forEach(function (x) { var p = String(x.PayID), m = al[p] = al[p] || oStMap_(), k = String(x.DocType) + '|' + String(x.DocNo), v = num(x.Amount), o = m[k] = m[k] || { n: 0, p: 0 }; o.n = r2(o.n + v); if (v > 0) o.p = r2(o.p + v); }); return al; }
function oArRc_(db, id) { var p = typeof id === 'string' && OAR_MR_.test(id) ? find(db.rows('Payments'), 'PayID', id) : null; if (!p || String(p.Direction) !== 'In' || String(p.PartyType) !== 'Customer') oFail_('NOTFOUND'); return p; }
function oArCust_(db, id) { var c = typeof id === 'string' && id ? find(db.rows('Customers'), 'CustID', id) : null; if (!c || blank(c.CustID)) oFail_('BADINPUT|customer'); return c; }
function oArHireJob_(j) { return (j.JobType === 'Rental' || j.JobType === 'Project') && !blank(j.HireBasis); }
function oArJobOk_(j) { return !!j && !blank(j.JobNo) && String(j.Status) !== 'Cancelled' && String(j.Status) !== 'Closed'; }
function oArStages_(db, j) { // the job's stages with their amounts (none: [])
  if (blank(j.QuoteNo) || !db.hasTab('Milestones')) return [];
  return milestoneAmounts(db, String(j.QuoteNo)).map(function (x) { return { n: num(x.row.StageNo), name: oUncell_(x.row.Stage), pct: r2(num(x.row.Pct) * 100), amt: x.amount, st: String(x.row.Status || 'Pending'), inv: oUncell_(x.row.InvNo) }; });
}
function oArHireBilled_(db, jn) { return db.rows('Invoices').some(function (i) { return String(i.JobNo) === jn && i.Status !== 'Cancelled' && (i.Kind === 'Hire' || i.Kind === 'Final'); }); } // a hire job is billed by the hire engine OR by its whole quote, never both
function oArPis_(db, j) { // the job's live proformas not yet turned into an invoice
  if (blank(j.QuoteNo)) return [];
  return db.rows('Proformas').filter(function (p) { return !blank(p.PINo) && String(p.QuoteNo) === String(j.QuoteNo) && String(p.Status) !== 'Cancelled' && num(p.Amount) > 0 && !piInvoiced_(db, String(p.PINo)); }).map(function (p) { return { no: String(p.PINo), amt: r2(num(p.Amount)) }; });
}
function oArQuoteDone_(db, jn) { return db.rows('Invoices').some(function (i) { return String(i.JobNo) === jn && i.Status !== 'Cancelled' && (i.Kind === 'Sale' || i.Kind === 'Service'); }); }
function officeArList(token) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oArSee_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oArDb_(env.db()); if (!db) oFail_('BUSY');
  var X = oChCtx_(db), SU = oArSubs_(db), NET = oArNet_(db), seen = oStMap_(), owed = oStMap_(), adv = oStMap_();
  var invs = db.rows('Invoices').filter(function (i) { var n = String(i.InvNo); if (!OAR_INV_.test(n) || seen[n]) return false; seen[n] = 1; return true; }).map(function (i) { return oArInvOut_(db, i, SU, NET, X); });
  var invoiced = oStMap_(); invs.forEach(function (i) { if (i.st !== 'Cancelled') invoiced[i.job] = 1; if (i.bal > 0.005) owed[i.cust] = r2((owed[i.cust] || 0) + i.bal); });
  var qj = oStMap_(); Object.keys(X.jobs).forEach(function (n) { var q = X.jobs[n].QuoteNo; if (!blank(q) && !qj[String(q)]) qj[String(q)] = n; });
  var ps = oStMap_(), pis = db.rows('Proformas').filter(function (p) { var n = String(p.PINo); if (blank(p.PINo) || ps[n]) return false; ps[n] = 1; return true; }).map(function (p) { // open PIs as openDocs sees them (once its job is invoiced, money goes to invoices)
    var n = String(p.PINo), paid = r2(NET['PI|' + n] || 0), jn = qj[String(p.QuoteNo)] || '', cx = String(p.Status) === 'Cancelled', open = !cx && !(jn && invoiced[jn]);
    var o = { no: n, quote: oUncell_(p.QuoteNo), job: jn, cust: String(p.CustID || ''), d: oDay_(p.PIDate), amt: r2(num(p.Amount)), paid: paid, bal: open ? Math.max(0, r2(num(p.Amount) - paid)) : 0, st: String(p.Status || 'Draft') };
    if (paid - num(p.Amount) > 0.005 && !cx) o.over = r2(paid - num(p.Amount)); if (String(p.AfterSent) === 'Yes' && !cx) o.after = true; if (!blank(p.ReplacedBy)) o.rep = String(p.ReplacedBy); if (!blank(p.Replaces)) o.repl = String(p.Replaces); if (num(p.Rev) > 0) o.rev = num(p.Rev); o.ev = oB31Ev_(p); o.desc = oUncell_(p.Description); o.terms = oUncell_(p.DueTerms);
    if (o.bal > 0.005) adv[o.cust] = r2((adv[o.cust] || 0) + o.bal); return o; });
  var dns = db.rows('Notes').filter(function (n) { return !blank(n.NoteNo) && String(n.Kind) === 'DN'; }).map(function (n) { var no = String(n.NoteNo), t = r2(num(n.Amount) + r2(num(n.Amount) * num(n.VATPct))), paid = r2(NET['DN|' + no] || 0);
    var o = { no: no, cust: String(n.CustID || ''), job: oUncell_(n.JobNo), d: oDay_(n.NoteDate), tot: t, paid: paid, bal: String(n.Status) === 'Cancelled' ? 0 : Math.max(0, r2(t - paid)), over: String(n.Status) === 'Cancelled' ? 0 : Math.max(0, r2(paid - t)), st: String(n.Status || ''), reason: oUncell_(n.Reason) };
    if (o.bal > 0.005) owed[o.cust] = r2((owed[o.cust] || 0) + o.bal); return o; });
  var AL = oArRcAl_(db), rs = oStMap_(), rcs = db.rows('Payments').filter(function (p) { var n = String(p.PayID); if (!OAR_MR_.test(n) || rs[n] || String(p.Direction) !== 'In' || String(p.PartyType) !== 'Customer') return false; rs[n] = 1; return true; })
    .map(function (p) { return oArRcOut_(db, p, AL); });
  var rfs = db.hasTab('Refunds') ? db.rows('Refunds').filter(function (f) { return OB32_RF_.test(String(f.RefundID)); }).map(function (f) { return { rf: String(f.RefundID), pay: String(f.PayID), d: oDay_(f.RefundDate), amt: r2(num(f.Amount)), method: String(f.Method || ''), ref: oUncell_(f.RefNo), st: String(f.Status || 'Done'), reason: oUncell_(f.Reason) }; }) : []; // B32
  var onAcc = oStMap_(); rcs.forEach(function (r) { if (r.free > 0.005) onAcc[r.cust] = r2((onAcc[r.cust] || 0) + r.free); });
  var custs = Object.keys(X.cus).filter(function (c) { return !blank(c); }).sort().map(function (c) { var r = X.cus[c], o = { id: c, name: oUncell_(r.Name || c), phone: oUncell_(r.Phone), owed: owed[c] || 0, adv: adv[c] || 0, onacc: onAcc[c] || 0 }; if (String(r.Status) === 'Inactive') o.off = true; return o; });
  var hs = oStMap_(); db.rows('Challans').forEach(function (c) { if (c.Kind === 'Delivery' && c.Status === 'Posted' && !blank(c.JobNo)) hs[String(c.JobNo)] = 1; });
  var jobs = Object.keys(X.jobs).sort().filter(function (n) { return oArJobOk_(X.jobs[n]); }).map(function (n) {
    var j = X.jobs[n], o = { no: n, quote: blank(j.QuoteNo) ? '' : String(j.QuoteNo), cust: String(j.CustID || ''), name: X.cust(j), type: String(j.JobType || ''), basis: oUncell_(j.HireBasis), st: String(j.Status || '') };
    var hb = oArHireBilled_(db, n), qd = oArQuoteDone_(db, n); // no delivery needed for the advance (PI) or the whole quote; hire and whole-quote billing exclude each other
    o.hire = oArHireJob_(j) && !!hs[n] && !qd; o.stages = oArStages_(db, j); o.quoteInv = !blank(j.QuoteNo) && !qd && !(oArHireJob_(j) && hb); o.pis = oArPis_(db, j); return o;
  }).filter(function (o) { return o.hire || o.quoteInv || o.pis.length || o.stages.some(function (s) { return s.st === 'Pending' || s.st === 'Reached'; }); });
  return { can: { make: oArCan_(a), head: oArHead_(a) }, today: oDayOf_(env.now()), invs: invs, rcs: rcs, rfs: rfs, pis: pis, dns: dns, nts: oB12Nts_(db, NET), dmg: oB12Dmg_(db, X), custs: custs, jobs: jobs, methods: OAR_METHODS_.slice() };
}
function officeInvGet(token, no) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oArSee_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oArDb_(env.db()); if (!db) oFail_('BUSY');
  var i = oArInv_(db, no), X = oChCtx_(db), n = String(i.InvNo), ls = db.rows('InvoiceLines').filter(function (l) { return String(l.InvNo) === n; }), SU = oStMap_(); SU[n] = r2(sum(ls, lineAmt));
  var ps = oStMap_(); db.rows('Payments').forEach(function (p) { ps[String(p.PayID)] = p; });
  var m = oStMap_(); db.rows('Allocations').forEach(function (x) { if (String(x.DocType) === 'INV' && String(x.DocNo) === n) { var k = String(x.PayID); m[k] = r2((m[k] || 0) + num(x.Amount)); } });
  var ms = db.hasTab('Milestones') ? db.rows('Milestones').filter(function (s) { return String(s.InvNo) === n; }).map(function (s) { return num(s.StageNo); }) : [];
  return { inv: oArInvOut_(db, i, SU, oArNet_(db), X), stages: ms, cev: oB32InvEv_(db, i), rows: ls.length,
    lines: ls.map(function (l) { return { code: oUncell_(l.ItemCode), desc: oUncell_(l.Description), unit: oUncell_(l.Unit), qty: num(l.Qty), months: blank(l.Months) ? '' : num(l.Months), rate: num(l.Rate), amt: lineAmt(l) }; }),
    al: Object.keys(m).filter(function (k) { return Math.abs(m[k]) > 0.005; }).sort().map(function (k) { var p = ps[k] || {}; return { pay: k, amt: m[k], d: oDay_(p.PayDate), st: String(p.ChequeStatus || '') }; }) };
}
function oArMadeBy_(db, nos, L) { var by = oCell_(String(L.name || L.email)); nos.forEach(function (n) { var r = find(db.rows('Invoices'), 'InvNo', n); if (r && blank(r.MadeBy)) db.update('Invoices', r, { MadeBy: by }); }); }
function officeInvMake(token, x) {
  officeGate_(token, null);
  return oStW_(token, oArCan_, function (env, db, L) {
    x = oAcObj_(x); oArDb_(db); oArSetup_(env, db);
    if (typeof x.nonce !== 'string' || !OAC_NONCE_.test(x.nonce)) oFail_('BADINPUT|nonce');
    var K = 'OARI:' + x.nonce, was = env.cget(K);
    if (Array.isArray(was) && was.length && was.every(function (n) { return find(db.rows('Invoices'), 'InvNo', n); })) return { nos: was, again: true }; // a retried make: those invoices, never more
    var dur = db.rows('Invoices').filter(function (i) { return String(i[OAR_NONCE_]) === x.nonce; }).map(function (i) { return String(i.InvNo); }); // CR AC2 F3: a lost cache -> the rows say it
    var op = env.get(K); if (dur.length && !op) { env.cput(K, dur, 21600); return { nos: dur, again: true }; }
    var kind = OAR_KINDS_.indexOf(x.kind) >= 0 ? x.kind : oFail_('BADINPUT|kind');
    var j = typeof x.job === 'string' && x.job ? find(db.rows('Jobs'), 'JobNo', x.job) : null; if (!oArJobOk_(j)) oFail_('BADINPUT|job');
    var date = oCtDay_(x.date, env, 'date'); if (!date || oQDn_(date) > oQDn_(new Date(env.now()))) oFail_('BADINPUT|date');
    oQeRate_(env, L);
    if (op && (op.job !== String(j.JobNo) || op.kind !== kind)) oFail_('BADINPUT|nonce');
    var jn = String(j.JobNo), mine = function () { var had = op ? op.had : []; return db.rows('Invoices').filter(function (i) { return String(i.JobNo) === jn && String(i.Status) !== 'Cancelled' && had.indexOf(String(i.InvNo)) < 0; }).map(function (i) { return String(i.InvNo); }); };
    if (op && kind !== 'hire' && mine().length) return oArMade_(env, db, K, x.nonce, mine(), L, true); // a stage / quote retry: the one the first try made
    var made = [], run = function (f) {
      if (!op) { op = { job: jn, kind: kind, had: db.rows('Invoices').filter(function (i) { return String(i.JobNo) === jn; }).map(function (i) { return String(i.InvNo); }) }; env.put(K, op); } // CR AC2 F6: just before the engine writes (durable)
      try { return f(); } catch (e) { var m = String(e && e.message || e); if (/^(BADINPUT|NOTHING|BUSY|SLOW|NOACCESS|STALE)\b/.test(m)) throw e; oFail_('BILLERR|' + m.replace(/[\r\n|]+/g, ' ').slice(0, 160)); } };
    if (kind === 'hire') {
      if (!oArHireJob_(j) || oArQuoteDone_(db, jn)) oFail_('BADINPUT|kind');
      var P = num(S(db, 'HirePeriodDays', 30)) || 30, rule = S(db, 'PartPeriodRule', 'Full period');
      made = run(function () { return billJob_(db, j, oQDn_(date), P, rule); }).map(function (r) { return r.no; });
      var all = mine(); if (all.length) return oArMade_(env, db, K, x.nonce, all, L, all.length > made.length); // CR AC2 F6: a retry after a failure in a later period -> every invoice this nonce made
    } else if (kind === 'stage') {
      var st = oArStages_(db, j), want = Array.isArray(x.stages) ? x.stages : [], pick = oStMap_();
      if (!st.length) oFail_('BADINPUT|kind');
      if (Math.abs(sum(st, function (s) { return s.pct; }) - 100) > 0.005) oFail_('BILLERR|stage percentages do not add up to 100 %');
      want.forEach(function (n, k) { var s = st.filter(function (y) { return y.n === n; })[0]; if (typeof n !== 'number' || !s || pick[n] || (s.st !== 'Pending' && s.st !== 'Reached')) oFail_('BADINPUT|stage ' + (k + 1)); pick[n] = 1; });
      if (!want.length) oFail_('NOTHING');
      if (st.some(function (s) { return s.st === 'Reached' && !pick[s.n]; })) oFail_('BADINPUT|stages (a reached stage is always invoiced)');
      made = [run(function () { st.forEach(function (s) { if (pick[s.n] && s.st === 'Pending') reachMilestone(db, String(j.JobNo), s.n, date); }); return invoiceMilestones(db, String(j.JobNo), { date: date }); }).no];
    } else if (kind === 'advance') {
      var pn = typeof x.pi === 'string' ? x.pi : '', pr = pn ? oArPis_(db, j).filter(function (p) { return p.no === pn; })[0] : null;
      if (!pr) oFail_(pn && find(db.rows('Proformas'), 'PINo', pn) && piInvoiced_(db, pn) ? 'NOTHING' : 'BADINPUT|pi');
      made = [run(function () { return invoiceFromPI(db, jn, pn, { date: date }); }).no];
    } else {
      if (blank(j.QuoteNo) || (oArHireJob_(j) && oArHireBilled_(db, jn))) oFail_('BADINPUT|kind');
      if (oArQuoteDone_(db, String(j.JobNo))) oFail_('NOTHING');
      made = [run(function () { return invoiceFromQuote(db, String(j.JobNo), { date: date }); }).no];
    }
    if (!made.length) { env.del(K); oFail_('NOTHING'); }
    return oArMade_(env, db, K, x.nonce, made, L, false);
  });
}
function oArMade_(env, db, K, nonce, nos, L, again) { // the made invoices get the nonce in their rows, then the durable op goes (the rows hold it now)
  var o = { nos: nos }; if (again) o.again = true;
  var u = {}; u[OAR_NONCE_] = nonce; nos.forEach(function (n) { var r = find(db.rows('Invoices'), 'InvNo', n); if (r && db.headers('Invoices').indexOf(OAR_NONCE_) >= 0 && String(r[OAR_NONCE_]) !== nonce) db.update('Invoices', r, u); });
  env.cput(K, nos, 21600); env.del(K);
  try { oArMadeBy_(db, nos, L); } catch (e) { o.warn = 'LOG'; } return o;
}
function oArInvHold_(db, i, ev) { if (typeof ev !== 'number' || ev !== oArInvEv_(i)) oFail_('STALE'); if (String(i.Status) === 'Cancelled') oFail_('INVSTATE|Cancelled'); }
function officeInvSend(token, no, ev, m63) {
  officeGate_(token, null);
  return oStW_(token, oArCan_, function (env, db, L) {
    oArDb_(db); oArSetup_(env, db);
    var i = oArInv_(db, no); oArInvHold_(db, i, ev);
    var m = oQeTxt_(m63, 30, 'Mushak-6.3 no.'), d = String(i.Status) === 'Draft', ch = {}; oQeRate_(env, L);
    if (oCell_(m) !== oUncell_(i.Mushak63No) && !(m === '' && blank(i.Mushak63No))) ch.Mushak63No = oCell_(m);
    if (d) ch.Status = 'Sent';
    if (!Object.keys(ch).length) oFail_('NOTHING');
    db.update('Invoices', i, ch); if (d) refreshDoc(db, 'INV', String(i.InvNo));
    var r = find(db.rows('Invoices'), 'InvNo', String(i.InvNo)), w = oCtLog_(db, d ? 'Invoice sent' : 'Invoice Mushak-6.3 no.', String(i.InvNo), m || '');
    var o = { no: String(i.InvNo), ev: oArInvEv_(r), st: String(r.Status) }; if (w) o.warn = w; return o;
  });
}
function officeInvCancel(token, no, ev, why) {
  officeGate_(token, null);
  return oStW_(token, oArHead_, function (env, db, L) {
    oArDb_(db); oArSetup_(env, db);
    var i = oArInv_(db, no), n = String(i.InvNo), left = function () { return i.Kind === 'Milestone' && db.hasTab('Milestones') ? db.rows('Milestones').filter(function (s) { return String(s.InvNo) === n && s.Status === 'Invoiced'; }) : []; };
    var back = function () { left().forEach(function (s) { db.update('Milestones', s, { Status: 'Reached', InvNo: '' }); }); }; // can be invoiced again
    if (String(i.Status) === 'Cancelled' && left().length) { back(); return { no: n, again: true }; } // CR AC2 F9: a cancel that stopped half-way: its stages finished now
    oArInvHold_(db, i, ev);
    var paid = r2(oArNet_(db)['INV|' + n] || 0); if (paid > 0.005) oFail_('INVPAID|' + paid);
    if (i.Kind === 'Advance') { var sets = db.rows('Invoices').filter(function (r) { return String(r.JobNo) === String(i.JobNo) && String(r.InvNo) !== n && r.Status !== 'Cancelled' && num(r.AdvanceAdjusted) > 0.005; })[0]; if (sets) oFail_('INVADV|' + String(sets.InvNo)); } // a later invoice already sets this advance off
    var cnx = cnOn_(db, n); if (cnx > 0.005) oFail_('INVCN|' + cnx); // B12: cancel its credit notes first
    if (i.Kind === 'Hire' || i.Kind === 'Final') { // a gap in the hire periods would never be billed again
      var dn = function (r) { return oQDn_(r.PeriodFrom) || oQDn_(r.InvDate) || 0; }, me = dn(i);
      var later = db.rows('Invoices').filter(function (r) { return String(r.JobNo) === String(i.JobNo) && String(r.InvNo) !== n && r.Status !== 'Cancelled' && (r.Kind === 'Hire' || r.Kind === 'Final') && (dn(r) > me || (dn(r) === me && r.Kind === 'Final' && i.Kind !== 'Final')); })
        .sort(function (a, b) { return dn(b) - dn(a); })[0];
      if (later) oFail_('INVLATER|' + String(later.InvNo));
    }
    var r = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    back(); db.update('Invoices', i, { Status: 'Cancelled', CancelReason: oCell_(r) }); // CR AC2 F9: the stages first
    var w = oCtLog_(db, 'Invoice cancelled', n, r); return w ? { no: n, warn: w } : { no: n };
  });
}
function oArAllocIn_(db, cust, list, cap) { // [{type, no, amt}] against the customer's open documents (engine openDocs) -> [{type, no, amount}]
  var open = openDocs(db, 'Customer', cust), seen = oStMap_(), out = [];
  list.forEach(function (a, k) { a = oAcObj_(a); var key = String(a.type) + '|' + String(a.no), o = OAR_DOC_[a.type] ? open.filter(function (d) { return d.type === a.type && d.no === a.no; })[0] : null;
    if (!o || seen[key]) oFail_('BADINPUT|document ' + (k + 1)); seen[key] = 1;
    var v = oQeNum_(a.amt, 0.01, OAC_MAX_, 2, 'document ' + (k + 1) + ' amount'); if (v > o.balance + 0.005) oFail_('OVERPAY|' + o.balance); out.push({ type: a.type, no: a.no, amount: v }); });
  if (r2(sum(out, function (x) { return x.amount; })) > cap + 0.005) oFail_('OVERPAY|' + cap);
  return out;
}
function oArAuto_(db, cust, cap) { var left = cap, out = []; openDocs(db, 'Customer', cust).forEach(function (d) { if (left <= 0.005) return; var v = r2(Math.min(left, d.balance)); out.push({ type: d.type, no: d.no, amount: v }); left = r2(left - v); }); return out; }
function officeRcSave(token, x) {
  officeGate_(token, null);
  return oStW_(token, oArCan_, function (env, db, L) {
    x = oAcObj_(x); oArDb_(db); oArSetup_(env, db);
    if (typeof x.nonce !== 'string' || !OAC_NONCE_.test(x.nonce)) oFail_('BADINPUT|nonce');
    var K = 'OARR:' + x.nonce, R0 = env.cget(K); if (R0) return oArRcDo_(env, db, R0); // a retry: finish what the first try started, never a second receipt
    var P0 = db.rows('Payments').filter(function (p) { return String(p[OAR_NONCE_]) === x.nonce; })[0]; if (P0) return { id: String(P0.PayID), again: true }; // CR AC2 F3: a lost cache -> the row says it (no second MR)
    oQeRate_(env, L);
    var c = oArCust_(db, x.cust), date = oCtDay_(x.date, env, 'date'); if (!date || oQDn_(date) > oQDn_(new Date(env.now()))) oFail_('BADINPUT|date');
    var method = OAR_METHODS_.indexOf(x.method) >= 0 ? x.method : oFail_('BADINPUT|method'), chq = method === 'Cheque' || method === 'Pay order';
    var ref = oQeTxt_(x.ref, 40, 'reference no.', chq), bank = oQeTxt_(x.bank, 60, 'bank'), notes = oQeTxt_(x.notes, 200, 'note');
    var amt = oQeNum_(x.amt, 0.01, OAC_MAX_, 2, 'amount'), vds = x.vds == null || x.vds === '' || x.vds === 0 ? 0 : oQeNum_(x.vds, 0.01, OAC_MAX_, 2, 'VAT deducted');
    if (x.m66 != null && typeof x.m66 !== 'boolean') oFail_('BADINPUT|Mushak-6.6'); var m66 = vds > 0 && x.m66 === true;
    var cap = r2(amt + (m66 ? vds : 0)), als = [];
    if (Array.isArray(x.alloc) && x.alloc.length) { if (x.auto === true) oFail_('BADINPUT|alloc'); als = oArAllocIn_(db, String(c.CustID), x.alloc, cap); }
    else if (x.auto === true) als = oArAuto_(db, String(c.CustID), cap);
    else if (x.auto != null && x.auto !== false) oFail_('BADINPUT|alloc');
    var dc = date, mr = oChFree_(db, 'Payments', 'PayID', function () { return nextId(db, 'MR', dc); });
    var R = { day: x.date, als: als, pay: { Nonce: x.nonce, PayID: mr, Direction: 'In', PartyType: 'Customer', PartyID: String(c.CustID), Method: method, RefNo: oCell_(ref), Bank: oCell_(bank), Amount: amt, VDSDeducted: vds || '',
      Mushak66Received: vds ? (m66 ? 'Yes' : 'No') : 'NA', ChequeStatus: chq ? 'Pending' : 'NA', Notes: oCell_(notes), MadeBy: oCell_(String(L.name || L.email)) } };
    env.cput(K, R, 21600); // before any row: a retry with this nonce finishes these rows (same number)
    return oArRcDo_(env, db, R);
  });
}
function oArRcDo_(env, db, R) { // write what is missing: the receipt, then its allocations (each once)
  var id = R.pay.PayID, p = find(db.rows('Payments'), 'PayID', id), o = { id: id };
  if (!p) { var pr = {}; Object.keys(R.pay).forEach(function (k) { if (k !== 'Nonce' || db.headers('Payments').indexOf(OAR_NONCE_) >= 0) pr[k] = R.pay[k]; }); pr.PayDate = oDayCell_(R.day); db.insert('Payments', pr); p = find(db.rows('Payments'), 'PayID', id); oCtLog_(db, 'Receipt recorded', id, 'In · ' + pr.PartyID + ' · ' + pr.Method + ' · Tk ' + pr.Amount + (pr.VDSDeducted ? ' + VDS ' + pr.VDSDeducted : '')); }
  if (!R.als.length || payVoid_(String(p.ChequeStatus)) || db.rows('Allocations').some(function (a) { return String(a.PayID) === id; })) return o;
  try { allocatePayment(db, id, R.als); } catch (e) { // a document paid by another receipt in between: the money stays on account (shown)
    if (!db.rows('Allocations').some(function (a) { return String(a.PayID) === id; })) { o.warn = 'ALLOC'; return o; }
    R.als.forEach(function (a) { try { refreshDoc(db, a.type, a.no); } catch (x) { /* its status is put right on its next change */ } }); } // CR AC2 F8: the rows went in (a later step failed): applied, docs refreshed
  return o;
}
function oArRcLive_(p) { if (payVoid_(String(p.ChequeStatus))) oFail_('RCSTATE|' + String(p.ChequeStatus)); }
function officeRcAlloc(token, id, alloc) {
  officeGate_(token, null);
  return oStW_(token, oArCan_, function (env, db, L) {
    oArDb_(db); oArSetup_(env, db);
    var p = oArRc_(db, id); oArRcLive_(p);
    var free = r2(payAvailable(db, p)), als = Array.isArray(alloc) && alloc.length ? oArAllocIn_(db, String(p.PartyID), alloc, free) : alloc === 'auto' ? oArAuto_(db, String(p.PartyID), free) : oFail_('BADINPUT|alloc');
    if (!als.length) oFail_('NOTHING'); oQeRate_(env, L);
    allocatePayment(db, String(p.PayID), als); return { id: String(p.PayID), free: r2(payAvailable(db, find(db.rows('Payments'), 'PayID', String(p.PayID)))) };
  });
}
function officeRcM66(token, id) {
  officeGate_(token, null);
  return oStW_(token, oArCan_, function (env, db, L) {
    oArDb_(db); oArSetup_(env, db);
    var p = oArRc_(db, id); oArRcLive_(p);
    if (!(num(p.VDSDeducted) > 0) || String(p.Mushak66Received) === 'Yes') oFail_('NOTHING'); oQeRate_(env, L);
    db.update('Payments', p, { Mushak66Received: 'Yes' });
    var w = oCtLog_(db, 'Mushak-6.6 received', String(p.PayID), 'VDS Tk ' + num(p.VDSDeducted)), o = { id: String(p.PayID), free: r2(payAvailable(db, find(db.rows('Payments'), 'PayID', String(p.PayID)))) }; if (w) o.warn = w; return o;
  });
}
function officeRcCheque(token, id, st) {
  officeGate_(token, null);
  var dis = st === 'Dishonoured'; if (!dis && st !== 'Cleared') oFail_('BADINPUT|status');
  return oStW_(token, dis ? oArHead_ : oArCan_, function (env, db, L) {
    oArDb_(db); oArSetup_(env, db);
    var p = oArRc_(db, id); if (String(p.ChequeStatus) !== 'Pending') oFail_('RCSTATE|' + String(p.ChequeStatus || 'NA')); oQeRate_(env, L);
    if (dis) chequeDishonoured(db, String(p.PayID)); else chequeCleared(db, String(p.PayID));
    return { id: String(p.PayID), st: st };
  });
}
function officeRcCancel(token, id, why) {
  officeGate_(token, null);
  return oStW_(token, oArHead_, function (env, db, L) {
    oArDb_(db); oArSetup_(env, db);
    var p = oArRc_(db, id), pid = String(p.PayID); oArRcLive_(p);
    var r = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    var net = oStMap_(); db.rows('Allocations').forEach(function (a) { if (String(a.PayID) === pid) { var k = a.DocType + '|' + a.DocNo; net[k] = r2((net[k] || 0) + num(a.Amount)); } });
    var rev = Object.keys(net).filter(function (k) { return net[k] > 0.005; }), hit = oStMap_(); db.rows('Allocations').forEach(function (a) { if (String(a.PayID) === pid && num(a.Amount) > 0) hit[a.DocType + '|' + a.DocNo] = 1; });
    if (rev.length) { var ids = nextIds(db, 'AL', rev.length); // reversals first: a retry after a failure finds nothing left to reverse, then marks it
      db.insert('Allocations', rev.map(function (k, i) { var s = k.split('|'); return { AllocID: ids[i], PayID: pid, DocType: s[0], DocNo: s[1], Amount: -net[k] }; })); }
    Object.keys(hit).forEach(function (k) { var s = k.split('|'); refreshDoc(db, s[0], s[1]); }); // CR AC2 F4: every document it ever paid, also on a retry with nothing left to reverse
    db.update('Payments', p, { ChequeStatus: 'Cancelled', CancelReason: oCell_(r) });
    var w = oCtLog_(db, 'Receipt cancelled', pid, rev.length + ' allocations reversed · ' + r); return w ? { id: pid, warn: w } : { id: pid };
  });
}
// PDFs: made outside the script lock (10-30 s); the link goes in only if the record still prints the same (fingerprint), else the new copy is dropped.
var OAR_PDF_ = { Invoice: ['Invoices', 'InvNo', function (db, no) { return oArInv_(db, no); }], Receipt: ['Payments', 'PayID', function (db, no) { return oArRc_(db, no); }],
  PI: ['Proformas', 'PINo', function (db, no) { var p = typeof no === 'string' && /^CAE\/PI\/20\d\d\/\d{3,6}$/.test(no) ? find(db.rows('Proformas'), 'PINo', no) : null; if (!p) oFail_('NOTFOUND'); return p; },
    function (a) { return oArSee_(a) || (a.SC || 0) >= 1; }, function (a) { return oArCan_(a) || (a.SC || 0) >= 2; }] }; // Batch 1 (29 Nov): the advance PI from the contract screen; [3] see, [4] make
function oArFp_(db, what, no) { return oQHash_(JSON.stringify(PDF_SPECS[what](db, no))); }
function oArPdf_(token, what, no) {
  var M = OAR_PDF_[what], see = M[3] || oArSee_, can = M[4] || oArCan_, L = officeGate_(token, null), a = oAcc_(L); if (!see(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oArDb_(env.db()); if (!db) oFail_('BUSY');
  var row = M[2](db, no), key = String(row[M[1]]), pk = 'OARP:' + key, fp = oArFp_(db, what, key), was = env.get(pk);
  if (!blank(row.PDF) && was && was.f === fp && was.p === oPdfIdOf_(row.PDF)) return { url: String(row.PDF), doc: typeof was.d === 'string' ? was.d : '' }; // the linked PDF prints the record as it is now
  if (!can(a)) { if (!blank(row.PDF) && !(was && was.p === oPdfIdOf_(row.PDF) && was.f !== fp)) return { url: String(row.PDF), doc: '' }; oFail_('NOPDF'); } // CR AC2 F5: a linked PDF known to print old data is not given out
  if ((what === 'Invoice' || what === 'PI' || what === 'Note') && String(row.Status) === 'Cancelled') oFail_('INVSTATE|Cancelled');
  var bin = [], k0 = OPDF_BIN_, st = QF5_STUB_ || {}, prev = OQ_ACT_, r, ok = false, fl = false;
  OPDF_BIN_ = bin; OQ_ACT_ = 'office:' + L.email;
  try { r = (st.make || makePdf)(db, what, key, { noLink: true }); } finally { OPDF_BIN_ = k0; OQ_ACT_ = prev; }
  var url = String(r && r.url || ''), ids = oPdfIds_(r), wr = false, kept = null;
  var drop = function () { ids.forEach(function (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* an unlinked copy may stay */ } }); };
  try {
    oScrLock_(function () {
      var d1 = oArDb_(env.db()) || db, r1 = find(d1.rows(M[0]), M[1], key);
      if (url && r1 && d1.headers(M[0]).indexOf('PDF') < 0) d1.ensureColumn(M[0], 'PDF'); // a receipt from the sheet panel before AC2: the column comes now
      if (!url || !r1 || d1.headers(M[0]).indexOf('PDF') < 0 || oArFp_(d1, what, key) !== fp) return;
      var nf = null; try { nf = DriveApp.getFileById(oPdfIdOf_(url)); } catch (e) { nf = null; }
      if ((nf && !oAlive_(nf)) || oPdfNewer_(r1.PDF, url)) { var p1 = env.get(pk); if (!blank(r1.PDF) && p1 && p1.f === fp && p1.p === oPdfIdOf_(r1.PDF)) kept = { url: String(r1.PDF), doc: typeof p1.d === 'string' ? p1.d : '' }; return; } // CR AC2 F11: a render made at the same time published first (or this file is binned)
      wr = true; env.put(pk, { f: fp, p: oPdfIdOf_(url), d: String(r.doc || '') }); fl = oSentPut_(d1, M[0], r1, url); ok = true; // CR AC2 F10: from here the link may be in (B35: + Draft -> Sent in the same write)
    });
  } catch (e) { if (!wr) drop(); throw e; }
  if (!ok) { drop(); if (kept) return kept; oFail_('STALE'); }
  oBinNow_(bin, ids); // makePdf logs the PDF line itself (live r37b: a second line was written as the script owner)
  oSentAfter_(env.db() || db, M[0], key, fl);
  return { url: url, doc: String(r.doc || '') };
}
function officeInvPdf(token, no) { officeGate_(token, null); return oArPdf_(token, 'Invoice', no); }
function officeRcPdf(token, id) { officeGate_(token, null); return oArPdf_(token, 'Receipt', id); }
function officePiPdf(token, no) { officeGate_(token, null); return oArPdf_(token, 'PI', no); }
// ----------------------------------------------------------------- Batch 1 (29 Nov, user 28 Nov 23:17): every document in the office screens = PDF, Print, Email, Cancel
// officeDocEmail(token, what, no, o)   what = Invoice | Receipt | PI | Challan; o = {to, cc, note}; to blank = the customer's email on file.
//   The PDF as it prints now (made first if needed), sent from the company account (QF3 sender, signature = company), Log line;
//   a Draft invoice becomes Sent. Codes: BADINPUT|to/cc/message, NOEMAIL (no address on file), SENTNOW (sent a moment ago), LIMIT (30 a day per login).
// officeQuoteCancel(token, no, why)    SC Staff+ / Director: a quote with no live contract, not Accepted / Lost / Expired / Cancelled -> Cancelled + reason.
var ODE_T_ = { PO: ['Purchase order', 'POs', 'PONo', 'SupID'], Invoice: ['Invoice', 'Invoices', 'InvNo', 'CustID'], Receipt: ['Money receipt', 'Payments', 'PayID', 'PartyID'], PI: ['Proforma invoice', 'Proformas', 'PINo', 'CustID'], Challan: ['Challan', 'Challans', 'ChallanNo', ''] };
function oDeCust_(db, what, no) {
  var t = ODE_T_[what], r = find(db.rows(t[1]), t[2], no) || {}, id = t[3] ? String(r[t[3]] || '') : '';
  if (what === 'Challan') { var j = blank(r.JobNo) ? (blank(r.QuoteNo) ? null : find(db.rows('Quotes'), 'QuoteNo', r.QuoteNo)) : find(db.rows('Jobs'), 'JobNo', r.JobNo); id = j ? String(j.CustID || '') : ''; }
  return (what === 'PO' ? find(db.rows('Suppliers'), 'SupID', id) : find(db.rows('Customers'), 'CustID', id)) || {}; // Batch 10: a PO goes to its supplier
}
function officeDocEmail(token, what, no, o) {
  var L = officeGate_(token, null), L0 = L, t = ODE_T_[typeof what === 'string' && oHas_(ODE_T_, what) ? what : oFail_('BADINPUT|document')], a0 = oAcc_(L0), env0 = oEnv_(), db0 = env0.db(); if (!db0) oFail_('BUSY');
  var can = what === 'PO' ? oB10Can_ : what === 'Challan' ? function (a) { return oChCan_(a, String(oChRow_(env0.db() || db0, no).Kind)); } : what === 'PI' ? OAR_PDF_.PI[4] : oArCan_;
  if (!can(a0)) oFail_('NOACCESS');
  o = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  var list = function (s, w) { if (s != null && typeof s !== 'string') oFail_('BADINPUT|' + w); var x = qf3List_(String(s || '').slice(0, 2000)).map(function (e) { return e.toLowerCase(); });
    if (x.length > 10 || !x.every(function (e) { return e.length <= 120 && QF3_RE_.test(e); })) oFail_('BADINPUT|' + w); return x; };
  var to = list(o.to, 'to'), cc = list(o.cc, 'cc'), note = o.note == null ? '' : o.note;
  if (typeof note !== 'string' || note.length > 2000) oFail_('BADINPUT|message');
  note = note.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();
  var own = oB21Body_(o), r0 = what === 'Challan' ? oChRow_(db0, no) : OAR_PDF_[what][2](db0, no); // NOTFOUND first
  var wasD = ['PO', 'Invoice', 'Note'].indexOf(what) >= 0 && (blank(r0.Status) || String(r0.Status) === 'Draft'); // B35: read before the PDF is made (its PDF turns a Draft Sent, so the Draft -> Sent test below no longer sees Draft)
  if (what === 'Receipt') oArRcLive_(r0); else if (what !== 'Challan' && String(r0.Status) === 'Cancelled') oFail_('INVSTATE|Cancelled');
  if (!to.length) { to = qf3List_(oUncell_(oDeCust_(db0, what, no).Email)).map(function (e) { return e.toLowerCase(); }).filter(function (e) { return QF3_RE_.test(e); }).slice(0, 10); if (!to.length) oFail_('NOEMAIL'); }
  var pdf = what === 'PO' ? officePoPdf(token, no) : what === 'Challan' ? officeChallanPdf(token, no) : what === 'PI' ? officePiPdf(token, no) : oArPdf_(token, what, no), url = String(pdf && pdf.url || ''); if (!url) oFail_('NOPDF');
  var rev0 = num(r0.Rev) || 0, rt = { Invoice: ['Invoices', 'InvNo'], Receipt: ['Payments', 'PayID'], Note: ['Notes', 'NoteNo'], PI: ['Proformas', 'PINo'], PO: ['POs', 'PONo'] }[what];
  return oStW_(token, can, function (env, db, L) {
    var k = 'ODE:' + what + ':' + no; if (env.cget(k)) oFail_('SENTNOW');
    if (rt) { var cur = find(db.rows(rt[0]), rt[1], no); if (cur && (num(cur.Rev) || 0) !== rev0) oFail_('STALE'); } // a correction landed after the PDF was picked: nothing is sent, AfterSent stays set
    var day = Math.floor((env.now() + 216e5) / 864e5), mk = 'OQM:' + L.email, sent = env.get(mk); if (!sent || sent.d !== day) sent = { d: day, n: 0 }; if (sent.n >= 30) oFail_('LIMIT'); // the Gmail count shared with quote emails
    var m = qf3Mail_(), co = co_(db), fr = qf3From_(m), cu = oDeCust_(db, what, no), who = oUncell_(cu.ContactPerson).trim();
    var lb = what === 'Note' ? (String((find(db.rows('Notes'), 'NoteNo', no) || {}).Kind) === 'CN' ? 'Credit note' : 'Debit note') : t[0]; // B12
    var body = own != null ? own + '\n\n' + qf3Sig_(db) : 'Dear ' + (who || 'Sir / Madam') + ',\n\nPlease find attached our ' + lb.toLowerCase() + ' ' + no + '.' + (note ? '\n\n' + note : '') + '\n\nBest regards,\n\n' + qf3Sig_(db); // B21: the message typed in the box
    var opts = { attachments: [m.blob(url)], name: co.name }; if (cc.length) opts.cc = cc.join(','); if (fr.from) opts.from = fr.from; if (fr.replyTo) opts.replyTo = fr.replyTo;
    m.send(to.join(','), lb + ' ' + no + ' — ' + co.name, body, opts);
    env.cput(k, 1, 60); env.put(mk, { d: day, n: sent.n + 1 });
    var o2 = { to: to }, w;
    try { if (what === 'PO') { var po = find(db.rows('POs'), 'PONo', no); if (po && String(po.Status || 'Draft') === 'Draft') { db.update('POs', po, { Status: 'Sent' }); o2.st = 'Sent'; } po = find(db.rows('POs'), 'PONo', no); if (po && String(po.AfterSent) === 'Yes') db.update('POs', po, { AfterSent: '' }); }
      if (what === 'Invoice') { var i = find(db.rows('Invoices'), 'InvNo', no); if (i && String(i.Status) === 'Draft') { db.update('Invoices', i, { Status: 'Sent' }); refreshDoc(db, 'INV', no); o2.st = String(find(db.rows('Invoices'), 'InvNo', no).Status); } }
      if (what === 'PI') { var pe = find(db.rows('Proformas'), 'PINo', no); if (pe && String(pe.AfterSent) === 'Yes') db.update('Proformas', pe, { AfterSent: '' }); } // B31: resent = no longer 'corrected after sending'
      if (what === 'Note') { var nt = find(db.rows('Notes'), 'NoteNo', no); if (nt && String(nt.Status || 'Draft') === 'Draft') { db.update('Notes', nt, { Status: 'Sent' }); o2.st = 'Sent'; } }
      if (what === 'Invoice') { var ie = find(db.rows('Invoices'), 'InvNo', no); if (ie && String(ie.AfterSent) === 'Yes') db.update('Invoices', ie, { AfterSent: '' }); } // B32: resent = no longer 'corrected after sending'
      if (what === 'Receipt') { var re = find(db.rows('Payments'), 'PayID', no); if (re && String(re.AfterSent) === 'Yes') db.update('Payments', re, { AfterSent: '' }); }
      if (what === 'Note') { var ne = find(db.rows('Notes'), 'NoteNo', no); if (ne && String(ne.AfterSent) === 'Yes') db.update('Notes', ne, { AfterSent: '' }); }
      if (!o2.st && wasD) { var tt = { PO: ['POs', 'PONo'], Invoice: ['Invoices', 'InvNo'], Note: ['Notes', 'NoteNo'] }[what], rr = find(db.rows(tt[0]), tt[1], no); if (rr && String(rr.Status) === 'Sent') o2.st = 'Sent'; }
      w = oCtLog_(db, lb + ' emailed', no, ('To ' + to.join(', ') + (cc.length ? ' · Cc ' + cc.join(', ') : '')).slice(0, 480)); } catch (e) { w = 'LOG'; }
    if (w) o2.warn = w; return o2;
  });
}
function officeQuoteCancel(token, no, why) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) {
    var q = oQRow_(db, no), n = String(q.QuoteNo), st = String(q.Status || 'Draft');
    if (OQ_CLOSED_.indexOf(st) >= 0 || st === 'Accepted') oFail_('QSTATE|' + st);
    var j = db.rows('Jobs').filter(function (x) { return String(x.QuoteNo) === n && String(x.Status) !== 'Cancelled'; })[0]; if (j) oFail_('QJOB|' + String(j.JobNo)); // its contract / job first
    var r = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    if (db.ensureColumn('Quotes', 'CancelReason') && db.ss) { var sh = db.sheet('Quotes'), c = db.headers('Quotes').indexOf('CancelReason') + 1; sh.getRange(2, c, Math.max(sh.getMaxRows() - 1, 1), 1).clearDataValidations(); }
    db.update('Quotes', q, { Status: 'Cancelled', CancelReason: oCell_(r) });
    var w = oCtLog_(db, 'Quote cancelled', n, r); return w ? { no: n, warn: w } : { no: n };
  });
}
// ----------------------------------------------------------------- Batch 3 (29 Nov): SC › Project track record
// Own rows come live from the contracts (oCtLive_ jobs): client, project, scope (quote subject, else the job type), start year = first posted delivery
// challan (else the order date), end year = last posted return (else last delivery) once Completed, status auto (job Off-hire / Closed / Completed, or a
// Sale with a posted delivery = Completed, else Ongoing), amount = the contract value (money logins only). Tab TrackRecord holds what a person typed:
// an Own row = overrides for one job (blank = auto, Hide), a Partner row = a strategic partner's (Edipro group) project. Nothing in other modules changes.
// officeTrackList(token)        -> {can, money, rows: [{id, src, job, partner, client, project, scope, from, to, status, amount, cur, hide, ev, auto}]}
// officeTrackSave(token, d)     d = {id | job, src, partner, client, project, scope, from, to, status, amount, cur, hide, ev} -> {id}
// officeTrackDel(token, id, ev) partner row -> removed; own row -> back to auto
// officeTrackPdf(token, o)      o = {amounts, partners, hidden} -> {url, doc} (amounts only for money logins)
// See: SC 1+ / Director. Edit: SC 2+ / Director. Codes: NOACCESS, BUSY, BADINPUT|field, NOTFOUND, STALE, NOTHING.
var OTR_T_ = 'TrackRecord', OTR_H_ = ['TRID', 'Src', 'JobNo', 'Partner', 'Client', 'Project', 'Sector', 'Scope', 'StartYear', 'EndYear', 'Status', 'Amount', 'Currency', 'Hide', 'Removed', 'Notes', 'MadeBy', 'UpdatedAt', 'ScaffType']; // B9: + ScaffType (own row = override of the quote's, partner row = its type)
var OTR_ST_ = ['Ongoing', 'Completed', 'Upcoming'], OTR_DONE_ = ['Off-hire', 'Closed', 'Completed'], OTR_CUR_ = ['BDT', 'SGD', 'USD', 'CNY', 'EUR'], OTR_PARTNERS_ = ['Edipro E&C', 'Edipro Services', 'Pro25 Services', 'Edipro group']; // user list 29 Nov
var OTR_COLS_ = ['ref', 'client', 'project', 'sector', 'scope', 'period', 'status', 'amount']; // B7: columns (B27: scaffold type only on the quote) the user can tick (screen + PDF)
var OTR_OPT_ = null; // officeTrackPdf -> specTrack_ options for one render
function oTrSetup_(db) { if (!db.hasTab(OTR_T_)) db.ensureTab(OTR_T_, OTR_H_); else OTR_H_.forEach(function (c) { db.ensureColumn(OTR_T_, c); }); }
function oTrRows_(db) { return db.hasTab(OTR_T_) ? db.rows(OTR_T_).filter(function (r) { return !blank(r.TRID) && String(r.Removed) !== 'Yes'; }) : []; }
function oTrYear_(v) { if (v instanceof Date) return isNaN(v.getTime()) ? null : v.getFullYear(); var m = oUncell_(v).match(/\b(19|20)\d\d\b/); return m ? Number(m[0]) : null; }
function oTrEv_(r) { return r ? oQHash_(OTR_H_.filter(function (c) { return c !== 'ScaffType' || !blank(r[c]); }).map(function (c) { var v = r[c]; return v instanceof Date ? v.getTime() : String(v == null ? '' : v); }).join('|')) : 0; }
function oTrAuto_(db) { // job -> auto entry (contracts only; a cancelled contract is no track record)
  var cus = {}, sites = {}, qs = {}, ch = {}, out = {}, def = oD10Def_(db); // D10: sector = the quote's, else the default
  db.rows('Customers').forEach(function (c) { cus[String(c.CustID)] = c; });
  db.rows('Sites').forEach(function (s) { sites[String(s.SiteID)] = s; });
  db.rows('Quotes').forEach(function (q) { qs[String(q.QuoteNo)] = q; });
  db.rows('Challans').forEach(function (c) { if (String(c.Status) !== 'Posted' || blank(c.JobNo)) return; var y = oTrYear_(c.ChallanDate), k = String(c.JobNo), o = ch[k] || (ch[k] = { d0: null, d1: null, r1: null });
    if (y == null) return; if (c.Kind === 'Delivery' || c.Kind === 'Sale') { o.d0 = o.d0 == null ? y : Math.min(o.d0, y); o.d1 = o.d1 == null ? y : Math.max(o.d1, y); } else if (c.Kind === 'Return') o.r1 = o.r1 == null ? y : Math.max(o.r1, y); });
  db.rows('Jobs').forEach(function (j) {
    if (blank(j.JobNo) || !oCtLive_(j)) return;
    var n = String(j.JobNo), q = qs[String(j.QuoteNo == null ? '' : j.QuoteNo)] || null, s = sites[String(j.SiteID)] || null, c = ch[n] || {}, ty = String(j.JobType || (q ? oQType_(q) : ''));
    var done = OTR_DONE_.indexOf(String(j.Status)) >= 0 || (ty === 'Sale' && c.d0 != null), from = c.d0 != null ? c.d0 : null; // B7 (user 29 Nov 16:02): start = first posted delivery, end = last posted return; nothing delivered yet = Upcoming
    var to = done ? (c.r1 != null ? c.r1 : c.d1 != null ? c.d1 : from) : null, v = null; try { v = oCtValue_(db, j, q); } catch (e) { v = null; }
    var pj = s ? oUncell_(s.Project).trim() : '', code = oTrCode_(pj), loc = s ? oUncell_(s.Address).trim() : '', sub = q ? oUncell_(q.Subject).trim() : ''; // user 29 Nov 14:01: project name, never the client's ref / quote no.
    if (code && sub) sub = sub.split(pj).join('').replace(/[\s\u2014\u2013\-:,·|]+$/, '').replace(/^[\s\u2014\u2013\-:,·|]+/, '').trim();
    var prj = pj && !code ? pj : loc || (sub && !oTrCode_(sub) ? sub : '');
    out[n] = { job: n, client: oUncell_((cus[String(j.CustID)] || {}).Name || j.CustID), project: prj,
      scope: sub && sub !== prj ? sub : (ty ? ty + ' scaffolding' : ''), from: from, to: to, status: done ? 'Completed' : from == null ? 'Upcoming' : 'Ongoing', amount: v, cur: 'BDT', sc: oB9Sc_(q), sector: oD10Sec_(q) || def };
  });
  return out;
}
function oTrCode_(t) { t = String(t || '').trim(); return !!t && /\d/.test(t) && /^[A-Za-z0-9\/\-_.&#]+$/.test(t) && /[\/\-_#]|^[A-Za-z]{1,6}\d{3,}/.test(t); } // a reference / quote no. (EMH000921/1, CAE/Q/2026/007), not a project name
function oTrNum_(v) { return blank(v) || !isFinite(num(v)) ? null : num(v); }
function oTrKey_(x) { return x.src === 'Own' ? 'J:' + x.job : 'P:' + x.id; } // B7: row key for include / exclude (PDF)
function oTrStNow_(typed, auto, from, to, now) { // B7: status moves on by itself; a typed Completed stays, a typed Ongoing / Upcoming follows its years
  if (typed === 'Completed' || auto === 'Completed') return 'Completed';
  if (to != null && to < now) return 'Completed';
  if (from != null && from > now) return 'Upcoming';
  if (typed === 'Upcoming' && from == null) return 'Upcoming';
  if (typed) return 'Ongoing';
  return auto || 'Ongoing';
}
function oTrList_(db, M, all) { // merged list, own first (newest start first), then partner; all = hidden rows too
  var au = oTrAuto_(db), ov = {}, rows = [], now = oTrYear_(new Date(oEnv_().now()));
  oTrRows_(db).forEach(function (r) { if (r.Src === 'Own' && !blank(r.JobNo)) ov[String(r.JobNo)] = r; });
  var pick = function (r, k, a) { return r && !blank(r[k]) ? (typeof a === 'number' || a == null && /Year$/.test(k) ? oTrYear_(r[k]) : oUncell_(r[k])) : a; };
  Object.keys(au).forEach(function (n) { var a = au[n], r = ov[n] || null;
    var o = { id: r ? String(r.TRID) : '', src: 'Own', job: n, partner: '', client: pick(r, 'Client', a.client), project: pick(r, 'Project', a.project), sector: pick(r, 'Sector', a.sector), scope: pick(r, 'Scope', a.scope),
      from: r && !blank(r.StartYear) ? oTrYear_(r.StartYear) : a.from, to: r && !blank(r.EndYear) ? oTrYear_(r.EndYear) : a.to, status: r && OTR_ST_.indexOf(String(r.Status)) >= 0 ? oTrStNow_(String(r.Status), a.status, blank(r.StartYear) ? null : oTrYear_(r.StartYear), blank(r.EndYear) ? null : oTrYear_(r.EndYear), now) : a.status,
      hide: !!r && String(r.Hide) === 'Yes', ev: oTrEv_(r), sc: r && oB9Sc_(r) ? oB9Sc_(r) : a.sc, auto: { client: a.client, project: a.project, sector: a.sector, scope: a.scope, from: a.from, to: a.to, status: a.status, sc: a.sc } };
    if (o.status === 'Ongoing' && !(r && !blank(r.EndYear))) o.to = null;
    if (M) { o.amount = r && oTrNum_(r.Amount) != null ? oTrNum_(r.Amount) : a.amount; o.cur = r && !blank(r.Currency) ? String(r.Currency) : 'BDT'; o.auto.amount = a.amount; }
    if (all || !o.hide) rows.push(o); });
  oTrRows_(db).forEach(function (r) { if (r.Src !== 'Partner') return;
    var o = { id: String(r.TRID), src: 'Partner', job: '', partner: oUncell_(r.Partner), client: oUncell_(r.Client), project: oUncell_(r.Project), sector: oUncell_(r.Sector), scope: oUncell_(r.Scope), from: oTrYear_(r.StartYear), to: oTrYear_(r.EndYear),
      status: oTrStNow_(OTR_ST_.indexOf(String(r.Status)) >= 0 ? String(r.Status) : '', '', oTrYear_(r.StartYear), oTrYear_(r.EndYear), now), hide: String(r.Hide) === 'Yes', ev: oTrEv_(r), sc: oB9Sc_(r), st0: OTR_ST_.indexOf(String(r.Status)) >= 0 ? String(r.Status) : '' };
    if (M) { o.amount = oTrNum_(r.Amount); o.cur = blank(r.Currency) ? 'BDT' : String(r.Currency); }
    if (all || !o.hide) rows.push(o); });
  var yr = function (x) { return x.from == null ? 0 : x.from; };
  var so = { Upcoming: 0, Ongoing: 1, Completed: 2 };
  rows.sort(function (a, b) { return a.src !== b.src ? (a.src === 'Own' ? -1 : 1) : (so[a.status] - so[b.status]) || (yr(b) - yr(a)) || a.client.localeCompare(b.client); });
  return rows;
}
function oTrSee_(a) { return oIsDir_(a) || (a.SC || 0) >= 1; }
function officeTrackList(token) {
  var L = officeGate_(token, OQ_NEED_), a = oAcc_(L), M = oCanSeeMoney_(a), env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY');
  return { can: oQCan_(a), money: M, rows: oTrList_(db, M, true), partners: OTR_PARTNERS_, curs: OTR_CUR_, now: oTrYear_(new Date(env.now())) };
}
function oTrYr_(v, what, now) { if (v == null || v === '') return ''; var y = Number(v); if (!(y === Math.floor(y) && y >= 1990 && y <= now + 10)) oFail_('BADINPUT|' + what); return y; } // upcoming work (user list: 2027-2030)
function oTrTx_(v, max, what, need) { return v == null || (typeof v === 'string' && !v.trim()) ? (need ? oFail_('BADINPUT|' + what) : '') : oCell_(oQeTxt_(v, max, what, need)); }
function officeTrackSave(token, d) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) {
    d = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    var M = oCanSeeMoney_(oAcc_(L)), now = oTrYear_(new Date(env.now())), src = d.src === 'Partner' ? 'Partner' : d.src === 'Own' ? 'Own' : oFail_('BADINPUT|source');
    oTrSetup_(db);
    var r = null, id = typeof d.id === 'string' ? d.id : '';
    if (id) { r = find(db.rows(OTR_T_), 'TRID', id); if (!r || String(r.Removed) === 'Yes' || String(r.Src) !== src) oFail_('NOTFOUND'); if (Number(d.ev) !== oTrEv_(r)) oFail_('STALE'); }
    var job = '';
    if (src === 'Own') { job = oQNo_(d.job); var j = job ? find(db.rows('Jobs'), 'JobNo', job) : null; if (!j || !oCtLive_(j)) oFail_('NOTFOUND');
      var o2 = oTrRows_(db).filter(function (x) { return x.Src === 'Own' && String(x.JobNo) === job; })[0]; if (o2 && (!r || String(o2.TRID) !== String(r.TRID))) { r = o2; if (Number(d.ev) !== oTrEv_(r)) oFail_('STALE'); } }
    else if (!id && Number(d.ev || 0) !== 0) oFail_('STALE');
    var need = src === 'Partner', p = { Src: src, JobNo: job, Partner: src === 'Partner' ? oTrTx_(d.partner, 80, 'partner', true) : '',
      Client: oTrTx_(d.client, 120, 'client', need), Project: oTrTx_(d.project, 160, 'project', need), Sector: oTrTx_(d.sector, 80, 'sector', false), Scope: oTrTx_(d.scope, 200, 'scope', false),
      StartYear: oTrYr_(d.from, 'start year', now), EndYear: oTrYr_(d.to, 'end year', now), Status: d.status == null || d.status === '' ? '' : OTR_ST_.indexOf(d.status) >= 0 ? d.status : oFail_('BADINPUT|status'),
      Hide: d.hide === true ? 'Yes' : '', MadeBy: L.email, UpdatedAt: new Date(env.now()) };
    var sc9 = oB9Arg_(d); if (sc9 != null) p.ScaffType = sc9; else if (r) p.ScaffType = oB9Sc_(r); else p.ScaffType = ''; // B9
    if (p.StartYear !== '' && p.EndYear !== '' && p.EndYear < p.StartYear) oFail_('BADINPUT|end year');
    if (p.Status === 'Completed' && p.StartYear !== '' && p.StartYear > now) oFail_('BADINPUT|status');
    if (M) { var am = d.amount; p.Amount = am == null || am === '' ? '' : (typeof am === 'number' && isFinite(am) && am >= 0 && am < 1e13 ? r2(am) : oFail_('BADINPUT|amount'));
      p.Currency = d.cur == null || d.cur === '' ? '' : OTR_CUR_.indexOf(d.cur) >= 0 ? d.cur : oFail_('BADINPUT|currency'); } // a login without money keeps the amount as it was
    oQeRate_(env, L);
    if (r) { db.update(OTR_T_, r, p); id = String(r.TRID); }
    else { id = 'TR-' + pad(db.rows(OTR_T_).length + 1, 4); while (find(db.rows(OTR_T_), 'TRID', id)) id = 'TR-' + pad(Number(id.slice(3)) + 1, 4); p.TRID = id; db.insert(OTR_T_, p); }
    var w = oCtLog_(db, 'Track record', id, (src === 'Own' ? job : oUncell_(p.Project)) + (p.Hide ? ' (hidden)' : ''));
    return w ? { id: id, warn: w } : { id: id };
  });
}
function officeTrackDel(token, id, ev) {
  officeGate_(token, OQ_NEED_);
  return oQW_(token, function (env, db, L) {
    var r = typeof id === 'string' && id && db.hasTab(OTR_T_) ? find(db.rows(OTR_T_), 'TRID', id) : null;
    if (!r || String(r.Removed) === 'Yes') oFail_('NOTFOUND'); if (Number(ev) !== oTrEv_(r)) oFail_('STALE');
    oQeRate_(env, L); db.update(OTR_T_, r, { Removed: 'Yes', MadeBy: L.email, UpdatedAt: new Date(env.now()) });
    var w = oCtLog_(db, 'Track record', String(id), r.Src === 'Own' ? String(r.JobNo) + ': back to auto' : 'removed'); return w ? { ok: true, warn: w } : { ok: true };
  });
}
function oTrPer_(x) { return x.from == null ? '—' : x.from + (x.to != null && x.to !== x.from ? ' – ' + x.to : x.status === 'Ongoing' ? ' – ongoing' : '') + (x.status === 'Upcoming' ? ' (upcoming)' : ''); }
function oTrAmt_(x) { if (x.amount == null) return '—'; if (!x.cur || x.cur === 'BDT') return tk(x.amount); var v = r2(x.amount), p = (v % 1 ? v.toFixed(2) : String(v)).split('.'); return x.cur + ' ' + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (p[1] ? '.' + p[1] : ''); } // live 29 Nov: SGD in thousands (lakh grouping only for Tk)
function specTrack_(db) {
  var o = OTR_OPT_ || {}, A = !!o.amounts, rows = oTrList_(db, A, false).filter(function (x) { return !(o.skip || {})[oTrKey_(x)]; }), own = rows.filter(function (x) { return x.src === 'Own'; }), par = o.partners === false ? [] : rows.filter(function (x) { return x.src === 'Partner'; });
  var day = o.day || oDayOf_(Date.now()), b = [{ t: 'title', text: 'PROJECT TRACK RECORD', sub: oUncell_(S(db, 'CompanyName', 'Core Access Engineering Ltd.')) + ' · as of ' + longDate(oDayCell_(day)) }];
  var C = Array.isArray(o.cols) ? OTR_COLS_.filter(function (k) { return o.cols.indexOf(k) >= 0 && (k !== 'amount' || A); }) : null;
  if (C && !C.length) C = ['client'];
  var gridC = function (list, part) { // B7: the columns ticked on the screen; No. fixed 26 pt, the rest share 456 pt sized to their text (live 29 Nov: fixed weights broke words, 2 pages)
    var hd = { ref: part ? 'Partner' : 'Job no.', client: 'Client', project: 'Project / site', type: 'Type', sector: 'Sector', scope: 'Scope', period: 'Period', status: 'Status', amount: 'Amount' };
    var val = function (x, k) { return k === 'ref' ? (part ? x.partner : x.job) : k === 'period' ? (C.indexOf('status') >= 0 ? oTrPer_(x).replace(/ \(upcoming\)$/, '') : oTrPer_(x)) : k === 'amount' ? oTrAmt_(x) : k === 'type' ? (x.sc || '').replace(/ scaffold$/, '') : String(x[k] == null ? '' : x[k]); }; // B9: type = Ringlock / Tubular / Frame / Aluminium + its picture
    var rows = list.map(function (x, i) { return [String(i + 1)].concat(C.map(function (k) { return val(x, k); })); });
    var em = function (t, b) { var w = 0; String(t).split('').forEach(function (ch) { w += /[il.,:;'|!]/.test(ch) ? 0.24 : /[jtfr\/\-\s()\[\]]/.test(ch) ? 0.31 : /[mwMW]/.test(ch) ? 0.85 : /[A-Z&]/.test(ch) ? 0.7 : 0.56; }); return w * (b ? 1.08 : 1); }; // Helvetica-like widths (em)
    var fit = function (sz, pad) { var mn = [], wa = []; C.forEach(function (k, c) { var lw = Math.max.apply(null, hd[k].split(' ').map(function (wd) { return em(wd, true); })), lt = 0;
        rows.forEach(function (r) { var v = String(r[c + 1]); lt = Math.max(lt, Math.min(em(v), 16)); v.split(/\s+/).forEach(function (wd) { lw = Math.max(lw, em(wd)); }); if (k === 'amount' || k === 'ref' && !part || k === 'period') lw = Math.max(lw, em(v)); });
        var pw = k === 'type' ? OB9_PIC_ + 3 : 0; mn.push(lw * sz + pad + 2 + pw); wa.push(Math.max(lt, lw) * sz + pad + 2 + pw); }); return { mn: mn, wa: wa, sz: sz, pad: pad, sum: mn.reduce(function (a, b) { return a + b; }, 0) }; };
    var F = fit(8.5, 12); if (F.sum > 456) F = fit(7.5, 8); if (F.sum > 456) F = fit(7, 6);
    var mn = F.mn, wa = F.wa, sm = F.sum, ws;
    if (sm >= 456) ws = mn.map(function (m) { return 456 * m / sm; });
    else { var ex = 456 - sm, gw = wa.map(function (w, c) { return w - mn[c]; }), sg = gw.reduce(function (a, b) { return a + b; }, 0);
      ws = mn.map(function (m, c) { return m + ex * (sg > 0 ? gw[c] / sg : m / sm); }); }
    var left = 456, cols = [{ h: 'No.', w: 26, al: 'C' }];
    C.forEach(function (k, c) { var w = c === C.length - 1 ? left : Math.floor(ws[c]); left -= w; var o2 = { h: hd[k], w: w }; if (k === 'amount') o2.al = 'R'; else if (k === 'period' || k === 'status') o2.al = 'C'; cols.push(o2); });
    var g = { t: 'grid', cols: cols, rows: rows }; if (F.sz !== 8.5) { g.size = F.sz; g.pad = [3, 3, F.pad / 2, F.pad / 2]; }
    var tc = C.indexOf('type'), px = tc < 0 ? [] : list.map(function (x) { return x.sc ? 'b9:' + x.sc : ''; }); if (px.some(function (f) { return f; })) { g.pics = px; g.picCol = tc + 1; g.picW = OB9_PIC_; g.picH = OB9_PIC_; } // B9
    return g; };
  var grid = C ? gridC : function (list, part) { // widths (pt) sum to 482: No, Client, Project, Sector, Scope, [Partner], Period, [Amount]
    var w = part ? (A ? [26, 68, 64, 70, 60, 58, 56, 80] : [26, 90, 84, 74, 64, 66, 78, 0]) : (A ? [26, 94, 92, 50, 92, 0, 56, 72] : [26, 108, 110, 62, 106, 0, 70, 0]); // live 29 Nov: Petrochemical / Subcontract / SGD 10,000,000 on one line
    var cols = [{ h: 'No.', w: w[0], al: 'C' }, { h: 'Client', w: w[1] }, { h: 'Project / site', w: w[2] }, { h: 'Sector', w: w[3] }, { h: 'Scope', w: w[4] }];
    if (part) cols.push({ h: 'Partner', w: w[5] }); cols.push({ h: 'Period', w: w[6], al: 'C' }); if (A) cols.push({ h: 'Amount', w: w[7], al: 'R' });
    return { t: 'grid', cols: cols, rows: list.map(function (x, i) { var r = [String(i + 1), x.client, x.project, x.sector || '', x.scope]; if (part) r.push(x.partner); r.push(oTrPer_(x)); if (A) r.push(oTrAmt_(x)); return r; }) }; };
  var cnt = function (l) { return l.length + ' project' + (l.length === 1 ? '' : 's'); }; // live 29 Nov: one-line headings (the Period column shows ongoing / upcoming)
  b.push({ t: 'h', text: 'Our projects · ' + cnt(own) + (A ? ' · amounts in BDT unless shown otherwise' : '') }); b.push(own.length ? grid(own, false) : { t: 'p', text: 'No projects yet.', size: 9 }); // live 29 Nov: no separate note line (page-2 spill)
  if (par.length) { b.push({ t: 'h', text: 'Strategic partner (Edipro group, Singapore) · ' + cnt(par) }); b.push(grid(par, true)); }
  return { kind: 'Jobs', key: 'JobNo', id: '', folder: 'Track record', file: 'CAE Track Record ' + day, docTitle: 'Project Track Record', docNo: 'TR-' + day, blocks: b };
}
if (typeof PDF_SPECS === 'object' && PDF_SPECS) PDF_SPECS.Track = oSgWrap_('Track', oCtlWrap_('Track', specTrack_));
function officeTrackPdf(token, o) {
  var L = officeGate_(token, OQ_NEED_), a = oAcc_(L), M = oCanSeeMoney_(a), env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY');
  o = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  var skip = {}; (Array.isArray(o.skip) ? o.skip : []).slice(0, 2000).forEach(function (k) { if (typeof k === 'string' && k.length <= 80) skip[k] = true; });
  if (!oTrList_(db, false, false).filter(function (x) { return !skip[oTrKey_(x)] && (x.src === 'Own' || o.partners !== false); }).length) oFail_('NOTHING');
  var st = QF5_STUB_ || {}, prev = OQ_ACT_, k = OTR_OPT_, r;
  var cols = Array.isArray(o.cols) ? OTR_COLS_.filter(function (k) { return o.cols.indexOf(k) >= 0; }) : null;
  OTR_OPT_ = { amounts: M && (cols ? cols.indexOf('amount') >= 0 : o.amounts === true), partners: o.partners !== false, day: oDayOf_(env.now()), cols: cols, skip: skip }; OQ_ACT_ = 'office:' + L.email;
  try { r = (st.make || makePdf)(db, 'Track', '', { noLink: true }); } finally { OTR_OPT_ = k; OQ_ACT_ = prev; }
  return { url: String(r && r.url || ''), doc: String(r && r.doc || '') };
}
var OFFICE_WEB_API_ = ['doGet', 'officeLogin', 'officeMe', 'officeLogout', // later screens add theirs (each starts with officeGate_)
  'officeUsersList', 'officeStaffList', 'officeUserSave', 'officeUserReset', 'officeUserBlock', 'officeUserSignOutAll',
  'officeDocList', 'officeDocSave', 'officeDocRevise', 'officeDocStatus',
  'officeQuoteList', 'officeQuoteGet', 'officeQuoteTerm', 'officeQuotePdf', 'officeQuoteEmail', 'officePdfWhere',
  'officeQuoteForm', 'officeCustomerAdd', 'officeSiteAdd', 'officeQuoteSave',
  'officeCustList', 'officeCustGet', 'officeCustomerSave', 'officeSiteSave',
  'officeContractList', 'officeContractGet', 'officeContractMake', 'officeContractSave', 'officeContractFab', 'officePiCorrect', 'officePiRevise', 'officeContractCorrect', 'officeContractAdvance', 'officeContractCancel',
  'officeStockList', 'officeStockItem', 'officeItemSave', 'officeStockOpening', 'officeLocList', 'officeLocSave',
  'officeChallanList', 'officeChallanGet', 'officeChallanSave', 'officeChallanPost', 'officeChallanReopen', 'officeChallanCancel', 'officeChallanPdf',
  'officeAcList', 'officeBillSave', 'officeBillCancel', 'officePaySave', 'officePayCancel', 'officePayCleared', 'officeSupSave', 'officeSupActive', // B13
  'officeArList', 'officeInvGet', 'officeInvMake', 'officeInvSend', 'officeInvCancel', 'officeInvPdf', 'officeRcSave', 'officeRcAlloc', 'officeRcM66', 'officeRcCheque', 'officeRcCancel', 'officeRcPdf', 'officePiPdf', 'officeDocEmail', 'officeQuoteCancel',
  'officeSigGet', 'officeSigSave', 'officeSigRemove', 'officeStampGet', 'officeStampSave',
  'officeTrackList', 'officeTrackSave', 'officeTrackDel', 'officeTrackPdf',
  'officeWsList', 'officeStockIn', 'officeStockInCancel', 'officeProdSave', 'officeProdCancel', 'officeRepairSave', 'officeRepairCancel', 'officeScrapSale', 'officeScrapSaleCancel'];
var OFFICE_OPEN_ = { // triggers: run without a signed-in user only with a real event (JSON from a web page carries no methods)
  onOpen: function (e) { return !!(e && e.source && typeof e.source.getId === 'function'); },
  onEdit: function (e) { return !!(e && e.range && typeof e.range.getSheet === 'function'); },
  appSweep: function (e) { var u = e && e.triggerUid; return (typeof u === 'string' || typeof u === 'number') && String(u).length > 3 && oEnv_().triggerIds().indexOf(String(u)) >= 0; }
};
var OFFICE_DEPTH_ = 0;
var OFFICE_G_ = (function () { return this; })();
function oCallerOk_() { // the Google user at the keyboard is the user the script runs as (anonymous web callers: active = '')
  var w; try { w = oEnv_().who(); } catch (e) { return false; }
  var a = String(w && w.active || '').toLowerCase();
  return !!a && a === String(w.effective || '').toLowerCase();
}
function oTry_(fn, x) { try { return fn(x); } catch (e) { return false; } }
function oSkip_(k, f) { return typeof f !== 'function' || /_$/.test(k) || !!f.officeRaw_; } // private (not callable from a page) or already wrapped
function oWrap_(name, f) {
  var web = OFFICE_WEB_API_.indexOf(name) >= 0, trig = Object.prototype.hasOwnProperty.call(OFFICE_OPEN_, name) ? OFFICE_OPEN_[name] : null;
  var w = function () {
    if (OFFICE_DEPTH_ === 0) {
      if (web) { if (oUnguarded_(OFFICE_G_).length) throw new Error('NOACCESS'); } // a file after this one: fail closed
      else if (!(trig && oTry_(trig, arguments[0])) && !oCallerOk_()) throw new Error('NOACCESS');
    }
    OFFICE_DEPTH_++;
    try { return new.target ? Reflect.construct(f, arguments, new.target) : f.apply(this, arguments); } finally { OFFICE_DEPTH_--; if (OFFICE_DEPTH_ === 0) { try { b24Post_(); } catch (e) { /* TTL bounds it */ } } } // B24: bump the tabs written outside a lock
  };
  w.prototype = f.prototype; // new + instanceof keep working for constructors (SheetDb, MemDb)
  try { Object.defineProperty(w, 'name', { value: name }); } catch (e) { /* keep going */ }
  w.officeRaw_ = f;
  return w;
}
function oGuardAll_(G) {
  var n = 0;
  Object.keys(G).forEach(function (k) { var f = G[k]; if (!oSkip_(k, f)) { G[k] = oWrap_(k, f); n++; } });
  return n;
}
function oUnguarded_(G) { return Object.keys(G).filter(function (k) { return !oSkip_(k, G[k]); }); }

// ----------------------------------------------------------------- B24 (2 Dec): speed core — tab versions, read cache, results cache
// User 2 Dec: "fast loading and runtime as the db grows … don't unnecessarily recompute if not affected". Measured on TEST before (Executions,
// server s): officeMe 2.4-2.9 (= Apps Script start-up, the floor), quote list 2.7-3.8, supplier bills 2.0-5.1, invoices 4.2-4.8, receivables
// 5.2-8.4, VAT 2.4, challans 7.7-9.5, workshop 12.8. Nothing on the screens changes; same values, same rights.
//   - Tab versions: Script Property B24V:<tab> per DB tab, set to a new value whenever a sheet handle of the tab is taken outside a read
//     (W4d `wrote`: insert / update / uiPutRow_ / deletes / formulas / ensureTab ...), with every tab whose CALC formulas read it (closure,
//     as W4f); bumped once when marked (before the write) and again after the flush (lock end / end of the web call), so a read made in
//     between never stays cached. B24V:* = epoch (Web app menu › Speed cache: clear, after editing the DB by hand / connector); manual
//     edits in the sheet bump their tab (onEdit). Cached entries also expire after 6 h.
//   - Read cache: the values of a tab read by an office SheetDb (W4c tab read, W4d batch) kept in CacheService under tab + version (parts
//     <= 30 000 chars, MD5 checked), never inside a script lock (saves read the sheet), never for a tab this execution wrote.
//   - Results cache: officeB24(token, name, rest, have) runs the read-only list / report call `name` once per (call, arguments, login rights, day)
//     and the versions of exactly the tabs it read; unchanged = the stored result, without running it. A call that wrote, took a lock or
//     read through no traced SheetDb is not stored. have = the page's hash: unchanged = {same: 1} (no data sent).
var B24_ON_ = true, B24_TTL_ = 21600, B24_PART_ = 30000;
var B24_W_ = {}, B24_P_ = {}, B24_V_ = null, B24_RD_ = null, B24_X_ = 0;
var B24_EXTRA_ = { StockMoves: ['AppStock'], Items: ['AppStock'], Locations: ['AppStock'] }; // AppStock = one sheet formula over these
var B24_RC_ = ['officeQuoteList', 'officeCustList', 'officeCustGet', 'officeContractList', 'officeContractGet', 'officeStockList', 'officeLocList',
  'officeChallanList', 'officeAcList', 'officeArList', 'officeInvGet', 'officeTrackList', 'officeWsList', 'officePoList', 'officeRecvList', 'officeJobPl',
  'officeJobList', 'officeJobGet', 'officeSetGet', 'officeExpList', 'officeVatList', 'officeTrList', 'officeTrJob', 'officeTrProd', 'officeFaList',
  'officeFaGet', 'officeFaPl', 'officeDocList']; // read-only (traced: no Drive, no nonce, no session writes); officeQuoteGet / officeChallanGet / officeStockItem left out (PDF / Drive state)
function b24Close_(t) { // t + the tabs whose formulas read t
  var dep = oW4fDeps_(), out = {}, st = [String(t)];
  while (st.length) { var x = st.pop(); if (out[x]) continue; out[x] = 1; Object.keys(dep[x] || {}).concat(B24_EXTRA_[x] || []).forEach(function (y) { st.push(y); }); }
  return Object.keys(out);
}
function b24Bump_(tabs) {
  if (!tabs.length) return;
  var o = {}, v = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  tabs.forEach(function (t) { o['B24V:' + t] = v; if (B24_V_) B24_V_['B24V:' + t] = v; });
  try { PropertiesService.getScriptProperties().setProperties(o); } catch (e) { /* TTL bounds it */ }
  console.log('B24 bump ' + tabs.join(','));
}
function b24Mark_(t) { // a tab is (about to be) written
  if (!B24_ON_) return;
  if (B24_RD_) B24_X_++;
  var nw = b24Close_(t).filter(function (x) { var n = !B24_W_[x]; B24_W_[x] = 1; B24_P_[x] = 1; return n; });
  if (nw.length) b24Bump_(nw);
}
function b24Post_() { // after the flush: the written tabs bumped again
  var t = Object.keys(B24_P_); if (!t.length || !B24_ON_) return;
  B24_P_ = {};
  try { SpreadsheetApp.flush(); } catch (e) { /* bumped anyway */ }
  b24Bump_(t);
}
function b24Vers_() { if (!B24_V_) { try { B24_V_ = PropertiesService.getScriptProperties().getProperties() || {}; } catch (e) { return null; } } return B24_V_; }
function b24Ver_(t) { var V = b24Vers_(); return V ? String(V['B24V:' + t] || '0') + '.' + String(V['B24V:*'] || '0') : null; }
function b24Md5_(s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8)); }
function b24Put_(key, s) { // parts of <= B24_PART_ chars; the head = count:md5
  var n = Math.max(1, Math.ceil(s.length / B24_PART_)); if (n > 60) return false;
  var o = {}; o[key] = n + ':' + b24Md5_(s);
  for (var i = 0; i < n; i++) o[key + '#' + i] = s.slice(i * B24_PART_, (i + 1) * B24_PART_);
  try { CacheService.getScriptCache().putAll(o, B24_TTL_); return true; } catch (e) { return false; }
}
function b24Get_(keys) { // {key: string} for the whole, checked entries
  var c = CacheService.getScriptCache(), out = {}, h, p, parts = [];
  try { h = c.getAll(keys) || {}; } catch (e) { return out; }
  keys.forEach(function (k) { var n = parseInt(String(h[k] || ''), 10); for (var i = 0; i < n && n <= 60; i++) parts.push(k + '#' + i); });
  if (!parts.length) return out;
  try { p = c.getAll(parts) || {}; } catch (e) { return out; }
  keys.forEach(function (k) {
    var m = /^(\d+):(.+)$/.exec(String(h[k] || '')); if (!m) return;
    var s = ''; for (var i = 0; i < +m[1]; i++) { var x = p[k + '#' + i]; if (typeof x !== 'string') return; s += x; }
    if (b24Md5_(s) === m[2]) out[k] = s;
  });
  return out;
}
function b24HasDate_(v, n) { // a Date anywhere in a result (JSON would turn it into text: not stored)
  if (v instanceof Date) return true;
  if (!v || typeof v !== 'object' || n > 12) return false;
  if (Array.isArray(v)) { for (var i = 0; i < v.length; i++) if (b24HasDate_(v[i], n + 1)) return true; return false; }
  for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k) && b24HasDate_(v[k], n + 1)) return true;
  return false;
}
function b24Enc_(v) { // tab values -> text (dates kept)
  return JSON.stringify(v.map(function (r) { return r.map(function (c) { if (c instanceof Date) { if (isNaN(c.getTime())) throw new Error('date'); return { d: c.getTime() }; } return c; }); }));
}
function b24Dec_(s) { return JSON.parse(s).map(function (r) { return r.map(function (c) { return c && typeof c === 'object' ? new Date(c.d) : c; }); }); }
function b24TabOk_(db, t) { return B24_ON_ && !(OLK_.s > 0) && !B24_W_[t] && !!db && !!db.ow4e_ && !!oW4fId_(db); }
function b24TabKey_(db, path, t, ver) { return 'B24' + path + ':' + oW4fId_(db).slice(0, 12) + ':' + t + ':' + ver; }
function b24Tabs_(db, path, tabs, vers) { // cached values of the tabs that did not change; vers <- the version of each tab (taken before any read)
  var ok = tabs.filter(function (t) { return b24TabOk_(db, t); }), keys = [], out = {};
  if (!ok.length) return out;
  ok.forEach(function (t) { var v = b24Ver_(t); if (v === null) return; vers[t] = v; keys.push(b24TabKey_(db, path, t, v)); });
  if (!keys.length) return out;
  var got = b24Get_(keys);
  ok.forEach(function (t) { if (vers[t] === undefined) return; var s = got[b24TabKey_(db, path, t, vers[t])]; if (s) { try { out[t] = b24Dec_(s); } catch (e) { /* read it */ } } });
  return out;
}
function b24TabPut_(db, path, t, v, ver) { if (ver === undefined || !b24TabOk_(db, t) || !Array.isArray(v)) return; try { b24Put_(b24TabKey_(db, path, t, ver), b24Enc_(v)); } catch (e) { /* not kept */ } }
function b24Fill_(db, t, read) { // W4c tab read through the cache
  if (!b24TabOk_(db, t)) return read();
  var vers = {}, hit = b24Tabs_(db, 'F', [t], vers);
  if (hit[t]) return hit[t];
  var v = read(); b24TabPut_(db, 'F', t, v, vers[t]); return v;
}
if (typeof oW4dRead_ === 'function' && !oW4dRead_.b24_) { // W4d batch through the cache: only the changed tabs are fetched
  var B24_w4d0_ = oW4dRead_;
  oW4dRead_ = function (db, tabs) {
    if (!B24_ON_ || !db || !db.ow4e_ || OLK_.s > 0) return B24_w4d0_(db, tabs);
    var vers = {}, hit = b24Tabs_(db, 'B', tabs, vers), need = tabs.filter(function (t) { return !hit[t]; });
    if (!need.length) return hit;
    var v = B24_w4d0_(db, need); if (!v) return null;
    need.forEach(function (t) { if (Object.prototype.hasOwnProperty.call(v, t)) { b24TabPut_(db, 'B', t, v[t], vers[t]); hit[t] = v[t]; } });
    return hit;
  };
  oW4dRead_.b24_ = true; oW4dRead_.officeRaw_ = B24_w4d0_; // the uncached read (self-test O356 reads its source)
}
if (typeof ensureAllowed_ === 'function' && !ensureAllowed_.b24_) { // writes the Lists tab through a validation range (no Lists handle)
  var B24_ea0_ = ensureAllowed_;
  ensureAllowed_ = function () { var r = B24_ea0_.apply(this, arguments); if (r && r.length) b24Mark_('Lists'); return r; };
  ensureAllowed_.b24_ = true;
}
if (typeof onEdit === 'function' && !onEdit.b24_) { // a hand edit in the DB sheet (Reports.gs onEdit first): its tab and the tabs whose formulas read it are read again
  var B24_oe0_ = onEdit;
  onEdit = function (e) {
    try { return B24_oe0_.apply(this, arguments); }
    finally { try { if (B24_ON_ && e && e.range && typeof e.range.getSheet === 'function') b24Bump_(b24Close_(e.range.getSheet().getName())); } catch (x) { /* TTL bounds it */ } }
  };
  onEdit.b24_ = true;
}
function menuB24Reset() { b24Bump_(['*']); try { SpreadsheetApp.getActive().toast('Speed cache cleared: every screen reads the sheet again.'); } catch (e) { /* editor run */ } return 'cleared'; }
function officeB24(token, name, rest, have) {
  var L = officeGate_(token, null); // a blocked / expired login never gets a stored result
  if (typeof name !== 'string' || B24_RC_.indexOf(name) < 0 || !Array.isArray(rest) || typeof OFFICE_G_[name] !== 'function') oFail_('BADINPUT');
  var f = OFFICE_G_[name], args = [token].concat(rest);
  if (!B24_ON_) return { r: f.apply(null, args) };
  var tz = Session.getScriptTimeZone(), day = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  var key = 'B24R:' + b24Md5_(name + '|' + JSON.stringify(args.slice(1)) + '|' + JSON.stringify([L.email, L.name, L.staff, L.epoch || 0, oAcc_(L)]) + '|' + day); // the login and its rights
  var V = b24Vers_(), got = V ? b24Get_([key])[key] : null, e = null;
  if (got) { try { e = JSON.parse(got); } catch (x) { e = null; } }
  if (e && e.d && Object.keys(e.d).every(function (t) { return b24Ver_(t) === e.d[t]; })) { console.log('B24 hit ' + name); return have && have === e.h ? { h: e.h, same: 1 } : { h: e.h, r: JSON.parse(e.r) }; }
  var vers = {}; if (V) Object.keys(V).forEach(function (k) { vers[k] = V[k]; }); // the versions before the call
  var lk = OLK_.g, keepRd = B24_RD_, keepX = B24_X_, r, rd;
  B24_RD_ = {}; B24_X_ = 0;
  try { r = f.apply(null, args); rd = B24_RD_; } finally { var x = B24_X_; B24_RD_ = keepRd; B24_X_ = keepX + x; }
  var s = JSON.stringify(r === undefined ? null : r), h = b24Md5_(s), tabs = Object.keys(rd || {});
  var why = !V ? 'noversions' : x ? 'wrote' : lk !== OLK_.g ? 'lock' : !tabs.length ? 'untraced' : b24HasDate_(r, 0) ? 'date' : '';
  if (!why) { // stored under the versions of the tabs it read
    var d = {}; tabs.forEach(function (t) { d[t] = String(vers['B24V:' + t] || '0') + '.' + String(vers['B24V:*'] || '0'); });
    why = b24Put_(key, JSON.stringify({ d: d, h: h, r: s })) ? 'stored' : 'toobig';
  }
  console.log('B24 run ' + name + ' ' + why + ' ' + tabs.length + ' tabs ' + s.length + ' chars');
  return have && have === h ? { h: h, same: 1 } : { h: h, r: r };
}
OFFICE_WEB_API_.push('officeB24');

// ----------------------------------------------------------------- Batch 26 (2 Dec): one table for every list (B26a: Sales / Projects / Yard / Workshop; B26b reuses it)
// User 2 Dec: lists as tables (group by, sort, columns, search, row menu), paging (latest 50 + Load more) with search / counts / totals on the server,
// Print / PDF / Export of the list in Drive (nothing downloaded).
// officeTblPage(token, name, rest, o): one list call (name in B26_TBL_; it keeps its own gate and rights) with its long array(s) cut to the latest o.n.
//   o = {k: ['rows'] (paths, e.g. 'rec.grn'), q: words (all, any order, any field), n: 1..5000, d: date / no. field (latest first),
//        f: {field: value | [values]} kept, x: {field: [values]} left out, c: count field, s: [sum fields], g: group field, gm: 1 = month (yyyy-mm) of g}
//   -> the list's own answer with each k cut + _tb: {k: {all, q (after the search), c: {value: n} (after the search + the other filters), n (after all filters), s: {field: total}, g: {value: {n, s}}}}
//   Read-only: the page sends it through officeB24 (results cache), so an unchanged list costs no sheet read.
// officeTblPdf(token, x) / officeTblExport(token, x): x = {t: title, sub, cols: [title], num: [col index], rows: [[cell] | {g: group line}], fmt: 'sheet' | 'xlsx'}
//   = what the page shows (it only has what its login may see) -> PDF, pure black, in PDF › Lists › year / Google Sheet or Excel file in Exports › Lists › year -> {url, file, path}
var B26_TBL_ = ['officeCustList', 'officeQuoteList', 'officeContractList', 'officeChallanList', 'officeJobList', 'officeTrackList', 'officeStockList', 'officeWsList'];
var B26_DRV_ = null; // harness: {pdf: function (db, path, name, html) -> url, sheet: function (db, path, name, aoa, fmt) -> url}
function b26At_(o, p) { return String(p).split('.').reduce(function (a, k) { return a && typeof a === 'object' && !Array.isArray(a) ? a[k] : undefined; }, o); }
function b26Put_(o, p, v) { var k = String(p).split('.'), a = o; for (var i = 0; i < k.length - 1; i++) { a = a[k[i]]; if (!a || typeof a !== 'object') return; } a[k[k.length - 1]] = v; }
function b26Txt_(r) { var o = []; (function w(x, d) { if (x === null || x === undefined) return; if (typeof x === 'object') { if (d < 3) Object.keys(x).forEach(function (k) { w(x[k], d + 1); }); } else o.push(String(x)); })(r, 0); return o.join(' ').toLowerCase(); }
function b26V_(x, k) { return String(x && x[k] !== null && x[k] !== undefined ? x[k] : ''); }
function b26N_(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
function b26R2_(v) { return Math.round(v * 100) / 100; }
function officeTblPage(token, name, rest, o) {
  var L = officeGate_(token, null);
  if (B26_TBL_.indexOf(name) < 0 || !Array.isArray(rest) || rest.length > 4 || typeof OFFICE_G_[name] !== 'function') oFail_('BADINPUT|list');
  o = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  var fd = function (x) { return typeof x === 'string' && /^\w{1,30}$/.test(x) ? x : ''; }, set = function (v) { return (Array.isArray(v) ? v : [v]).slice(0, 40).map(function (x) { return String(x === null || x === undefined ? '' : x); }); };
  var ks = (Array.isArray(o.k) ? o.k : ['rows']).filter(function (k) { return typeof k === 'string' && /^\w{1,30}(\.\w{1,30})?$/.test(k); }).slice(0, 6);
  var n = Math.max(1, Math.min(5000, Math.floor(+o.n) || 50)), words = String(o.q || '').toLowerCase().slice(0, 120).split(/\s+/).filter(function (w) { return w; }).slice(0, 8);
  var keep = {}, out = {}, mk = function (m, into) { if (m && typeof m === 'object' && !Array.isArray(m)) Object.keys(m).slice(0, 8).forEach(function (k) { var v = m[k]; if (fd(k) && v !== '' && v !== null && v !== undefined && !(Array.isArray(v) && !v.length)) into[k] = set(v); }); };
  mk(o.f, keep); mk(o.x, out);
  var d = fd(o.d), c = fd(o.c), g = fd(o.g), s = (Array.isArray(o.s) ? o.s : []).map(fd).filter(function (x) { return x; }).slice(0, 6);
  var r = OFFICE_G_[name].apply(null, [token].concat(rest));
  if (!r || typeof r !== 'object' || Array.isArray(r)) return r;
  var tb = {};
  ks.forEach(function (k) {
    var A = b26At_(r, k); if (!Array.isArray(A)) return;
    var Q = words.length ? A.filter(function (x) { var t = b26Txt_(x); return words.every(function (w) { return t.indexOf(w) >= 0; }); }) : A;
    var i = { all: A.length, q: Q.length, c: {}, s: {}, g: {} };
    var pass = function (x, skip) { return Object.keys(keep).every(function (f) { return f === skip || keep[f].indexOf(b26V_(x, f)) >= 0; }) && Object.keys(out).every(function (f) { return f === skip || out[f].indexOf(b26V_(x, f)) < 0; }); };
    if (c) Q.forEach(function (x) { if (!pass(x, c)) return; var v = b26V_(x, c); i.c[v] = (i.c[v] || 0) + 1; }); // a chip's counts: every other filter, not its own
    var F = Q.filter(function (x) { return pass(x, ''); });
    i.n = F.length;
    s.forEach(function (f) { i.s[f] = b26R2_(F.reduce(function (a, x) { return a + b26N_(x && x[f]); }, 0)); });
    if (g) F.forEach(function (x) { var v = b26V_(x, g); if (o.gm) v = v.slice(0, 7); var e = i.g[v] || (i.g[v] = { n: 0, s: {} }); e.n++; s.forEach(function (f) { e.s[f] = b26R2_((e.s[f] || 0) + b26N_(x && x[f])); }); });
    if (d) F = F.map(function (x, j) { return [x, j]; }).sort(function (a, b) { var p = b26V_(a[0], d), q = b26V_(b[0], d); return p < q ? 1 : p > q ? -1 : a[1] - b[1]; }).map(function (a) { return a[0]; });
    b26Put_(r, k, F.slice(0, n)); tb[k] = i;
  });
  r._tb = tb; return r;
}
function b26Tbl_(x) { // the page's table, checked and capped
  x = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  var cl = function (v, m) { return String(v === null || v === undefined ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, m); };
  var cols = (Array.isArray(x.cols) ? x.cols : []).slice(0, 24).map(function (v) { return cl(v, 60); });
  if (!cols.length) oFail_('BADINPUT|cols');
  var rows = (Array.isArray(x.rows) ? x.rows : []).slice(0, 6000).map(function (w) {
    if (w && typeof w === 'object' && !Array.isArray(w)) return { g: cl(w.g, 200) };
    w = Array.isArray(w) ? w : []; return cols.map(function (_, i) { var v = w[i]; return typeof v === 'number' && isFinite(v) ? v : cl(v, 400); });
  });
  var num = (Array.isArray(x.num) ? x.num : []).filter(function (i) { return i === Math.floor(i) && i >= 0 && i < cols.length; });
  return { t: cl(x.t, 80).replace(/[\\\/:*?"<>|]/g, ' ').trim() || 'List', sub: cl(x.sub, 300), cols: cols, rows: rows, num: num };
}
function b26Esc_(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function b26Cell_(v) { return typeof v === 'number' ? (Math.round(v * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }) : v; }
function b26Html_(t, who, at) { // pure black (standing rule): no colour, no grey
  var nm = function (i) { return t.num.indexOf(i) >= 0 ? ' class="n"' : ''; };
  return '<html><head><meta charset="utf-8"><style>body{font-family:Arial,Helvetica,sans-serif;color:#000;font-size:8.5pt;margin:0}h1{font-size:13pt;margin:0 0 2pt}p{margin:0 0 7pt;font-size:8pt}' +
    'table{border-collapse:collapse;width:100%}th,td{border:0.5pt solid #000;padding:2pt 4pt;text-align:left;vertical-align:top;color:#000}th{font-weight:bold}.n{text-align:right;white-space:nowrap}tr.g td{font-weight:bold;border-top:1.2pt solid #000}</style></head><body>' +
    '<p>Core Access Engineering Ltd.</p><h1>' + b26Esc_(t.t) + '</h1><p>' + b26Esc_([t.sub, t.rows.filter(function (w) { return Array.isArray(w); }).length + ' rows', at, who].filter(function (s) { return s; }).join(' · ')) + '</p>' +
    '<table><thead><tr>' + t.cols.map(function (c, i) { return '<th' + nm(i) + '>' + b26Esc_(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    t.rows.map(function (w) { return Array.isArray(w) ? '<tr>' + w.map(function (v, i) { return '<td' + nm(i) + '>' + b26Esc_(b26Cell_(v)) + '</td>'; }).join('') + '</tr>' : '<tr class="g"><td colspan="' + t.cols.length + '">' + b26Esc_(w.g) + '</td></tr>'; }).join('') +
    '</tbody></table></body></html>';
}
function b26Folder_(db, path) { var f = opsFolder_(db); path.forEach(function (n) { f = oSubFind_(f, { n: n }) || f.createFolder(n); }); return f; }
function b26Drv_() {
  return {
    pdf: function (db, path, name, html) { var f = b26Folder_(db, path), b = Utilities.newBlob(html, 'text/html', 'list.html').getAs('application/pdf').setName(name); return f.createFile(b).getUrl(); },
    sheet: function (db, path, name, aoa, fmt) {
      var f = b26Folder_(db, path), ss = SpreadsheetApp.create(name), sh = ss.getSheets()[0], w = aoa[0].length;
      sh.getRange(1, 1, aoa.length, w).setValues(aoa); sh.getRange(1, 1, 1, w).setFontWeight('bold'); sh.setFrozenRows(1); SpreadsheetApp.flush();
      var file = DriveApp.getFileById(ss.getId());
      if (fmt !== 'xlsx') { file.moveTo(f); return ss.getUrl(); }
      var b = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getBlob().setName(name + '.xlsx');
      var u = f.createFile(b).getUrl(); file.setTrashed(true); return u;
    }
  };
}
function b26Name_(t, env) { var now = new Date(env.now()); return { day: oDayOf_(env.now()), name: t.t + ' ' + Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd HHmm') }; }
function officeTblPdf(token, x) {
  var L = officeGate_(token, null), env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY');
  var t = b26Tbl_(x), nm = b26Name_(t, env), path = ['PDF', 'Lists', nm.day.slice(0, 4)], file = nm.name + '.pdf';
  var u = String((B26_DRV_ || b26Drv_()).pdf(db, path, file, b26Html_(t, 'Printed by ' + String(L.name || L.email), nm.name.slice(t.t.length + 1))) || '');
  return { url: u, file: file, path: path.join(' › ') };
}
function officeTblExport(token, x) {
  var L = officeGate_(token, null), env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY');
  var t = b26Tbl_(x), fmt = x && x.fmt === 'xlsx' ? 'xlsx' : 'sheet', nm = b26Name_(t, env), path = ['Exports', 'Lists', nm.day.slice(0, 4)];
  var safe = function (v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }; // text is never a formula
  var aoa = [t.cols].concat(t.rows.map(function (w) { return Array.isArray(w) ? w.map(safe) : t.cols.map(function (_, i) { return i ? '' : safe(w.g); }); }));
  var u = String((B26_DRV_ || b26Drv_()).sheet(db, path, nm.name, aoa, fmt) || '');
  return { url: u, file: nm.name + (fmt === 'xlsx' ? '.xlsx' : ''), path: path.join(' › ') };
}
OFFICE_WEB_API_.push('officeTblPage', 'officeTblPdf', 'officeTblExport');
B24_RC_.push('officeTblPage'); // read-only: through the results cache like the lists it wraps

// ----------------------------------------------------------------- Batch 10 (29 Nov): PR › Purchase orders / RFQ
// User 29 Nov: RFQ = one request to several suppliers + an RFQ PDF to email them; each supplier's prices typed in; the cheapest picked per line -> Draft PO(s).
// No PO approval: PR Staff+ (2) / Director make, edit (Draft), send, email; PR Head (3) / Director cancel. Goods in against a PO (receivePO engine, into the
// PO's delivery place): PR 2+ / YW 2+ / Director; then "Record supplier bill" (AC1 officeBillSave, AC / PR 2+) pre-filled from the PO.
// See: PR / AC / YW 1+ / Director; prices / amounts only to money logins (YW sees quantities).
// Tabs made on first use (oB10Setup_): RFQs, RFQLines, RFQPrices; POs + RFQNo, MadeBy, Nonce, CancelReason; series CAE/RFQ/, RFL-, RFP-; form CAE-PR-F02 in the register.
// officePoList(token)          -> {can, money, today, vat, pos, rfqs, sups, items, jobs, locs, units}
// officePoSave(token, x)        x = {no + ev (Draft) | nonce, sup | newSup, date, job, to, vat (%), notes, lines [{item, desc, unit, qty, rate}]} -> {no, ev}
// officePoSend(token, no, ev)   Draft -> Sent.   officePoCancel(token, no, ev, why): nothing received -> Cancelled; part received -> Closed (the rest is not coming)
// officePoReceive(token, x)     x = {nonce, no, date, lines [{item, qty}]} (no stock lines on the PO: lines [] -> Received) -> {no, st}
// officePoPdf / officeRfqPdf(token, no) -> {url, doc};  officeDocEmail(token, 'PO', no, o): the supplier's email on file, Draft -> Sent
// officeRfqSave(token, x)       x = {no + ev (Draft / Sent) | nonce, date, due, job, to, sups [id], notes, lines [{id?, item, desc, unit, qty}]} -> {no, ev}
// officeRfqPrices(token, x)     x = {no, ev, sup, ref, days, notes, rates [{line, rate | null}]} -> {no, ev}
// officeRfqAward(token, x)      x = {nonce, no, ev, date, pick {lineId: supId}} -> one Draft PO per supplier at its prices -> {no, pos}
// officeRfqCancel(token, no, ev, why);  officeRfqEmail(token, no, {note}) -> one email per supplier (they never see each other) {sent, none, st}
// Codes: NOACCESS, BUSY, BADINPUT|field, NOTFOUND, STALE, POSTATE|status, POBILL|bill, RFQSTATE|status, NOPRICE|line, NOEMAIL, SENTNOW, LIMIT, SLOW.
var OB10_T_ = {
  RFQs: ['RFQNo', 'RFQDate', 'DueDate', 'JobNo', 'DeliverTo', 'Sups', 'Status', 'POs', 'PDF', 'Notes', 'MadeBy', 'Nonce', 'CancelReason'],
  RFQLines: ['RLineID', 'RFQNo', 'ItemCode', 'Description', 'Unit', 'Qty'],
  RFQPrices: ['RPID', 'RFQNo', 'SupID', 'RLineID', 'Rate', 'Ref', 'Days', 'Notes']
};
var OB10_PO_COLS_ = ['RFQNo', 'MadeBy', 'Nonce', 'CancelReason'];
var OB10_PO_ST_ = ['Draft', 'Sent', 'Part received', 'Received', 'Closed', 'Cancelled'];
var OB10_F02_ = ['CAE-PR-F02', 'Request for quotation (RFQ)', 'PR', 'Form', 'Procurement Head', 'Active', 'RFQ', ''];
var OB10_NONCE_ = /^[\w-]{8,64}$/, OB10_MAXL_ = 60, OB10_MAXS_ = 12;
ODOC_SRC_['CAE-PR-F02'] = ['RFQs', 'RFQNo']; ODOC_PDF_.RFQ = 'CAE-PR-F02'; OPDF_.RFQ = ['RFQs', 'RFQNo', 'RFQDate', 'RFQs']; if (ODOC_SYS_.indexOf('RFQ') < 0) ODOC_SYS_.push('RFQ');
function oB10See_(a) { return oIsDir_(a) || (a.PR || 0) >= 1 || (a.AC || 0) >= 1 || (a.YW || 0) >= 1; }
function oB10Can_(a) { return oIsDir_(a) || (a.PR || 0) >= 2; }
function oB10Head_(a) { return oIsDir_(a) || (a.PR || 0) >= 3; }
function oB10Recv_(a) { return oIsDir_(a) || (a.PR || 0) >= 2 || (a.YW || 0) >= 2; }
function oB10Ready_(db) {
  return Object.keys(OB10_T_).every(function (t) { return db.hasTab(t) && OB10_T_[t].every(function (c) { return db.headers(t).indexOf(c) >= 0; }); }) &&
    OB10_PO_COLS_.every(function (c) { return db.headers('POs').indexOf(c) >= 0; }) && db.rows('Sequences').some(function (s) { return String(s.SeqKey).indexOf('RFQ-') === 0; }) &&
    !!find(db.rows('Sequences'), 'SeqKey', 'RFL') && !!find(db.rows('Sequences'), 'SeqKey', 'RFP');
}
function oB10Setup_(env, db) { // first use: tabs, PO columns, number series, PO statuses, the RFQ form in the register (safe to repeat)
  Object.keys(OB10_T_).forEach(function (t) { if (!db.hasTab(t)) db.ensureTab(t, OB10_T_[t]); else OB10_T_[t].forEach(function (c) { db.ensureColumn(t, c); }); });
  OB10_PO_COLS_.forEach(function (c) { if (db.ensureColumn('POs', c) && db.ss) { var s = db.sheet('POs'), j = db.headers('POs').indexOf(c) + 1; s.getRange(2, j, Math.max(s.getMaxRows() - 1, 1), 1).clearDataValidations(); } });
  var yr = String(today().getFullYear()), seqs = db.rows('Sequences');
  if (!seqs.some(function (x) { return String(x.SeqKey).indexOf('RFQ-') === 0; })) db.insert('Sequences', { SeqKey: 'RFQ-' + yr, Prefix: 'CAE/RFQ/', Year: yr, Pad: 3, LastNo: 0 });
  [['RFL', 'RFL-'], ['RFP', 'RFP-']].forEach(function (s) { if (!find(db.rows('Sequences'), 'SeqKey', s[0])) db.insert('Sequences', { SeqKey: s[0], Prefix: s[1], Year: '', Pad: 5, LastNo: 0 }); });
  if (db.ss && typeof ensureAllowed_ === 'function') { try { ensureAllowed_(db, 'POs', 'Status', OB10_PO_ST_); } catch (e) { /* no dropdown there */ } }
  if (db.hasTab(ODOC_REG_) && db.hasTab(ODOC_HIST_) && !find(db.rows(ODOC_REG_), 'Code', OB10_F02_[0])) { var x = OB10_F02_, day = oDayOf_(env.now());
    oDocTx_(db, env, x[0], 0, day, 'System', 'Registered (document the system makes)', function () { db.insert(ODOC_REG_, { Code: x[0], Title: x[1], Dept: x[2], Type: x[3], Rev: 0, RevDate: oDayCell_(day), Owner: x[4], Status: x[5], Sys: x[6], ByHand: x[7], Notes: '' }); }); }
}
function oB10W_(token, can, fn) { return oStW_(token, can, function (env, db, L) { if (!oB10Ready_(db)) { oB10Setup_(env, db); db = env.db() || db; } return fn(env, db, L); }); }
function oB10Obj_(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
function oB10Nonce_(x) { if (typeof x.nonce !== 'string' || !OB10_NONCE_.test(x.nonce)) oFail_('BADINPUT|nonce'); return x.nonce; }
function oB10Po_(db, no) { var p = typeof no === 'string' && no && no.length <= 40 ? find(db.rows('POs'), 'PONo', no) : null; if (!p || blank(p.PONo)) oFail_('NOTFOUND'); return p; }
function oB10Rfq_(db, no) { var r = typeof no === 'string' && no && no.length <= 40 && db.hasTab('RFQs') ? find(db.rows('RFQs'), 'RFQNo', no) : null; if (!r) oFail_('NOTFOUND'); return r; }
function oB10PoLines_(db, no) { return db.rows('POLines').filter(function (l) { return String(l.PONo) === no; }); }
function oB10RLines_(db, no) { return db.hasTab('RFQLines') ? db.rows('RFQLines').filter(function (l) { return String(l.RFQNo) === no; }) : []; }
function oB10Prices_(db, no) { return db.hasTab('RFQPrices') ? db.rows('RFQPrices').filter(function (p) { return String(p.RFQNo) === no; }) : []; }
function oB10Ev_(row, cols, lines, lcols, more) {
  var v = function (o, k) { var x = o[k]; return x instanceof Date ? x.getTime() : String(x == null ? '' : x); };
  return oQHash_(JSON.stringify([cols.map(function (k) { return v(row, k); }), lines.map(function (l) { return lcols.map(function (k) { return v(l, k); }); }), more || []]));
}
function oB10PoEv_(db, p) { return oB10Ev_(p, ['SupID', 'PODate', 'JobNo', 'DeliverTo', 'Status', 'VATPct', 'Notes', 'RFQNo', 'CancelReason'], oB10PoLines_(db, String(p.PONo)), ['LineID', 'ItemCode', 'Description', 'Unit', 'Qty', 'Rate']); }
function oB10RfqEv_(db, r) { var no = String(r.RFQNo); return oB10Ev_(r, ['RFQDate', 'DueDate', 'JobNo', 'DeliverTo', 'Sups', 'Status', 'POs', 'Notes', 'CancelReason'], oB10RLines_(db, no), ['RLineID', 'ItemCode', 'Description', 'Unit', 'Qty'],
  oB10Prices_(db, no).map(function (p) { return [p.SupID, p.RLineID, p.Rate, p.Ref, p.Days, p.Notes].map(String); })); }
function oB10Got_(db, no) { var g = oStMap_(); db.rows('StockMoves').forEach(function (v) { if (String(v.RefType) === 'PO' && String(v.RefNo) === no) { var k = String(v.ItemCode); g[k] = (g[k] || 0) + num(v.Qty); } }); return g; }
function oB10Tracked_(db) { var m = oStMap_(); db.rows('Items').forEach(function (i) { if (!blank(i.ItemCode) && oStYes_(i.StockTracked) && !oStYes_(i.IsSet)) m[String(i.ItemCode)] = 1; }); return m; }
function oB10To_(db, v) { // a delivery place: our yard (default) or an active site location
  var id = v == null || v === '' ? LOC.YARD : v, l = typeof id === 'string' ? oStLocs_(db)[id] : null;
  if (!l || ['Yard', 'Site'].indexOf(String(l.Type)) < 0 || String(l.Status || 'Active') !== 'Active') oFail_('BADINPUT|deliver to'); return String(l.LocID);
}
function oB10Job_(db, v) { if (v == null || v === '') return ''; var j = typeof v === 'string' ? find(db.rows('Jobs'), 'JobNo', v) : null; if (!j || blank(j.JobNo) || String(j.Status) === 'Cancelled') oFail_('BADINPUT|job'); return String(j.JobNo); }
function oB10Lines_(db, a, money) { // [{id?, item, desc, unit, qty, rate}] -> checked lines (rate only with money)
  if (!Array.isArray(a) || !a.length || a.length > OB10_MAXL_) oFail_('BADINPUT|lines');
  var units = uiList_(db, 'Unit');
  return a.map(function (r, i) {
    r = oB10Obj_(r); var w = 'line ' + (i + 1), it = null;
    if (r.item != null && r.item !== '') { var c = oStCode_(r.item); it = c ? find(db.rows('Items'), 'ItemCode', c) : null; if (!it || blank(it.ItemCode) || oStSt_(it) !== 'Active') oFail_('BADINPUT|' + w + ' item'); }
    var desc = oQeTxt_(r.desc, 200, w + ' description', !it) || (it ? oUncell_(it.Name) : ''), u = r.unit == null || r.unit === '' ? (it ? String(it.Unit || '') : '') : r.unit;
    if (typeof u !== 'string' || (u && units.indexOf(u) < 0 && !(it && u === String(it.Unit || '')))) oFail_('BADINPUT|' + w + ' unit');
    var o = { id: typeof r.id === 'string' ? r.id : '', ItemCode: it ? String(it.ItemCode) : '', Description: oCell_(desc), Unit: u, Qty: oQeNum_(r.qty, 0.001, 1e7, 3, w + ' qty') };
    if (money) o.Rate = oQeNum_(r.rate, 0, 1e9, 2, w + ' rate');
    return o;
  });
}
function oB10Sup_(db, v) { var s = typeof v === 'string' && v ? find(db.rows('Suppliers'), 'SupID', v) : null; if (!s || blank(s.SupID) || String(s.Status) === 'Inactive') oFail_('BADINPUT|supplier'); return String(s.SupID); }
function oB10Prune_(env, k, keep) { var m = env.get(k) || {}, now = env.now(); Object.keys(m).forEach(function (n) { if (!(m[n] && now - m[n].t < 3 * 864e5)) delete m[n]; }); if (keep) m[keep[0]] = keep[1]; env.put(k, m); return m; }

// the screen: POs + RFQs + what can be picked
function officePoList(token) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oB10See_(a)) oFail_('NOACCESS');
  var M = oCanSeeMoney_(a), env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY');
  if (!oB10Ready_(db) && oB10Can_(a)) { env.lock(function () { var d = env.db(); if (d && !oB10Ready_(d)) oB10Setup_(env, d); }); db = env.db() || db; }
  var tr = oB10Tracked_(db), bills = oStMap_(), P = db.hasTab('Allocations') ? oAcPaid_(db) : oStMap_(), last = oStMap_();
  if (db.hasTab('Bills')) db.rows('Bills').forEach(function (b) { if (blank(b.PONo) || String(b.Status) === 'Cancelled' || blank(b.BillID)) return; var k = String(b.PONo), o = { id: String(b.BillID), inv: oUncell_(b.SupplierInvNo), d: oDay_(b.BillDate), st: String(b.Status || 'Unpaid') };
    if (M) { o.amt = r2(num(b.Amount)); o.vat = r2(num(b.VAT)); o.paid = r2(P[o.id] || 0); } (bills[k] = bills[k] || []).push(o); });
  var lines = oStMap_(); db.rows('POLines').forEach(function (l) { var k = String(l.PONo); (lines[k] = lines[k] || []).push(l); });
  var pos = db.rows('POs').filter(function (p) { return !blank(p.PONo); }).map(function (p) {
    var no = String(p.PONo), g = oB10Got_(db, no), ls = lines[no] || [], st = String(p.Status || 'Draft'), sub = r2(ls.reduce(function (s, l) { return s + r2(num(l.Qty) * num(l.Rate)); }, 0));
    var o = { no: no, d: oDay_(p.PODate), sup: String(p.SupID || ''), job: oUncell_(p.JobNo), to: String(p.DeliverTo || ''), st: st, rfq: oUncell_(p.RFQNo), notes: oUncell_(p.Notes), by: oUncell_(p.MadeBy), reason: oUncell_(p.CancelReason), pdf: !blank(p.PDF),
      ev: oB10PoEv_(db, p), bills: bills[no] || [], lines: ls.map(function (l) { var c = String(l.ItemCode || ''), x = { id: String(l.LineID), item: c, desc: oUncell_(l.Description), unit: oUncell_(l.Unit), q: num(l.Qty), stock: !!tr[c], got: r2(g[c] || 0) }; if (M) x.rate = num(l.Rate); return x; }) };
    if (M) { var vp = num(p.VATPct); o.vat = r2(vp * 100); o.sub = sub; o.vatAmt = r2(sub * vp); o.tot = r2(sub + o.vatAmt); }
    if (M && st !== 'Cancelled') ls.forEach(function (l) { var c = String(l.ItemCode || ''), dn = oQDn_(p.PODate) || 0; if (c && (!last[c] || dn >= last[c].d)) last[c] = { d: dn, r: num(l.Rate), s: String(p.SupID || '') }; }); // the last rate paid per item
    return o; });
  var rfqs = !db.hasTab('RFQs') ? [] : db.rows('RFQs').filter(function (r) { return !blank(r.RFQNo); }).map(function (r) {
    var no = String(r.RFQNo), o = { no: no, d: oDay_(r.RFQDate), due: oDay_(r.DueDate), job: oUncell_(r.JobNo), to: String(r.DeliverTo || ''), sups: oUncell_(r.Sups).split(/\s+/).filter(Boolean), st: String(r.Status || 'Draft'), pos: oUncell_(r.POs).split(/\s+/).filter(Boolean),
      notes: oUncell_(r.Notes), by: oUncell_(r.MadeBy), reason: oUncell_(r.CancelReason), pdf: !blank(r.PDF), ev: oB10RfqEv_(db, r), lines: oB10RLines_(db, no).map(function (l) { return { id: String(l.RLineID), item: String(l.ItemCode || ''), desc: oUncell_(l.Description), unit: oUncell_(l.Unit), q: num(l.Qty) }; }) };
    o.replies = oB10Prices_(db, no).map(function (p) { var x = { sup: String(p.SupID), line: String(p.RLineID), ref: oUncell_(p.Ref), days: blank(p.Days) ? null : num(p.Days), notes: oUncell_(p.Notes), has: !blank(p.Rate) }; if (M) x.rate = blank(p.Rate) ? null : num(p.Rate); return x; });
    return o; });
  var sups = db.rows('Suppliers').filter(function (s) { return !blank(s.SupID); }).map(function (s) { var o = { id: String(s.SupID), name: oUncell_(s.Name), email: oUncell_(s.Email), phone: oUncell_(s.Phone) }; if (String(s.Status) === 'Inactive') o.off = true; return o; });
  var items = db.rows('Items').filter(function (i) { return !blank(i.ItemCode) && oStSt_(i) === 'Active'; }).map(function (i) { var c = String(i.ItemCode), o = { code: c, name: oUncell_(i.Name), unit: oUncell_(i.Unit), stock: !!tr[c], sup: oUncell_(i.PrefSupID) }; if (M && last[c]) { o.last = last[c].r; o.lastSup = last[c].s; } return o; });
  var X = oChCtx_(db), jobs = Object.keys(X.jobs).filter(function (n) { return String(X.jobs[n].Status) !== 'Cancelled'; }).sort().map(function (n) { return { no: n, cust: X.cust(X.jobs[n]) }; });
  var locs = Object.keys(oStLocs_(db)).map(function (k) { return oStLocs_(db)[k]; }).filter(function (l) { return ['Yard', 'Site'].indexOf(String(l.Type)) >= 0 && String(l.Status || 'Active') === 'Active'; }).map(function (l) { return { code: String(l.LocID), name: oUncell_(l.Name), type: String(l.Type) }; });
  var dv = num(S(db, 'VATPct', 0.15));
  return { can: { make: oB10Can_(a), head: oB10Head_(a), recv: oB10Recv_(a), bill: oAcBillCan_(a) }, money: M, today: oDayOf_(env.now()), vat: r2((isFinite(dv) ? dv : 0.15) * 100), pos: pos, rfqs: rfqs, sups: sups, items: items, jobs: jobs, locs: locs, units: uiList_(db, 'Unit') };
}
function officePoSave(token, x) {
  officeGate_(token, null);
  return oB10W_(token, oB10Can_, function (env, db, L) {
    x = oB10Obj_(x); var p = null;
    if (x.no != null && x.no !== '') { p = oB10Po_(db, x.no); if (typeof x.ev !== 'number' || x.ev !== oB10PoEv_(db, p)) oFail_('STALE'); if (String(p.Status || 'Draft') !== 'Draft') oFail_('POSTATE|' + String(p.Status)); }
    else { oB10Nonce_(x); var w0 = find(db.rows('POs'), 'Nonce', x.nonce); if (w0) return { no: String(w0.PONo), ev: oB10PoEv_(db, w0), again: true }; }
    var sup = oAcSupIn_(db, x), d = oCtDay_(x.date, env, 'date'); if (!d) oFail_('BADINPUT|date');
    var job = oB10Job_(db, x.job), to = oB10To_(db, x.to), ls = oB10Lines_(db, x.lines, true), notes = oQeTxt_(x.notes, 300, 'note'), vat = oQeNum_(x.vat == null || x.vat === '' ? r2(num(S(db, 'VATPct', 0.15)) * 100) : x.vat, 0, 100, 2, 'VAT');
    oQeRate_(env, L);
    if (sup.nv) sup.id = oChVendorMake_(db, sup.nv); // after every check
    var head = { SupID: sup.id, PODate: d, JobNo: job, DeliverTo: to, VATPct: r2(vat / 100 * 10000) / 10000, Notes: oCell_(notes) }, no;
    if (p) { no = String(p.PONo); db.update('POs', p, head); uiDelRows_(db, 'POLines', oB10PoLines_(db, no)); }
    else { no = oChFree_(db, 'POs', 'PONo', function () { return nextId(db, 'PO', d); }); head.PONo = no; head.Status = 'Draft'; head.RFQNo = ''; head.MadeBy = oCell_(String(L.name || L.email)); head.Nonce = x.nonce; head.CancelReason = ''; db.insert('POs', head); }
    var ids = nextIds(db, 'POL', ls.length);
    db.insert('POLines', ls.map(function (l, i) { return { LineID: ids[i], PONo: no, ItemCode: l.ItemCode, Description: l.Description, Unit: l.Unit, Qty: l.Qty, Rate: l.Rate }; }));
    var sub = r2(ls.reduce(function (s, l) { return s + r2(l.Qty * l.Rate); }, 0)), w = oCtLog_(db, p ? 'PO edited' : 'PO created', no, sup.id + ' · ' + ls.length + ' lines · Tk ' + sub + ' + VAT');
    var o = { no: no, ev: oB10PoEv_(db, oB10Po_(db, no)) }; if (w) o.warn = w; return o;
  });
}
function officePoSend(token, no, ev) {
  officeGate_(token, null);
  return oB10W_(token, oB10Can_, function (env, db, L) {
    var p = oB10Po_(db, no); if (typeof ev !== 'number' || ev !== oB10PoEv_(db, p)) oFail_('STALE');
    if (String(p.Status || 'Draft') !== 'Draft') oFail_('POSTATE|' + String(p.Status)); if (!oB10PoLines_(db, String(p.PONo)).length) oFail_('BADINPUT|lines');
    oQeRate_(env, L); db.update('POs', p, { Status: 'Sent' });
    var w = oCtLog_(db, 'PO sent', String(p.PONo), String(p.SupID)), o = { no: String(p.PONo), ev: oB10PoEv_(db, p) }; if (w) o.warn = w; return o;
  });
}
function officePoCancel(token, no, ev, why) {
  officeGate_(token, null);
  return oB10W_(token, oB10Head_, function (env, db, L) {
    var p = oB10Po_(db, no), n = String(p.PONo), st = String(p.Status || 'Draft'); if (typeof ev !== 'number' || ev !== oB10PoEv_(db, p)) oFail_('STALE');
    if (['Draft', 'Sent', 'Part received'].indexOf(st) < 0) oFail_('POSTATE|' + st);
    var got = Object.keys(oB10Got_(db, n)).length > 0, b = db.hasTab('Bills') ? db.rows('Bills').filter(function (x) { return String(x.PONo) === n && String(x.Status) !== 'Cancelled'; })[0] : null;
    if (!got && b) oFail_('POBILL|' + String(b.BillID)); // its supplier bill first (a part-received PO is closed, its bill stays)
    var r = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    db.update('POs', p, { Status: got ? 'Closed' : 'Cancelled', CancelReason: oCell_(r) });
    var w = oCtLog_(db, got ? 'PO closed' : 'PO cancelled', n, r), o = { no: n, st: got ? 'Closed' : 'Cancelled' }; if (w) o.warn = w; return o;
  });
}
function officePoReceive(token, x) {
  officeGate_(token, null);
  return oB10W_(token, oB10Recv_, function (env, db, L) {
    x = oB10Obj_(x); var nn = oB10Nonce_(x), p = oB10Po_(db, x.no), n = String(p.PONo), K = 'OB10R', mv = function () { return db.rows('StockMoves').filter(function (v) { return String(v.RefType) === 'PO' && String(v.RefNo) === n; }).length; };
    var was = (env.get(K) || {})[nn]; if (was && was.no === n && (mv() > was.n || was.none)) return { no: n, st: String(oB10Po_(db, n).Status), again: true }; // a retry: that receipt, never a second
    var st = String(p.Status || 'Draft'); if (['Draft', 'Sent', 'Part received'].indexOf(st) < 0) oFail_('POSTATE|' + st);
    var d = oCtDay_(x.date, env, 'date'); if (!d || oQDn_(d) > oQDn_(new Date(env.now()))) oFail_('BADINPUT|date');
    var tr = oB10Tracked_(db), stock = oB10PoLines_(db, n).filter(function (l) { return tr[String(l.ItemCode)]; });
    if (!Array.isArray(x.lines) || x.lines.length > OB10_MAXL_) oFail_('BADINPUT|lines');
    var seen = oStMap_(), ls = x.lines.map(function (r, i) { r = oB10Obj_(r); var c = oStCode_(r.item); if (!c || seen[c] || !stock.some(function (l) { return String(l.ItemCode) === c; })) oFail_('BADINPUT|line ' + (i + 1)); seen[c] = 1; return { itemCode: c, qty: oQeNum_(r.qty, 0.001, 1e7, 3, 'line ' + (i + 1) + ' qty') }; });
    if (stock.length && !ls.length) oFail_('BADINPUT|lines');
    oQeRate_(env, L);
    if (!stock.length) { oB10Prune_(env, K, [nn, { no: n, n: 0, none: true, t: env.now() }]); db.update('POs', p, { Status: 'Received' }); var w0 = oCtLog_(db, 'PO received', n, 'no stock lines'); return w0 ? { no: n, st: 'Received', warn: w0 } : { no: n, st: 'Received' }; }
    oB10Prune_(env, K, [nn, { no: n, n: mv(), t: env.now() }]);
    var r; try { r = receivePO(db, n, ls, d); } catch (e) { var m = String(e && e.message || e); oFail_(/more than ordered/.test(m) ? 'OVER|' + m.split(':')[0] : 'BADINPUT|' + m.slice(0, 120)); }
    return { no: n, st: r };
  });
}
function officePoPdf(token, no) { officeGate_(token, null); var env = oEnv_(), db = env.db(); if (db && String(oB10Po_(db, no).Status) === 'Cancelled') oFail_('POSTATE|Cancelled'); return oArPdf_(token, 'PO', no); }
function officeRfqPdf(token, no) { officeGate_(token, null); var env = oEnv_(), db = env.db(); if (db && String(oB10Rfq_(db, no).Status) === 'Cancelled') oFail_('RFQSTATE|Cancelled'); return oArPdf_(token, 'RFQ', no); }
OAR_PDF_.PO = ['POs', 'PONo', function (db, no) { return oB10Po_(db, no); }, function (a) { return oB10See_(a) && oCanSeeMoney_(a); }, oB10Can_]; // the PO prints prices: not to YW-only logins
OAR_PDF_.RFQ = ['RFQs', 'RFQNo', function (db, no) { return oB10Rfq_(db, no); }, oB10See_, oB10Can_];
// RFQ
function officeRfqSave(token, x) {
  officeGate_(token, null);
  return oB10W_(token, oB10Can_, function (env, db, L) {
    x = oB10Obj_(x); var r = null;
    if (x.no != null && x.no !== '') { r = oB10Rfq_(db, x.no); if (typeof x.ev !== 'number' || x.ev !== oB10RfqEv_(db, r)) oFail_('STALE'); var s0 = String(r.Status || 'Draft'); if (s0 !== 'Draft' && s0 !== 'Sent') oFail_('RFQSTATE|' + s0); }
    else { oB10Nonce_(x); var w0 = find(db.rows('RFQs'), 'Nonce', x.nonce); if (w0) return { no: String(w0.RFQNo), ev: oB10RfqEv_(db, w0), again: true }; }
    var d = oCtDay_(x.date, env, 'date'); if (!d) oFail_('BADINPUT|date');
    var due = oCtDay_(x.due, env, 'reply by'); if (due && oQDn_(due) < oQDn_(d)) oFail_('BADINPUT|reply by');
    if (!Array.isArray(x.sups) || !x.sups.length || x.sups.length > OB10_MAXS_) oFail_('BADINPUT|suppliers');
    var sups = []; x.sups.forEach(function (s) { var id = oB10Sup_(db, s); if (sups.indexOf(id) >= 0) oFail_('BADINPUT|suppliers'); sups.push(id); });
    var job = oB10Job_(db, x.job), to = oB10To_(db, x.to), ls = oB10Lines_(db, x.lines, false), notes = oQeTxt_(x.notes, 300, 'note'), no = r ? String(r.RFQNo) : '';
    var old = r ? oB10RLines_(db, no) : [], keep = oStMap_(); ls.forEach(function (l, i) { if (l.id) { if (!old.some(function (o) { return String(o.RLineID) === l.id; }) || keep[l.id]) oFail_('BADINPUT|line ' + (i + 1)); keep[l.id] = 1; } });
    oQeRate_(env, L);
    var head = { RFQDate: d, DueDate: due, JobNo: job, DeliverTo: to, Sups: sups.join(' '), Notes: oCell_(notes) };
    if (r) { db.update('RFQs', r, head); uiDelRows_(db, 'RFQLines', old.filter(function (o) { return !keep[String(o.RLineID)]; }));
      uiDelRows_(db, 'RFQPrices', oB10Prices_(db, no).filter(function (p) { return !keep[String(p.RLineID)] || sups.indexOf(String(p.SupID)) < 0; })); }
    else { no = oChFree_(db, 'RFQs', 'RFQNo', function () { return nextId(db, 'RFQ', d); }); head.RFQNo = no; head.Status = 'Draft'; head.POs = ''; head.PDF = ''; head.MadeBy = oCell_(String(L.name || L.email)); head.Nonce = x.nonce; head.CancelReason = ''; db.insert('RFQs', head); }
    ls.forEach(function (l) { if (l.id) db.update('RFQLines', find(db.rows('RFQLines'), 'RLineID', l.id), { ItemCode: l.ItemCode, Description: l.Description, Unit: l.Unit, Qty: l.Qty }); });
    var nw = ls.filter(function (l) { return !l.id; }), ids = nw.length ? nextIds(db, 'RFL', nw.length) : [];
    if (nw.length) db.insert('RFQLines', nw.map(function (l, i) { return { RLineID: ids[i], RFQNo: no, ItemCode: l.ItemCode, Description: l.Description, Unit: l.Unit, Qty: l.Qty }; }));
    var w = oCtLog_(db, r ? 'RFQ edited' : 'RFQ created', no, sups.join(', ') + ' · ' + ls.length + ' lines'), o = { no: no, ev: oB10RfqEv_(db, oB10Rfq_(db, no)) }; if (w) o.warn = w; return o;
  });
}
function officeRfqPrices(token, x) {
  officeGate_(token, null);
  return oB10W_(token, oB10Can_, function (env, db, L) {
    x = oB10Obj_(x); if (!oCanSeeMoney_(oAcc_(L))) oFail_('NOACCESS');
    var r = oB10Rfq_(db, x.no), no = String(r.RFQNo), st = String(r.Status || 'Draft'); if (typeof x.ev !== 'number' || x.ev !== oB10RfqEv_(db, r)) oFail_('STALE');
    if (st !== 'Draft' && st !== 'Sent') oFail_('RFQSTATE|' + st);
    var sup = typeof x.sup === 'string' && oUncell_(r.Sups).split(/\s+/).indexOf(x.sup) >= 0 ? x.sup : oFail_('BADINPUT|supplier');
    var lines = oB10RLines_(db, no), ref = oQeTxt_(x.ref, 40, 'quote ref'), notes = oQeTxt_(x.notes, 200, 'note'), days = x.days == null || x.days === '' ? '' : oQeNum_(x.days, 0, 365, 0, 'delivery days');
    if (!Array.isArray(x.rates) || x.rates.length > OB10_MAXL_) oFail_('BADINPUT|rates');
    var set = oStMap_(); x.rates.forEach(function (q, i) { q = oB10Obj_(q); if (typeof q.line !== 'string' || !lines.some(function (l) { return String(l.RLineID) === q.line; }) || q.line in set) oFail_('BADINPUT|rate ' + (i + 1)); set[q.line] = q.rate == null || q.rate === '' ? '' : oQeNum_(q.rate, 0, 1e9, 2, 'rate ' + (i + 1)); });
    oQeRate_(env, L);
    var have = oB10Prices_(db, no).filter(function (p) { return String(p.SupID) === sup; }), add = [];
    lines.forEach(function (l) { var id = String(l.RLineID), p = have.filter(function (h) { return String(h.RLineID) === id; })[0], rate = id in set ? set[id] : p ? p.Rate : '';
      var row = { Rate: rate, Ref: oCell_(ref), Days: days, Notes: oCell_(notes) }; if (p) db.update('RFQPrices', p, row); else { row.RFQNo = no; row.SupID = sup; row.RLineID = id; add.push(row); } });
    if (add.length) { var ids = nextIds(db, 'RFP', add.length); add.forEach(function (a, i) { a.RPID = ids[i]; }); db.insert('RFQPrices', add); }
    var n = Object.keys(set).filter(function (k) { return set[k] !== ''; }).length, w = oCtLog_(db, 'RFQ prices', no, sup + ' · ' + n + ' rates' + (ref ? ' · ' + ref : ''));
    var o = { no: no, ev: oB10RfqEv_(db, oB10Rfq_(db, no)) }; if (w) o.warn = w; return o;
  });
}
function officeRfqAward(token, x) {
  officeGate_(token, null);
  return oB10W_(token, oB10Can_, function (env, db, L) {
    x = oB10Obj_(x); var nn = oB10Nonce_(x); if (!oCanSeeMoney_(oAcc_(L))) oFail_('NOACCESS');
    var r = oB10Rfq_(db, x.no), no = String(r.RFQNo), mine = function () { return db.rows('POs').filter(function (p) { return String(p.Nonce || '').indexOf(nn + ':') === 0; }); };
    if (String(r.Status) === 'Awarded' && mine().length) return { no: no, pos: oUncell_(r.POs).split(/\s+/).filter(Boolean), again: true };
    if (!mine().length) { if (typeof x.ev !== 'number' || x.ev !== oB10RfqEv_(db, r)) oFail_('STALE'); var st = String(r.Status || 'Draft'); if (st !== 'Draft' && st !== 'Sent') oFail_('RFQSTATE|' + st); }
    var d = oCtDay_(x.date, env, 'date'); if (!d) oFail_('BADINPUT|date');
    var pick = oB10Obj_(x.pick), lines = oB10RLines_(db, no), pr = oB10Prices_(db, no), by = oStMap_(), order = [];
    Object.keys(pick).forEach(function (id) { var l = lines.filter(function (y) { return String(y.RLineID) === id; })[0], s = pick[id]; if (!l || typeof s !== 'string') oFail_('BADINPUT|pick');
      var p = pr.filter(function (q) { return String(q.RLineID) === id && String(q.SupID) === s && !blank(q.Rate); })[0]; if (!p) oFail_('NOPRICE|' + id);
      if (!by[s]) { by[s] = []; order.push(s); } by[s].push({ l: l, rate: num(p.Rate) }); });
    if (!order.length) oFail_('BADINPUT|pick');
    order.sort(); oQeRate_(env, L);
    var made = [], vp = num(S(db, 'VATPct', 0.15));
    order.forEach(function (s) {
      var key = nn + ':' + s, ex = find(db.rows('POs'), 'Nonce', key); if (ex) { made.push(String(ex.PONo)); return; }
      var pno = oChFree_(db, 'POs', 'PONo', function () { return nextId(db, 'PO', d); }), ids = nextIds(db, 'POL', by[s].length);
      db.insert('POs', { PONo: pno, SupID: s, PODate: d, JobNo: oUncell_(r.JobNo), DeliverTo: String(r.DeliverTo || LOC.YARD), Status: 'Draft', VATPct: isFinite(vp) ? vp : 0.15, Notes: oCell_('From ' + no), RFQNo: no, MadeBy: oCell_(String(L.name || L.email)), Nonce: key, CancelReason: '' });
      db.insert('POLines', by[s].map(function (y, i) { return { LineID: ids[i], PONo: pno, ItemCode: String(y.l.ItemCode || ''), Description: y.l.Description, Unit: y.l.Unit, Qty: num(y.l.Qty), Rate: y.rate }; }));
      made.push(pno);
    });
    db.update('RFQs', oB10Rfq_(db, no), { Status: 'Awarded', POs: made.join(' ') });
    var w = oCtLog_(db, 'RFQ awarded', no, made.join(', ')), o = { no: no, pos: made }; if (w) o.warn = w; return o;
  });
}
function officeRfqCancel(token, no, ev, why) {
  officeGate_(token, null);
  return oB10W_(token, oB10Head_, function (env, db, L) {
    var r = oB10Rfq_(db, no), st = String(r.Status || 'Draft'); if (typeof ev !== 'number' || ev !== oB10RfqEv_(db, r)) oFail_('STALE');
    if (st !== 'Draft' && st !== 'Sent') oFail_('RFQSTATE|' + st); var y = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    db.update('RFQs', r, { Status: 'Cancelled', CancelReason: oCell_(y) });
    var w = oCtLog_(db, 'RFQ cancelled', String(r.RFQNo), y); return w ? { no: String(r.RFQNo), warn: w } : { no: String(r.RFQNo) };
  });
}
// officeRfqEmail: one email per supplier on the RFQ (its email on file); a supplier with none is listed back. B11-fix: gate first, as O73 reads it (now on the web list)
function officeRfqEmail(token, no, o) {
  var L = officeGate_(token, null); if (!oB10Can_(oAcc_(L))) oFail_('NOACCESS');
  o = oB10Obj_(o); var note = o.note == null ? '' : o.note, own = oB21Body_(o); if (typeof note !== 'string' || note.length > 2000) oFail_('BADINPUT|message');
  note = note.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();
  var env0 = oEnv_(), db0 = env0.db(); if (!db0) oFail_('BUSY');
  var r0 = oB10Rfq_(db0, no), st0 = String(r0.Status || 'Draft'); if (st0 !== 'Draft' && st0 !== 'Sent') oFail_('RFQSTATE|' + st0);
  var ids = oUncell_(r0.Sups).split(/\s+/).filter(Boolean), mail = function (s) { return qf3List_(oUncell_(s.Email)).map(function (e) { return e.toLowerCase(); }).filter(function (e) { return QF3_RE_.test(e); }).slice(0, 5); };
  if (!ids.some(function (id) { return mail(find(db0.rows('Suppliers'), 'SupID', id) || {}).length; })) oFail_('NOEMAIL');
  var pdf = officeRfqPdf(token, String(r0.RFQNo)), url = String(pdf && pdf.url || ''); if (!url) oFail_('NOPDF');
  return oB10W_(token, oB10Can_, function (env, db, L) {
    var k = 'ODE:RFQ:' + String(r0.RFQNo); if (env.cget(k)) oFail_('SENTNOW');
    var day = Math.floor((env.now() + 216e5) / 864e5), mk = 'OQM:' + L.email, sent = env.get(mk); if (!sent || sent.d !== day) sent = { d: day, n: 0 };
    var m = qf3Mail_(), co = co_(db), fr = qf3From_(m), r = oB10Rfq_(db, String(r0.RFQNo)), due = oDay_(r.DueDate), out = { sent: [], none: [] };
    if (sent.n + ids.filter(function (id) { return mail(find(db.rows('Suppliers'), 'SupID', id) || {}).length; }).length > 30) oFail_('LIMIT'); // the Gmail count shared with quote emails
    ids.forEach(function (id) {
      var s = find(db.rows('Suppliers'), 'SupID', id) || {}, to = mail(s); if (!to.length) { out.none.push(id); return; }
      var who = oUncell_(s.ContactPerson).trim(), body = own != null ? own.replace(/\{\{Contact\}\}/g, who || 'Sir / Madam') + '\n\n' + qf3Sig_(db) : 'Dear ' + (who || 'Sir / Madam') + ',\n\nPlease find attached our request for quotation ' + no + '. Kindly send us your best prices (excluding VAT), delivery time and price validity' + (due ? ' by ' + oDayTxt_(due) : '') + '.' + (note ? '\n\n' + note : '') + '\n\nBest regards,\n\n' + qf3Sig_(db);
      var opts = { attachments: [m.blob(url)], name: co.name }; if (fr.from) opts.from = fr.from; if (fr.replyTo) opts.replyTo = fr.replyTo;
      m.send(to.join(','), 'Request for quotation ' + no + ' — ' + co.name, body, opts); sent.n++; out.sent.push(id);
    });
    env.cput(k, 1, 60); env.put(mk, { d: day, n: sent.n });
    var w; try { if (String(r.Status || 'Draft') === 'Draft') db.update('RFQs', r, { Status: 'Sent' }); w = oCtLog_(db, 'RFQ emailed', no, ('To ' + out.sent.join(', ') + (out.none.length ? ' · no email: ' + out.none.join(', ') : '')).slice(0, 480)); } catch (e) { w = 'LOG'; }
    out.st = String(oB10Rfq_(db, no).Status); if (w) out.warn = w; return out;
  });
}
function specRfq_(db, no) {
  var r = must(db, 'RFQs', 'RFQNo', no), ls = db.rows('RFQLines').filter(function (l) { return String(l.RFQNo) === String(no); });
  if (!ls.length) throw new Error(no + ' has no lines');
  var items = db.rows('Items'), cols = [{ h: 'No.', w: 28, al: 'C' }, { h: 'Item', w: 62 }, { h: 'Description', w: 170 }, { h: 'Unit', w: 38 }, { h: 'Qty', w: 45, al: 'R' }, { h: 'Your rate (BDT)', w: 66, al: 'R' }, { h: 'Amount (BDT)', w: 73, al: 'R' }];
  var rows = ls.map(function (l, i) { var it = find(items, 'ItemCode', l.ItemCode) || {}; return [String(i + 1), dash(l.ItemCode), blank(l.Description) ? dash(it.Name) : String(l.Description), blank(l.Unit) ? dash(it.Unit) : String(l.Unit), qtyTxt(l.Qty), '', '']; });
  var dl = find(db.rows('Locations'), 'LocID', r.DeliverTo), to = dl ? (dl.LocID === LOC.YARD ? 'Our yard: ' + S(db, 'YardAddress', '') : dl.Type === 'Site' ? 'Site: ' + siteTxt_(db, dl.SiteID) : dl.Name) : dash(r.DeliverTo), co = co_(db);
  var b = [{ t: 'title', text: 'REQUEST FOR QUOTATION' },
    { t: 'pairs', rows: [['To', 'Our suppliers (sent by email)', 'RFQ No.', r.RFQNo], ['Reply by', blank(r.DueDate) ? '—' : longDate(r.DueDate), 'Date', longDate(r.RFQDate)], ['Deliver to', to, 'Job ref.', r.JobNo]] },
    { t: 'p', text: '', after: 6 }, { t: 'grid', cols: cols, rows: rows },
    { t: 'p', text: 'Please quote your unit prices in BDT excluding VAT, your delivery time and how long the prices are valid' + (blank(r.DueDate) ? '' : ', by ' + longDate(r.DueDate)) + (blank(co.CoEmail) ? '' : ', to ' + co.CoEmail) + '. This request is not an order; an order is placed only by our purchase order.', size: 9, before: 8, after: 4 }];
  if (!blank(r.Notes)) b.push({ t: 'p', text: [['Notes:  ', { bold: true }], [String(r.Notes), {}]], size: 9, after: 4 });
  b.push({ t: 'sig', cols: [{ head: 'Supplier quotation', rows: [['Company', ''], ['Quote ref.', ''], ['Delivery time', ''], ['Prices valid until', '']] }, { head: 'Supplier', rows: [['Name', ''], ['Signature', ''], ['Date', ''], ['Seal', '']] }] });
  return { kind: 'RFQs', key: 'RFQNo', id: String(no), folder: 'RFQs', file: fileName_(r.RFQNo, 'Request for quotation'), docTitle: 'Request for Quotation', docNo: String(r.RFQNo), blocks: b };
}
if (typeof PDF_SPECS === 'object' && PDF_SPECS) PDF_SPECS.RFQ = oSgWrap_('RFQ', oCtlWrap_('RFQ', specRfq_));
// ----------------------------------------------------------------- Batch 11 (29 Nov): AC › Receivables & job P/L
// Who owes: per customer, open invoices + debit notes (balance after receipts allocated) aged from their due dates (debit note: note date + the
// customer's PaymentDays, else PaymentDaysDefault): Not due · 1–30 · 31–60 · 61–90 · 90+ days past due; less money we hold for that customer
// (receipts not allocated yet = on account, advance paid on PIs whose job is not invoiced yet) = net owed. Customers with nothing open / held are left out.
// Job P/L (excl. VAT): income = invoices + debit notes − credit notes (not cancelled); costs = supplier bills on the job (not cancelled; bills from a vendor
// whose rental items went to this job = "vendor rent") + expenses on the job; P/L = income − costs. A vendor with rental challans on the job but no bill on it
// yet is listed as "vendor rent not billed yet" (we hold no rent rate, so no amount is guessed). Read only: nothing is written except the PDF.
// See: AC 1+ / Director (oArSee_).  officeRecvList(token) -> {today, custs, tot, jobs};  officeJobPl(token, job) -> {job, invs, notes, bills, exps, vch, pend};
// officeRecvPdf(token) -> {url, doc} (PDF › Receivables, "CAE Receivables <date>", record no. AR-<date>).
var OB11_TABS_ = OAR_TABS_.concat(['Bills', 'Expenses', 'Suppliers']), OB11_BK_ = ['nd', 'b30', 'b60', 'b90', 'b91'];
var OB11_OPT_ = null; // officeRecvPdf -> specRecv_ (the day of one render)
function oB11Db_(db) { if (db && !db.w4dX_) db.w4dX_ = OB11_TABS_; return db; }
function oB11Bk_(days) { return days <= 0 ? 'nd' : days <= 30 ? 'b30' : days <= 60 ? 'b60' : days <= 90 ? 'b90' : 'b91'; }
function oB11Notes_(db) { return db.hasTab('Notes') ? db.rows('Notes').filter(function (n) { return !blank(n.NoteNo) && (String(n.Kind) === 'DN' || String(n.Kind) === 'CN'); }) : []; }
function oB11NoteEx_(n) { return r2(num(n.Amount)); }
function oB11Recv_(db, day, vf) { // -> {custs, tot}  (B18: vf 'VAT' | 'NOVAT' = documents of that kind only)
  var TG = vf ? oB18Tags_(db) : null, X = oChCtx_(db), SU = oArSubs_(db), NET = oArNet_(db), now = oQDn_(day), C = oStMap_(), seen = oStMap_(), dnDays = num(S(db, 'PaymentDaysDefault', 7));
  var cu = function (id) { if (!C[id]) { var r = X.cus[id] || {}, o = C[id] = { id: id, name: oUncell_(r.Name || id), phone: oUncell_(r.Phone), open: 0, onacc: 0, adv: 0, docs: [] }; OB11_BK_.forEach(function (k) { o[k] = 0; }); } return C[id]; };
  var put = function (id, d) { var o = cu(id), dd = oQDn_(d.due), days = dd == null || now == null ? 0 : now - dd; d.days = days; o[oB11Bk_(days)] = r2(o[oB11Bk_(days)] + d.bal); o.open = r2(o.open + d.bal); o.docs.push(d); };
  var invoiced = oStMap_();
  db.rows('Invoices').forEach(function (i) { var n = String(i.InvNo); if (!OAR_INV_.test(n) || seen[n]) return; seen[n] = 1; var v = oArInvOut_(db, i, SU, NET, X); if (v.st !== 'Cancelled') invoiced[v.job] = 1;
    if (v.bal > 0.005 && v.cust && (!TG || TG['INV|' + n] === vf)) put(v.cust, { type: 'Invoice', no: n, job: v.job, d: v.d, due: v.due, tot: v.tot, bal: v.bal }); });
  oB11Notes_(db).forEach(function (n) { if (String(n.Kind) !== 'DN' || String(n.Status) === 'Cancelled' || seen['DN|' + n.NoteNo]) return; seen['DN|' + n.NoteNo] = 1;
    var no = String(n.NoteNo), t = r2(num(n.Amount) + r2(num(n.Amount) * num(n.VATPct))), bal = r2(t - (NET['DN|' + no] || 0)), c = X.cus[String(n.CustID)], pd = c && !blank(c.PaymentDays) ? num(c.PaymentDays) : dnDays, dn = oQDn_(n.NoteDate);
    if (bal > 0.005 && !blank(n.CustID) && (!TG || TG['DN|' + no] === vf)) put(String(n.CustID), { type: 'Debit note', no: no, job: oUncell_(n.JobNo), d: oDay_(n.NoteDate), due: dn == null ? '' : oQDay_(dn + pd), tot: t, bal: bal }); });
  var qj = oStMap_(); Object.keys(X.jobs).forEach(function (n) { var q = X.jobs[n].QuoteNo; if (!blank(q) && !qj[String(q)]) qj[String(q)] = n; });
  var ps = oStMap_(); db.rows('Proformas').forEach(function (p) { var n = String(p.PINo); if (blank(p.PINo) || ps[n] || String(p.Status) === 'Cancelled' || blank(p.CustID)) return; ps[n] = 1; // advance paid on a PI whose job is not invoiced yet = money we hold
    var jn = qj[String(p.QuoteNo)] || '', paid = r2(NET['PI|' + n] || 0); if (jn && invoiced[jn]) return; if (TG && TG['PI|' + n] !== vf) return; if (paid > 0.005) { var o = cu(String(p.CustID)); o.adv = r2(o.adv + paid); } });
  var AL = oArRcAl_(db), rs = oStMap_(); db.rows('Payments').forEach(function (p) { var n = String(p.PayID); if (!OAR_MR_.test(n) || rs[n] || String(p.Direction) !== 'In' || String(p.PartyType) !== 'Customer' || blank(p.PartyID)) return; rs[n] = 1; if (TG && oB18RcTag_(AL[n], TG) !== vf) return;
    var f = oArRcOut_(db, p, AL).free; if (f > 0.005) { var o = cu(String(p.PartyID)); o.onacc = r2(o.onacc + f); } });
  var tot = { open: 0, onacc: 0, adv: 0, net: 0 }; OB11_BK_.forEach(function (k) { tot[k] = 0; });
  var custs = Object.keys(C).map(function (k) { var o = C[k]; o.net = r2(o.open - o.onacc - o.adv); o.docs.sort(function (a, b) { return b.days - a.days || (a.no < b.no ? -1 : 1); }); return o; })
    .filter(function (o) { return o.open > 0.005 || o.onacc > 0.005 || o.adv > 0.005; }).sort(function (a, b) { return b.net - a.net || (a.name < b.name ? -1 : 1); });
  custs.forEach(function (o) { OB11_BK_.concat(['open', 'onacc', 'adv', 'net']).forEach(function (k) { tot[k] = r2(tot[k] + o[k]); }); });
  return { custs: custs, tot: tot };
}
function oB11Vch_(db) { // job -> {supId: [challan nos]} (posted vendor-rental deliveries / returns)
  var m = oStMap_(); db.rows('Challans').forEach(function (c) { if (String(c.MatSource || '') !== 'Vendor' || String(c.Status) !== 'Posted' || blank(c.SupID) || blank(c.JobNo) || String(c.Kind) === 'Sale') return;
    var j = m[String(c.JobNo)] = m[String(c.JobNo)] || oStMap_(), s = j[String(c.SupID)] = j[String(c.SupID)] || []; s.push({ no: String(c.ChallanNo), kind: String(c.Kind), d: oDay_(c.ChallanDate), sref: oUncell_(c.SupplierRef) }); });
  return m;
}
function oB11Pl_(db, only, vf) { // -> {jobNo: {inv, dn, cn, inc, bills, vrent, exp, cost, pl, pct, pend, D (details)}}  (B18: vf = that kind only)
  var TG = vf ? oB18Tags_(db) : null, X = oChCtx_(db), SU = oArSubs_(db), NET = oArNet_(db), V = oB11Vch_(db), P = oAcPaid_(db), out = oStMap_(), seen = oStMap_();
  var P20 = oB20Prods_(db), BX = oB20BillX_(db, P20); // B20: raw-material / production bills are carried in stock / production cost (cost of goods), not job bills
  var J = function (n) { if (!n || (only && n !== only) || !X.jobs[n]) return null; return out[n] = out[n] || { inv: 0, dn: 0, cn: 0, bills: 0, vrent: 0, exp: 0, cogs: 0, sups: oStMap_(), D: { invs: [], notes: [], bills: [], exps: [], cogs: [] } }; };
  db.rows('Invoices').forEach(function (i) { var n = String(i.InvNo); if (!OAR_INV_.test(n) || seen[n]) return; seen[n] = 1; var o = J(oUncell_(i.JobNo)); if (!o || (TG && TG['INV|' + n] !== vf)) return; var v = oArInvOut_(db, i, SU, NET, X); if (v.st === 'Cancelled') return;
    var ex = r2(v.tot - v.vat); o.inv = r2(o.inv + ex); o.D.invs.push({ no: n, kind: v.kind, d: v.d, ex: ex, vat: v.vat, tot: v.tot, bal: v.bal, st: v.st }); });
  oB11Notes_(db).forEach(function (n) { var k = String(n.Kind) + '|' + n.NoteNo; if (seen[k] || String(n.Status) === 'Cancelled') return; seen[k] = 1; var o = J(oUncell_(n.JobNo)); if (!o || (TG && TG[k] !== vf)) return; var a = oB11NoteEx_(n), dn = String(n.Kind) === 'DN';
    if (dn) o.dn = r2(o.dn + a); else o.cn = r2(o.cn + a); o.D.notes.push({ no: String(n.NoteNo), kind: dn ? 'Debit note' : 'Credit note', d: oDay_(n.NoteDate), ex: a, reason: oUncell_(n.Reason), st: String(n.Status || '') }); });
  db.rows('Bills').forEach(function (b) { var id = String(b.BillID); if (blank(b.BillID) || seen['B|' + id] || String(b.Status) === 'Cancelled') return; seen['B|' + id] = 1; var jn = oUncell_(b.JobNo), o = J(jn); if (!o || (vf && oB18T_(num(b.VAT) > 0.005 ? 1 : 0) !== vf)) return;
    var x20 = BX[id], a = r2(num(b.Amount) - (x20 ? x20.amt : 0)), s = String(b.SupID || ''), vr = !!(V[jn] && V[jn][s]); o.bills = r2(o.bills + a); if (vr) o.vrent = r2(o.vrent + a); o.sups[s] = 1;
    var x = oAcBillOut_(b, P), bo = { id: id, sup: s, supName: oUncell_((X.sups[s] || {}).Name || s), inv: x.inv, d: x.d, ex: a, vat: x.vat, bal: x.bal, st: x.st, vrent: vr }; if (x20) { bo.stk = x20.amt; bo.stkWhy = x20.why; } o.D.bills.push(bo); });
  if (db.hasTab('Expenses')) db.rows('Expenses').forEach(function (e) { var id = String(e.ExpID); if (blank(e.ExpID) || seen['E|' + id] || /^(Draft|Cancelled)$/.test(String(e.Status || '').trim())) return; seen['E|' + id] = 1; if (!blank(e.ProdID) && P20[String(e.ProdID)]) return; var o = J(oUncell_(e.JobNo)); if (!o || (vf && oB18T_(num(e.VAT) > 0.005 ? 1 : 0) !== vf)) return; // B17: a recurring draft / cancelled expense is not a cost; B20: one on a production order is in its cost
    var a = r2(num(e.Amount)); o.exp = r2(o.exp + a); o.D.exps.push({ id: id, d: oDay_(e.ExpDate), cat: oUncell_(e.Category), payee: oUncell_(e.Payee), notes: oUncell_(e.Notes), amt: a }); });
  Object.keys(V).forEach(function (jn) { J(jn); }); // a job with only vendor-rental challans still shows (vendor rent not billed yet)
  if (!vf) { var CG = oB20Cogs_(db, P20, { __p20: P20 }); Object.keys(CG).forEach(function (jn) { var o = J(jn); if (o) { o.cogs = CG[jn].amt; o.D.cogs = CG[jn].lines; } }); } // B20: cost of goods (not a VAT document: left out of the VAT / no-VAT views)
  Object.keys(out).forEach(function (jn) { var o = out[jn]; o.inc = r2(o.inv + o.dn - o.cn); o.cost = r2(o.bills + o.exp + o.cogs); o.pl = r2(o.inc - o.cost); o.pct = o.inc > 0.005 ? Math.round(o.pl / o.inc * 1000) / 10 : null;
    o.pend = Object.keys(V[jn] || {}).filter(function (s) { return !o.sups[s]; }).sort().map(function (s) { return { sup: s, name: oUncell_((X.sups[s] || {}).Name || s), ch: V[jn][s].map(function (c) { return c.no; }) }; });
    o.vch = Object.keys(V[jn] || {}).sort().map(function (s) { return { sup: s, name: oUncell_((X.sups[s] || {}).Name || s), ch: V[jn][s] }; }); delete o.sups; });
  return { X: X, pl: out, P20: P20, BX: BX };
}
function oB11JobHead_(X, n) { var j = X.jobs[n]; return { no: n, cust: String(j.CustID || ''), name: X.cust(j), type: String(j.JobType || ''), st: String(j.Status || ''), quote: blank(j.QuoteNo) ? '' : String(j.QuoteNo), order: oUncell_(j.ClientWONo) }; }
function officeRecvList(token, vf) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oArSee_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oB11Db_(env.db()); if (!db) oFail_('BUSY'); vf = oB18Vf_(vf);
  var day = oDayOf_(env.now()), R = oB11Recv_(db, day, vf), Q = oB11Pl_(db, null, vf), tot = { inc: 0, cost: 0, pl: 0, vrent: 0, pend: 0 };
  var jobs = Object.keys(Q.X.jobs).filter(function (n) { return String(Q.X.jobs[n].Status) !== 'Cancelled' || Q.pl[n]; }).sort().reverse().map(function (n) {
    var h = oB11JobHead_(Q.X, n), o = Q.pl[n] || { inv: 0, dn: 0, cn: 0, inc: 0, bills: 0, vrent: 0, exp: 0, cogs: 0, cost: 0, pl: 0, pct: null, pend: [] };
    ['inv', 'dn', 'cn', 'inc', 'bills', 'vrent', 'exp', 'cogs', 'cost', 'pl', 'pct'].forEach(function (k) { h[k] = o[k]; }); h.pend = (o.pend || []).map(function (p) { return p.name; });
    tot.inc = r2(tot.inc + h.inc); tot.cost = r2(tot.cost + h.cost); tot.pl = r2(tot.pl + h.pl); tot.vrent = r2(tot.vrent + h.vrent); if (h.pend.length) tot.pend++; return h; });
  R.custs.forEach(function (c) { c.docs = c.docs.slice(0, 200); });
  return { today: day, vf: vf, custs: R.custs, tot: R.tot, jobs: jobs, jtot: tot };
}
function officeJobPl(token, job, vf) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oArSee_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oB11Db_(env.db()); if (!db) oFail_('BUSY');
  if (typeof job !== 'string' || !job || job.length > 40) oFail_('BADINPUT|job'); vf = oB18Vf_(vf);
  var Q = oB11Pl_(db, job, vf); if (!Q.X.jobs[job]) oFail_('NOTFOUND');
  var h = oB11JobHead_(Q.X, job), o = Q.pl[job] || { inv: 0, dn: 0, cn: 0, inc: 0, bills: 0, vrent: 0, exp: 0, cogs: 0, cost: 0, pl: 0, pct: null, pend: [], vch: [], D: { invs: [], notes: [], bills: [], exps: [], cogs: [] } };
  ['inv', 'dn', 'cn', 'inc', 'bills', 'vrent', 'exp', 'cogs', 'cost', 'pl', 'pct'].forEach(function (k) { h[k] = o[k]; });
  var by = function (k) { return function (x, y) { return x[k] < y[k] ? -1 : x[k] > y[k] ? 1 : 0; }; };
  return { today: oDayOf_(env.now()), job: h, invs: o.D.invs.sort(by('d')), notes: o.D.notes.sort(by('d')), bills: o.D.bills.sort(by('d')), exps: o.D.exps.sort(by('d')), cogs: o.D.cogs || [], vch: o.vch || [], pend: o.pend || [] };
}
function oB11N_(x) { return tk(Math.round(num(x)), 0); }
function specRecv_(db) {
  var o = OB11_OPT_ || {}, day = o.day || oDayOf_(Date.now()), R = oB11Recv_(db, day, o.vf || ''), T = R.tot, n = function (x) { return Math.abs(x) < 0.5 ? '—' : oB11N_(x); };
  var b = [{ t: 'title', text: 'RECEIVABLES — WHO OWES US', sub: oUncell_(S(db, 'CompanyName', 'Core Access Engineering Ltd.')) + ' · as of ' + longDate(oDayCell_(day)) + ' · Taka, incl. VAT' + (o.vf === 'VAT' ? ' · VAT documents only' : o.vf === 'NOVAT' ? ' · documents without VAT only' : '') }];
  var cols = [{ h: 'No.', w: 26, al: 'C' }, { h: 'Customer', w: 112 }, { h: 'Not due', w: 42, al: 'R' }, { h: '1–30 days', w: 42, al: 'R' }, { h: '31–60', w: 42, al: 'R' }, { h: '61–90', w: 42, al: 'R' }, { h: '90+', w: 42, al: 'R' },
    { h: 'Open', w: 44, al: 'R' }, { h: 'Held', w: 46, al: 'R' }, { h: 'Net owed', w: 44, al: 'R' }]; // live 29 Nov: one-line headings
  var rows = R.custs.map(function (c, i) { return [String(i + 1), c.name].concat(OB11_BK_.map(function (k) { return n(c[k]); })).concat([n(c.open), n(r2(c.onacc + c.adv)), n(c.net)]); });
  if (rows.length) rows.push(['', 'Total'].concat(OB11_BK_.map(function (k) { return n(T[k]); })).concat([n(T.open), n(r2(T.onacc + T.adv)), n(T.net)]));
  b.push({ t: 'h', text: 'By customer · days past the due date' }); b.push(rows.length ? { t: 'grid', cols: cols, rows: rows, size: 7.5 } : { t: 'p', text: 'Nobody owes us anything as of this date.', size: 9 });
  var det = []; R.custs.forEach(function (c) { c.docs.forEach(function (d) { det.push([String(det.length + 1), c.name, d.type + ' ' + d.no, d.job || '—', d.d ? oQDayTxt_(d.d) : '—', d.due ? oQDayTxt_(d.due) : '—', d.days > 0 ? String(d.days) : 'not due', oB11N_(d.bal)]); }); });
  if (det.length) { b.push({ t: 'h', text: 'Open documents · ' + det.length });
    b.push({ t: 'grid', size: 7.5, cols: [{ h: 'No.', w: 26, al: 'C' }, { h: 'Customer', w: 102 }, { h: 'Document', w: 112 }, { h: 'Job', w: 66 }, { h: 'Date', w: 46, al: 'C' }, { h: 'Due', w: 46, al: 'C' }, { h: 'Days late', w: 38, al: 'C' }, { h: 'Balance', w: 46, al: 'R' }], rows: det }); }
  b.push({ t: 'p', text: 'Open = invoices and debit notes not paid yet (after receipts allocated). Held = receipts not allocated yet + advance paid on proforma invoices not invoiced yet; net owed = open − held.', size: 7.5, after: 4 });
  return { kind: 'Jobs', key: 'JobNo', id: '', folder: 'Receivables', file: 'CAE Receivables ' + day + (o.vf === 'VAT' ? ' VAT' : o.vf === 'NOVAT' ? ' no VAT' : ''), docTitle: 'Receivables', docNo: 'AR-' + day, blocks: b };
}
function oQDayTxt_(d) { var p = String(d).split('-'); return p.length === 3 ? p[2] + '-' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(p[1]) - 1] + '-' + p[0].slice(2) : String(d); }
if (typeof PDF_SPECS === 'object' && PDF_SPECS) PDF_SPECS.Recv = oSgWrap_('Recv', oCtlWrap_('Recv', specRecv_));
function officeRecvPdf(token, vf) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oArSee_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oB11Db_(env.db()); if (!db) oFail_('BUSY'); vf = oB18Vf_(vf);
  var st = QF5_STUB_ || {}, prev = OQ_ACT_, k = OB11_OPT_, r; OB11_OPT_ = { day: oDayOf_(env.now()), vf: vf }; OQ_ACT_ = 'office:' + L.email;
  try { r = (st.make || makePdf)(db, 'Recv', '', { noLink: true }); } finally { OB11_OPT_ = k; OQ_ACT_ = prev; }
  return { url: String(r && r.url || ''), doc: String(r && r.doc || '') };
}
OFFICE_WEB_API_.push('officeRecvList', 'officeJobPl', 'officeRecvPdf');
// B11-fix (user 29 Nov 18:30): calls the office page makes that were never on the web list (worked only for the script owner's own login)
OFFICE_WEB_API_.push('officeItemThumbs', 'officeItemPicPut', 'officeQuotePicPut', 'officePoList', 'officePoSave', 'officePoSend', 'officePoCancel', 'officePoReceive', 'officePoPdf',
  'officeRfqSave', 'officeRfqPrices', 'officeRfqAward', 'officeRfqCancel', 'officeRfqEmail', 'officeRfqPdf');

// ----------------------------------------------------------------- Batch 12 (29 Nov): AC credit notes + damage → debit note (office)
// Credit note (Mushak-6.7) against one invoice: reason + total credited (incl. VAT at the invoice's VAT %) ≤ what is still owed on it; stored as Notes Kind CN
// (Amount = before VAT, as the engine keeps notes). From then the invoice owes that much less everywhere (engine docInfo / openDocs, receipts, receivables, job P/L).
// Debit note from damage / loss: the job's open Damage rows (returned damaged / lost, no note yet), each Charge Yes / No set here, then the engine
// damageToDebitNote (Yes rows charged at repair / replacement rates, No rows Waived). Both: PDF · Print · Email (Draft -> Sent) · Cancel (head, reason).
// Cancel: a credit note -> the invoice owes it again; a debit note (nothing received on it) -> its damage rows open again (can be charged again).
// officeCnMake(token, x)   x = {nonce, inv, date, amt (total credited, incl. VAT), reason} -> {no, again?}
// officeDnMake(token, x)   x = {nonce, job, date, ch: {DamageID: 'Yes' | 'No'}} -> {no, again?}
// officeNoteCancel(token, no, why) -> {no} · officeNotePdf(token, no) -> {url, doc} · officeDocEmail(token, 'Note', no, o)
// Codes: BADINPUT|field, NOTFOUND, INVSTATE|status, OVERPAY|still owed, NOTESTATE|status, NOTEPAID|received, BILLERR|text, INVCN|credited (invoice cancel).
var OB12_NO_ = /^CAE\/(CN|DN)\/20\d\d\/\d{3,6}$/, OB12_COLS_ = ['Nonce', 'MadeBy', 'CancelReason'];
ODE_T_.Note = ['Note', 'Notes', 'NoteNo', 'CustID'];
OAR_PDF_.Note = ['Notes', 'NoteNo', function (db, no) { return oB12Row_(db, no); }];
function oB12Setup_(env, db) { // Notes + Nonce / MadeBy / CancelReason, Damage + Chargeable (once)
  if (env.get('OB12SET') === 1 && OB12_COLS_.every(function (c) { return db.headers('Notes').indexOf(c) >= 0; })) return;
  OB12_COLS_.forEach(function (c) { if (db.ensureColumn('Notes', c) && db.ss) { var s = db.sheet('Notes'), j = db.headers('Notes').indexOf(c) + 1; s.getRange(2, j, Math.max(s.getMaxRows() - 1, 1), 1).clearDataValidations(); } });
  if (db.hasTab('Damage')) db.ensureColumn('Damage', 'Chargeable');
  env.put('OB12SET', 1);
}
function oB12Row_(db, no) { var n = typeof no === 'string' && OB12_NO_.test(no) && db.hasTab('Notes') ? find(db.rows('Notes'), 'NoteNo', no) : null; if (!n || (String(n.Kind) !== 'CN' && String(n.Kind) !== 'DN')) oFail_('NOTFOUND'); return n; }
function oB12CnMap_(db) { var m = oStMap_(); if (db.hasTab('Notes')) db.rows('Notes').forEach(function (n) { if (String(n.Kind) === 'CN' && !blank(n.InvNo) && String(n.Status) !== 'Cancelled') { var k = String(n.InvNo); m[k] = r2((m[k] || 0) + noteTotal_(n)); } }); return m; }
function oB12Nts_(db, NET) { // credit + debit notes for the Notes tab (dns stays the AC2 list the receipt form uses)
  if (!db.hasTab('Notes')) return []; var seen = oStMap_();
  return db.rows('Notes').filter(function (n) { var k = String(n.NoteNo); if ((String(n.Kind) !== 'CN' && String(n.Kind) !== 'DN') || !OB12_NO_.test(k) || seen[k]) return false; seen[k] = 1; return true; }).map(function (n) {
    var k = String(n.Kind), t = noteTotal_(n), paid = k === 'DN' ? r2(NET['DN|' + String(n.NoteNo)] || 0) : 0, cx = String(n.Status) === 'Cancelled';
    return { no: String(n.NoteNo), kind: k, inv: oUncell_(n.InvNo), cust: String(n.CustID || ''), job: oUncell_(n.JobNo), d: oDay_(n.NoteDate), ex: r2(num(n.Amount)), vat: r2(t - num(n.Amount)), tot: t, paid: paid, bal: k === 'DN' && !cx ? Math.max(0, r2(t - paid)) : 0, over: k === 'DN' && !cx ? Math.max(0, r2(paid - t)) : 0, rev: num(n.Rev) || 0, after: String(n.AfterSent) === 'Yes' && !cx, ev: oB32NoteEv_(n),
      st: String(n.Status || 'Draft'), reason: oUncell_(n.Reason), by: oUncell_(n.MadeBy), why: oUncell_(n.CancelReason), pdf: !blank(n.PDF) }; });
}
function oB12Dmg_(db, X) { // jobs with damage / loss not on a note yet -> [{job, cust, name, rows: [{id, item, name, ch, dmg, lost, charge, amt}]}]
  if (!db.hasTab('Damage')) return []; var J = oStMap_(), its = oStMap_(); db.rows('Items').forEach(function (i) { if (!its[String(i.ItemCode)]) its[String(i.ItemCode)] = i; });
  db.rows('Damage').forEach(function (d) { var jn = String(d.JobNo || ''); if (blank(d.DamageID) || !jn || String(d.Status) !== 'Open' || !blank(d.DNNo) || !X.jobs[jn]) return;
    var it = its[String(d.ItemCode)] || {}, amt = null; try { amt = damageCharge(db, d); } catch (e) { amt = null; }
    var o = J[jn] = J[jn] || { job: jn, cust: String(X.jobs[jn].CustID || ''), name: X.cust(X.jobs[jn]), type: String(X.jobs[jn].JobType || ''), rows: [] };
    o.rows.push({ id: String(d.DamageID), item: String(d.ItemCode || ''), name: oUncell_(it.Name || d.ItemCode), ch: oUncell_(d.ChallanNo), dmg: num(d.QtyDamaged), lost: num(d.QtyLost), charge: String(d.Chargeable || ''),
      amt: amt, miss: (num(d.QtyDamaged) > 0 && !num(it.RepairRate)) || (num(d.QtyLost) > 0 && !num(it.ReplacementCost)) }); });
  return Object.keys(J).sort().map(function (k) { return J[k]; });
}
function oB12Nonce_(db, nonce) { return db.hasTab('Notes') && db.headers('Notes').indexOf('Nonce') >= 0 ? db.rows('Notes').filter(function (n) { return String(n.Nonce) === nonce; })[0] : null; }
function oB12Ex_(T, r) { // the before-VAT amount whose total (amount + VAT rounded, as everywhere) is T, else the nearest below
  var a = r2(T / (1 + r)), best = null; [0, -0.01, 0.01, -0.02].forEach(function (d) { var x = r2(a + d), t = r2(x + r2(x * r)); if (x > 0 && t <= T + 0.0005 && (best === null || t > r2(best + r2(best * r)))) best = x; }); return best;
}
function officeCnMake(token, x) {
  officeGate_(token, null);
  return oStW_(token, oArCan_, function (env, db, L) {
    x = oAcObj_(x); oArDb_(db); oArSetup_(env, db); oB12Setup_(env, db);
    if (typeof x.nonce !== 'string' || !OAC_NONCE_.test(x.nonce)) oFail_('BADINPUT|nonce');
    var was = oB12Nonce_(db, x.nonce); if (was) return { no: String(was.NoteNo), again: true }; // a retry: the note the first try made
    var i = oArInv_(db, x.inv), n = String(i.InvNo), st = String(i.Status || 'Draft');
    if (st === 'Cancelled' || st === 'Draft') oFail_('INVSTATE|' + st); // a Draft invoice: change / cancel it instead
    var date = oCtDay_(x.date, env, 'date'); if (!date || oQDn_(date) > oQDn_(new Date(env.now())) || oQDn_(date) < (oQDn_(i.InvDate) || 0)) oFail_('BADINPUT|date');
    var T = oQeNum_(x.amt, 0.01, OAC_MAX_, 2, 'amount'), why = oQeTxt_(x.reason, 200, 'reason', true), bal = docInfo(db, 'INV', n).balance;
    if (T > bal + 0.005) oFail_('OVERPAY|' + bal);
    var r = num(i.VATPct), a = oB12Ex_(T, r); if (a === null) oFail_('BADINPUT|amount');
    oQeRate_(env, L);
    var dc = date, no = oChFree_(db, 'Notes', 'NoteNo', function () { return nextId(db, 'CN', dc); }), row = { NoteNo: no, Kind: 'CN', NoteDate: date, InvNo: n, JobNo: oUncell_(i.JobNo), CustID: String(i.CustID || ''), Reason: oCell_(why), Amount: a, VATPct: r, Status: 'Draft', Nonce: x.nonce, MadeBy: oCell_(String(L.name || L.email)) };
    db.insert('Notes', row);
    try { refreshDoc(db, 'INV', n); } catch (e) { /* its status is put right on its next change */ }
    var w = oCtLog_(db, 'Credit note made', no, n + ' · Tk ' + noteTotal_(row) + ' · ' + why); return w ? { no: no, warn: w } : { no: no };
  });
}
function officeDnMake(token, x) {
  officeGate_(token, null);
  return oStW_(token, oArCan_, function (env, db, L) {
    x = oAcObj_(x); oArDb_(db); oArSetup_(env, db); oB12Setup_(env, db);
    if (typeof x.nonce !== 'string' || !OAC_NONCE_.test(x.nonce)) oFail_('BADINPUT|nonce');
    var was = oB12Nonce_(db, x.nonce); if (was) return { no: String(was.NoteNo), again: true };
    var K = 'OB12D:' + x.nonce, op = env.get(K), jn = typeof x.job === 'string' ? x.job : '', j = jn ? find(db.rows('Jobs'), 'JobNo', jn) : null; if (!j || blank(j.JobNo)) oFail_('BADINPUT|job');
    var mine = function () { return op ? db.rows('Notes').filter(function (n) { return String(n.Kind) === 'DN' && String(n.JobNo) === jn && op.had.indexOf(String(n.NoteNo)) < 0; })[0] : null; };
    var fin = function (n, again) { var u = { Nonce: x.nonce }; if (blank(n.MadeBy)) u.MadeBy = oCell_(String(L.name || L.email)); db.update('Notes', n, u); env.del(K); var o = { no: String(n.NoteNo) }; if (again) o.again = true; return o; };
    if (op && op.job === jn && mine()) return fin(mine(), true); // the engine wrote the note, the nonce did not go in: that note
    var date = oCtDay_(x.date, env, 'date'); if (!date || oQDn_(date) > oQDn_(new Date(env.now()))) oFail_('BADINPUT|date');
    var open = db.rows('Damage').filter(function (d) { return String(d.JobNo) === jn && String(d.Status) === 'Open' && blank(d.DNNo) && !blank(d.DamageID); });
    if (!open.length) oFail_('NOTHING');
    var ch = x.ch == null ? {} : x.ch; if (typeof ch !== 'object' || Array.isArray(ch)) oFail_('BADINPUT|charge');
    Object.keys(ch).forEach(function (id) { if (!open.some(function (d) { return String(d.DamageID) === id; }) || (ch[id] !== 'Yes' && ch[id] !== 'No')) oFail_('BADINPUT|charge ' + id); });
    if (!open.some(function (d) { return (ch[String(d.DamageID)] || String(d.Chargeable)) === 'Yes'; })) oFail_('BADINPUT|charge (nothing marked Yes)');
    oQeRate_(env, L);
    open.forEach(function (d) { var v = ch[String(d.DamageID)]; if (v && v !== String(d.Chargeable)) db.update('Damage', d, { Chargeable: v }); });
    op = { job: jn, had: db.rows('Notes').filter(function (n) { return String(n.JobNo) === jn; }).map(function (n) { return String(n.NoteNo); }) }; env.put(K, op); // durable, just before the engine writes
    var no; try { no = damageToDebitNote(db, jn, { date: date }); } catch (e) { var m = String(e && e.message || e), got = mine(); if (got) return fin(got, false); env.del(K); /* the note went in before the error: that note */ if (/^(BADINPUT|NOTHING|BUSY|SLOW|NOACCESS|STALE)\b/.test(m)) throw e; oFail_('BILLERR|' + m.replace(/[\r\n|]+/g, ' ').slice(0, 200)); }
    var o = fin(find(db.rows('Notes'), 'NoteNo', no), false), w = oCtLog_(db, 'Debit note made (office)', no, jn); if (w) o.warn = w; return o;
  });
}
function officeNoteCancel(token, no, why) {
  officeGate_(token, null);
  return oStW_(token, oArHead_, function (env, db, L) {
    oArDb_(db); oArSetup_(env, db); oB12Setup_(env, db);
    var n = oB12Row_(db, no), k = String(n.NoteNo), dn = String(n.Kind) === 'DN', back = function () { return dn ? db.rows('Damage').filter(function (d) { return String(d.DNNo) === k; }) : []; };
    var free = function () { back().forEach(function (d) { db.update('Damage', d, { DNNo: '', Status: 'Open' }); }); }; // charged again on a new note
    if (String(n.Status) === 'Cancelled') { if (back().length) { free(); return { no: k, again: true }; } oFail_('NOTESTATE|Cancelled'); } // a cancel that stopped half-way: its damage rows now
    var paid = dn ? r2(oArNet_(db)['DN|' + k] || 0) : 0; if (paid > 0.005) oFail_('NOTEPAID|' + paid);
    var r = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    db.update('Notes', n, { Status: 'Cancelled', CancelReason: oCell_(r) }); free(); // the note first: a stop after it never leaves damage charged twice
    if (!dn && !blank(n.InvNo) && find(db.rows('Invoices'), 'InvNo', String(n.InvNo))) try { refreshDoc(db, 'INV', String(n.InvNo)); } catch (e) { /* put right on its next change */ }
    var w = oCtLog_(db, (dn ? 'Debit' : 'Credit') + ' note cancelled', k, r); return w ? { no: k, warn: w } : { no: k };
  });
}
function officeNotePdf(token, no) { officeGate_(token, null); return oArPdf_(token, 'Note', no); }
OFFICE_WEB_API_.push('officeCnMake', 'officeDnMake', 'officeNoteCancel', 'officeNotePdf');
// ----------------------------------------------------------------- B32 (9 Dec 2026): correct an invoice at any stage, a receipt, release / re-allocate, refund overpaid credit, correct credit / debit notes
// officeInvCorrect(token, no, ev, d, why)  d = {date, due, cust, job, vat: 'add' | 'incl' | 'none', vatPct, adv, m63, lines: [{desc, unit, qty, months, rate}]} (only what changes; Draft / Sent / Part paid / Paid, never Cancelled) -> {no, ev, st, rev, over, after, url | pdfErr}
// officeRcCorrect(token, id, ev, d, why)   d = {date, method, ref, bank, cust, amt, vds, m66} (a live receipt) -> {id, ev, rev, after, url | pdfErr}
// officeRcRelease(token, id, ev, moves, why) moves = [{type, no, amt, to: 'acct' | {type, no}}] moves money this receipt put on a document: back on account or onto another document of the customer (a reversal row + a new row, never a delete) -> {id, ev, moved, free}
// officeRcRefund(token, x)                 x = {nonce, id, date, amt, method, ref, bank, reason} refunds money on account (never applied) back to the customer -> {rf, id, free, again?}
// officeRfCancel(token, rf, why)           a refund recorded by mistake: the money is on account again
// officeNoteCorrect(token, no, ev, d, why) d = {date, tot (incl. VAT), vatPct, reason, inv (credit note)} -> {no, ev, st, rev, over, after, url | pdfErr}
// Who: oArHead_ (Directors / AC level 3). Below the money received = overpaid (never blocked). The PDF is remade outside the lock and replaces the linked one. Rev + AfterSent on Invoices / Payments / Notes; Refunds is a new tab (RF numbers).
// Codes: NOTFOUND, STALE, INVSTATE|Cancelled, RCSTATE|status, NOTESTATE|Cancelled, BADINPUT|field, NOTHING, PARTYRCT|receipt, INVCN|credit, RCALLOC|allocated, RCPARTY|document, NOFREE|free, NOACCESS, BUSY, SLOW, BILLKIND|kind.
var OB32_RH_ = ['RefundID', 'RefundDate', 'CustID', 'PayID', 'Amount', 'Method', 'RefNo', 'Bank', 'Reason', 'Status', 'MadeBy', 'CancelReason', 'Nonce'], OB32_RF_ = /^CAE\/RF\/20\d\d\/\d{3,6}$/;
function oB32Can_(a) { return oArHead_(a); }
function oB32Col_(db, t, c) { if (db.hasTab(t) && db.headers(t).indexOf(c) < 0 && db.ensureColumn(t, c) && db.ss) { var s = db.sheet(t), j = db.headers(t).indexOf(c) + 1; s.getRange(2, j, Math.max(s.getMaxRows() - 1, 1), 1).clearDataValidations(); return true; } return false; }
function oB32Up_(db) { // Rev + AfterSent on the three tabs; the Refunds tab (once; small)
  var d = []; ['Invoices', 'Payments', 'Notes'].forEach(function (t) { ['Rev', 'AfterSent'].forEach(function (c) { if (oB32Col_(db, t, c)) d.push(t + '.' + c); }); });
  if (!db.hasTab('Refunds')) { db.ensureTab('Refunds', OB32_RH_); d.push('Refunds'); } else OB32_RH_.forEach(function (c) { if (oB32Col_(db, 'Refunds', c)) d.push('Refunds.' + c); });
  if (!db.rows('Sequences').some(function (q) { return String(q.SeqKey).indexOf('RF-') === 0; })) { var y = String(new Date().getFullYear()); db.insert('Sequences', { SeqKey: 'RF-' + y, Prefix: 'CAE/RF/', Year: y, Pad: 3, LastNo: 0 }); d.push('Sequences RF'); }
  if (d.length) log_(db, 'Upgrade B32', '', d.join(', '));
}
function oB32H_(vals) { return oQHash_(JSON.stringify(vals.map(function (v) { return v instanceof Date ? v.getTime() : String(v == null ? '' : v); }))); }
function oB32Lines_(db, n) { return db.rows('InvoiceLines').filter(function (l) { return String(l.InvNo) === n; }).sort(function (a, b) { return String(a.LineID) < String(b.LineID) ? -1 : 1; }); }
function oB32InvEv_(db, i) { return oB32H_([oArInvEv_(i), i.DueDate, i.PeriodFrom, i.PeriodTo, i.VATIncl, i.Rev, i.AfterSent, JSON.stringify(oB32Lines_(db, String(i.InvNo)).map(function (l) { return [l.Description, l.Unit, l.Qty, l.Months, l.Rate]; }))]); }
function oB32RcEv_(db, p) { var id = String(p.PayID); return oB32H_(['PayID', p.PayDate, p.PartyID, p.Method, p.RefNo, p.Bank, p.Amount, p.VDSDeducted, p.Mushak66Received, p.ChequeStatus, p.Rev, p.AfterSent, payAvailable(db, p), db.rows('Allocations').filter(function (a) { return String(a.PayID) === id; }).length, db.hasTab('Refunds') ? db.rows('Refunds').filter(function (r) { return String(r.PayID) === id; }).length : 0]); }
function oB32NoteEv_(n) { return oB32H_(['NoteNo', n.Kind, n.NoteDate, n.InvNo, n.CustID, n.Reason, n.Amount, n.VATPct, n.Status, n.Rev, n.AfterSent]); }
function oB32Sent_(db, no, st, row) { return ['Sent', 'Part paid', 'Paid', 'Overdue'].indexOf(st) >= 0 || String(row.AfterSent) === 'Yes' || oB31Emailed_(db, no); }
function oB32Pdf_(token, what, res, no) { try { var f = oArPdf_(token, what, no); res.url = f.url; } catch (e) { res.pdfErr = 1; } return res; } // outside the lock; a failed PDF never undoes the correction
function oB32InvOut_(db, no) { var i = oArInv_(db, no), x = docInfo(db, 'INV', no); return { no: no, ev: oB32InvEv_(db, i), st: String(i.Status || 'Draft'), rev: num(i.Rev) || 0, over: r2(Math.max(0, -x.balance)), after: String(i.AfterSent) === 'Yes' }; }
function oB32Vat_(db, i, d) { // -> {pct, incl} the invoice would have; null when d does not touch VAT
  if (d.vat == null && d.vatPct == null) return null;
  var mode = d.vat != null ? d.vat : vatIncl_(i) ? 'incl' : num(i.VATPct) > 0 ? 'add' : 'none';
  if (['add', 'incl', 'none'].indexOf(mode) < 0) oFail_('BADINPUT|VAT');
  if (mode === 'none') return { pct: 0, incl: false };
  var pct = d.vatPct != null ? oQeNum_(d.vatPct, 0.01, 100, 2, 'VAT %') / 100 : num(i.VATPct) > 0 ? num(i.VATPct) : num(S(db, 'VATPct', 0.15));
  return { pct: Math.round(pct * 1e4) / 1e4, incl: mode === 'incl' };
}
function officeInvCorrect(token, no, ev, d, why) {
  officeGate_(token, null);
  var res = oStW_(token, oB32Can_, function (env, db, L) {
    d = d && typeof d === 'object' && !Array.isArray(d) ? d : {}; oArDb_(db); oArSetup_(env, db); oB32Up_(db);
    var i = oArInv_(db, no), n = String(i.InvNo), st = String(i.Status || 'Draft');
    if (st === 'Cancelled') oFail_('INVSTATE|Cancelled');
    if (typeof ev !== 'number' || ev !== oB32InvEv_(db, i)) oFail_('STALE');
    var r = oWhy_(why), patch = {}, ln = [], kind = String(i.Kind || ''), cust = String(i.CustID || ''), put = function (k, nv, show) { var o = oUncell_(i[k]); if (String(nv) !== o) { patch[k] = typeof nv === 'string' ? oCell_(nv) : nv; ln.push(k + ': ' + (o || '–') + ' → ' + (show == null ? nv : show)); } };
    if (d.cust != null) { var c = oArCust_(db, d.cust); cust = String(c.CustID);
      if (cust !== String(i.CustID)) {
        var an = oB34DocNet_(db, 'INV', n); Object.keys(an).forEach(function (id) { if (Math.abs(an[id]) > 0.005) { var pay = find(db.rows('Payments'), 'PayID', id); if (pay && String(pay.PartyID) !== cust) oFail_('PARTYRCT|' + id); } });
        var cx = cnOn_(db, n); if (cx > 0.005) oFail_('INVCN|' + cx); put('CustID', cust); } }
    if (d.job != null) { var jn = typeof d.job === 'string' ? d.job.trim() : '', j = jn ? find(db.rows('Jobs'), 'JobNo', jn) : null;
      if (jn !== oUncell_(i.JobNo)) { if (['Hire', 'Final', 'Milestone', 'Advance'].indexOf(kind) >= 0) oFail_('BILLKIND|' + kind); if (!j || blank(j.JobNo) || String(j.CustID) !== cust) oFail_('BADINPUT|job'); put('JobNo', jn); } }
    var jf = patch.JobNo != null ? oUncell_(patch.JobNo) : oUncell_(i.JobNo); // the final customer and the final job must belong together (also when only the customer changes)
    if (patch.CustID != null && jf) { var jr = find(db.rows('Jobs'), 'JobNo', jf); if (!jr || String(jr.CustID) !== cust) oFail_('BADINPUT|job (it belongs to another customer)'); }
    if (d.date != null) { var dt = oCtDay_(d.date, env, 'invoice date'); if (!dt || oQDn_(dt) > oQDn_(new Date(env.now()))) oFail_('BADINPUT|invoice date'); if (oDay_(dt) !== oDay_(i.InvDate)) { patch.InvDate = dt; ln.push('InvDate: ' + (oDay_(i.InvDate) || '–') + ' → ' + oDay_(dt)); } }
    if (d.due != null) { var du = d.due === '' ? '' : oCtDay_(d.due, env, 'due date'); if (du === null || (d.due !== '' && !du)) oFail_('BADINPUT|due date'); if ((du ? oDay_(du) : '') !== oDay_(i.DueDate)) { patch.DueDate = du; ln.push('DueDate: ' + (oDay_(i.DueDate) || '–') + ' → ' + (du ? oDay_(du) : '–')); } }
    if (d.m63 != null) put('Mushak63No', oCell_(oQeTxt_(d.m63, 30, 'Mushak-6.3 no.')) || '');
    var vt = oB32Vat_(db, i, d); if (vt) { if (vt.pct !== r2(num(i.VATPct) * 1e4) / 1e4 && vt.pct !== num(i.VATPct)) { patch.VATPct = vt.pct; ln.push('VAT %: ' + r2(num(i.VATPct) * 100) + ' → ' + r2(vt.pct * 100)); }
      if (vt.incl !== vatIncl_(i)) { patch.VATIncl = vt.incl ? 'Yes' : ''; ln.push('VAT: ' + (vatIncl_(i) ? 'included' : 'added') + ' → ' + (vt.incl ? 'included' : 'added')); } }
    var old = oB32Lines_(db, n), nl = null;
    if (d.lines != null) {
      if (!Array.isArray(d.lines) || !d.lines.length || d.lines.length > 60) oFail_('BADINPUT|lines'); var ex = d.lines.length;
      nl = d.lines.map(function (l, k) { l = oAcObj_(l); var t = 'line ' + (k + 1), o = old[k] || {};
        if (o.InvNo != null && String(l.desc) === oUncell_(o.Description) && String(l.unit == null ? '' : l.unit) === oUncell_(o.Unit) && num(l.qty) === num(o.Qty) && (blank(l.months) ? blank(o.Months) : num(l.months) === num(o.Months)) && num(l.rate) === num(o.Rate)) // an unchanged line stays as stored (hire billing can make a negative quantity or a 3-decimal rate)
          return { ItemCode: o.ItemCode == null ? '' : o.ItemCode, Description: o.Description, Unit: o.Unit, Qty: num(o.Qty), Months: blank(o.Months) ? '' : num(o.Months), Rate: num(o.Rate) };
        var pm = /CAE\/PI\/20\d\d\/\d{3,6}/.exec(oUncell_(o.Description)); if (pm && String(l.desc).indexOf(pm[0]) < 0) oFail_('BADINPUT|' + t + ' keeps the proforma no. ' + pm[0]); // the advance line is how the PI is known to be invoiced
        return { ItemCode: o.ItemCode == null ? '' : o.ItemCode, Description: oCell_(oQeTxt_(l.desc, 200, t + ' description', true)), Unit: oCell_(oQeTxt_(l.unit, 20, t + ' unit')), Qty: oQeNum_(l.qty, 0.001, OAC_MAX_, 3, t + ' quantity'),
          Months: l.months === '' || l.months == null ? '' : oQeNum_(l.months, 0.001, 1200, 3, t + ' months'), Rate: oQeNum_(l.rate, 0, OAC_MAX_, 2, t + ' rate') }; });
      old.slice(nl.length).forEach(function (o) { var pm = /CAE\/PI\/20\d\d\/\d{3,6}/.exec(oUncell_(o.Description)); if (pm) oFail_('BADINPUT|the advance line of ' + pm[0] + ' cannot be removed'); });
      var sig = function (a) { return JSON.stringify(a.map(function (l) { return [oUncell_(l.Description), oUncell_(l.Unit), num(l.Qty), blank(l.Months) ? '' : num(l.Months), num(l.Rate)]; })); };
      if (sig(nl) !== sig(old)) ln.push('lines: ' + r2(sum(old, lineAmt)) + ' (' + old.length + ') → ' + r2(sum(nl, lineAmt)) + ' (' + nl.length + ')'); else nl = null; }
    var sub = r2(sum(nl || old, lineAmt)), pct2 = patch.VATPct != null ? patch.VATPct : num(i.VATPct), in2 = patch.VATIncl != null ? patch.VATIncl === 'Yes' : vatIncl_(i), gross = grossOf_(sub, pct2, in2);
    if (d.adv != null) { var av = oQeNum_(d.adv, 0, OAC_MAX_, 2, 'advance set off'); if (kind === 'Advance' && av > 0) oFail_('BADINPUT|advance set off'); if (av > gross + 0.005) oFail_('BADINPUT|advance set off above the total'); if (av !== r2(num(i.AdvanceAdjusted))) {
        var ja = find(db.rows('Jobs'), 'JobNo', jf), room = ja ? r2(unadjustedAdvance(db, ja, kind === 'Advance') + (patch.JobNo != null ? 0 : num(i.AdvanceAdjusted))) : 0; if (av > room + 0.005) oFail_('BADINPUT|advance set off above the advance available on the job (Tk ' + room + ')'); // the same advance the invoice maker uses; this invoice's own set-off is given back first
        patch.AdvanceAdjusted = av; ln.push('AdvanceAdjusted: ' + r2(num(i.AdvanceAdjusted)) + ' → ' + av); } }
    else if (r2(num(i.AdvanceAdjusted)) > gross + 0.005) oFail_('BADINPUT|advance set off above the total');
    if (!ln.length) oFail_('NOTHING');
    oQeRate_(env, L);
    var sent = oB32Sent_(db, n, st, i);
    patch.Rev = (num(i.Rev) || 0) + 1; if (sent) patch.AfterSent = 'Yes';
    if ('VATIncl' in patch) oB4Col_(db, 'Invoices', 'VATIncl');
    if (nl) { var ids = nl.length > old.length ? nextIds(db, 'IL', nl.length - old.length) : [], add = [];
      nl.forEach(function (l, k) { if (k < old.length) uiPutRow_(db, 'InvoiceLines', old[k], l); else { l.LineID = ids[k - old.length]; l.InvNo = n; add.push(l); } });
      if (add.length) db.insert('InvoiceLines', add); uiDelRows_(db, 'InvoiceLines', old.slice(nl.length)); }
    db.update('Invoices', find(db.rows('Invoices'), 'InvNo', n), patch);
    var oldCust = String(i.CustID || ''); refreshDoc(db, 'INV', n);
    var o = oB32InvOut_(db, n), w = oCtLog_(db, 'Correct invoice', n, (ln.join('; ') + ' — ' + r).slice(0, 900)); if (w) o.warn = w; return o;
  });
  return oB32Pdf_(token, 'Invoice', res, no);
}
function oB32RcState_(db, p) { if (payVoid_(String(p.ChequeStatus))) oFail_('RCSTATE|' + String(p.ChequeStatus)); }
function officeRcCorrect(token, id, ev, d, why) {
  officeGate_(token, null);
  var res = oStW_(token, oB32Can_, function (env, db, L) {
    d = d && typeof d === 'object' && !Array.isArray(d) ? d : {}; oArDb_(db); oArSetup_(env, db); oB32Up_(db);
    var p = oArRc_(db, id), pid = String(p.PayID); oB32RcState_(db, p);
    if (typeof ev !== 'number' || ev !== oB32RcEv_(db, p)) oFail_('STALE');
    var r = oWhy_(why), patch = {}, ln = [], als = db.rows('Allocations').filter(function (a) { return String(a.PayID) === pid; }), got = r2(sum(als, function (a) { return num(a.Amount); }));
    var put = function (k, nv) { var o = oUncell_(p[k]); if (String(nv) !== o) { patch[k] = typeof nv === 'string' ? oCell_(nv) : nv; ln.push(k + ': ' + (o || '–') + ' → ' + (nv === '' ? '–' : nv)); } };
    var method = String(p.Method), amt = r2(num(p.Amount)), vds = r2(num(p.VDSDeducted)), m66 = String(p.Mushak66Received) === 'Yes';
    if (d.cust != null) { var c = oArCust_(db, d.cust); if (String(c.CustID) !== String(p.PartyID)) { var nk = {}; als.forEach(function (a) { var k = a.DocType + '|' + a.DocNo; nk[k] = r2((nk[k] || 0) + num(a.Amount)); }); var al = Object.keys(nk).filter(function (k) { return Math.abs(nk[k]) > 0.005; })[0]; if (al) oFail_('RCPARTY|' + al.split('|')[1]); // net per document: a fully released allocation no longer blocks
      var rfd = oB32Refunded_(db, pid); if (rfd > 0.005) oFail_('RCREFUND|' + rfd); // a live refund belongs to the customer it was paid to
      put('PartyID', String(c.CustID)); } }
    if (d.date != null) { var dt = oCtDay_(d.date, env, 'date'); if (!dt || oQDn_(dt) > oQDn_(new Date(env.now()))) oFail_('BADINPUT|date'); if (oDay_(dt) !== oDay_(p.PayDate)) { patch.PayDate = dt; ln.push('PayDate: ' + (oDay_(p.PayDate) || '–') + ' → ' + oDay_(dt)); } }
    if (d.method != null) { if (OAR_METHODS_.indexOf(d.method) < 0) oFail_('BADINPUT|method'); method = d.method; put('Method', method); }
    var chq = method === 'Cheque' || method === 'Pay order', was = String(p.ChequeStatus || 'NA');
    if (d.method != null || d.ref != null) { var ref = d.ref != null ? oQeTxt_(d.ref, 40, 'reference no.', chq) : oUncell_(p.RefNo); if (chq && !ref) oFail_('BADINPUT|reference no.'); put('RefNo', ref); }
    if (d.bank != null) put('Bank', oQeTxt_(d.bank, 60, 'bank'));
    if (d.amt != null) { amt = oQeNum_(d.amt, 0.01, OAC_MAX_, 2, 'amount'); if (amt !== r2(num(p.Amount))) { patch.Amount = amt; ln.push('Amount: ' + r2(num(p.Amount)) + ' → ' + amt); } }
    if (d.vds != null) { vds = d.vds === '' || d.vds === 0 ? 0 : oQeNum_(d.vds, 0.01, OAC_MAX_, 2, 'VAT deducted'); if (vds !== r2(num(p.VDSDeducted))) { patch.VDSDeducted = vds || ''; ln.push('VDS: ' + r2(num(p.VDSDeducted)) + ' → ' + vds); } }
    if (d.m66 != null) { if (typeof d.m66 !== 'boolean') oFail_('BADINPUT|Mushak-6.6'); m66 = vds > 0 && d.m66; }
    var m66v = vds > 0 ? (m66 ? 'Yes' : 'No') : 'NA'; if (m66v !== String(p.Mushak66Received || 'NA')) { patch.Mushak66Received = m66v; ln.push('Mushak-6.6: ' + (p.Mushak66Received || 'NA') + ' → ' + m66v); }
    var st2 = chq ? (was === 'Cleared' ? 'Cleared' : 'Pending') : 'NA'; if (st2 !== was) { patch.ChequeStatus = st2; ln.push('cheque: ' + was + ' → ' + st2); }
    var refunded = db.hasTab('Refunds') ? r2(sum(db.rows('Refunds').filter(function (x) { return String(x.PayID) === pid && String(x.Status) !== 'Cancelled'; }), function (x) { return num(x.Amount); })) : 0;
    var cap = r2(amt + (m66 ? vds : 0) - refunded); if (cap + 0.005 < got) oFail_('RCALLOC|' + got);
    if (!ln.length) oFail_('NOTHING');
    oQeRate_(env, L);
    var sent = oB31Emailed_(db, pid) || String(p.AfterSent) === 'Yes';
    patch.Rev = (num(p.Rev) || 0) + 1; if (sent) patch.AfterSent = 'Yes';
    db.update('Payments', p, patch);
    var q = find(db.rows('Payments'), 'PayID', pid), o = { id: pid, ev: oB32RcEv_(db, q), rev: num(q.Rev) || 0, after: String(q.AfterSent) === 'Yes', free: r2(payAvailable(db, q)) };
    var w = oCtLog_(db, 'Correct receipt', pid, (ln.join('; ') + ' — ' + r).slice(0, 900)); if (w) o.warn = w; return o;
  });
  return oB32Pdf_(token, 'Receipt', res, id);
}
function oB32Doc_(db, cust, t, no, rel) { // a document the receipt's money may go to: the customer's own, live; its open balance counts the money just released from it
  if (!OAR_DOC_[t] || typeof no !== 'string') oFail_('BADINPUT|document');
  var T = { PI: ['Proformas', 'PINo'], INV: ['Invoices', 'InvNo'], DN: ['Notes', 'NoteNo'] }[t], r = find(db.rows(T[0]), T[1], no); if (!r || blank(r[T[1]]) || String(r.CustID) !== cust || String(r.Status) === 'Cancelled') oFail_('BADINPUT|document ' + no);
  if (t === 'DN' && String(r.Kind) !== 'DN') oFail_('BADINPUT|document ' + no);
  if (t === 'PI') { var j = find(db.rows('Jobs'), 'QuoteNo', r.QuoteNo); if (j && db.rows('Invoices').some(function (i) { return String(i.JobNo) === String(j.JobNo) && String(i.Status) !== 'Cancelled'; }) && !rel) oFail_('BADINPUT|document ' + no); }
  return docInfo(db, t, no);
}
function officeRcRelease(token, id, ev, moves, why) {
  officeGate_(token, null);
  return oStW_(token, oB32Can_, function (env, db, L) {
    oArDb_(db); oArSetup_(env, db); oB32Up_(db);
    var p = oArRc_(db, id), pid = String(p.PayID), cust = String(p.PartyID); oB32RcState_(db, p);
    if (typeof ev !== 'number' || ev !== oB32RcEv_(db, p)) oFail_('STALE');
    if (!Array.isArray(moves) || !moves.length || moves.length > 20) oFail_('BADINPUT|moves');
    var r = oWhy_(why), net = oStMap_(), out = oStMap_(), inn = oStMap_(), seen = oStMap_(), mv = [];
    db.rows('Allocations').forEach(function (a) { if (String(a.PayID) === pid) { var k = a.DocType + '|' + a.DocNo; net[k] = r2((net[k] || 0) + num(a.Amount)); } });
    moves.forEach(function (m, k) { m = oAcObj_(m); var key = String(m.type) + '|' + String(m.no), t = 'move ' + (k + 1);
      if (!OAR_DOC_[m.type] || !(net[key] > 0.005) || seen[key + '>' + JSON.stringify(m.to)]) oFail_('BADINPUT|' + t + ' document');
      seen[key + '>' + JSON.stringify(m.to)] = 1; var v = oQeNum_(m.amt, 0.01, OAC_MAX_, 2, t + ' amount'); out[key] = r2((out[key] || 0) + v); if (out[key] > net[key] + 0.005) oFail_('BADINPUT|' + t + ' amount above what this receipt put on it');
      var to = m.to === 'acct' ? null : (m.to && typeof m.to === 'object' && !Array.isArray(m.to) && OAR_DOC_[m.to.type] ? { type: m.to.type, no: m.to.no } : oFail_('BADINPUT|' + t + ' target'));
      if (to) { if (to.type + '|' + to.no === key) oFail_('BADINPUT|' + t + ' target'); var tk2 = to.type + '|' + to.no; inn[tk2] = r2((inn[tk2] || 0) + v); }
      mv.push({ type: m.type, no: String(m.no), amt: v, to: to }); });
    mv.forEach(function (m) { if (!m.to) return; var tk2 = m.to.type + '|' + m.to.no, x = oB32Doc_(db, cust, m.to.type, m.to.no, false); if (inn[tk2] > r2(x.balance + (out[tk2] || 0)) + 0.005) oFail_('OVERPAY|' + r2(x.balance + (out[tk2] || 0))); });
    oQeRate_(env, L);
    var rows = [], moved = 0; mv.forEach(function (m) { rows.push({ type: m.type, no: m.no, amt: -m.amt }); if (m.to) rows.push({ type: m.to.type, no: m.to.no, amt: m.amt }); moved = r2(moved + m.amt); });
    var ids = nextIds(db, 'AL', rows.length);
    db.insert('Allocations', rows.map(function (x, k) { return { AllocID: ids[k], PayID: pid, DocType: x.type, DocNo: x.no, Amount: x.amt }; }));
    var hit = oStMap_(); rows.forEach(function (x) { hit[x.type + '|' + x.no] = x; }); Object.keys(hit).forEach(function (k) { var s = k.split('|'); try { refreshDoc(db, s[0], s[1]); } catch (e) { /* put right on its next change */ } });
    var q = find(db.rows('Payments'), 'PayID', pid), o = { id: pid, ev: oB32RcEv_(db, q), moved: moved, free: r2(payAvailable(db, q)) };
    var w = oCtLog_(db, 'Release receipt', pid, (mv.map(function (m) { return m.no + ' ' + m.amt + ' → ' + (m.to ? m.to.no : 'on account'); }).join('; ') + ' — ' + r).slice(0, 900)); if (w) o.warn = w; return o;
  });
}
function oB32Cash_(db, p) { return r2(Math.max(0, payAvailable(db, p) - (String(p.Mushak66Received) === 'Yes' ? num(p.VDSDeducted) : 0))); } // what may go back to the customer: the certified VAT withheld is a credit for invoices, never cash
function oB32Refunded_(db, pid) { return db.hasTab('Refunds') ? r2(sum(db.rows('Refunds').filter(function (x) { return String(x.PayID) === pid && String(x.Status) !== 'Cancelled'; }), function (x) { return num(x.Amount); })) : 0; }
function officeRcRefund(token, x) {
  officeGate_(token, null);
  return oStW_(token, oB32Can_, function (env, db, L) {
    x = oAcObj_(x); oArDb_(db); oArSetup_(env, db); oB32Up_(db);
    if (typeof x.nonce !== 'string' || !OAC_NONCE_.test(x.nonce)) oFail_('BADINPUT|nonce');
    var was = db.rows('Refunds').filter(function (r) { return String(r.Nonce) === x.nonce; })[0], p = oArRc_(db, x.id), pid = String(p.PayID);
    if (was) return { rf: String(was.RefundID), id: pid, free: r2(payAvailable(db, p)), again: true }; // a retry: the refund the first try made
    oB32RcState_(db, p);
    if (typeof x.ev !== 'number' || x.ev !== oB32RcEv_(db, p)) oFail_('STALE'); // bound to the receipt as the user reviewed it (a retry of a saved refund is answered above, first)
    var date = oCtDay_(x.date, env, 'date'); if (!date || oQDn_(date) > oQDn_(new Date(env.now()))) oFail_('BADINPUT|date');
    var method = OAR_METHODS_.indexOf(x.method) >= 0 ? x.method : oFail_('BADINPUT|method'), chq = method === 'Cheque' || method === 'Pay order';
    var ref = oQeTxt_(x.ref, 40, 'reference no.', chq), bank = oQeTxt_(x.bank, 60, 'bank'), why = oQeTxt_(x.reason, 200, 'reason', true), amt = oQeNum_(x.amt, 0.01, OAC_MAX_, 2, 'amount'), free = oB32Cash_(db, p);
    if (amt > free + 0.005) oFail_('NOFREE|' + free); // only money on account: release it from the document first
    oQeRate_(env, L);
    var dc = date, rf = oChFree_(db, 'Refunds', 'RefundID', function () { return nextId(db, 'RF', dc); });
    db.insert('Refunds', { RefundID: rf, RefundDate: oDayCell_(x.date), CustID: String(p.PartyID), PayID: pid, Amount: amt, Method: method, RefNo: oCell_(ref), Bank: oCell_(bank), Reason: oCell_(why), Status: 'Done', MadeBy: oCell_(String(L.name || L.email)), Nonce: x.nonce });
    var q = find(db.rows('Payments'), 'PayID', pid), o = { rf: rf, id: pid, free: r2(payAvailable(db, q)) };
    var w = oCtLog_(db, 'Refund made', rf, pid + ' · ' + String(p.PartyID) + ' · Tk ' + amt + ' · ' + method + ' · ' + why); if (w) o.warn = w; return o;
  });
}
function officeRfCancel(token, rf, why) {
  officeGate_(token, null);
  return oStW_(token, oB32Can_, function (env, db, L) {
    oArDb_(db); oArSetup_(env, db); oB32Up_(db);
    var r0 = typeof rf === 'string' && OB32_RF_.test(rf) ? find(db.rows('Refunds'), 'RefundID', rf) : null; if (!r0) oFail_('NOTFOUND');
    if (String(r0.Status) === 'Cancelled') oFail_('RCSTATE|Cancelled');
    var r = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    db.update('Refunds', r0, { Status: 'Cancelled', CancelReason: oCell_(r) });
    var w = oCtLog_(db, 'Refund cancelled', rf, r); return w ? { rf: rf, warn: w } : { rf: rf };
  });
}
function officeNoteCorrect(token, no, ev, d, why) {
  officeGate_(token, null);
  var res = oStW_(token, oB32Can_, function (env, db, L) {
    d = d && typeof d === 'object' && !Array.isArray(d) ? d : {}; oArDb_(db); oArSetup_(env, db); oB12Setup_(env, db); oB32Up_(db);
    var nt = oB12Row_(db, no), k = String(nt.NoteNo), cn = String(nt.Kind) === 'CN', st = String(nt.Status || 'Draft');
    if (st === 'Cancelled') oFail_('NOTESTATE|Cancelled');
    if (typeof ev !== 'number' || ev !== oB32NoteEv_(nt)) oFail_('STALE');
    var r = oWhy_(why), patch = {}, ln = [], inv0 = oUncell_(nt.InvNo), inv = inv0, cust = String(nt.CustID || '');
    if (d.date != null) { var dt = oCtDay_(d.date, env, 'date'); if (!dt || oQDn_(dt) > oQDn_(new Date(env.now()))) oFail_('BADINPUT|date'); if (oDay_(dt) !== oDay_(nt.NoteDate)) { patch.NoteDate = dt; ln.push('NoteDate: ' + (oDay_(nt.NoteDate) || '–') + ' → ' + oDay_(dt)); } }
    if (d.reason != null) { var rs = oQeTxt_(d.reason, 200, 'note reason', true); if (rs !== oUncell_(nt.Reason)) { patch.Reason = oCell_(rs); ln.push('Reason: ' + (oUncell_(nt.Reason) || '–') + ' → ' + rs); } }
    if (cn && d.inv != null) { var ni = oArInv_(db, d.inv); if (String(ni.CustID) !== cust) oFail_('BADINPUT|invoice customer'); if (['Cancelled', 'Draft'].indexOf(String(ni.Status || 'Draft')) >= 0) oFail_('INVSTATE|' + String(ni.Status || 'Draft'));
      if (String(ni.InvNo) !== inv0) { inv = String(ni.InvNo); patch.InvNo = inv; ln.push('InvNo: ' + (inv0 || '–') + ' → ' + inv);
        if (db.headers('Notes').indexOf('JobNo') >= 0 && oUncell_(nt.JobNo) !== oUncell_(ni.JobNo)) { patch.JobNo = oUncell_(ni.JobNo); ln.push('JobNo: ' + (oUncell_(nt.JobNo) || '–') + ' → ' + (oUncell_(ni.JobNo) || '–')); } } } // the job's P/L follows the invoice the credit now sits on
    var vr = d.vatPct != null ? Math.round(oQeNum_(d.vatPct, 0, 100, 2, 'VAT %') * 100) / 1e4 : num(nt.VATPct), T = d.tot != null ? oQeNum_(d.tot, 0.01, OAC_MAX_, 2, 'total') : noteTotal_(nt);
    if (d.tot != null || d.vatPct != null) { var ax = oB12Ex_(T, vr); if (ax === null) oFail_('BADINPUT|amount'); if (ax !== r2(num(nt.Amount)) || vr !== num(nt.VATPct)) { if (ax !== r2(num(nt.Amount))) { patch.Amount = ax; } if (vr !== num(nt.VATPct)) patch.VATPct = vr; ln.push('total: ' + noteTotal_(nt) + ' → ' + r2(ax + r2(ax * vr)) + (vr !== num(nt.VATPct) ? ' (VAT ' + r2(num(nt.VATPct) * 100) + ' → ' + r2(vr * 100) + ' %)' : '')); } }
    if (!ln.length) oFail_('NOTHING');
    oQeRate_(env, L);
    var sent = ['Sent', 'Part paid', 'Paid'].indexOf(st) >= 0 || String(nt.AfterSent) === 'Yes' || oB31Emailed_(db, k);
    patch.Rev = (num(nt.Rev) || 0) + 1; if (sent) patch.AfterSent = 'Yes';
    db.update('Notes', nt, patch);
    [inv0, inv].forEach(function (n, i2, a) { if (n && a.indexOf(n) === i2 && find(db.rows('Invoices'), 'InvNo', n)) try { refreshDoc(db, 'INV', n); } catch (e) { /* put right on its next change */ } });
    if (!cn) try { refreshDoc(db, 'DN', k); } catch (e) { /* DN has no stored status */ }
    var q = find(db.rows('Notes'), 'NoteNo', k), over = cn ? (function () { var x2 = docInfo(db, 'INV', String(q.InvNo)); return r2(Math.max(0, -x2.balance)); })() : r2(Math.max(0, -docInfo(db, 'DN', k).balance));
    var o = { no: k, ev: oB32NoteEv_(q), st: String(q.Status || 'Draft'), rev: num(q.Rev) || 0, over: over, after: String(q.AfterSent) === 'Yes' };
    var w = oCtLog_(db, 'Correct ' + (cn ? 'credit' : 'debit') + ' note', k, (ln.join('; ') + ' — ' + r).slice(0, 900)); if (w) o.warn = w; return o;
  });
  return oB32Pdf_(token, 'Note', res, no);
}
OFFICE_WEB_API_.push('officeInvCorrect', 'officeRcCorrect', 'officeRcRelease', 'officeRcRefund', 'officeRfCancel', 'officeNoteCorrect');

// ----------------------------------------------------------------- Batch 33 (9 Dec 2026): Correct accepted quote, PO, vendor bill, expense, stock-in, supplier payment + the sweep table
// Same rules as B31 / B32: Admin / directors only, reason (5-200 chars) + ev stale check, the number never changes, Log `Correct …` line with before → after, Rev +1,
// AfterSent = Yes once sent (cleared when e-mailed again), PDF replaced after the lock (a failed PDF never undoes the correction), money below what is paid = overpaid, never blocked.
var OB33_COLS_ = [['Quotes', 'AfterSent'], ['POs', 'Rev'], ['POs', 'AfterSent'], ['Bills', 'Rev'], ['Expenses', 'Rev'], ['StockIns', 'Rev']];
function oB33Up_(db, strict) {
  var d = []; OB33_COLS_.forEach(function (c) { if (oB32Col_(db, c[0], c[1])) d.push(c[0] + '.' + c[1]); }); if (d.length) log_(db, 'Upgrade B33', '', d.join(', '));
  // the stock-in correction posts moves with RefType GRN-Correct; StockMoves.RefType is a strict dropdown, so the value must be allowed first (found in the B33 live run: without it the move row was half written)
  if (db.ss && typeof ensureAllowed_ === 'function') { try { var a = ensureAllowed_(db, 'StockMoves', 'RefType', ['GRN-Correct']); if (a && a.length) log_(db, 'Upgrade B33', '', 'StockMoves.RefType + ' + a.join(', ')); } catch (e) { if (strict) oFail_('UPGRADE|GRN-Correct rule'); /* no dropdown there; the stock-in correction (strict) never posts without the rule */ } }
}
function oB33QSnap_(db, q) {
  var no = String(q.QuoteNo), j = oQJob_(db, no), ls = oQLines_(db, no);
  return { cust: String(q.CustID || ''), site: String(q.SiteID || ''), adv: r2(num(q.AdvancePct) * 100), vat: oB4Mode_(q), vatp: r2(num(q.VATPct) * 100), cash: cashOk_(q), lines: ls.map(function (l) { return [oUncell_(l.Description), num(l.Qty), num(l.Rate), String(l.Selected || '')]; }), n: ls.length, sub: r2(sum(ls.filter(function (l) { return l.Selected === 'Yes'; }), lineAmt)), tot: oCuQTot_(db, q, no), job: j ? String(j.JobNo) : '', cv: j ? oCtValue_(db, j, q) : null };
}
function oB33QParty_(db, q, cust, site) { // a party change: the contract + its live PIs / invoices must already be on the new customer (Correct PI / Correct invoice carry a Customer field); a site change only while no challan of the job is posted
  cust = String(cust); var no = String(q.QuoteNo), j = oQJob_(db, no), bad = [];
  if (j && site != null && String(site) !== String(q.SiteID || '') && String(site) !== String(j.SiteID || '') && db.hasTab('Challans') && db.rows('Challans').some(function (c) { return String(c.JobNo) === String(j.JobNo) && String(c.Status) === 'Posted'; })) oFail_('QSITE|' + String(j.JobNo));
  if (cust === String(q.CustID || '')) return;
  oCtPis_(db, no).forEach(function (p) { if (String(p.CustID) !== cust) bad.push(String(p.PINo)); });
  if (j) db.rows('Invoices').forEach(function (i) { if (String(i.JobNo) === String(j.JobNo) && String(i.Status) !== 'Cancelled' && String(i.CustID) !== cust) bad.push(String(i.InvNo)); });
  if (bad.length) oFail_('QPARTY|' + bad.join(', '));
}
function oB33QJob_(db, no, cust, site) { var j = oQJob_(db, no); if (!j) return; var p = {}; // the contract follows its quote: customer and site together
  if (db.headers('Jobs').indexOf('CustID') >= 0 && String(j.CustID) !== String(cust)) p.CustID = String(cust);
  if (site != null && db.headers('Jobs').indexOf('SiteID') >= 0 && String(j.SiteID || '') !== String(site)) p.SiteID = String(site);
  if (Object.keys(p).length) db.update('Jobs', j, p); }
function oB33QOut_(db, no, cor) { // what changed + what to correct next (codes the screen turns into buttons)
  var q = must(db, 'Quotes', 'QuoteNo', no), a = oB33QSnap_(db, q), b = cor.b, ln = [], f = [], P = function (k, t, fn) { if (String(a[k]) !== String(b[k])) ln.push(t + ': ' + (fn ? fn(b[k]) : b[k]) + ' → ' + (fn ? fn(a[k]) : a[k])); };
  P('cust', 'customer'); P('site', 'site'); P('adv', 'advance %'); P('vat', 'VAT'); P('vatp', 'VAT %'); P('cash', 'cash', function (v) { return v ? 'yes' : 'no'; });
  if (a.sub !== b.sub || a.n !== b.n) ln.push('lines: ' + b.sub + ' (' + b.n + ') → ' + a.sub + ' (' + a.n + ')');
  if (a.n === b.n) a.lines.forEach(function (x, k) { var y = b.lines[k] || []; ['description', 'qty', 'rate', 'selected'].forEach(function (nm, z) { if (String(x[z]) !== String(y[z])) ln.push('line ' + (k + 1) + ' ' + nm + ': ' + y[z] + ' → ' + x[z]); }); }); // a swap of two rates leaves the total alone, never the log
  if (a.tot !== b.tot) ln.push('total: ' + b.tot + ' → ' + a.tot);
  cor.log = ln.join('; ');
  var j = oQJob_(db, no), pis = oCtPis_(db, no);
  if (a.tot !== b.tot || a.vat !== b.vat) f.push('CVAL|' + (b.cv == null ? '' : r2(b.cv)) + '|' + (a.cv == null ? '' : r2(a.cv)));
  if (j && pis[0] && a.cv != null) { var should = r2(a.cv * oCtPct_(db, j, q)); if (Math.abs(should - r2(num(pis[0].Amount))) > 0.005) f.push('PIREV|' + String(pis[0].PINo) + '|' + r2(num(pis[0].Amount)) + '|' + should); }
  if (j && (a.tot !== b.tot || a.vat !== b.vat)) { var n = db.rows('Invoices').filter(function (i) { return String(i.JobNo) === String(j.JobNo) && String(i.Status) !== 'Cancelled'; }).length; if (n) f.push('INVCHK|' + n); }
  if (j && typeof j.ContractValue === 'number' && a.tot !== b.tot) f.push('CVFIX|' + r2(j.ContractValue) + '|' + a.tot);
  return { ch: ln, follow: f, af: String(q.AfterSent) === 'Yes', rev: num(q.Rev) || 0 };
}
function officeQuoteCorrect(token, d, why) {
  officeGate_(token, OQ_NEED_);
  d = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
  var d2 = {}; Object.keys(d).forEach(function (k) { d2[k] = d[k]; }); d2.pdf = false; delete d2.sc; delete d2.sector; // scaffold type / sector are not corrected here
  return oQSave_(token, d2, { why: why });
}
function oB33Same_(cor, db, q, x, ty0) { OB33_COR_ = !!cor; try { return oW4gSame_(db, q, x, ty0); } finally { OB33_COR_ = false; } }
function oB33Net_(db, id) { // the stock a GRN holds now: its first posting + every correction, per item + place (pseudo moves Supplier → place)
  var acc = oStMap_(), k;
  db.rows('StockMoves').forEach(function (v) { if (String(v.RefNo) !== id || (String(v.RefType) !== 'GRN' && String(v.RefType) !== 'GRN-Correct')) return; var c = String(v.ItemCode), q = num(v.Qty);
    if (String(v.ToLoc) !== LOC.SUPPLIER) { k = c + '|' + v.ToLoc; acc[k] = oB34R3_((acc[k] || 0) + q); } if (String(v.FromLoc) !== LOC.SUPPLIER) { k = c + '|' + v.FromLoc; acc[k] = oB34R3_((acc[k] || 0) - q); } }); // stock precision: 3 decimals
  return Object.keys(acc).filter(function (x) { return acc[x] > 0.0005; }).map(function (x) { var s = x.split('|'); return { ItemCode: s[0], Qty: acc[x], FromLoc: LOC.SUPPLIER, ToLoc: s[1] }; });
}
// ---- PO
function oB33PoSig_(ls) { return JSON.stringify(ls.map(function (l) { return [oUncell_(l.ItemCode), oUncell_(l.Description), oUncell_(l.Unit), num(l.Qty), num(l.Rate)]; })); }
function officePoCorrect(token, no, ev, d, why) {
  officeGate_(token, null);
  var res = oB10W_(token, oB10Head_, function (env, db, L) {
    d = oB10Obj_(d); oB33Up_(db);
    var p = oB10Po_(db, no), n = String(p.PONo), st = String(p.Status || 'Draft');
    if (['Sent', 'Part received', 'Received'].indexOf(st) < 0) oFail_('POSTATE|' + st); // a Draft is edited, a cancelled / closed PO stays as it is
    if (typeof ev !== 'number' || ev !== oB10PoEv_(db, p)) oFail_('STALE');
    var r = oWhy_(why), patch = {}, ln = [], g = oB10Got_(db, n), got = Object.keys(g).length > 0, tr = oB10Tracked_(db);
    var bills = db.hasTab('Bills') ? db.rows('Bills').filter(function (b) { return String(b.PONo) === n && String(b.Status) !== 'Cancelled'; }) : [];
    if (d.sup != null) { var sid = oB10Sup_(db, d.sup); if (sid !== String(p.SupID)) { if (bills.length) oFail_('POBILLSUP|' + String(bills[0].BillID)); patch.SupID = sid; ln.push('SupID: ' + String(p.SupID) + ' → ' + sid); } }
    if (d.date != null) { var dt = oCtDay_(d.date, env, 'date'); if (!dt) oFail_('BADINPUT|date'); if (oDay_(dt) !== oDay_(p.PODate)) { patch.PODate = dt; ln.push('PODate: ' + (oDay_(p.PODate) || '–') + ' → ' + oDay_(dt)); } }
    if (d.job != null) { var jb = oB10Job_(db, d.job); if (jb !== oUncell_(p.JobNo)) { patch.JobNo = jb; ln.push('JobNo: ' + (oUncell_(p.JobNo) || '–') + ' → ' + (jb || '–')); } }
    if (d.to != null) { var to = oB10To_(db, d.to); if (to !== String(p.DeliverTo || '')) { if (got) oFail_('POGOT|deliver to'); patch.DeliverTo = to; ln.push('DeliverTo: ' + String(p.DeliverTo || '–') + ' → ' + to); } }
    if (d.notes != null) { var nt = oQeTxt_(d.notes, 300, 'note'); if (nt !== oUncell_(p.Notes)) { patch.Notes = oCell_(nt); ln.push('Notes: ' + (oUncell_(p.Notes) || '–') + ' → ' + (nt || '–')); } }
    if (d.vat != null) { var vt = r2(oQeNum_(d.vat, 0, 100, 2, 'VAT') / 100 * 10000) / 10000; if (vt !== num(p.VATPct)) { patch.VATPct = vt; ln.push('VAT %: ' + r2(num(p.VATPct) * 100) + ' → ' + r2(vt * 100)); } }
    var old = oB10PoLines_(db, n), nl = null;
    if (d.lines != null) {
      nl = oB10Lines_(db, d.lines, true); var left = oStMap_(), sid = oStMap_();
      nl.forEach(function (l) { if (l.id) { if (sid[l.id]) oFail_('BADINPUT|a line listed twice'); sid[l.id] = 1; } }); // each existing line once, before any quantity is totalled
      nl.forEach(function (l) { if (l.ItemCode) left[l.ItemCode] = oB34R3_((left[l.ItemCode] || 0) + l.Qty); });
      Object.keys(g).forEach(function (c) { if (tr[c] && (left[c] || 0) < g[c] - 1e-9) oFail_('POGOT|' + c + '|' + r2(g[c])); }); // never below what came in
      var sub0 = r2(sum(old, function (l) { return num(l.Qty) * num(l.Rate); })), sub1 = r2(sum(nl, function (l) { return l.Qty * l.Rate; }));
      if (oB33PoSig_(nl) !== oB33PoSig_(old)) ln.push('lines: ' + sub0 + ' (' + old.length + ') → ' + sub1 + ' (' + nl.length + ')'); else nl = null;
    }
    if (!ln.length) oFail_('NOTHING');
    oQeRate_(env, L);
    patch.Rev = (num(p.Rev) || 0) + 1; patch.AfterSent = 'Yes';
    if (nl) {
      var keep = oStMap_(); nl.forEach(function (l) { if (l.id) keep[l.id] = l; });
      var oldIds = oStMap_(); old.forEach(function (l) { oldIds[String(l.LineID)] = l; });
      var add = nl.filter(function (l) { return !l.id || !oldIds[l.id]; }), ids = add.length ? nextIds(db, 'POL', add.length) : [], k = 0;
      nl.forEach(function (l) { if (l.id && oldIds[l.id]) uiPutRow_(db, 'POLines', oldIds[l.id], { ItemCode: l.ItemCode, Description: l.Description, Unit: l.Unit, Qty: l.Qty, Rate: l.Rate }); });
      uiDelRows_(db, 'POLines', old.filter(function (l) { return !keep[String(l.LineID)]; }));
      if (add.length) db.insert('POLines', add.map(function (l) { return { LineID: ids[k++], PONo: n, ItemCode: l.ItemCode, Description: l.Description, Unit: l.Unit, Qty: l.Qty, Rate: l.Rate }; }));
      var g2 = oB10Got_(db, n), ls2 = oB10PoLines_(db, n).filter(function (l) { return tr[String(l.ItemCode)]; }), tq = oStMap_();
      ls2.forEach(function (l) { var c = String(l.ItemCode); tq[c] = oB34R3_((tq[c] || 0) + num(l.Qty)); }); // 3 decimals, as the receipt engine
      if (ls2.length && st !== 'Sent') { var all = Object.keys(tq).every(function (c) { return (g2[c] || 0) >= tq[c] - 1e-9; }), any = Object.keys(g2).length > 0, s2 = all ? 'Received' : any ? 'Part received' : 'Sent'; if (s2 !== st) { patch.Status = s2; ln.push('Status: ' + st + ' → ' + s2); } }
    }
    db.update('POs', find(db.rows('POs'), 'PONo', n), patch);
    var q = oB10Po_(db, n), o = { no: n, ev: oB10PoEv_(db, q), st: String(q.Status), rev: num(q.Rev) || 0, after: true }, w = oCtLog_(db, 'Correct PO', n, (ln.join('; ') + ' — ' + r).slice(0, 900)); if (w) o.warn = w; return o;
  });
  return oB32Pdf_(token, 'PO', res, no);
}
// ---- vendor bill
function officeBillCorrect(token, id, ev, d, why) {
  officeGate_(token, null);
  return oStW_(token, oAcHead_, function (env, db, L) {
    d = oAcObj_(d); oAcDb_(db); oAcSetup_(env, db); oB33Up_(db);
    var b = oAcBill_(db, id), n = String(b.BillID), P = oAcPaid_(db);
    if (String(b.Status) === 'Cancelled') oFail_('BILLSTATE|Cancelled');
    if (typeof ev !== 'number' || ev !== oAcBillEv_(b)) oFail_('STALE');
    var r = oWhy_(why), patch = {}, ln = [], put = function (k, nv) { var o = oUncell_(b[k]); if (String(nv) !== o) { patch[k] = typeof nv === 'string' ? oCell_(nv) : nv; ln.push(k + ': ' + (o || '–') + ' → ' + (nv === '' ? '–' : nv)); } };
    var sup = String(b.SupID);
    if (d.sup != null) { var s = oAcSupIn_(db, { sup: d.sup }); if (s.id !== sup) { if (db.rows('Allocations').some(function (a) { return a.DocType === 'Bill' && String(a.DocNo) === n && num(a.Amount) !== 0; })) oFail_('BILLSUP|paid'); sup = s.id; put('SupID', sup); } }
    var inv = oUncell_(b.SupplierInvNo);
    if (d.inv != null) { inv = oQeTxt_(d.inv, 40, 'invoice no.'); put('SupplierInvNo', inv); }
    if (d.dono != null) put('DONo', oQeTxt_(d.dono, 40, 'DO no.'));
    var date = oDay_(b.BillDate), due = oDay_(b.DueDate);
    if (d.date != null) { var dt = oCtDay_(d.date, env, 'bill date'); if (!dt) oFail_('BADINPUT|bill date'); if (oDay_(dt) !== date) { patch.BillDate = dt; ln.push('BillDate: ' + (date || '–') + ' → ' + oDay_(dt)); } date = oDay_(dt); }
    if (d.due != null) { var du = d.due === '' ? '' : oCtDay_(d.due, env, 'due date'); if (d.due !== '' && !du) oFail_('BADINPUT|due date'); if (du && date && oQDn_(du) < oQDn_(oCtDay_(date, env, 'bill date'))) oFail_('BADINPUT|due date'); if ((du ? oDay_(du) : '') !== due) { patch.DueDate = du; ln.push('DueDate: ' + (due || '–') + ' → ' + (du ? oDay_(du) : '–')); } }
    if (d.job != null || d.quote != null || d.po != null) { var lk = oAcLinkIn_(db, { job: d.job == null ? '' : d.job, quote: d.quote == null ? '' : d.quote, po: d.po == null ? '' : d.po }); put('JobNo', lk.JobNo); put('QuoteNo', lk.QuoteNo); put('PONo', lk.PONo); }
    if (d.amt != null || d.vat != null) {
      var a0 = r2(num(b.Amount)), v0 = r2(num(b.VAT)), a1 = d.amt != null ? oQeNum_(d.amt, 0.01, OAC_MAX_, 2, 'amount') : a0, v1 = d.vat != null && d.vat !== '' ? oQeNum_(d.vat, 0, OAC_MAX_, 2, 'VAT') : d.vat === '' ? 0 : v0;
      if ((a1 !== a0 || v1 !== v0) && !blank(b.PayID)) oFail_('BILLDIRECT|' + String(b.PayID));
      if (a1 !== a0) { patch.Amount = a1; ln.push('Amount: ' + a0 + ' → ' + a1); } if (v1 !== v0) { patch.VAT = v1; ln.push('VAT: ' + v0 + ' → ' + v1); } }
    if (d.notes != null) put('Notes', oQeTxt_(d.notes, 200, 'note'));
    if (!ln.length) oFail_('NOTHING');
    oAcDup_(db, sup, inv, n);
    oQeRate_(env, L);
    patch.Rev = (num(b.Rev) || 0) + 1;
    db.update('Bills', b, patch); refreshDoc(db, 'Bill', n);
    var q = find(db.rows('Bills'), 'BillID', n), o = oAcBillOut_(q, oAcPaid_(db)); o.rev = num(q.Rev) || 0; o.over = r2(Math.max(0, o.paid - o.tot));
    var w = oCtLog_(db, 'Correct bill', n, (ln.join('; ') + ' — ' + r).slice(0, 900)); if (w) o.warn = w; return o;
  });
}
// ---- expense
function officeExpCorrect(token, id, ev, d, why) {
  officeGate_(token, null);
  return oB17W_(token, oB17Head_, function (env, db, L) {
    d = oAcObj_(d); oB33Up_(db);
    var e = oB17Exp_(db, id), n = String(e.ExpID), st = oB17St_(e); if (st !== 'Confirmed') oFail_('EXPSTATE|' + st);
    if (typeof ev !== 'number' || ev !== oB17Ev_(e)) oFail_('STALE');
    var r = oWhy_(why), patch = {}, ln = [], tot0 = r2(num(e.Amount) + num(e.VAT)), vat0 = r2(num(e.VAT));
    var m = oB17Money_({ date: d.date != null ? d.date : oDay_(e.ExpDate), amt: d.amt != null ? d.amt : tot0, vat: d.vat != null ? d.vat : vat0, method: d.method != null ? d.method : String(e.Method), ref: d.ref != null ? d.ref : oUncell_(e.RefNo) }, env, true);
    if (oDay_(m.date) !== oDay_(e.ExpDate)) { patch.ExpDate = m.date; ln.push('ExpDate: ' + (oDay_(e.ExpDate) || '–') + ' → ' + oDay_(m.date)); }
    if (m.ex !== r2(num(e.Amount)) || m.vat !== vat0) { patch.Amount = m.ex; patch.VAT = m.vat; ln.push('total: ' + tot0 + ' (VAT ' + vat0 + ') → ' + r2(m.ex + m.vat) + ' (VAT ' + m.vat + ')'); }
    if (m.method !== oUncell_(e.Method)) { patch.Method = m.method; ln.push('Method: ' + oUncell_(e.Method) + ' → ' + m.method); }
    if (m.ref !== oUncell_(e.RefNo)) { patch.RefNo = oCell_(m.ref); ln.push('RefNo: ' + (oUncell_(e.RefNo) || '–') + ' → ' + (m.ref || '–')); }
    if (d.cat != null) { var cat = oB17Cat_(d.cat); if (cat !== oUncell_(e.Category)) { patch.Category = cat; ln.push('Category: ' + oUncell_(e.Category) + ' → ' + cat); } }
    if (d.payee != null) { var py = oQeTxt_(d.payee, 80, 'payee', true); if (py !== oUncell_(e.Payee)) { patch.Payee = oCell_(py); ln.push('Payee: ' + oUncell_(e.Payee) + ' → ' + py); } }
    if (d.job != null) { var jb = oB17Job_(db, d.job); if (jb !== oUncell_(e.JobNo)) { patch.JobNo = jb; ln.push('JobNo: ' + (oUncell_(e.JobNo) || 'Office') + ' → ' + (jb || 'Office')); } }
    if (d.notes != null) { var nt = oQeTxt_(d.notes, 200, 'note'); if (nt !== oUncell_(e.Notes)) { patch.Notes = oCell_(nt); ln.push('Notes: ' + (oUncell_(e.Notes) || '–') + ' → ' + (nt || '–')); } }
    if (!ln.length) oFail_('NOTHING');
    oQeRate_(env, L);
    patch.Rev = (num(e.Rev) || 0) + 1;
    db.update('Expenses', e, patch);
    var q = oB17Exp_(db, n), o = { id: n, ev: oB17Ev_(q), rev: num(q.Rev) || 0 }, w = oCtLog_(db, 'Correct expense', n, (ln.join('; ') + ' — ' + r).slice(0, 900)); if (w) o.warn = w; return o;
  });
}
// ---- stock-in (re-posts the stock moves for the difference)
function oB33GrnEv_(g) { return oB32H_(['GRNNo', 'InDate', 'ItemCode', 'Qty', 'BuyQty', 'BuyUnit', 'LocID', 'UnitCost', 'Amount', 'SupID', 'BillID', 'Ref', 'Notes', 'Status', 'ForKind', 'ForJob', 'ForQuote', 'Rev'].map(function (k) { return g[k]; })); }
function officeStockInCorrect(token, id, ev, d, why) {
  officeGate_(token, null);
  return oB8W_(token, oStHead_, function (env, db, L) {
    d = oB10Obj_(d); oB33Up_(db, true);
    var g = typeof id === 'string' && db.hasTab('StockIns') ? find(db.rows('StockIns'), 'GRNNo', id) : null; if (!g) oFail_('NOTFOUND');
    if (String(g.Status) !== 'Posted') oFail_('STATE|' + String(g.Status));
    if (typeof ev !== 'number' || ev !== oB33GrnEv_(g)) oFail_('STALE');
    var r = oWhy_(why), patch = {}, ln = [], M = oCanSeeMoney_(oAcc_(L)), c0 = String(g.ItemCode), loc0 = String(g.LocID), q0 = Math.round(num(g.Qty) * 1000) / 1000, bq0 = num(g.BuyQty), u0 = String(g.BuyUnit || '');
    var it = oB8Item_(db, d.item != null ? d.item : c0, 'item'), c = String(it.ItemCode), bq = d.qty != null ? oB8Q_(d.qty, 'qty') : bq0, u = d.unit != null && d.unit !== '' ? d.unit : u0 || String(it.Unit || '');
    if (uiList_(db, 'Unit').indexOf(u) < 0 && u !== String(it.Unit || '')) oFail_('BADINPUT|unit');
    var q = oB8Conv_(it, bq, u); if (q == null) oFail_('NOCONV|' + u + '|' + String(it.Unit || '')); q = Math.round(q * 1000) / 1000; if (!(q > 0)) oFail_('BADINPUT|qty');
    var locs = oStLocs_(db), loc = d.loc != null ? d.loc : loc0, l = typeof loc === 'string' ? locs[loc] : null; if (!l || String(l.Type) !== 'Yard' || (loc !== loc0 && String(l.Status || 'Active') !== 'Active')) oFail_('BADINPUT|location');
    var date = d.date != null ? oB8Day_({ date: d.date }, env) : g.InDate;
    var cost0 = blank(g.Amount) || !(bq0 > 0) ? '' : num(g.Amount) / bq0, cost = M && d.cost !== undefined && d.cost !== null ? (d.cost === '' ? '' : oQeNum_(d.cost, 0, 1e9, 4, 'cost')) : cost0;
    var amt = cost === '' ? '' : r2(cost * bq), uc = cost === '' ? '' : Math.round(amt / q * 10000) / 10000;
    var sup = oUncell_(g.SupID), bill = oUncell_(g.BillID);
    if (d.sup != null) { if (d.sup === '') sup = ''; else { var s = db.hasTab('Suppliers') ? find(db.rows('Suppliers'), 'SupID', d.sup) : null; if (!s) oFail_('BADINPUT|supplier'); sup = String(s.SupID); } }
    if (d.bill != null) { if (d.bill === '') bill = ''; else { var b = db.hasTab('Bills') ? find(db.rows('Bills'), 'BillID', d.bill) : null; if (!b || String(b.Status) === 'Cancelled' || (sup && String(b.SupID) !== sup)) oFail_('BADINPUT|bill'); bill = String(b.BillID); if (!sup) sup = String(b.SupID || ''); } }
    var tg = d['for'] != null ? oB20Tag_(db, d, OB20_GFOR_) : null;
    var put = function (k, nv, was) { if (String(nv) !== String(was)) { patch[k] = nv; ln.push(k + ': ' + (was === '' ? '–' : was) + ' → ' + (nv === '' ? '–' : nv)); } };
    put('ItemCode', c, c0); put('Qty', q, q0); put('BuyQty', bq, bq0); put('BuyUnit', u, u0); put('LocID', loc, loc0);
    if (oDay_(date) !== oDay_(g.InDate)) { patch.InDate = date; ln.push('InDate: ' + oDay_(g.InDate) + ' → ' + oDay_(date)); }
    var amt0 = blank(g.Amount) ? '' : r2(num(g.Amount));
    if (String(amt) !== String(amt0)) { patch.Amount = amt; patch.UnitCost = uc; ln.push('Amount: ' + (amt0 === '' ? '–' : amt0) + ' → ' + (amt === '' ? '–' : amt)); } else if (q !== q0 && amt !== '') patch.UnitCost = uc;
    put('SupID', sup, oUncell_(g.SupID)); put('BillID', bill, oUncell_(g.BillID));
    if (d.ref != null) put('Ref', oCell_(oQeTxt_(d.ref, 40, 'ref')), oUncell_(g.Ref)); if (d.notes != null) put('Notes', oCell_(oQeTxt_(d.notes, 300, 'note')), oUncell_(g.Notes));
    if (tg) { oB20Col_(db, 'StockIns', OB20_COLS_.StockIns); put('ForKind', tg.ForKind, oUncell_(g.ForKind)); put('ForJob', tg.ForJob, oUncell_(g.ForJob)); put('ForQuote', tg.ForQuote, oUncell_(g.ForQuote)); }
    if (!ln.length) oFail_('NOTHING');
    // the stock moves for the difference: same item + place = only the difference; another item / place = the old quantity out, the new one in
    var Q = oStQty_(db), mv = [], have = function (code, lc) { return (Q[code] || {})[lc] || 0; };
    // the LEDGER says what this GRN holds now (its first posting + every correction), not the header: a retry after a correction whose moves committed but whose header write did not posts only what is still missing
    var held = oStMap_(); oB33Net_(db, id).forEach(function (x) { held[x.ItemCode + '|' + x.ToLoc] = x.Qty; });
    if (!Object.keys(held).length) held[c0 + '|' + loc0] = q0; // no moves of its own (an older GRN): what the header says
    var want = oStMap_(), keys = oStMap_(); want[c + '|' + loc] = q; Object.keys(held).concat(Object.keys(want)).forEach(function (k) { keys[k] = 1; });
    Object.keys(keys).forEach(function (k) { var sp = k.split('|'), df = oB34R3_((want[k] || 0) - (held[k] || 0));
      if (df > 0.0005) mv.push([sp[0], df, LOC.SUPPLIER, sp[1]]);
      else if (df < -0.0005) { if (have(sp[0], sp[1]) < -df - 1e-9) oFail_('USED|' + sp[0] + ' at ' + sp[1]); mv.push([sp[0], -df, sp[1], LOC.SUPPLIER]); } });
    oQeRate_(env, L);
    patch.Rev = (num(g.Rev) || 0) + 1;
    if (mv.length) oB8Moves_(db, id, 'GRN-Correct', date, mv);
    db.update('StockIns', g, patch);
    var x = find(db.rows('StockIns'), 'GRNNo', id), o = { no: id, ev: oB33GrnEv_(x), rev: num(x.Rev) || 0, qty: q, moved: mv.length }, w = oCtLog_(db, 'Correct stock-in', id, (ln.join('; ') + ' — ' + r).slice(0, 900)); if (w) o.warn = w; return o;
  });
}
// ---- supplier payment (voucher)
function oB33PvEv_(p) { return oB32H_(['PayID', 'PayDate', 'PartyID', 'Method', 'RefNo', 'Bank', 'Amount', 'ChequeStatus', 'Notes', 'Rev'].map(function (k) { return p[k]; })); }
function officePvCorrect(token, id, ev, d, why) {
  officeGate_(token, null);
  return oStW_(token, oAcHead_, function (env, db, L) {
    d = oAcObj_(d); oAcDb_(db); oAcSetup_(env, db); oB32Up_(db);
    var p = typeof id === 'string' && OAC_PV_.test(id) ? find(db.rows('Payments'), 'PayID', id) : null; if (!p || String(p.Direction) !== 'Out' || String(p.PartyType) !== 'Supplier') oFail_('NOTFOUND');
    if (payVoid_(String(p.ChequeStatus))) oFail_('PAYSTATE|' + String(p.ChequeStatus));
    if (typeof ev !== 'number' || ev !== oB33PvEv_(p)) oFail_('STALE');
    var r = oWhy_(why), patch = {}, ln = [], put = function (k, nv) { var o = oUncell_(p[k]); if (String(nv) !== o) { patch[k] = typeof nv === 'string' ? oCell_(nv) : nv; ln.push(k + ': ' + (o || '–') + ' → ' + (nv === '' ? '–' : nv)); } };
    var method = String(p.Method), amt = r2(num(p.Amount)), got = r2(sum(db.rows('Allocations').filter(function (a) { return String(a.PayID) === id; }), function (a) { return num(a.Amount); }));
    if (d.date != null) { var dt = oCtDay_(d.date, env, 'date'); if (!dt || oQDn_(dt) > oQDn_(new Date(env.now()))) oFail_('BADINPUT|date'); if (oDay_(dt) !== oDay_(p.PayDate)) { patch.PayDate = dt; ln.push('PayDate: ' + (oDay_(p.PayDate) || '–') + ' → ' + oDay_(dt)); } }
    if (d.method != null) { if (OAC_METHODS_.indexOf(d.method) < 0) oFail_('BADINPUT|method'); method = d.method; put('Method', method); }
    var chq = method === 'Cheque' || method === 'Pay order', was = String(p.ChequeStatus || 'NA');
    if (d.method != null || d.ref != null) { var ref = d.ref != null ? oQeTxt_(d.ref, 40, 'reference no.', chq) : oUncell_(p.RefNo); if (chq && !ref) oFail_('BADINPUT|reference no.'); put('RefNo', ref); }
    if (d.bank != null) put('Bank', method === 'Cash' ? '' : oQeTxt_(d.bank, 60, 'bank'));
    if (d.notes != null) put('Notes', oQeTxt_(d.notes, 200, 'note'));
    if (d.amt != null) { amt = oQeNum_(d.amt, 0.01, OAC_MAX_, 2, 'amount'); if (amt !== r2(num(p.Amount))) { var dbl = db.rows('Bills').filter(function (b) { return String(b.PayID) === id && String(b.Status) !== 'Cancelled'; })[0]; if (dbl) oFail_('PVDIRECT|' + String(dbl.BillID)); if (amt + 0.005 < got) oFail_('PVALLOC|' + got); patch.Amount = amt; ln.push('Amount: ' + r2(num(p.Amount)) + ' → ' + amt); } }
    var st2 = chq ? (['Pending', 'Cleared'].indexOf(was) >= 0 ? was : 'Pending') : 'NA'; if (st2 !== was) { patch.ChequeStatus = st2; ln.push('cheque: ' + was + ' → ' + st2); }
    if (!ln.length) oFail_('NOTHING');
    oQeRate_(env, L);
    patch.Rev = (num(p.Rev) || 0) + 1;
    db.update('Payments', p, patch);
    var q = find(db.rows('Payments'), 'PayID', id), o = { id: id, ev: oB33PvEv_(q), rev: num(q.Rev) || 0, free: r2(payAvailable(db, q)) }, w = oCtLog_(db, 'Correct payment', id, (ln.join('; ') + ' — ' + r).slice(0, 900)); if (w) o.warn = w; return o;
  });
}
// ---- the sweep: every posted document type x its Correct action (the test asserts none is missing; a gap is named with its route)
var OB33_SWEEP_ = [
  { t: 'Quote (accepted)', fn: 'officeQuoteCorrect', how: 'Correct quote: lines, rates, qty, VAT mode, party, advance %; contract value / PI / invoices flagged to revise' },
  { t: 'Contract / order', fn: 'officeContractCorrect', how: 'Correct order (B31)' },
  { t: 'Proforma invoice', fn: 'officePiCorrect', how: 'Correct PI / Revise PI (B31)' },
  { t: 'Invoice', fn: 'officeInvCorrect', how: 'Correct invoice (B32)' },
  { t: 'Receipt', fn: 'officeRcCorrect', how: 'Correct receipt (B32)' },
  { t: 'Allocation', fn: 'officeRcRelease', how: 'Release / re-allocate (B32)' },
  { t: 'Refund', fn: 'officeRfCancel', how: 'Cancel refund, then refund again (B32)' },
  { t: 'Credit / debit note', fn: 'officeNoteCorrect', how: 'Correct note (B32)' },
  { t: 'Purchase order', fn: 'officePoCorrect', how: 'Correct PO (B33)' },
  { t: 'Vendor bill', fn: 'officeBillCorrect', how: 'Correct bill (B33)' },
  { t: 'Supplier payment', fn: 'officePvCorrect', how: 'Correct payment (B33); a direct payment keeps its amount (cancel + record again)' },
  { t: 'Expense', fn: 'officeExpCorrect', how: 'Correct expense (B33)' },
  { t: 'Stock-in (GRN)', fn: 'officeStockInCorrect', how: 'Correct stock-in (B33): the stock moves are re-posted for the difference' },
  { t: 'Challan', fn: 'officeChallanReopen', how: 'Reopen for editing, correct, post again (covers every field; refused only while a later document or move depends on it)' },
  { t: 'Production', fn: '', gap: true, how: 'Cancel and post again' },
  { t: 'Repair', fn: '', gap: true, how: 'Cancel and post again' },
  { t: 'Scrap sale', fn: '', gap: true, how: 'Cancel and post again' },
  { t: 'RFQ', fn: '', gap: true, how: 'Cancel and make again' },
  { t: 'Fixed asset', fn: '', gap: true, how: 'Cancel / undo and make again' }
];
var OB34_WHO_ = { officePoCorrect: 'Director or Procurement level 3', officeStockInCorrect: 'Director or Yard & Workshop level 3', officeChallanReopen: 'The creator, a Director or the module head' };
function officeSweep(token) {
  officeGate_(token, null); var aud = true; try { officeGate_(token, { level: 2, money: true }); } catch (e) { aud = false; } // aud: may this login open the audit trail
  return OB33_SWEEP_.map(function (x) { return { t: x.t, fn: x.fn, how: x.how, gap: x.gap === true, who: x.fn ? (OB34_WHO_[x.fn] || 'Director or Accounts level 3') : '—', aud: aud }; });
}
OFFICE_WEB_API_.push('officeQuoteCorrect', 'officePoCorrect', 'officeBillCorrect', 'officeExpCorrect', 'officeStockInCorrect', 'officePvCorrect', 'officeSweep');

// ---- B34: audit trail = the Log lines of one document (and the lines that name it), before -> after + reason, oldest first. Read only; money logins from level 2.
function oB34Ts_(t) { if (t instanceof Date) { try { if (typeof Utilities !== 'undefined' && typeof Session !== 'undefined') return Utilities.formatDate(t, Session.getScriptTimeZone(), 'dd MMM yyyy HH:mm'); } catch (e) { /* fall through */ } return t.toISOString().slice(0, 16).replace('T', ' '); } return String(t == null ? '' : t); }
function oB34Row_(r) {
  var det = oUncell_(r.Details), act = oUncell_(r.Action), o = { at: oB34Ts_(r.Timestamp), by: oUncell_(r.User), act: act, ref: oUncell_(r.Ref), d: det, ch: [], why: '' };
  if (/^(Correct |Release receipt|Revise PI|Reopen)/.test(act)) {
    var i = det.lastIndexOf(' — '), body = i >= 0 ? det.slice(0, i) : det; if (i >= 0) o.why = det.slice(i + 3);
    body.split('; ').forEach(function (c) { var m = /^(.*?): (.*) → (.*)$/.exec(c); o.ch.push(m ? { k: m[1], a: m[2], b: m[3] } : { k: '', a: '', b: c }); });
  }
  return o;
}
var OB34_REF_ = /^(CAE\/[A-Z]{1,6}\/20\d\d\/\d{3,6}|(BILL|EXP|GRN|REX|PRD|SS|FA|FASCF|PRL|DMG)-\d[\d-]*)$/; // a document number; settings and other Log lines (bank details, Director-only values) are never reached
function officeAudit(token, ref) {
  officeGate_(token, { level: 2, money: true });
  ref = typeof ref === 'string' ? ref.trim() : ''; if (!OB34_REF_.test(ref)) oFail_('BADINPUT|document no.');
  var db = oEnv_().db(); if (!db) oFail_('BUSY');
  var rows = db.hasTab('Log') ? db.rows('Log').filter(function (r) { var rf = oUncell_(r.Ref); return OB34_REF_.test(rf) && (rf === ref || oUncell_(r.Details).indexOf(ref) >= 0); }) : [];
  return { ref: ref, n: rows.length, rows: rows.slice(-120).map(oB34Row_) };
}
OFFICE_WEB_API_.push('officeAudit');

// ----------------------------------------------------------------- Batch 14 (29 Nov): PS › Jobs — list, view, status, close + settlement
// One screen over every job (contract or not): status, quote, order, challans, what is on site now, invoices / notes, money owed (money logins only).
// Status by hand: Awaiting order / Mobilising (only before a posted delivery), On hire, Off-hire (a hire job: date -> an OffHire Full notice, the engine
// bills to it), Completed (nothing of ours / a vendor's on site; a hire job is Off-hire first). Off-hire -> On hire withdraws the Full notices (no final invoice yet).
// Close = settlement: unfinished documents (Draft challans / invoices — finish or cancel them, never written off), billing not done (hire to its end — the
// engine run on a copy, nothing written —, stages, a Sale / Service quote not invoiced), items still on site (ours / a vendor's), damage / loss not charged,
// money owed (invoices + debit notes), advance not set off. Anything open is refused unless written off with a reason: items of ours -> moved site -> Lost
// (Write-off), damage -> Waived, money owed -> a credit note per invoice for its balance + an unpaid debit note cancelled (its damage Waived; part paid = no),
// the rest = the reason only. Then Status Closed + ClosedOn / ClosedBy / CloseNotes. A closed job is read only (billing, challans and notes refuse it already).
// See: Director, PS / SC / AC 1+ (amounts: money logins). Status: Director, PS / SC 2+. Close: Director, PS / AC 3+; money write-offs: Director / AC 3+.
// officeJobList(token) -> {can, money, today, jobs} · officeJobGet(token, no) -> {job, onsite, ch, invs, notes, set, can, money}
// officeJobStatus(token, x) x = {no, ev, st, date} -> {no, st, ev} · officeJobClose(token, x) x = {no, ev, wo: {key: reason}} -> {no, done}
// Codes: NOACCESS, BUSY, SLOW, NOTFOUND, STALE, BADINPUT|field, CLOSED|status, DELIVERED, FINAL|invoice, ITEMSOUT|qty, HIREON, OPEN|keys, WOMONEY|keys, DNPART|note.
var OB14_ST_ = ['Awaiting order', 'Mobilising', 'On hire', 'Off-hire', 'Completed'], OB14_COLS_ = ['ClosedOn', 'ClosedBy', 'CloseNotes'], OB14_KEYS_ = ['drafts', 'bill', 'items', 'damage', 'owed', 'adv'];
var OB14_T_ = { drafts: 'Unfinished documents', bill: 'Billing not finished', items: 'Items still on site', damage: 'Damage / loss not charged', owed: 'Money owed', adv: 'Advance not set off' };
function oB14See_(a) { return oIsDir_(a) || ['PS', 'SC', 'AC'].some(function (d) { return (a[d] || 0) >= 1; }); }
function oB14Can_(a) { return oIsDir_(a) || (a.PS || 0) >= 2 || (a.SC || 0) >= 2; }
function oB14Head_(a) { return oIsDir_(a) || (a.PS || 0) >= 3 || (a.AC || 0) >= 3; }
function oB14Money_(a) { return oIsDir_(a) || (a.AC || 0) >= 3; }
function oB14Db_(db) { if (db && !db.w4dX_) db.w4dX_ = OB11_TABS_.concat(['OffHire', 'Milestones', 'Locations']); return db; }
function oB14Setup_(env, db) { // Jobs + ClosedOn / ClosedBy / CloseNotes; Completed in the Jobs status dropdown, Write-off in StockMoves.RefType (once)
  if (env.get('OB14SET') === 1 && OB14_COLS_.every(function (c) { return db.headers('Jobs').indexOf(c) >= 0; })) return;
  OB14_COLS_.forEach(function (c) { if (db.ensureColumn('Jobs', c) && db.ss) { var s = db.sheet('Jobs'), j = db.headers('Jobs').indexOf(c) + 1; s.getRange(2, j, Math.max(s.getMaxRows() - 1, 1), 1).clearDataValidations(); } });
  if (db.ss && typeof ensureAllowed_ === 'function') { try { ensureAllowed_(db, 'Jobs', 'Status', ['Completed', 'Cancelled']); ensureAllowed_(db, 'StockMoves', 'RefType', ['Write-off']); ensureAllowed_(db, 'Damage', 'Status', ['Waived']); } catch (e) { /* no dropdown there */ } }
  env.put('OB14SET', 1);
}
function oB14Row_(db, no) { var n = oQNo_(no), j = n ? find(db.rows('Jobs'), 'JobNo', n) : null; if (!j || blank(j.JobNo)) oFail_('NOTFOUND'); return j; }
function oB14Ev_(db, j) { var jn = String(j.JobNo), oh = db.hasTab('OffHire') ? db.rows('OffHire').filter(function (x) { return String(x.JobNo) === jn; }).map(function (x) { return String(x.OHNNo) + ':' + String(x.Scope); }).join() : '';
  return oQHash_(JSON.stringify([String(j.Status || ''), oUncell_(j.ClosedOn), oh])); }
function oB14Out_(db, jn) { // what is on the job's site now: {own: {item: qty}, ven: {sup: {item: qty}}} (own = ours + loose qty from outside, as hire billing counts)
  var own = oStMap_(), ev = jobEvents(db, jn); Object.keys(ev).forEach(function (k) { var q = r2(ev[k].reduce(function (t, e) { return t + e.q; }, 0)); if (q > 1e-9) own[k] = q; });
  var V = (chVendorAll_(db)[jn]) || {}, ven = oStMap_(); Object.keys(V).forEach(function (s) { Object.keys(V[s]).forEach(function (k) { if (V[s][k] > 1e-9) { (ven[s] = ven[s] || oStMap_())[k] = V[s][k]; } }); });
  return { own: own, ven: ven };
}
function oB14Qty_(o) { var t = 0; Object.keys(o.own).forEach(function (k) { t += o.own[k]; }); Object.keys(o.ven).forEach(function (s) { Object.keys(o.ven[s]).forEach(function (k) { t += o.ven[s][k]; }); }); return r2(t); }
function oB14Hire_(db, j, day) { // hire job: '' = billed to its end, else what is left (the engine runs on a copy: nothing is written)
  if (!oArHireJob_(j) || hireStartDay(db, String(j.JobNo)) == null) return '';
  if (db.rows('Invoices').some(function (i) { return String(i.JobNo) === String(j.JobNo) && String(i.Status) !== 'Cancelled' && String(i.Kind) === 'Final'; })) return '';
  var end = hireEndDay(db, j), now = oQDn_(day);
  if (end == null) return 'hire still running (items on site or no off-hire yet)';
  if (end > now) return 'hire runs to ' + fmtDay(end);
  var P = num(S(db, 'HirePeriodDays', 30)) || 30, rule = S(db, 'PartPeriodRule', 'Full period'), made;
  try { made = billJob_(new OW4gShadow_(db), j, now, P, rule); } catch (e) { return 'hire billing: ' + String(e && e.message || e).replace(/[\r\n|]+/g, ' ').slice(0, 120); }
  return made && made.length ? 'hire to ' + fmtDay(end) + ' not fully invoiced (' + made.length + ' more invoice' + (made.length > 1 ? 's' : '') + ')' : '';
}
function oB14Set_(db, j, day, M) { // settlement -> {items: [{k, t, open, d: [text], m (money write-off), wo (may be written off)}], open: [keys]}
  var jn = String(j.JobNo), X = oChCtx_(db), it = function (c) { return oUncell_((X.items[c] || {}).Name || c); }, T = function (x) { return 'Tk ' + tk(x); }, out = [];
  var add = function (k, d, m, wo) { out.push({ k: k, t: OB14_T_[k], open: d.length > 0, d: d, m: m, wo: wo }); };
  var dc = db.rows('Challans').filter(function (c) { return String(c.JobNo) === jn && String(c.Status || 'Draft') === 'Draft' && !blank(c.ChallanNo); }).map(function (c) { return 'Draft challan ' + c.ChallanNo; });
  var di = db.rows('Invoices').filter(function (i) { return String(i.JobNo) === jn && String(i.Status || 'Draft') === 'Draft' && !blank(i.InvNo); }).map(function (i) { return 'Draft invoice ' + i.InvNo; });
  add('drafts', dc.concat(di), false, false);
  var b = [], h = oB14Hire_(db, j, day); if (h) b.push(h);
  oArStages_(db, j).forEach(function (s) { if (s.st === 'Pending' || s.st === 'Reached') b.push('stage ' + s.n + ' ' + s.name + ' (' + s.pct + ' %) ' + s.st.toLowerCase() + ', not invoiced'); });
  if ((j.JobType === 'Sale' || j.JobType === 'Service' || qtMp_(String(j.JobType))) && !blank(j.QuoteNo) && !oArQuoteDone_(db, jn) && quoteLines(db, String(j.QuoteNo)).some(function (l) { return !isMilestone(l); })) b.push('quote ' + j.QuoteNo + ' not invoiced yet');
  add('bill', b, true, true);
  var O = oB14Out_(db, jn), ii = Object.keys(O.own).sort().map(function (k) { return it(k) + ' × ' + O.own[k] + ' (ours)'; });
  Object.keys(O.ven).sort().forEach(function (s) { Object.keys(O.ven[s]).sort().forEach(function (k) { ii.push(it(k) + ' × ' + O.ven[s][k] + ' (' + oUncell_((X.sups[s] || {}).Name || s) + ', rented)'); }); });
  add('items', ii, false, true);
  var dm = db.rows('Damage').filter(function (d) { return String(d.JobNo) === jn && String(d.Status) === 'Open' && blank(d.DNNo) && !blank(d.DamageID); }).map(function (d) {
    var c = 0; try { c = damageCharge(db, d); } catch (e) { c = 0; }
    return it(String(d.ItemCode)) + (num(d.QtyDamaged) ? ' · ' + num(d.QtyDamaged) + ' damaged' : '') + (num(d.QtyLost) ? ' · ' + num(d.QtyLost) + ' lost' : '') + ' (' + d.ChallanNo + ')' + (M && c ? ' · ' + T(c) : ''); });
  add('damage', dm, true, true);
  var SU = oArSubs_(db), NET = oArNet_(db), ow = [], part = false;
  db.rows('Invoices').forEach(function (i) { if (String(i.JobNo) !== jn || !OAR_INV_.test(String(i.InvNo)) || String(i.Status || 'Draft') === 'Draft') return; var v = oArInvOut_(db, i, SU, NET, X); if (v.st !== 'Cancelled' && v.bal > 0.005) ow.push('invoice ' + v.no + (M ? ' · ' + T(v.bal) : '')); });
  oB11Notes_(db).forEach(function (n) { if (String(n.Kind) !== 'DN' || String(n.JobNo) !== jn || String(n.Status) === 'Cancelled') return; var no = String(n.NoteNo), t = r2(num(n.Amount) + r2(num(n.Amount) * num(n.VATPct))), pd = r2(NET['DN|' + no] || 0), bal = r2(t - pd);
    if (bal > 0.005) { if (pd > 0.005) part = true; ow.push('debit note ' + no + (M ? ' · ' + T(bal) : '') + (pd > 0.005 ? ' (part paid: receive the rest)' : '')); } });
  add('owed', ow, true, !part);
  var adv = 0; try { adv = unadjustedAdvance(db, j); } catch (e) { adv = 0; }
  add('adv', adv > 0.005 ? ['advance paid, not set off on an invoice' + (M ? ' · ' + T(adv) : '')] : [], true, true);
  return { items: out, open: out.filter(function (x) { return x.open; }).map(function (x) { return x.k; }) };
}
function oB14Head1_(db, X, j, M) { // the card of one job (list + view)
  var jn = String(j.JobNo), q = blank(j.QuoteNo) ? null : X.quotes[String(j.QuoteNo)] || null, s = X.sites[String(j.SiteID)] || null;
  var o = { no: jn, cust: String(j.CustID || ''), name: X.cust(j), project: s && !blank(s.Project) ? oUncell_(s.Project) : q ? oUncell_(q.Subject) : '', type: String(j.JobType || ''), basis: oUncell_(j.HireBasis),
    st: String(j.Status || 'Awaiting order'), quote: q ? String(q.QuoteNo) : '', order: oUncell_(j.ClientWONo), kind: oCtIs_(j) ? oCtKind_(j) : '', contract: oCtIs_(j), sc: oB9Sc_(q), closedOn: oDay_(j.ClosedOn) };
  var hs = hireStartDay(db, jn); o.start = hs == null ? '' : oQDay_(hs);
  return o;
}
function officeJobList(token) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oB14See_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oB14Db_(env.db()); if (!db) oFail_('BUSY');
  var X = oChCtx_(db), M = oCanSeeMoney_(a), SU = M ? oArSubs_(db) : null, NET = M ? oArNet_(db) : null, owe = oStMap_();
  if (M) { db.rows('Invoices').forEach(function (i) { if (!OAR_INV_.test(String(i.InvNo))) return; var v = oArInvOut_(db, i, SU, NET, X); if (v.st !== 'Cancelled' && v.st !== 'Draft' && v.bal > 0.005) owe[v.job] = r2((owe[v.job] || 0) + v.bal); });
    oB11Notes_(db).forEach(function (n) { if (String(n.Kind) !== 'DN' || String(n.Status) === 'Cancelled') return; var t = r2(num(n.Amount) + r2(num(n.Amount) * num(n.VATPct))), bal = r2(t - (NET['DN|' + n.NoteNo] || 0)); if (bal > 0.005) { var k = oUncell_(n.JobNo); owe[k] = r2((owe[k] || 0) + bal); } }); }
  var jobs = Object.keys(X.jobs).sort().reverse().map(function (n) { var j = X.jobs[n], o = oB14Head1_(db, X, j, M); o.out = oB14Qty_(oB14Out_(db, n)); if (M) o.owed = owe[n] || 0; return o; });
  return { can: { st: oB14Can_(a), close: oB14Head_(a), wm: oB14Money_(a) }, money: M, today: oDayOf_(env.now()), jobs: jobs, sts: OB14_ST_.slice() };
}
function officeJobGet(token, no) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oB14See_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oB14Db_(env.db()); if (!db) oFail_('BUSY');
  var j = oB14Row_(db, no), jn = String(j.JobNo), X = oChCtx_(db), M = oCanSeeMoney_(a), day = oDayOf_(env.now()), o = oB14Head1_(db, X, j, M), pm = blank(j.PM) ? null : find(db.rows('Staff'), 'StaffID', j.PM);
  o.pm = pm ? oUncell_(pm.Name) : ''; o.orderDate = oDay_(j.ClientWODate); o.closedBy = oUncell_(j.ClosedBy); o.closeNotes = oUncell_(j.CloseNotes); o.ev = oB14Ev_(db, j);
  var s = X.sites[String(j.SiteID)] || {}; o.site = oUncell_(s.Address); var q = o.quote ? X.quotes[o.quote] : null; o.qst = q ? String(q.Status || '') : ''; o.subject = q ? oUncell_(q.Subject) : '';
  var oh = db.hasTab('OffHire') ? db.rows('OffHire').filter(function (x) { return String(x.JobNo) === jn && String(x.Scope) === 'Full'; }) : []; o.offHire = oh.length ? oDay_(oh[oh.length - 1].OffHireDate) : '';
  var hs = hireStartDay(db, jn), he = oArHireJob_(j) && hs != null ? hireEndDay(db, j) : null; o.end = he == null ? '' : oQDay_(he);
  var O = oB14Out_(db, jn), it = function (c) { return oUncell_((X.items[c] || {}).Name || c); }, onsite = Object.keys(O.own).sort().map(function (k) { return { code: k, name: it(k), qty: O.own[k], sup: '' }; });
  Object.keys(O.ven).sort().forEach(function (sp) { Object.keys(O.ven[sp]).sort().forEach(function (k) { onsite.push({ code: k, name: it(k), qty: O.ven[sp][k], sup: oUncell_((X.sups[sp] || {}).Name || sp) }); }); });
  var r = { job: o, onsite: onsite, ch: oStSee_(a) ? oChOfJob_(db, jn) : [], set: oB14Set_(db, j, day, M), money: M, today: day, sts: OB14_ST_.slice(),
    can: { st: oB14Can_(a) && !oCtClosed_(j), close: oB14Head_(a) && !oCtClosed_(j), wm: oB14Money_(a) } };
  if (M) { var SU = oArSubs_(db), NET = oArNet_(db);
    r.invs = db.rows('Invoices').filter(function (i) { return String(i.JobNo) === jn && OAR_INV_.test(String(i.InvNo)); }).map(function (i) { var v = oArInvOut_(db, i, SU, NET, X); return { no: v.no, kind: v.kind, d: v.d, tot: v.tot, bal: v.bal, st: v.st }; });
    r.notes = oB11Notes_(db).filter(function (n) { return String(n.JobNo) === jn; }).map(function (n) { var dn = String(n.Kind) === 'DN', t = r2(num(n.Amount) + r2(num(n.Amount) * num(n.VATPct))); return { no: String(n.NoteNo), kind: dn ? 'Debit note' : 'Credit note', d: oDay_(n.NoteDate), tot: t, bal: dn && String(n.Status) !== 'Cancelled' ? r2(t - (NET['DN|' + n.NoteNo] || 0)) : 0, st: String(n.Status || '') }; });
    var cv = null; try { cv = oCtMoney_(db, j, q, o.quote ? oCtPis_(db, o.quote) : []).value; } catch (e) { cv = null; } o.value = cv;
    o.owed = r2(r.invs.reduce(function (t, x) { return t + (x.st === 'Draft' || x.st === 'Cancelled' ? 0 : x.bal); }, 0) + r.notes.reduce(function (t, x) { return t + x.bal; }, 0)); }
  return r;
}
function officeJobStatus(token, x) {
  officeGate_(token, null);
  return oStW_(token, oB14Can_, function (env, db, L) {
    x = oAcObj_(x); oB14Db_(db); oB14Setup_(env, db);
    var j = oB14Row_(db, x.no), jn = String(j.JobNo), st0 = String(j.Status || 'Awaiting order'); if (oCtClosed_(j)) oFail_('CLOSED|' + st0);
    if (typeof x.ev !== 'number' || x.ev !== oB14Ev_(db, j)) oFail_('STALE');
    var st = OB14_ST_.indexOf(x.st) >= 0 ? x.st : oFail_('BADINPUT|status'), hire = oArHireJob_(j);
    if (st === st0) return { no: jn, st: st, ev: oB14Ev_(db, j) };
    var posted = db.rows('Challans').some(function (c) { return String(c.JobNo) === jn && String(c.Status) === 'Posted' && (String(c.Kind) === 'Delivery' || String(c.Kind) === 'Sale'); });
    var fin = db.rows('Invoices').filter(function (i) { return String(i.JobNo) === jn && String(i.Status) !== 'Cancelled' && String(i.Kind) === 'Final'; })[0];
    var full = db.hasTab('OffHire') ? db.rows('OffHire').filter(function (h) { return String(h.JobNo) === jn && String(h.Scope) === 'Full'; }) : [], date = '';
    if ((st === 'Awaiting order' || st === 'Mobilising') && posted) oFail_('DELIVERED');
    if ((st === 'On hire' || st === 'Awaiting order' || st === 'Mobilising') && st0 === 'Off-hire' && fin) oFail_('FINAL|' + String(fin.InvNo));
    if (st === 'Completed') { if (hire && st0 !== 'Off-hire') oFail_('HIREON'); var n = oB14Qty_(oB14Out_(db, jn)); if (n > 1e-9) oFail_('ITEMSOUT|' + n); }
    if (st === 'Off-hire' && hire && !full.length) { date = oCtDay_(x.date, env, 'off-hire date'); if (!date) oFail_('BADINPUT|off-hire date'); var hs = hireStartDay(db, jn); if (hs != null && oQDn_(date) < hs) oFail_('BADINPUT|off-hire date'); }
    oQeRate_(env, L);
    if (date) db.insert('OffHire', { OHNNo: oChFree_(db, 'OffHire', 'OHNNo', function () { return nextId(db, 'OHN', date); }), JobNo: jn, NoticeDate: oDayCell_(oDayOf_(env.now())), OffHireDate: date, Scope: 'Full', Notes: oCell_('Office (Jobs) · ' + String(L.name || L.email)) });
    if (st0 === 'Off-hire' && st !== 'Completed') full.forEach(function (h) { db.update('OffHire', h, { Scope: 'Withdrawn' }); }); // back on hire: the notice no longer ends the hire
    db.update('Jobs', j, { Status: st });
    var n2 = find(db.rows('Jobs'), 'JobNo', jn), w = oCtLog_(db, 'Job status', jn, st0 + ' → ' + st + (date ? ' · off-hire ' + oDay_(date) : '')), o = { no: jn, st: st, ev: oB14Ev_(db, n2) }; if (w) o.warn = w; return o;
  });
}
function officeJobClose(token, x) {
  officeGate_(token, null);
  return oStW_(token, oB14Head_, function (env, db, L) {
    x = oAcObj_(x); oB14Db_(db); oB14Setup_(env, db); oArSetup_(env, db); oB12Setup_(env, db);
    var a = oAcc_(L), j = oB14Row_(db, x.no), jn = String(j.JobNo); if (oCtClosed_(j)) oFail_('CLOSED|' + String(j.Status));
    if (typeof x.ev !== 'number' || x.ev !== oB14Ev_(db, j)) oFail_('STALE');
    var wo = x.wo == null ? {} : x.wo; if (typeof wo !== 'object' || Array.isArray(wo)) oFail_('BADINPUT|write-off');
    var day = oDayOf_(env.now()), S0 = oB14Set_(db, j, day, true), why = oStMap_(), need = [], money = [];
    Object.keys(wo).forEach(function (k) { if (OB14_KEYS_.indexOf(k) < 0) oFail_('BADINPUT|write-off ' + k); });
    S0.items.forEach(function (it) { if (!it.open) return; var r = wo[it.k] == null || wo[it.k] === '' ? '' : oQeTxt_(wo[it.k], 200, 'reason (' + it.t + ')', true);
      if (!it.wo || !r) need.push(it.k); else { why[it.k] = r; if (it.m) money.push(it.k); } });
    if (need.length) oFail_('OPEN|' + need.join(','));
    if (money.length && !oB14Money_(a)) oFail_('WOMONEY|' + money.join(','));
    oQeRate_(env, L);
    var now = new Date(env.now()), dc = oDayCell_(day), by = oCell_(String(L.name || L.email)), done = [];
    if (why.damage) { db.rows('Damage').forEach(function (d) { if (String(d.JobNo) === jn && String(d.Status) === 'Open' && blank(d.DNNo) && !blank(d.DamageID)) { var u = { Status: 'Waived' }; if (db.headers('Damage').indexOf('Chargeable') >= 0) u.Chargeable = 'No'; db.update('Damage', d, u); } }); done.push('damage'); oCtLog_(db, 'Damage waived (job close)', jn, why.damage); }
    if (why.items) { // ours: site -> Lost, per item / site / owner, only what this job's moves put there and the site still holds
      var sites = oStMap_(); db.rows('Locations').forEach(function (l) { if (String(l.Type) === 'Site') sites[String(l.LocID)] = 1; });
      var oc = chOwnCol_(db), net = oStMap_(), sm = stockMap(db); db.rows('StockMoves').forEach(function (v) { if (String(v.JobNo) !== jn) return; var w = oc ? chOwnOf_(v) : '', q = num(v.Qty);
        if (sites[String(v.ToLoc)]) { var k = v.ItemCode + '|' + v.ToLoc + '|' + w; net[k] = r2((net[k] || 0) + q); } if (sites[String(v.FromLoc)]) { var k2 = v.ItemCode + '|' + v.FromLoc + '|' + w; net[k2] = r2((net[k2] || 0) - q); } });
      var mv = Object.keys(net).map(function (k) { var p = k.split('|'); return [p[0], Math.min(net[k], sm[p[0] + '|' + p[1]] || 0), p[1], p[2]]; }).filter(function (m) { return m[1] > 1e-9; });
      if (mv.length) { var ids = nextIds(db, 'MV', mv.length); db.insert('StockMoves', mv.map(function (m, i) { var r = { MoveID: ids[i], MoveDate: dc, ItemCode: m[0], Qty: r2(m[1]), FromLoc: m[2], ToLoc: LOC.LOST, RefType: 'Write-off', RefNo: jn, JobNo: jn, PostedBy: by, PostedAt: now }; if (oc) r.Owner = m[3]; return r; })); }
      done.push('items'); oCtLog_(db, 'Items written off (job close)', jn, mv.length + ' moves to Lost · ' + why.items); }
    if (why.owed) { var SU = oArSubs_(db), NET = oArNet_(db), X = oChCtx_(db);
      db.rows('Invoices').forEach(function (i) { if (String(i.JobNo) !== jn || !OAR_INV_.test(String(i.InvNo)) || String(i.Status || 'Draft') === 'Draft') return; var v = oArInvOut_(db, i, SU, NET, X); if (v.st === 'Cancelled' || v.bal <= 0.005) return;
        var r = num(i.VATPct), am = oB12Ex_(v.bal, r); if (am === null) return; var n = String(i.InvNo), cn = oChFree_(db, 'Notes', 'NoteNo', function () { return nextId(db, 'CN', dc); });
        var row = { NoteNo: cn, Kind: 'CN', NoteDate: dc, InvNo: n, JobNo: jn, CustID: String(i.CustID || ''), Reason: oCell_('Written off at job close: ' + why.owed), Amount: am, VATPct: r, Status: 'Draft', Nonce: 'B14:' + jn + ':' + n, MadeBy: by };
        db.insert('Notes', row); try { refreshDoc(db, 'INV', n); } catch (e) { /* put right on its next change */ } oCtLog_(db, 'Credit note made (job close)', cn, n + ' · Tk ' + noteTotal_(row)); });
      oB11Notes_(db).forEach(function (n) { if (String(n.Kind) !== 'DN' || String(n.JobNo) !== jn || String(n.Status) === 'Cancelled') return; var k = String(n.NoteNo), t = r2(num(n.Amount) + r2(num(n.Amount) * num(n.VATPct)));
        if (t - (NET['DN|' + k] || 0) <= 0.005) return; db.update('Notes', n, { Status: 'Cancelled', CancelReason: oCell_('Written off at job close: ' + why.owed) });
        db.rows('Damage').forEach(function (d) { if (String(d.DNNo) === k) db.update('Damage', d, { DNNo: '', Status: 'Waived' }); }); oCtLog_(db, 'Debit note cancelled (job close)', k, why.owed); });
      done.push('owed'); }
    ['bill', 'adv'].forEach(function (k) { if (why[k]) { done.push(k); oCtLog_(db, OB14_T_[k] + ' written off (job close)', jn, why[k]); } });
    var notes = OB14_KEYS_.filter(function (k) { return why[k]; }).map(function (k) { return OB14_T_[k] + ': ' + why[k]; }).join(' · ');
    db.update('Jobs', j, { Status: 'Closed', ClosedOn: dc, ClosedBy: by, CloseNotes: oCell_(notes ? notes.slice(0, 900) : 'Settled, nothing open') });
    var w = oCtLog_(db, 'Job closed', jn, notes || 'nothing open'), o = { no: jn, done: done }; if (w) o.warn = w; return o;
  });
}
OFFICE_WEB_API_.push('officeJobList', 'officeJobGet', 'officeJobStatus', 'officeJobClose');

// ----------------------------------------------------------------- Batch 15 (29 Nov): HR › Settings — company, bank, taxes / payment, hire defaults, terms text, number series
// One screen for the Director (HR level 4, like Users & access). Only the business keys below are shown / written (system keys — Drive ids, App*, DBVersion,
// QrUrl … — stay sheet-only). Percentages are typed as % and kept as fractions (0.15), like the engine reads them. A key missing from the tab is added.
// The values are company defaults: a quote / customer with its own value keeps it (Terms / QuoteTerms / Customers.PaymentDays). Terms text = the Terms tab:
// title, wording, Active per clause ({{tokens}} only from the known set; [ ] fill-ins are kept as they are). Number series = Sequences, view only.
// Every change -> a Log line (Setting / Terms clause, old -> new). Writes under the script lock, version-checked (ev).
// officeSetGet(token) -> {f, ev, terms, toks, seq, year} · officeSetSave(token, {ev, v: {key: value}}) -> {saved: [keys], f, ev} · officeTermSave(token, {id, ev, title, text, act}) -> {t}
// Codes: NOACCESS, BUSY, SLOW, STALE, NOTFOUND, BADINPUT|key, BADTOKEN|name, NOTHING.
var OB15_F_ = [ // [key, group, label, type, min, max, note] — types: t text, a address, em email, no account / routing no., p percent, i whole no., n number, l list, ms stages
  ['CompanyName', 'co', 'Company name', 't', 1], ['OfficeAddress', 'co', 'Office address', 'a'], ['YardAddress', 'co', 'Yard address', 'a'], ['Phone', 'co', 'Phone', 't'],
  ['Email', 'co', 'Email', 'em'], ['Website', 'co', 'Website', 't'], ['TradeLicenceNo', 'co', 'Trade licence no.', 't'], ['RegNo', 'co', 'RJSC registration no.', 't'],
  ['BIN', 'co', 'VAT BIN', 't'], ['eTIN', 'co', 'e-TIN', 't'],
  ['QuoteSectors', 'co', 'Project sectors', 't', null, null, 'Comma-separated, offered on the quote form and shown in the track record. Blank = Construction, Industrial, Petrochemical, Power, Commercial, Infrastructure, Other.'], // D10
  ['BankAccountName', 'bank', 'Account name', 't'], ['BankName', 'bank', 'Bank', 't'], ['BankBranch', 'bank', 'Branch', 't'], ['BankAccountNo', 'bank', 'Account no.', 'no'], ['BankRoutingNo', 'bank', 'Routing no.', 'no'],
  ['VATPct', 'tax', 'VAT %', 'p', 0, 100, 'Default for new quotes, invoices, POs and notes; a quote keeps its own.'], ['ATPct', 'tax', 'AT % (advance tax)', 'p', 0, 100, 'Default for new quotes.'],
  ['AITPct', 'tax', 'AIT % (advance income tax)', 'p', 0, 100, 'Default for new quotes.'], ['AdvancePct', 'tax', 'Advance on order %', 'p', 0, 100, 'Default for new quotes.'],
  ['PaymentDaysDefault', 'tax', 'Payment days', 'i', 0, 365, 'Invoice due date = invoice date + these days, unless the customer / quote has its own.'],
  ['LateInterestPctMonth', 'tax', 'Late interest % per month', 'p', 0, 100, 'Printed in the terms (clause 4.4).'], ['QuoteValidityDays', 'tax', 'Quote valid for (days)', 'i', 1, 365, 'Unless the quote has its own.'],
  ['HirePeriodDays', 'hire', 'Days in one hire period', 'i', 1, 365, 'Hire billing period (a month = 30).'], ['PartPeriodRule', 'hire', 'Part period charged as', 'l', ['Full period', 'Pro rata']],
  ['ManHourRate', 'hire', 'Manpower: hourly rate (BDT)', 'n', 1, 100000, 'Manpower / subcontract quotes: overtime base, waiting time, extra shifting. Day rate = this × paid hours.'], ['ManDayHours', 'hire', 'Manpower: paid hours in a day', 'i', 1, 24, 'Minimum paid hours per worker per day; overtime starts after them.'],
  ['ManOTMult', 'hire', 'Manpower: overtime × hourly rate', 'n', 1, 5, 'Unless the quote has its own.'], ['ManBillCycle', 'hire', 'Manpower / subcontract: bills and payments', 'l', ['Monthly', 'Twice a month', 'On completion']],
  ['SubMobFeet', 'hire', 'Subcontract: free shifting distance (ft)', 'i', 0, 5000, 'Materials shifted further than this, or to another floor, are charged by the hour.'], ['SubM3Rate', 'hire', 'Subcontract: default rate per m³ (BDT)', 'n', 1, 100000, 'Labour-only rate offered on a new line; each line stays editable.'],
  ['MinHireMonths', 'hire', 'Minimum hire (months)', 'n', 0, 60, 'Unless the quote has its own.'], ['OffHireNoticeDays', 'hire', 'Off-hire notice (days)', 'i', 0, 365, 'Unless the quote has its own.'],
  ['MilestoneStages', 'hire', 'Default payment stages', 'ms', 0, 0, 'name:% | name:% … adding up to 100 (lump-sum lines billed by stage).'],
  ['InspectionDays', 'hire', 'Scaffold inspection every (days)', 'i', 1, 365, 'Site app › Inspections.']];
var OB15_TOK_ = ['AdvancePct', 'MinMonths', 'PeriodDays', 'PartPeriod', 'PaymentDays', 'ValidityDays', 'NoticeDays', 'LateInterest', 'BillingSchedule', 'HourRate', 'DayHours', 'OTMult', 'OTRate', 'DayRate', 'BillCycle', 'MobFeet'];
var OB15_SEQ_ = { Q: 'Quotes', PI: 'Proforma invoices (advance)', J: 'Jobs', VO: 'Variation orders', OHN: 'Off-hire notices', DC: 'Challans', INV: 'Invoices', CN: 'Credit notes', DN: 'Debit notes',
  PO: 'Purchase orders', MR: 'Money receipts', PV: 'Payment vouchers', CV: 'Conversions / repairs', GRN: 'Goods received (raw material)', PRD: 'Production orders', SS: 'Scrap sales', RFQ: 'Requests for quotation',
  CUST: 'Customers', SITE: 'Sites', SUP: 'Suppliers', LOC: 'Site locations', STF: 'Staff', QL: 'Quote lines', CL: 'Challan lines', MV: 'Stock moves', DMG: 'Damage / loss', IL: 'Invoice lines',
  AL: 'Payment allocations', POL: 'PO lines', BILL: 'Supplier bills', EXP: 'Expenses', TC: 'Terms clauses', MS: 'Payment stages', CVL: 'Conversion lines', KP: 'Kit parts', MEA: 'Measurements',
  PRL: 'Production lines', RFL: 'RFQ lines', RFP: 'RFQ prices' };
function oB15Can_(a) { return (a.HR || 0) >= 4; }
function oB15Row_(db, k) { return find(db.rows('Settings'), 'Key', k); }
function oB15Raw_(db, k) { var r = oB15Row_(db, k); return r && r.Value != null ? String(r.Value) : ''; }
function oB15Ev_(db) { return oQHash_(JSON.stringify(OB15_F_.map(function (f) { return oB15Raw_(db, f[0]); }))); }
function oB15Show_(f, raw) { // sheet value -> what the form shows
  if (f[3] === 'm') return oUncell_(raw).replace(/\r\n?/g, '\n').trim() || oB21Def_(f[0]); // B21: an email text; blank = the standard text (shown)
  if (f[3] === 'p') return blank(raw) || !isFinite(num(raw)) ? '' : String(Math.round(num(raw) * 1e6) / 1e4);
  if (f[3] === 'i' || f[3] === 'n') return blank(raw) || !isFinite(num(raw)) ? '' : String(num(raw));
  return String(raw == null ? '' : raw);
}
function oB15Norm_(f, v) { // typed value -> sheet value ('' = blank); bad -> BADINPUT|key
  var bad = function () { oFail_('BADINPUT|' + f[0]); }, s = typeof v === 'number' && isFinite(v) ? String(v) : typeof v === 'string' ? v.trim() : bad();
  if (/[\u0000-\u0008\u000b-\u001f]/.test(s)) bad();
  if (f[3] === 't' || f[3] === 'a') { s = s.replace(/\s*\n\s*/g, ', '); if (s.length > (f[3] === 'a' ? 300 : 150) || (f[4] === 1 && !s)) bad(); return s; }
  if (f[3] === 'em') { if (s && !oEmailOk_(s)) bad(); return s; }
  if (f[3] === 'm') { s = s.replace(/\r\n?/g, '\n'); if (s.length > f[5]) bad(); var bt = []; s.replace(/\{\{(\w*)\}\}/g, function (m, k) { if (OB21_TOK_.indexOf(k) < 0 && bt.indexOf(k) < 0) bt.push(k); return m; }); if (bt.length) oFail_('BADTOKEN|' + bt.join(',').slice(0, 80)); return s === oB21Def_(f[0]) ? '' : s; } // B21: the standard text itself is kept as blank
  if (f[3] === 'no') { if (s.length > 40 || (s && !/^[0-9A-Za-z][0-9A-Za-z \-\/]*$/.test(s))) bad(); return s; }
  if (f[3] === 'l') { if (f[4].indexOf(s) < 0) bad(); return s; }
  if (f[3] === 'ms') { var p = s.split('|').map(function (x) { var y = x.split(':'); return y.length === 2 ? [y[0].trim(), y[1].trim()] : null; }), t = 0;
    if (!s || s.length > 300 || p.some(function (y) { return !y || !y[0] || !/^\d+(\.\d+)?$/.test(y[1]) || !(+y[1] > 0); })) bad();
    p.forEach(function (y) { t += +y[1]; }); if (Math.abs(t - 100) > 0.01) bad(); return p.map(function (y) { return y[0] + ':' + (+y[1]); }).join('|'); }
  if (!/^\d+(\.\d+)?$/.test(s)) bad(); var n = +s; // p, i, n: a number is needed (the engine reads these)
  if (n < f[4] || n > f[5] || (f[3] === 'i' && n !== Math.floor(n))) bad();
  return f[3] === 'p' ? Math.round(n * 1e4) / 1e6 : n;
}
function oB15Same_(f, raw, v) { return f[3] === 'm' ? oUncell_(raw).replace(/\r\n?/g, '\n').trim() === v : f[3] === 'p' || f[3] === 'i' || f[3] === 'n' ? !blank(raw) && isFinite(num(raw)) && Math.abs(num(raw) - v) < 1e-9 : String(raw) === String(v); }
function oB15Fields_(db) { return OB15_F_.map(function (f) { var o = { k: f[0], g: f[1], t: f[2], ty: f[3], v: oB15Show_(f, oB15Raw_(db, f[0])) };
  if (f[3] === 'l') o.opts = f[4].slice(); else if (typeof f[4] === 'number' && f[3] !== 'ms') { o.min = f[4]; o.max = f[5]; } if (f[6]) o.note = f[6]; if (f[4] === 1 && f[3] === 't') o.req = true; return o; }); }
function oB15TEv_(t) { return oQHash_(JSON.stringify([oUncell_(t.Title), oUncell_(t.Text), String(t.Active || '')])); }
function oB15Term_(t) { return { id: String(t.ClauseID), type: oUncell_(t.QuoteType), sec: oUncell_(t.Section), sect: oUncell_(t.SectionTitle), no: oUncell_(t.ClauseNo), title: oUncell_(t.Title),
  text: oUncell_(t.Text), act: String(t.Active) !== 'No', sort: num(t.SortOrder), ev: oB15TEv_(t) }; }
function oB15Toks_(db) { var o = OB15_TOK_.slice(); db.rows('Terms').forEach(function (t) { String(t.Text || '').replace(/\{\{(\w+)\}\}/g, function (m, k) { if (o.indexOf(k) < 0) o.push(k); return m; }); }); return o; }
function oB15Seq_(db, year) { // Sequences -> one row per series: yearly ones show this year's counter (or 001 when this year has none yet)
  var rows = db.rows('Sequences'), by = {}, out = [];
  rows.forEach(function (s) { var k = String(s.SeqKey || ''), m = /^(.+)-(\d{4})$/.exec(k), b = m ? m[1] : k; if (!b) return; (by[b] = by[b] || []).push({ r: s, y: m ? m[2] : '' }); });
  Object.keys(by).sort().forEach(function (b) { var L = by[b], yr = L.some(function (x) { return x.y; }), cur = yr ? L.filter(function (x) { return x.y === year; })[0] : L[0], tp = cur || L[L.length - 1], s = tp.r, p = num(s.Pad) || 3;
    var last = cur ? num(s.LastNo) : 0, nx = String(s.Prefix || '') + (yr ? year + '/' : '') + pad(last + 1, p);
    out.push({ key: b, what: OB15_SEQ_[b] || '', last: cur && last > 0 ? (yr ? String(s.Prefix || '') + year + '/' : String(s.Prefix || '')) + pad(last, p) : '', n: last, next: nx, yearly: yr, years: L.filter(function (x) { return x.y; }).map(function (x) { return x.y; }) }); });
  return out;
}
function officeSetGet(token) {
  var L = officeGate_(token, OFFICE_ADMIN_), env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY'); void L;
  var year = oDayOf_(env.now()).slice(0, 4);
  return { f: oB15Fields_(db), ev: oB15Ev_(db), terms: db.rows('Terms').filter(function (t) { return !blank(t.ClauseID); }).map(oB15Term_).sort(function (a, b) { return a.type < b.type ? -1 : a.type > b.type ? 1 : a.sort - b.sort; }),
    toks: oB15Toks_(db), seq: oB15Seq_(db, year), year: year };
}
function officeSetSave(token, x) {
  officeGate_(token, OFFICE_ADMIN_);
  return oStW_(token, oB15Can_, function (env, db, L) {
    x = oAcObj_(x); var v = oAcObj_(x.v), ks = Object.keys(v);
    if (typeof x.ev !== 'number' || x.ev !== oB15Ev_(db)) oFail_('STALE');
    var F = {}; OB15_F_.forEach(function (f) { F[f[0]] = f; });
    if (!ks.length || ks.length > OB15_F_.length) oFail_('BADINPUT|values');
    var ch = ks.map(function (k) { if (!Object.prototype.hasOwnProperty.call(F, k)) oFail_('BADINPUT|' + String(k).slice(0, 40)); var f = F[k], n = oB15Norm_(f, v[k]), raw = oB15Raw_(db, k); return oB15Same_(f, raw, n) ? null : { f: f, n: n, raw: raw }; }).filter(Boolean);
    if (!ch.length) return { saved: [], f: oB15Fields_(db), ev: oB15Ev_(db) };
    oQeRate_(env, L);
    var who = String(L.name || L.email), w = '';
    ch.forEach(function (c) { var r = oB15Row_(db, c.f[0]), val = typeof c.n === 'number' ? c.n : /^\d+$/.test(c.n) ? "'" + c.n : oCell_(c.n); // digits only = text (account / routing no.: the sheet would drop a leading 0)
      if (r) db.update('Settings', r, { Value: val }); else db.insert('Settings', { Key: c.f[0], Value: val });
      w = oCtLog_(db, 'Setting', c.f[0], (c.raw === '' ? '(blank)' : c.raw) + ' → ' + (c.n === '' ? '(blank)' : String(c.n)) + ' · ' + who) || w; });
    var o = { saved: ch.map(function (c) { return c.f[0]; }), f: oB15Fields_(db), ev: oB15Ev_(db) }; if (w) o.warn = w; return o;
  });
}
function officeTermSave(token, x) {
  officeGate_(token, OFFICE_ADMIN_);
  return oStW_(token, oB15Can_, function (env, db, L) {
    x = oAcObj_(x); var id = typeof x.id === 'string' ? x.id : '', t = id ? find(db.rows('Terms'), 'ClauseID', id) : null; if (!t || blank(t.ClauseID)) oFail_('NOTFOUND');
    if (typeof x.ev !== 'number' || x.ev !== oB15TEv_(t)) oFail_('STALE');
    var s = function (v, n, k) { if (typeof v !== 'string' || /[\u0000-\u0008\u000b-\u001f]/.test(v)) oFail_('BADINPUT|' + k); v = v.replace(/\r\n?/g, '\n').trim(); if (v.length > n) oFail_('BADINPUT|' + k); return v; };
    var title = s(x.title, 150, 'title'), text = s(x.text, 3000, 'text'), act = x.act === true ? 'Yes' : x.act === false ? 'No' : oFail_('BADINPUT|active');
    if (!text) oFail_('BADINPUT|text');
    if (/\[[^\]]*\[/.test(text)) oFail_('NESTED'); // B21: a [fill-in] inside a [fill-in] leaves a stray ] once filled (live Rental 1.1, 30 Nov)
    var tk = oB15Toks_(db), bad = []; text.replace(/\{\{(\w*)\}\}/g, function (m, k) { if (tk.indexOf(k) < 0 && bad.indexOf(k) < 0) bad.push(k); return m; }); if (bad.length) oFail_('BADTOKEN|' + bad.join(',').slice(0, 80));
    var o0 = { title: oUncell_(t.Title), text: oUncell_(t.Text), act: String(t.Active) === 'No' ? 'No' : 'Yes' }, d = [];
    if (title !== o0.title) d.push('Title: ' + (o0.title || '(blank)') + ' → ' + (title || '(blank)'));
    if (text !== o0.text) d.push('Text → ' + (text.length > 200 ? text.slice(0, 200) + '…' : text));
    if (act !== o0.act) d.push('Active ' + o0.act + ' → ' + act);
    if (!d.length) return { t: oB15Term_(t) };
    oQeRate_(env, L);
    db.update('Terms', t, { Title: oCell_(title), Text: oCell_(text), Active: act });
    var n = find(db.rows('Terms'), 'ClauseID', id), w = oCtLog_(db, 'Terms clause', id + ' (' + oUncell_(t.QuoteType) + ' ' + oUncell_(t.ClauseNo) + ')', d.join(' · ') + ' · ' + String(L.name || L.email)), o = { t: oB15Term_(n) };
    if (w) o.warn = w; return o;
  });
}
OFFICE_WEB_API_.push('officeSetGet', 'officeSetSave', 'officeTermSave');
// ----------------------------------------------------------------- Batch 17 (29 Nov): AC › Expenses — daily + monthly, recurring monthly, site claims from the office
// An expense = one Expenses row (EXP-): date, category (IE_CATS_), payee, Amount = before VAT + VAT (input VAT, 0 = no VAT), method (cash = petty cash),
// job or Office (JobNo blank), receipt photo (optional, Drive file in "Expense receipts"), notes. Status: blank / Confirmed = counts; Draft = a recurring
// month not confirmed yet; Cancelled. A Draft or Cancelled row keeps its money in AmountOff and leaves Amount blank, so every sum of Expenses.Amount
// (job P/L, the sheet reports, cash out) counts only real expenses — nothing else needs to know about drafts.
// Recurring (tab RecurExp, REX-): payee, category, amount, VAT, method, job / Office, day of month → one Draft per month (from its first month, at most
// 12 months back), made when an AC 2+ login opens the screen (officeRecRun); Confirm (amount / date / method may change) makes it count; Skip = cancel.
// Site claims (ExpenseClaims, field app) are approved (→ an Expenses row, engine approveClaim) or rejected from here.
// Rights: see AC 1+ / Director; record, confirm, skip a draft, recurring, claims: AC 2+; cancel a confirmed expense: AC 3 / Director (reason).
// officeExpList(token)                      -> {can, today, exps, recs, claims, jobs, cats, methods, due}
// officeExpSave(token, x)                   x = {nonce, date, cat, payee, amt (total paid), vat (part of it, 0 = no VAT), method, ref, job ('' = Office), pic, notes} -> {id}
// officeExpConfirm(token, id, ev, x)        a Draft -> Confirmed; x = {date, amt, vat, method, ref} -> {id}
// officeExpCancel(token, id, ev, why)       -> {id}
// officeExpPicPut(token, b64)               a receipt photo (PNG / JPG, max 1 MB) -> {id}
// officeExpClaim(token, id, x)              x = {ok: true, method, ref, date} | {ok: false, note} -> {id, exp?}
// officeRecSave(token, x)                   x = {id + ev | nonce, payee, cat, amt, vat, method, job, day, from (yyyy-mm), notes, on} -> {id, ev}
// officeRecRun(token)                       -> {made: [EXP ids]}
// officeExpPdf(token, month)                monthly expense PDF (PDF › Expenses, "CAE Expenses <yyyy-mm>", record no. EXP-<yyyy-mm>) -> {url, doc}
// Codes: NOACCESS, BUSY, SLOW, BADINPUT|field, NOTFOUND, STALE, EXPSTATE|status, CLAIMSTATE|status, CLAIMROLE, CLAIMERR|text, BADIMG|why.
var OB17_COLS_ = ['Status', 'VAT', 'AmountOff', 'MadeBy', 'CancelReason', 'Nonce', 'RecurID', 'RecurMonth'];
var OB17_RH_ = ['RecID', 'Payee', 'Category', 'Amount', 'VAT', 'Method', 'JobNo', 'Day', 'Notes', 'FromMonth', 'Active', 'MadeBy', 'UpdatedAt'];
var OB17_ID_ = /^EXP-\d{4,7}$/, OB17_RID_ = /^REX-\d{3,6}$/, OB17_MON_ = /^20\d\d-(0[1-9]|1[0-2])$/, OB17_CID_ = /^[\w-]{1,40}$/, OB17_BACK_ = 12;
var OB17_OPT_ = null, OEXPIC_ADD_ = null; // officeExpPdf -> specExp_ (the month) · tests: function (db, name, mime, bytes) -> file id
function oB17Db_(db) { if (db && !db.w4dX_) db.w4dX_ = ['Expenses']; return db; }
function oB17See_(a) { return oIsDir_(a) || (a.AC || 0) >= 1; }
function oB17Can_(a) { return oIsDir_(a) || (a.AC || 0) >= 2; }
function oB17Head_(a) { return oIsDir_(a) || (a.AC || 0) >= 3; }
function oB17Ready_(db) { return db.hasTab('RecurExp') && OB17_COLS_.every(function (c) { return db.headers('Expenses').indexOf(c) >= 0; }); }
function oB17Setup_(env, db) { // first use: Expenses columns, RecurExp tab, REX series, Cash in the Expenses method dropdown (safe to repeat)
  OB17_COLS_.forEach(function (c) { if (db.ensureColumn('Expenses', c) && db.ss) { var s = db.sheet('Expenses'), j = db.headers('Expenses').indexOf(c) + 1; s.getRange(2, j, Math.max(s.getMaxRows() - 1, 1), 1).clearDataValidations(); } });
  if (!db.hasTab('RecurExp')) db.ensureTab('RecurExp', OB17_RH_); else OB17_RH_.forEach(function (c) { db.ensureColumn('RecurExp', c); });
  if (!find(db.rows('Sequences'), 'SeqKey', 'REX')) db.insert('Sequences', { SeqKey: 'REX', Prefix: 'REX-', Year: '', Pad: 3, LastNo: 0 });
  if (db.ss && typeof ensureAllowed_ === 'function') { try { ensureAllowed_(db, 'Expenses', 'Method', OAC_METHODS_); } catch (e) { /* no dropdown there */ } }
}
function oB17W_(token, can, fn) { return oStW_(token, can, function (env, db, L) { oB17Db_(db); if (!oB17Ready_(db)) { oB17Setup_(env, db); } return fn(env, db, L); }); }
function oB17St_(e) { var s = String(e.Status == null ? '' : e.Status).trim(); return s === 'Draft' || s === 'Cancelled' ? s : 'Confirmed'; }
function oB17Ev_(e) { return oQHash_(JSON.stringify(['ExpID', 'ExpDate', 'Category', 'JobNo', 'Payee', 'Amount', 'AmountOff', 'VAT', 'Method', 'RefNo', 'ReceiptPhoto', 'Status', 'CancelReason', 'Notes', 'Rev'].map(function (k) { var v = e[k]; return v instanceof Date ? v.getTime() : String(v == null ? '' : v); }))); }
function oB17RecEv_(r) { return oQHash_(JSON.stringify(OB17_RH_.slice(0, 11).map(function (k) { var v = r[k]; return v instanceof Date ? v.getTime() : String(v == null ? '' : v); }))); }
function oB17Mon_(day) { return String(day).slice(0, 7); }
function oB17MonAdd_(m, k) { var p = m.split('-').map(Number), t = p[0] * 12 + (p[1] - 1) + k; return Math.floor(t / 12) + '-' + ('0' + (t % 12 + 1)).slice(-2); }
function oB17MonDay_(m, day) { var p = m.split('-').map(Number), last = new Date(p[0], p[1], 0).getDate(); return m + '-' + ('0' + Math.min(day, last)).slice(-2); }
function oB17Pic_(v) { var s = oUncell_(v).trim(); return /^[\w-]{20,80}$/.test(s) ? s : ''; } // a Drive file id (a field-app photo is a path: not linked)
function oB17Out_(e, X) {
  var st = oB17St_(e), amt = r2(num(st === 'Confirmed' ? e.Amount : e.AmountOff)), vat = r2(num(e.VAT)), jn = oUncell_(e.JobNo), j = jn && X.jobs[jn], pic = oB17Pic_(e.ReceiptPhoto);
  return { id: String(e.ExpID), d: oDay_(e.ExpDate), cat: oUncell_(e.Category), payee: oUncell_(e.Payee), job: jn, cust: j ? X.cust(j) : '', amt: amt, vat: vat, tot: r2(amt + vat),
    method: oUncell_(e.Method), ref: oUncell_(e.RefNo), pic: pic, photo: !pic && !blank(e.ReceiptPhoto), notes: oUncell_(e.Notes), st: st, by: oUncell_(e.MadeBy || e.ApprovedBy),
    reason: oUncell_(e.CancelReason), rec: oUncell_(e.RecurID), mon: oUncell_(e.RecurMonth), ev: oB17Ev_(e) };
}
function oB17Exp_(db, id) { var e = typeof id === 'string' && OB17_ID_.test(id) ? find(db.rows('Expenses'), 'ExpID', id) : null; if (!e) oFail_('NOTFOUND'); return e; }
function oB17Rec_(db, id) { var r = typeof id === 'string' && OB17_RID_.test(id) && db.hasTab('RecurExp') ? find(db.rows('RecurExp'), 'RecID', id) : null; if (!r) oFail_('NOTFOUND'); return r; }
function oB17Job_(db, v) { // '' = Office; else a job that is not cancelled (a closed job still takes a late expense, like a bill)
  if (v == null || v === '') return '';
  var j = typeof v === 'string' && v.length <= 40 ? find(db.rows('Jobs'), 'JobNo', v) : null; if (!j || blank(j.JobNo) || String(j.Status) === 'Cancelled') oFail_('BADINPUT|job'); return String(j.JobNo);
}
function oB17Money_(x, env, needDate) { // {date?, amt total, vat part, method, ref} -> {date, ex, vat, method, ref}
  var o = {};
  if (needDate) { o.date = oCtDay_(x.date, env, 'date'); if (!o.date || oQDn_(o.date) > oQDn_(new Date(env.now()))) oFail_('BADINPUT|date'); }
  var tot = oQeNum_(x.amt, 0.01, OAC_MAX_, 2, 'amount'), vat = x.vat == null || x.vat === '' || x.vat === 0 ? 0 : oQeNum_(x.vat, 0.01, OAC_MAX_, 2, 'VAT');
  if (vat >= tot) oFail_('BADINPUT|VAT'); o.ex = r2(tot - vat); o.vat = vat;
  o.method = OAC_METHODS_.indexOf(x.method) >= 0 ? x.method : oFail_('BADINPUT|method');
  o.ref = oQeTxt_(x.ref, 40, 'reference no.', o.method === 'Cheque' || o.method === 'Pay order'); return o;
}
function oB17Cat_(v) { return IE_CATS_.indexOf(v) >= 0 ? v : oFail_('BADINPUT|category'); }
function oB17Due_(db, cur) { // [{rec, mon}] drafts not made yet (active templates, from their first month, at most 12 months back, up to this month)
  if (!db.hasTab('RecurExp')) return [];
  var have = oStMap_(), out = []; db.rows('Expenses').forEach(function (e) { if (!blank(e.RecurID)) have[String(e.RecurID) + '|' + oUncell_(e.RecurMonth)] = 1; });
  db.rows('RecurExp').forEach(function (r) { if (blank(r.RecID) || String(r.Active) === 'No') return; var f = oUncell_(r.FromMonth); if (!OB17_MON_.test(f)) f = cur;
    var lo = oB17MonAdd_(cur, 1 - OB17_BACK_); if (f < lo) f = lo; for (var m = f; m <= cur; m = oB17MonAdd_(m, 1)) if (!have[String(r.RecID) + '|' + m]) out.push({ rec: r, mon: m }); });
  return out;
}
function officeExpList(token) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oB17See_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oB17Db_(env.db()); if (!db) oFail_('BUSY');
  var X = oChCtx_(db), today = oDayOf_(env.now()), seen = oStMap_();
  var exps = db.rows('Expenses').filter(function (e) { var n = String(e.ExpID); if (!OB17_ID_.test(n) || seen[n]) return false; seen[n] = 1; return true; }).map(function (e) { return oB17Out_(e, X); });
  var recs = db.hasTab('RecurExp') ? db.rows('RecurExp').filter(function (r) { return !blank(r.RecID); }).map(function (r) { var ex = r2(num(r.Amount)), v = r2(num(r.VAT)), jn = oUncell_(r.JobNo);
    return { id: String(r.RecID), payee: oUncell_(r.Payee), cat: oUncell_(r.Category), amt: ex, vat: v, tot: r2(ex + v), method: oUncell_(r.Method), job: jn, cust: X.jobs[jn] ? X.cust(X.jobs[jn]) : '', day: num(r.Day) || 1,
      from: oUncell_(r.FromMonth), on: String(r.Active) !== 'No', notes: oUncell_(r.Notes), ev: oB17RecEv_(r) }; }) : [];
  var SN = oStMap_(); db.rows('Staff').forEach(function (s) { SN[String(s.StaffID)] = oUncell_(s.Name || s.StaffID); });
  var claims = db.hasTab('ExpenseClaims') ? db.rows('ExpenseClaims').filter(function (c) { return !blank(c.ClaimID); }).map(function (c) { var jn = oUncell_(c.JobNo);
    return { id: String(c.ClaimID), d: oDay_(c.ClaimDate), by: SN[String(c.StaffID)] || oUncell_(c.StaffID), job: jn, cust: X.jobs[jn] ? X.cust(X.jobs[jn]) : '', cat: oUncell_(c.Category), payee: oUncell_(c.Payee),
      amt: r2(num(c.Amount)), details: oUncell_(c.Details), photo: !blank(c.ReceiptPhoto), st: oUncell_(c.Status) || 'Submitted', exp: oUncell_(c.ExpID), note: oUncell_(c.OfficeNote) }; })
    .sort(function (x, y) { return x.st === 'Submitted' && y.st !== 'Submitted' ? -1 : y.st === 'Submitted' && x.st !== 'Submitted' ? 1 : x.d < y.d ? 1 : x.d > y.d ? -1 : 0; }).slice(0, 300) : [];
  var jobs = Object.keys(X.jobs).filter(function (n) { return String(X.jobs[n].Status) !== 'Cancelled'; }).sort().reverse().map(function (n) { var j = X.jobs[n]; return { no: n, cust: X.cust(j), st: String(j.Status || '') }; });
  return { can: { rec: oB17Can_(a), head: oB17Head_(a) }, today: today, exps: exps, recs: recs, claims: claims, jobs: jobs, cats: IE_CATS_.slice(), methods: OAC_METHODS_.slice(), due: oB17Due_(db, oB17Mon_(today)).length };
}
function officeExpSave(token, x) {
  officeGate_(token, null);
  return oB17W_(token, oB17Can_, function (env, db, L) {
    x = oAcObj_(x); if (typeof x.nonce !== 'string' || !OAC_NONCE_.test(x.nonce)) oFail_('BADINPUT|nonce');
    var w0 = db.rows('Expenses').filter(function (e) { return String(e.Nonce) === x.nonce; })[0]; if (w0) return { id: String(w0.ExpID), again: true }; // a retried save: that expense, never a second (nonce kept in the row)
    var m = oB17Money_(x, env, true), cat = oB17Cat_(x.cat), payee = oQeTxt_(x.payee, 80, 'payee', true), notes = oQeTxt_(x.notes, 200, 'note'), job = oB17Job_(db, x.job), pic = '';
    if (x.pic != null && x.pic !== '') { var i = typeof x.pic === 'string' && /^[\w-]{6,80}$/.test(x.pic) && env.get('OEXPIC:' + x.pic) ? oSgDrv_().info(x.pic) : null; if (!i || !/^image\/(png|jpeg)$/.test(i.mime)) oFail_('BADINPUT|photo'); pic = x.pic; }
    oQeRate_(env, L);
    var id = oChFree_(db, 'Expenses', 'ExpID', function () { return nextId(db, 'EXP'); });
    db.insert('Expenses', { ExpID: id, ExpDate: m.date, Category: cat, JobNo: job, Payee: oCell_(payee), Amount: m.ex, VAT: m.vat, Method: m.method, RefNo: oCell_(m.ref), ReceiptPhoto: pic, ApprovedBy: String(L.staff || ''),
      Notes: oCell_(notes), Status: 'Confirmed', MadeBy: oCell_(String(L.name || L.email)), Nonce: x.nonce });
    var w = oCtLog_(db, 'Expense recorded', id, cat + ' · ' + payee + ' · ' + (job || 'Office') + ' · ' + m.method + ' · Tk ' + r2(m.ex + m.vat) + (m.vat ? ' (VAT ' + m.vat + ')' : '')), o = { id: id }; if (w) o.warn = w; return o;
  });
}
function officeExpConfirm(token, id, ev, x) {
  officeGate_(token, null);
  return oB17W_(token, oB17Can_, function (env, db, L) {
    x = oAcObj_(x); var e = oB17Exp_(db, id); if (typeof ev !== 'number' || ev !== oB17Ev_(e)) oFail_('STALE');
    if (oB17St_(e) !== 'Draft') oFail_('EXPSTATE|' + oB17St_(e));
    var m = oB17Money_(x, env, true); oQeRate_(env, L);
    db.update('Expenses', e, { ExpDate: m.date, Amount: m.ex, AmountOff: '', VAT: m.vat, Method: m.method, RefNo: oCell_(m.ref), Status: 'Confirmed', ApprovedBy: String(L.staff || ''), MadeBy: oCell_(String(L.name || L.email)) });
    var w = oCtLog_(db, 'Expense confirmed', String(e.ExpID), oUncell_(e.RecurID) + ' ' + oUncell_(e.RecurMonth) + ' · Tk ' + r2(m.ex + m.vat)); return w ? { id: String(e.ExpID), warn: w } : { id: String(e.ExpID) };
  });
}
function officeExpCancel(token, id, ev, why) {
  officeGate_(token, null);
  return oB17W_(token, oB17Can_, function (env, db, L) {
    var e = oB17Exp_(db, id); if (typeof ev !== 'number' || ev !== oB17Ev_(e)) oFail_('STALE');
    var st = oB17St_(e); if (st === 'Cancelled') oFail_('EXPSTATE|Cancelled');
    if (st !== 'Draft' && !oB17Head_(oAcc_(L))) oFail_('NOACCESS'); // a confirmed expense: Accounts head / Director; a draft month: AC 2+ (skip)
    var r = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    db.update('Expenses', e, { AmountOff: r2(num(st === 'Draft' ? e.AmountOff : e.Amount)), Amount: '', Status: 'Cancelled', CancelReason: oCell_(r) }); // Amount blank: no sum counts it
    var w = oCtLog_(db, st === 'Draft' ? 'Recurring month skipped' : 'Expense cancelled', String(e.ExpID), r); return w ? { id: String(e.ExpID), warn: w } : { id: String(e.ExpID) };
  });
}
function officeExpPicPut(token, b64) {
  var L = officeGate_(token, null), env = oEnv_();
  if (!oB17Can_(oAcc_(L))) oFail_('NOACCESS');
  oSgSlow_(env, L.email);
  var bytes = oB64Dec_(b64);
  if (!bytes) oFail_(typeof b64 === 'string' && b64.length > Math.ceil(OSG_MAX_ / 3) * 4 + 4 ? 'BADIMG|size' : 'BADIMG|type');
  var im = oSgImg_(bytes);
  if (!oSgDrv_().decodes(bytes, im.mime)) oFail_('BADIMG|broken');
  var db = env.db(); if (!db) oFail_('BUSY');
  var name = 'Expense_receipt_' + env.now() + (im.mime === 'image/png' ? '.png' : '.jpg');
  var id = OEXPIC_ADD_ ? OEXPIC_ADD_(db, name, im.mime, bytes)
    : subFolder_(opsFolder_(db), 'Expense receipts').createFile(Utilities.newBlob(bytes.map(function (x) { return x << 24 >> 24; }), im.mime, name)).getId();
  env.put('OEXPIC:' + id, { by: L.email, at: env.now() });
  return { id: id };
}
function officeExpClaim(token, id, x) {
  officeGate_(token, null);
  return oB17W_(token, oB17Can_, function (env, db, L) {
    x = oAcObj_(x); var c = typeof id === 'string' && OB17_CID_.test(id) && db.hasTab('ExpenseClaims') ? find(db.rows('ExpenseClaims'), 'ClaimID', id) : null; if (!c) oFail_('NOTFOUND');
    var st = oUncell_(c.Status) || 'Submitted'; if (st !== 'Submitted') oFail_('CLAIMSTATE|' + st);
    if (x.ok !== true) { var note = oQeTxt_(x.note, 200, 'reason', true); oQeRate_(env, L); rejectClaim(db, id, oCell_(note)); return { id: id }; }
    var method = OAC_METHODS_.indexOf(x.method) >= 0 ? x.method : oFail_('BADINPUT|method'), ref = oQeTxt_(x.ref, 40, 'reference no.', method === 'Cheque' || method === 'Pay order');
    var date = x.date == null || x.date === '' ? '' : oCtDay_(x.date, env, 'date'); if (date && oQDn_(date) > oQDn_(new Date(env.now()))) oFail_('BADINPUT|date');
    var by = !blank(L.staff) && find(db.rows('Staff'), 'StaffID', String(L.staff)) ? String(L.staff) : '';
    oQeRate_(env, L); var r;
    try { r = approveClaim(db, id, { method: method, refNo: oCell_(ref), date: date || undefined, by: by || undefined }); }
    catch (e) { var msg = String(e && e.message || e); if (/only from Field or Admin/.test(msg)) oFail_('CLAIMROLE'); oFail_('CLAIMERR|' + msg.replace(/\|/g, ' ').slice(0, 160)); }
    var ex = find(db.rows('Expenses'), 'ExpID', r.ref); if (ex) db.update('Expenses', ex, { Status: 'Confirmed', VAT: 0, MadeBy: oCell_(String(L.name || L.email)), ApprovedBy: by || ex.ApprovedBy });
    return { id: id, exp: r.ref };
  });
}
function officeRecSave(token, x) {
  officeGate_(token, null);
  return oB17W_(token, oB17Can_, function (env, db, L) {
    x = oAcObj_(x); var r = null, cur = oB17Mon_(oDayOf_(env.now()));
    if (x.id != null && x.id !== '') { r = oB17Rec_(db, x.id); if (typeof x.ev !== 'number' || x.ev !== oB17RecEv_(r)) oFail_('STALE'); }
    else { if (typeof x.nonce !== 'string' || !OAC_NONCE_.test(x.nonce)) oFail_('BADINPUT|nonce'); var w0 = env.cget('OB17R:' + x.nonce), r0 = w0 ? find(db.rows('RecurExp'), 'RecID', w0) : null; if (r0) return { id: String(r0.RecID), ev: oB17RecEv_(r0), again: true }; }
    var m = oB17Money_(x, env, false), cat = oB17Cat_(x.cat), payee = oQeTxt_(x.payee, 80, 'payee', true), notes = oQeTxt_(x.notes, 200, 'note'), job = oB17Job_(db, x.job);
    var day = oQeNum_(x.day, 1, 31, 0, 'day of month'), on = x.on !== false;
    var from = x.from == null || x.from === '' ? (r ? oUncell_(r.FromMonth) : cur) : typeof x.from === 'string' && OB17_MON_.test(x.from) && x.from >= oB17MonAdd_(cur, 1 - OB17_BACK_) && x.from <= oB17MonAdd_(cur, 12) ? x.from : oFail_('BADINPUT|first month');
    if (r && on && String(r.Active) === 'No' && from < cur) from = cur; // on again: no drafts for the months it was off
    oQeRate_(env, L);
    var row = { Payee: oCell_(payee), Category: cat, Amount: m.ex, VAT: m.vat, Method: m.method, JobNo: job, Day: day, Notes: oCell_(notes), FromMonth: oCell_(from), Active: on ? 'Yes' : 'No', MadeBy: oCell_(String(L.name || L.email)), UpdatedAt: new Date(env.now()) }, id;
    if (r) { id = String(r.RecID); db.update('RecurExp', r, row); }
    else { id = oChFree_(db, 'RecurExp', 'RecID', function () { return nextId(db, 'REX'); }); env.cput('OB17R:' + x.nonce, id, 21600); row.RecID = id; db.insert('RecurExp', row); }
    var w = oCtLog_(db, r ? 'Recurring expense edited' : 'Recurring expense added', id, payee + ' · ' + cat + ' · Tk ' + r2(m.ex + m.vat) + ' · day ' + day + (on ? '' : ' · off')), o = { id: id, ev: oB17RecEv_(find(db.rows('RecurExp'), 'RecID', id)) }; if (w) o.warn = w; return o;
  });
}
function officeRecRun(token) {
  officeGate_(token, null);
  return oB17W_(token, oB17Can_, function (env, db, L) {
    var due = oB17Due_(db, oB17Mon_(oDayOf_(env.now()))); if (!due.length) return { made: [] };
    var ids = [], rows = due.map(function (d) { var r = d.rec, id = oChFree_(db, 'Expenses', 'ExpID', function () { var v; do { v = nextId(db, 'EXP'); } while (ids.indexOf(v) >= 0); return v; }); ids.push(id);
      return { ExpID: id, ExpDate: oDayCell_(oB17MonDay_(d.mon, num(r.Day) || 1)), Category: oUncell_(r.Category), JobNo: oUncell_(r.JobNo), Payee: oCell_(oUncell_(r.Payee)), Amount: '', AmountOff: r2(num(r.Amount)), VAT: r2(num(r.VAT)),
        Method: oUncell_(r.Method), RefNo: '', ReceiptPhoto: '', ApprovedBy: '', Notes: oCell_(oUncell_(r.Notes)), Status: 'Draft', MadeBy: 'Recurring ' + String(r.RecID), RecurID: String(r.RecID), RecurMonth: d.mon }; });
    db.insert('Expenses', rows); oCtLog_(db, 'Recurring drafts made', ids.join(' '), String(L.name || L.email));
    return { made: ids };
  });
}
function oB17MonName_(m) { var p = m.split('-'); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(p[1]) - 1] + ' ' + p[0]; }
function specExp_(db) {
  var o = OB17_OPT_ || {}, mon = o.month || oB17Mon_(oDayOf_(Date.now())), X = oChCtx_(db), N = function (x) { return Math.abs(x) < 0.005 ? '—' : tk(x); };
  var es = db.rows('Expenses').filter(function (e) { return OB17_ID_.test(String(e.ExpID)) && oB17St_(e) === 'Confirmed' && oDay_(e.ExpDate).slice(0, 7) === mon; }).map(function (e) { return oB17Out_(e, X); })
    .sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.id < b.id ? -1 : 1; });
  var C = oStMap_(), T = { n: 0, amt: 0, vat: 0, tot: 0, cash: 0 };
  es.forEach(function (e) { var c = C[e.cat] = C[e.cat] || { n: 0, amt: 0, vat: 0, tot: 0 }; c.n++; c.amt = r2(c.amt + e.amt); c.vat = r2(c.vat + e.vat); c.tot = r2(c.tot + e.tot); T.n++; T.amt = r2(T.amt + e.amt); T.vat = r2(T.vat + e.vat); T.tot = r2(T.tot + e.tot); if (e.method === 'Cash') T.cash = r2(T.cash + e.tot); });
  var b = [{ t: 'title', text: 'EXPENSES — ' + oB17MonName_(mon).toUpperCase(), sub: oUncell_(S(db, 'CompanyName', 'Core Access Engineering Ltd.')) + ' · ' + T.n + ' expense' + (T.n === 1 ? '' : 's') + ' · Taka' }];
  b.push({ t: 'h', text: 'By category' });
  var cr = IE_CATS_.concat(Object.keys(C).filter(function (k) { return IE_CATS_.indexOf(k) < 0; }).sort()).filter(function (k) { return C[k]; }).map(function (k, i) { var c = C[k]; return [String(i + 1), k, String(c.n), N(c.amt), N(c.vat), N(c.tot)]; });
  if (cr.length) cr.push(['', 'Total', String(T.n), N(T.amt), N(T.vat), N(T.tot)]);
  b.push(cr.length ? { t: 'grid', size: 8, cols: [{ h: 'No.', w: 26, al: 'C' }, { h: 'Category', w: 146 }, { h: 'Entries', w: 50, al: 'C' }, { h: 'Before VAT', w: 90, al: 'R' }, { h: 'VAT', w: 80, al: 'R' }, { h: 'Total', w: 90, al: 'R' }], rows: cr }
    : { t: 'p', text: 'No expenses in this month.', size: 9 });
  if (es.length) {
    var dr = [], day = '', dt = 0, flush = function () { if (day) dr.push(['', '', '', 'Day total ' + oQDayTxt_(day), '', '', N(dt)]); };
    es.forEach(function (e) { if (e.d !== day) { flush(); day = e.d; dt = 0; } dt = r2(dt + e.tot); dr.push([oQDayTxt_(e.d), e.id, e.cat, e.payee + (e.notes ? ' · ' + e.notes : ''), e.job ? e.job : 'Office', e.method + (e.vat ? ' · VAT ' + tk(e.vat) : ''), tk(e.tot)]); }); flush();
    b.push({ t: 'h', text: 'By day · ' + es.length });
    b.push({ t: 'grid', size: 7, pad: [3, 3, 3, 3], cols: [{ h: 'Date', w: 50, al: 'C' }, { h: 'No.', w: 46 }, { h: 'Category', w: 60 }, { h: 'Payee · what for', w: 126 }, { h: 'Job / Office', w: 70 }, { h: 'Method', w: 70 }, { h: 'Total', w: 60, al: 'R' }], rows: dr }); // B29: 482 pt = the A4 body
  }
  b.push({ t: 'p', text: 'Confirmed expenses only (recurring months not confirmed yet and cancelled ones are left out). Before VAT + VAT = total paid' + (T.cash ? '; paid in cash (petty cash) Tk ' + tk(T.cash) : '') + '.', size: 7.5, after: 4 });
  return { kind: 'Jobs', key: 'JobNo', id: '', folder: 'Expenses', file: 'CAE Expenses ' + mon, docTitle: 'Monthly expenses', docNo: 'EXP-' + mon, blocks: b };
}
if (typeof PDF_SPECS === 'object' && PDF_SPECS) PDF_SPECS.Exp = oSgWrap_('Exp', oCtlWrap_('Exp', specExp_));
function officeExpPdf(token, month) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oB17See_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oB17Db_(env.db()); if (!db) oFail_('BUSY');
  if (typeof month !== 'string' || !OB17_MON_.test(month)) oFail_('BADINPUT|month');
  var st = QF5_STUB_ || {}, prev = OQ_ACT_, k = OB17_OPT_, r; OB17_OPT_ = { month: month }; OQ_ACT_ = 'office:' + L.email;
  try { r = (st.make || makePdf)(db, 'Exp', '', { noLink: true }); } finally { OB17_OPT_ = k; OQ_ACT_ = prev; }
  return { url: String(r && r.url || ''), doc: String(r && r.doc || '') };
}
OFFICE_WEB_API_.push('officeExpList', 'officeExpSave', 'officeExpConfirm', 'officeExpCancel', 'officeExpPicPut', 'officeExpClaim', 'officeRecSave', 'officeRecRun', 'officeExpPdf');

// ----------------------------------------------------------------- Batch 18 (30 Nov): AC › VAT / no-VAT books
// Every money record is tagged VAT or No VAT (worked out, nothing written): invoices + debit / credit notes by their own VAT % (stamped from the quote's
// VAT mode, B4); a PI by its quote's VAT %; supplier bills and expenses by the input VAT on them (VAT > 0). Money received / paid is split by the documents
// it is allocated to (VAT part, No-VAT part, not allocated yet). One month (yyyy-mm, by document date):
//   Sales with VAT (output VAT, Mushak-6.3 no.) · Sales without VAT · Purchases + expenses with input VAT · without VAT · money in / out · VDS (Mushak-6.6).
//   Summary = output VAT (invoices + debit notes − credit notes) − input VAT (bills + expenses) − VDS credit (VDS on receipts of the month with the
//   Mushak-6.6 certificate received) = net VAT payable (negative = carried forward): the working sheet for the Mushak-9.1 return.
// Cancelled documents, recurring drafts and dishonoured / cancelled payments are left out. Read only (except the PDF). See: AC 1+ / Director (oArSee_).
// Receivables & job P/L (B11) take a filter vf = '' (all) | 'VAT' | 'NOVAT' (documents of that kind only; held money: on-account receipts whose
// allocations are all of that kind, advance on PIs of that kind).
// officeVatList(token, month) -> {today, month, sales, rcpts, buys, pays, sum};  officeVatPdf(token, month) -> {url, doc} (PDF › VAT books, "CAE VAT books <yyyy-mm>", VAT-<yyyy-mm>)
var OB18_OPT_ = null; // officeVatPdf -> specVat_ (the month)
function oB18Vf_(v) { if (v == null || v === '') return ''; if (v === 'VAT' || v === 'NOVAT') return v; return oFail_('BADINPUT|filter'); }
function oB18T_(pct) { return num(pct) > 0.000001 ? 'VAT' : 'NOVAT'; }
function oB18Tags_(db) { // 'INV|no' 'DN|no' 'CN|no' 'PI|no' 'Bill|id' -> 'VAT' | 'NOVAT'
  var m = oStMap_(), q = oStMap_();
  db.rows('Invoices').forEach(function (i) { if (!blank(i.InvNo)) m['INV|' + i.InvNo] = oB18T_(i.VATPct); });
  oB11Notes_(db).forEach(function (n) { m[String(n.Kind) + '|' + n.NoteNo] = oB18T_(n.VATPct); });
  db.rows('Quotes').forEach(function (x) { if (!blank(x.QuoteNo)) q[String(x.QuoteNo)] = oB18T_(x.VATPct); });
  db.rows('Proformas').forEach(function (p) { if (!blank(p.PINo)) m['PI|' + p.PINo] = q[String(p.QuoteNo)] || 'NOVAT'; });
  db.rows('Bills').forEach(function (b) { if (!blank(b.BillID)) m['Bill|' + b.BillID] = num(b.VAT) > 0.005 ? 'VAT' : 'NOVAT'; });
  return m;
}
function oB18RcTag_(m, T) { // a payment's allocations -> 'VAT' | 'NOVAT' | 'Both' | '' (never allocated)
  var s = oStMap_(); Object.keys(m || {}).forEach(function (k) { if (m[k].p > 0.005) s[T[k] || 'NOVAT'] = 1; });
  return s.VAT && s.NOVAT ? 'Both' : s.VAT ? 'VAT' : s.NOVAT ? 'NOVAT' : '';
}
function oB18Split_(m, T) { var o = { vat: 0, nov: 0 }; Object.keys(m || {}).forEach(function (k) { var v = m[k].n; if (Math.abs(v) < 0.005) return; if ((T[k] || 'NOVAT') === 'VAT') o.vat = r2(o.vat + v); else o.nov = r2(o.nov + v); }); return o; }
function oB18Book_(db, mon) {
  var X = oChCtx_(db), SU = oArSubs_(db), NET = oArNet_(db), T = oB18Tags_(db), AL = oArRcAl_(db), seen = oStMap_(), inM = function (d) { return String(d).slice(0, 7) === mon; };
  var sales = [], rcpts = [], buys = [], pays = [];
  db.rows('Invoices').forEach(function (i) { var n = String(i.InvNo); if (!OAR_INV_.test(n) || seen[n]) return; seen[n] = 1; var v = oArInvOut_(db, i, SU, NET, X); if (v.st === 'Cancelled' || !inM(v.d)) return;
    sales.push({ k: 'INV', no: n, d: v.d, cust: oUncell_((X.cus[v.cust] || {}).Name || v.cust), job: v.job, ex: r2(v.tot - v.vat), vat: v.vat, tot: v.tot, pct: v.vatPct, incl: v.incl, m63: v.m63, tag: T['INV|' + n], st: v.st }); });
  oB11Notes_(db).forEach(function (n) { var k = String(n.Kind) + '|' + n.NoteNo, d = oDay_(n.NoteDate); if (seen[k] || String(n.Status) === 'Cancelled' || !inM(d)) return; seen[k] = 1;
    var s = String(n.Kind) === 'CN' ? -1 : 1, ex = r2(num(n.Amount)), vat = r2(ex * num(n.VATPct));
    sales.push({ k: String(n.Kind), no: String(n.NoteNo), d: d, cust: oUncell_((X.cus[String(n.CustID)] || {}).Name || n.CustID), job: oUncell_(n.JobNo), ex: s * ex, vat: s * vat, tot: s * r2(ex + vat), pct: r2(num(n.VATPct) * 100), incl: false, m63: oUncell_(n.InvNo), tag: T[k], st: String(n.Status || '') }); });
  db.rows('Payments').forEach(function (p) { var n = String(p.PayID), d = oDay_(p.PayDate), cu = String(p.Direction) === 'In' && String(p.PartyType) === 'Customer' && OAR_MR_.test(n), su = String(p.Direction) === 'Out' && String(p.PartyType) === 'Supplier' && OAC_PV_.test(n);
    if (!(cu || su) || seen['P|' + n] || !inM(d) || payVoid_(String(p.ChequeStatus))) return; seen['P|' + n] = 1;
    var sp = oB18Split_(AL[n], T), amt = r2(num(p.Amount)), vds = cu ? r2(num(p.VDSDeducted)) : 0, un = r2(amt + vds - sp.vat - sp.nov); if (un < 0.005) un = 0;
    var o = { no: n, d: d, method: String(p.Method || ''), ref: oUncell_(p.RefNo), amt: amt, vat: sp.vat, nov: sp.nov, un: un, tag: oB18RcTag_(AL[n], T) };
    if (cu) { o.cust = oUncell_((X.cus[String(p.PartyID)] || {}).Name || p.PartyID); o.vds = vds; o.m66 = String(p.Mushak66Received) === 'Yes'; rcpts.push(o); }
    else { o.party = oUncell_((X.sups[String(p.PartyID)] || {}).Name || p.PartyID); pays.push(o); } });
  db.rows('Bills').forEach(function (b) { var id = String(b.BillID), d = oDay_(b.BillDate); if (blank(b.BillID) || seen['B|' + id] || String(b.Status) === 'Cancelled' || !inM(d)) return; seen['B|' + id] = 1;
    var ex = r2(num(b.Amount)), vat = r2(num(b.VAT)); buys.push({ k: 'Bill', no: id, d: d, party: oUncell_((X.sups[String(b.SupID)] || {}).Name || b.SupID), ref: oUncell_(b.SupplierInvNo), job: oUncell_(b.JobNo), ex: ex, vat: vat, tot: r2(ex + vat), tag: vat > 0.005 ? 'VAT' : 'NOVAT' }); });
  if (db.hasTab('Expenses')) db.rows('Expenses').forEach(function (e) { var id = String(e.ExpID), d = oDay_(e.ExpDate); if (blank(e.ExpID) || seen['E|' + id] || oB17St_(e) !== 'Confirmed' || !inM(d)) return; seen['E|' + id] = 1;
    var ex = r2(num(e.Amount)), vat = r2(num(e.VAT)); buys.push({ k: 'Exp', no: id, d: d, party: oUncell_(e.Payee), ref: oUncell_(e.Category), job: oUncell_(e.JobNo), ex: ex, vat: vat, tot: r2(ex + vat), tag: vat > 0.005 ? 'VAT' : 'NOVAT' }); });
  var by = function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.no < b.no ? -1 : a.no > b.no ? 1 : 0; }; [sales, rcpts, buys, pays].forEach(function (a) { a.sort(by); });
  var S0 = { sv: 0, so: 0, sn: 0, pv: 0, pi: 0, pn: 0, vds: 0, vdsWait: 0, rv: 0, rn: 0, ru: 0, yv: 0, yn: 0, yu: 0, m63: 0 }, add = function (k, v) { S0[k] = r2(S0[k] + v); };
  sales.forEach(function (x) { if (x.tag === 'VAT') { add('sv', x.ex); add('so', x.vat); if (x.k === 'INV' && !x.m63) S0.m63++; } else add('sn', x.ex); });
  buys.forEach(function (x) { if (x.tag === 'VAT') { add('pv', x.ex); add('pi', x.vat); } else add('pn', x.ex); });
  rcpts.forEach(function (x) { add('rv', x.vat); add('rn', x.nov); add('ru', x.un); if (x.vds > 0.005) add(x.m66 ? 'vds' : 'vdsWait', x.vds); });
  pays.forEach(function (x) { add('yv', x.vat); add('yn', x.nov); add('yu', x.un); });
  S0.net = r2(S0.so - S0.pi - S0.vds);
  return { sales: sales, rcpts: rcpts, buys: buys, pays: pays, sum: S0 };
}
function officeVatList(token, month) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oArSee_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oB11Db_(env.db()); if (!db) oFail_('BUSY');
  var today = oDayOf_(env.now()), mon = month == null || month === '' ? oB17Mon_(today) : month; if (typeof mon !== 'string' || !OB17_MON_.test(mon)) oFail_('BADINPUT|month');
  var B = oB18Book_(db, mon); return { today: today, month: mon, sales: B.sales, rcpts: B.rcpts, buys: B.buys, pays: B.pays, sum: B.sum };
}
function specVat_(db) {
  var o = OB18_OPT_ || {}, mon = o.month || oB17Mon_(oDayOf_(Date.now())), B = oB18Book_(db, mon), U = B.sum, N = function (x) { return Math.abs(x) < 0.005 ? '—' : tk(x); }, D = function (d) { return oQDayTxt_(d); };
  var KN = { INV: 'Invoice', DN: 'Debit note', CN: 'Credit note', Bill: 'Bill', Exp: 'Expense' };
  var b = [{ t: 'title', text: 'VAT BOOKS — ' + oB17MonName_(mon).toUpperCase(), sub: oUncell_(S(db, 'CompanyName', 'Core Access Engineering Ltd.')) + (blank(S(db, 'BIN', '')) ? '' : ' · BIN ' + oUncell_(S(db, 'BIN', ''))) + ' · Taka' }];
  b.push({ t: 'h', text: 'Summary · working sheet for the Mushak-9.1 return' });
  b.push({ t: 'grid', size: 8, cols: [{ h: 'Line', w: 300 }, { h: 'Value (excl. VAT)', w: 100, al: 'R' }, { h: 'VAT', w: 90, al: 'R' }], rows: [
    ['Sales with VAT (invoices + debit notes − credit notes)', N(U.sv), N(U.so)], ['Sales without VAT', N(U.sn), '—'],
    ['Purchases + expenses with input VAT', N(U.pv), N(U.pi)], ['Purchases + expenses without VAT', N(U.pn), '—'],
    ['VDS credit (Mushak-6.6 received)', '', N(U.vds)], ['Net VAT payable = output − input − VDS' + (U.net < 0 ? ' (negative: carried forward)' : ''), '', N(U.net)]] });
  var sec = function (title, rows, cols) { b.push({ t: 'h', text: title + ' · ' + rows.length }); b.push(rows.length ? { t: 'grid', size: 7.5, cols: cols, rows: rows } : { t: 'p', text: 'None in this month.', size: 8.5 }); };
  var sv = B.sales.filter(function (x) { return x.tag === 'VAT'; }), sn = B.sales.filter(function (x) { return x.tag !== 'VAT'; }), pv = B.buys.filter(function (x) { return x.tag === 'VAT'; }), pn = B.buys.filter(function (x) { return x.tag !== 'VAT'; });
  var tot = function (a, k) { return a.reduce(function (s, x) { return r2(s + x[k]); }, 0); };
  var rS = function (a, vat) { var r = a.map(function (x) { return [D(x.d), KN[x.k] + ' ' + x.no, x.cust].concat(vat ? [x.k === 'INV' ? (x.m63 || '—') : (x.m63 ? 'on ' + x.m63 : '—'), N(x.ex), N(x.vat), N(x.tot)] : [x.job || '—', N(x.ex)]); });
    if (r.length) r.push(vat ? ['', 'Total', '', '', N(tot(a, 'ex')), N(tot(a, 'vat')), N(tot(a, 'tot'))] : ['', 'Total', '', '', N(tot(a, 'ex'))]); return r; };
  sec('Sales with VAT (output VAT)', rS(sv, true), [{ h: 'Date', w: 44, al: 'C' }, { h: 'Document', w: 122 }, { h: 'Customer', w: 100 }, { h: 'Mushak-6.3', w: 64 }, { h: 'Value', w: 56, al: 'R' }, { h: 'VAT', w: 50, al: 'R' }, { h: 'Total', w: 56, al: 'R' }]);
  sec('Sales without VAT', rS(sn, false), [{ h: 'Date', w: 44, al: 'C' }, { h: 'Document', w: 132 }, { h: 'Customer', w: 140 }, { h: 'Job', w: 96 }, { h: 'Value', w: 80, al: 'R' }]);
  var rP = function (a, vat) { var r = a.map(function (x) { return [D(x.d), KN[x.k] + ' ' + x.no, x.party, x.ref || '—'].concat(vat ? [N(x.ex), N(x.vat), N(x.tot)] : [N(x.ex)]); });
    if (r.length) r.push(vat ? ['', 'Total', '', '', N(tot(a, 'ex')), N(tot(a, 'vat')), N(tot(a, 'tot'))] : ['', 'Total', '', '', N(tot(a, 'ex'))]); return r; };
  sec('Purchases + expenses with input VAT', rP(pv, true), [{ h: 'Date', w: 44, al: 'C' }, { h: 'Record', w: 100 }, { h: 'Supplier / payee', w: 120 }, { h: 'Their inv. / category', w: 72 }, { h: 'Value', w: 56, al: 'R' }, { h: 'VAT', w: 50, al: 'R' }, { h: 'Total', w: 50, al: 'R' }]);
  sec('Purchases + expenses without VAT', rP(pn, false), [{ h: 'Date', w: 44, al: 'C' }, { h: 'Record', w: 110 }, { h: 'Supplier / payee', w: 150 }, { h: 'Their inv. / category', w: 108 }, { h: 'Value', w: 80, al: 'R' }]);
  var rM = function (a, vds) { return a.map(function (x) { return [D(x.d), x.no, vds ? x.cust : x.party, x.method, N(x.vat), N(x.nov), N(x.un)].concat(vds ? [x.vds > 0.005 ? tk(x.vds) + (x.m66 ? ' ✓' : ' (6.6 due)') : '—'] : []); }); };
  sec('Money received (split by the documents it pays)', rM(B.rcpts, true), [{ h: 'Date', w: 44, al: 'C' }, { h: 'Receipt', w: 90 }, { h: 'Customer', w: 96 }, { h: 'Method', w: 56 }, { h: 'VAT part', w: 50, al: 'R' }, { h: 'No-VAT part', w: 50, al: 'R' }, { h: 'Not alloc.', w: 46, al: 'R' }, { h: 'VDS', w: 56, al: 'R' }]);
  sec('Money paid to suppliers (split by the bills it pays)', rM(B.pays, false), [{ h: 'Date', w: 44, al: 'C' }, { h: 'Payment', w: 96 }, { h: 'Supplier', w: 130 }, { h: 'Method', w: 66 }, { h: 'VAT part', w: 56, al: 'R' }, { h: 'No-VAT part', w: 56, al: 'R' }, { h: 'Not alloc.', w: 50, al: 'R' }]);
  b.push({ t: 'p', text: 'VAT / No VAT: invoices and notes by their own VAT % (from the quote), bills and expenses by the input VAT on them. Cancelled documents, recurring drafts and dishonoured / cancelled payments are left out.' + (U.vdsWait > 0.005 ? ' VDS Tk ' + tk(U.vdsWait) + ' deducted this month is not credited until its Mushak-6.6 arrives.' : '') + ' Check against the VAT returns before filing.', size: 7.5, after: 4 });
  return { kind: 'Jobs', key: 'JobNo', id: '', folder: 'VAT books', file: 'CAE VAT books ' + mon, docTitle: 'VAT books', docNo: 'VAT-' + mon, blocks: b };
}
if (typeof PDF_SPECS === 'object' && PDF_SPECS) PDF_SPECS.Vat = oSgWrap_('Vat', oCtlWrap_('Vat', specVat_));
function officeVatPdf(token, month) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oArSee_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oB11Db_(env.db()); if (!db) oFail_('BUSY');
  if (typeof month !== 'string' || !OB17_MON_.test(month)) oFail_('BADINPUT|month');
  var st = QF5_STUB_ || {}, prev = OQ_ACT_, k = OB18_OPT_, r; OB18_OPT_ = { month: month }; OQ_ACT_ = 'office:' + L.email;
  try { r = (st.make || makePdf)(db, 'Vat', '', { noLink: true }); } finally { OB18_OPT_ = k; OQ_ACT_ = prev; }
  return { url: String(r && r.url || ''), doc: String(r && r.doc || '') };
}
OFFICE_WEB_API_.push('officeVatList', 'officeVatPdf');

// ----------------------------------------------------------------- Batch 19 (30 Nov): AC › Fixed assets & depreciation
// Register (tab Assets): code by class FA-<class>-0001 (series FA<class>), name, serial, purchase date, cost, residual value, depreciation already charged
// before this system (opening), supplier bill link (optional; that bill is then a capital purchase, left out of the company P/L costs), location, job,
// scaffold item + qty (class SCF: rental stock is depreciated too — user 30 Nov), notes. Status Active / Disposed / Cancelled (entered by mistake).
// Rates per class in HR › Settings › Depreciation (Dep<class>Method = Straight-line | Reducing balance, Dep<class>Rate = % a year): none guessed — a run
// is refused while a class that needs one has none (NORATE). Monthly charge: straight-line (cost − residual) × rate / 12; reducing balance book value ×
// rate / 12; never below the residual value. From the purchase month; not in the month of a disposal or after it.
// Monthly run (tabs DepRuns + DepLines): one per month, in order (the first any month up to now, then the month after the last one), refused twice;
// a line counts only while its run is Posted. Undo = the latest run only (AC 3 / Director, reason). Disposal (Sold / Scrapped / Written off): book value
// at the date, gain / loss = proceeds − book value; refused in a month that already has a run (undo it first). Undo a disposal likewise.
// Company P/L by month = job P/L (invoices + debit − credit notes, ex VAT, − bills and expenses on jobs) − office costs (bills without a job, office
// expenses) − depreciation + gain / loss on disposals. Capital bills (linked to an asset) are left out of costs (shown apart).
// Rights: see AC 1+ / Director; add / edit / run: AC 2+; undo a run, dispose, undo a disposal, cancel an asset: AC 3 / Director.
// officeFaList(token) -> {can, today, cls, assets, runs, next, bills, jobs, items} · officeFaGet(token, id) -> {a, lines}
// officeFaSave(token, x) x = {id + ev | nonce, cls, name, serial, date, cost, salvage, open, bill, loc, job, item, qty, notes} -> {id}
// officeFaCancel(token, id, ev, why) · officeFaRun(token, month, go) -> {mon, lines, tot, missing, id?} · officeFaUndo(token, runId, why)
// officeFaDispose(token, id, ev, x) x = {date, kind, amt, method, ref, to, why} -> {id, nbv, gain} · officeFaUndispose(token, id, ev, why)
// officeFaPl(token, month) -> {to, rows (12 months), jobs, cap} · officeFaPdf(token) (PDF › Fixed assets, "CAE Fixed assets <date>", FA-<date>)
// Codes: NOACCESS, BUSY, SLOW, BADINPUT|field, NOTFOUND, STALE, FASTATE|status, DEPLOCK, NORATE|classes, DEPDONE|month, DEPORDER|month, DEPLAST, DEPRUN|month.
var OB19_CL_ = [['MCH', 'Machinery & equipment'], ['VEH', 'Vehicles'], ['TLS', 'Tools'], ['IT', 'Computers & IT'], ['FUR', 'Furniture & fittings'], ['SCF', 'Scaffold (rental stock)']];
var OB19_AH_ = ['AssetID', 'Class', 'Name', 'Serial', 'PurchDate', 'Cost', 'Salvage', 'OpenDep', 'BillID', 'Location', 'JobNo', 'ItemCode', 'Qty', 'Notes', 'Status',
  'DispDate', 'DispKind', 'DispAmount', 'DispMethod', 'DispRef', 'DispTo', 'DispReason', 'DispNBV', 'DispGain', 'CancelReason', 'MadeBy', 'Nonce', 'UpdatedAt'];
var OB19_RH_ = ['RunID', 'Month', 'Total', 'Assets', 'Status', 'MadeBy', 'MadeAt', 'UndoneBy', 'UndoReason'], OB19_LH_ = ['RunID', 'Month', 'AssetID', 'Amount', 'NBVOpen', 'NBVClose', 'Months'];
var OB19_ID_ = /^FA-(MCH|VEH|TLS|IT|FUR|SCF)-\d{4,6}$/, OB19_RID_ = /^DEP-20\d\d-(0[1-9]|1[0-2])-\d{1,3}$/, OB19_KIND_ = ['Sold', 'Scrapped', 'Written off'], OB19_M_ = ['Straight-line', 'Reducing balance'];
var OB19_OPT_ = null; // officeFaPdf -> specFa_ (the day)
OB19_CL_.forEach(function (c) { // HR › Settings › Depreciation (B15 form): method + rate per class, blank until the user types them
  OB15_F_.push(['Dep' + c[0] + 'Method', 'dep', c[1] + ' — method', 'l', OB19_M_], ['Dep' + c[0] + 'Rate', 'dep', c[1] + ' — rate % a year', 'p', 0, 100, c[0] === 'SCF' ? 'Scaffold rental stock (ringlock, frames, tubes, boards).' : '']);
  OB15_SEQ_['FA' + c[0]] = 'Fixed assets — ' + c[1].toLowerCase();
});
function oB19Db_(db) { if (db && !db.w4dX_) db.w4dX_ = OB11_TABS_.concat(['Assets', 'DepRuns', 'DepLines'].filter(function (t) { return db.hasTab(t); })); return db; }
function oB19See_(a) { return oIsDir_(a) || (a.AC || 0) >= 1; }
function oB19Can_(a) { return oIsDir_(a) || (a.AC || 0) >= 2; }
function oB19Head_(a) { return oIsDir_(a) || (a.AC || 0) >= 3; }
function oB19Ready_(db) { return db.hasTab('Assets') && db.hasTab('DepRuns') && db.hasTab('DepLines'); }
function oB19Setup_(env, db) { // first write: the three tabs + the FA series (safe to repeat)
  [['Assets', OB19_AH_], ['DepRuns', OB19_RH_], ['DepLines', OB19_LH_]].forEach(function (t) { if (!db.hasTab(t[0])) db.ensureTab(t[0], t[1]); else t[1].forEach(function (c) { db.ensureColumn(t[0], c); }); });
  OB19_CL_.forEach(function (c) { if (!find(db.rows('Sequences'), 'SeqKey', 'FA' + c[0])) db.insert('Sequences', { SeqKey: 'FA' + c[0], Prefix: 'FA-' + c[0] + '-', Year: '', Pad: 4, LastNo: 0 }); });
}
function oB19W_(token, can, fn) { return oStW_(token, can, function (env, db, L) { oB19Db_(db); if (!oB19Ready_(db)) oB19Setup_(env, db); return fn(env, db, L); }); }
function oB19Rows_(db, t) { return db.hasTab(t) ? db.rows(t) : []; }
function oB19ClT_(k) { var c = OB19_CL_.filter(function (x) { return x[0] === k; })[0]; return c ? c[1] : k; }
function oB19Rate_(db, k) { var m = oUncell_(S(db, 'Dep' + k + 'Method', '')).trim(), r = S(db, 'Dep' + k + 'Rate', ''), n = blank(r) || !isFinite(num(r)) ? null : num(r);
  return { m: OB19_M_.indexOf(m) >= 0 ? m : '', r: n != null && n >= 0 && n <= 1 ? n : null }; }
function oB19St_(a) { var s = String(a.Status == null ? '' : a.Status).trim(); return s === 'Disposed' || s === 'Cancelled' ? s : 'Active'; }
function oB19Mon_(d) { return String(d).slice(0, 7); }
function oB19MV_(v) { // B29: a DepRuns / DepLines month cell -> yyyy-mm (written as text; older rows the sheet turned into a date)
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : v.getFullYear() + '-' + pad(v.getMonth() + 1, 2); // sheet + script both on Dhaka time
  return oUncell_(v).replace(/^'/, '').trim().slice(0, 7);
}
function oB19Runs_(db) { // posted runs: RunID -> run, + the latest posted month
  var P = oStMap_(), last = '', first = ''; oB19Rows_(db, 'DepRuns').forEach(function (r) { if (String(r.Status) !== 'Posted' || !OB19_RID_.test(String(r.RunID))) return; P[String(r.RunID)] = r; var m = oB19MV_(r.Month); if (m > last) last = m; if (!first || m < first) first = m; });
  return { P: P, last: last, first: first };
}
function oB19Acc_(db, R) { // AssetID -> {dep, lines: [{run, mon, amt, open, close}]} from posted runs only
  var A = oStMap_(); oB19Rows_(db, 'DepLines').forEach(function (l) { if (!R.P[String(l.RunID)]) return; var id = String(l.AssetID), o = A[id] = A[id] || { dep: 0, n: 0, lines: [] }, a = r2(num(l.Amount)), k = Math.max(1, Math.round(num(l.Months)) || 1);
    o.dep = r2(o.dep + a); o.n += k; o.lines.push({ run: String(l.RunID), mon: oB19MV_(l.Month), amt: a, open: r2(num(l.NBVOpen)), close: r2(num(l.NBVClose)), n: k }); });
  return A;
}
function oB19Ev_(a) { return oQHash_(JSON.stringify(OB19_AH_.slice(0, 25).map(function (k) { var v = a[k]; return v instanceof Date ? v.getTime() : String(v == null ? '' : v); }))); }
function oB19Out_(a, A, X, BL) {
  var id = String(a.AssetID), c = oUncell_(a.Class), ac = A[id] || { dep: 0, lines: [] }, cost = r2(num(a.Cost)), op = r2(num(a.OpenDep)), st = oB19St_(a), jn = oUncell_(a.JobNo), b = oUncell_(a.BillID), bl = b && BL[b];
  var o = { id: id, cls: c, clsT: oB19ClT_(c), name: oUncell_(a.Name), serial: oUncell_(a.Serial), d: oDay_(a.PurchDate), cost: cost, salvage: r2(num(a.Salvage)), open: op, dep: ac.dep, acc: r2(op + ac.dep),
    nbv: r2(cost - op - ac.dep), bill: b, sup: bl ? oUncell_((X.sups[String(bl.SupID)] || {}).Name || bl.SupID) : '', loc: oUncell_(a.Location), job: jn, cust: jn && X.jobs[jn] ? X.cust(X.jobs[jn]) : '',
    item: oUncell_(a.ItemCode), qty: num(a.Qty) || 0, notes: oUncell_(a.Notes), st: st, reason: oUncell_(a.CancelReason), by: oUncell_(a.MadeBy), locked: ac.lines.length > 0, last: ac.lines.reduce(function (m, l) { return l.mon > m ? l.mon : m; }, ''), ev: oB19Ev_(a) };
  if (st === 'Disposed') o.disp = { d: oDay_(a.DispDate), kind: oUncell_(a.DispKind), amt: r2(num(a.DispAmount)), method: oUncell_(a.DispMethod), ref: oUncell_(a.DispRef), to: oUncell_(a.DispTo), why: oUncell_(a.DispReason), nbv: r2(num(a.DispNBV)), gain: r2(num(a.DispGain)) };
  return o;
}
function oB19Bills_(db) { var m = oStMap_(); db.rows('Bills').forEach(function (b) { if (!blank(b.BillID)) m[String(b.BillID)] = b; }); return m; }
function oB19Asset_(db, id) { var a = typeof id === 'string' && OB19_ID_.test(id) ? find(oB19Rows_(db, 'Assets'), 'AssetID', id) : null; if (!a) oFail_('NOTFOUND'); return a; }
function oB19Day_(v, env, what) { // yyyy-mm-dd from 1980 up to today (an old asset may be older than 2020)
  var ok = typeof v === 'string' && oDayOk_(v), d = ok ? oQDn_(oDayCell_(v)) : null;
  if (d == null || d < oQDn_(new Date(1980, 0, 1)) || d > oQDn_(new Date(env.now()))) oFail_('BADINPUT|' + what); return v;
}
function oB19Cap_(db) { var m = oStMap_(); oB19Rows_(db, 'Assets').forEach(function (a) { if (!blank(a.BillID) && oB19St_(a) !== 'Cancelled') m[String(a.BillID)] = 1; }); return m; } // capital bills
function oB19Mons_(a, b) { var p = a.split('-').map(Number), q = b.split('-').map(Number); return (q[0] - p[0]) * 12 + q[1] - p[1] + 1; } // months a..b inclusive
function oB19Calc_(db, mon) { // the run for one month (nothing written) -> {lines, tot, missing}. Catch-up: months due since max(purchase, first run) − months already charged
  // (an asset added after its months were run gets them in the next run; a line keeps how many months it covers).
  var R = oB19Runs_(db), A = oB19Acc_(db, R), lines = [], miss = [], tot = 0;
  oB19Rows_(db, 'Assets').forEach(function (a) { var id = String(a.AssetID), st = oB19St_(a); if (!OB19_ID_.test(id) || st === 'Cancelled') return;
    var pm = oB19Mon_(oDay_(a.PurchDate)); if (!pm || pm > mon) return; if (st === 'Disposed' && oB19Mon_(oDay_(a.DispDate)) <= mon) return;
    var cost = r2(num(a.Cost)), sal = r2(num(a.Salvage)), nbv = r2(cost - num(a.OpenDep) - (A[id] ? A[id].dep : 0)), room = r2(nbv - sal); if (room < 0.005) return;
    var k = oB19Mons_(pm > (R.first || mon) ? pm : (R.first || mon), mon) - (A[id] ? A[id].n : 0); if (k < 1) return;
    var c = oUncell_(a.Class), rt = oB19Rate_(db, c); if (!rt.m || rt.r == null) { if (miss.indexOf(c) < 0) miss.push(c); return; }
    var amt = 0, v = nbv; for (var i = 0; i < k && v - sal > 0.004; i++) { var x = Math.min(r2((rt.m === 'Straight-line' ? cost - sal : v) * rt.r / 12), r2(v - sal)); amt = r2(amt + x); v = r2(v - x); }
    if (amt < 0.005) return;
    lines.push({ id: id, name: oUncell_(a.Name), cls: c, m: rt.m, rate: Math.round(rt.r * 1e6) / 1e4, amt: amt, open: nbv, close: r2(nbv - amt), n: k }); tot = r2(tot + amt); });
  lines.sort(function (x, y) { return x.id < y.id ? -1 : 1; });
  return { lines: lines, tot: tot, missing: miss.map(oB19ClT_), last: R.last };
}
function oB19Next_(last, cur) { return last ? (oB17MonAdd_(last, 1) <= cur ? oB17MonAdd_(last, 1) : '') : cur; }
function officeFaList(token) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oB19See_(a)) oFail_('NOACCESS');
  var env = oEnv_(), db = oB19Db_(env.db()); if (!db) oFail_('BUSY');
  var X = oChCtx_(db), today = oDayOf_(env.now()), R = oB19Runs_(db), A = oB19Acc_(db, R), BL = oB19Bills_(db), seen = oStMap_();
  var assets = oB19Rows_(db, 'Assets').filter(function (x) { var n = String(x.AssetID); if (!OB19_ID_.test(n) || seen[n]) return false; seen[n] = 1; return true; }).map(function (x) { return oB19Out_(x, A, X, BL); });
  var runs = oB19Rows_(db, 'DepRuns').filter(function (r) { return OB19_RID_.test(String(r.RunID)); }).map(function (r) { return { id: String(r.RunID), mon: oB19MV_(r.Month), tot: r2(num(r.Total)), n: num(r.Assets), st: String(r.Status || ''),
    by: oUncell_(r.MadeBy), at: oDay_(r.MadeAt), undoBy: oUncell_(r.UndoneBy), why: oUncell_(r.UndoReason) }; }).sort(function (x, y) { return x.id < y.id ? 1 : -1; });
  var cls = OB19_CL_.map(function (c) { var rt = oB19Rate_(db, c[0]); return { k: c[0], t: c[1], m: rt.m, rate: rt.r == null ? null : Math.round(rt.r * 1e6) / 1e4 }; });
  var can = oB19Can_(a), o = { can: { add: can, head: oB19Head_(a) }, today: today, cls: cls, assets: assets, runs: runs, next: oB19Next_(R.last, oB17Mon_(today)), last: R.last };
  if (can) {
    o.bills = Object.keys(BL).map(function (k) { return BL[k]; }).filter(function (b) { return String(b.Status) !== 'Cancelled'; }).map(function (b) { return { id: String(b.BillID), d: oDay_(b.BillDate), sup: oUncell_((X.sups[String(b.SupID)] || {}).Name || b.SupID), inv: oUncell_(b.SupplierInvNo), ex: r2(num(b.Amount)), job: oUncell_(b.JobNo) }; })
      .sort(function (x, y) { return x.d < y.d ? 1 : x.d > y.d ? -1 : x.id < y.id ? 1 : -1; }).slice(0, 300);
    o.jobs = Object.keys(X.jobs).filter(function (n) { return String(X.jobs[n].Status) !== 'Cancelled'; }).sort().reverse().map(function (n) { return { no: n, cust: X.cust(X.jobs[n]) }; });
    o.items = db.rows('Items').filter(function (i) { return !blank(i.ItemCode) && oStSt_(i) === 'Active'; }).map(function (i) { return { code: String(i.ItemCode), name: oUncell_(i.Name || i.Description || i.ItemCode) }; }).slice(0, 600);
  }
  return o;
}
function officeFaGet(token, id) {
  var L = officeGate_(token, null); if (!oB19See_(oAcc_(L))) oFail_('NOACCESS');
  var env = oEnv_(), db = oB19Db_(env.db()); if (!db) oFail_('BUSY');
  var a = oB19Asset_(db, id), R = oB19Runs_(db), A = oB19Acc_(db, R);
  return { a: oB19Out_(a, A, oChCtx_(db), oB19Bills_(db)), lines: (A[String(a.AssetID)] || { lines: [] }).lines.sort(function (x, y) { return x.mon < y.mon ? -1 : 1; }) };
}
function officeFaSave(token, x) {
  officeGate_(token, null);
  return oB19W_(token, oB19Can_, function (env, db, L) {
    x = oAcObj_(x); var a = null;
    if (x.id != null && x.id !== '') { a = oB19Asset_(db, x.id); if (typeof x.ev !== 'number' || x.ev !== oB19Ev_(a)) oFail_('STALE'); if (oB19St_(a) !== 'Active') oFail_('FASTATE|' + oB19St_(a)); }
    else { if (typeof x.nonce !== 'string' || !OAC_NONCE_.test(x.nonce)) oFail_('BADINPUT|nonce'); var w0 = oB19Rows_(db, 'Assets').filter(function (r) { return String(r.Nonce) === x.nonce; })[0]; if (w0) return { id: String(w0.AssetID), again: true }; }
    var cls = OB19_CL_.some(function (c) { return c[0] === x.cls; }) ? x.cls : oFail_('BADINPUT|class'); if (a && cls !== oUncell_(a.Class)) oFail_('BADINPUT|class');
    var name = oQeTxt_(x.name, 120, 'name', true), serial = oQeTxt_(x.serial, 60, 'serial no.'), loc = oQeTxt_(x.loc, 80, 'location'), notes = oQeTxt_(x.notes, 200, 'note');
    var date = oB19Day_(x.date, env, 'purchase date'), cost = oQeNum_(x.cost, 0.01, OAC_MAX_, 2, 'cost');
    var sal = x.salvage == null || x.salvage === '' ? 0 : oQeNum_(x.salvage, 0, OAC_MAX_, 2, 'residual value'); if (sal >= cost) oFail_('BADINPUT|residual value');
    var op = x.open == null || x.open === '' ? 0 : oQeNum_(x.open, 0, OAC_MAX_, 2, 'depreciation before'); if (op > r2(cost - sal)) oFail_('BADINPUT|depreciation before');
    var job = oB17Job_(db, x.job), bill = '';
    if (x.bill != null && x.bill !== '') { var b = typeof x.bill === 'string' && x.bill.length <= 40 ? find(db.rows('Bills'), 'BillID', x.bill) : null; if (!b || String(b.Status) === 'Cancelled') oFail_('BADINPUT|bill'); bill = String(b.BillID); }
    var item = '', qty = '';
    if (x.item != null && x.item !== '') { var it = typeof x.item === 'string' && OST_CODE_.test(x.item) ? find(db.rows('Items'), 'ItemCode', x.item) : null; if (!it) oFail_('BADINPUT|item'); item = String(it.ItemCode); qty = oQeNum_(x.qty, 1, 1e7, 0, 'qty'); }
    var row = { Class: cls, Name: oCell_(name), Serial: oCell_(serial), PurchDate: oDayCell_(date), Cost: cost, Salvage: sal, OpenDep: op, BillID: bill, Location: oCell_(loc), JobNo: job, ItemCode: item, Qty: qty, Notes: oCell_(notes),
      MadeBy: oCell_(String(L.name || L.email)), UpdatedAt: new Date(env.now()) };
    if (a && oB19Acc_(db, oB19Runs_(db))[String(a.AssetID)]) { // depreciation charged: the money basis is fixed (undo the runs first)
      if (oDay_(a.PurchDate) !== date || Math.abs(num(a.Cost) - cost) > 0.004 || Math.abs(num(a.Salvage) - sal) > 0.004 || Math.abs(num(a.OpenDep) - op) > 0.004) oFail_('DEPLOCK'); }
    oQeRate_(env, L); var id, w;
    if (a) { id = String(a.AssetID); db.update('Assets', a, row); w = oCtLog_(db, 'Asset edited', id, name + ' · Tk ' + cost); }
    else { id = oChFree_(db, 'Assets', 'AssetID', function () { return nextId(db, 'FA' + cls); }); row.AssetID = id; row.Status = 'Active'; row.Nonce = x.nonce; db.insert('Assets', row);
      w = oCtLog_(db, 'Asset added', id, oB19ClT_(cls) + ' · ' + name + ' · ' + date + ' · Tk ' + cost + (bill ? ' · ' + bill : '')); }
    return w ? { id: id, warn: w } : { id: id };
  });
}
function officeFaCancel(token, id, ev, why) {
  officeGate_(token, null);
  return oB19W_(token, oB19Head_, function (env, db, L) {
    var a = oB19Asset_(db, id); if (typeof ev !== 'number' || ev !== oB19Ev_(a)) oFail_('STALE'); if (oB19St_(a) !== 'Active') oFail_('FASTATE|' + oB19St_(a));
    if (oB19Acc_(db, oB19Runs_(db))[String(a.AssetID)]) oFail_('DEPLOCK');
    var r = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    db.update('Assets', a, { Status: 'Cancelled', CancelReason: oCell_(r), UpdatedAt: new Date(env.now()) });
    var w = oCtLog_(db, 'Asset cancelled', String(a.AssetID), r); return w ? { id: String(a.AssetID), warn: w } : { id: String(a.AssetID) };
  });
}
function oB19RunMon_(db, mon, cur) { // the month asked must be the next one (or any month up to now for the first run)
  if (typeof mon !== 'string' || !OB17_MON_.test(mon) || mon > cur || mon < '2000-01') oFail_('BADINPUT|month');
  var R = oB19Runs_(db); if (Object.keys(R.P).some(function (k) { return oB19MV_(R.P[k].Month) === mon; })) oFail_('DEPDONE|' + mon);
  if (R.last && mon !== oB17MonAdd_(R.last, 1)) oFail_('DEPORDER|' + oB17MonAdd_(R.last, 1));
}
function officeFaRun(token, month, go) {
  var L = officeGate_(token, null), a = oAcc_(L); if (!oB19See_(a)) oFail_('NOACCESS');
  if (go !== true) { var env = oEnv_(), db = oB19Db_(env.db()); if (!db) oFail_('BUSY'); oB19RunMon_(db, month, oB17Mon_(oDayOf_(env.now()))); var c = oB19Calc_(db, month); return { mon: month, lines: c.lines, tot: c.tot, missing: c.missing }; }
  return oB19W_(token, oB19Can_, function (env, db, L) {
    oB19RunMon_(db, month, oB17Mon_(oDayOf_(env.now())));
    var c = oB19Calc_(db, month); if (c.missing.length) oFail_('NORATE|' + c.missing.join(', '));
    oQeRate_(env, L);
    var k = oB19Rows_(db, 'DepRuns').filter(function (r) { return oB19MV_(r.Month) === month; }).length + 1, id = 'DEP-' + month + '-' + k;
    while (find(oB19Rows_(db, 'DepRuns'), 'RunID', id) || find(oB19Rows_(db, 'DepLines'), 'RunID', id)) id = 'DEP-' + month + '-' + (++k); // a line left by a stopped run never counts (no Posted run row with its id)
    if (c.lines.length) db.insert('DepLines', c.lines.map(function (l) { return { RunID: id, Month: oQCell_(month), AssetID: l.id, Amount: l.amt, NBVOpen: l.open, NBVClose: l.close, Months: l.n }; }));
    db.insert('DepRuns', { RunID: id, Month: oQCell_(month), Total: c.tot, Assets: c.lines.length, Status: 'Posted', MadeBy: oCell_(String(L.name || L.email)), MadeAt: new Date(env.now()), UndoneBy: '', UndoReason: '' }); // the run row last: its lines count from here
    var w = oCtLog_(db, 'Depreciation run', id, oB17MonName_(month) + ' · ' + c.lines.length + ' assets · Tk ' + c.tot), o = { id: id, mon: month, lines: c.lines, tot: c.tot, missing: [] }; if (w) o.warn = w; return o;
  });
}
function officeFaUndo(token, runId, why) {
  officeGate_(token, null);
  return oB19W_(token, oB19Head_, function (env, db, L) {
    var r = typeof runId === 'string' && OB19_RID_.test(runId) ? find(oB19Rows_(db, 'DepRuns'), 'RunID', runId) : null; if (!r) oFail_('NOTFOUND');
    if (String(r.Status) !== 'Posted') oFail_('FASTATE|' + String(r.Status || 'Undone'));
    if (oB19MV_(r.Month) !== oB19Runs_(db).last) oFail_('DEPLAST');
    var y = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    db.update('DepRuns', r, { Status: 'Undone', UndoneBy: oCell_(String(L.name || L.email)), UndoReason: oCell_(y) });
    var w = oCtLog_(db, 'Depreciation run undone', runId, y); return w ? { id: runId, warn: w } : { id: runId };
  });
}
function officeFaDispose(token, id, ev, x) {
  officeGate_(token, null);
  return oB19W_(token, oB19Head_, function (env, db, L) {
    x = oAcObj_(x); var a = oB19Asset_(db, id); if (typeof ev !== 'number' || ev !== oB19Ev_(a)) oFail_('STALE'); if (oB19St_(a) !== 'Active') oFail_('FASTATE|' + oB19St_(a));
    var d = oB19Day_(x.date, env, 'date'); if (d < oDay_(a.PurchDate)) oFail_('BADINPUT|date');
    var R = oB19Runs_(db); if (R.last && oB19Mon_(d) <= R.last) oFail_('DEPRUN|' + R.last);
    var kind = OB19_KIND_.indexOf(x.kind) >= 0 ? x.kind : oFail_('BADINPUT|kind'), sold = kind === 'Sold';
    var amt = sold ? oQeNum_(x.amt, 0.01, OAC_MAX_, 2, 'amount') : 0, method = sold ? (OAC_METHODS_.indexOf(x.method) >= 0 ? x.method : oFail_('BADINPUT|method')) : '';
    var ref = sold ? oQeTxt_(x.ref, 40, 'reference no.', method === 'Cheque' || method === 'Pay order') : '', to = sold ? oQeTxt_(x.to, 80, 'buyer', true) : '', why = oQeTxt_(x.why, 200, 'reason', !sold);
    var A = oB19Acc_(db, R), nbv = r2(num(a.Cost) - num(a.OpenDep) - (A[String(a.AssetID)] ? A[String(a.AssetID)].dep : 0)), gain = r2(amt - nbv);
    oQeRate_(env, L);
    db.update('Assets', a, { Status: 'Disposed', DispDate: oDayCell_(d), DispKind: kind, DispAmount: amt, DispMethod: method, DispRef: oCell_(ref), DispTo: oCell_(to), DispReason: oCell_(why), DispNBV: nbv, DispGain: gain, UpdatedAt: new Date(env.now()) });
    var w = oCtLog_(db, 'Asset disposed', String(a.AssetID), kind + ' · ' + d + ' · Tk ' + amt + ' · book value ' + nbv + ' · ' + (gain >= 0 ? 'gain ' : 'loss ') + Math.abs(gain)), o = { id: String(a.AssetID), nbv: nbv, gain: gain }; if (w) o.warn = w; return o;
  });
}
function officeFaUndispose(token, id, ev, why) {
  officeGate_(token, null);
  return oB19W_(token, oB19Head_, function (env, db, L) {
    var a = oB19Asset_(db, id); if (typeof ev !== 'number' || ev !== oB19Ev_(a)) oFail_('STALE'); if (oB19St_(a) !== 'Disposed') oFail_('FASTATE|' + oB19St_(a));
    var R = oB19Runs_(db); if (R.last && oB19Mon_(oDay_(a.DispDate)) <= R.last) oFail_('DEPRUN|' + R.last);
    var y = oQeTxt_(why, 200, 'reason', true); oQeRate_(env, L);
    db.update('Assets', a, { Status: 'Active', DispDate: '', DispKind: '', DispAmount: '', DispMethod: '', DispRef: '', DispTo: '', DispReason: '', DispNBV: '', DispGain: '', UpdatedAt: new Date(env.now()) });
    var w = oCtLog_(db, 'Asset disposal undone', String(a.AssetID), y); return w ? { id: String(a.AssetID), warn: w } : { id: String(a.AssetID) };
  });
}
function oB19Pl_(db, to) { // 12 months ending `to` -> {rows, jobs (month `to`), cap}
  var mons = []; for (var i = 11; i >= 0; i--) mons.push(oB17MonAdd_(to, -i));
  var M = oStMap_(), Z = function (m) { return M[m] = M[m] || { mon: m, inc: 0, jobc: 0, cogs: 0, off: 0, dep: 0, gain: 0, cap: 0, stk: 0 }; }, ad = function (m, k, v) { if (mons.indexOf(m) >= 0) { var o = Z(m); o[k] = r2(o[k] + v); } };
  mons.forEach(Z);
  var CB = oB19Cap_(db), P = oB11Pl_(db), J = oStMap_(), seen = oStMap_();
  Object.keys(P.pl).forEach(function (jn) { var D = P.pl[jn].D, jm = J[jn] = { no: jn, cust: P.X.jobs[jn] ? P.X.cust(P.X.jobs[jn]) : '', inc: 0, cost: 0 }, inTo = function (d) { return oB19Mon_(d) === to; };
    D.invs.forEach(function (x) { ad(oB19Mon_(x.d), 'inc', x.ex); if (inTo(x.d)) jm.inc = r2(jm.inc + x.ex); });
    D.notes.forEach(function (x) { var v = x.kind === 'Credit note' ? -x.ex : x.ex; ad(oB19Mon_(x.d), 'inc', v); if (inTo(x.d)) jm.inc = r2(jm.inc + v); });
    D.bills.forEach(function (x) { seen[x.id] = 1; if (CB[x.id]) return; ad(oB19Mon_(x.d), 'jobc', x.ex); if (x.stk) ad(oB19Mon_(x.d), 'stk', x.stk); if (inTo(x.d)) jm.cost = r2(jm.cost + x.ex); });
    D.exps.forEach(function (x) { ad(oB19Mon_(x.d), 'jobc', x.amt); if (inTo(x.d)) jm.cost = r2(jm.cost + x.amt); });
    (D.cogs || []).forEach(function (x) { ad(oB19Mon_(x.d), 'cogs', x.amt); if (inTo(x.d)) jm.cost = r2(jm.cost + x.amt); }); }); // B20: cost of goods by the challan month
  var cap = [];
  db.rows('Bills').forEach(function (b) { var id = String(b.BillID); if (blank(b.BillID) || String(b.Status) === 'Cancelled') return; var d = oDay_(b.BillDate), a = r2(num(b.Amount));
    if (CB[id]) { ad(oB19Mon_(d), 'cap', a); if (oB19Mon_(d) === to) cap.push({ id: id, d: d, sup: oUncell_((P.X.sups[String(b.SupID)] || {}).Name || b.SupID), ex: a }); return; }
    if (seen[id] || !blank(b.JobNo) && P.X.jobs[oUncell_(b.JobNo)]) return; var x20 = P.BX[id]; if (x20) { ad(oB19Mon_(d), 'stk', x20.amt); a = r2(a - x20.amt); } ad(oB19Mon_(d), 'off', a); }); // B20: the stock part is not a cost
  if (db.hasTab('Expenses')) db.rows('Expenses').forEach(function (e) { if (blank(e.ExpID) || oB17St_(e) !== 'Confirmed' || !blank(e.JobNo) && P.X.jobs[oUncell_(e.JobNo)] || !blank(e.ProdID) && P.P20[String(e.ProdID)]) return; ad(oB19Mon_(oDay_(e.ExpDate)), 'off', r2(num(e.Amount))); });
  var R = oB19Runs_(db); Object.keys(R.P).forEach(function (k) { ad(oB19MV_(R.P[k].Month), 'dep', r2(num(R.P[k].Total))); });
  oB19Rows_(db, 'Assets').forEach(function (a) { if (oB19St_(a) === 'Disposed') ad(oB19Mon_(oDay_(a.DispDate)), 'gain', r2(num(a.DispGain))); });
  var rows = mons.map(function (m) { var o = M[m]; o.gross = r2(o.inc - o.jobc - o.cogs); o.net = r2(o.gross - o.off - o.dep + o.gain); return o; });
  var jobs = Object.keys(J).map(function (k) { var j = J[k]; j.pl = r2(j.inc - j.cost); return j; }).filter(function (j) { return Math.abs(j.inc) > 0.004 || Math.abs(j.cost) > 0.004; }).sort(function (x, y) { return x.no < y.no ? -1 : 1; });
  return { rows: rows, jobs: jobs, cap: cap };
}
function officeFaPl(token, month) {
  var L = officeGate_(token, null); if (!oB19See_(oAcc_(L))) oFail_('NOACCESS');
  var env = oEnv_(), db = oB19Db_(env.db()); if (!db) oFail_('BUSY');
  var cur = oB17Mon_(oDayOf_(env.now())), to = month == null || month === '' ? cur : month; if (typeof to !== 'string' || !OB17_MON_.test(to)) oFail_('BADINPUT|month');
  var P = oB19Pl_(db, to); return { to: to, rows: P.rows, jobs: P.jobs, cap: P.cap };
}
function specFa_(db) {
  var o = OB19_OPT_ || {}, day = o.day || oDayOf_(Date.now()), X = oChCtx_(db), R = oB19Runs_(db), A = oB19Acc_(db, R), BL = oB19Bills_(db), N = function (x) { return Math.abs(x) < 0.005 ? '—' : tk(x); };
  var all = oB19Rows_(db, 'Assets').filter(function (a) { return OB19_ID_.test(String(a.AssetID)) && oB19St_(a) !== 'Cancelled'; }).map(function (a) { return oB19Out_(a, A, X, BL); }).sort(function (x, y) { return x.id < y.id ? -1 : 1; });
  var act = all.filter(function (a) { return a.st === 'Active'; }), dis = all.filter(function (a) { return a.st === 'Disposed'; }), T = { cost: 0, acc: 0, nbv: 0 };
  var b = [{ t: 'title', text: 'FIXED ASSET REGISTER', sub: oUncell_(S(db, 'CompanyName', 'Core Access Engineering Ltd.')) + ' · as at ' + oQDayTxt_(day) + ' · ' + act.length + ' asset' + (act.length === 1 ? '' : 's') + ' in use · Taka' + (R.last ? ' · depreciation run up to ' + oB17MonName_(R.last) : '') }];
  var rows = []; OB19_CL_.forEach(function (c) { var g = act.filter(function (a) { return a.cls === c[0]; }); if (!g.length) return; var t = { cost: 0, acc: 0, nbv: 0 }, rt = oB19Rate_(db, c[0]);
    rows.push(['', c[1] + (rt.m && rt.r != null ? ' · ' + rt.m + ' ' + Math.round(rt.r * 1e6) / 1e4 + '% a year' : ' · rate not set'), '', '', '', '', '', '']);
    g.forEach(function (a) { t.cost = r2(t.cost + a.cost); t.acc = r2(t.acc + a.acc); t.nbv = r2(t.nbv + a.nbv);
      rows.push([a.id, a.name + (a.serial ? ' · ' + a.serial : '') + (a.item ? ' · ' + a.item + ' × ' + a.qty : ''), oQDayTxt_(a.d), a.job || a.loc || '—', tk(a.cost), N(a.acc), tk(a.nbv), a.bill || '—']); });
    rows.push(['', 'Total ' + c[1].toLowerCase(), '', '', tk(t.cost), N(t.acc), tk(t.nbv), '']); T.cost = r2(T.cost + t.cost); T.acc = r2(T.acc + t.acc); T.nbv = r2(T.nbv + t.nbv); });
  if (rows.length) rows.push(['', 'TOTAL', '', '', tk(T.cost), N(T.acc), tk(T.nbv), '']);
  b.push({ t: 'h', text: 'Assets in use' });
  b.push(rows.length ? { t: 'grid', size: 7.5, cols: [{ h: 'Code', w: 62 }, { h: 'Asset', w: 150 }, { h: 'Bought', w: 50, al: 'C' }, { h: 'Job / location', w: 70 }, { h: 'Cost', w: 60, al: 'R' }, { h: 'Depreciation', w: 56, al: 'R' }, { h: 'Book value', w: 60, al: 'R' }, { h: 'Bill', w: 50 }], rows: rows }
    : { t: 'p', text: 'No assets in use.', size: 9 });
  if (dis.length) { b.push({ t: 'h', text: 'Disposed · ' + dis.length });
    b.push({ t: 'grid', size: 7.5, cols: [{ h: 'Code', w: 62 }, { h: 'Asset', w: 140 }, { h: 'Date', w: 50, al: 'C' }, { h: 'How', w: 62 }, { h: 'Book value', w: 60, al: 'R' }, { h: 'Proceeds', w: 60, al: 'R' }, { h: 'Gain / loss', w: 62, al: 'R' }],
      rows: dis.map(function (a) { return [a.id, a.name + (a.disp.to ? ' · to ' + a.disp.to : ''), oQDayTxt_(a.disp.d), a.disp.kind, tk(a.disp.nbv), N(a.disp.amt), tk(a.disp.gain)]; }) }); }
  b.push({ t: 'p', text: 'Book value = cost − depreciation (before this system + monthly runs). Straight-line: (cost − residual value) × rate a year; reducing balance: book value × rate a year; charged monthly from the purchase month. Rates: HR › Settings › Depreciation.', size: 7.5, after: 4 });
  return { kind: 'Jobs', key: 'JobNo', id: '', folder: 'Fixed assets', file: 'CAE Fixed assets ' + day, docTitle: 'Fixed asset register', docNo: 'FA-' + day, blocks: b };
}
if (typeof PDF_SPECS === 'object' && PDF_SPECS) PDF_SPECS.Fa = oSgWrap_('Fa', oCtlWrap_('Fa', specFa_));
function officeFaPdf(token) {
  var L = officeGate_(token, null); if (!oB19See_(oAcc_(L))) oFail_('NOACCESS');
  var env = oEnv_(), db = oB19Db_(env.db()); if (!db) oFail_('BUSY');
  var st = QF5_STUB_ || {}, prev = OQ_ACT_, k = OB19_OPT_, r; OB19_OPT_ = { day: oDayOf_(env.now()) }; OQ_ACT_ = 'office:' + L.email;
  try { r = (st.make || makePdf)(db, 'Fa', '', { noLink: true }); } finally { OB19_OPT_ = k; OQ_ACT_ = prev; }
  return { url: String(r && r.url || ''), doc: String(r && r.doc || '') };
}
OFFICE_WEB_API_.push('officeFaList', 'officeFaGet', 'officeFaSave', 'officeFaCancel', 'officeFaRun', 'officeFaUndo', 'officeFaDispose', 'officeFaUndispose', 'officeFaPl', 'officeFaPdf');

// ----------------------------------------------------------------- Batch 20 (30 Nov): production traced end to end
// Every production order says what it is for (required): Job (a job, or a quote that has no job yet — it follows the quote to its job) or own stock
// (Sale stock / Rental fleet). Raw material receipts (GRN) carry Job / Own stock the same way; POs and supplier bills for raw material can be tagged
// from the trace screen (Untraced). Columns (made on first use): Productions ForKind / ForJob / ForQuote / ScrapRate / AssetID, StockIns ForKind / ForJob /
// ForQuote, POs ForKind, Bills ForKind / ProdID, Expenses ProdID, Assets ProdID.
// Cost of a production order (posted) = raw material used (its InCost, fixed at posting from GRN / earlier production / PO costs) + direct costs linked to
//   it (expenses Confirmed, supplier bills not cancelled: labour, power, gas, consumables, cutting / painting sub-contract) − scrap kg × scrap rate (typed
//   at posting, else the average rate of posted scrap sales, kept on the row) → unit cost per made item by weight (all weighed) else by qty, as B8.
// Made for a job: the units go to that job's Sale challans first (cost of goods at the production's unit cost); made for stock: the unit cost goes into
//   the item's stock cost (oB8Cost_), and a sale from stock on any job's Sale challan = cost of goods at that stock cost. Cost of goods = per job, by the
//   challan month: Sale / sale-job delivery moves to LOC-SOLD net of their cancellations.
// Not counted twice: a bill linked from a posted GRN, a bill / expense linked to a posted production, and the raw-material share of a PO bill
//   (RM lines / all lines) are carried in stock / production cost → left out of job bills (B11) and office costs (B19, shown as "stock bought").
// Rental fleet made: one button "Add to fixed assets (SCF)" → a B19 asset at the production cost (once; the production can't be cancelled or re-costed
//   while that asset stands). Overheads stay in the company P/L (B19), not spread onto items.
// Trace (AC / PS / YW / PR 1+ and Directors see; amounts only to money logins): officeTrList, officeTrJob (job → quote → contract → RFQ / PO → GRN →
//   production → challans → invoices → receipts, with cost and profit), officeTrProd (made items ← raw material ← GRN / PO ← supplier / bill, direct
//   costs, scrap, where the units went). Fixes: officeTrTag (YW / AC / PR 2+, Director), officeTrLink (AC 2+, Director), officeTrAsset (B19 rights).
var OB20_FOR_ = ['Job', 'Sale stock', 'Rental fleet'], OB20_GFOR_ = ['Job', 'Own stock'];
var OB20_COLS_ = { Productions: ['ForKind', 'ForJob', 'ForQuote', 'ScrapRate', 'AssetID'], StockIns: ['ForKind', 'ForJob', 'ForQuote'], POs: ['ForKind'], Bills: ['ForKind', 'ProdID'], Expenses: ['ProdID'], Assets: ['ProdID'] };
function oB20Col_(db, t, cs) { if (!db.hasTab(t)) return; (Array.isArray(cs) ? cs : [cs]).forEach(function (c) { if (db.headers(t).indexOf(c) >= 0) return;
  if (db.ensureColumn(t, c) && db.ss) { var s = db.sheet(t), j = db.headers(t).indexOf(c) + 1; s.getRange(2, j, Math.max(s.getMaxRows() - 1, 1), 1).clearDataValidations(); } }); }
function oB20See_(a) { return oIsDir_(a) || ['AC', 'PS', 'YW', 'PR'].some(function (d) { return (a[d] || 0) >= 1; }); }
function oB20Fix_(a) { return oIsDir_(a) || ['AC', 'YW', 'PR'].some(function (d) { return (a[d] || 0) >= 2; }); }
function oB20Lnk_(a) { return oIsDir_(a) || (a.AC || 0) >= 2; }
function oB20Tag_(db, x, kinds) { // x = {for, job | quote} -> {ForKind, ForJob, ForQuote}; required
  var k = typeof x.for === 'string' && kinds.indexOf(x.for) >= 0 ? x.for : oFail_('BADINPUT|for'), J = db.rows('Jobs'), jn = '', qn = '';
  if (k !== 'Job') return { ForKind: k, ForJob: '', ForQuote: '' };
  if (typeof x.job === 'string' && x.job) { var j = x.job.length <= 40 ? find(J, 'JobNo', x.job) : null; if (!j || /^(Cancelled|Closed)$/.test(String(j.Status))) oFail_('BADINPUT|job'); jn = String(j.JobNo); }
  else if (typeof x.quote === 'string' && x.quote) { var q = x.quote.length <= 40 && db.hasTab('Quotes') ? find(db.rows('Quotes'), 'QuoteNo', x.quote) : null; if (!q || String(q.Status) === 'Cancelled') oFail_('BADINPUT|quote'); qn = String(q.QuoteNo);
    var jq = J.filter(function (r) { return String(r.QuoteNo) === qn && String(r.Status) !== 'Cancelled'; })[0]; if (jq) { if (String(jq.Status) === 'Closed') oFail_('BADINPUT|job'); jn = String(jq.JobNo); } }
  else oFail_('BADINPUT|job');
  return { ForKind: 'Job', ForJob: jn, ForQuote: qn };
}
function oB20QJ_(db) { var m = oStMap_(); db.rows('Jobs').forEach(function (j) { if (!blank(j.QuoteNo) && !blank(j.JobNo) && String(j.Status) !== 'Cancelled' && !m[String(j.QuoteNo)]) m[String(j.QuoteNo)] = String(j.JobNo); }); return m; }
function oB20EJ_(r, QJ) { return !blank(r.ForJob) ? oUncell_(r.ForJob) : !blank(r.ForQuote) ? QJ[String(r.ForQuote)] || '' : ''; } // the job a tagged row is for
function oB20Pick_(db) { // the For pickers: open jobs + quotes without a job
  var X = oChCtx_(db), QJ = oB20QJ_(db), jobs = [], qts = [];
  Object.keys(X.jobs).sort().reverse().forEach(function (n) { var j = X.jobs[n]; if (!/^(Cancelled|Closed)$/.test(String(j.Status))) jobs.push({ no: n, cust: X.cust(j), st: String(j.Status || '') }); });
  Object.keys(X.quotes).sort().reverse().forEach(function (n) { var q = X.quotes[n]; if (QJ[n] || /^(Cancelled|Lost|Expired)$/.test(String(q.Status))) return; qts.push({ no: n, cust: oUncell_((X.cus[String(q.CustID)] || {}).Name || q.CustID || '') }); });
  return { jobs: jobs.slice(0, 300), qts: qts.slice(0, 300) };
}
function oB20ScrapRate_(db) { var q = 0, a = 0; if (db.hasTab('ScrapSales')) db.rows('ScrapSales').forEach(function (s) { if (String(s.Status) === 'Posted' && num(s.Qty) > 0) { q += num(s.Qty); a += num(s.Amount); } }); return q > 0 ? Math.round(a / q * 100) / 100 : 0; }
function oB20Fa_(db, id) { return db.hasTab('Assets') ? db.rows('Assets').filter(function (a) { return String(a.ProdID || '') === id && oB19St_(a) !== 'Cancelled'; })[0] || null : null; } // the asset made from a production
function oB20Prods_(db) { // posted productions: ProdID -> {id, d, loc, kind, job, quote, mat, dir [], dsum, kg, rate, sval, tot, ins [], outs [{code, q, uc, cost}], scrap}
  var out = oStMap_(); if (!db.hasTab('Productions')) return out;
  var QJ = oB20QJ_(db), IT = oStMap_();
  db.rows('Productions').forEach(function (p) { var id = String(p.ProdID); if (blank(p.ProdID) || out[id] || String(p.Status) !== 'Posted') return;
    out[id] = { id: id, d: oDay_(p.ProdDate), loc: String(p.LocID || ''), kind: oUncell_(p.ForKind), job: oB20EJ_(p, QJ), quote: oUncell_(p.ForQuote), mat: r2(num(p.InCost)), dir: [], dsum: 0, kg: num(p.ScrapKg) || 0, rate: num(p.ScrapRate) || 0, ins: [], outs: [], scrap: null }; });
  if (!Object.keys(out).length) return out;
  db.rows('Items').forEach(function (i) { if (!blank(i.ItemCode) && !IT[String(i.ItemCode)]) IT[String(i.ItemCode)] = i; });
  db.rows('ProdLines').forEach(function (l) { var o = out[String(l.ProdID)]; if (!o) return; var d = String(l.Dir), c = String(l.ItemCode);
    if (d === 'In') o.ins.push({ code: c, q: num(l.Qty), uc: num(l.UnitCost), cost: r2(num(l.Cost)) }); else if (d === 'Out') o.outs.push({ code: c, q: num(l.Qty), w: oB8Wt_(IT[c] || {}) }); else o.scrap = { code: c, q: num(l.Qty) }; });
  if (db.hasTab('Expenses')) db.rows('Expenses').forEach(function (e) { var o = blank(e.ProdID) ? null : out[String(e.ProdID)]; if (!o || blank(e.ExpID) || oB17St_(e) !== 'Confirmed') return; var a = r2(num(e.Amount));
    o.dir.push({ t: 'E', id: String(e.ExpID), d: oDay_(e.ExpDate), what: oUncell_(e.Category) + (blank(e.Payee) ? '' : ' · ' + oUncell_(e.Payee)), amt: a }); o.dsum = r2(o.dsum + a); });
  if (db.hasTab('Bills')) db.rows('Bills').forEach(function (b) { var o = blank(b.ProdID) ? null : out[String(b.ProdID)]; if (!o || blank(b.BillID) || String(b.Status) === 'Cancelled') return; var a = r2(num(b.Amount));
    o.dir.push({ t: 'B', id: String(b.BillID), d: oDay_(b.BillDate), what: oUncell_(b.SupID) + (blank(b.SupplierInvNo) ? '' : ' · ' + oUncell_(b.SupplierInvNo)), amt: a }); o.dsum = r2(o.dsum + a); });
  Object.keys(out).forEach(function (id) { var o = out[id]; o.sval = r2(o.kg * o.rate); o.tot = r2(Math.max(0, o.mat + o.dsum - o.sval));
    var byW = o.outs.length && o.outs.every(function (x) { return x.w > 0; }), base = o.outs.reduce(function (s, x) { return s + x.q * (byW ? x.w : 1); }, 0);
    o.outs.forEach(function (x) { var c = base > 0 ? o.tot * x.q * (byW ? x.w : 1) / base : 0; x.cost = r2(c); x.uc = x.q ? Math.round(c / x.q * 10000) / 10000 : 0; delete x.w; }); });
  return out;
}
function oB20Sold_(db) { // sales to jobs: [{job, ch, code, q, d}] net of cancellations (moves to / from LOC-SOLD with a job, challan moves only)
  var net = oStMap_();
  db.rows('StockMoves').forEach(function (v) { var jn = oUncell_(v.JobNo), t = String(v.ToLoc) === LOC.SOLD ? 1 : String(v.FromLoc) === LOC.SOLD ? -1 : 0; if (!jn || !t || !/^Challan/.test(String(v.RefType))) return;
    var k = jn + '\u0001' + String(v.RefNo) + '\u0001' + String(v.ItemCode), o = net[k] = net[k] || { job: jn, ch: String(v.RefNo), code: String(v.ItemCode), q: 0, d: '' }, dd = oDay_(v.MoveDate);
    o.q += t * num(v.Qty); if (t > 0 && (!o.d || dd < o.d)) o.d = dd; });
  return Object.keys(net).map(function (k) { return net[k]; }).filter(function (o) { return o.q > 1e-9; }).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.ch < b.ch ? -1 : a.ch > b.ch ? 1 : a.code < b.code ? -1 : 1; });
}
function oB20Cogs_(db, P20, cc) { // jobNo -> {amt, lines: [{ch, d, code, q, uc, amt, src: ProdID | 'Stock'}]}; P20 outs get .sold (units gone to their job)
  var pool = oStMap_(), out = oStMap_();
  Object.keys(P20).sort(function (a, b) { return P20[a].d < P20[b].d ? -1 : P20[a].d > P20[b].d ? 1 : a < b ? -1 : 1; }).forEach(function (id) { var o = P20[id];
    o.outs.forEach(function (x) { x.sold = 0; if (o.kind === 'Job' && o.job) (pool[o.job + '|' + x.code] = pool[o.job + '|' + x.code] || []).push({ id: id, x: x, left: x.q }); }); });
  oB20Sold_(db).forEach(function (s) { var pl = pool[s.job + '|' + s.code] || [], left = s.q, o = out[s.job] = out[s.job] || { amt: 0, lines: [] };
    var put = function (q, uc, src) { var a = r2(q * uc); o.lines.push({ ch: s.ch, d: s.d, code: s.code, q: Math.round(q * 1000) / 1000, uc: uc, amt: a, src: src }); o.amt = r2(o.amt + a); };
    pl.forEach(function (p) { if (left <= 1e-9 || p.left <= 1e-9) return; var t = Math.min(left, p.left); p.left -= t; p.x.sold = Math.round((p.x.sold + t) * 1000) / 1000; left -= t; put(t, p.x.uc, p.id); });
    if (left > 1e-9) put(left, oB8Cost_(db, s.code, cc), 'Stock'); });
  return out;
}
function oB20PoRm_(db) { // PONo -> {rm, all} line values (Qty × Rate), RM = raw-material items
  var R = oStMap_(); if (db.hasTab('POLines')) db.rows('POLines').forEach(function (l) { if (blank(l.PONo)) return; var p = String(l.PONo), o = R[p] = R[p] || { rm: 0, all: 0 }, a = num(l.Qty) * num(l.Rate); if (!isFinite(a)) return; o.all += a; if (/^RM-/.test(String(l.ItemCode))) o.rm += a; }); return R;
}
function oB20BillX_(db, P20) { // BillID -> {amt left out of the P/L (carried in stock / production cost), why, ref}
  var m = oStMap_(), B = oStMap_(); if (!db.hasTab('Bills')) return m;
  db.rows('Bills').forEach(function (b) { if (!blank(b.BillID) && !B[String(b.BillID)]) B[String(b.BillID)] = b; });
  var put = function (id, why, ref, part) { var b = B[id]; if (!b || m[id] || String(b.Status) === 'Cancelled') return; var a = r2(num(b.Amount)); m[id] = { amt: part == null ? a : r2(a * part), why: why, ref: ref }; };
  if (db.hasTab('StockIns')) db.rows('StockIns').forEach(function (g) { if (String(g.Status) === 'Posted' && !blank(g.BillID)) put(String(g.BillID), 'GRN', String(g.GRNNo)); });
  Object.keys(B).forEach(function (id) { var b = B[id]; if (!blank(b.ProdID) && P20[String(b.ProdID)]) put(id, 'Production', String(b.ProdID)); });
  var R = oB20PoRm_(db); Object.keys(B).forEach(function (id) { var b = B[id], o = blank(b.PONo) ? null : R[String(b.PONo)]; if (o && o.rm > 0.004 && o.all > 0.004) put(id, 'PO raw material', String(b.PONo), Math.min(1, o.rm / o.all)); });
  return m;
}
function oB20Untr_(db, P20, BX) { // records without a job / stock link: [{t, id, d, what, why}]
  var u = [], QJ = oB20QJ_(db), R = oB20PoRm_(db), J = oStMap_(), G = oStMap_(), PO = oStMap_();
  db.rows('Jobs').forEach(function (j) { if (!blank(j.JobNo)) J[String(j.JobNo)] = j; });
  var tagged = function (r) { var k = oUncell_(r.ForKind); return k === 'Job' ? !!oB20EJ_(r, QJ) || !blank(r.ForQuote) : !!k; };
  if (db.hasTab('Productions')) db.rows('Productions').forEach(function (p) { var o = P20[String(p.ProdID)]; if (!o || tagged(p)) return;
    u.push({ t: 'PRD', id: o.id, d: o.d, what: o.outs.map(function (x) { return x.q + ' × ' + x.code; }).join(', ').slice(0, 120), why: 'Production order without a job or stock tag' }); });
  if (db.hasTab('StockIns')) db.rows('StockIns').forEach(function (g) { if (blank(g.GRNNo) || String(g.Status) !== 'Posted') return; G[String(g.GRNNo)] = g; if (tagged(g)) return;
    u.push({ t: 'GRN', id: String(g.GRNNo), d: oDay_(g.InDate), what: num(g.Qty) + ' × ' + String(g.ItemCode) + (blank(g.SupID) ? '' : ' · ' + String(g.SupID)), why: 'Raw material received without a job or stock tag' }); });
  if (db.hasTab('POs')) db.rows('POs').forEach(function (p) { if (blank(p.PONo) || PO[String(p.PONo)]) return; PO[String(p.PONo)] = p; var r = R[String(p.PONo)];
    if (String(p.Status) === 'Cancelled' || !r || !(r.rm > 0.004) || !blank(p.JobNo) || !blank(p.ForKind)) return;
    u.push({ t: 'PO', id: String(p.PONo), d: oDay_(p.PODate), what: String(p.SupID || ''), why: 'Raw-material PO without a job or stock tag' }); });
  if (db.hasTab('Bills')) db.rows('Bills').forEach(function (b) { var id = String(b.BillID), x = BX[id]; if (!x || !blank(b.JobNo) || !blank(b.ForKind)) return;
    var ok = x.why === 'GRN' ? G[x.ref] && tagged(G[x.ref]) : x.why === 'Production' ? !!(P20[x.ref] && P20[x.ref].kind) : PO[x.ref] && (!blank(PO[x.ref].JobNo) || !blank(PO[x.ref].ForKind)); if (ok) return;
    u.push({ t: 'BILL', id: id, d: oDay_(b.BillDate), what: String(b.SupID || '') + (blank(b.SupplierInvNo) ? '' : ' · ' + oUncell_(b.SupplierInvNo)), why: 'Raw-material bill without a job or stock tag (' + x.why + ' ' + x.ref + ')' }); });
  return u.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : a.id < b.id ? -1 : 1; });
}
function oB20Ctx_(db) { var P20 = oB20Prods_(db), cc = { __p20: P20 }, CG = oB20Cogs_(db, P20, cc), BX = oB20BillX_(db, P20); return { P20: P20, CG: CG, BX: BX, cc: cc }; }
function oB20R_(L) { var a = oAcc_(L); if (!oB20See_(a)) oFail_('NOACCESS'); var env = oEnv_(), db = oB11Db_(env.db()); if (!db) oFail_('BUSY'); return { L: L, a: a, env: env, db: db, M: oCanSeeMoney_(a) }; }
function oB20ProdOut_(o, M, X) { var r = { no: o.id, d: o.d, kind: o.kind, job: o.job, quote: o.quote, cust: o.job && X.jobs[o.job] ? X.cust(X.jobs[o.job]) : '', asset: '', outs: o.outs.map(function (x) { var y = { code: x.code, q: x.q, sold: x.sold || 0 }; if (M) { y.uc = x.uc; y.cost = x.cost; } return y; }) };
  if (M) { r.mat = o.mat; r.dsum = o.dsum; r.sval = o.sval; r.tot = o.tot; } return r; }
function officeTrList(token) {
  var L = officeGate_(token, null), R = oB20R_(L), db = R.db, M = R.M, C = oB20Ctx_(db), X = oChCtx_(db), n = oStMap_();
  Object.keys(C.P20).forEach(function (id) { var j = C.P20[id].job; if (j) (n[j] = n[j] || { p: 0, g: 0 }).p++; });
  var QJ = oB20QJ_(db); if (db.hasTab('StockIns')) db.rows('StockIns').forEach(function (g) { var j = String(g.Status) === 'Posted' ? oB20EJ_(g, QJ) : ''; if (j) (n[j] = n[j] || { p: 0, g: 0 }).g++; });
  var Q = M ? oB11Pl_(db).pl : null;
  var jobs = Object.keys(X.jobs).filter(function (k) { return String(X.jobs[k].Status) !== 'Cancelled'; }).sort().reverse().map(function (k) { var j = X.jobs[k], o = { no: k, cust: X.cust(j), st: String(j.Status || ''), type: String(j.JobType || ''), quote: blank(j.QuoteNo) ? '' : String(j.QuoteNo), np: (n[k] || {}).p || 0, ng: (n[k] || {}).g || 0 };
    if (M) { var p = Q[k] || {}; o.inc = p.inc || 0; o.cogs = p.cogs || 0; o.cost = p.cost || 0; o.pl = p.pl || 0; } return o; });
  var FA = oStMap_(); if (db.hasTab('Assets')) db.rows('Assets').forEach(function (a) { if (!blank(a.ProdID) && oB19St_(a) !== 'Cancelled') FA[String(a.ProdID)] = String(a.AssetID); });
  var prods = Object.keys(C.P20).map(function (id) { var r = oB20ProdOut_(C.P20[id], M, X); r.asset = FA[id] || ''; return r; }).sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : a.no < b.no ? 1 : -1; });
  return { today: oDayOf_(R.env.now()), money: M, can: { tag: oB20Fix_(R.a), link: oB20Lnk_(R.a), fa: oB19Can_(R.a) }, jobs: jobs, prods: prods, untr: oB20Untr_(db, C.P20, C.BX), kinds: OB20_FOR_.slice(), gkinds: OB20_GFOR_.slice(), pick: oB20Pick_(db) };
}
function officeTrJob(token, job) {
  var L = officeGate_(token, null), R = oB20R_(L), db = R.db, M = R.M; if (typeof job !== 'string' || !job || job.length > 40) oFail_('BADINPUT|job');
  var X = oChCtx_(db), j = X.jobs[job]; if (!j) oFail_('NOTFOUND');
  var C = oB20Ctx_(db), QJ = oB20QJ_(db), qn = blank(j.QuoteNo) ? '' : String(j.QuoteNo), q = qn ? X.quotes[qn] : null, mo = function (v) { return M ? r2(num(v)) : undefined; };
  var head = { no: job, cust: X.cust(j), st: String(j.Status || ''), type: String(j.JobType || ''), quote: qn, qst: q ? String(q.Status || '') : '', qsub: q ? oUncell_(q.Subject) : '', order: oUncell_(j.ClientWONo), okind: oUncell_(j.OrderKind), odate: oDay_(j.ClientWODate) };
  if (M && q) head.qtot = r2(num(q.Total));
  var pos = !db.hasTab('POs') ? [] : db.rows('POs').filter(function (p) { return !blank(p.PONo) && (oUncell_(p.JobNo) === job); }).map(function (p) { return { no: String(p.PONo), d: oDay_(p.PODate), sup: oUncell_((X.sups[String(p.SupID)] || {}).Name || p.SupID), rfq: oUncell_(p.RFQNo), st: String(p.Status || ''), tot: mo(p.Total) }; });
  var grns = !db.hasTab('StockIns') ? [] : db.rows('StockIns').filter(function (g) { return !blank(g.GRNNo) && String(g.Status) === 'Posted' && oB20EJ_(g, QJ) === job; }).map(function (g) { return { no: String(g.GRNNo), d: oDay_(g.InDate), code: String(g.ItemCode), q: num(g.Qty), sup: oUncell_((X.sups[String(g.SupID)] || {}).Name || g.SupID), bill: oUncell_(g.BillID), amt: blank(g.Amount) ? undefined : mo(g.Amount) }; });
  var prods = Object.keys(C.P20).filter(function (id) { return C.P20[id].job === job; }).map(function (id) { return oB20ProdOut_(C.P20[id], M, X); });
  var cg = (C.CG[job] || { lines: [] }).lines, chc = oStMap_(); cg.forEach(function (l) { chc[l.ch] = r2((chc[l.ch] || 0) + l.amt); });
  var chs = db.rows('Challans').filter(function (c) { return String(c.JobNo) === job && !blank(c.ChallanNo); }).map(function (c) { var o = { no: String(c.ChallanNo), kind: String(c.Kind || ''), d: oDay_(c.ChallanDate), st: String(c.Status || ''), src: oUncell_(c.MatSource) }; if (M && chc[o.no] != null) o.cogs = chc[o.no]; return o; });
  var P = oB11Pl_(db, job), pl = P.pl[job] || null, invs = pl ? pl.D.invs.map(function (i) { return { no: i.no, d: i.d, kind: i.kind, st: i.st, tot: mo(i.tot), bal: mo(i.bal) }; }) : [];
  var docs = oStMap_(); invs.forEach(function (i) { docs['INV|' + i.no] = 1; }); if (pl) pl.D.notes.forEach(function (x) { if (x.kind === 'Debit note') docs['DN|' + x.no] = 1; });
  if (qn) db.rows('Proformas').forEach(function (p) { if (String(p.QuoteNo) === qn && !blank(p.PINo)) docs['PI|' + String(p.PINo)] = 1; });
  var rc = oStMap_(); db.rows('Allocations').forEach(function (a) { var k = String(a.DocType) + '|' + String(a.DocNo); if (!docs[k] || blank(a.PayID)) return; var o = rc[String(a.PayID)] = rc[String(a.PayID)] || { no: String(a.PayID), docs: [], amt: 0 }; if (o.docs.indexOf(String(a.DocNo)) < 0) o.docs.push(String(a.DocNo)); o.amt = r2(o.amt + num(a.Amount)); });
  var PM = oStMap_(); db.rows('Payments').forEach(function (p) { if (!blank(p.PayID)) PM[String(p.PayID)] = p; });
  var rcs = Object.keys(rc).map(function (k) { var o = rc[k], p = PM[k] || {}; return { no: k, d: oDay_(p.PayDate), method: String(p.Method || ''), docs: o.docs, amt: mo(o.amt) }; }).filter(function (o) { return !M || Math.abs(o.amt) > 0.004; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  var out = { today: oDayOf_(R.env.now()), money: M, job: head, pos: pos, grns: grns, prods: prods, chs: chs, invs: invs, rcs: rcs };
  if (M) { var z = pl || { inc: 0, bills: 0, exp: 0, cogs: 0, cost: 0, pl: 0, pct: null }; out.pl = { inc: z.inc, bills: z.bills, exp: z.exp, cogs: z.cogs, cost: z.cost, pl: z.pl, pct: z.pct }; out.cogs = cg; }
  return out;
}
function officeTrProd(token, id) {
  var L = officeGate_(token, null), R = oB20R_(L), db = R.db, M = R.M; if (typeof id !== 'string' || !id || id.length > 40) oFail_('BADINPUT|id');
  var C = oB20Ctx_(db), o = C.P20[id]; if (!o) oFail_('NOTFOUND'); var X = oChCtx_(db), r = oB20ProdOut_(o, M, X), p = find(db.rows('Productions'), 'ProdID', id), fa = oB20Fa_(db, id);
  r.asset = fa ? String(fa.AssetID) : ''; r.canFa = oB19Can_(R.a); r.loc = o.loc; r.notes = oUncell_(p.Notes); r.kg = o.kg; if (M) r.rate = o.rate;
  var sup = function (s) { return oUncell_((X.sups[String(s)] || {}).Name || s || ''); };
  var G = db.hasTab('StockIns') ? db.rows('StockIns').filter(function (g) { return String(g.Status) === 'Posted'; }) : [];
  var POM = oStMap_(); if (db.hasTab('POs')) db.rows('POs').forEach(function (x) { if (!blank(x.PONo)) POM[String(x.PONo)] = x; });
  var PL = db.hasTab('POLines') ? db.rows('POLines') : [];
  r.ins = o.ins.map(function (x) { var y = { code: x.code, q: x.q }; if (M) { y.uc = x.uc; y.cost = x.cost; }
    y.src = G.filter(function (g) { return String(g.ItemCode) === x.code && oDay_(g.InDate) <= o.d; }).sort(function (a, b) { return oDay_(a.InDate) < oDay_(b.InDate) ? 1 : -1; }).slice(0, 5).map(function (g) { var s = { t: 'GRN', no: String(g.GRNNo), d: oDay_(g.InDate), q: num(g.Qty), sup: sup(g.SupID), bill: oUncell_(g.BillID) }; if (M && !blank(g.UnitCost)) s.uc = num(g.UnitCost); return s; })
      .concat(Object.keys(C.P20).filter(function (k) { return k !== id && C.P20[k].d <= o.d && C.P20[k].outs.some(function (z) { return z.code === x.code; }); }).slice(-3).map(function (k) { var z = C.P20[k].outs.filter(function (w) { return w.code === x.code; })[0], s = { t: 'PRD', no: k, d: C.P20[k].d, q: z.q }; if (M) s.uc = z.uc; return s; }))
      .concat(PL.filter(function (l) { var po = POM[String(l.PONo)]; return String(l.ItemCode) === x.code && num(l.QtyReceived) > 0 && po && String(po.Status) !== 'Cancelled'; }).slice(-3).map(function (l) { var po = POM[String(l.PONo)], s = { t: 'PO', no: String(l.PONo), d: oDay_(po.PODate), q: num(l.QtyReceived), sup: sup(po.SupID) }; if (M) s.uc = num(l.Rate); return s; }));
    return y; });
  if (M) r.dir = o.dir;
  var sold = []; Object.keys(C.CG).forEach(function (jn) { C.CG[jn].lines.forEach(function (l) { if (l.src === id) { var s = { job: jn, ch: l.ch, d: l.d, code: l.code, q: l.q }; if (M) s.amt = l.amt; sold.push(s); } }); }); r.sold = sold;
  if (M && oB20Lnk_(R.a) && !fa) { // what can be linked as a direct cost (not on another production, not a GRN bill)
    r.cand = { exps: !db.hasTab('Expenses') ? [] : db.rows('Expenses').filter(function (e) { return !blank(e.ExpID) && oB17St_(e) === 'Confirmed' && blank(e.ProdID); }).slice(-200).map(function (e) { return { id: String(e.ExpID), d: oDay_(e.ExpDate), what: oUncell_(e.Category) + (blank(e.Payee) ? '' : ' · ' + oUncell_(e.Payee)), job: oUncell_(e.JobNo), amt: r2(num(e.Amount)) }; }),
      bills: db.rows('Bills').filter(function (b) { return !blank(b.BillID) && String(b.Status) !== 'Cancelled' && blank(b.ProdID) && !C.BX[String(b.BillID)]; }).slice(-200).map(function (b) { return { id: String(b.BillID), d: oDay_(b.BillDate), what: sup(b.SupID) + (blank(b.SupplierInvNo) ? '' : ' · ' + oUncell_(b.SupplierInvNo)), job: oUncell_(b.JobNo), amt: r2(num(b.Amount)) }; }) };
  }
  return r;
}
// x = {t: 'PRD' | 'GRN' | 'PO' | 'BILL', id, for, job, quote}  (PO / BILL: Job = the PO's / bill's own job, set only when blank)
function officeTrTag(token, x) {
  officeGate_(token, null);
  return oStW_(token, oB20Fix_, function (env, db, L) {
    x = oAcObj_(x); var T = { PRD: ['Productions', 'ProdID', OB20_FOR_], GRN: ['StockIns', 'GRNNo', OB20_GFOR_], PO: ['POs', 'PONo', OB20_GFOR_], BILL: ['Bills', 'BillID', OB20_GFOR_] }[x.t]; if (!T) oFail_('BADINPUT|kind');
    var r = typeof x.id === 'string' && x.id.length <= 40 && db.hasTab(T[0]) ? find(db.rows(T[0]), T[1], x.id) : null; if (!r) oFail_('NOTFOUND');
    var st = String(r.Status || ''); if (x.t === 'PRD' || x.t === 'GRN' ? st !== 'Posted' : st === 'Cancelled') oFail_('STATE|' + st);
    if (x.t === 'PRD' && oB20Fa_(db, x.id)) oFail_('FALOCK');
    var was, now, set;
    if (x.t === 'PRD' || x.t === 'GRN') { var tg = oB20Tag_(db, x, T[2]); oB20Col_(db, T[0], OB20_COLS_[T[0]]); r = find(db.rows(T[0]), T[1], x.id);
      was = [oUncell_(r.ForKind), oUncell_(r.ForJob), oUncell_(r.ForQuote)].filter(Boolean).join(' '); set = tg; now = [tg.ForKind, tg.ForJob, tg.ForQuote].filter(Boolean).join(' '); }
    else { var k = typeof x.for === 'string' && T[2].indexOf(x.for) >= 0 ? x.for : oFail_('BADINPUT|for'), cur = oUncell_(r.JobNo); oB20Col_(db, T[0], 'ForKind'); r = find(db.rows(T[0]), T[1], x.id); was = (oUncell_(r.ForKind) + ' ' + cur).trim();
      if (k === 'Job') { var jn = oB17Job_(db, typeof x.job === 'string' ? x.job : ''); if (!jn) oFail_('BADINPUT|job'); if (cur && cur !== jn) oFail_('BADINPUT|job (on ' + cur + ')'); set = { ForKind: 'Job', JobNo: jn }; }
      else { if (cur) oFail_('BADINPUT|for (on job ' + cur + ')'); set = { ForKind: 'Own stock' }; }
      now = (set.ForKind + ' ' + (set.JobNo || '')).trim(); }
    oQeRate_(env, L); db.update(T[0], r, set);
    var w = oCtLog_(db, 'Trace tag', x.id, (was || '—') + ' → ' + now); return w ? { id: x.id, warn: w } : { id: x.id };
  });
}
// x = {prod, t: 'E' | 'B', id, on: true | false} — a direct cost of a production order (or taken off it)
function officeTrLink(token, x) {
  officeGate_(token, null);
  return oStW_(token, oB20Lnk_, function (env, db, L) {
    x = oAcObj_(x); var P20 = oB20Prods_(db), p = typeof x.prod === 'string' ? P20[x.prod] : null; if (!p) oFail_('NOTFOUND');
    if (oB20Fa_(db, x.prod)) oFail_('FALOCK');
    var T = x.t === 'E' ? ['Expenses', 'ExpID'] : x.t === 'B' ? ['Bills', 'BillID'] : oFail_('BADINPUT|kind');
    oB20Col_(db, T[0], 'ProdID'); var r = typeof x.id === 'string' && x.id.length <= 40 && db.hasTab(T[0]) ? find(db.rows(T[0]), T[1], x.id) : null; if (!r) oFail_('NOTFOUND');
    var cur = oUncell_(r.ProdID);
    if (x.on === true) { if (cur === x.prod) return { id: x.id, again: true }; if (cur) oFail_('LINKED|' + cur);
      if (x.t === 'E' ? oB17St_(r) !== 'Confirmed' : String(r.Status) === 'Cancelled') oFail_('STATE|' + String(r.Status || ''));
      if (x.t === 'B' && oB20BillX_(db, P20)[x.id]) oFail_('LINKED|stock'); }
    else if (x.on === false) { if (cur !== x.prod) return { id: x.id, again: true }; }
    else oFail_('BADINPUT|on');
    oQeRate_(env, L); db.update(T[0], r, { ProdID: x.on ? x.prod : '' });
    var w = oCtLog_(db, x.on ? 'Production cost linked' : 'Production cost unlinked', x.prod, x.id + ' · Tk ' + r2(num(r.Amount))); return w ? { id: x.id, warn: w } : { id: x.id };
  });
}
// rental fleet made -> one B19 asset (class SCF) at the production cost
function officeTrAsset(token, id) {
  officeGate_(token, null);
  return oB19W_(token, oB19Can_, function (env, db, L) {
    var P20 = oB20Prods_(db), o = typeof id === 'string' ? P20[id] : null; if (!o) oFail_('NOTFOUND');
    var had = oB20Fa_(db, id); if (had) return { id: String(had.AssetID), again: true };
    if (o.kind !== 'Rental fleet') oFail_('NOTFLEET'); if (!(o.tot > 0.004)) oFail_('NOCOST');
    oB20Col_(db, 'Assets', 'ProdID'); oB20Col_(db, 'Productions', OB20_COLS_.Productions);
    var one = o.outs.length === 1 ? o.outs[0] : null, nm = ('Made in ' + id + ': ' + o.outs.map(function (x) { return x.q + ' × ' + x.code; }).join(', ')).slice(0, 120);
    oQeRate_(env, L);
    var aid = oChFree_(db, 'Assets', 'AssetID', function () { return nextId(db, 'FASCF'); });
    db.insert('Assets', { AssetID: aid, Class: 'SCF', Name: oCell_(nm), Serial: '', PurchDate: oDayCell_(o.d), Cost: o.tot, Salvage: 0, OpenDep: 0, BillID: '', Location: o.loc, JobNo: '', ItemCode: one ? one.code : '', Qty: one && one.q === Math.floor(one.q) ? one.q : '',
      Notes: 'From production ' + id, Status: 'Active', MadeBy: oCell_(String(L.name || L.email)), Nonce: '', UpdatedAt: new Date(env.now()), ProdID: id });
    db.update('Productions', must(db, 'Productions', 'ProdID', id), { AssetID: aid });
    var w = oCtLog_(db, 'Asset added', aid, 'Scaffold (rental stock) · from ' + id + ' · Tk ' + o.tot); return w ? { id: aid, warn: w } : { id: aid };
  });
}
OFFICE_WEB_API_.push('officeTrList', 'officeTrJob', 'officeTrProd', 'officeTrTag', 'officeTrLink', 'officeTrAsset');

// ----------------------------------------------------------------- Batch 21 (30 Nov): default email texts by document and scope (+ print in black, cancel asked twice, quote photo tiles)
// Every Email box opens with the message already typed (officeEmailText); the person may change it before Send (o.body; the signature is added when sent).
// Texts = Settings keys below (HR › Settings › Email texts, Director); a blank key = the standard text here. {{tokens}} are filled from the document:
// Contact, Customer, Project, No, Ref, Date, DueDate, Amount, Vat (VAT line by the quote's mode), VatPct, Scope (line by quote type), Pay (cash / no-cash line),
// Validity, Kind, ByDate, Company. A line whose tokens are all empty is left out. RFQ: {{Contact}} stays in the box and becomes each supplier's contact person.
// officeEmailText(token, what, no) -> {text, key}   what = Quote | PI | Invoice | Receipt | Note | Challan | PO | RFQ (same rights as emailing it). Read only.
var OB21_EM_ = [ // [Settings key, label, standard text]
  ['EmailQuote', 'Quotation', 'Dear {{Contact}},\n\nPlease find attached our quotation {{No}} for {{Project}}.\n{{Scope}}\nTotal: {{Amount}} ({{Vat}}).\n{{Pay}}\nThe quotation is valid for {{Validity}} days. Please let us know if you have any questions, or send us your work order to go ahead.\n\nBest regards,'],
  ['EmailQuoteRev', 'Revised quotation', 'Dear {{Contact}},\n\nPlease find attached our revised quotation {{No}} for {{Project}}. It replaces our earlier quotation.\n{{Scope}}\nTotal: {{Amount}} ({{Vat}}).\n{{Pay}}\nThe quotation is valid for {{Validity}} days. Please let us know if you have any questions.\n\nBest regards,'],
  ['EmailPI', 'Proforma invoice (advance)', 'Dear {{Contact}},\n\nThank you for your order for {{Project}}. Please find attached our proforma invoice {{No}} for the advance of {{Amount}} ({{Vat}}).\n{{Pay}}\nWe will start mobilising once the advance is received.\n\nBest regards,'],
  ['EmailInvoice', 'Invoice', 'Dear {{Contact}},\n\nPlease find attached our invoice {{No}} dated {{Date}} for {{Project}}.\nAmount payable: {{Amount}} ({{Vat}}), due by {{DueDate}}.\n{{Pay}}\nPlease let us know if you have any questions.\n\nBest regards,'],
  ['EmailReceipt', 'Money receipt', 'Dear {{Contact}},\n\nThank you for your payment of {{Amount}} received on {{Date}}. Please find attached our money receipt {{No}} for your records.\n\nBest regards,'],
  ['EmailCN', 'Credit note', 'Dear {{Contact}},\n\nPlease find attached our credit note {{No}} for {{Amount}} against invoice {{Ref}} ({{Project}}). The amount owed on that invoice is reduced by this amount.\n\nBest regards,'],
  ['EmailDN', 'Debit note', 'Dear {{Contact}},\n\nPlease find attached our debit note {{No}} for {{Amount}} ({{Project}}) for equipment returned damaged or not returned, payable by {{DueDate}}.\n{{Pay}}\n\nBest regards,'],
  ['EmailChallan', 'Challan', 'Dear {{Contact}},\n\nPlease find attached our {{Kind}} challan {{No}} dated {{Date}} for {{Project}}. Please check the items against it and let us know of any difference.\n\nBest regards,'],
  ['EmailPO', 'Purchase order', 'Dear {{Contact}},\n\nPlease find attached our purchase order {{No}} for {{Amount}} ({{Vat}}). Kindly confirm the order and the delivery date.\n\nBest regards,'],
  ['EmailRFQ', 'Request for quotation', 'Dear {{Contact}},\n\nPlease find attached our request for quotation {{No}}. Kindly send us your best prices (excluding VAT), delivery time and price validity{{ByDate}}.\n\nBest regards,'],
  ['EmailScopeRental', 'Scope line — rental', 'This covers the hire of the scaffolding listed, invoiced monthly in advance from the date of delivery.'],
  ['EmailScopeSale', 'Scope line — sale', 'This covers the supply of the goods listed.'],
  ['EmailScopeProject', 'Scope line — project', 'This covers the scaffolding works described in the scope and terms.'],
  ['EmailScopeService', 'Scope line — service', 'This covers the services described in the scope and terms.'],
  ['EmailVatOn', 'VAT — on top', 'plus VAT {{VatPct}}'], ['EmailVatIncl', 'VAT — included', 'including VAT {{VatPct}}'], ['EmailNoVat', 'No VAT', 'no VAT'],
  ['EmailCash', 'Payment line — cash accepted', 'Payment by bank transfer, cheque, pay order or cash (against our official money receipt).'],
  ['EmailNoCash', 'Payment line — no cash', 'Payment by bank transfer, account payee cheque or pay order in the name of {{Company}}.']];
var OB21_TOK_ = ['Contact', 'Customer', 'Project', 'No', 'Ref', 'Date', 'DueDate', 'Amount', 'Vat', 'VatPct', 'Scope', 'Pay', 'Validity', 'Kind', 'ByDate', 'Company'];
function oB21Def_(k) { for (var i = 0; i < OB21_EM_.length; i++) if (OB21_EM_[i][0] === k) return OB21_EM_[i][2]; return ''; }
function oB21Get_(db, k) { var r = find(db.rows('Settings'), 'Key', k), v = r && r.Value != null ? oUncell_(r.Value).replace(/\r\n?/g, '\n').trim() : ''; return v || oB21Def_(k); }
function oB21Fill_(t, v) { // tokens -> values; a line whose tokens are all empty is dropped; unknown / missing values stay as typed ({{Contact}} for RFQs)
  return String(t).split('\n').map(function (ln) { var had = 0, got = 0, o = ln.replace(/\{\{(\w+)\}\}/g, function (m, k) { if (!Object.prototype.hasOwnProperty.call(v, k)) return m; had++; var x = v[k] == null ? '' : String(v[k]); if (x) got++; return x; });
    return had && !got && !o.replace(/[\s.,;:()\-–—]+/g, '') ? null : o; }).filter(function (x) { return x !== null; }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
function oB21Tk_(x) { return 'Tk ' + tk(num(x)).replace(/\.00$/, ''); }
function oB21Due_(db, d0, cust) { var n = oQDn_(d0); if (n == null) return ''; var pd = cust && !blank(cust.PaymentDays) && isFinite(num(cust.PaymentDays)) ? num(cust.PaymentDays) : num(S(db, 'PaymentDaysDefault', 30)); return oDayTxt_(oQDay_(n + pd)); }
function oB21Vat_(db, pct, incl) { var k = !(num(pct) > 0) ? 'EmailNoVat' : incl ? 'EmailVatIncl' : 'EmailVatOn'; return oB21Fill_(oB21Get_(db, k), { VatPct: pctTxt(pct) }); }
function oB21Q_(db, qn) { // the quote behind a document: project, type, VAT mode, cash
  var q = blank(qn) ? null : find(db.rows('Quotes'), 'QuoteNo', String(qn)), o = { q: q, project: '', type: '', cash: false, pct: 0, incl: false, att: '' };
  if (!q) return o;
  var s = blank(q.SiteID) ? null : find(db.rows('Sites'), 'SiteID', q.SiteID), t = null; try { t = quoteTotals(db, String(q.QuoteNo)); } catch (e) { t = null; }
  o.project = s && !blank(s.Project) ? oUncell_(s.Project).trim() : oUncell_(q.Subject).trim(); o.type = oQType_(q); o.cash = String(q.CashOK) === 'Yes'; o.att = oUncell_(q.Attention).trim();
  o.pct = t ? num(t.vatPct) : num(q.VATPct); o.incl = t ? !!t.incl : vatIncl_(q); o.t = t; return o;
}
function oB21JobQ_(db, jn) { var j = blank(jn) ? null : find(db.rows('Jobs'), 'JobNo', String(jn)); return j ? String(j.QuoteNo == null ? '' : j.QuoteNo) : ''; }
function oB21Pay_(db, cash) { return oB21Fill_(oB21Get_(db, cash ? 'EmailCash' : 'EmailNoCash'), { Company: co_(db).name }); }
function oB21Text_(db, what, no) { // -> {text, key}
  var co = co_(db), v = { Company: co.name }, k = '', cu = {}, Q = { project: '', type: '' };
  var cust = function (id) { return find(db.rows('Customers'), 'CustID', id) || {}; }, who = function (x) { return x || oUncell_(cu.ContactPerson).trim() || 'Sir / Madam'; };
  if (what === 'Quote') {
    var q = oQRow_(db, no), rev = num(q.Rev); Q = oB21Q_(db, String(q.QuoteNo)); cu = cust(q.CustID); k = rev > 0 ? 'EmailQuoteRev' : 'EmailQuote';
    v.No = String(q.QuoteNo) + (rev ? ' Rev ' + rev : ''); v.Amount = Q.t ? oB21Tk_(Q.t.total) : ''; v.Contact = who(Q.att); v.Date = oDayTxt_(oDay_(q.QuoteDate));
    v.Validity = String(qtHas_(q, 'ValidityDays') ? num(q.ValidityDays) : num(S(db, 'QuoteValidityDays', 30)));
    v.Scope = OB21_EM_.some(function (x) { return x[0] === 'EmailScope' + Q.type; }) ? oB21Get_(db, 'EmailScope' + Q.type) : '';
  } else if (what === 'PI') {
    var p = OAR_PDF_.PI[2](db, no); Q = oB21Q_(db, p.QuoteNo); cu = cust(p.CustID); k = 'EmailPI';
    v.No = String(p.PINo); v.Amount = oB21Tk_(p.Amount); v.Contact = who(Q.att); v.Date = oDayTxt_(oDay_(p.PIDate));
  } else if (what === 'Invoice') {
    var i = oArInv_(db, no), x = docInfo(db, 'INV', String(i.InvNo)); Q = oB21Q_(db, oB21JobQ_(db, i.JobNo)); cu = cust(i.CustID); k = 'EmailInvoice';
    v.No = String(i.InvNo); v.Amount = oB21Tk_(x.total); v.Contact = who(Q.att); v.Date = oDayTxt_(oDay_(i.InvDate)); v.DueDate = !blank(i.DueDate) ? oDayTxt_(oDay_(i.DueDate)) : oB21Due_(db, i.InvDate, cu); // the corrected due date when there is one
    Q.pct = num(i.VATPct); Q.incl = vatIncl_(i);
  } else if (what === 'Receipt') {
    var r = oArRc_(db, no); cu = cust(r.PartyID); k = 'EmailReceipt'; v.No = String(r.PayID); v.Amount = oB21Tk_(r.Amount); v.Contact = who(''); v.Date = oDayTxt_(oDay_(r.PayDate));
  } else if (what === 'Note') {
    var n = oB12Row_(db, no), cn = String(n.Kind) === 'CN'; Q = oB21Q_(db, oB21JobQ_(db, n.JobNo)); cu = cust(n.CustID); k = cn ? 'EmailCN' : 'EmailDN';
    v.No = String(n.NoteNo); v.Amount = oB21Tk_(noteTotal_(n)); v.Contact = who(Q.att); v.Ref = oUncell_(n.InvNo); v.Date = oDayTxt_(oDay_(n.NoteDate)); if (!cn) v.DueDate = oB21Due_(db, n.NoteDate, cu);
  } else if (what === 'Challan') {
    var c = oChRow_(db, no); Q = oB21Q_(db, blank(c.JobNo) ? c.QuoteNo : oB21JobQ_(db, c.JobNo)); cu = Q.q ? cust(Q.q.CustID) : {}; k = 'EmailChallan';
    v.No = String(c.ChallanNo); v.Kind = String(c.Kind || '').toLowerCase(); v.Contact = who(Q.att); v.Date = oDayTxt_(oDay_(c.ChallanDate));
  } else if (what === 'PO') {
    var po = find(db.rows('POs'), 'PONo', no); if (!po || blank(po.PONo)) oFail_('NOTFOUND'); cu = find(db.rows('Suppliers'), 'SupID', po.SupID) || {}; k = 'EmailPO';
    var sub = r2(sum(db.rows('POLines').filter(function (l) { return String(l.PONo) === String(po.PONo); }), function (l) { return r2(num(l.Qty) * num(l.Rate)); }));
    v.No = String(po.PONo); v.Amount = sub > 0 ? oB21Tk_(r2(sub + r2(sub * num(po.VATPct)))) : ''; v.Vat = oB21Vat_(db, po.VATPct, false); v.Contact = who(''); v.Date = oDayTxt_(oDay_(po.PODate));
  } else if (what === 'RFQ') {
    var f = oB10Rfq_(db, no), due = oDay_(f.DueDate); k = 'EmailRFQ'; v.No = String(f.RFQNo); v.ByDate = due ? ' by ' + oDayTxt_(due) : ''; v.Date = oDayTxt_(oDay_(f.RFQDate));
  } else oFail_('BADINPUT|document');
  if (what !== 'PO' && what !== 'RFQ') { v.Customer = oUncell_(cu.Name); v.Project = Q.project || oUncell_(cu.Name) || 'your project'; if (!('Vat' in v)) v.Vat = oB21Vat_(db, Q.pct, Q.incl); v.Pay = oB21Pay_(db, Q.cash); v.VatPct = pctTxt(Q.pct); }
  OB21_TOK_.forEach(function (t) { if (!(t in v) && t !== 'Contact') v[t] = ''; });
  return { text: oB21Fill_(oB21Get_(db, k), v), key: k };
}
function oB21Body_(o) { // the message typed in the Email box (null = none: the old note path)
  if (!o || o.body == null) return null;
  if (typeof o.body !== 'string' || o.body.length > 4000) oFail_('BADINPUT|message');
  var s = o.body.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim(); if (!s) oFail_('BADINPUT|message'); return s;
}
function officeEmailText(token, what, no) {
  var L = officeGate_(token, null), a = oAcc_(L), env = oEnv_(), db = env.db(); if (!db) oFail_('BUSY');
  var can = what === 'Quote' ? oQCan_ : what === 'PO' || what === 'RFQ' ? oB10Can_ : what === 'PI' ? OAR_PDF_.PI[4] : what === 'Challan' ? function (x) { return oChCan_(x, String(oChRow_(db, no).Kind)); } : ['Invoice', 'Receipt', 'Note'].indexOf(what) >= 0 ? oArCan_ : oFail_('BADINPUT|document');
  if (typeof no !== 'string' || !no || no.length > 60) oFail_('NOTFOUND');
  if (!can(a)) oFail_('NOACCESS');
  return oB21Text_(db, what, no);
}
OFFICE_WEB_API_.push('officeEmailText');
OB21_EM_.forEach(function (e) { OB15_F_.push([e[0], 'mail', e[1], 'm', 0, 2000, e[0].indexOf('EmailScope') === 0 ? 'Used as {{Scope}} in the quote texts.' : /Vat$|NoVat|VatOn|VatIncl/.test(e[0]) ? 'Used as {{Vat}}.' : /Cash$/.test(e[0]) ? 'Used as {{Pay}}.' : 'Blank = the standard text. Fields: ' + OB21_TOK_.filter(function (t) { return t !== 'VatPct'; }).map(function (t) { return '{{' + t + '}}'; }).join(' ') + '.']); });

// ----------------------------------------------------------------- self-test (in memory; real logins untouched)
if (typeof selfTestAllParts_ === 'function') {
  var OF_parts0_ = selfTestAllParts_;
  selfTestAllParts_ = function () { return OF_parts0_().concat([['OF', selfTestOffice()]]); };
}
function oMemEnv_() {
  var store = {}, cache = {}, t = { now: 1.8e12 }, seq = 0;
  return {
    store: store, clock: t,
    get: function (k) { try { return store[k] ? JSON.parse(store[k]) : null; } catch (e) { return null; } },
    put: function (k, o) { store[k] = JSON.stringify(o); },
    del: function (k) { delete store[k]; },
    keys: function () { return Object.keys(store); },
    now: function () { return t.now; },
    rand: function () { seq++; var s = ''; while (s.length < 64) s += ((seq * 2654435761 + s.length * 40503) >>> 0).toString(16); return s.slice(0, 64); },
    sha: function (s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return 'h' + h.toString(36); },
    bytes: function (s) { s = String(s); var b = []; for (var i = 0; i < s.length; i++) b.push((s.charCodeAt(i) & 255) << 24 >> 24); return b; },
    hmac: function (v, k) { var h = 5381, out = []; var a = k.concat([7]).concat(v); for (var i = 0; i < a.length; i++) h = ((h * 33) ^ (a[i] & 255)) >>> 0;
      for (var j = 0; j < 32; j++) { h = (h * 1103515245 + 12345) >>> 0; out.push((h >>> 16 & 255) << 24 >> 24); } return out; },
    b64: function (b) { return 'b' + b.map(function (x) { return (x & 255).toString(16); }).join(''); },
    cache: cache,
    cget: function (k) { var c = cache[k]; return c && c.exp > t.now ? JSON.parse(c.v) : null; },
    cput: function (k, o, sec) { cache[k] = { v: JSON.stringify(o), exp: t.now + sec * 1000 }; },
    cdel: function (k) { delete cache[k]; },
    lock: function (fn) { return fn(); },
    who: function () { return t.who || { active: 'owner@test.com', effective: 'owner@test.com' }; },
    triggerIds: function () { return t.trig || ['7654321']; },
    db: function () { return t.db || null; }
  };
}
function selfTestOffice() {
  var pass = 0, fail = 0, log = [];
  var eq = function (n, got, want) { if (got === want) pass++; else { fail++; log.push('FAIL ' + n + ': got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); } };
  var err = function (fn) { try { fn(); return 'no error'; } catch (e) { return e.message; } };
  var keep = OFFICE_ENV_, keepIt = OFFICE_CFG_.kdfIters, keepPm = OFFICE_CFG_.maxPerMin, env = oMemEnv_(); OFFICE_ENV_ = env; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  try {
    var H = 36e5, D = 864e5, M = 60000;
    eq('O1 add login', oSaveLogin_(env, { email: ' Jamal@Test.com ', name: 'Jamal Uddin', role: 'admin', password: 'GoodPass1' }).level, 'Director');
    eq('O2 bad role refused', /Role must be/.test(err(function () { oSaveLogin_(env, { email: 'x@test.com', name: 'X', role: 'Boss', password: 'GoodPass1' }); })), true);
    eq('O3 short password refused', /at least 8/.test(err(function () { oSaveLogin_(env, { email: 'x@test.com', name: 'X', role: 'Field', password: 'short' }); })), true);
    eq('O4 bad email refused', /valid email/.test(err(function () { oSaveLogin_(env, { email: 'nope', name: 'X', role: 'Field', password: 'GoodPass1' }); })), true);
    eq('O5 new login needs a password', /password is needed/.test(err(function () { oSaveLogin_(env, { email: 'y@test.com', name: 'Y', role: 'Field' }); })), true);
    oSaveLogin_(env, { email: 'site1@test.com', name: 'Site One', role: 'Field', password: 'SitePass1' });
    var r = officeLogin('JAMAL@test.com ', 'GoodPass1', false);
    eq('O6 sign in (case / spaces ignored)', /^[a-f0-9]{64}$/.test(r.token) && r.user.level === 'Director', true);
    eq('O7 public user has no secrets', JSON.stringify(r.user).indexOf('hash') < 0 && JSON.stringify(r.user).indexOf('salt') < 0, true);
    eq('O8 password not stored as text', JSON.stringify(env.store).indexOf('GoodPass1') < 0, true);
    eq('O9 me', officeMe(r.token).email, 'jamal@test.com');
    eq('O10 wrong password', err(function () { officeLogin('jamal@test.com', 'nope', false); }), 'BAD|4');
    eq('O11 unknown email looks the same', err(function () { officeLogin('ghost@test.com', 'whatever1', false); }), 'BAD|4');
    eq('O12 good sign-in clears the count', !!officeLogin('jamal@test.com', 'GoodPass1', false).token && !env.cget('OF:jamal@test.com'), true);
    for (var i = 0; i < 4; i++) err(function () { officeLogin('site1@test.com', 'bad', false); });
    eq('O13 5th wrong locks 15 min', err(function () { officeLogin('site1@test.com', 'bad', false); }), 'LOCKED|15');
    eq('O14 right password while locked', err(function () { officeLogin('site1@test.com', 'SitePass1', false); }), 'LOCKED|15');
    env.clock.now += 14 * M;
    eq('O15 minutes left counts down', err(function () { officeLogin('site1@test.com', 'SitePass1', false); }), 'LOCKED|1');
    env.clock.now += 2 * M;
    eq('O16 lock ends after 15 min', oAccText_(officeLogin('site1@test.com', 'SitePass1', false).user.depts), 'PS Staff, YW View');
    var s1 = officeLogin('site1@test.com', 'SitePass1', true).token;
    oSaveLogin_(env, { email: 'site1@test.com', status: 'Blocked' });
    eq('O17 block ends sessions', err(function () { officeMe(s1); }), 'NOSESSION');
    eq('O18 blocked + right password', err(function () { officeLogin('site1@test.com', 'SitePass1', false); }), 'BLOCKED');
    eq('O19 blocked + wrong password says nothing', err(function () { officeLogin('site1@test.com', 'wrongpass', false); }), 'BAD|4');
    oSaveLogin_(env, { email: 'site1@test.com', status: 'Active' });
    eq('O20 unblock does not revive old session', err(function () { officeMe(s1); }), 'NOSESSION');
    var s2 = officeLogin('site1@test.com', 'SitePass1', false).token;
    oSaveLogin_(env, { email: 'site1@test.com', password: 'NewPass12' });
    eq('O21 password reset ends sessions', err(function () { officeMe(s2); }), 'NOSESSION');
    eq('O22 old password no longer works', err(function () { officeLogin('site1@test.com', 'SitePass1', false); }), 'BAD|4');
    eq('O23 new password works', officeLogin('site1@test.com', 'NewPass12', false).user.email, 'site1@test.com');
    var a = officeLogin('jamal@test.com', 'GoodPass1', false).token, k = officeLogin('jamal@test.com', 'GoodPass1', true).token;
    env.clock.now += 8 * H - 1000; eq('O24 short session alive at 8 h', officeMe(a).level, 'Director');
    env.clock.now += 2000; eq('O25 short session ends after 8 h', err(function () { officeMe(a); }), 'NOSESSION');
    env.clock.now += 29 * D - 8 * H; eq('O26 keep session alive at 29 days', officeMe(k).level, 'Director');
    env.clock.now += 2 * D; eq('O27 keep session ends after 30 days', err(function () { officeMe(k); }), 'NOSESSION');
    var g = officeLogin('site1@test.com', 'NewPass12', false).token;
    eq('O28 gate lets the right department + level in', officeGate_(g, { dept: 'PS', level: 2 }).email + ':' + officeGate_(g, { dept: 'YW' }).email, 'site1@test.com:site1@test.com');
    eq('O29 gate keeps others out (other dept, higher level, money)', [err(function () { officeGate_(g, { dept: 'AC' }); }), err(function () { officeGate_(g, { dept: 'YW', level: 2 }); }), err(function () { officeGate_(g, { dept: 'PS', money: true }); })].join(','), 'NOACCESS,NOACCESS,NOACCESS');
    oSaveLogin_(env, { email: 'site1@test.com', role: 'Yard' });
    eq('O30 role change ends sessions', err(function () { officeMe(g); }), 'NOSESSION');
    eq('O31 junk token', err(function () { officeMe('abc'); }), 'NOSESSION');
    eq('O32 made-up token', err(function () { officeMe(new Array(65).join('a')); }), 'NOSESSION');
    var lo = officeLogin('jamal@test.com', 'GoodPass1', false).token; officeLogout(lo);
    eq('O33 sign out ends session', err(function () { officeMe(lo); }), 'NOSESSION');
    oSaveLogin_(env, { email: 'twin@test.com', name: 'Twin', role: 'Viewer', password: 'GoodPass1' });
    eq('O34 same password, different hash', env.get('OL:twin@test.com').hash !== env.get('OL:jamal@test.com').hash, true);
    env.clock.now += 40 * D; officeLogin('jamal@test.com', 'GoodPass1', false);
    eq('O35 old sessions swept on sign-in', env.keys().filter(function (x) { return x.indexOf('OS:') === 0; }).length, 1);
    eq('O36 list logins', oListLogins_(env).map(function (x) { return x.email + ':' + x.status; }).join(','), 'jamal@test.com:Active,site1@test.com:Active,twin@test.com:Active');
    var pw = oMakePassword_(env);
    eq('O37 made password 10 readable chars', /^[A-HJ-NP-Za-km-z2-9]{10}$/.test(pw), true);
    eq('O38 empty password refused', err(function () { officeLogin('jamal@test.com', '', false); }), 'BAD|5');
    eq('O39 bad status refused', /Active or Blocked/.test(err(function () { oSaveLogin_(env, { email: 'jamal@test.com', status: 'Gone' }); })), true);
    eq('O40 name kept when blank', oSaveLogin_(env, { email: 'jamal@test.com', name: '', role: '' }).name, 'Jamal Uddin');
    // --- CodeRabbit fixes (PR #7)
    var J = env.get('OL:jamal@test.com');
    eq('O41 hash is PBKDF2 with its params stored', J.alg === 'pbkdf2-sha256' && J.iters === 3 && J.hash === oPbkdf2_(env, 'GoodPass1', J.salt, 3), true);
    var old = { email: 'old@test.com', name: 'Old', role: 'Viewer', status: 'Active', salt: 's1', epoch: 0, created: 0, last: 0 };
    old.hash = oHash_(env, 's1', 'OldPass12'); env.put('OL:old@test.com', old);
    eq('O42 old v1 hash still signs in', officeLogin('old@test.com', 'OldPass12', false).user.email, 'old@test.com');
    eq('O43 ... and is upgraded to PBKDF2', env.get('OL:old@test.com').alg === 'pbkdf2-sha256' && officeLogin('old@test.com', 'OldPass12', false).user.level === 'View', true);
    for (var u = 0; u < 30; u++) err(function () { officeLogin('nobody' + u + '@test.com', 'whatever1', false); });
    eq('O44 unknown addresses leave nothing in the property store', env.keys().filter(function (x) { return x.indexOf('OF:') === 0; }).length, 0);
    for (var w = 0; w < 3; w++) err(function () { officeLogin('twin@test.com', 'bad', false); });
    env.clock.now += 16 * M;
    eq('O45 wrong-try count expires after 15 min', err(function () { officeLogin('twin@test.com', 'bad', false); }), 'BAD|4');
    eq('O46 password over 200 chars refused on save', /at most 200/.test(err(function () { oSaveLogin_(env, { email: 'twin@test.com', password: new Array(202).join('a') }); })), true);
    eq('O47 password of 200 chars saves and signs in', (oSaveLogin_(env, { email: 'twin@test.com', password: new Array(201).join('b') }), officeLogin('twin@test.com', new Array(201).join('b'), false).user.name), 'Twin');
    eq('O48 unknown email does the same hashing work', (function () { var n = 0, h0 = env.hmac; env.hmac = function (v, k) { n++; return h0(v, k); };
      try { err(function () { officeLogin('ghost2@test.com', 'whatever1', false); }); var a = n; n = 0; err(function () { officeLogin('jamal@test.com', 'whatever1', false); }); return a === n && a === 3; } finally { env.hmac = h0; } })(), true);
    // --- CodeRabbit round 2 (PR #7)
    for (var x5 = 0; x5 < 5; x5++) err(function () { officeLogin('twin@test.com', 'bad', false); });
    for (var ck in env.cache) delete env.cache[ck]; // cache evicted
    eq('O53 lock of a registered login survives cache loss', err(function () { officeLogin('twin@test.com', new Array(201).join('b'), false); }), 'LOCKED|15');
    eq('O54 ... kept in its own login record', !!(env.get('OL:twin@test.com').fails || {}).until && env.keys().filter(function (q) { return q.indexOf('OF:') === 0; }).length === 0, true);
    oSaveLogin_(env, { email: 'twin@test.com', password: 'TwinPass12' });
    eq('O55 password reset clears the lock', officeLogin('twin@test.com', 'TwinPass12', false).user.name, 'Twin');
    env.clock.now += 16 * M; // jamal's wrong try from O48 expires
    eq('O56 parallel guesses: at most 5 password checks', (function () { var n = 0, h0 = env.hmac, inner = false, res = [];
      env.hmac = function (v, k) { n++; if (!inner) { inner = true; for (var p = 0; p < 6; p++) res.push(err(function () { officeLogin('jamal@test.com', 'guess' + p, false); })); } return h0(v, k); };
      try { res.unshift(err(function () { officeLogin('jamal@test.com', 'guess', false); })); } finally { env.hmac = h0; }
      return n / 3 + ':' + res.join(','); })(), '5:LOCKED|15,BAD|3,BAD|2,BAD|1,LOCKED|15,LOCKED|15,LOCKED|15');
    env.clock.now += 16 * M;
    eq('O57 password check runs outside the lock', (function () { var held = false, bad = 0, l0 = env.lock, h0 = env.hmac;
      env.lock = function (fn) { held = true; try { return fn(); } finally { held = false; } };
      env.hmac = function (v, k) { if (held) bad++; return h0(v, k); };
      try { officeLogin('jamal@test.com', 'GoodPass1', false); err(function () { officeLogin('ghost3@test.com', 'whatever1', false); }); } finally { env.lock = l0; env.hmac = h0; }
      return bad; })(), 0);
    eq('O58 password changed during the check is refused', (function () { var h0 = env.hmac, done = false;
      env.hmac = function (v, k) { if (!done) { done = true; oSaveLogin_(env, { email: 'old@test.com', password: 'Changed123' }); } return h0(v, k); };
      try { return err(function () { officeLogin('old@test.com', 'OldPass12', false); }); } finally { env.hmac = h0; } })(), 'BAD|5');
    var tk = [];
    for (var y = 0; y < 7; y++) { env.clock.now += 1000; tk.push(officeLogin('old@test.com', 'Changed123', true).token); }
    eq('O59 at most 5 sessions per login, newest kept', env.keys().filter(function (q) { var o = q.indexOf('OS:') === 0 && env.get(q); return o && o.email === 'old@test.com'; }).length + ':' + err(function () { officeMe(tk[1]); }) + ':' + officeMe(tk[6]).email, '5:NOSESSION:old@test.com');
    oSaveLogin_(env, { email: 'old@test.com', role: 'Field' });
    eq('O60 role change removes its sessions from the store', env.keys().filter(function (q) { var o = q.indexOf('OS:') === 0 && env.get(q); return o && o.email === 'old@test.com'; }).length, 0);
    // --- own fail pass (16 Nov, before deploy)
    var d0 = OFFICE_DEPTH_, ran = 0, G = {
      uiInit: function () { ran++; return 'all customers'; }, uiDo: function (a) { ran++; return a; }, appSweep: function () { ran++; return 'swept'; },
      officeMe: function (t) { return officeSession_(t); }, outer: function () { return G.uiInit(); }, boom: function () { throw new Error('x'); },
      helper_: function () { ran++; }, Db: function () { this.k = 1; }
    };
    G.Db.prototype.rows = function () { return 1; };
    G.officeLogin = function () { return G.uiInit(); }; // a web API that calls on (depth > 0)
    var who0 = env.who, nW = oGuardAll_(G), anon = { active: '', effective: 'owner@test.com' };
    OFFICE_DEPTH_ = 0;
    try {
      env.clock.who = anon;
      eq('O61 anonymous web caller cannot run a sheet function', err(function () { G.uiInit(); }) + ':' + err(function () { G.uiDo({ action: 'chequeDishonoured' }); }) + ':' + ran, 'NOACCESS:NOACCESS:0');
      eq('O62 web API stays open (its own session check answers)', err(function () { G.officeMe('junk'); }), 'NOSESSION');
      eq('O63 calls made inside a web API call are not blocked', G.officeLogin() + ':' + ran, 'all customers:1');
      eq('O64 trigger handler: anonymous / forged triggerUid refused, real trigger event runs', [err(function () { G.appSweep(); }), err(function () { G.appSweep({ triggerUid: '1234567' }); }), G.appSweep({ triggerUid: '7654321', authMode: 'FULL' })].join(','), 'NOACCESS,NOACCESS,swept');
      eq('O65 depth back to 0 after an error', (err(function () { env.clock.who = null; G.boom(); }), OFFICE_DEPTH_), 0);
      env.clock.who = { active: 'other@gmail.com', effective: 'owner@test.com' };
      eq('O66 another Google account is refused too', err(function () { G.uiInit(); }), 'NOACCESS');
      env.clock.who = { active: 'Owner@Test.com', effective: 'owner@test.com' };
      eq('O67 the owner (sheet menu / panel / editor) passes', G.uiInit(), 'all customers');
      env.clock.who = { active: 'ed@test.com', effective: 'ed@test.com' };
      eq('O68 a sheet editor running the script as themself passes', G.uiDo(5), 5);
      env.clock.who = { active: '', effective: '' };
      eq('O69 blank on both sides is refused', err(function () { G.uiInit(); }), 'NOACCESS');
      env.who = function () { throw new Error('no Session'); };
      eq('O70 Session error = refused', err(function () { G.uiInit(); }), 'NOACCESS');
      env.who = who0; env.clock.who = null;
      env.clock.who = anon;
      eq('O71 constructor wrapped: plain anonymous call refused', err(function () { G.Db(); }), 'NOACCESS');
      env.clock.who = null;
      var c = new G.Db();
      eq('O80 ... new still works (prototype, instanceof); private left alone; wrapped once', nW + ':' + !G.helper_.officeRaw_ + ':' + c.rows() + ':' + (c instanceof G.Db) + ':' + c.k + ':' + oGuardAll_(G), '8:true:1:true:1:0');
      eq('O81 wrappers keep their names', G.appSweep.name + ',' + G.uiInit.name, 'appSweep,uiInit');
      var G2 = { onOpen: function (e) { ran++; return 'menu'; }, onEdit: function (e) { ran++; return 'edit'; } }; oGuardAll_(G2); env.clock.who = anon;
      var fakeSs = { getId: function () { return 'x'; } }, fakeRange = { getSheet: function () { return {}; } };
      eq('O82 onOpen / onEdit from a web page (JSON event) refused; real event objects run', [err(function () { G2.onOpen({ source: { getId: 'x' } }); }), err(function () { G2.onEdit({ range: 'A1', value: 'x' }); }), G2.onOpen({ source: fakeSs }), G2.onEdit({ range: fakeRange })].join(','), 'NOACCESS,NOACCESS,menu,edit');
      env.clock.who = null;
    } finally { OFFICE_DEPTH_ = d0; env.clock.who = null; }
    eq('O72 every public function of this project is guarded (this file is last)', oUnguarded_(OFFICE_G_).join(',') || 'all', 'all');
    eq('O73 each web API (except doGet / login / logout) checks the session first (officeGate_ / officeSession_, or oAdmin_ = gate in the lock)', OFFICE_WEB_API_.filter(function (k) {
      var f = OFFICE_G_[k]; f = f && (f.officeRaw_ || f); return ['doGet', 'officeLogin', 'officeLogout'].indexOf(k) < 0 && !/^function \w+\(token[^)]*\) \{\s*(return oAdmin_\(token,|(var L = )?officeGate_\(token,|return oPublic_\(officeSession_\(token\)\))/.test(String(f)); }).join(',') || 'ok', 'ok');
    eq('O124 oAdmin_ runs the Director gate first', /^function oAdmin_\(token, fn, read\) \{\s*var env = oEnv_\(\), run = function \(\) \{ var me = officeGate_\(token, OFFICE_ADMIN_\);/.test(String(oAdmin_.officeRaw_ || oAdmin_)) && OFFICE_ADMIN_.dept === 'HR' && OFFICE_ADMIN_.level === 4, true);
    eq('O79 the guard really took (names resolve to the wrappers)', [doGet, officeMe, officeLogin, selfTestOffice, typeof uiInit === 'function' ? uiInit : doGet, typeof uiDo === 'function' ? uiDo : doGet].every(function (f) { return !!f.officeRaw_; }), true);
    (function () { var d1 = OFFICE_DEPTH_; OFFICE_DEPTH_ = 0; OFFICE_G_.zzLateFile = function () { return 1; };
      try { eq('O83 a public function after this file: web API fails closed', err(function () { officeMe('x'); }), 'NOACCESS'); }
      finally { delete OFFICE_G_.zzLateFile; OFFICE_DEPTH_ = d1; }
      eq('O84 ... and opens again once it is gone', (OFFICE_DEPTH_ = 0, err(function () { officeMe('x'); })) + (OFFICE_DEPTH_ = d1, ''), 'NOSESSION'); })();
    OFFICE_CFG_.maxPerMin = 3; env.clock.now = Math.ceil(env.clock.now / 6e4) * 6e4 + 1000;
    eq('O85 at most 3 (test limit) password checks a minute in total, then BUSY; next minute open again', [err(function () { officeLogin('a1@test.com', 'x1', false); }), err(function () { officeLogin('a2@test.com', 'x1', false); }), err(function () { officeLogin('a3@test.com', 'x1', false); }),
      err(function () { officeLogin('jamal@test.com', 'GoodPass1', false); }), (env.clock.now += 6e4, officeLogin('jamal@test.com', 'GoodPass1', false).user.name)].join(','), 'BAD|4,BAD|4,BAD|4,BUSY|1,Jamal Uddin');
    eq('O86 the total counter is one Script Properties record (none in the cache)', JSON.stringify(env.get('OT')) + ':' + Object.keys(env.store).filter(function (q) { return q.indexOf('OT') === 0; }).length + ':' + (env.cget('OT:' + Math.floor(env.clock.now / 6e4)) == null), '{"m":' + Math.floor(env.clock.now / 6e4) + ',"n":1}:1:true');
    eq('O87 counter read, BUSY check and +1 happen inside the lock', (function () { var held = false, bad = 0, l0 = env.lock, g0 = env.get, p0 = env.put;
      env.lock = function (fn) { held = true; try { return fn(); } finally { held = false; } };
      env.get = function (k) { if (k === 'OT' && !held) bad++; return g0(k); }; env.put = function (k, o) { if (k === 'OT' && !held) bad++; return p0(k, o); };
      try { err(function () { officeLogin('a4@test.com', 'x1', false); }); err(function () { officeLogin('a5@test.com', 'x1', false); }); } finally { env.lock = l0; env.get = g0; env.put = p0; }
      return bad + ':' + env.get('OT').n; })(), '0:3');
    eq('O88 a broken counter record resets instead of blocking', (env.put('OT', 'junk'), officeLogin('jamal@test.com', 'GoodPass1', false).user.name + ':' + env.get('OT').n), 'Jamal Uddin:1');
    OFFICE_CFG_.maxPerMin = 1e9;
    // --- W2 Users & access (department + level), fresh store
    (function () {
      var e2 = oMemEnv_(); OFFICE_ENV_ = e2; var D = oDir_(), j = JSON.stringify;
      var add = function (em, nm, acc) { oSaveLogin_(e2, { email: em, name: nm, depts: acc, password: 'GoodPass1' }); return officeLogin(em, 'GoodPass1', false).token; };
      var live = function (em) { return oLive_(e2, e2.now())[em] || 0; };
      eq('O89 access check: valid / invalid', [j(oAccClean_({ SC: 1, AC: 2, PS: 0 })), oIsDir_(oAccClean_(D)), oAccClean_({ SC: 4 }), oAccClean_({ SC: 5 }), oAccClean_({ SC: 1.5 }), oAccClean_({ SC: '2' }), oAccClean_({ XX: 1 }),
        oAccClean_([1]), oAccClean_({}), oAccClean_({ SC: 0 }), oAccClean_(JSON.parse('{"__proto__":{"SC":1}}')), oAccClean_(JSON.parse('{"constructor":1}')), oAccClean_(null), oAccClean_('SC')].join('|'),
        '{"SC":1,"AC":2}|true||||||||||||');
      eq('O90 old roles map exactly', OFFICE_ROLES_.map(function (r) { return r + '=' + oAccText_(oAcc_({ role: r })); }).join(';') + ';' + j(oAcc_({ role: '__proto__' })) + j(oAcc_({ role: 'constructor' })) + j(oAcc_(null)),
        'Admin=Director;Accounts=SC View, PR Staff, AC Staff;Viewer=SC View, PS View, AC View;Yard=PS View, YW Staff;Field=PS Staff, YW View;{}{}{}');
      eq('O91 prices / amounts only for SC, PR, AC and Directors', [oCanSeeMoney_({ SC: 1 }), oCanSeeMoney_({ PR: 1 }), oCanSeeMoney_({ AC: 3 }), oCanSeeMoney_(D), oCanSeeMoney_({ PS: 3, YW: 3, HR: 3, QH: 3 }), oCanSeeMoney_({})].join(','), 'true,true,true,true,false,false');
      var tJ = add('jamal@t.com', 'Jamal Uddin', D), tA = add('acc@t.com', 'Accounts', { AC: 2, PR: 2, SC: 1 }), tH = add('hr@t.com', 'HR Head', { HR: 3, QH: 3 }), tS = add('site@t.com', 'Site', { PS: 2, YW: 1 });
      var me = officeMe(tS);
      eq('O92 me: departments, level, money; no secrets', j(me.depts) + ':' + me.level + ':' + me.money + ':' + (j(me).indexOf('hash') < 0 && j(me).indexOf('salt') < 0 && j(me).indexOf('epoch') < 0), '{"PS":2,"YW":1}:Staff:false:true');
      var API = ['officeUsersList', 'officeStaffList', 'officeUserSave', 'officeUserReset', 'officeUserBlock', 'officeUserSignOutAll'], call = function (fn, t) { var f = OFFICE_G_[fn]; f = f.officeRaw_ || f; return err(function () { f(t, 'acc@t.com', true); }); };
      eq('O93 the 6 admin calls: no / junk / forged token -> NOSESSION', API.map(function (f) { return call(f) + call(f, 'x') + call(f, new Array(65).join('b')); }).join(','), API.map(function () { return 'NOSESSIONNOSESSIONNOSESSION'; }).join(','));
      eq('O94 ... Head of HR, Accounts, Site -> NOACCESS (Directors only)', API.map(function (f) { return call(f, tH) + call(f, tA) + call(f, tS); }).join(','), API.map(function () { return 'NOACCESSNOACCESSNOACCESS'; }).join(','));
      eq('O95 ... and on the web API list', API.every(function (f) { return OFFICE_WEB_API_.indexOf(f) >= 0; }), true);
      var L0 = officeUsersList(tJ), rS = L0.rows.filter(function (x) { return x.email === 'site@t.com'; })[0];
      eq('O96 list: me, rows, Enabled, sessions, depts, nothing secret', L0.me + ':' + L0.rows.length + ':' + rS.status + ':' + rS.sessions + ':' + j(rS.depts) + ':' + rS.last + ':' + /hash|salt|fails|epoch|"pw/.test(j(L0)), 'jamal@t.com:4:Enabled:1:{"PS":2,"YW":1}:' + e2.now() + ':false');
      var n1 = officeUserSave(tJ, { email: ' New@T.com ', name: '  New   Person ', depts: { SC: 2, PS: 1 }, staff: 'STF-003', isNew: true });
      eq('O97 add: password 10 readable chars, shown once (not stored as text), signs in', /^[A-HJ-NP-Za-km-z2-9]{10}$/.test(n1.password) + ':' + (j(e2.store).indexOf(n1.password) < 0) + ':' + officeLogin('new@t.com', n1.password, false).user.name + ':' + e2.get('OL:new@t.com').staff + ':' + e2.get('OL:new@t.com').by, 'true:true:New Person:STF-003:jamal@t.com');
      eq('O98 add same email again (other case) -> DUP; edit unknown -> NOTFOUND', err(function () { officeUserSave(tJ, { email: 'NEW@t.com', name: 'X', depts: { SC: 1 }, isNew: true }); }) + ',' + err(function () { officeUserSave(tJ, { email: 'ghost@t.com', name: 'X', depts: { SC: 1 } }); }), 'DUP,NOTFOUND');
      var bad = function (o) { return err(function () { officeUserSave(tJ, Object.assign({ email: 'b@t.com', name: 'B', depts: { SC: 1 }, isNew: true }, o)); }); };
      eq('O99 bad input -> BADINPUT|field', [bad({ name: '' }), bad({ name: '   ' }), bad({ name: new Array(82).join('n') }), bad({ name: { a: 1 } }), bad({ name: new Array(1 << 20).join('n') }), bad({ email: 'nope' }), bad({ email: new Array(1 << 20).join('e') + '@x.com' }),
        bad({ depts: {} }), bad({ depts: { SC: 4 } }), bad({ depts: { SC: '1' } }), bad({ depts: [1] }), bad({ depts: JSON.parse('{"__proto__":{"SC":1}}') }), bad({ staff: '<b>' }), bad({ staff: 5 }), err(function () { officeUserSave(tJ, null); }), err(function () { officeUserSave(tJ, 'x'); })].join(','),
        'BADINPUT|name,BADINPUT|name,BADINPUT|name,BADINPUT|name,BADINPUT|name,BADINPUT|email,BADINPUT|email,BADINPUT|departments,BADINPUT|departments,BADINPUT|departments,BADINPUT|departments,BADINPUT|departments,BADINPUT|staff,BADINPUT|staff,BADINPUT|name,BADINPUT|name');
      eq('O100 ... nothing was saved', !e2.get('OL:b@t.com'), true);
      var tS2 = officeLogin('site@t.com', 'GoodPass1', true).token;
      eq('O101 edit name only: sessions stay', j(officeUserSave(tJ, { email: 'site@t.com', name: 'Site Team', depts: { PS: 2, YW: 1 } })) + ':' + officeMe(tS).name + ':' + live('site@t.com'), '{"ok":true,"ended":0}:Site Team:2');
      eq('O102 access change: both sessions end; new access on next sign-in', j(officeUserSave(tJ, { email: 'site@t.com', name: 'Site Team', depts: { PS: 3 } })) + ':' + err(function () { officeMe(tS); }) + err(function () { officeMe(tS2); }) + ':' + j(officeLogin('site@t.com', 'GoodPass1', false).user.depts), '{"ok":true,"ended":2}:NOSESSIONNOSESSION:{"PS":3}');
      eq('O103 own name change OK; own access change / Director tick off -> SELF; own access unchanged after', officeUserSave(tJ, { email: 'jamal@t.com', name: 'Jamal U', depts: D }).ok + ':' + err(function () { officeUserSave(tJ, { email: 'jamal@t.com', name: 'Jamal U', depts: { HR: 3 } }); }) + ':' + officeMe(tJ).level, 'true:SELF:Director');
      eq('O104 self-block -> SELF; block non-boolean -> BADINPUT; unknown -> NOTFOUND', [err(function () { officeUserBlock(tJ, 'jamal@t.com', true); }), err(function () { officeUserBlock(tJ, 'acc@t.com', 'true'); }), err(function () { officeUserBlock(tJ, 'acc@t.com'); }), err(function () { officeUserBlock(tJ, 'ghost@t.com', true); }), err(function () { officeUserBlock(tJ, { e: 1 }, true); })].join(','), 'SELF,BADINPUT|block,BADINPUT|block,NOTFOUND,NOTFOUND');
      eq('O105 block: sessions end, BLOCKED at sign-in, list says Blocked + 0 sessions; unblock: same password works', j(officeUserBlock(tJ, 'acc@t.com', true)) + ':' + err(function () { officeMe(tA); }) + ':' + err(function () { officeLogin('acc@t.com', 'GoodPass1', false); }) + ':' +
        officeUsersList(tJ).rows.filter(function (x) { return x.email === 'acc@t.com'; }).map(function (x) { return x.status + x.sessions; })[0] + ':' + j(officeUserBlock(tJ, 'acc@t.com', false)) + ':' + officeLogin('acc@t.com', 'GoodPass1', false).user.name, '{"ok":true,"ended":1}:NOSESSION:BLOCKED:Blocked0:{"ok":true,"ended":0}:Accounts');
      eq('O106 block twice = no change', j(officeUserBlock(tJ, 'hr@t.com', true)) + j(officeUserBlock(tJ, 'hr@t.com', true)) + j(officeUserBlock(tJ, 'hr@t.com', false)), '{"ok":true,"ended":1}{"ok":true,"ended":0}{"ok":true,"ended":0}');
      for (var q = 0; q < 3; q++) err(function () { officeLogin('acc@t.com', 'bad', false); });
      var tA2 = officeLogin('acc@t.com', 'GoodPass1', false).token; for (q = 0; q < 4; q++) err(function () { officeLogin('acc@t.com', 'bad', false); });
      var rs = officeUserReset(tJ, 'ACC@t.com');
      eq('O107 reset: new password shown once, old one + sessions end, lock cleared', /^[A-HJ-NP-Za-km-z2-9]{10}$/.test(rs.password) + ':' + rs.ended + ':' + err(function () { officeMe(tA2); }) + ':' + err(function () { officeLogin('acc@t.com', 'GoodPass1', false); }) + ':' + officeLogin('acc@t.com', rs.password, false).user.name, 'true:2:NOSESSION:BAD|4:Accounts');
      var tJ2 = officeLogin('jamal@t.com', 'GoodPass1', true).token, rj = officeUserReset(tJ, 'jamal@t.com');
      eq('O108 own reset: this sign-in stays, other devices end', rj.ended + ':' + officeMe(tJ).email + ':' + err(function () { officeMe(tJ2); }) + ':' + !!officeLogin('jamal@t.com', rj.password, false).token, '1:jamal@t.com:NOSESSION:true');
      var tN = officeLogin('new@t.com', n1.password, false).token, tN2 = officeLogin('new@t.com', n1.password, true).token;
      eq('O109 sign out everywhere: other login all end, login + password still work', j(officeUserSignOutAll(tJ, 'new@t.com')) + ':' + err(function () { officeMe(tN); }) + err(function () { officeMe(tN2); }) + ':' + officeLogin('new@t.com', n1.password, false).user.name, '{"ended":3}:NOSESSIONNOSESSION:New Person');
      var tJ3 = officeLogin('jamal@t.com', rj.password, false).token;
      eq('O110 own sign out everywhere: this one stays', officeUserSignOutAll(tJ, 'jamal@t.com').ended + ':' + officeMe(tJ).email + ':' + err(function () { officeMe(tJ3); }), '2:jamal@t.com:NOSESSION');
      var tK = add('k@t.com', 'Second Director', D);
      eq('O111 Director demotes another Director (2 exist) -> OK, their sessions end; LASTDIR guard counts others', officeUserSave(tJ, { email: 'k@t.com', name: 'K', depts: { HR: 3 } }).ended + ':' + err(function () { officeMe(tK); }) + ':' + oOtherDir_(e2, 'jamal@t.com') + ':' + oOtherDir_(e2, 'nobody@t.com'), '1:NOSESSION:false:true');
      e2.put('OL:jamal2@t.com', { email: 'jamal2@t.com', name: 'J2', depts: D, status: 'Active', epoch: 0 });
      eq('O112 never zero enabled Directors (LASTDIR, guard run directly)', (function () { var me0 = e2.get('OL:jamal@t.com'); me0.status = 'Blocked'; e2.put('OL:jamal@t.com', me0);
        var g0 = officeGate_; officeGate_ = function () { return { email: 'jamal@t.com' }; };
        try { return [err(function () { officeUserSave('t', { email: 'jamal2@t.com', name: 'J2', depts: { SC: 1 } }); }), err(function () { officeUserBlock('t', 'jamal2@t.com', true); })].join(','); }
        finally { officeGate_ = g0; me0.status = 'Active'; e2.put('OL:jamal@t.com', me0); } })(), 'LASTDIR,LASTDIR');
      eq('O113 the Director check runs again inside the lock: a Director demoted just before it is refused, nothing changes', (function () {
        var tM = add('m@t.com', 'M Dir', D), l0 = e2.lock, inLock = 0, g0 = e2.get, held = false;
        e2.lock = function (fn) { var x = e2.get('OL:m@t.com'); oSetAcc_(x, { SC: 1 }); x.epoch++; e2.put('OL:m@t.com', x); e2.lock = l0; held = true; try { return fn(); } finally { held = false; } }; // another Director's change lands first
        try { var r1 = err(function () { officeUserBlock(tM, 'acc@t.com', true); }); } finally { e2.lock = l0; }
        e2.get = function (k) { if (held && k.indexOf('OS:') === 0) inLock++; return g0(k); };
        e2.lock = function (fn) { held = true; try { return fn(); } finally { held = false; } };
        try { officeUserSignOutAll(tJ, 'k@t.com'); officeUserBlock(tJ, 'k@t.com', true); officeUserBlock(tJ, 'k@t.com', false); officeUserReset(tJ, 'k@t.com'); officeUserSave(tJ, { email: 'k@t.com', name: 'K', depts: { HR: 2 } }); } finally { e2.lock = l0; e2.get = g0; }
        return r1 + ':' + e2.get('OL:acc@t.com').status + ':' + (inLock >= 5); })(), 'NOSESSION:Active:true');
      eq('O127 strangers and non-Directors are refused before the lock', (function () { var n = 0, l0 = e2.lock; e2.lock = function (fn) { n++; return l0(fn); };
        try { ['officeUserSave', 'officeUserReset', 'officeUserBlock', 'officeUserSignOutAll'].forEach(function (f) { err(function () { OFFICE_G_[f]('junk', 'acc@t.com', true); }); err(function () { OFFICE_G_[f](tS, 'acc@t.com', true); }); }); } finally { e2.lock = l0; }
        return n; })(), 0);
      eq('O128 menu path: the only enabled Director cannot be blocked or demoted', (function () { var keep = {}; e2.keys().forEach(function (k) { if (k.indexOf('OL:') === 0) keep[k] = e2.store[k]; });
        e2.keys().forEach(function (k) { var x = k.indexOf('OL:') === 0 && e2.get(k); if (x && x.email !== 'jamal@t.com' && oIsDir_(oAcc_(x))) { x.status = 'Blocked'; e2.put(k, x); } });
        try { return [err(function () { oSaveLogin_(e2, { email: 'jamal@t.com', status: 'Blocked' }); }), err(function () { oSaveLogin_(e2, { email: 'jamal@t.com', access: 'SC View' }); })].map(function (x) { return /at least one enabled Director/.test(x); }).join(',') + ':' + e2.get('OL:jamal@t.com').status; }
        finally { Object.keys(keep).forEach(function (k) { e2.store[k] = keep[k]; }); } })(), 'true,true:Active');
      e2.clock.db = { hasTab: function (t) { return t === 'Staff'; }, rows: function () { return [{ StaffID: 'STF-001', Name: 'Jamal Uddin', Status: 'Active' }, { StaffID: 'STF-002', Name: 'Old', Status: 'Inactive' }, { StaffID: '', Name: 'No id' },
        { StaffID: 'STF-003', Name: '<img src=x onerror=1>' }, { StaffID: 'STF-001', Name: 'Dup id' }, { StaffID: 7, Name: 'Number id' }, { StaffID: 'STF-9', Name: '' }, { StaffID: 'ST/001', Name: 'Slash' }, { StaffID: new Array(42).join('x'), Name: 'Long id' }, { StaffID: 'STF-8', Name: '\u3164' }]; } };
      eq('O114 staff list: active, with id + name, no duplicates (page escapes names)', j(officeStaffList(tJ)), '[{"id":"STF-001","name":"Jamal Uddin"},{"id":"STF-003","name":"<img src=x onerror=1>"},{"id":"7","name":"Number id"}]');
      e2.clock.db = { hasTab: function () { return false; } };
      eq('O115 ... no Staff tab -> empty list; no db -> empty list', j(officeStaffList(tJ)) + (e2.clock.db = null, j(officeStaffList(tJ))), '[][]');
      e2.put('OL:old1@t.com', { email: 'old1@t.com', name: 'Old Admin', role: 'Admin', status: 'Active', epoch: 2 });
      e2.put('OL:old2@t.com', { email: 'old2@t.com', name: 'Old Field', role: 'Field', status: 'Active', epoch: 0 });
      e2.put('OL:old3@t.com', { email: 'old3@t.com', name: 'Odd', role: 'Boss', status: 'Active', epoch: 0 });
      var o2 = e2.get('OL:old2@t.com'); oSetPw_(e2, o2, 'GoodPass1'); e2.put('OL:old2@t.com', o2);
      var tO = officeLogin('old2@t.com', 'GoodPass1', false).token;
      eq('O116 old role login still works before the move (role map)', officeMe(tO).level + ':' + j(officeMe(tO).depts), 'Staff:{"PS":2,"YW":1}');
      eq('O117 move old logins: 2 moved (unknown role left), role gone, epoch +1, old sessions end; second run 0', oMigrate_(e2) + ':' + oAccText_(oAcc_(e2.get('OL:old1@t.com'))) + ':' + ('role' in e2.get('OL:old1@t.com')) + ':' + e2.get('OL:old1@t.com').epoch + ':' + err(function () { officeMe(tO); }) + ':' + e2.get('OL:old3@t.com').role + ':' + oMigrate_(e2), '2:Director:false:3:NOSESSION:Boss:0');
      eq('O118 menu access text', [j(oParseAccess_('Director')), j(oParseAccess_('AC Staff, PR Staff, SC View')), j(oParseAccess_('ac2 sc:1')), j(oParseAccess_('Accounts')), j(oParseAccess_('QH head'))].join('|'), j(D) + '|{"AC":2,"PR":2,"SC":1}|{"AC":2,"SC":1}|{"AC":2,"PR":2,"SC":1}|{"QH":3}');
      eq('O119 ... nonsense refused', [err(function () { oParseAccess_('Boss'); }), err(function () { oParseAccess_('XX Staff'); }), err(function () { oParseAccess_('SC 4'); }), err(function () { oParseAccess_(''); })].map(function (x) { return /^Not understood|^Access is empty/.test(x); }).join(','), 'true,true,true,true');
      eq('O120 menu save with access text: access change ends sessions; list shows text + sessions', (function () { var t = officeLogin('new@t.com', n1.password, false).token; oSaveLogin_(e2, { email: 'new@t.com', access: 'SC Head' });
        return err(function () { officeMe(t); }) + ':' + oListLogins_(e2).filter(function (x) { return x.email === 'new@t.com'; }).map(function (x) { return x.access + '/' + x.sessions; })[0]; })(), 'NOSESSION:SC Head/0');
      eq('O121 menu: new login needs access', /Access is needed/.test(err(function () { oSaveLogin_(e2, { email: 'na@t.com', name: 'NA', password: 'GoodPass1' }); })), true);
      eq('O122 made passwords: all 54 symbols, none other, no fixed digit from the UUID shape', (function () { var r0 = e2.rand, cnt = {}, tot = 0;
        e2.rand = function () { var u = function () { var h = ''; for (var i = 0; i < 32; i++) h += '0123456789abcdef'.charAt(Math.floor(Math.random() * 16)); return h.slice(0, 12) + '4' + h.slice(13, 16) + '8' + h.slice(17); }; return u() + u(); };
        try { for (var p = 0; p < 3000; p++) oMakePassword_(e2).split('').forEach(function (c) { cnt[c] = (cnt[c] || 0) + 1; tot++; }); } finally { e2.rand = r0; }
        var ks = Object.keys(cnt), lo = Math.min.apply(null, ks.map(function (k) { return cnt[k]; })), hi = Math.max.apply(null, ks.map(function (k) { return cnt[k]; }));
        return ks.length + ':' + /^[A-HJ-NP-Za-km-z2-9]+$/.test(ks.join('')) + ':' + (lo > tot / 54 * 0.8 && hi < tot / 54 * 1.2); })(), '54:true:true');
      eq('O125 names: control / zero-width / text-direction marks removed; only marks -> BADINPUT', officeUserSave(tJ, { email: 'z1@t.com', name: 'A\u202eB\u200bC\tD\nE', depts: { SC: 1 }, isNew: true }) && e2.get('OL:z1@t.com').name + ':' + err(function () { officeUserSave(tJ, { email: 'z2@t.com', name: '\u200b\u202e', depts: { SC: 1 }, isNew: true }); }), 'ABC D E:BADINPUT|name');
      eq('O126 new login email: plain address only (no quotes, brackets, spaces)', [err(function () { officeUserSave(tJ, { email: '<x>@t.com', name: 'X', depts: { SC: 1 }, isNew: true }); }), err(function () { officeUserSave(tJ, { email: 'a"b@t.com', name: 'X', depts: { SC: 1 }, isNew: true }); }), err(function () { officeUserSave(tJ, { email: 'a@t..com', name: 'X', depts: { SC: 1 }, isNew: true }); }), !!officeUserSave(tJ, { email: "o'brien.x+1@mail-x.co.uk", name: 'X', depts: { SC: 1 }, isNew: true }).password].join(','), 'BADINPUT|email,BADINPUT|email,BADINPUT|email,true');
      eq('O129 Director is a flag: a department added later is theirs too; others do not get it', (function () { OFFICE_DEPTS_.push('ZZ');
        try { return officeMe(tJ).level + ':' + officeMe(tJ).depts.ZZ + ':' + (officeUsersList(tJ).me === 'jamal@t.com') + ':' + (officeMe(officeLogin('site@t.com', 'GoodPass1', false).token).depts.ZZ === undefined); } finally { OFFICE_DEPTS_.pop(); } })(), 'Director:4:true:true');
      eq('O130 a re-added email never revives an old session', (function () {
        var x = officeUserSave(tJ, { email: 'ra@t.com', name: 'RA', depts: { PS: 1 }, isNew: true }), t1 = officeLogin('ra@t.com', x.password, false).token;
        delete e2.store['OL:ra@t.com']; // record removed by hand, its session left behind
        officeUserSave(tJ, { email: 'ra@t.com', name: 'RA2', depts: { AC: 3 }, isNew: true });
        return err(function () { officeMe(t1); }) + ':' + !e2.get('OS:' + t1); })(), 'NOSESSION:true');
      eq('O131 edit without staff keeps the Staff link; empty staff unlinks', (function () { officeUserSave(tJ, { email: 'new@t.com', name: 'New Person', depts: { SC: 3 } }); var a1 = e2.get('OL:new@t.com').staff;
        officeUserSave(tJ, { email: 'new@t.com', name: 'New Person', depts: { SC: 3 }, staff: '' }); return a1 + ':' + (e2.get('OL:new@t.com').staff || '-'); })(), 'STF-003:-');
      eq('O132 menu access text is strict (leftover words, repeats, unknown departments refused)', ['AC Staff PR', 'Director AC Staff', 'Ops Head', 'Blac 3', 'SC View SC Head', 'SC View; junk', new Array(300).join('a')].map(function (x) { return /^Not understood|given twice|too long/.test(err(function () { oParseAccess_(x); })); }).join(','), 'true,true,true,true,true,true,true');
      eq('O133 a broken record does not break the list or the sign-in of others', (e2.store['OL:junk@t.com'] = '{not json', e2.store['OS:' + new Array(65).join('c')] = '{x', officeUsersList(tJ).rows.length > 3 && officeMe(tJ).email === 'jamal@t.com' && !!officeLogin('new@t.com', n1.password, false).token), true);
      eq('O134 a revoked session is refused but only the sweep (under the lock) removes it', (function () { var t = officeLogin('new@t.com', n1.password, false).token, x = e2.get('OL:new@t.com'); x.epoch++; e2.put('OL:new@t.com', x);
        var r1 = err(function () { officeMe(t); }), kept = !!e2.get('OS:' + t); oSweep_(e2, e2.now()); return r1 + ':' + kept + ':' + !e2.get('OS:' + t); })(), 'NOSESSION:true:true');
      eq('O135 names: bidi isolates, fillers, soft hyphen removed; blank-looking / mark floods refused or cut', [oName_('Ali⁧ffo⁩'), oName_('ㅤ'), oName_('⠀ᅟ'), oName_('a­b'), oName_('é́́́x').length, oName_('---'), oName_('١')].join('|'), 'Aliffo|||ab|4||١');
      eq('O123 HR Head is not a Director: Users screen refused, Home level Head', (tH = officeLogin('hr@t.com', 'GoodPass1', false).token, officeMe(tH).level) + ':' + err(function () { officeUsersList(tH); }), 'Head:NOACCESS');
    })();
    // --- D1 Document register (QHSE), fresh store + in-memory sheet
    if (typeof MemDb === 'function') (function () {
      var e3 = oMemEnv_(); OFFICE_ENV_ = e3; var j = JSON.stringify;
      var add = function (em, acc) { oSaveLogin_(e3, { email: em, name: em.split('@')[0], depts: acc, password: 'GoodPass1' }); return officeLogin(em, 'GoodPass1', false).token; };
      var db = new MemDb({ Quotes: { h: ['QuoteNo', 'PDF'], rows: [{ QuoteNo: 'CAE/Q/2026/001', PDF: 'u1' }, { QuoteNo: 'CAE/Q/2026/002', PDF: 'u2' }, { QuoteNo: 'CAE/Q/2026/003', PDF: '' }, { QuoteNo: 'CAE/Q/2026/002', PDF: 'u2b' }] },
        Notes: { h: ['NoteNo', 'Kind', 'PDF'], rows: [{ NoteNo: 'CAE/DN/2026/001', Kind: 'DN', PDF: 'x' }, { NoteNo: 'CAE/CN/2026/001', Kind: 'CN', PDF: 'x' }, { NoteNo: 'CAE/CN/2026/002', Kind: 'CN', PDF: 'x' }] },
        Challans: { h: ['ChallanNo', 'Kind', 'PDF'], rows: [{ ChallanNo: 'D1', Kind: 'Delivery', PDF: 'x' }, { ChallanNo: 'D2', Kind: 'Sale', PDF: 'x' }, { ChallanNo: 'R1', Kind: 'Return', PDF: 'x' }, { ChallanNo: 'T1', Kind: 'Transfer', PDF: '' }] },
        POs: { h: ['PONo', 'PDF'], rows: [{ PONo: 'CAE/PO/2026/001', PDF: 'x' }, { PONo: 'CAE/PO/2026/002', PDF: 'y' }] } });
      var sheetLike = function (x) { var i0 = x.insert, u0 = x.update, cut = function (o) { Object.keys(o).forEach(function (k) { if (typeof o[k] === 'string' && o[k].charAt(0) === "'") o[k] = o[k].slice(1); }); return o; }; // a sheet drops one leading quote
        x.writes = []; x.insert = function (t, o) { x.writes.push(JSON.parse(JSON.stringify(o))); return i0.call(x, t, cut(o)); }; x.update = function (t, o, p) { x.writes.push(JSON.parse(JSON.stringify(p))); return u0.call(x, t, o, cut(p)); }; return x; };
      sheetLike(db); e3.clock.db = db; e3.clock.now = Date.UTC(2026, 10, 17, 6, 0, 0);
      var tD = add('dir@t.com', oDir_()), tQ = add('qh@t.com', { QH: 3, PS: 1 }), tV = add('sv@t.com', { QH: 1, PS: 2 }), tA = add('ac@t.com', { AC: 3, SC: 2 });
      eq('O136 list before set-up: NOREG for writes, list says not set up', err(function () { officeDocSave(tD, { isNew: true, dept: 'QH', type: 'Form', title: 'X', status: 'Draft' }); }) + ':' + officeDocList(tD).setup, 'NOREG:false');
      eq('O137 set-up: 2 tabs + 12 rows + 12 history rows; repeat adds nothing', oDocSetup_(e3, db) + ':' + db.rows(ODOC_REG_).length + ':' + db.rows(ODOC_HIST_).length + ':' + oDocSetup_(e3, db) + ':' + db.rows(ODOC_HIST_).length + ':' + j(db.headers(ODOC_REG_)), '12:12:12:0:12:' + j(ODOC_H_));
      var codes = function (t) { return officeDocList(t).rows.map(function (r) { return r.code; }).join(','); };
      eq('O138 Director sees all 12, can write; QH Head + PS View sees only QH + PS documents, can write; QH View + PS Staff the same, read only', [officeDocList(tD).rows.length, officeDocList(tD).can, codes(tQ), officeDocList(tQ).can, j(officeDocList(tQ).depts), codes(tV), officeDocList(tV).can].join('|'),
        '12|true|CAE-QH-P01,CAE-PS-F01,CAE-PS-F02|true|["PS","QH"]|CAE-QH-P01,CAE-PS-F01,CAE-PS-F02|false');
      eq('O139 list: no / junk token NOSESSION, no QH NOACCESS', [err(function () { officeDocList(); }), err(function () { officeDocList('x'); }), err(function () { officeDocList(tA); })].join(','), 'NOSESSION,NOSESSION,NOACCESS');
      var byC = function (c) { return officeDocList(tD).rows.filter(function (r) { return r.code === c; })[0]; };
      eq('O140 issued = numbers with a PDF (once each) + by-hand numbers, no double count; by kind', ['CAE-SC-F01', 'CAE-AC-F01', 'CAE-AC-F03', 'CAE-AC-F04', 'CAE-PS-F01', 'CAE-PS-F02', 'CAE-YW-F01', 'CAE-PR-F01', 'CAE-QH-P01'].map(function (c) { return byC(c).issued; }).join(','), '2,0,1,2,2,1,0,2,0');
      var p01 = byC('CAE-QH-P01');
      eq('O141 row shape: Rev 0, 17 Nov, Draft, history entry, no sheet row numbers', [p01.rev, p01.revDate, p01.status, p01.sys, p01.hist.length, p01.hist[0].by, p01.hist[0].note, j(p01).indexOf('_r') < 0].join('|'), '0|2026-11-17|Draft||1|System|Added as draft|true');
      var W = [function (t) { return officeDocSave(t, { isNew: true, dept: 'QH', type: 'Form', title: 'T', status: 'Draft' }); }, function (t) { return officeDocRevise(t, 'CAE-QH-P01', 0, 'x', '2026-11-17'); }, function (t) { return officeDocStatus(t, 'CAE-QH-P01', 'Active', 0, 'Draft'); }];
      eq('O142 writes: QH View / no QH -> NOACCESS, strangers NOSESSION; none of them waits for the lock or writes', (function () { var n = 0, l0 = e3.lock, h0 = db.rows(ODOC_HIST_).length; e3.lock = function (fn) { n++; return l0(fn); };
        try { return W.map(function (f) { return [err(function () { f(tV); }), err(function () { f(tA); }), err(function () { f('junk'); }), err(function () { f(); })].join(','); }).join('/') + ':' + n + ':' + (db.rows(ODOC_HIST_).length - h0); } finally { e3.lock = l0; } })(),
        'NOACCESS,NOACCESS,NOSESSION,NOSESSION/NOACCESS,NOACCESS,NOSESSION,NOSESSION/NOACCESS,NOACCESS,NOSESSION,NOSESSION:0:0');
      var r1 = officeDocSave(tQ, { isNew: true, dept: 'QH', type: 'Form', title: '  Scaffold   inspection checklist ', owner: 'QHSE Head', status: 'Draft' }), r2 = officeDocSave(tQ, { isNew: true, dept: 'PS', type: 'Record', title: 'Toolbox talk record', owner: '', status: 'Active' });
      eq('O143 add: next code per department + type, title cleaned, by = name, Draft / Active', r1.code + ':' + r2.code + ':' + byC(r1.code).title + ':' + byC(r1.code).hist[0].by + ':' + byC(r1.code).status + ':' + byC(r2.code).hist[0].note + ':' + officeDocSave(tQ, { isNew: true, dept: 'QH', type: 'Form', title: 'Second', status: 'Draft' }).code, 'CAE-QH-F01:CAE-PS-R01:Scaffold inspection checklist:qh:Draft:Added and approved:CAE-QH-F02');
      var badA = function (o) { return err(function () { officeDocSave(tQ, Object.assign({ isNew: true, dept: 'QH', type: 'Form', title: 'Ok', status: 'Draft' }, o)); }); };
      eq('O144 add: bad input -> BADINPUT|field (department not own / unknown, type, status, title, owner)', [badA({ dept: 'SC' }), badA({ dept: 'XX' }), badA({ dept: ['QH'] }), badA({ type: 'Memo' }), badA({ type: 'constructor' }), badA({ status: 'Withdrawn' }), badA({ title: '' }), badA({ title: '\u200b\u202e' }), badA({ title: new Array(122).join('t') }), badA({ title: { a: 1 } }),
        badA({ owner: new Array(62).join('o') }), badA({ owner: 5 }), err(function () { officeDocSave(tQ, null); }), err(function () { officeDocSave(tQ, 'x'); })].join(','),
        'BADINPUT|department,BADINPUT|department,BADINPUT|department,BADINPUT|type,BADINPUT|type,BADINPUT|status,BADINPUT|title,BADINPUT|title,BADINPUT|title,BADINPUT|title,BADINPUT|owner,BADINPUT|owner,BADINPUT|title,BADINPUT|title');
      eq('O145 Director can add in any department; QH Head cannot see or touch an SC document', officeDocSave(tD, { isNew: true, dept: 'SC', type: 'Procedure', title: 'Tender review', status: 'Draft' }).code + ':' + [err(function () { officeDocSave(tQ, { code: 'CAE-SC-F01', title: 'X' }); }), err(function () { officeDocRevise(tQ, 'CAE-SC-F01', 0, 'x', '2026-11-17'); }), err(function () { officeDocStatus(tQ, 'CAE-SC-P01', 'Active', 0); })].join(','), 'CAE-SC-P01:NOTFOUND,NOTFOUND,NOTFOUND');
      eq('O146 edit: same -> no entry; title + owner changed -> one entry; unknown / odd code NOTFOUND', j(officeDocSave(tQ, { code: r1.code, rev: 0, was: 'Draft', title: 'Scaffold inspection checklist', owner: 'QHSE Head' })) + ':' + j(officeDocSave(tQ, { code: r1.code, rev: 0, title: 'Scaffold inspection checklist (weekly)', owner: 'Safety Officer' })) + ':' + byC(r1.code).hist.map(function (h) { return h.note; }).join('/') + ':' +
        [err(function () { officeDocSave(tQ, { code: 'CAE-QH-F99', title: 'X' }); }), err(function () { officeDocSave(tQ, { code: { toString: 1 }, title: 'X' }); }), err(function () { officeDocSave(tQ, { code: '__proto__', title: 'X' }); })].join(','), '{"ok":true,"same":true}:{"ok":true}:Added as draft/Details changed: title "Scaffold inspection checklist" -> "Scaffold inspection checklist (weekly)"; owner "QHSE Head" -> "Safety Officer":NOTFOUND,NOTFOUND,NOTFOUND');
      db.writes = []; officeDocSave(tQ, { code: r1.code, rev: 0, title: '=HYPERLINK("http://x","y")', owner: '+SUM(1)' });
      var wr = db.writes.filter(function (w) { return 'Title' in w; })[0] || {}; // history is written first
      eq('O147 a title / owner starting with = + - @ is written with a leading quote (text, no formula), shown back unchanged; saving it again = no change', wr.Title.charAt(0) + wr.Owner.charAt(0) + ':' + byC(r1.code).title + ':' + byC(r1.code).owner + ':' + officeDocSave(tQ, { code: r1.code, rev: 0, title: '=HYPERLINK("http://x","y")', owner: '+SUM(1)' }).same, "'':=HYPERLINK(\"http://x\",\"y\"):+SUM(1):true");
      var bd = function (rev, note, date) { return err(function () { officeDocRevise(tQ, r1.code, rev, note, date); }); };
      eq('O148 revise: wrong Rev STALE, empty note, bad / far / old / fake dates refused', [bd(1, 'x', '2026-11-17'), bd('0', 'x', '2026-11-17'), bd(0, '', '2026-11-17'), bd(0, '\u200b', '2026-11-17'), bd(0, new Array(302).join('n'), '2026-11-17'), bd(0, 'x', '2026-02-30'), bd(0, 'x', '2019-12-31'), bd(0, 'x', '2026-12-18'), bd(0, 'x', '17-11-2026'), bd(0, 'x', 20261117), bd(0, 'x', null)].join(','),
        'STALE,STALE,BADINPUT|what changed,BADINPUT|what changed,BADINPUT|what changed,BADINPUT|date,BADINPUT|date,BADINPUT|date,BADINPUT|date,BADINPUT|date,BADINPUT|date');
      eq('O149 revise: Rev +1, new issue date, history entry; 30 days ahead is the limit; the old Rev is now STALE', j(officeDocRevise(tQ, r1.code, 0, 'Clause 4: weekly not daily', '2026-12-17')) + ':' + byC(r1.code).rev + ':' + byC(r1.code).revDate + ':' + byC(r1.code).hist.slice(-1)[0].rev + ' ' + byC(r1.code).hist.slice(-1)[0].note + ':' + bd(0, 'again', '2026-11-17'), '{"rev":1}:1:2026-12-17:1 Clause 4: weekly not daily:STALE');
      var st = function (c, s, rev, was) { return err(function () { return j(officeDocStatus(tQ, c, s, rev, was)); }); };
      eq('O150 status: approve a Draft; same again = no entry; system document cannot be withdrawn; bad status; wrong Rev STALE', [st('CAE-QH-P01', 'Active', 0, 'Draft'), st('CAE-QH-P01', 'Active', 0, 'Active'), st('CAE-PS-F01', 'Withdrawn', 0, 'Active'), st('CAE-QH-P01', 'Draft', 0, 'Active'), st('CAE-QH-P01', 'Withdrawn', 1, 'Active')].join(',') + ':' + byC('CAE-QH-P01').hist.map(function (h) { return h.note; }).join('/'),
        'no error,no error,SYSDOC,BADINPUT|status,STALE:Added as draft/Approved');
      eq('O151 withdraw -> revise refused (WITHDRAWN) -> make active again -> revise works', [st(r2.code, 'Withdrawn', 0, 'Active'), err(function () { officeDocRevise(tQ, r2.code, 0, 'x', '2026-11-17'); }), st(r2.code, 'Active', 0, 'Withdrawn'), j(officeDocRevise(tQ, r2.code, 0, 'x', '2026-11-17'))].join(',') + ':' + byC(r2.code).hist.map(function (h) { return h.note; }).join('/'), 'no error,WITHDRAWN,no error,{"rev":1}:Added and approved/Withdrawn/Made active again/x');
      eq('O152 the gate runs again inside the lock: a Head demoted just before it is refused, nothing written', (function () { var l0 = e3.lock, h0 = db.rows(ODOC_HIST_).length;
        e3.lock = function (fn) { var x = e3.get('OL:qh@t.com'); oSetAcc_(x, { QH: 1, PS: 1 }); e3.put('OL:qh@t.com', x); e3.lock = l0; return fn(); };
        try { var r = err(function () { officeDocRevise(tQ, r2.code, 1, 'late', '2026-11-17'); }); } finally { e3.lock = l0; var y = e3.get('OL:qh@t.com'); oSetAcc_(y, { QH: 3, PS: 1 }); e3.put('OL:qh@t.com', y); }
        return r + ':' + (db.rows(ODOC_HIST_).length - h0) + ':' + byC(r2.code).rev; })(), 'NOACCESS:0:1');
      eq('O153 history is add-only: every action added exactly one row, none changed', db.rows(ODOC_HIST_).length + ':' + db.rows(ODOC_HIST_).every(function (h) { return h.Code && h.At instanceof Date; }), '23:true');
      eq('O154 names with marks / XSS come back as text (the page escapes them); control characters removed', (officeDocSave(tD, { isNew: true, dept: 'HR', type: 'Form', title: '<img src=x onerror=alert(1)>\tA\u202eB', status: 'Draft' }), byC('CAE-HR-F01').title), '<img src=x onerror=alert(1)> AB');
      eq('O155 the 4 calls are on the web API list and check the session first', ['officeDocList', 'officeDocSave', 'officeDocRevise', 'officeDocStatus'].every(function (f) { return OFFICE_WEB_API_.indexOf(f) >= 0; }) + ':' + /^function oDocW_\(token, fn\) \{\s*var env = oEnv_\(\), pre = officeGate_\(token, ODOC_NEED_\);/.test(String(oDocW_.officeRaw_ || oDocW_)), 'true:true');
      eq('O157 a Rev cannot be dated before the current one', err(function () { officeDocRevise(tQ, r1.code, 1, 'back', '2026-12-16'); }) + ':' + officeDocRevise(tQ, r1.code, 1, 'same day', '2026-12-17').rev, 'BADINPUT|date:2');
      var r3 = officeDocSave(tQ, { isNew: true, dept: 'QH', type: 'Record', title: 'Race', status: 'Draft' }).code;
      eq('O158 a late Approve (page showed Draft) after approve + withdraw elsewhere -> STALE, stays Withdrawn; late edit (old Rev) -> STALE', (st(r3, 'Active', 0, 'Draft'), st(r3, 'Withdrawn', 0, 'Active'), st(r3, 'Active', 0, 'Draft')) + ':' + byC(r3).status + ':' + err(function () { officeDocSave(tQ, { code: r1.code, rev: 1, title: 'Old view' }); }) + ':' + err(function () { officeDocSave(tQ, { code: r3, rev: 0, was: 'Draft', title: 'Old view' }); }), 'STALE:Withdrawn:STALE:STALE');
      find(db.rows(ODOC_REG_), 'Code', r1.code).Status = 'withdrawn'; db.rows(ODOC_HIST_).push({ At: 'x', Code: '__proto__', Rev: 0, Note: 'x' }, { At: 'x', Code: 'constructor', Rev: 0, Note: 'x' });
      eq('O159 hand-typed status / odd history codes: revise refused (WITHDRAWN), list still works', err(function () { officeDocRevise(tQ, r1.code, 2, 'x', '2026-12-17'); }) + ':' + (officeDocList(tD).rows.length > 10), 'WITHDRAWN:true');
      find(db.rows(ODOC_REG_), 'Code', r1.code).Status = 'Active';
      eq('O160 invisible format characters removed from titles (incl. U+206A, U+FFF9, tag characters)', oText_('A\u206aB\ufff9C\udb40\udc41D\u2066E', 120), 'ABCDE');
      // --- D1 (c) shared PDF footer
      var sp = function (kind, key, id) { return { kind: kind, key: key, id: id, docNo: id }; };
      var ct = function (what, s, d) { var c = oDocCtlFor_(d || db, what, s); return c ? c.text : '-'; };
      eq('O161 footer code by document kind (challan / note by their Kind)', [ct('Quote', sp('Quotes', 'QuoteNo', 'CAE/Q/2026/001')), ct('PI', sp('Proformas', 'PINo', 'X')), ct('Invoice', sp('Invoices', 'InvNo', 'X')), ct('PO', sp('POs', 'PONo', 'CAE/PO/2026/001')),
        ct('Note', sp('Notes', 'NoteNo', 'CAE/DN/2026/001')), ct('Note', sp('Notes', 'NoteNo', 'CAE/CN/2026/001')), ct('Challan', sp('Challans', 'ChallanNo', 'D1')), ct('Challan', sp('Challans', 'ChallanNo', 'D2')), ct('Challan', sp('Challans', 'ChallanNo', 'R1')), ct('Challan', sp('Challans', 'ChallanNo', 'T1'))]
        .map(function (x) { return x.split(' · ')[0]; }).join(','), 'CAE-SC-F01,CAE-AC-F01,CAE-AC-F02,CAE-PR-F01,CAE-AC-F03,CAE-AC-F04,CAE-PS-F01,CAE-PS-F01,CAE-PS-F02,CAE-YW-F01');
      eq('O162 footer text: code, Rev and issue date from the register; a revise shows on the next PDF', ct('Challan', sp('Challans', 'ChallanNo', 'R1')) + '|' + (officeDocRevise(tD, 'CAE-PS-F02', 0, 'Return count wording', '2026-11-20'), ct('Challan', sp('Challans', 'ChallanNo', 'R1'))),
        'CAE-PS-F02 · Rev 0 · 17 Nov 2026 · |CAE-PS-F02 · Rev 1 · 20 Nov 2026 · ');
      eq('O163 unknown document / odd challan kind / missing challan or note row / bad spec -> no code part', (function () { var t1 = find(db.rows('Challans'), 'ChallanNo', 'T1'); t1.Kind = 'Odd';
        try { return [ct('Letter', sp('X', 'Y', 'Z')), ct('Challan', sp('Challans', 'ChallanNo', 'T1')), ct('Challan', sp('Challans', 'ChallanNo', 'NOPE')), ct('Note', sp('Notes', 'NoteNo', 'NOPE')), ct('Quote', null), ct('Quote', 'x'), ct('__proto__', {}), ct('constructor', {}), ct({ toString: 1 }, {})].join(','); } finally { t1.Kind = 'Transfer'; } })(), '-,-,-,-,-,-,-,-,-');
      eq('O164 register row deleted -> no code part; register not set up -> the seed (Rev 0, 17 Nov 2026)', (function () { var rows = db.rows(ODOC_REG_), i = rows.indexOf(find(rows, 'Code', 'CAE-PR-F01')), x = rows.splice(i, 1)[0];
        try { return ct('PO', sp('POs', 'PONo', 'CAE/PO/2026/002')); } finally { rows.splice(i, 0, x); } })() + '|' + ct('PO', sp('POs', 'PONo', 'P'), { hasTab: function () { return false; } }) + '|' + ct('PO', sp('POs', 'PONo', 'P')).split(' · ')[0],
        '-|CAE-PR-F01 · Rev 0 · 17 Nov 2026 · |CAE-PR-F01');
      eq('O165 spec wrapper adds docCtl, wraps once, keeps the spec when the register fails', (function () { var f = function (d, n) { return sp('POs', 'PONo', n); }, w = oCtlWrap_('PO', f);
        return w(db, 'CAE/PO/2026/009').docCtl.code + ':' + (oCtlWrap_('PO', w) === w) + ':' + (w.officeCtl_ === f) + ':' + w({ hasTab: function () { throw new Error('x'); } }, 'N').docNo + ':' + w({ hasTab: function () { throw new Error('x'); } }, 'N').docCtl + ':' + oCtlWrap_('PO', 5) + ':' + oCtlWrap_('PO', function () { return null; })(db); })(), 'CAE-PR-F01:true:true:N:null:5:null');
      eq('O166 every system PDF kind is wrapped; renderInto runs the footer fill', (typeof PDF_SPECS !== 'object' || ODOC_SYS_.every(function (k) { return !!(PDF_SPECS[k] && PDF_SPECS[k].officeCtl_); })) + ':' + (typeof renderInto !== 'function' || /oFootFill_/.test(String(renderInto.officeRaw_ || renderInto))), 'true:true');
      if (typeof DocumentApp !== 'undefined') eq('O167 footer fill: both tokens in every header / footer section only, $ and \\ escaped; no control / no number -> empty', (function () {
        var T = DocumentApp.ElementType, calls = [], sec = function (tag) { return { replaceText: function (p, r) { calls.push(tag + ' ' + p + ' ' + r); } }; };
        var kids = [{ getType: function () { return 'BODY'; } }, { getType: function () { return T.FOOTER_SECTION; }, asFooterSection: function () { return sec('F'); } }, { getType: function () { return T.HEADER_SECTION; }, asHeaderSection: function () { return sec('H'); } }];
        var doc = { getBody: function () { return { getParent: function () { return { getNumChildren: function () { return kids.length; }, getChild: function (i) { return kids[i]; } }; } }; } };
        oFootFill_(doc, { docNo: 'A$1\\B', docCtl: { text: 'CAE-SC-F01 · Rev 0 · 17 Nov 2026 · ' } }); var a = calls.join('|'); calls = [];
        oFootFill_(doc, { docNo: '', docCtl: null }); oFootFill_(doc, null);
        return a + '#' + calls.join('|'); })(), 'F \\{\\{DocCtl\\}\\} CAE-SC-F01 · Rev 0 · 17 Nov 2026 · |F \\{\\{DocRec\\}\\}  · A\\$1\\\\B|H \\{\\{DocCtl\\}\\} CAE-SC-F01 · Rev 0 · 17 Nov 2026 · |H \\{\\{DocRec\\}\\}  · A\\$1\\\\B#' +
        'F \\{\\{DocCtl\\}\\} |F \\{\\{DocRec\\}\\} |H \\{\\{DocCtl\\}\\} |H \\{\\{DocRec\\}\\} |F \\{\\{DocCtl\\}\\} |F \\{\\{DocRec\\}\\} |H \\{\\{DocCtl\\}\\} |H \\{\\{DocRec\\}\\} ');
      eq('O168 issue date text', [oDayTxt_('2026-01-05'), oDayTxt_('2026-12-31'), oDayTxt_('2026-02-30'), oDayTxt_(''), oDayTxt_(null)].join(','), '5 Jan 2026,31 Dec 2026,,,');
      eq('O169 register cells: Rev only a whole number 0-999 (text \"2\" ok), else left out; duplicate code -> the Active row', (function () { var r = find(db.rows(ODOC_REG_), 'Code', 'CAE-SC-F01'), k = r.Rev, out = [], rows = db.rows(ODOC_REG_);
        try { [3, ' 2 ', -1, 1.5, 1e21, 'x', new Date(2026, 0, 1), '', null].forEach(function (v) { r.Rev = v; out.push(ct('Quote', sp('Quotes', 'QuoteNo', 'Q')).split(' · ').slice(0, 2).join(' ')); }); } finally { r.Rev = k; }
        rows.unshift({ Code: 'CAE-SC-F01', Rev: 9, RevDate: new Date(2020, 0, 1), Status: 'Withdrawn' });
        try { out.push(ct('Quote', sp('Quotes', 'QuoteNo', 'Q')).split(' · ')[1]); } finally { rows.shift(); }
        return out.join(','); })(), 'CAE-SC-F01 Rev 3,CAE-SC-F01 Rev 2,CAE-SC-F01 17 Nov 2026,CAE-SC-F01 17 Nov 2026,CAE-SC-F01 17 Nov 2026,CAE-SC-F01 17 Nov 2026,CAE-SC-F01 17 Nov 2026,CAE-SC-F01 17 Nov 2026,CAE-SC-F01 17 Nov 2026,Rev 0');
      eq('O170 a broken document never stops the PDF in the footer fill', oFootFill_({ getBody: function () { throw new Error('no body'); } }, {}).getBody ? 'kept' : 'lost', 'kept');
      if (typeof pdfTestDb_ === 'function' && typeof pdfSampleList_ === 'function' && typeof PDF_SPECS === 'object') eq('O171 real document specs (sample set, no register -> seed): every PDF gets its code', (function () {
        try { var pd = pdfTestDb_(); return pdfSampleList_(pd).map(function (x) { var s = PDF_SPECS[x[0]](pd, x[1]); return s.docCtl ? s.docCtl.code : '-'; }).join(','); } catch (e) { return 'crash: ' + e.message; } })(),
        'CAE-SC-F01,CAE-SC-F01,CAE-SC-F01,CAE-SC-F01,CAE-AC-F01,CAE-AC-F02,CAE-AC-F02,CAE-PS-F01,CAE-PS-F02,CAE-PR-F01,CAE-AC-F03');
      // --- D1 (c2) Drive folders for every system PDF (fake Drive, in memory)
      var fd = (function () { var seq = 0, files = {};
        var it = function (a) { var i = 0; return { hasNext: function () { return i < a.length; }, next: function () { return a[i++]; } }; };
        var file = function (name, par) { var f = { mime: /\.pdf$/i.test(name) ? 'application/pdf' : /\./.test(name) ? 'text/plain' : 'application/vnd.google-apps.document', getMimeType: function () { return f.mime; }, id: 'f' + new Array(22).join('0') + (++seq), name: name, par: par, gone: false, moves: 0,
          getId: function () { return f.id; }, getName: function () { return f.name; }, isTrashed: function () { return f.gone; }, setTrashed: function (v) { f.gone = v; },
          getParents: function () { return it([f.par]); }, moveTo: function (t) { f.par.fs.splice(f.par.fs.indexOf(f), 1); t.fs.push(f); f.par = t; f.moves++; return f; },
          getUrl: function () { return 'https://drive.google.com/file/d/' + f.id + '/view'; } }; par.fs.push(f); files[f.id] = f; return f; };
        var folder = function (name, par) { var d = { id: 'd' + (++seq), name: name, par: par, ks: [], fs: [], gone: false, at: seq,
          getId: function () { return d.id; }, getName: function () { return d.name; }, isTrashed: function () { return d.gone; }, setTrashed: function (v) { d.gone = v; },
          getDateCreated: function () { return new Date(d.at); }, getParents: function () { return it(d.par ? [d.par] : []); },
          getFolders: function () { return it(d.ks.slice()); }, getFoldersByName: function (n) { return it(d.ks.filter(function (k) { return k.name === n; })); },
          getFiles: function () { return it(d.fs.slice()); }, createFolder: function (n) { var k = folder(n, d); d.ks.push(k); return k; } }; return d; };
        var root = folder('Core Access Ops', null);
        var at = function (p) { return p.split(' > ').reduce(function (d, n) { return d && d.ks.filter(function (k) { return k.name === n && !k.gone; })[0]; }, root); };
        return { root: root, file: file, folder: folder, at: at, files: files, count: function () { var n = 0, w = function (d) { n++; d.ks.forEach(w); }; w(root); return n; } }; })();
      var db2 = new MemDb({ Quotes: { h: ['QuoteNo', 'QuoteDate', 'PDF'], rows: [{ QuoteNo: 'CAE/Q/2026/001', PDF: '' }, { QuoteNo: 'CAE/Q/2026/002', PDF: '' }, { QuoteNo: 'Q-OLD', QuoteDate: new Date(2025, 5, 1), PDF: '' }] },
        Proformas: { h: ['PINo', 'PIDate', 'PDF'], rows: [{ PINo: 'CAE/PI/2026/001', PDF: '' }] }, Invoices: { h: ['InvNo', 'InvDate', 'PDF'], rows: [] },
        Notes: { h: ['NoteNo', 'Kind', 'NoteDate', 'PDF'], rows: [{ NoteNo: 'CAE/CN/2027/004', Kind: 'CN', PDF: '' }] }, POs: { h: ['PONo', 'PODate', 'PDF'], rows: [{ PONo: 'CAE/PO/2026/001', PDF: '' }] },
        Challans: { h: ['ChallanNo', 'Kind', 'ChallanDate', 'JobNo', 'PDF'], rows: [{ ChallanNo: 'CAE/DC/2026/001', Kind: 'Delivery', JobNo: 'CAE/J/2026/001', PDF: '' }, { ChallanNo: 'CAE/DC/2026/002', Kind: 'Return', JobNo: 'CAE/J/2026/001', PDF: '' },
          { ChallanNo: 'CAE/DC/2026/003', Kind: 'Transfer', JobNo: '', PDF: '' }, { ChallanNo: 'CAE/DC/2026/004', Kind: 'Delivery', JobNo: 'CAE/J/2026/002', PDF: '' }] },
        Jobs: { h: ['JobNo', 'CustID', 'SiteID'], rows: [{ JobNo: 'CAE/J/2026/001', CustID: 'C1', SiteID: 'S1' }, { JobNo: 'CAE/J/2026/002', CustID: 'C2', SiteID: 'S2' }] },
        Customers: { h: ['CustID', 'Name'], rows: [{ CustID: 'C1', Name: 'Aziz / Sons: "Ltd"' }, { CustID: 'C2', Name: 'Robi‮ Axiata' }] },
        Sites: { h: ['SiteID', 'Project', 'Address'], rows: [{ SiteID: 'S1', Project: 'Boiler house', Address: 'Ghorashal' }, { SiteID: 'S2', Project: '', Address: 'Gulshan*2' }] } });
      var NOW = Date.UTC(2026, 10, 17, 6), pt = function (w, n) { var p = oPdfPath_(db2, w, n, NOW); return p ? oPathText_(p) : '-'; };
      eq('O172 year from the number, else the record date, else today; folder names cleaned', [oPdfYear_('CAE/Q/2027/001'), oPdfYear_('CAE-Q-2026-001'), oPdfYear_('Q-OLD', { D: new Date(2025, 5, 1) }, 'D'), oPdfYear_('X12026', {}, 'D', NOW), oPdfYear_(null, null, null, NOW),
        oFolderName_('a/b\\c:d*e?f"g<h>i|j'), oFolderName_('\u0007 x\u200b y  '), oFolderName_('..'), oFolderName_(new Array(80).join('z')).length].join('|'), '2027|2026|2025|2026|2026|a-b-c-d-e-f-g-h-i-j|x y||60');
      eq('O173 folder per document: year folders; challans in the job folder; transfers + challans without a job in Yard; unknown -> none', [pt('Quote', 'CAE/Q/2026/001'), pt('Quote', 'Q-OLD'), pt('PI', 'CAE/PI/2026/001'), pt('Invoice', 'CAE/INV/2026/009'), pt('Note', 'CAE/CN/2027/004'), pt('PO', 'CAE/PO/2026/001'),
        pt('Challan', 'CAE/DC/2026/001'), pt('Challan', 'CAE/DC/2026/002'), pt('Challan', 'CAE/DC/2026/003'), pt('Challan', 'CAE/DC/2026/004'), pt('Challan', 'NOPE'), pt('Letter', 'X'), pt('__proto__', 'X'), pt('Quote', '')].join('|'),
        'PDF › Quotes › 2026|PDF › Quotes › 2025|PDF › Proformas › 2026|PDF › Invoices › 2026|PDF › Notes › 2027|PDF › POs › 2026|PDF › Projects › Active › CAE-J-2026-001 – Aziz - Sons- -Ltd- – Boiler house › Challans|PDF › Projects › Active › CAE-J-2026-001 – Aziz - Sons- -Ltd- – Boiler house › Challans|PDF › Yard › Transfers › 2026|PDF › Projects › Active › CAE-J-2026-002 – Robi Axiata – Gulshan-2 › Challans|-|-|-|-');
      var P1 = oPdfPath_(db2, 'Quote', 'CAE/Q/2026/001', NOW), n0 = fd.count(), d1 = oPdfDir_(fd.root, P1, true), n1 = fd.count(), d2 = oPdfDir_(fd.root, P1, true);
      eq('O174 folders made once and reused; find-only never makes one', (n1 - n0) + ':' + (d1 === d2) + ':' + (fd.count() === n1) + ':' + oPdfDir_(fd.root, oPdfPath_(db2, 'PI', 'CAE/PI/2026/001', NOW), false) + ':' + (fd.count() === n1), '3:true:true:null:true');
      var J1 = oPdfDir_(fd.root, oPdfPath_(db2, 'Challan', 'CAE/DC/2026/001', NOW), true);
      find(db2.rows('Customers'), 'CustID', 'C1').Name = 'Aziz Group';
      var J2 = oPdfDir_(fd.root, oPdfPath_(db2, 'Challan', 'CAE/DC/2026/002', NOW), true), act = fd.at('PDF > Projects > Active');
      eq('O175 job folder found by its job number: a renamed client makes no second folder', (J1 === J2) + ':' + act.ks.length + ':' + J1.name, 'true:1:Challans');
      var jf = act.ks[0]; act.ks.splice(0, 1); var arc = fd.at('PDF > Projects').createFolder('Archive').createFolder('2026'); arc.ks.push(jf); jf.par = arc;
      eq('O176 a job folder moved to Projects › Archive › <year> is used there', (oPdfDir_(fd.root, oPdfPath_(db2, 'Challan', 'CAE/DC/2026/001', NOW), true) === J1) + ':' + act.ks.length, 'true:0');
      arc.ks.splice(0, 1); act.ks.push(jf); jf.par = act;
      eq('O177 two folders of one name (made at the same moment): both runs use the oldest', (function () { var p = fd.at('PDF > Quotes'), c0 = p.createFolder;
        p.createFolder = function (n) { var a = c0(n); c0(n); return a; }; var y = oPdfDir_(fd.root, oPdfPath_(db2, 'Quote', 'Q-OLD', NOW), true); p.createFolder = c0;
        var two = p.ks.filter(function (k) { return k.name === '2025'; }); return two.length + ':' + (y === two[0]) + ':' + (oPdfDir_(fd.root, oPdfPath_(db2, 'Quote', 'Q-OLD', NOW), true) === two[0]); })(), '2:true:true');
      var calls = [], mk = function (d, w, n, o) { calls.push(o); return 'made'; }, base = function () { return fd.root; };
      var so = { noLink: true }, samp = { folder: 'SAMPLES' };
      eq('O178 makePdf wrapper: new folder passed on, other options kept, caller options not changed; given folder / unknown kind / bad data -> as before', [oPdfMake_(db2, 'Quote', 'CAE/Q/2026/001', so, mk, base), calls[0].folder === d1, calls[0].noLink, so.folder === undefined,
        (oPdfMake_(db2, 'Quote', 'CAE/Q/2026/001', samp, mk, base), calls[1] === samp), (oPdfMake_(db2, 'Letter', 'X', undefined, mk, base), calls[2] === undefined),
        (oPdfMake_(db2, 'Challan', 'NOPE', undefined, mk, base), calls[3] === undefined), (oPdfMake_(db2, 'Quote', 'Q1', undefined, mk, function () { throw new Error('no Drive'); }), calls[4] === undefined),
        (oPdfMake_({ hasTab: function () { throw new Error('x'); } }, 'Quote', 'Q1', null, mk, base), calls[5] === null)].join(','), 'made,true,true,true,true,true,true,true,true');
      eq('O179 the live makePdf is wrapped (sample set still uses its own folder)', typeof makePdf !== 'function' || !!((makePdf.officeRaw_ || makePdf).officePdf_), true);
      // one-time move: old layout PDF > <type> (+ Editable)
      var pdfF = fd.at('PDF'), mkOld = function (t) { return fd.at('PDF > ' + t) || pdfF.createFolder(t); }, edOld = function (t) { var o = mkOld(t); return o.ks.filter(function (k) { return k.name === 'Editable'; })[0] || o.createFolder('Editable'); };
      var q1 = fd.file('CAE-Q-2026-001 Aziz.pdf', mkOld('Quotes')), q1d = fd.file('CAE-Q-2026-001 Aziz', edOld('Quotes')), q2 = fd.file('CAE-Q-2026-002 Rev 1 Adrian.pdf', mkOld('Quotes')), q9 = fd.file('CAE-Q-2026-009 Old one.pdf', mkOld('Quotes')), qx = fd.file('notes.txt', mkOld('Quotes'));
      var po = fd.file('CAE-PO-2026-001 Robi Axiata PLC.pdf', mkOld('POs')), pod = fd.file('CAE-PO-2026-001 Robi Axiata PLC', edOld('POs')), c1 = fd.file('CAE-DC-2026-001 Delivery.pdf', mkOld('Challans')), c1d = fd.file('CAE-DC-2026-001 Delivery', edOld('Challans'));
      var c3 = fd.file('CAE-DC-2026-003 Transfer.pdf', mkOld('Challans')), cx = fd.file('CAE-DC-2026-099 Lost.pdf', mkOld('Challans')), gone = fd.file('CAE-PI-2026-001 X.pdf', mkOld('Proformas')); gone.setTrashed(true);
      var smp = fd.file('CAE-Q-2026-001 Test Client.pdf', mkOld('_Samples')), lab = fd.file('CAE QR labels.pdf', mkOld('Labels'));
      var pin = fd.file('CAE-Q-2026-002 Rev 2 Adrian.pdf', d1); // already in its year folder (a PDF made after the change)
      find(db2.rows('Quotes'), 'QuoteNo', 'CAE/Q/2026/001').PDF = q1.getUrl(); find(db2.rows('Quotes'), 'QuoteNo', 'CAE/Q/2026/002').PDF = pin.getUrl(); find(db2.rows('POs'), 'PONo', 'CAE/PO/2026/001').PDF = po.getUrl();
      find(db2.rows('Challans'), 'ChallanNo', 'CAE/DC/2026/001').PDF = 'https://drive.google.com/open?id=' + c1.id; find(db2.rows('Proformas'), 'PINo', 'CAE/PI/2026/001').PDF = gone.getUrl(); find(db2.rows('Challans'), 'ChallanNo', 'CAE/DC/2026/004').PDF = 'not a link';
      var drv = { base: fd.root, file: function (id) { if (!fd.files[id]) throw new Error('not found'); return fd.files[id]; } }, cnt0 = fd.count();
      var dry = oPdfMove_(db2, drv, false, NOW);
      eq('O180 plan only: lists the moves, changes nothing, makes no folder; links checked', dry.moves.length + ':' + [q1, q1d, q2, po, c1, c3].every(function (f) { return f.moves === 0; }) + ':' + (fd.count() === cnt0) + ':' + dry.links.ok + ':' + dry.links.bad.join('; '),
        '9:true:true:4:CAE/PI/2026/001: file is in the bin; CAE/DC/2026/004: link does not open');
      var run = oPdfMove_(db2, drv, true, NOW), pp = function (f) { var a = [], d = f.par; while (d && d !== fd.root) { a.unshift(d.name); d = d.par; } return a.join(' > '); };
      eq('O181 move: PDFs to the year / job / Yard folders, Editable Docs into Editable there, file ids kept', [pp(q1), pp(q1d), pp(q2), pp(q9), pp(po), pp(pod), pp(c1).replace(/ – .*? >/, ' >'), pp(c1d).replace(/ – .*? >/, ' >'), pp(c3), q1.id === q1.getId()].join('|'),
        'PDF > Quotes > 2026|PDF > Quotes > 2026 > Editable|PDF > Quotes > 2026|PDF > Quotes > 2026|PDF > POs > 2026|PDF > POs > 2026 > Editable|PDF > Projects > Active > CAE-J-2026-001 > Challans|PDF > Projects > Active > CAE-J-2026-001 > Challans > Editable|PDF > Yard > Transfers > 2026|true');
      eq('O182 left where they are: not a PDF (txt), unknown challan, files in the bin, _Samples, Labels; the emptied old folders stay (not binned)', [pp(qx), pp(cx), pp(gone), pp(smp), pp(lab), run.left.join(';'), !!fd.at('PDF > Quotes > Editable'), !!fd.at('PDF > Challans > Editable'), mkOld('Quotes').gone].join('|'),
        'PDF > Quotes|PDF > Challans|PDF > Proformas|PDF > _Samples|PDF > Labels|Challans › CAE-DC-2026-099 Lost.pdf (no record found)|true|true|false');
      eq('O183 after the move every working link still opens and sits in its new folder; the 2 broken ones are reported', run.links.ok + ':' + run.links.bad.length, '4:2');
      var again = oPdfMove_(db2, drv, true, NOW);
      eq('O184 second run: nothing moves (safe to repeat); the PDFs made after the change are never moved', again.moves.length + ':' + pin.moves + ':' + again.links.ok, '0:0:4');
      eq('O186 one file that cannot be moved is listed, the others still move; missing Jobs tab does not stop it', (function () {
        var a1 = fd.file('CAE-Q-2026-001 Again.pdf', mkOld('Quotes')), a2 = fd.file('CAE-PO-2026-001 Robi copy.pdf', mkOld('POs')); a1.moveTo = function () { throw new Error('Access denied'); };
        var r = oPdfMove_(db2, drv, true, NOW), jt = db2.h.Jobs; delete db2.h.Jobs; var p = pt('Challan', 'CAE/DC/2026/001'); db2.h.Jobs = jt;
        return r.left.filter(function (x) { return /Access denied/.test(x); }).length + ':' + pp(a2) + ':' + p.split(' › ').slice(3).join(' > '); })(), '1:PDF > POs > 2026:CAE-J-2026-001 > Challans');
      eq('O187 an older copy with the same name as one already in the new folder is not moved next to it (listed)', (function () { var y = fd.at('PDF > Invoices > 2026') || oPdfDir_(fd.root, [{ n: 'PDF' }, { n: 'Invoices' }, { n: '2026' }], true);
        fd.file('CAE-INV-2026-001 Aziz.pdf', y); var st = fd.file('CAE-INV-2026-001 Aziz.pdf', mkOld('Invoices')), r = oPdfMove_(db2, drv, true, NOW);
        return st.moves + ':' + r.left.filter(function (x) { return /newer copy is already in PDF › Invoices › 2026/.test(x); }).length; })(), '0:1');
      eq('O188 a remade document bins its same-named PDF + Doc made before the change (old type folder only)', (function () { var p1 = fd.file('CAE-PI-2026-001 Remade.pdf', mkOld('Proformas')), p2 = fd.file('CAE-PI-2026-001 Remade', edOld('Proformas')), p3 = fd.file('CAE-PI-2026-001 Other.pdf', mkOld('Proformas'));
        oPdfMake_(db2, 'PI', 'CAE/PI/2026/001', {}, function () { return { file: 'CAE-PI-2026-001 Remade.pdf' }; }, base);
        return [p1.gone, p2.gone, p3.gone].join(','); })(), 'true,true,false');
      eq('O189 two folders of one name already there: always the oldest, whatever order Drive lists them in', (function () { var p = fd.folder('P', null), a = p.createFolder('2026'), b = p.createFolder('2026'); p.ks.reverse();
        return (oSubFind_(p, { n: '2026' }) === a) + ':' + (oSub_(p, { n: '2026' }, true) === a); })(), 'true:true');
      eq('O190 an archived job folder is found even when Projects › Active does not exist (plan + link check), no Active made', (function () { var r0 = fd.folder('R', null), pr = r0.createFolder('PDF').createFolder('Projects'), j = pr.createFolder('Archive').createFolder('2026').createFolder('CAE-J-2026-001 – Old name');
        var path = oPdfPath_(db2, 'Challan', 'CAE/DC/2026/001', NOW), g = oPdfDir_(r0, path.slice(0, 4), false);
        return (g === j) + ':' + !pr.ks.some(function (k) { return k.name === 'Active'; }) + ':' + (oPdfDir_(r0, path, true).par === j); })(), 'true:true:true');
      // --- CodeRabbit CLI review (17 Nov): concurrent detail edits, history-first writes, new PDF never binned
      eq('O191 detail edit with the old title / owner: changed meanwhile by someone else -> STALE, nothing written; not an object -> STALE', (function () { var t0 = byC(r1.code), h0 = db.rows(ODOC_HIST_).length;
        var a1 = officeDocSave(tD, { code: r1.code, rev: 2, was: 'Active', title: 'Changed by Director', owner: t0.owner, old: { title: t0.title, owner: t0.owner } }).ok;
        var a2 = err(function () { officeDocSave(tQ, { code: r1.code, rev: 2, was: 'Active', title: t0.title, owner: 'New owner', old: { title: t0.title, owner: t0.owner } }); });
        var a3 = err(function () { officeDocSave(tQ, { code: r1.code, rev: 2, was: 'Active', title: 'X', owner: 'Y', old: 'x' }); });
        var a4 = officeDocSave(tQ, { code: r1.code, rev: 2, was: 'Active', title: 'Changed by Director', owner: 'QHSE Head', old: { title: 'Changed by Director', owner: t0.owner } }).ok;
        return [a1, a2, a3, byC(r1.code).title, a4, byC(r1.code).owner, db.rows(ODOC_HIST_).length - h0].join(','); })(), 'true,STALE,STALE,Changed by Director,true,QHSE Head,2');
      eq('O192 register write fails -> the register is unchanged, history has the entry + a \"Not applied\" entry', (function () { var u0 = db.update, h0 = db.rows(ODOC_HIST_).length; db.update = function () { throw new Error('sheet busy'); };
        try { var e1 = err(function () { officeDocRevise(tQ, r2.code, 1, 'tx test', '2026-11-17'); }); } finally { db.update = u0; }
        return e1 + ':' + byC(r2.code).rev + ':' + db.rows(ODOC_HIST_).slice(h0).map(function (h) { return h.Note; }).join('/'); })(), 'sheet busy:1:tx test/Not applied (save failed): tx test');
      eq('O193 history write fails -> nothing changes in the register (history goes first)', (function () { var i0 = db.insert; db.insert = function (t) { if (t === ODOC_HIST_) throw new Error('hist down'); return i0.apply(db, arguments); };
        try { var e1 = err(function () { officeDocStatus(tQ, r2.code, 'Withdrawn', 1, 'Active'); }), e2 = err(function () { officeDocSave(tQ, { code: r2.code, rev: 1, was: 'Active', title: 'New title' }); }); } finally { db.insert = i0; }
        return e1 + ',' + e2 + ':' + byC(r2.code).status + ':' + byC(r2.code).title; })(), 'hist down,hist down:Active:Toolbox talk record');
      eq('O194 add: register row fails -> no row, history says Not applied', (function () { var i0 = db.insert, n0 = db.rows(ODOC_REG_).length; db.insert = function (t) { if (t === ODOC_REG_) throw new Error('reg down'); return i0.apply(db, arguments); };
        try { var e1 = err(function () { officeDocSave(tQ, { isNew: true, dept: 'QH', type: 'Form', title: 'Tx', status: 'Draft' }); }); } finally { db.insert = i0; }
        return e1 + ':' + (db.rows(ODOC_REG_).length - n0) + ':' + db.rows(ODOC_HIST_).slice(-1)[0].Note; })(), 'reg down:0:Not applied (save failed): Added as draft');
      eq('O195 a remade PDF written into the old folder is never binned by its own clean-up; older same-named copies are', (function () { var oq = mkOld('Quotes'), nf = fd.file('CAE-Q-2026-001 Fresh.pdf', oq), nd = fd.file('CAE-Q-2026-001 Fresh', edOld('Quotes')), st = fd.file('CAE-Q-2026-001 Fresh.pdf', oq);
        oPdfMake_(db2, 'Quote', 'CAE/Q/2026/001', {}, function () { return { file: 'CAE-Q-2026-001 Fresh.pdf', url: nf.getUrl(), doc: 'https://docs.google.com/document/d/' + nd.id + '/edit' }; }, base);
        return [nf.gone, nd.gone, st.gone].join(','); })(), 'false,false,true');
      eq('O185 no PDF folder at all -> nothing done', oPdfMove_(db2, { base: fd.folder('Empty', null), file: drv.file }, true, NOW).left.join(), 'No PDF folder');
      e3.clock.db = null;
      eq('O156 no sheet: list says not set up, writes NOREG', officeDocList(tD).setup + ':' + err(function () { officeDocStatus(tD, 'CAE-QH-P01', 'Active', 0); }), 'false:NOREG');
    })();
    // --- W3 quotes (SC): list, view, terms, PDF, email (QT1 / QF5 / QF3 reused; stubs for Drive + Gmail)
    if (typeof pdfTestDb_ === 'function') (function () {
      var e4 = oMemEnv_(); OFFICE_ENV_ = e4; var j = JSON.stringify, keepQ5 = QF5_STUB_, keepQ3 = QF3_STUB_;
      var add = function (em, acc) { oSaveLogin_(e4, { email: em, name: em.split('@')[0], depts: acc, password: 'GoodPass1' }); return officeLogin(em, 'GoodPass1', false).token; };
      var db = pdfTestDb_(); upgradeQT(db); db.ensureColumn('Quotes', 'PDF'); e4.clock.db = db;
      (function () { var i0 = db.insert, u0 = db.update, cut = function (o) { Object.keys(o).forEach(function (k) { if (typeof o[k] === 'string' && o[k].charAt(0) === "'") o[k] = o[k].slice(1); }); return o; }; // a sheet drops one leading quote
        db.insert = function (t, r) { return i0.call(db, t, Array.isArray(r) ? r.map(cut) : cut(r)); }; db.update = function (t, r, p) { return u0.call(db, t, r, cut(p)); }; })();
      var Q1 = 'CAE/Q/2026/001', Q2 = 'CAE/Q/2026/002', Q3 = 'CAE/Q/2026/003', Q4 = 'CAE/Q/2026/004';
      db.update('Customers', must(db, 'Customers', 'CustID', 'CUST-0001'), { Email: 'buyer@client.com' });
      db.insert('Terms', [{ ClauseID: 'TC-0101', QuoteType: 'Sale', Section: '4', SectionTitle: 'Payment Terms', ClauseNo: '4.1', Title: 'Schedule', Text: '{{AdvancePct}} advance with the order. Payable within {{PaymentDays}} days.', SortOrder: 410, Active: 'Yes' },
        { ClauseID: 'TC-0102', QuoteType: 'Sale', Section: '5', SectionTitle: 'General', ClauseNo: '5.1', Title: 'Validity', Text: 'Valid for {{ValidityDays}} days.', SortOrder: 510, Active: 'Yes' }]);
      var tD = add('dir@t.com', oDir_()), tS = add('sales@t.com', { SC: 2, PS: 1 }), tV = add('scview@t.com', { SC: 1 }), tY = add('yard@t.com', { YW: 2, PS: 1 });
      var sent = [], made = 0, boom = false, mail = { aliases: function () { return []; }, me: function () { return 'ops@test'; }, user: function () { return ''; },
        name: function (u) { return /^https:\/\/x\/\d+$/.test(u) ? 'PDF ' + u.slice(10) + '.pdf' : ''; },
        blob: function (u) { if (!/^https:\/\/x\/\d+$/.test(u)) throw new Error('gone'); return { getName: function () { return 'PDF ' + u.slice(10) + '.pdf'; } }; },
        send: function (to, s, b, o) { if (boom) throw new Error('Service invoked too many times'); sent.push({ to: to, s: s, b: b, o: o }); } };
      QF5_STUB_ = { make: function (d, w, n, o) { var u = 'https://x/' + (++made); if (!(o && o.noLink)) d.update('Quotes', must(d, 'Quotes', 'QuoteNo', n), { PDF: u }); return { url: u, file: 'PDF ' + made + '.pdf', placeholders: 0 }; },
        drive: { name: function () { return ''; }, trash: function () {} } };
      QF3_STUB_ = { mail: mail, now: function () { return new Date(2026, 10, 20, 9, 5); } };
      try {
        var G = function (t, no) { return officeQuoteGet(t, no || Q1); }, op = function (t, no, o, tv) { return officeQuoteTerm(t, no, tv === undefined ? G(t, no).tv : tv, o); };
        var V = function (v, k) { return v.terms.vars.filter(function (x) { return x.k === k; })[0]; }, C = function (v, id) { var o = null; v.terms.secs.forEach(function (s) { s.cl.forEach(function (c) { if (c.id === id) o = c; }); }); return o; };
        var L1 = officeQuoteList(tV);
        eq('O196 list: any SC level, 4 quotes, read only for SC View, amounts sent', L1.rows.length + ':' + L1.can + ':' + L1.money + ':' + (typeof L1.rows[0].total), '4:false:true:number');
        eq('O197 list refused for yard / bad token; Sales can write', [err(function () { officeQuoteList(tY); }), err(function () { officeQuoteList('x'); }), officeQuoteList(tS).can].join(), 'NOACCESS,NOSESSION,true');
        var v1 = G(tV), r1 = L1.rows.filter(function (r) { return r.no === Q1; })[0];
        eq('O198 Rental fields (page names) + fixed tokens', v1.terms.vars.map(function (x) { return x.k + (x.kind === 'fixed' ? '*' : ''); }).join(), 'AdvancePct,PaymentDays,ValidityDays,LateInterest,MinMonths,NoticeDays,PartPeriod,PeriodDays*,BillingSchedule*');
        eq('O199 Sale has no hire fields', G(tV, Q2).terms.vars.filter(function (x) { return x.kind !== 'fixed'; }).length, 4);
        eq('O200 clause text {Token} on the page, never {{ }}', j(G(tV, Q2).terms.secs).indexOf('{{') < 0 && /\{PaymentDays\}/.test(j(G(tV, Q2).terms.secs)), true);
        eq('O201 list + view agree on fill / changed (min hire 2 = 1 change, 8 [ ] to fill)', [r1.fill, r1.changed, v1.fill, v1.changed].join(), '8,1,8,1');
        eq('O202 view: lines (size from Items, optional line), totals + words, dates', v1.lines.length + ':' + v1.lines[3].optional + ':' + v1.tot.vatPct + ':' + /^Taka /.test(v1.tot.words) + ':' + v1.date + ':' + v1.valid, '4:true:15:true:2026-11-20:2026-12-20');
        eq('O203 tv is a number, same when nothing changed', typeof v1.tv === 'number' && v1.tv > 0 && G(tS).tv === v1.tv, true);
        var v2 = op(tS, Q1, { k: 'var', key: 'AdvancePct', value: 40 });
        eq('O204 field change: value, token text, advance, stored 0.4, new tv', [V(v2, 'AdvancePct').value, V(v2, 'AdvancePct').tok, v2.tot.advPct, must(db, 'Quotes', 'QuoteNo', Q1).AdvancePct, v2.tv !== v1.tv].join(), '40,40%,40,0.4,true');
        eq('O205 old tv -> STALE, nothing written', err(function () { officeQuoteTerm(tS, Q1, v1.tv, { k: 'var', key: 'AdvancePct', value: 30 }); }) + ':' + must(db, 'Quotes', 'QuoteNo', Q1).AdvancePct, 'STALE:0.4');
        eq('O206 bad values refused', [err(function () { op(tS, Q1, { k: 'var', key: 'AdvancePct', value: 101 }); }), err(function () { op(tS, Q1, { k: 'var', key: 'PaymentDays', value: 2.5 }); }),
          err(function () { op(tS, Q1, { k: 'var', key: 'PaymentDays', value: '9' }); }), err(function () { op(tS, Q1, { k: 'var', key: 'Nope', value: 1 }); }), err(function () { op(tS, Q1, { k: 'var', key: 'LateInterest', value: 1.155 }); })].join(),
          'BADINPUT|Advance with the order,BADINPUT|Invoices payable within,BADINPUT|Invoices payable within,BADINPUT|field,BADINPUT|Late payment interest');
        eq('O207 1.15 % late interest kept (no float slip)', V(op(tS, Q1, { k: 'var', key: 'LateInterest', value: 1.15 }), 'LateInterest').value, 1.15);
        var v3 = op(tS, Q1, { k: 'var', key: 'AdvancePct', value: null });
        eq('O208 back to standard', V(v3, 'AdvancePct').value + ':' + must(db, 'Quotes', 'QuoteNo', Q1).AdvancePct, 'null:0.5');
        eq('O209 part month pick', must(db, 'Quotes', 'QuoteNo', (op(tS, Q1, { k: 'var', key: 'PartPeriod', value: 'Pro rata' }), Q1)).PartPeriodRule + ':' + err(function () { op(tS, Q1, { k: 'var', key: 'PartPeriod', value: 'Weekly' }); }), 'Pro rata:BADINPUT|Part month');
        var cl0 = v1.terms.secs[0].cl[0], pc = null; G(tV, Q2).terms.secs.forEach(function (s) { s.cl.forEach(function (c) { if (!pc && /\{PaymentDays\}/.test(c.text)) pc = c; }); });
        var v4 = op(tS, Q2, { k: 'clause', id: pc.id, text: 'Pay within {PaymentDays} days, please.' }), ov = qtRows_(db, Q2).filter(function (o) { return o.ClauseID === pc.id; })[0];
        eq('O210 clause wording: {Field} stored as {{Field}}, shown changed', ov.Action + ':' + ov.Text + ':' + C(v4, pc.id).st + ':' + C(v4, pc.id).text, 'Replace:Pay within {{PaymentDays}} days, please.:changed:Pay within {PaymentDays} days, please.');
        eq('O211 unknown field, stray brace, empty, too long refused', [err(function () { op(tS, Q2, { k: 'clause', id: pc.id, text: 'Pay {Foo} now' }); }), err(function () { op(tS, Q2, { k: 'clause', id: pc.id, text: 'Pay } now' }); }),
          err(function () { op(tS, Q2, { k: 'clause', id: pc.id, text: '  ' }); }), err(function () { op(tS, Q2, { k: 'clause', id: pc.id, text: new Array(1002).join('a') }); }), err(function () { op(tS, Q2, { k: 'clause', id: pc.id, text: 'Pay {{PaymentDays}}' }); })].join(),
          'BADINPUT|wording,BADINPUT|wording,BADINPUT|wording,BADINPUT|wording,BADINPUT|wording');
        op(tS, Q2, { k: 'clause', id: pc.id, text: '=HYPERLINK("x")' });
        var ins0 = db.insert, seen = []; db.insert = function (t, r) { if (t === 'QuoteTerms') (Array.isArray(r) ? r : [r]).forEach(function (x) { seen.push(x.Text); }); return ins0.call(db, t, r); };
        op(tS, Q2, { k: 'var', key: 'ValidityDays', value: 21 }); db.insert = ins0;
        eq('O212 formula-like wording always written with the text mark (also when another change re-writes the rows)', seen.join() + ':' + qtRows_(db, Q2).filter(function (o) { return o.ClauseID === pc.id; })[0].Text, '\'=HYPERLINK("x"):=HYPERLINK("x")');
        eq('O213 fill in [Description] -> one less to fill', op(tS, Q1, { k: 'clause', id: cl0.id, text: 'Scaffold to the boiler house.' }).fill, 7);
        var v5 = op(tS, Q2, { k: 'clause', id: pc.id, reset: true });
        eq('O214 clause back to standard (row gone)', C(v5, pc.id).st + ':' + qtRows_(db, Q2).filter(function (o) { return o.ClauseID === pc.id; }).length, 'std:0');
        var v6 = op(tS, Q2, { k: 'clause', id: pc.id, remove: true });
        eq('O215 remove: shown struck, PDF leaves it out; edit / reset-twice rules', C(v6, pc.id).st + ':' + (j(PDF_SPECS.Quote(db, Q2).blocks).indexOf('Payable within') < 0) + ':' + (j(PDF_SPECS.Quote(db, Q2).blocks).indexOf('Valid for') >= 0) + ':' + err(function () { op(tS, Q2, { k: 'clause', id: pc.id, text: 'x y' }); }), 'removed:true:true:BADINPUT|clause');
        eq('O216 put back; back on a normal clause refused', C(op(tS, Q2, { k: 'clause', id: pc.id, back: true }), pc.id).st + ':' + err(function () { op(tS, Q2, { k: 'clause', id: pc.id, back: true }); }), 'std:BADINPUT|clause');
        var v7 = op(tS, Q1, { k: 'add', sec: -1, text: 'Night work at 1.5 x the day rate.' }), v8 = op(tS, Q1, { k: 'add', sec: 0, text: 'Extra scope line.' });
        var sp = v8.terms.secs[v8.terms.secs.length - 1];
        eq('O217 add: special section at the end + clause in section 1 (ids A0, A1)', sp.t + ':' + sp.cl.map(function (c) { return c.id + '=' + c.st; }).join() + ':' + v8.terms.secs[0].cl.filter(function (c) { return c.st === 'added'; }).map(function (c) { return c.id; }).join(), 'Special Conditions:A1=added:A0');
        eq('O218 special condition prints in the PDF', j(PDF_SPECS.Quote(db, Q1).blocks).indexOf('Night work at 1.5') >= 0, true);
        var aid = sp.cl[0].id, v9 = op(tS, Q1, { k: 'clause', id: aid, text: 'Night work at 2 x the day rate.' });
        eq('O219 added clause: edit, reset refused, delete', C(v9, aid).text + ':' + err(function () { op(tS, Q1, { k: 'clause', id: aid, reset: true }); }) + ':' + j(op(tS, Q1, { k: 'clause', id: aid, remove: true }).terms).indexOf('Night work') , 'Night work at 2 x the day rate.:BADINPUT|clause:-1');
        eq('O220 unknown clause / section / change refused', [err(function () { op(tS, Q1, { k: 'clause', id: 'TC-9999', remove: true }); }), err(function () { op(tS, Q1, { k: 'clause', id: 'A9', remove: true }); }), err(function () { op(tS, Q1, { k: 'add', sec: 99, text: 'x y' }); }),
          err(function () { op(tS, Q1, { k: 'drop' }); }), err(function () { op(tS, Q1, null); }), err(function () { op(tS, Q1, [1]); })].join(), 'NOTFOUND,NOTFOUND,BADINPUT|section,BADINPUT|change,BADINPUT|change,BADINPUT|change');
        var vR = op(tS, Q1, { k: 'resetAll' });
        eq('O221 all to standard (min hire 2 -> standard 1, rows gone)', vR.changed + ':' + qtRows_(db, Q1).length + ':' + must(db, 'Quotes', 'QuoteNo', Q1).MinMonths, '0:0:1');
        eq('O222 SC View / yard / bad token cannot change terms; Director can', [err(function () { op(tV, Q1, { k: 'resetAll' }); }), err(function () { officeQuoteTerm(tY, Q1, 1, { k: 'resetAll' }); }), err(function () { officeQuoteTerm('x', Q1, 1, { k: 'resetAll' }); }), op(tD, Q1, { k: 'resetAll' }).changed].join(), 'NOACCESS,NOACCESS,NOSESSION,0');
        eq('O223 unknown / junk quote numbers', [err(function () { G(tV, 'CAE/Q/2026/999'); }), err(function () { G(tV, { a: 1 }); }), err(function () { G(tV, '../../x'); }), err(function () { officeQuoteTerm(tS, 'nope', 1, { k: 'resetAll' }); })].join(), 'NOTFOUND,NOTFOUND,NOTFOUND,NOTFOUND');
        eq('O224 tv must be the number shown (string / missing = STALE)', [err(function () { officeQuoteTerm(tS, Q1, String(G(tS).tv), { k: 'resetAll' }); }), err(function () { officeQuoteTerm(tS, Q1, undefined, { k: 'resetAll' }); })].join(), 'STALE,STALE');
        // PDF: the stored one while current; locked quotes never remade; SC View never makes one
        eq('O225a SC View: no PDF yet -> NOPDF (makes nothing)', err(function () { officeQuotePdf(tV, Q2); }) + ':' + made, 'NOPDF:0');
        var p1 = officeQuotePdf(tS, Q2), p2 = officeQuotePdf(tV, Q2), vp = G(tV, Q2);
        eq('O225 PDF made once, then the same link (View too); view sends it', p1.made + ':' + p2.made + ':' + (p1.url === p2.url) + ':' + (vp.pdf === p1.url) + ':' + made, 'true:false:true:true:1');
        op(tS, Q2, { k: 'var', key: 'ValidityDays', value: 20 });
        eq('O226 a terms change -> view has no PDF; View gets the old one, Staff makes a new one', G(tV, Q2).pdf + ':' + officeQuotePdf(tV, Q2).made + ':' + officeQuotePdf(tS, Q2).made + ':' + made, ':false:true:2');
        db.update('Customers', must(db, 'Customers', 'CustID', 'CUST-0001'), { Name: 'Test Client Renamed' });
        eq('O227 anything printed changes the PDF version (customer renamed) -> made again', officeQuotePdf(tS, Q2).made + ':' + made, 'true:3');
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q2), { PDF: 'https://x/77' });
        eq('O227b a PDF made elsewhere (panel remakes on every save) is trusted', officeQuotePdf(tS, Q2).url + ':' + made, 'https://x/77:3');
        e4.put('OQPB:x', 1); e4.put('OQPB:' + Q3, { t: 'other', u: e4.now() + 60000 }); db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q3), { PDF: '' });
        eq('O228 one PDF make per quote at a time', err(function () { officeQuotePdf(tS, Q3); }), 'BUSY');
        var lz = e4.get('OQPB:' + Q3).t; e4.put('OQPB:' + Q3, { t: 'other', u: e4.now() - 1 }); var mz = made, pz = officeQuotePdf(tS, Q3);
        eq('O324 PDF lease: a run-out lease is taken over; the new one is removed after the make (owner token)', [lz, pz.made, made - mz, e4.get('OQPB:' + Q3)].join('|'), 'other|true|1|');
        // email
        var A = function (no, o) { return Object.assign({ to: 'buyer@client.com', cc: '', note: '' }, o || {}); }, ns = sent.length;
        eq('O229 [to fill] left -> TOFILL, nothing sent', err(function () { officeQuoteEmail(tS, Q1, G(tS).tv, A(Q1)); }) + ':' + (sent.length - ns), 'TOFILL|8:0');
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q2), { Status: 'Draft' }); var vq = G(tS, Q2);
        var m1 = officeQuoteEmail(tS, Q2, vq.tv, A(Q2, { cc: 'Sales@T.com', note: 'As discussed on site today.' })), s1 = sent[sent.length - 1];
        eq('O230 email: sent with a fresh PDF, Draft -> Sent, note after the greeting, cc', m1.status + ':' + m1.was + ':' + s1.to + ':' + s1.o.cc + ':' + /^Dear [^\n]+,\n\nAs discussed on site today\.\n\nPlease find/.test(s1.b) + ':' + s1.o.attachments[0].getName(), 'Sent:Draft:buyer@client.com:sales@t.com:true:PDF 77.pdf');
        eq('O231 log says who (office login)', db.rows('Log').filter(function (x) { return x.Action === 'Quote emailed' && x.Ref === Q2; }).map(function (x) { return x.User; }).pop() + ':' + db.rows('Log').filter(function (x) { return x.Action === 'Quote terms'; }).map(function (x) { return x.User; }).pop() + ':' + OQ_ACT_, 'office:sales@t.com:office:sales@t.com:');
        eq('O232 after sending: view still has the PDF (status change only)', G(tS, Q2).pdf !== '', true);
        ns = sent.length;
        eq('O233 refusals send nothing', [err(function () { officeQuoteEmail(tS, Q2, 1, A(Q2)); }), err(function () { officeQuoteEmail(tS, Q2, G(tS, Q2).tv, A(Q2, { to: 'not-an-email' })); }), err(function () { officeQuoteEmail(tS, Q2, G(tS, Q2).tv, A(Q2, { to: '' })); }),
          err(function () { officeQuoteEmail(tS, Q2, G(tS, Q2).tv, A(Q2, { to: new Array(12).join('a@b.co,') })); }), err(function () { officeQuoteEmail(tS, Q2, G(tS, Q2).tv, A(Q2, { note: new Array(2002).join('n') })); }),
          err(function () { officeQuoteEmail(tS, Q2, G(tS, Q2).tv, A(Q2, { cc: ['x'] })); }), err(function () { officeQuoteEmail(tV, Q2, G(tV, Q2).tv, A(Q2)); }), err(function () { officeQuoteEmail(tY, Q2, 1, A(Q2)); })].join() + ':' + (sent.length - ns),
          'STALE,BADINPUT|to,BADINPUT|to,BADINPUT|to,BADINPUT|message,BADINPUT|cc,NOACCESS,NOACCESS:0');
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q4), { Status: 'Lost' });
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q3), { Status: 'Expired' });
        eq('O234 Lost / Expired: not sent (QSTATE), terms locked (QLOCKED)', [err(function () { officeQuoteEmail(tS, Q4, G(tS, Q4).tv, A(Q4)); }), err(function () { officeQuoteEmail(tS, Q3, G(tS, Q3).tv, A(Q3)); }), err(function () { op(tS, Q4, { k: 'resetAll' }); }), G(tS, Q4).locked].join() + ':' + (sent.length - ns), 'QSTATE|Lost,QSTATE|Expired,QLOCKED,STATUS:0');
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q3), { Status: 'Sent' }); db.insert('Jobs', { JobNo: 'CAE/J/2026/009', QuoteNo: Q3, Status: 'Active' });
        eq('O235 quote with a job: terms locked (JOB), list shows the job', G(tS, Q3).locked + ':' + err(function () { op(tS, Q3, { k: 'resetAll' }); }) + ':' + officeQuoteList(tS).rows.filter(function (r) { return r.no === Q3; })[0].job, 'JOB:QLOCKED:CAE/J/2026/009');
        eq('O236a a second send within a minute -> SENTNOW', err(function () { officeQuoteEmail(tS, Q2, G(tS, Q2).tv, A(Q2)); }), 'SENTNOW');
        e4.cdel('OQE:' + Q2); boom = true; ns = sent.length; var st2 = must(db, 'Quotes', 'QuoteNo', Q2).Status;
        eq('O236 Gmail error: message says nothing was sent, status unchanged', /nothing was sent/.test(err(function () { officeQuoteEmail(tS, Q2, G(tS, Q2).tv, A(Q2)); })) + ':' + (must(db, 'Quotes', 'QuoteNo', Q2).Status === st2), 'true:true');
        boom = false;
        var dy = Math.floor((e4.now() + 216e5) / 864e5); e4.put('OQM:sales@t.com', { d: dy, n: 30 });
        eq('O236b 30 emails a day per login -> LIMIT', err(function () { officeQuoteEmail(tS, Q2, G(tS, Q2).tv, A(Q2)); }), 'LIMIT');
        e4.put('OQM:sales@t.com', { d: dy - 1, n: 30 }); ns = sent.length; var mY = officeQuoteEmail(tS, Q2, G(tS, Q2).tv, A(Q2));
        eq('O325 the day count is kept in Script Properties for the whole Dhaka day; a new day starts at 0', [sent.length - ns, JSON.stringify(e4.get("OQM:sales@t.com"))].join("|"), "1|" + JSON.stringify({ d: dy, n: 1 }));
        // CR2: the preparer is part of the version the sender saw
        e4.cdel('OQE:' + Q2); var tvP = G(tS, Q2).tv, qP = must(db, 'Quotes', 'QuoteNo', Q2), pb0 = qP.PreparedBy; db.update('Quotes', qP, { PreparedBy: 'STF-777' });
        eq('O326 another preparer since the view -> STALE, nothing sent', err(function () { officeQuoteEmail(tS, Q2, tvP, A(Q2)); }) + ':' + (sent.length - ns), 'STALE:1');
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q2), { PreparedBy: pb0 == null ? '' : pb0 });
        // CR15: Gmail took it, the status / log write failed -> SENTNOREC, durable receipt, no second delivery
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q2), { Status: 'Draft' });
        var s0m = mail.send, u0m = db.update, failQ = false; mail.send = function () { s0m.apply(mail, arguments); failQ = true; };
        db.update = function (t) { if (t === 'Quotes' && failQ) { failQ = false; throw new Error('Service Spreadsheets timed out'); } return u0m.apply(db, arguments); };
        ns = sent.length; var eN = err(function () { officeQuoteEmail(tS, Q2, G(tS, Q2).tv, A(Q2)); }); mail.send = s0m; db.update = u0m;
        var stN = must(db, 'Quotes', 'QuoteNo', Q2).Status; e4.clock.now += 120000; var eN2 = err(function () { officeQuoteEmail(tS, Q2, G(tS, Q2).tv, A(Q2)); });
        eq('O336 the next try records the send that went out: Sent + a log line, and refuses a second delivery', [stN, must(db, 'Quotes', 'QuoteNo', Q2).Status, /recorded later/.test(j(db.rows('Log').slice(-2))), e4.get('OQES:' + Q2).done].join('|'), 'Draft|Sent|true|1');
        eq('O327 delivered but not recorded: SENTNOREC, counted, a resend within 10 min refused', [eN, eN2, sent.length - ns, e4.get('OQM:sales@t.com').n, e4.get('OQES:' + Q2).nr].join('|'), 'SENTNOREC|SENTNOW|1|2|1');
        e4.clock.now += 600000; e4.cdel('OQE:' + Q2);
        // CR4 / CR8: fingerprint of the spec that was rendered; a PDF made without images is tried again later
        var q5k = qf5Pdf_, mk5 = made; qf5Pdf_ = function () { var r = q5k.apply(this, arguments); OSG_FELL_ = true; return r; };
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q2), { PDF: '' }); var f1p;
        try { f1p = officeQuotePdf(tS, Q2); } finally { qf5Pdf_ = q5k; }
        var ni = e4.get('OQP:' + Q2).ni, f2p = officeQuotePdf(tS, Q2); e4.clock.now += 660000; var f3p = officeQuotePdf(tS, Q2);
        eq('O328 PDF made without the images: current for 10 min, then made again (with images)', [f1p.made, ni, f2p.made, f3p.made, made - mk5, e4.get('OQP:' + Q2).ni].join('|'), 'true|1|false|true|2|');
        var sm6 = QF5_STUB_.make, nm6 = []; QF5_STUB_.make = function (d) { nm6.push(String(must(d, 'Customers', 'CustID', 'CUST-0001').Name)); if (nm6.length === 1) db.update('Customers', must(db, 'Customers', 'CustID', 'CUST-0001'), { Name: 'Renamed During Export' }); return sm6.apply(this, arguments); };
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q2), { PDF: '' }); var mk6 = made, b329 = '', c329 = '', p329 = null;
        try { try { officeQuotePdf(tS, Q2); } catch (e) { b329 = String(e && e.message || e); } c329 = String(must(db, 'Quotes', 'QuoteNo', Q2).PDF || ''); p329 = officeQuotePdf(tS, Q2); } finally { QF5_STUB_.make = sm6; }
        eq('O329 renamed during the render -> that PDF gets no link (BUSY); the next Open renders the new name and links it', [b329, c329, p329.made, made - mk6, nm6[0] !== 'Renamed During Export', nm6[1], must(db, 'Quotes', 'QuoteNo', Q2).PDF === 'https://x/' + made].join('|'), 'BUSY||true|2|true|Renamed During Export|true');
        // CR7: a PDF from the sheet panel (no OQP record) is out of date after a terms change here
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q2), { PDF: 'https://x/88' }); var mk7 = made, t7 = officeQuotePdf(tS, Q2).url;
        op(tS, Q2, { k: 'var', key: 'ValidityDays', value: 22 });
        eq('O330 panel PDF trusted until a change here, then made again', [t7, officeQuotePdf(tS, Q2).made, made - mk7].join('|'), 'https://x/88|true|1');
        // locked quote keeps its PDF (Q3 has a job now)
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q3), { PDF: 'https://x/55' }); e4.put('OQP:' + Q3, { v: 1, f: 'https://x/55' }); var m0 = made;
        eq('O239 locked quote: stored PDF opened / emailed, never made again', officeQuotePdf(tS, Q3).url + ':' + G(tS, Q3).pdf + ':' + (made - m0), 'https://x/55:https://x/55:0');
        // a failing sheet write in the middle of qtSave_ puts the old rows back
        op(tS, Q2, { k: 'add', sec: -1, text: 'Keep me.' }); var n0 = qtRows_(db, Q2).length, i1 = db.insert;
        var once = 1; db.insert = function (t, r) { if (t === 'QuoteTerms' && once) { once = 0; throw new Error('Service Spreadsheets timed out'); } return i1.call(db, t, r); };
        var eB = err(function () { op(tS, Q2, { k: 'add', sec: -1, text: 'Lost?' }); }); db.insert = i1;
        eq('O240 sheet error mid-save -> BUSY, old clause rows back', eB + ':' + (qtRows_(db, Q2).length === n0) + ':' + qtRows_(db, Q2).some(function (o) { return o.Text === 'Keep me.'; }), 'BUSY:true:true');
        op(tS, Q2, { k: 'var', key: 'PaymentDays', value: 9 }); once = 1; db.insert = function (t, r) { if (t === 'QuoteTerms' && once) { once = 0; throw new Error('Service Spreadsheets timed out'); } return i1.call(db, t, r); };
        var eP = err(function () { op(tS, Q2, { k: 'var', key: 'PaymentDays', value: 14 }); }); db.insert = i1;
        eq('O335 sheet error after the quote row was written -> BUSY, PaymentDays back to 9, the old view still saves', [eP, must(db, 'Quotes', 'QuoteNo', Q2).PaymentDays, op(tS, Q2, { k: 'var', key: 'PaymentDays', value: 14 }) ? must(db, 'Quotes', 'QuoteNo', Q2).PaymentDays : 'x'].join('|'), 'BUSY|9|14');
        op(tS, Q2, { k: 'var', key: 'PaymentDays', value: null });
        // placeholders counted as the PDF counts them (long, newline, empty)
        op(tS, Q2, { k: 'clause', id: 'TC-0102', text: 'Valid at [' + new Array(91).join('s') + '] and [] for {ValidityDays} days.' });
        eq('O241 long / empty [ ] count like the PDF -> TOFILL|2', err(function () { officeQuoteEmail(tS, Q2, G(tS, Q2).tv, A(Q2)); }) + ':' + G(tS, Q2).fill, 'TOFILL|2:2');
        eq('O242 wording back to the standard text = standard (no row)', C(op(tS, Q2, { k: 'clause', id: 'TC-0102', text: 'Valid for {ValidityDays} days.' }), 'TC-0102').st + ':' + qtRows_(db, Q2).filter(function (o) { return o.ClauseID === 'TC-0102'; }).length, 'std:0');
        db.insert('QuoteTerms', { QuoteNo: Q2, ClauseID: 'TC-0102', Action: 'Replace', Section: '5', ClauseNo: '5.1', Text: '', SortOrder: 510 });
        eq('O243 a blank Replace row (hand-made) does not block changes', V(op(tS, Q2, { k: 'var', key: 'AdvancePct', value: 45 }), 'AdvancePct').value, 45);
        var ins2 = db.insert, all = []; db.insert = function (t, r) { if (t === 'QuoteTerms') (Array.isArray(r) ? r : [r]).forEach(function (x) { all.push(x.Text); }); return ins2.call(db, t, r); };
        op(tS, Q2, { k: 'var', key: 'AdvancePct', value: 46 }); db.insert = ins2;
        eq('O244 every clause text written with the text mark', all.filter(function (x) { return !/^'/.test(x); }).join('|') + ':' + all.length, ':1');
        db.ensureColumn('Quotes', 'Total'); db.update('Quotes', must(db, 'Quotes', 'QuoteNo', Q4), { Total: 1234.5 });
        eq('O245 list uses the sheet Total when there is one', officeQuoteList(tS).rows.filter(function (r) { return r.no === Q4; })[0].total, 1234.5);
        eq('O237 W3 calls are on the web API list', ['officeQuoteList', 'officeQuoteGet', 'officeQuoteTerm', 'officeQuotePdf', 'officeQuoteEmail'].every(function (n) { return OFFICE_WEB_API_.indexOf(n) >= 0; }), true);
        eq('O238 user_ is the Google user again outside a web call', OQ_ACT_ === '' && user_() === OQ_user0_(), true);
        var QU = [Q1, Q2, Q3, Q4].filter(function (n) { return !oQLocked_(db, oQRow_(db, n)); })[0] || Q1;
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', QU), { PreparedBy: 'STF-0777' });
        eq('O323 D2: terms of a quote someone else prepared: QPREP for Sales, a Director may', [err(function () { op(tS, QU, { k: 'var', key: 'PaymentDays', value: 9 }); }), err(function () { op(tD, QU, { k: 'var', key: 'PaymentDays', value: 9 }); })].join(','), 'QPREP,no error');
        db.update('Quotes', must(db, 'Quotes', 'QuoteNo', QU), { PreparedBy: '' });
      } finally { QF5_STUB_ = keepQ5; QF3_STUB_ = keepQ3; }
    })();
    // --- W4 new / edit quote (SC Staff+): form, new customer / project, save (panel save reused), PDF grid of 7 columns
    if (typeof pdfTestDb_ === 'function') (function () {
      var e5 = oMemEnv_(); OFFICE_ENV_ = e5; var keepQ5 = QF5_STUB_;
      var add = function (em, acc) { oSaveLogin_(e5, { email: em, name: em.split('@')[0], depts: acc, password: 'GoodPass1' }); return officeLogin(em, 'GoodPass1', false).token; };
      var db = pdfTestDb_(); upgradeQT(db); db.ensureColumn('Quotes', 'PDF'); if (typeof upgradeO7 === 'function') { try { upgradeO7(db); } catch (x) { /* sets optional */ } }
      e5.clock.db = db; e5.clock.now = new Date(2026, 10, 20, 10, 0).getTime();
      db.insert('Staff', { StaffID: 'STF-0001', Name: 'Jamal Uddin' });
      var sq = find(db.rows('Sequences'), 'SeqKey', 'Q-2026'); if (sq) db.update('Sequences', sq, { LastNo: 4 }); else nextIds(db, 'Q', 4, new Date(2026, 10, 20));
      db.update('Customers', must(db, 'Customers', 'CustID', 'CUST-0001'), { Email: 'buyer@client.com' });
      var Q2 = 'CAE/Q/2026/002', Q4 = 'CAE/Q/2026/004', made = 0, boom = false;
      QF5_STUB_ = { make: function (d, w, n, o) { if (boom) throw new Error('Drive is down'); var u = 'https://x/' + (++made); if (!(o && o.noLink)) d.update('Quotes', must(d, 'Quotes', 'QuoteNo', n), { PDF: u }); return { url: u, file: 'PDF ' + made + '.pdf', placeholders: 0 }; },
        drive: { name: function () { return ''; }, trash: function () {} } };
      var tD = add('dir4@t.com', oDir_()), tS = (function () { var t = add('sales4@t.com', { SC: 2 }), L = e5.get('OL:sales4@t.com'); L.staff = 'STF-0001'; e5.put('OL:sales4@t.com', L); return t; })(), tV = add('scv4@t.com', { SC: 1 }), tY = add('yard4@t.com', { YW: 2, PS: 1 }), tA = add('acc4@t.com', { AC: 2, PR: 2, SC: 1 });
      var j = JSON.stringify, n0 = function () { return db.rows('Quotes').length; };
      var ql = function (no) { return db.rows('QuoteLines').filter(function (l) { return l.QuoteNo === no; }).sort(function (a, b) { return a.LineNo - b.LineNo; }); };
      var base = function (o) { return Object.assign({ type: 'Rental', cust: 'CUST-0001', site: 'SITE-0001', attention: '', subject: '', date: '2026-11-20', valid: '2026-12-20', prep: 'STF-0001', adv: 50,
        lines: [{ code: 'RL-STD-20', desc: 'Ringlock standard 2.0 m', qty: 100, unit: 'pc / month', rate: 90 }, { code: '', desc: 'Transport', qty: 2, unit: 'trip', rate: 5000 }] }, o || {}); };
      var bad = function (t, o) { return err(function () { officeQuoteSave(t, base(o)); }); };
      var L1 = function (o) { return base({ lines: [Object.assign({ code: '', desc: 'Item', qty: 1, unit: 'pc', rate: 10 }, o)] }); };
      try {
        eq('O250 W4 calls are on the web API list; the scope set-up is not', ['officeQuoteForm', 'officeCustomerAdd', 'officeSiteAdd', 'officeQuoteSave'].every(function (n) { return OFFICE_WEB_API_.indexOf(n) >= 0; }) && OFFICE_WEB_API_.indexOf('officeScopeItemsAdd') < 0, true);
        eq('O251 form: SC View / Accounts (SC View) / Yard / no session refused', [err(function () { officeQuoteForm(tV, ''); }), err(function () { officeQuoteForm(tA, ''); }), err(function () { officeQuoteForm(tY, ''); }), err(function () { officeQuoteForm('nope', ''); })].join(','), 'NOACCESS,NOACCESS,NOACCESS,NOSESSION');
        var F = officeQuoteForm(tS, '');
        eq('O252 new form: customers, projects, items with rates, units, company rates, no quote', [F.money, F.customers.length, F.sites[0].id, F.items.some(function (i) { return i.code === 'RL-STD-20' && i.hire === 90; }), F.units.indexOf('pc') >= 0, F.set.vat, F.set.adv, F.set.validDays, F.quote, F.today].join('|'), 'true|1|SITE-0001|true|true|15|50|30||2026-11-20');
        eq('O253 old-format quotes (months 2, milestone) refused for edit: QOLD', [err(function () { officeQuoteForm(tS, 'CAE/Q/2026/001'); }), err(function () { officeQuoteForm(tS, 'CAE/Q/2026/003'); })].join(','), 'QOLD|2,QOLD|2');
        var F4 = officeQuoteForm(tS, Q4);
        eq('O254 edit form: old Service quote opens as Project, lines in the 7 columns, ev', [F4.quote.type, F4.quote.lines.length, F4.quote.lines[0].unit, F4.quote.lines[0].rate, typeof F4.quote.ev, F4.quote.adv].join('|'), 'Project|1|visit|6000|number|50');
        // new customer / project
        var c1 = officeCustomerAdd(tS, { name: '  New  Builders Ltd ', contact: 'Mr. Karim', phone: '01811-222333', email: 'Karim@NB.test', address: 'Gulshan' });
        eq('O255 new customer registered at once', [/^CUST-\d+$/.test(c1.id), c1.name, c1.email, c1.phone, must(db, 'Customers', 'CustID', c1.id).Status].join('|'), 'true|New Builders Ltd|Karim@NB.test|01811-222333|Active');
        eq('O256 duplicates refused with the existing id: name (Ltd / case / dots), phone, email', [err(function () { officeCustomerAdd(tS, { name: 'NEW BUILDERS LIMITED.' }); }), err(function () { officeCustomerAdd(tS, { name: 'Other Co', phone: '+880 1811 222333' }); }),
          err(function () { officeCustomerAdd(tS, { name: 'Third', email: 'buyer@CLIENT.com' }); }), err(function () { officeCustomerAdd(tS, { name: 'the test client' }); })].join(','), 'DUP|' + c1.id + '|name,DUP|' + c1.id + '|phone,DUP|CUST-0001|email,DUP|CUST-0001|name');
        eq('O257 bad customer input refused', [err(function () { officeCustomerAdd(tS, { name: '  ' }); }), err(function () { officeCustomerAdd(tS, { name: new Array(200).join('a') }); }), err(function () { officeCustomerAdd(tS, { name: 'X1', phone: 'call me' }); }),
          err(function () { officeCustomerAdd(tS, { name: 'X2', email: 'x@' }); }), err(function () { officeCustomerAdd(tS, 'str'); }), err(function () { officeCustomerAdd(tS, { name: ['a'] }); }), err(function () { officeCustomerAdd(tV, { name: 'Viewer Co' }); })].join(','),
          'BADINPUT|name,BADINPUT|name,BADINPUT|phone,BADINPUT|email,BADINPUT|name,BADINPUT|name,NOACCESS');
        var c2 = officeCustomerAdd(tS, { name: '=HYPERLINK("x")' });
        eq('O258 formula-like name stored as text', String(must(db, 'Customers', 'CustID', c2.id).Name).charAt(0), "'");
        var s1 = officeSiteAdd(tS, { cust: c1.id, project: 'Tower B façade', address: 'Plot 9, Gulshan' });
        eq('O259 new project for the customer; same project + address again -> DUP with its id', [/^SITE-\d+$/.test(s1.id), s1.cust, err(function () { officeSiteAdd(tS, { cust: c1.id, project: 'tower b FAÇADE', address: 'plot 9 gulshan' }); })].join('|'), 'true|' + c1.id + '|DUP|' + s1.id + '|project');
        eq('O260 project: same name for another customer is fine; bad input refused', [!!officeSiteAdd(tS, { cust: 'CUST-0001', project: 'Tower B façade', address: 'Plot 9, Gulshan' }).id, err(function () { officeSiteAdd(tS, { cust: 'CUST-9999', project: 'P' }); }),
          err(function () { officeSiteAdd(tS, { cust: c1.id, project: '' }); }), err(function () { officeSiteAdd(tY, { cust: c1.id, project: 'Y' }); })].join(','), 'true,BADINPUT|customer,BADINPUT|project,NOACCESS');
        // save new Rental
        var r1 = officeQuoteSave(tS, base({ attention: 'Mr. X', subject: '-Hire' })), q1 = must(db, 'Quotes', 'QuoteNo', r1.no), l1 = ql(r1.no);
        eq('O261 new Rental saved as Draft Rev 0; "/ month" = Unit pc + Monthly + Months 1, one-off = blank months', [r1.rev, r1.status, l1.length, l1[0].Unit, l1[0].Billing, l1[0].Months, l1[1].Unit, l1[1].Billing, l1[1].Months, q1.AdvancePct, q1.PreparedBy].join('|'), '0|Draft|2|pc|Monthly|1|trip|One-off||0.5|STF-0001');
        var t1 = quoteTotals(db, r1.no);
        eq('O262 totals = Qty x Rate (one month of hire) + VAT', [t1.subtotal, t1.total].join('|'), '19000|21850');
        eq('O263 valid until -> ValidityDays (30 = standard, blank); formula-like subject stored as text', [q1.ValidityDays === '' || q1.ValidityDays == null, String(q1.Subject).charAt(0), q1.Attention].join('|'), "true|'|Mr. X");
        var r2 = officeQuoteSave(tS, base({ valid: '2026-12-05' }));
        eq('O264 15 days valid -> ValidityDays 15', must(db, 'Quotes', 'QuoteNo', r2.no).ValidityDays, 15);
        // Project: measure + lump sum + optional
        var r3 = officeQuoteSave(tS, base({ type: 'Project', lines: [{ code: '', desc: 'External scaffold\nsupply, erect, hire, dismantle', qty: 999, unit: 'm² / month', rate: 95, dim: { L: 20, W: '', H: 12, N: '' } },
          { code: '', desc: 'Design', qty: 5, unit: 'pc', rate: 25000, basis: 'lump' }, { code: '', desc: 'Night work', qty: 1, unit: 'lot', rate: 7000, opt: true }] })), l3 = ql(r3.no);
        eq('O265 measured line: server works out 240 m², monthly; lump sum = 1 lot; optional not in total', [l3[0].Qty, l3[0].Unit, l3[0].Months, l3[0].DimL, l3[0].RateBasis, l3[0].Description.split('\n').length, l3[1].Qty, l3[1].Unit, l3[1].RateBasis, l3[2].Optional + l3[2].Selected, quoteTotals(db, r3.no).subtotal].join('|'), '240|m²|1|20|Per unit|2|1|lot|Lump sum|YesNo|47800');
        var g3 = PDF_SPECS.Quote(db, r3.no).blocks.filter(function (b) { return b.t === 'grid'; })[0];
        eq('O266 PDF grid = the 7 columns (width as before), size + "/ month" in their own columns', [g3.cols.map(function (c) { return c.h; }).join(','), g3.cols.reduce(function (s, c) { return s + c.w; }, 0), g3.rows[0][2], g3.rows[0][4], g3.rows[0][1].indexOf('L 20') < 0, g3.rows[2][6]].join('|'),
          'No.,Description,Size,Qty,Unit,Rate (BDT),Amount (BDT)|482|L 20 m × H 12 m = 240 m²|m² / month|true|(7,000.00)');
        var g1 = PDF_SPECS.Quote(db, 'CAE/Q/2026/001').blocks, gr1 = g1.filter(function (b) { return b.t === 'grid'; })[0];
        eq('O267 old quote PDF (months 2) still totals the same and says x months', [gr1.rows[0][4], gr1.rows[0][6], j(g1).indexOf('Amount = Qty × Rate (× months where shown)') >= 0, gr1.rows[0][2]].join('|'), 'pc / month × 2|10,000.00|true|—');
        // edit
        var F2 = officeQuoteForm(tS, Q2), e2 = F2.quote.lines.map(function (l) { return Object.assign({}, l); }); e2[0].qty = 30;
        var r4 = officeQuoteSave(tS, base({ no: Q2, ev: F2.quote.ev, type: 'Sale', lines: e2 })), q4 = must(db, 'Quotes', 'QuoteNo', Q2);
        eq('O268 edit a Sent quote: same number, Rev 1, Draft; Notes / VAT kept; qty saved', [r4.no, r4.rev, r4.status, r4.was, q4.Notes, q4.VATPct, ql(Q2)[0].Qty, ql(Q2).length].join('|'), Q2 + '|1|Draft|Sent|Include AIT|0.15|30|2');
        eq('O269 same form sent again -> STALE (nothing changed)', [bad(tS, { no: Q2, ev: F2.quote.ev, type: 'Sale', lines: e2 }), ql(Q2)[0].Qty].join('|'), 'STALE|30');
        var F2b = officeQuoteForm(tS, Q2), r5 = officeQuoteSave(tS, base({ no: Q2, ev: F2b.quote.ev, type: 'Sale', lines: F2b.quote.lines }));
        eq('O270 edit a Draft: Rev stays 1; the log names the office login', [r5.rev, r5.status, j(db.rows('Log').slice(-3)).indexOf('office:sales4@t.com') >= 0].join('|'), '1|Draft|true');
        eq('O271 ev must be a number; old-format quote save refused', [bad(tS, { no: Q2, ev: String(F2b.quote.ev) }), bad(tS, { no: 'CAE/Q/2026/001', ev: 1 })].join(','), 'STALE,STALE');
        // CR11: another type -> this quote's term changes go back to standard
        var qT = officeQuoteSave(tS, L1()).no; db.insert('QuoteTerms', [{ QuoteNo: qT, ClauseID: 'X1', Action: 'Replace', Text: 'Custom.' }]); db.update('Quotes', must(db, 'Quotes', 'QuoteNo', qT), { PaymentDays: 7 });
        var FT = officeQuoteForm(tS, qT).quote; officeQuoteSave(tS, base({ no: qT, ev: FT.ev, lines: [{ code: '', desc: 'Item', qty: 3, unit: 'pc', rate: 10 }] }));
        var kT = qtRows_(db, qT).length + ':' + must(db, 'Quotes', 'QuoteNo', qT).PaymentDays; FT = officeQuoteForm(tS, qT).quote;
        officeQuoteSave(tS, base({ no: qT, ev: FT.ev, type: 'Sale', lines: [{ code: '', desc: 'Item', qty: 3, unit: 'pc', rate: 10 }] }));
        eq('O332 same type keeps the term changes; Rental -> Sale drops them (standard Sale terms)', [kT, qtRows_(db, qT).length, must(db, 'Quotes', 'QuoteNo', qT).PaymentDays].join('|'), '1:7|0|');
        // CR10: lines saved but the Rev +1 write failed -> completed on the next action
        var qR = officeQuoteSave(tS, L1()).no; db.update('Quotes', must(db, 'Quotes', 'QuoteNo', qR), { Status: 'Sent' });
        var FR = officeQuoteForm(tS, qR).quote, u0r = db.update, failR = 1, l2 = [{ code: '', desc: 'Item', qty: 2, unit: 'pc', rate: 10 }];
        db.update = function (t, r, p) { if (t === 'Quotes' && p && p.Rev != null && failR) { failR = 0; throw new Error('Service Spreadsheets timed out'); } return u0r.apply(db, arguments); };
        var eR = err(function () { officeQuoteSave(tS, base({ no: qR, ev: FR.ev, lines: l2 })); }); db.update = u0r;
        var pR = e5.get('OQRV:' + qR).rev, r0 = must(db, 'Quotes', 'QuoteNo', qR).Rev + ':' + must(db, 'Quotes', 'QuoteNo', qR).Status, eR2 = bad(tS, { no: qR, ev: FR.ev, lines: l2 }), qR2 = must(db, 'Quotes', 'QuoteNo', qR);
        eq('O333 Rev +1 not written: kept as pending, done on the next save (then STALE: open the latest)', [/timed out/.test(eR), pR, r0, eR2, qR2.Rev, qR2.Status, e5.get('OQRV:' + qR), ql(qR)[0].Qty].join('|'), 'true|1|0:Sent|STALE|1|Draft||2');
        // CR14: the panel's withLock also takes the script lock; inside a web-app lock it does not take it again
        var lk = [], fk = { getScriptLock: function () { return { waitLock: function () { lk.push('s+'); }, releaseLock: function () { lk.push('s-'); } }; }, getDocumentLock: function () { return { waitLock: function () { lk.push('d+'); }, releaseLock: function () { lk.push('d-'); } }; } };
        var ls0 = OLK_.ls; OLK_.ls = fk;
        var sw0 = uiDo.officeLk_ || (uiDo.officeRaw_ || {}).officeLk_;
        try { withLock(function () { lk.push('in:' + OLK_.s); }); officeEnv_().lock(function () { withLock(function () { lk.push('in2:' + OLK_.s); }); });
          OLK_.np = true; withLock(function () { lk.push('np:' + OLK_.s); }); OLK_.np = false; } finally { OLK_.ls = ls0; OLK_.np = false; }
        eq('O334 panel writes hold the script lock around the panel\'s own (document) lock; nested calls take nothing twice; a panel PDF does not', [lk.join(' '), OLK_.s, typeof sw0].join('|'), 's+ in:1 s- s+ in2:1 s- np:0|0|function');
        // refusals: nothing written
        var nq = n0();
        eq('O272 bad header input', [bad(tS, { type: 'Service' }), bad(tS, { cust: 'CUST-0999' }), bad(tS, { site: s1.id }), bad(tS, { date: '2026-02-30' }), bad(tS, { valid: '2026-11-19' }), bad(tS, { valid: '2028-01-01' }),
          bad(tS, { adv: 101 }), bad(tS, { adv: '50' }), bad(tS, { adv: 33.333 }), bad(tS, { prep: 'STF-0999' }), bad(tS, { attention: { x: 1 } }), bad(tS, { date: '2019-12-31' })].join(','),
          'BADINPUT|type,BADINPUT|customer,BADINPUT|project,BADINPUT|date,BADINPUT|valid until,BADINPUT|valid until,BADINPUT|advance,BADINPUT|advance,BADINPUT|advance,BADINPUT|prepared by,BADINPUT|attention,BADINPUT|date');
        var many = []; for (var k = 0; k < 201; k++) many.push({ code: '', desc: 'x' + k, qty: 1, unit: 'pc', rate: 1 });
        eq('O273 bad lines', [bad(tS, { lines: [] }), bad(tS, { lines: many }), bad(tS, { lines: 'x' }), bad(tS, { lines: [null] }), err(function () { officeQuoteSave(tS, L1({ unit: 'bags' })); }), err(function () { officeQuoteSave(tS, base({ type: 'Sale', lines: [{ desc: 'x', qty: 1, unit: 'pc / month', rate: 1 }] })); }),
          err(function () { officeQuoteSave(tS, L1({ qty: 0 })); }), err(function () { officeQuoteSave(tS, L1({ qty: -1 })); }), err(function () { officeQuoteSave(tS, L1({ qty: '5' })); }), err(function () { officeQuoteSave(tS, L1({ rate: -5 })); }), err(function () { officeQuoteSave(tS, L1({ rate: 1.234 })); }),
          err(function () { officeQuoteSave(tS, L1({ code: 'NOPE' })); }), err(function () { officeQuoteSave(tS, L1({ code: '__proto__' })); }), err(function () { officeQuoteSave(tS, L1({ desc: '  ' })); }), err(function () { officeQuoteSave(tS, L1({ desc: new Array(600).join('a') })); }), err(function () { officeQuoteSave(tS, L1({ opt: 'yes' })); }),
          err(function () { officeQuoteSave(tS, L1({ dim: { L: 20, H: '' } })); }), err(function () { officeQuoteSave(tS, L1({ dim: { L: 20, H: 3, N: 1.5 } })); }), err(function () { officeQuoteSave(tS, L1({ basis: 'free' })); }), err(function () { officeQuoteSave(tS, L1({ qty: NaN })); }), err(function () { officeQuoteSave(tS, L1({ rate: Infinity })); })].join(','),
          'BADINPUT|lines,BADINPUT|lines,BADINPUT|lines,BADINPUT|line 1,BADINPUT|line 1 unit,BADINPUT|line 1 unit,BADINPUT|line 1 qty,BADINPUT|line 1 qty,BADINPUT|line 1 qty,BADINPUT|line 1 rate,BADINPUT|line 1 rate,BADINPUT|line 1 item,BADINPUT|line 1 item,BADINPUT|line 1 description,BADINPUT|line 1 description,BADINPUT|line 1 optional,BADINPUT|line 1 size,BADINPUT|line 1 size,BADINPUT|line 1 rate basis,BADINPUT|line 1 qty,BADINPUT|line 1 rate');
        eq('O274 no access: SC View, Accounts (SC View), Yard, stranger; bad shapes', [bad(tV), bad(tA), bad(tY), bad('x'), err(function () { officeQuoteSave(tS, 'x'); }), err(function () { officeQuoteSave(tS, [1]); }), err(function () { officeQuoteSave(tS, base({ no: 'NO SUCH' })); })].join(','),
          'NOACCESS,NOACCESS,NOACCESS,NOSESSION,BADINPUT|quote,BADINPUT|quote,NOTFOUND');
        eq('O275 nothing written by any refusal', n0(), nq);
        db.insert('Staff', { StaffID: 'STF-0009', Name: 'Other Person' });
        eq('O322 D2: a non-Director names only themselves as preparer (they sign the PDF); a Director anyone', [bad(tS, { prep: 'STF-0009' }), n0() === nq, err(function () { officeQuoteSave(tS, base({ prep: '' })); }), err(function () { officeQuoteSave(tD, base({ prep: 'STF-0009' })); })].join(','), 'BADINPUT|prepared by,true,no error,no error');
        // locked
        db.insert('Jobs', { JobNo: 'CAE/J/2026/009', QuoteNo: Q4 });
        var F4b = F4.quote;
        eq('O276 a quote with a job: form + save QLOCKED; Accepted too', [err(function () { officeQuoteForm(tS, Q4); }), bad(tS, { no: Q4, ev: F4b.ev, type: 'Project', lines: F4b.lines }),
          (db.update('Quotes', must(db, 'Quotes', 'QuoteNo', r2.no), { Status: 'Accepted' }), err(function () { officeQuoteForm(tS, r2.no); }))].join(','), 'QLOCKED,QLOCKED,QLOCKED');
        // PDF with the save
        var r6 = officeQuoteSave(tS, base({ pdf: true }));
        boom = true; var r7 = officeQuoteSave(tS, base({ pdf: true })); boom = false;
        eq('O277 Save & make PDF: link back; a PDF failure keeps the saved quote', [/^https:\/\/x\/\d+$/.test(r6.pdf), r7.pdf, !!r7.pdfErr, !!find(db.rows('Quotes'), 'QuoteNo', r7.no)].join('|'), 'true||true|true');
        // flood
        e5.cput('OQEW:sales4@t.com', { t: e5.clock.now, n: OQE_RATE_.n }, 600);
        eq('O278 too many writes from one login in 10 min -> SLOW; a Director is counted separately', [bad(tS), !!officeQuoteSave(tD, base()).no].join('|'), 'SLOW|true');
        e5.clock.now += 601000;
        eq('O279 the count starts again after 10 min', !!officeQuoteSave(tS, base()).no, true);
        // scope items
        eq('O280 project scopes: 5 Items rows once (Category Project scope, no stock, not for hire / sale)', [oQeScopeAdd_(db), oQeScopeAdd_(db), must(db, 'Items', 'ItemCode', 'SV-ALU').Category, must(db, 'Items', 'ItemCode', 'SV-ALU').StockTracked, must(db, 'Items', 'ItemCode', 'SV-ALU').ForHire, must(db, 'Items', 'ItemCode', 'SV-TWR').Name].join('|'), '5|0|Project scope|No|No|Tower scaffold');
        var F5 = officeQuoteForm(tS, '');
        eq('O281 form lists the scopes; inactive items are left out; sets come with their parts', [F5.items.filter(function (i) { return i.cat === 'Project scope'; }).length,
          (db.update('Items', must(db, 'Items', 'ItemCode', 'SV-INT'), { Status: 'Inactive' }), officeQuoteForm(tS, '').items.some(function (i) { return i.code === 'SV-INT'; })),
          db.hasTab('KitParts') ? Object.keys(F5.kits).length >= 0 : true].join('|'), '5|false|true');
        eq('O282 the monthly flag: hire billing sees the "/ month" line only', ql(r1.no).filter(function (l) { return num(l.Months) > 0; }).map(function (l) { return l.ItemCode; }).join(','), 'RL-STD-20');
        // review fixes
        var c3 = officeCustomerAdd(tS, { name: 'Formula Contact Co', contact: '=IMPORTXML("http://x/"&A1,"//a")', phone: '+880 1911-777888' });
        var s3 = officeSiteAdd(tS, { cust: c3.id, project: 'P3' }), r8 = officeQuoteSave(tS, base({ cust: c3.id, site: s3.id }));
        eq('O284 blank attention filled from the contact as text; +880 phone accepted', [String(must(db, 'Quotes', 'QuoteNo', r8.no).Attention).charAt(0), c3.phone].join('|'), "'|+880 1911-777888");
        eq('O285 email / phone that could be formulas refused', [err(function () { officeCustomerAdd(tS, { name: 'E1', email: '=A1@b.co' }); }), err(function () { officeCustomerAdd(tS, { name: 'E2', email: 'a@b.co, -x+1@b.co' }); }), err(function () { officeCustomerAdd(tS, { name: 'E3', phone: '-1234567' }); })].join(','), 'BADINPUT|email,BADINPUT|email,BADINPUT|phone');
        var qS = officeQuoteSave(tS, base()).no; db.update('Quotes', must(db, 'Quotes', 'QuoteNo', qS), { Status: 'Sent' });
        var FS = officeQuoteForm(tS, qS).quote, rS = officeQuoteSave(tS, base({ no: qS, ev: FS.ev, lines: FS.lines, attention: FS.attention, subject: FS.subject, valid: FS.valid, date: FS.date }));
        eq('O286 a Sent quote saved without changes stays Sent, same Rev', [rS.rev, rS.status, rS.changed].join('|'), '0|Sent|false');
        db.update('QuoteLines', ql(qS)[1], { Optional: 'Yes', Selected: 'Yes' });
        var FO = officeQuoteForm(tS, qS).quote, rO = officeQuoteSave(tS, base({ no: qS, ev: FO.ev, lines: FO.lines, attention: FO.attention, subject: FO.subject, valid: FO.valid }));
        eq('O287 an optional line the client chose keeps Optional + Selected', [FO.lines[1].opt, FO.lines[1].chosen, ql(qS)[1].Optional, ql(qS)[1].Selected].join('|'), 'true|true|Yes|Yes');
        db.insert('Quotes', { QuoteNo: 'CAE/Q/2026/090', Rev: 0, QuoteType: 'Service', QuoteDate: toDate('20-Nov-2026'), CustID: 'CUST-0001', SiteID: 'SITE-0001', AdvancePct: 0.5, VATPct: 0.15, Status: 'Draft' });
        db.insert('QuoteLines', { LineID: 'QL-0901', QuoteNo: 'CAE/Q/2026/090', LineNo: 1, Description: 'Inspection', Unit: 'visit', Qty: 2, Rate: 100, Optional: 'No', Selected: 'Yes' });
        var FV = officeQuoteForm(tS, 'CAE/Q/2026/090').quote, rV = officeQuoteSave(tS, base({ no: 'CAE/Q/2026/090', ev: FV.ev, type: 'Project', lines: FV.lines }));
        eq('O288 an old Service quote opens as Project and stays Service', [FV.type, FV.svc, must(db, 'Quotes', 'QuoteNo', 'CAE/Q/2026/090').QuoteType].join('|'), 'Project|true|Service');
        var FV2 = officeQuoteForm(tS, 'CAE/Q/2026/090').quote;
        eq('O293 a kept Service quote takes no "/ month" line', err(function () { officeQuoteSave(tS, base({ no: 'CAE/Q/2026/090', ev: FV2.ev, type: 'Project', lines: [{ desc: 'Hire', qty: 1, unit: 'm² / month', rate: 1 }] })); }), 'BADINPUT|line 1 unit');
        eq('O289 huge measure / amount refused', [err(function () { officeQuoteSave(tS, L1({ dim: { L: 10000, H: 10000, N: 1000 }, unit: 'm²' })); }), err(function () { officeQuoteSave(tS, L1({ qty: 1e7, rate: 1e9 })); })].join(','), 'BADINPUT|line 1 size,BADINPUT|line 1 amount');
        eq('O290 Bengali names that differ only in vowel signs are not duplicates', [oQeKey_('কলা') === oQeKey_('কালো'), oQeKey_('ABC Ltd.') === oQeKey_('abc')].join('|'), 'false|true');
        db.update('Items', must(db, 'Items', 'ItemCode', 'SV-TRANS'), { Status: 'Inactive' });
        eq('O291 an inactive item is refused on a new line, kept on a quote that has it', [err(function () { officeQuoteSave(tS, L1({ code: 'SV-TRANS' })); }), (function () { var F9 = officeQuoteForm(tS, Q2).quote; return officeQuoteSave(tS, base({ no: Q2, ev: F9.ev, type: 'Sale', lines: F9.lines })).no; })()].join(','), 'BADINPUT|line 1 item,' + Q2);
        e5.cdel('OQEW:sales4@t.com'); for (var z = 0; z < OQE_RATE_.n; z++) err(function () { officeCustomerAdd(tS, { name: 'NEW BUILDERS' }); });
        eq('O292 refused tries count too (SLOW after 60 duplicates)', err(function () { officeCustomerAdd(tS, { name: 'Fresh Name' }); }), 'SLOW');
        eq('O283 user_ is the Google user again outside a web call', OQ_ACT_ === '' && user_() === OQ_user0_(), true);
        e5.cdel('OQEW:sales4@t.com'); var sv = officeQuoteSave(tS, base({ subject: 'W4c view' })), gv = officeQuoteGet(tS, sv.no);
        var kv = oQView_, n37 = n0(); oQView_ = function () { throw new Error('NOSESSION'); }; var sv2 = null; e5.cdel('OQEW:sales4@t.com');
        try { sv2 = officeQuoteSave(tS, base({ subject: 'W4c gate' })); } catch (x) { sv2 = String(x.message); } finally { oQView_ = kv; }
        eq('O346 W4c: a save that worked is reported as saved even if the view fails (no view, page loads it)', [typeof sv2 === 'object' && /^CAE\/Q\//.test(sv2.no), sv2 && sv2.view === undefined, n0() === n37 + 1].join('|'), 'true|true|true');
        eq('O337 W4c: the save returns the quote view = officeQuoteGet (no second call)', [!!sv.view, sv.view && sv.view.no === sv.no, j(sv.view) === j(gv), sv.view && sv.view.subject].join('|'), 'true|true|true|W4c view');
      } finally { QF5_STUB_ = keepQ5; }
    })();
    // --- D2 signatures + company stamp: uploads (own / Director), checks by bytes, PDF sign block on every kind
    if (typeof pdfTestDb_ === 'function') (function () {
      var e6 = oMemEnv_(); OFFICE_ENV_ = e6; var keepDrv = OSG_DRV_, keepPick = OSG_PICK_;
      var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
      var enc = function (b) { var s = ''; for (var i = 0; i < b.length; i += 3) { var n = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0); s += A.charAt(n >>> 18 & 63) + A.charAt(n >>> 12 & 63) + (i + 1 < b.length ? A.charAt(n >>> 6 & 63) : '=') + (i + 2 < b.length ? A.charAt(n & 63) : '='); } return s; };
      var be = function (n) { return [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]; };
      var png = function (w, h, pad) { var d = [120, 1]; for (var i = 0; i < (pad || 0); i++) d.push(0); return [137, 80, 78, 71, 13, 10, 26, 10].concat(be(13), [73, 72, 68, 82], be(w), be(h), [8, 6, 0, 0, 0], [1, 2, 3, 4], be(d.length), [73, 68, 65, 84], d, [5, 6, 7, 8], be(0), [73, 69, 78, 68], [174, 66, 96, 130]); };
      var jpg = function (w, h, eoi, sof) { return [255, 216, 255, 224, 0, 4, 1, 2, 255, sof || 192, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 34, 0, 2, 17, 1, 3, 17, 1, 255, 218, 0, 8, 1, 1, 0, 0, 63, 0, 9, 9, 9].concat(eoi === false ? [1, 2] : [255, 217]); };
      var files = {}, fid = 0, made = [], undec = [];
      var put = function (id, bytes, mime, name, w, h) { files[id] = { b: bytes, m: mime, n: name, w: w || 600, h: h || 200, bin: false }; return id; };
      OSG_DRV_ = {
        info: function (id) { var f = files[id]; return f && !f.bin ? { size: f.b.length, mime: f.m, name: f.n } : null; },
        blob: function (id) { var f = files[id]; if (f && f.boom) throw new Error('drive down'); return f && !f.bin ? { id: id, w: f.w, h: f.h } : null; },
        b64: function (id) { var f = files[id]; return f && !f.bin ? enc(f.b) : null; },
        add: function (name, mime, bytes) { var id = 'FILE-' + ('00000' + (++fid)).slice(-6); made.push(id); return put(id, bytes, mime, name); },
        bin: function (id) { if (files[id]) files[id].bin = true; return true; },
        decodes: function (b) { return !undec.some(function (u) { return u.length === b.length && u.every(function (x, i) { return x === b[i]; }); }); }
      };
      OSG_SEED_.forEach(function (x) { put(x[1], png(800, 300), 'image/png', 'seed ' + x[0]); });
      put(OSG_STAMP_SEED_, png(500, 500), 'image/png', 'CoreAccess_Company_Stamp.png');
      var db = pdfTestDb_(); e6.clock.db = db; e6.clock.now = new Date(2026, 10, 20, 10, 0).getTime();
      db.insert('Staff', [{ StaffID: 'STF-002', Name: 'Jamal Uddin', Role: 'Contracts & Technical Director', Status: 'Active' }, { StaffID: 'STF-004', Name: 'Md. Mohosin Miah', Role: 'Managing Director' }, { StaffID: 'STF-005', Name: 'Mohammad Junait', Role: 'Chairman' },
        { StaffID: 'STF-101', Name: 'Sales Person', Role: 'Sales Engineer' }, { StaffID: 'STF-102', Name: 'Left Person', Role: 'Engineer', Status: 'Left' }, { StaffID: 'STF-103', Name: 'Other Person', Role: 'Site Engineer' }]);
      var add = function (em, acc, staff) { oSaveLogin_(e6, { email: em, name: em.split('@')[0], depts: acc, password: 'GoodPass1' }); if (staff) { var L = e6.get('OL:' + em); L.staff = staff; e6.put('OL:' + em, L); } return officeLogin(em, 'GoodPass1', false).token; };
      var tD = add('dir6@t.com', oDir_(), 'STF-002'), tS = add('sales6@t.com', { SC: 2 }, 'STF-101'), tN = add('none6@t.com', { SC: 2 }), tO = add('other6@t.com', { PS: 2 }, 'STF-103');
      var clr = function () { Object.keys(e6.cache).forEach(function (k) { if (/^OSG_/.test(k)) delete e6.cache[k]; }); };
      var j = JSON.stringify, cnt = function () { return j([Object.keys(files).length, e6.keys().filter(function (k) { return /^OSG/.test(k) && k.indexOf('OSG_N:') < 0; }).sort().map(function (k) { return k + j(e6.get(k)); })]); };
      var P = enc(png(400, 150)), lists = PDF_SPECS && typeof pdfSampleList_ === 'function' ? pdfSampleList_(db) : [], no = function (k) { var x = lists.filter(function (y) { return y[0] === k; })[0]; return x ? x[1] : ''; };
      var sp = function (k, n) { return PDF_SPECS[k](db, n || no(k)); }, os = function (s) { return s.blocks.filter(function (b) { return b.t === 'osign'; }); };
      try {
        eq('O294 D2 calls are on the web API list; the seed is not', ['officeSigGet', 'officeSigSave', 'officeSigRemove', 'officeStampGet', 'officeStampSave'].every(function (n) { return OFFICE_WEB_API_.indexOf(n) >= 0; }) && OFFICE_WEB_API_.indexOf('officeSigSeed') < 0, true);
        var miss = OSG_SEED_[3][1]; files[miss].bin = true;
        eq('O295 seed: signatures + stamp added once; a missing file is listed', [oSgSeed_(e6), (files[miss].bin = false, oSgSeed_(e6)), oSgSeed_(e6)].join(' / '),
          'STF-002 added, STF-004 added, STF-005 added, STF-006 FILE MISSING, stamp added / STF-002 kept, STF-004 kept, STF-005 kept, STF-006 added, stamp kept / STF-002 kept, STF-004 kept, STF-005 kept, STF-006 kept, stamp kept');
        var g1 = officeSigGet(tD, 'STF-004');
        eq('O296 get: a Director sees anyone\'s (image as a data URL); own signature; others refused', [g1.on, /^data:image\/png;base64,[A-Za-z0-9+\/]+=*$/.test(g1.img), g1.name, officeSigGet(tS, 'STF-101').on,
          err(function () { officeSigGet(tS, 'STF-004'); }), err(function () { officeSigGet(tN, 'STF-101'); }), err(function () { officeSigGet(tD, 'STF-999'); }), err(function () { officeSigGet(tS, 'STF-999'); }),
          err(function () { officeSigGet('x', 'STF-101'); }), err(function () { officeSigGet(tD, { a: 1 }); }), err(function () { officeSigGet(tD, '__proto__'); })].join(','),
          'true,true,Md. Mohosin Miah,false,NOACCESS,NOACCESS,NOSTAFF,NOACCESS,NOSESSION,NOSTAFF,NOSTAFF');
        var s1 = officeSigSave(tS, 'STF-101', P), f1 = made[0];
        eq('O297 own upload: PNG saved in the folder, record says on file; no image in the save reply', [s1.on, s1.bytes, files[f1].m, /^Signature_STF-101_\d+\.png$/.test(files[f1].n), s1.img, e6.get('OSG:STF-101').by].join('|'), 'true|' + png(400, 150).length + '|image/png|true||sales6@t.com');
        officeSigSave(tS, 'STF-101', enc(jpg(300, 120)));
        eq('O298 replace: the old system file is binned; a JPEG is stored as JPEG', [files[f1].bin, files[made[1]].m, /\.jpg$/.test(files[made[1]].n)].join('|'), 'true|image/jpeg|true');
        officeSigSave(tD, 'STF-004', P);
        clr(); var k5 = j(e6.get('OSG:STF-101')), f5 = e6.get('OSG:STF-101').f, ub = png(401, 150); undec.push(ub); var m5 = made.length;
        eq('O331 a picture that does not decode: BADIMG|broken, the old signature + file kept, nothing new in Drive', [err(function () { officeSigSave(tS, 'STF-101', enc(ub)); }), j(e6.get('OSG:STF-101')) === k5, files[f5].bin, made.length - m5].join('|'), 'BADIMG|broken|true|false|0');
        clr();
        eq('O299 a Director replaces a seeded signature: the seed file stays in the folder', [files[OSG_SEED_[1][1]].bin, e6.get('OSG:STF-004').f === made[2]].join('|'), 'false|true');
        var c0 = cnt(), big = png(800, 300, OSG_MAX_);
        var B = function (t, s, d) { return err(function () { officeSigSave(t, s, d); }); };
        eq('O300 bad uploads refused, nothing written', [B(tS, 'STF-101', 'not base64!'), B(tS, 'STF-101', enc([60, 115, 118, 103, 32, 111, 110, 108, 111, 97, 100, 61, 34, 120, 34, 62])), B(tS, 'STF-101', enc([71, 73, 70, 56, 57, 97, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0])),
          B(tS, 'STF-101', enc([37, 80, 68, 70, 45, 49, 46, 52])), B(tS, 'STF-101', enc(jpg(300, 120, false))), B(tS, 'STF-101', enc(png(400, 150).slice(0, 40))), B(tS, 'STF-101', enc(big)), B(tS, 'STF-101', new Array(2e6).join('A')),
          B(tS, 'STF-101', enc(png(8, 8))), B(tS, 'STF-101', enc(png(9000, 100))), B(tS, 'STF-101', enc(png(6000, 6000))), B(tS, 'STF-101', enc(png(100, 100).slice(0, 33).concat(png(100, 100).slice(-12)))), B(tS, 'STF-101', enc(jpg(100, 100, true, 195))),
          B(tS, 'STF-101', enc([255, 216, 255, 192, 0, 17, 8, 0, 100, 0, 100, 255, 217])), B(tS, 'STF-101', 12345), B(tS, 'STF-101', { a: 1 }), B(tS, 'STF-101', ''), B(tS, 'STF-101', 'QUJD=A==')].join(','),
          'BADIMG|type,BADIMG|type,BADIMG|type,BADIMG|type,BADIMG|broken,BADIMG|broken,BADIMG|size,BADIMG|size,BADIMG|pixels,BADIMG|pixels,BADIMG|pixels,BADIMG|broken,BADIMG|type,BADIMG|broken,BADIMG|type,BADIMG|type,BADIMG|type,BADIMG|type');
        clr();
        eq('O301 someone else\'s signature by a non-Director; no Staff link; unknown staff; stamp by a non-Director -> refused, nothing written',
          [B(tS, 'STF-004', P), B(tO, 'STF-101', P), B(tN, 'STF-101', P), B(tD, 'STF-999', P), B(tN, '', P), err(function () { officeStampSave(tS, P); }), err(function () { officeStampGet(tS); }), err(function () { officeSigRemove(tS, 'STF-004'); }), cnt() === c0].join(','),
          'NOACCESS,NOACCESS,NOACCESS,NOSTAFF,NOSTAFF,NOACCESS,NOACCESS,NOACCESS,true');
        clr();
        var st = officeStampSave(tD, P);
        eq('O302 stamp: Director replaces it; the MOU stamp file is kept; get shows the image', [st.on, files[OSG_STAMP_SEED_].bin, e6.get('OSG_STAMP').f === made[made.length - 1], /^data:image\/png/.test(officeStampGet(tD).img)].join('|'), 'true|false|true|true');
        clr();
        var keepF = e6.get('OSG:STF-101').f, rm = officeSigRemove(tS, 'STF-101');
        eq('O303 remove own: record gone, system file binned; seeded one removed by a Director: file kept', [rm.on, !!oSgRec_(e6, 'OSG:STF-101'), files[keepF].bin, (officeSigRemove(tD, 'STF-005'), files[OSG_SEED_[2][1]].bin), !!oSgRec_(e6, 'OSG:STF-005')].join('|'), 'false|false|true|false|false');
        eq('O318 the seed never brings back a removed signature', [oSgSeed_(e6).indexOf('STF-005 removed earlier (left off)') >= 0, !!oSgRec_(e6, 'OSG:STF-005')].join('|'), 'true|false');
        clr();
        var L6 = e6.get('OL:sales6@t.com'); L6.status = 'Blocked'; e6.put('OL:sales6@t.com', L6);
        eq('O304 a blocked login can not read or upload', [err(function () { officeSigGet(tS, 'STF-101'); }), B(tS, 'STF-101', P)].join(','), 'NOSESSION,NOSESSION');
        L6.status = 'Active'; e6.put('OL:sales6@t.com', L6);
        clr(); for (var z2 = 0; z2 < OSG_PER_HOUR_; z2++) B(tS, 'STF-004', P);
        eq('O321 refused NOACCESS tries count too (someone else\'s signature 20 times -> SLOW, even for own)', B(tS, 'STF-101', P), 'SLOW');
        e6.cdel('OSG_N:other6@t.com'); for (var z = 0; z < OSG_PER_HOUR_; z++) B(tO, 'STF-103', 'bad');
        eq('O305 refused tries count: 21st upload in an hour -> SLOW; a new hour starts again', [B(tO, 'STF-103', P), (e6.cdel('OSG_N:other6@t.com'), officeSigSave(tO, 'STF-103', P).on)].join(','), 'SLOW,true');
        // PDF specs (sample set): quote by its preparer, PI by the quote's, invoice / note / PO by the pick, challan optional
        var Q = no('Quote'), q = find(db.rows('Quotes'), 'QuoteNo', Q); db.update('Quotes', q, { PreparedBy: 'STF-002' });
        var sq = sp('Quote'), o1 = os(sq)[0], last = sq.blocks[sq.blocks.length - 1];
        eq('O306 quote: our sign block = preparer + signature file + stamp; acceptance block kept; digital line last', [os(sq).length, o1.s.name, o1.s.title, o1.s.sig === e6.get('OSG:STF-002').f, o1.role, o1.stamp === e6.get('OSG_STAMP').f,
          sq.blocks.filter(oSgIsOurs_).length, sq.blocks.some(function (b) { return b.t === 'sig' && b.cols[0].head === 'For the client'; }), last.text === OSG_LINE_, !!sq.docCtl].join('|'),
          '1|Jamal Uddin|Contracts & Technical Director|true|Prepared by|true|0|true|true|true');
        var pi = find(db.rows('Proformas'), 'PINo', no('PI')); if (pi) db.update('Proformas', pi, { QuoteNo: Q });
        OSG_PICK_ = 'STF-004';
        eq('O307 proforma: its quote\'s preparer wins over a pick', os(sp('PI'))[0].s.id, 'STF-002');
        eq('O308 invoice / notes / PO: the picked signer', ['Invoice', 'Note', 'PO'].map(function (k) { return os(sp(k))[0].s.name; }).join(','), 'Md. Mohosin Miah,Md. Mohosin Miah,Md. Mohosin Miah');
        OSG_PICK_ = null;
        var ch = no('Challan') ? sp('Challan') : null, chs = ch ? ch.blocks.filter(function (b) { return b.t === 'sig'; })[0] : null;
        eq('O309 no pick: invoice unsigned (empty lines); challan: our block + Driver / Received by kept; PO keeps the supplier side',
          [j(os(sp('Invoice'))[0].s), os(ch)[0].role, chs.cols.map(function (c) { return c.head; }).join('+'),
            sp('PO').blocks.filter(function (b) { return b.t === 'sig'; })[0].cols[0].head, ['PI', 'Invoice', 'Note', 'PO', 'Challan'].every(function (k) { var s = sp(k); return s.blocks[s.blocks.length - 1].text === OSG_LINE_; })].join('|'),
          'null|Issued by|Transporter / driver+Received by (client, with seal)|Supplier acceptance|true');
        db.update('Quotes', q, { PreparedBy: 'left person' });
        var a1 = os(sp('Quote'))[0].s; db.update('Quotes', q, { PreparedBy: 'A. Stranger' }); var a2 = os(sp('Quote'))[0].s;
        e6.put('OSG:STF-102', { f: made[0], by: 'x', at: 1 });
        eq('O310 preparer by name (case ignored); a Staff row not Active signs without image; a name not in Staff prints as typed', [a1.id, a1.name, os(sp('Quote', Q))[0].s.sig || '-', a2.name, a2.title || '-', a2.sig || '-'].join('|'), 'STF-102|Left Person|-|A. Stranger|-|-');
        db.update('Quotes', q, { PreparedBy: 'STF-002' });
        clr();
        var v1 = j(sp('Quote').blocks); officeSigSave(tD, 'STF-002', enc(png(500, 160)));
        eq('O311 a new signature changes the quote PDF spec (the web app makes a new PDF); the same one does not', [v1 !== j(sp('Quote').blocks), j(sp('Quote').blocks) === j(sp('Quote').blocks)].join('|'), 'true|true');
        // renderer with a fake document
        var calls = [], P2 = function () { var p = { t: '', imgs: [], setSpacingBefore: function () { return p; }, setSpacingAfter: function () { return p; }, setLineSpacing: function () { return p; }, setAlignment: function () { return p; },
          setIndentStart: function () { return p; }, setIndentFirstLine: function () { return p; }, editAsText: function () { var t = {}; ['setFontFamily', 'setFontSize', 'setForegroundColor', 'setBold', 'setItalic'].forEach(function (m) { t[m] = function () { return t; }; }); return t; },
          appendText: function (x) { var tx = { setFontFamily: function () { return tx; }, setFontSize: function () { return tx; } }; p.t += x; return tx; }, appendInlineImage: function (bl) { var im = { w: bl.w, h: bl.h, getWidth: function () { return im.w; }, getHeight: function () { return im.h; }, setWidth: function (x) { im.w = x; return im; }, setHeight: function (x) { im.h = x; return im; } }; p.imgs.push(im); calls.push(im); return im; } }; return p; };
        var paras = [], body = { appendParagraph: function (t) { var p = P2(); p.t = t; paras.push(p); return p; }, appendTable: function () {
          var mk = function () { var kids = [P2()], c = { getChild: function (i) { return { asParagraph: function () { return kids[i]; } }; }, appendParagraph: function (t) { var p = P2(); p.t = t; kids.push(p); paras.push(p); return p; } };
            ['setPaddingTop', 'setPaddingBottom', 'setPaddingLeft', 'setPaddingRight', 'setVerticalAlignment'].forEach(function (m) { c[m] = function () { return c; }; }); return c; };
          var cs = [mk(), mk()], t = { setBorderWidth: function () { return t; }, setColumnWidth: function () { return t; }, getCell: function (r, i) { return cs[i]; } }; return t; } };
        var ob = os(sp('Quote'))[0];
        BLOCKS_.osign(body, ob);
        eq('O312 render: signature fitted in 160 x 46 pt, stamp in 84 x 84 pt, name + title · Prepared by', [calls.length, calls[0].w <= 160 && calls[0].h <= 46, calls[1].w <= 84 && calls[1].h <= 84, paras.some(function (p) { return p.t === 'Jamal Uddin'; }), paras.some(function (p) { return p.t === 'Contracts & Technical Director · Prepared by'; })].join('|'), '2|true|true|true|true');
        calls.length = 0; paras.length = 0; files[ob.s.sig].boom = true; files[ob.stamp].bin = true;
        var ok = err(function () { BLOCKS_.osign(body, ob); });
        BLOCKS_.osign(body, { t: 'osign', s: null, role: '', stamp: '' });
        eq('O313 render never fails: a broken / binned image -> empty sign line; unsigned -> Name / Designation lines', [ok, calls.length, paras.some(function (p) { return p.t === 'Name: ______________________'; }), paras.some(function (p) { return p.t === 'Designation: ________________'; })].join('|'), 'no error|0|true|true');
        files[ob.s.sig].boom = false; files[ob.stamp].bin = false;
        // wrappers + lists
        eq('O314 every PDF kind is wrapped (D1 marker kept); makePdf keeps the folder marker and restores the pick', [Object.keys(PDF_SPECS).every(function (k) { return !!PDF_SPECS[k].officeSg_ && !!PDF_SPECS[k].officeCtl_; }),
          !!((makePdf.officeRaw_ || makePdf).officeSg_), !!((makePdf.officeRaw_ || makePdf).officePdf_), typeof BLOCKS_.osign].join('|'), 'true|true|true|function');
        var seen = [], mk0 = OSG_makePdf0_; OSG_makePdf0_ = function () { seen.push(OSG_PICK_); if (seen.length > 1) throw new Error('x'); return { file: 'f.pdf', url: 'u', doc: '', placeholders: 0 }; };
        try { var pr = UI_ACTIONS_.pdf(db, { what: 'Challan', no: 'X', signer: 'STF-004' }); err(function () { makePdf(db, 'Challan', 'X', { signer: { a: 1 } }); }); } finally { OSG_makePdf0_ = mk0; }
        eq('O315 panel PDF passes the picked signer; an odd pick is ignored; the pick is cleared after (also on error)', [seen.join(','), pr.msg, j(OSG_PICK_)].join('|'), 'STF-004,|f.pdf saved.|null');
        clr();
        var us = officeUsersList(tD).rows, flag = function (e) { return us.filter(function (r) { return r.email === e; })[0].sig; };
        eq('O316 users list: on-file flag only (never the image); signer list for the panel: active staff only', [flag('dir6@t.com'), flag('none6@t.com'), j(us).indexOf('base64') < 0, officeMe(tS).staff,
          j(uiGetDb_(db, 'docs', {})._signers.map(function (x) { return x[0]; })).indexOf('STF-102') < 0, uiGetDb_(db, 'docs', {})._signers.filter(function (x) { return x[0] === 'STF-101'; })[0][1]].join('|'), 'true|false|true|STF-101|true|Sales Person (no signature on file)');
        db.insert('Staff', { StaffID: 'STF-004', Name: 'Copy Row', Role: 'x' });
        OSG_PICK_ = 'STF-004'; var dup = os(sp('Invoice'))[0].s; OSG_PICK_ = null;
        eq('O319 two Staff rows with one StaffID: name only, no image', [dup.name, dup.sig || '-'].join('|'), 'Md. Mohosin Miah|-');
        var tries = 0, mk1 = OSG_makePdf0_, r9, e9;
        OSG_makePdf0_ = function () { tries++; if (!OSG_NOIMG_) { OSG_IMGUSED_ = true; throw new Error('export failed'); } return { file: 'ok.pdf' }; };
        try { r9 = makePdf(db, 'Quote', Q); OSG_makePdf0_ = function () { tries++; throw new Error('no folder'); }; e9 = err(function () { makePdf(db, 'Quote', Q); }); } finally { OSG_makePdf0_ = mk1; }
        eq('O320 a PDF that fails after an image went in is made again without images; other errors stay errors', [r9.file, tries, e9, OSG_NOIMG_, OSG_IMGUSED_].join('|'), 'ok.pdf|3|no folder|false|false');
        eq('O317 base64 decoder: round trip; bad shapes refused', [j(oB64Dec_(enc([0, 1, 2, 250, 255]))), j(oB64Dec_('abc')), j(oB64Dec_('ab=c')), j(oB64Dec_('ÿÿÿÿ')), j(oB64Dec_(null)), j(oB64Dec_(''))].join('|'), '[0,1,2,250,255]|null|null|null|null|[]');
      } finally { OSG_DRV_ = keepDrv; OSG_PICK_ = keepPick; }
    })();
    OFFICE_ENV_ = env;
    var big = new Array(1 << 20).join('a') + '@x', t0 = Date.now();
    eq('O74 1 MB email refused at once', err(function () { officeLogin(big, 'GoodPass1', false); }) + ':' + (Date.now() - t0 < 1000), 'BAD|5:true');
    eq('O75 near-miss email (no dot) refused quickly', (t0 = Date.now(), err(function () { officeLogin('a@' + new Array(118).join('b'), 'GoodPass1', false); })) + ':' + (Date.now() - t0 < 1000), 'BAD|5:true');
    var kp = officeLogin('jamal@test.com', 'GoodPass1', 'false').token;
    eq('O76 keep only when exactly true ("false" string = 8 h)', env.get('OS:' + kp).exp - env.clock.now, 8 * H);
    eq('O77 error text never echoes a huge email', err(function () { oSaveLogin_(env, { email: new Array(5000).join('z'), name: 'Z', role: 'Field', password: 'GoodPass1' }); }).length < 100, true);
    eq('O78 object / number inputs do not crash', [err(function () { officeLogin({ a: 1 }, ['x'], 1); }), err(function () { officeMe({ toString: null }); }), String(officeLogout(12345))].join(','), 'BAD|5,NOSESSION,true');
    if (typeof Utilities !== 'undefined') {
      var R = officeEnv_();
      eq('O49 PBKDF2 RFC vector c=1', oPbkdf2_(R, 'password', 'salt', 1), 'Eg+2z/z4syxD5yJSVsT4N6hlSMkszDVICAWYfLcL4Xs=');
      eq('O50 PBKDF2 RFC vector c=4096', oPbkdf2_(R, 'password', 'salt', 4096), 'xeR41ZKIyEGqUw22hFxMjZYok6ABzk4RpJY4c6qYE0o=');
      var kk = R.bytes(new Array(81).join('k') + 'é'), vv = R.bytes('message ' + new Array(70).join('v'));
      eq('O51 JS HMAC = Utilities HMAC (long key, 2 blocks)', R.b64(oHmacJs_(vv, kk)), Utilities.base64Encode(Utilities.computeHmacSha256Signature(vv, kk)));
      eq('O52 SHA-256 of "abc"', R.b64(oSha256_(R.bytes('abc'))), 'ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=');
    }
    if (typeof SheetDb === 'function' && SheetDb.prototype.ow4c_) (function () { // W4c: one-read SheetDb against a fake spreadsheet
      var j = JSON.stringify;
      var mk = function () {
        var n = 0, D = { Items: [['ItemCode', 'Name', 'Rate', ''], ['A1', 'Tube', 5, ''], ['', '', '', ''], ['A2', 'Clamp', 0, 'x']], Log: [['At', 'What']], Empty: [['K', 'V']] };
        var rng = function (t, r, c, nr, nc) { return {
          getValues: function () { n++; var o = []; for (var i = 0; i < nr; i++) { var w = D[t][r - 1 + i] || [], x = []; for (var k = 0; k < nc; k++) x.push(w[c - 1 + k] === undefined ? '' : w[c - 1 + k]); o.push(x); } return o; },
          setValues: function (v) { n++; v.forEach(function (w, i) { var d = D[t][r - 1 + i] || (D[t][r - 1 + i] = []); w.forEach(function (x, k) { d[c - 1 + k] = x; }); }); },
          setValue: function (x) { n++; (D[t][r - 1] || (D[t][r - 1] = []))[c - 1] = x; } }; };
        var sh = function (t) { return { getLastRow: function () { n++; return D[t].length; }, getLastColumn: function () { n++; return D[t].reduce(function (m, w) { return Math.max(m, w.length); }, 0); },
          appendRow: function (w) { n++; D[t].push(w.slice()); }, getRange: function (r, c, nr, nc) { n++; return rng(t, r, c, nr || 1, nc || 1); }, getDataRange: function () { n++; return rng(t, 1, 1, D[t].length, D[t].reduce(function (m, w) { return Math.max(m, w.length); }, 0)); } }; };
        return { D: D, n: function () { return n; }, ss: { getSheetByName: function (t) { n++; return D[t] ? sh(t) : null; } } };
      };
      var run = function (on) {
        var k = OW4C_ON_; OW4C_ON_ = on;
        try {
          var F = mk(), db = new SheetDb(F.ss), out = [];
          out.push(j(db.rows('Items')), j(db.headers('Items')), db.hasTab('Items'), db.hasTab('Nope'), j(db.rows('Empty')));
          db.insert('Log', [{ At: 'a', What: 'one' }, { At: 'b', What: 'two' }]);
          var r2 = new SheetDb(F.ss).rows('Log'); out.push(j(r2), j(F.D.Log));
          var d3 = new SheetDb(F.ss); d3.rows('Items'); d3.insert('Items', { ItemCode: 'A3', Name: '=x' }); out.push(j(d3.rows('Items')), j(F.D.Items));
          d3.update('Items', d3.rows('Items')[0], { Rate: 6 }); out.push(j(new SheetDb(F.ss).rows('Items')));
          var e = ''; try { new SheetDb(F.ss).rows('Nope'); } catch (x) { e = x.message; } out.push(e);
          return { o: out.join('\n'), n: F.n() };
        } finally { OW4C_ON_ = k; }
      };
      var A = run(false), B = run(true);
      eq('O338 W4c SheetDb: rows / headers / hasTab / insert / update read the same as before', B.o, A.o);
      eq('O339 W4c SheetDb: fewer sheet calls for the same work', B.n < A.n && B.n <= Math.ceil(A.n * 0.6), true);
      var F2 = mk(), d4 = new SheetDb(F2.ss), n0 = F2.n(); d4.rows('Items'); d4.headers('Items'); d4.rows('Items');
      eq('O340 W4c a tab is read once (sheet handle + one data read)', F2.n() - n0, 3);
      var F3 = mk(), d5 = new SheetDb(F3.ss), m0 = F3.n(); d5.insert('Log', { At: 'z', What: 'w' });
      eq('O341 W4c insert into Log does not read the tab (header row + one atomic append)', [F3.n() - m0, F3.D.Log.length, d5.c.Log == null].join('|'), '5|2|true');
      var F4 = mk(), d6 = new SheetDb(F4.ss); d6.headers('Items'); var h6 = d6.rows('Items');
      eq('O342 W4c headers alone = the header row (as before); rows after it one data read; _r = sheet row', [h6.length, h6[1]._r, h6[1].ItemCode, F4.n()].join('|'), '2|4|A2|6');
      var F5 = mk(), d7 = new SheetDb(F5.ss); d7.headers('Items');
      eq('O343 W4c headers() does not cache rows (appSweep reads rows only inside its lock)', d7.c.Items == null && j(d7.hc.Items) === j(['ItemCode', 'Name', 'Rate', '']), true);
      var F6 = mk(), d8 = new SheetDb(F6.ss); d8.insert('Items', { ItemCode: 'A9', Name: "'=y" });
      eq('O344 W4c insert into any tab but Log = the old insert (rows in memory as written, text mark kept)', [d8.c.Items && d8.c.Items.length, d8.c.Items && d8.c.Items.slice(-1)[0].Name].join('|'), "3|'=y");
      var F7 = mk(); F7.D.Blank = [['', '']]; var e7 = ''; try { new SheetDb(F7.ss).rows('Blank'); } catch (x) { e7 = 'threw'; }
      var k7 = OW4C_ON_; OW4C_ON_ = false; var e8 = ''; try { new SheetDb(F7.ss).rows('Blank'); } catch (x) { e8 = 'threw'; } finally { OW4C_ON_ = k7; }
      eq('O345 W4c a blank tab behaves as before', e7, e8);
      if (SheetDb.prototype.ow4d_) (function () { // W4d: one batch read = the same as the tab reads
        var d1 = new Date(2026, 10, 19), d2 = new Date(2026, 0, 5, 14, 30), ser = function (d) { return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()) / 864e5 + 25569; };
        var mk4 = function () {
          var F = mk(); F.D.Items = [['ItemCode', 'Name', 'Rate', 'Since', 'On', ''], ['A1', 'Tube', 5, d1, true, ''], ['', '', '', '', '', ''], ['A2', '=x', '0171', d2, false, 'y'], ['A3', "+88", 0, '-5 m', '@y', ''], ['', '', '', '', '', '']];
          F.D.Customers = [['CustID', 'Name'], ['C1', "O'Neil"]]; F.D.Quotes = [['QuoteNo', 'Total'], ['Q1', 10]]; F.D.Blank = [['', '']];
          F.f = 0; F.ss.getId = function () { return 'ID'; };
          F.fetch = function (id, tabs) {
            F.f++; if (F.fail) throw new Error('HTTP 500');
            var vr = function (fmt) { return tabs.map(function (t) {
              var v = (F.D[t] || []).map(function (r) { var o = r.map(function (c) { return c instanceof Date ? (fmt ? '19-Nov-2026' : ser(c)) : c; }); while (o.length && o[o.length - 1] === '') o.pop(); return o; });
              while (v.length && !v[v.length - 1].length) v.pop();
              var nm = F.badName === t ? 'Other' : "'" + t.replace(/'/g, "''") + "'";
              return v.length ? { range: nm + '!A1:Z9', values: v } : { range: nm + '!A1:Z9' };
            }); };
            var a = vr(false), b = vr(true); if (F.shape) b[0].values.pop();
            return { tz: F.tz || Session.getScriptTimeZone(), a: F.short ? a.slice(1) : a, b: b };
          };
          return F;
        };
        var T4 = ['Items', 'Customers', 'Quotes', 'Blank'], k4 = [OW4D_TABS_, OW4D_FETCH_, OW4D_ON_];
        var dump = function (db) { var o = []; ['Items', 'Customers', 'Quotes'].forEach(function (t) { o.push(j(db.rows(t)), j(db.headers(t))); }); o.push(db.hasTab('Quotes'), db.hasTab('Nope')); var e = ''; try { db.rows('Blank'); } catch (x) { e = 'threw'; } o.push(e); return o.join('\n'); };
        var use = function (F, on) { OW4D_FETCH_ = F.fetch; var db = new SheetDb(F.ss); if (on) oW4dOn_(db); return db; };
        try {
          OW4D_TABS_ = T4;
          var F0 = mk4(), n0 = F0.n(), A0 = dump(use(F0, false)), F1 = mk4(), n1 = F1.n(), B1 = dump(use(F1, true));
          eq('O347 W4d batch read = tab reads (dates, times, text 0171 / =x / +88 / -5 m / @y / O\'Neil, true / false, trailing and blank cells, _r, blank tab throws)', B1, A0);
          eq('O348 W4d one batch for all the tabs, no sheet reads (only the blank tab and the missing tab ask the sheet)', [F0.f, F1.f, (F1.n() - n1) * 2 < F0.n() - n0].join('|'), '0|1|true');
          var F2 = mk4(), db2 = use(F2, true); db2.rows('Items'); db2.update('Items', db2.rows('Items')[0], { Rate: 7 }); F2.D.Customers.push(['C2', 'New']);
          eq('O349 W4d a write ends batching for that SheetDb: its next first read is a tab read (sees the sheet now)', [db2.rows('Customers').length, F2.f, db2.w4d_].join('|'), '2|1|false');
          var F3 = mk4(), a3 = use(F3, true), b3 = use(F3, true); a3.rows('Items'); b3.insert('Customers', { CustID: 'C3', Name: 'Third' });
          eq('O350 W4d a write by another SheetDb drops this batch: the next first read batches again', [a3.rows('Customers').length, F3.f, a3.w4d_].join('|'), '2|2|true');
          var F4 = mk4(), a4 = use(F4, true); a4.rows('Items'); OLK_.s++; OLK_.g++; try { F4.D.Quotes.push(['Q2', 5]); var q4 = a4.rows('Quotes').length; } finally { OLK_.s--; OLK_.g++; }
          var F4b = mk4(), a4b = use(F4b, true), g4 = OLK_.g; OLK_.g++; a4b.rows('Items'); OLK_.g++; OLK_.g++; F4b.D.Quotes.push(['Q3', 5]); var q4b = a4b.rows('Quotes').length; OLK_.g = g4;
          eq('O351 W4d a lock taken after the batch: read again inside the lock; also a new lock at the same depth', [q4, F4.f, q4b, F4b.f].join('|'), '2|2|2|2');
          var fb = function (set) { var F = mk4(); set(F); var db = use(F, true), r = dump(db); return [r === A0, db.w4d_].join(); };
          eq('O352 W4d fall back to the tab reads (same results): HTTP error / other tab name / fewer ranges / other shape / sheet time zone not the script\'s',
            [fb(function (F) { F.fail = 1; }), fb(function (F) { F.badName = 'Quotes'; }), fb(function (F) { F.short = 1; }), fb(function (F) { F.shape = 1; }), fb(function (F) { F.tz = 'UTC+9'; })].join(' '), 'true,false true,false true,false true,false true,false');
          var F6 = mk4(), a6 = use(F6, true), c6 = 0; a6.rows('Items');
          for (var i6 = 0; i6 < 5; i6++) { use(F6, false).sheet('Quotes'); a6.c.Customers = null; a6.rows('Customers'); c6++; }
          eq('O353 W4d at most ' + OW4D_MAX_ + ' batches per SheetDb, then tab reads', [F6.f, c6].join('|'), OW4D_MAX_ + '|5');
          var F7 = mk4(); OW4D_ON_ = false; var a7 = use(F7, true); a7.rows('Items'); OW4D_ON_ = true;
          var F8 = mk4(), a8 = oW4dOn_(use(F8, false)); a8.rows('Staff' in F8.D ? 'Staff' : 'Log');
          eq('O354 W4d off = tab reads; a tab not on the list = tab read (no batch); MemDb not marked', [F7.f, F8.f, !!oW4dOn_({ rows: 1 }).w4d_].join('|'), '0|0|false');
          var dd = [new Date(2026, 10, 19), new Date(1999, 11, 31, 23, 59, 58), new Date(2030, 1, 28, 7, 5)];
          eq('O355 W4d serial -> Date = the cell date; tab names from ranges', dd.every(function (d) { return oW4dDate_(ser(d)).getTime() === d.getTime(); }) + '|' + [oW4dTab_("'O''Neil s'!A1:B2"), oW4dTab_('Quotes!A1:AF5'), oW4dTab_('x')].join(','), "true|O'Neil s,Quotes,");
          eq('O356 W4d pending writes are flushed before each batch (review H1)', /^function oW4dRead_[^{]*\{[^\n]*\n\s*SpreadsheetApp\.flush\(\);[^\n]*\n\s*var R = \(OW4D_FETCH_ \|\| oW4dHttp_\)/.test(String(oW4dRead_.officeRaw_ || oW4dRead_)), true);
          // W4e: Lists from the rows
          OW4D_TABS_ = T4.concat(['Lists']); var kLW = OW4E_LW_; OW4E_LW_ = 0;
          var mkL = function () { var F = mk4(); F.D.Lists = [['Unit', 'PayMethod', 'Unit', 'Other', ''], ['pc', 'Bank transfer', 'kg', 'x', ''], ['', 'Cash', '', '', ''], ['m', '', d1, 'y', ''], ['', 'Cheque', 7, '', '']]; return F; };
          var FL0 = mkL(), L0 = j(OW4E_old_(new SheetDb(FL0.ss))), FL = mkL(), dL = use(FL, true); dL.rows('Items'); var nL = FL.n(), L1 = j(uiLists_(dL));
          eq('O357 W4e uiLists_ on an office SheetDb = the old read (repeated header: last wins, blanks out, dates / numbers as text, no cash), from the batch: no sheet read, batch kept',
            [L1 === L0, FL.n() - nL, FL.f, dL.w4d_, L0.indexOf('Cash') < 0 && L0.indexOf('"7"') > 0].join('|'), 'true|0|1|true|true');
          dL.insert('Customers', { CustID: 'C9', Name: 'Nine' }); var nL2 = FL.n(), L2 = j(uiLists_(dL));
          eq('O358 W4e after a write to another tab: Lists from the rows already read (no sheet read)', [L2 === L0, FL.n() - nL2].join('|'), 'true|0');
          var FL3 = mkL(), d3L = use(FL3, true); uiLists_(d3L); d3L.sheet('Lists'); FL3.D.Lists.push(['', '', 't', '', '']); d3L.c.Lists = null;
          var L3 = uiLists_(d3L);
          eq('O359 W4e a Lists sheet handle taken outside a read (maybe a write) = the old read from then on (sees the sheet now)', [!!d3L.ow4eLw_, j(L3) === j(OW4E_old_(new SheetDb(FL3.ss))), L3.Unit.slice(-1)[0]].join('|'), 'true|true|t');
          var FL4 = mkL(), d4L = use(FL4, false), n4L = FL4.n(), L4 = j(uiLists_(d4L)), FL5 = mkL(), d5L = use(FL5, true); OW4D_ON_ = false; var L5 = j(uiLists_(d5L)); OW4D_ON_ = true;
          var mL = new MemDb(); mL.ensureTab('Lists', ['Unit']); mL.insert('Lists', [{ Unit: 'zz' }]);
          eq('O360 W4e not an office SheetDb / W4d off / MemDb = the old read', [L4 === L0, FL4.n() > n4L, L5 === L0, FL5.f, uiLists_(mL).Unit.join(',')].join('|'), 'true|true|true|0|' + OW4E_old_(mL).Unit.join(','));
          var FB = mk4(); FB.D.Lists = [['']]; var dB = use(FB, true), rB = '', oB = '';
          try { rB = j(uiLists_(dB)); } catch (x) { rB = 'threw ' + x.message; } try { oB = j(OW4E_old_(new SheetDb(FB.ss))); } catch (x) { oB = 'threw ' + x.message; }
          var FT = mkL(), dT = use(FT, true), sv = SheetDb.prototype.rows, rT = '';
          SheetDb.prototype.rows = function (t) { if (t === 'Lists') throw new Error('Number of columns must be at least 1'); return sv.call(this, t); };
          try { rT = j(uiLists_(dT)); } catch (x) { rT = 'threw'; } finally { SheetDb.prototype.rows = sv; }
          eq('O361 W4e a blank Lists tab / a failing read = the old read (defaults), never an error from the new path (review M1)', [rB === oB, rT === L0].join('|'), 'true|true');
          OW4E_LW_ = 0; var FX = mkL(), aX = use(FX, true), bX = new SheetDb(FX.ss); uiLists_(aX); bX.insert('Lists', { Unit: 'zz' }); var LX = uiLists_(aX).Unit.join(',');
          eq('O362 W4e Lists written through another SheetDb of this execution: the next uiLists_ reads the sheet (review L1)', [OW4E_LW_ > 0, LX === OW4E_old_(new SheetDb(FX.ss)).Unit.join(','), /zz/.test(LX)].join('|'), 'true|true|true');
          // W4f: one batch per lock
          var lk = function (f) { OW4F_S_ = null; OW4F_SC_ = null; OLK_.s++; OLK_.g++; try { return f(); } finally { OLK_.s--; OLK_.g++; OW4F_S_ = null; OW4F_SC_ = null; } };
          var rec = function (F) { var f0 = F.fetch; F.tabs = []; F.fetch = function (id, t) { F.tabs.push(t.join(',')); return f0(id, t); }; return F; };
          OW4D_TABS_ = T4;
          var F9 = rec(mk4()), r9 = lk(function () { use(F9, true).rows('Items'); return dump(use(F9, true)); });
          eq('O363 W4f inside one lock a new office SheetDb takes the lock\'s batch: no new fetch, same rows as the tab reads', [r9 === A0, F9.f].join('|'), 'true|1');
          var F10 = rec(mk4()), r10 = lk(function () { use(F10, true).rows('Items'); use(F10, true).insert('Customers', { CustID: 'C3', Name: 'Third' }); var c = use(F10, true); return [c.rows('Customers').length, dump(c) === dump(use(F10, false))].join('|'); });
          eq('O364 W4f a write: the next office SheetDb fetches only the written tab again (sees the new row, same as the tab reads)', [r10, F10.f, F10.tabs[1]].join('|'), '2|true|2|Customers');
          var dp = oW4fDeps_(), dS = OW4F_S_; OW4F_S_ = { d: {} }; oW4fDirty_('QuoteLines'); var dq = Object.keys(OW4F_S_.d).sort().join(','); OW4F_S_ = dS;
          eq('O365 W4f a written tab also marks the tabs whose formulas read it (CALC, closure)', [dq, !!(dp.Settings && dp.Settings.Quotes), !!(dp.Quotes && dp.Quotes.Jobs)].join('|'), 'Invoices,Jobs,Milestones,QuoteLines,Quotes|true|true');
          var mS = OW4F_S_; OW4F_S_ = { d: {} }; oW4fDirty_('QuoteLines'); delete OW4F_S_.d.Quotes; delete OW4F_S_.d.Jobs; delete OW4F_S_.d.Invoices; delete OW4F_S_.d.Milestones; oW4fDirty_('QuoteLines'); var mq = Object.keys(OW4F_S_.d).sort().join(','); OW4F_S_ = mS;
          eq('O370 W4f a second write marks the dependents again after they were fetched (review M1)', mq, 'Invoices,Jobs,Milestones,QuoteLines,Quotes');
          var F11 = mk4(); use(F11, true).rows('Items'); use(F11, true).rows('Items');
          var F12 = mk4(); lk(function () { use(F12, true).rows('Items'); OLK_.g++; use(F12, true).rows('Items'); });
          var F13 = mk4(), F14 = mk4(); F14.ss.getId = function () { return 'ID2'; }; lk(function () { use(F13, true).rows('Items'); use(F14, true).rows('Items'); });
          eq('O366 W4f no shared batch outside a lock, after the lock changed, or for another spreadsheet', [F11.f, F12.f, F13.f, F14.f].join('|'), '2|2|1|1');
          var cr = function (a, b) { OW4D_FETCH_ = function () { return { tz: Session.getScriptTimeZone(), a: [{ range: 'Items!A1:B2', values: a }], b: [{ range: 'Items!A1:B2', values: b }] }; };
            var r = oW4dRead_({ ss: { getId: function () { return 'ID'; } } }, ['Items']); return r === null ? 'null' : (r.Items[1][1] instanceof Date ? 'date' : String(r.Items[1][1])); };
          var H = ['K', 'V'];
          eq('O367 W4f (CR) the 2 reads must agree: number + text only for a date / time text, same cells equal, else the old reads',
            [cr([H, ['A', 100]], [H, ['A', 'POA']]), cr([H, ['A', 100]], [H, ['A', 101]]), cr([H, ['A', 'x']], [H, ['A', 'y']]), cr([H, ['A', null]], [H, ['A', 'POA']]),
             cr([H, ['A', 46345]], [H, ['A', '19-Nov-2026']]), cr([H, ['A', 0.5]], [H, ['A', '12:00:00']]), cr([H, ['A', 5]], [H, ['A', 5]]), cr([H, ['A', true]], [H, ['A', true]])].join(','),
            'null,null,null,null,date,date,5,true');
          var sq = String(oQSave_);
          eq('O368 W4f the save\'s view is made inside the lock (not for Save + PDF); the old view read only when that gave none',
            [/if \(d\.pdf !== true\) try \{ var db4 = env\.db\(\); if \(db4\) out\.view = oQView_\(db4, env, oQRow_\(db4, ref\), L\); \} catch \(e\) \{ delete out\.view; \}[^\n]*\s*return out;\s*\}\);/.test(sq), /\n  if \(!res\.view\) try \{ var L3 = officeGate_/.test(sq)].join('|'), 'true|true');
          var F15 = mk4(), h15 = lk(function () { var a = use(F15, true); a.sheet('Quotes'); var n = F15.n(); use(F15, true).sheet('Quotes'); return F15.n() === n; });
          var F16 = mk4(); use(F16, true).sheet('Quotes'); var n16 = F16.n(); use(F16, true).sheet('Quotes');
          eq('O369 W4f the office SheetDbs of one lock share the sheet handles (not outside a lock)', [h15, F16.n() > n16].join('|'), 'true|true');
          OW4E_LW_ = kLW;
        } finally { OW4D_TABS_ = k4[0]; OW4D_FETCH_ = k4[1]; OW4D_ON_ = k4[2]; }
      })();
    })();
  } catch (e) { fail++; log.push('FAIL OF crashed: ' + e.message); }
  finally { OFFICE_ENV_ = keep; OFFICE_CFG_.kdfIters = keepIt; OFFICE_CFG_.maxPerMin = keepPm; }
  log.unshift('OF ' + pass + ' passed, ' + fail + ' failed');
  return { pass: pass, fail: fail, log: log };
}

// ===================== Batch 22 — auto-fill from the scope + fill mode =====================
// The terms' [ ] fill-ins are filled from what the quote already says (lines, 📐 measure, project, scaffold type) and from
// HR › Settings defaults; nothing is guessed (a price, a date or an unknown stays red). Fill all = every fill-in in one save.
OB15_F_.push(['StartWorkingDays', 'hire', 'Start within (working days)', 'i', 0, 365, 'Fills "within [__] working days" (Programme / Delivery) on new quotes. 0 = leave it to fill by hand.'],
  ['SecurityDepositTk', 'hire', 'Security deposit (Tk)', 'n', 0, 1e9, 'Fills the security deposit "BDT [amount]" on new Rental / Project quotes. 0 = leave it to fill by hand.'],
  ['CancelMinChargeTk', 'hire', 'Minimum cancellation charge (Tk)', 'n', 0, 1e9, 'Fills "a minimum charge of BDT [amount]" on new Rental / Project quotes. 0 = leave it to fill by hand.'],
  ['ReturnHandlingPct', 'hire', 'Sale returns handling charge (%)', 'n', 0, 100, 'Fills "a handling charge of [__]%" on new Sale quotes. 0 = leave it to fill by hand.']);
var OB22_NOFILL_ = ['to fill in Settings', 'verify with accountant'];
var OB22_SYS_ = { 'Ringlock scaffold': 'Ringlock scaffolding', 'Tubular scaffold': 'Tube and coupler scaffolding', 'Frame scaffold': 'Frame scaffolding', 'Aluminium scaffold': 'Aluminium mobile towers' };
function oB22Hits_(s) { var re = /\[([^\]"]*)\]/g, m, o = []; s = String(s); while ((m = re.exec(s))) if (OB22_NOFILL_.indexOf(m[1]) < 0) o.push({ at: m.index, len: m[0].length, what: m[1] }); return o; } // = the page's fills()
function oB22Tk_(n) { var s = String(Math.round(n)), last = s.slice(-3), rest = s.slice(0, -3); return (rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' : '') + last; } // lakh grouping
function oB22Nm_(n) { return String(Math.round(n * 100) / 100); }
function oB22Set_(db, k) { var v = num(S(db, k, 0)); return isFinite(v) && v > 0 ? v : 0; }
// what the quote says, once per quote
function oB22Ctx_(db, q) {
  var site = blank(q.SiteID) ? null : find(db.rows('Sites'), 'SiteID', q.SiteID), proj = site && !blank(site.Project) ? oUncell_(site.Project).trim() : '';
  var ls = oQLines_(db, q.QuoteNo).filter(function (l) { return l.Optional !== 'Yes' || l.Selected === 'Yes'; }), area = 0, vol = 0, h = 0, ds = [];
  ls.forEach(function (l) {
    var u = String(l.Unit || '').replace(/\s*\/\s*month$/i, '').trim(), qy = num(l.Qty);
    if (isFinite(qy) && qy > 0) { if (/^(m²|m2|sqm)$/i.test(u)) area += qy; else if (/^(m³|m3|cum)$/i.test(u)) vol += qy; }
    var dh = num(l.DimH); if (isFinite(dh) && dh > h) h = dh;
    var d = oUncell_(l.Description).replace(/\s+/g, ' ').trim().slice(0, 90); if (d && ds.indexOf(d) < 0) ds.push(d);
  });
  var sc = oB9Sc_(q), ty = oQType_(q), works;
  if (ty === 'Rental' || ty === 'Sale') works = (sc ? sc.toLowerCase().replace('scaffold', 'scaffolding') : 'scaffolding') + (ty === 'Sale' ? ' supplied' : ' on hire') + (proj ? ' for ' + proj : '');
  else works = ds.length ? ds.slice(0, 3).join('; ') + (ds.length > 3 ? ' and ' + (ds.length - 3) + ' more item' + (ds.length > 4 ? 's' : '') : '') + (proj ? ' — ' + proj : '') : '';
  return { proj: proj, area: area, vol: vol, h: h, sc: sc, works: works.charAt(0).toUpperCase() + works.slice(1) };
}
// one fill-in -> its value ('' = stays to fill)
function oB22One_(db, C, what, ctx) {
  var w = String(what).trim(), lw = w.toLowerCase(), cx = String(ctx).toLowerCase();
  if (w.indexOf('[') >= 0) return ''; // a field inside a field: by hand (Settings › Terms refuses them now)
  if (/^\d+(\.\d+)?$/.test(w)) return w; // the template's own default number ([7] days, [15] days ...)
  if (/^(daily|weekly|fortnightly|monthly)$/.test(lw)) return w;
  if (/^description\b/.test(lw)) return C.works;
  if (lw === 'area') return C.area > 0 ? oB22Nm_(C.area) : '';
  if (lw === 'volume') return C.vol > 0 ? oB22Nm_(C.vol) : '';
  if (lw === 'height') return C.h > 0 ? oB22Nm_(C.h) : '';
  if (/ringlock|tube and coupler|mobile tower/.test(lw)) return C.sc ? OB22_SYS_[C.sc] : '';
  if (/client information/.test(lw)) return 'client information';
  if (lw === 'site') return C.proj;
  if (/^_+$/.test(lw) || lw === '') {
    if (/working days/.test(cx)) { var d = oB22Set_(db, 'StartWorkingDays'); return d ? oB22Nm_(d) : ''; }
    if (/handling charge/.test(cx)) { var p = oB22Set_(db, 'ReturnHandlingPct'); return p ? oB22Nm_(p) : ''; }
    return '';
  }
  if (lw === 'amount') {
    if (/security deposit/.test(cx)) { var s = oB22Set_(db, 'SecurityDepositTk'); return s ? oB22Tk_(s) : ''; }
    if (/minimum charge/.test(cx)) { var m = oB22Set_(db, 'CancelMinChargeTk'); return m ? oB22Tk_(m) : ''; }
  }
  return '';
}
// {clauseId: [value per fill-in, in order]} for every clause still holding a fill-in (page text, {Key} tokens)
function oB22Sug_(db, q, T) {
  var C = oB22Ctx_(db, q), out = {};
  T.view.secs.forEach(function (s) { s.cl.forEach(function (c) {
    if (c.st === 'removed') return; var hs = oB22Hits_(c.text); if (!hs.length) return;
    out[c.id] = hs.map(function (h) { var v = oB22One_(db, C, h.what, c.text.slice(Math.max(0, h.at - 90), h.at + h.len + 60)); return /[\[\]{}"]/.test(v) ? '' : String(v).slice(0, 200); });
  }); });
  return out;
}
function oB22Put_(text, vals) { var hs = oB22Hits_(text), t = String(text); for (var i = hs.length - 1; i >= 0; i--) if (vals[i]) t = t.slice(0, hs[i].at) + vals[i] + t.slice(hs[i].at + hs[i].len); return t; }
function oB22Auto_(db, q, T) { // the clause changes auto-fill makes (only fill-ins with a value)
  var sg = oB22Sug_(db, q, T), ops = [];
  T.view.secs.forEach(function (s) { s.cl.forEach(function (c) { var v = sg[c.id]; if (!v || !v.some(Boolean)) return; ops.push({ k: 'clause', id: c.id, text: oB22Put_(oUncell_(c.text), v) }); }); });
  return ops;
}
// officeQuoteTerm op -> the list of changes: {k:'fills', fills:[{id, text}]} (Fill all) | {k:'auto'} | one change as before
function oB22Ops_(db, q, op) {
  if (op.k === 'fills') {
    var f = op.fills, seen = {};
    if (!Array.isArray(f) || !f.length || f.length > 80) oFail_('BADINPUT|fills');
    return f.map(function (x) {
      if (!x || typeof x !== 'object' || typeof x.id !== 'string' || typeof x.text !== 'string' || seen[x.id]) oFail_('BADINPUT|fills');
      seen[x.id] = 1; return { k: 'clause', id: x.id, text: x.text };
    });
  }
  if (op.k === 'auto') { var a = oB22Auto_(db, q, oQTerms_(db, q)); if (!a.length) oFail_('NOAUTO'); return a; }
  return [op];
}
// after a quote save: a Draft quote not locked gets every fill-in that can be worked out (the save stands if this fails)
var OB22_AUTO_ON_ = true;
function oB22AfterSave_(env, db, ref, L) {
  if (!OB22_AUTO_ON_) return 0;
  try {
    var q = oQRow_(db, ref); if (oQLocked_(db, q) || !(blank(q.Status) || String(q.Status) === 'Draft')) return 0;
    var T = oQTerms_(db, q), ops = oB22Auto_(db, q, T), was = {}, n = 0; if (!ops.length) return 0;
    T.view.secs.forEach(function (s) { s.cl.forEach(function (c) { was[c.id] = c.text; }); });
    ops.forEach(function (o) { n += oB22Hits_(was[o.id]).length - oB22Hits_(o.text).length; });
    oQTermApply_(env, db, q, ref, ops, L, true);
    try { log_(env.db() || db, 'Terms auto-filled', ref, n + ' field' + (n === 1 ? '' : 's') + ' from the quote / settings'); } catch (e) { /* log only */ }
    return n;
  } catch (e) { return 0; }
}
// officeQuoteForm: each customer's latest quote -> advance / VAT / cash / scaffold type for a new quote to that customer
function oB22Last_(db, skip) {
  var o = {};
  db.rows('Quotes').forEach(function (q) {
    if (blank(q.CustID) || !oQNo_(String(q.QuoteNo)) || String(q.QuoteNo) === skip || String(q.Status) === 'Cancelled') return;
    var k = String(q.CustID), d = oQDn_(q.QuoteDate) || 0, cur = o[k];
    if (cur && cur.d > d) return; // same day: the later row (made later) wins
    o[k] = { d: d, no: String(q.QuoteNo), adv: blank(q.AdvancePct) ? null : r2(num(q.AdvancePct) * 100), vat: oB4Mode_(q), cash: cashOk_(q), sc: oB9Sc_(q) };
  });
  Object.keys(o).forEach(function (k) { delete o[k].d; });
  return o;
}

// ===================== Batch 23 — e-stamp / e-sign block (user 30 Nov) =====================
// Documents stay "computer-generated, no signature required". A Director may make an extra **e-stamped copy** of a document:
// one block at the very end = the chosen director's signature (My signature), his own seal / chop (HR › Users & access; none =
// the company stamp), name, designation (Staff record), date. Saved in Drive next to the normal PDF as "<file> (e-stamp <name>)",
// never linked on the record (the normal PDF stays the record's PDF); each one is logged ("E-stamp").
var OB23_ON_ = null; // {what, s: {id, name, title, sig}, seal, d, tag} while an e-stamped copy is made
var OB23_DOCS_ = { Quote: ['Quotes', 'QuoteNo'], PI: ['Proformas', 'PINo'], Invoice: ['Invoices', 'InvNo'], Receipt: ['Payments', 'PayID'],
  Note: ['Notes', 'NoteNo'], PO: ['POs', 'PONo'], RFQ: ['RFQs', 'RFQNo'], Challan: ['Challans', 'ChallanNo'] };
function oB23IsDirRow_(s) { return !!s && oSgActive_(s) && /director|chairman/i.test(oUncell_(s.Role)); }
function oB23SealView_(env, staffId, row, withImg) {
  var r = oSgRec_(env, 'OSG_SEAL:' + staffId), d = oSgDrv_(), i = r ? d.info(r.f) : null, o = { staff: staffId, name: row ? oUncell_(row.Name) : '', on: !!i, bytes: i ? i.size : 0, at: r && i ? +r.at || 0 : 0, img: '' };
  if (withImg && i && /^image\/(png|jpeg)$/.test(i.mime)) { var b = d.b64(r.f); if (b) o.img = 'data:' + i.mime + ';base64,' + b; }
  return o;
}
function oB23Dir_(L) { if (!oIsDir_(oAcc_(L))) oFail_('NOACCESS'); }
function officeSealGet(token, staffId) {
  var L = officeGate_(token, null), env = oEnv_(); oB23Dir_(L); oSgSlow_(env, L.email, true);
  var row = oSgStaff_(env.db(), staffId); if (!oB23IsDirRow_(row)) oFail_('NOSTAFF');
  return oB23SealView_(env, oUncell_(row.StaffID).trim(), row, true);
}
function officeSealSave(token, staffId, b64) {
  var L = officeGate_(token, null); oB23Dir_(L);
  var row = oSgStaff_(oEnv_().db(), staffId); if (!oB23IsDirRow_(row)) oFail_('NOSTAFF');
  return oSgPut_(token, L, 'seal', oUncell_(row.StaffID).trim(), b64);
}
function officeSealRemove(token, staffId) {
  var L = officeGate_(token, null), env = oEnv_(); oB23Dir_(L); oSgSlow_(env, L.email);
  return env.lock(function () {
    var L2 = officeSession_(token); oB23Dir_(L2);
    var db = env.db(), row = oSgStaff_(db, staffId); if (!oB23IsDirRow_(row)) oFail_('NOSTAFF');
    var id = oUncell_(row.StaffID).trim(), old = oSgRec_(env, 'OSG_SEAL:' + id);
    env.put('OSG_SEAL:' + id, { off: 1, by: L2.email, at: env.now() });
    if (old && old.sys === 1) oSgDrv_().bin(old.f);
    try { log_(db, 'Director seal', id, 'removed by ' + L2.email); } catch (e) { /* log only */ }
    return oB23SealView_(env, id, row, false);
  });
}
// The directors who may e-stamp (active Staff whose designation says Director / Chairman), with what is on file.
function officeEStampList(token) {
  var L = officeGate_(token, null), env = oEnv_(); oB23Dir_(L);
  var db = env.db(); if (!db) oFail_('BUSY');
  var st = oSgRec_(env, 'OSG_STAMP');
  return { stamp: !!(st && oSgDrv_().info(st.f)), dirs: db.rows('Staff').filter(oB23IsDirRow_).map(function (s) {
    var id = oUncell_(s.StaffID).trim(), sg = oSgRec_(env, 'OSG:' + id), se = oSgRec_(env, 'OSG_SEAL:' + id), d = oSgDrv_();
    return { id: id, name: oUncell_(s.Name).trim(), title: oUncell_(s.Role).trim(), sig: !!(sg && d.info(sg.f)), seal: !!(se && d.info(se.f)), me: String(L.staff || '') === id };
  }) };
}
// officeEStampPdf(token, what, no, staffId) -> {url, file, by}. Directors only; refused: cancelled record (ESTATE|Cancelled),
// draft challan (ESTATE|Draft), not a director (NOSTAFF), no signature on file (NOSIG).
function officeEStampPdf(token, what, no, staffId) {
  var L = officeGate_(token, null), env = oEnv_(); oB23Dir_(L);
  if (typeof what !== 'string' || !oHas_(OB23_DOCS_, what)) oFail_('BADINPUT|what');
  if (typeof no !== 'string' || !no || no.length > 40) oFail_('NOTFOUND');
  var db = env.db(); if (!db) oFail_('BUSY');
  var M = OB23_DOCS_[what], row = db.hasTab(M[0]) ? find(db.rows(M[0]), M[1], no) : null; if (!row) oFail_('NOTFOUND');
  if (String(row.Status) === 'Cancelled' || String(row.ChequeStatus || '') === 'Cancelled') oFail_('ESTATE|Cancelled');
  if (what === 'Challan' && String(row.Status) === 'Draft') oFail_('ESTATE|Draft');
  var srow = oSgStaff_(db, staffId); if (!oB23IsDirRow_(srow)) oFail_('NOSTAFF');
  var id = oUncell_(srow.StaffID).trim(), sg = oSgRec_(env, 'OSG:' + id), dv = oSgDrv_(); if (!sg || !dv.info(sg.f)) oFail_('NOSIG');
  oSgSlow_(env, L.email);
  var se = oSgRec_(env, 'OSG_SEAL:' + id), st = oSgRec_(env, 'OSG_STAMP'), seal = se && dv.info(se.f) ? se.f : (st && dv.info(st.f) ? st.f : '');
  var nm = oUncell_(srow.Name).trim(), d = longDate(new Date(env.now()));
  var on = { what: what, s: { id: id, name: nm, title: oUncell_(srow.Role).trim(), sig: sg.f }, seal: seal, d: d, tag: nm.replace(/[^\w .-]/g, '').slice(0, 40) };
  var k0 = OB23_ON_, prev = OQ_ACT_, stb = QF5_STUB_ || {}, r; OB23_ON_ = on; OQ_ACT_ = 'office:' + L.email;
  try { r = (stb.make || makePdf)(db, what, String(row[M[1]]), { noLink: true, noLog: true }); } finally { OB23_ON_ = k0; OQ_ACT_ = prev; }
  var url = String(r && r.url || ''); if (!/^https:\/\/(docs|drive)\.google\.com\//.test(url)) oFail_('BUSY');
  try { log_(db, 'E-stamp', String(row[M[1]]), what + ' e-stamped copy · ' + nm + ' (' + on.s.title + ')' + (se && seal === se.f ? ' · own seal' : seal ? ' · company stamp' : ' · no seal') + ' · made by ' + L.email + ' · ' + String(r.file || '')); } catch (e) { /* log only */ }
  return { url: url, file: String(r.file || ''), by: nm };
}
OFFICE_WEB_API_.push('officeSealGet', 'officeSealSave', 'officeSealRemove', 'officeEStampList', 'officeEStampPdf');

// ----------------------------------------------------------------- Batch 27 (3 Dec): guidance in the app
// One rules table for the page and the server's messages: code -> [why, what to do first]. {1} {2} {3} = arguments
// sent with the code (e.g. LV|Accounts|2|Staff). The page greys a button it can't use and shows these words as its
// tooltip (and on a tap); the page's error box uses the same words for a server refusal with the same code.
var OGD_RULES_ = {
  LV: ['Your login needs {1} level {2} ({3})', 'Ask a Director to raise it (HR & Admin › Users)'],
  DIR: ['Only a Director can do this', 'Ask a Director'],
  MONEY: ['Your login does not see prices and amounts', 'Ask a Director to clear it for money'],
  NOACCESS: ['Your login has no access to this', 'Ask a Director (HR & Admin › Users)'],
  CANCELLED: ['This {1} is cancelled', 'It stays for the record — read only'],
  CLOSED: ['This {1} is closed', 'It stays for the record — read only'],
  QLOCKED: ['The quote is locked (it has a contract, or it is no longer Draft / Sent)', 'Open its contract, or make a new quote'],
  QDONE: ['This quote is {1}', 'Nothing more can be sent or changed on it'],
  QJOB: ['This quote already has a contract ({1})', 'Open the contract instead'],
  QACC: ['An accepted quote stays for its contract', 'Open the contract to change the order'],
  NOPDF: ['There is no PDF yet', 'Press PDF first (staff with the right level make it)'],
  TOFILL: ['Some [ ] places in the terms are still to fill', 'Open Edit quote and fill the red places'],
  NOTOTAL: ['The quote has no total yet', 'Edit quote › fill the lines and rates, then Save'],
  PIMADE: ['An advance PI is already made for this contract', 'To change the advance % use Revise PI on that PI, or Correct order (Director)'],
  PARTYRCT: ['A receipt ({1}) from another customer is applied to this PI', 'Correct that receipt\'s customer first, then the PI'],
  QUOTEPI: ['That quote already has a PI ({1})', 'Correct or Revise that PI instead'],
  NEEDPO: ['Needs the client\'s PO / WO first', 'Open the quote › Make contract when the client sends the PO'],
  NEEDPOST: ['Needs a posted delivery first', 'Delivery orders › open the challan › Post'],
  NOTOWED: ['Nothing is owed on this', 'Nothing to receive or pay now'],
  VOID: ['This {1} is void', 'It stays for the record — read only'],
  SENT: ['Already sent', 'Open it to see when, or send it again from its own screen'],
  WITHDRAWN: ['This document is withdrawn', 'Make it active again first'],
  SYSDOC: ['The system prints this document', 'Revise it instead of withdrawing it'],
  POSTED: ['This {1} is posted', 'Cancel it (asked twice) and make a new one to change it'],
  SELF: ['You can\'t do this to your own login', 'Ask another Director'],
  CHPART: ['Its stock moves went in but the post did not finish', 'Press Post to finish it — nothing moves twice'],
  NEEDSTOCK: ['Needs enough usable stock at {1} for the red lines', 'Rent more in (Hire-in), deliver direct from a supplier, or lower the qty'],
  HASDN: ['A damage debit note ({1}) is made from this challan', 'Cancel the debit note first (Invoices & receipts)'],
  HASCN: ['A credit note is made against this invoice', 'Cancel the credit note first'],
  HASPAY: ['Money is already set against this {1}', 'First: {2}'],
  NEEDSENT: ['Needs the PO sent to the supplier first', 'Email it, or Mark sent if you sent it another way'],
  NOPRICES: ['No supplier prices yet', 'Enter prices first (the suppliers\' replies)'],
  NA: ['Not possible for this record now ({1})', 'Open the record to see its state']
};
function oGdTxt_(code, args) { var r = OGD_RULES_[code] || OGD_RULES_.NA, a = args || [], f = function (t) { return String(t).replace(/\{(\d)\}/g, function (m, i) { return a[+i - 1] != null ? String(a[+i - 1]) : ''; }); }; return f(r[0]) + ' — ' + f(r[1]); }
function oGdOff_(email) { try { var v = oEnv_().get('GD:' + String(email || '').toLowerCase()); return !!(v && v.off); } catch (e) { return false; } }
// officeMe / officeLogin add the rules + this login's hints switch (first-use hints: step strips, next step, empty lists)
function oGdUser_(u) { u.hints = !oGdOff_(u.email); u.gd = OGD_RULES_; return u; }
// officeGdSet(token, on): this login's own hints switch (any level; only the signed-in person's own setting)
function officeGdSet(token, on) {
  var L = officeGate_(token, null); if (typeof on !== 'boolean') oFail_('BADINPUT|hints');
  var k = 'GD:' + String(L.email).toLowerCase(); if (on) oEnv_().del(k); else oEnv_().put(k, { off: true });
  return { hints: on };
}
OFFICE_WEB_API_.push('officeGdSet');

// ---- B30 data change (run from the editor, script lock): upgradeB30Live = list + dropdown + generic names (safe to repeat);
// upgradeB30UnusedLive = read-only list of the table's unused rows (kept as B30_DEL); upgradeB30DeleteLive = deletes those still unused.
// Sent / locked documents and their PDFs are not touched; open drafts get the CR7 rule (oStPdfOld_) like an item edit in the app.
function oB30Up_(env, db) {
  var out = { col: false, sizes: 0, dd: false, renamed: [], old: 0 };
  out.col = oB30Col_(db);
  OB30_SIZES_.forEach(function (n) { if (oB30Add_(db, n + ' mm')) out.sizes++; });
  if (db.ss && typeof SpreadsheetApp !== 'undefined') { // the Items Size column: dropdown on the list (a value off the list = warning, so other sizes stay)
    var is = db.sheet('Items'), c = db.headers('Items').indexOf('Size') + 1, ls = db.sheet('Lists'), j = db.headers('Lists').indexOf(OB30_K_) + 1;
    if (c > 0 && j > 0) { is.getRange(2, c, Math.max(is.getMaxRows() - 1, 1), 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(ls.getRange(2, j, Math.max(ls.getMaxRows() - 1, 1), 1), true).setAllowInvalid(true).build()); out.dd = true; }
  }
  var did = oStMap_(); db.rows('Log').forEach(function (l) { if (String(l.Action) === 'Upgrade B30' && !blank(l.Ref)) did[String(l.Ref)] = 1; });
  OB30_REN_.forEach(function (e) {
    var row = find(db.rows('Items'), 'ItemCode', e[0]); if (!row || did[e[0]]) return; // gone, or renamed by an earlier run (its Log line; a later hand edit is kept)
    var nw = { Name: e[1], Size: e[2] + ' mm' }, ch = Object.keys(nw).filter(function (k) { return String(row[k] == null ? '' : row[k]) !== nw[k]; });
    if (!ch.length) { log_(db, 'Upgrade B30', e[0], 'already ' + nw.Name + ' / ' + nw.Size); return; } // B30 (CR): its done-line too, so a later hand edit is kept on a repeat run
    var prev = {}, patch = {}; ch.forEach(function (k) { prev[k] = row[k]; patch[k] = nw[k]; });
    var po = oStPdfOld_(env, db, e[0], ch, true); out.old += po.n; // B30 (CR): Draft quotes only — a Sent quote's PDF is left as it is
    try { uiPutRow_(db, 'Items', row, patch); } catch (x) { oStPdfBack_(env, db, po, e[0], prev); throw x; }
    log_(db, 'Upgrade B30', e[0], String(prev.Name == null ? row.Name : prev.Name) + ' / ' + String(prev.Size == null ? '' : prev.Size) + ' -> ' + nw.Name + ' / ' + nw.Size);
    out.renamed.push(e[0]);
  });
  log_(db, 'Upgrade B30', '', 'Lists.SizeMM ' + (out.col ? 'made' : 'kept') + ', +' + out.sizes + ' sizes, dropdown ' + out.dd + ', ' + out.renamed.length + ' renamed, ' + out.old + ' open PDFs marked old');
  return out;
}
function oB30Used_(db) { // every item code some record refers to (the known item columns + any other tab with one of those column names)
  var used = oStMap_(), T = Object.keys(OB30_REF_);
  if (db.ss && typeof db.ss.getSheets === 'function') db.ss.getSheets().forEach(function (s) { var n = s.getName(); if (T.indexOf(n) < 0) T.push(n); });
  T.forEach(function (t) {
    if (t === 'Items' || t === 'Log' || !db.hasTab(t)) return;
    var ks = db.headers(t).filter(function (k) { return OB30_COLS_.test(k); }); if (!ks.length) return;
    db.rows(t).forEach(function (r) { ks.forEach(function (k) { if (!blank(r[k])) used[String(r[k]).trim()] = 1; }); });
  });
  return used;
}
function oB30Unused_(db) { var u = oB30Used_(db); return OB30_REN_.map(function (e) { return e[0]; }).filter(function (c) { return !u[c] && !!find(db.rows('Items'), 'ItemCode', c); }); }
function oB30Delete_(db, codes) { // only codes of the table, still unused now; each row logged in full (undo = put it back)
  var ok = oB30Unused_(db), rows = [];
  (Array.isArray(codes) ? codes : []).forEach(function (c) { var r = ok.indexOf(String(c)) >= 0 ? find(db.rows('Items'), 'ItemCode', c) : null; if (r && rows.indexOf(r) < 0) rows.push(r); });
  rows.forEach(function (r) { var o = {}; db.headers('Items').forEach(function (k) { if (!blank(r[k])) o[k] = r[k]; }); log_(db, 'Upgrade B30 delete', String(r.ItemCode), JSON.stringify(o)); });
  uiDelRows_(db, 'Items', rows);
  return rows.map(function (r) { return String(r.ItemCode); });
}
function upgradeB30Live() {
  var env = oEnv_(), o = env.lock(function () { var db = env.db(); if (!db) throw new Error('BUSY'); return oB30Up_(env, db); });
  SpreadsheetApp.flush(); Logger.log('B30: ' + JSON.stringify(o));
}
function upgradeB30UnusedLive() {
  var db = new SheetDb(), u = oB30Unused_(db);
  PropertiesService.getScriptProperties().setProperty('B30_DEL', JSON.stringify(u));
  Logger.log('B30 unused (' + u.length + '): ' + u.map(function (c) { var r = find(db.rows('Items'), 'ItemCode', c); return c + ' = ' + r.Name + ' / ' + r.Size; }).join('; '));
}
function upgradeB30DeleteLive() {
  var P = PropertiesService.getScriptProperties(), L = JSON.parse(P.getProperty('B30_DEL') || '[]'), env = oEnv_();
  var d = env.lock(function () { var db = env.db(); if (!db) throw new Error('BUSY'); return oB30Delete_(db, L); });
  P.deleteProperty('B30_DEL'); SpreadsheetApp.flush(); Logger.log('B30 deleted (' + d.length + '): ' + d.join(', '));
}

// LAST statement of the LAST file: guard every public function of the project (see header).
oGuardAll_(OFFICE_G_);
