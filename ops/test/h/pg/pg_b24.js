// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 24: speed core (B26: the list now goes through officeTblPage inside officeB24) — read-only lists go through officeB24; the page keeps its copy and sends its hash; unchanged = {same}, same screen
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {} upgradeIE(PD);
  PE.clock.db = PD; PE.clock.now = Date.now();
  [['acc@p.com', { AC: 2 }], ['psv@p.com', { PS: 1 }], ['yard@p.com', { YW: 2, PS: 1 }], ['sal@p.com', { SC: 2 }]].forEach(function (x) { oSaveLogin_(PE, { email: x[0], name: x[0].split('@')[0] + ' user', depts: x[1], password: 'GoodPass1' }); });
  oSaveLogin_(PE, { email: 'dir@p.com', name: 'Dir user', depts: oDir_(), password: 'GoodPass1' });
  var T0_ = oQDn_(oDayOf_(PE.now())), DY_ = function (k) { return oQDay_(T0_ + k); }, MON_ = DY_(0).slice(0, 7);
  PD.insert('Items', [{ ItemCode: 'RM-2001', Name: 'Page pipe', Unit: 'm', WeightKg: 2, StockTracked: 'Yes', Status: 'Active' }, { ItemCode: 'MD-2001', Name: 'Page frame', Unit: 'pc', WeightKg: 10, StockTracked: 'Yes', Status: 'Active' }]);
  PD.insert('Quotes', { QuoteNo: 'CAE/Q/2026/4920', Rev: 0, QuoteType: 'Sale', CustID: 'CUST-0001', SiteID: 'SITE-0001', Status: 'Accepted', QuoteDate: oDayCell_(DY_(-5)), VATPct: 0 });
  PD.insert('Jobs', { JobNo: 'CAE/J/2026/4920', QuoteNo: 'CAE/Q/2026/4920', CustID: 'CUST-0001', SiteID: 'SITE-0001', JobType: 'Sale', Status: 'Mobilising' });
  PD.insert('Suppliers', { SupID: 'SUP-2001', Name: 'Page Steel Co', Status: 'Active' });
  PD.insert('Expenses', { ExpID: 'EXP-20901', ExpDate: oDayCell_(DY_(-1)), Category: 'Labour', JobNo: '', Payee: 'Welders', Amount: 600, Method: 'Cash' });
  PD.insert('Staff', [{ StaffID: 'STF-904', Name: 'Page MD', Role: 'Managing Director' }, { StaffID: 'STF-905', Name: 'Page Chair', Role: 'Chairman' }, { StaffID: 'STF-906', Name: 'Page Sales', Role: 'Sales Engineer' }]);
  OSG_DRV_ = { info: function (id) { return /^PGSIG/.test(id) ? { size: 900, mime: 'image/png', name: id } : null; }, b64: function () { return null; }, blob: function () { return null; }, add: function () { return 'PGSIG-NEW-0000001'; }, bin: function () { return true; }, decodes: function () { return true; } };
  PE.put('OSG:STF-904', { f: 'PGSIG-FILE-000001', by: 'seed', at: 1 });
  var PMADE = 0; QF5_STUB_ = { make: function () { return { url: 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view', file: 'x.pdf', placeholders: 0 }; } };
`);
let calls = [];
function makeDom() {
  const dom = new JSDOM(html.replace(/<script>/, '<script>window.__ok=1;'), { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://x.test/exec',
    beforeParse(w) {
      w.google = { script: { get run() { let ok = () => {}, fail = () => {};
        const p = new Proxy({}, { get(_, k) {
          if (k === 'withSuccessHandler') return f => { ok = f; return p; };
          if (k === 'withFailureHandler') return f => { fail = f; return p; };
          return (...args) => { calls.push(k); (global.ARGS = global.ARGS || {})[k] = args.slice(1); setTimeout(() => {
            try { ctx.__a = JSON.parse(JSON.stringify(args)); const r = V(k + '.apply(null, __a)'); (global.RES = global.RES || []).push([k, r === undefined ? null : JSON.parse(JSON.stringify(r))]); ok(r === undefined ? null : JSON.parse(JSON.stringify(r))); }
            catch (e) { (global.ERRS = global.ERRS || []).push(k + ':' + e.message); fail(new w.Error(e.message)); } }, 1); };
        } }); return p; } } };
      w.open = () => null; w.HTMLElement.prototype.scrollIntoView = function () {};
    } });
  return dom;
}
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) pass++; else { fail++; console.log('FAIL ' + n + (extra !== undefined ? ' :: ' + JSON.stringify(extra).slice(0, 300) : '')); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  ctx.__active = 'staff.personal@gmail.com';
  let dom = makeDom(), w = dom.window, d = w.document;
  const $ = s => d.querySelector(s);
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const login = async em => { dom = makeDom(); w = dom.window; d = w.document; await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const main = () => ($('main') || d.body).textContent;
  await login('dir@p.com');
  calls = []; global.RES = []; global.ARGS = {}; w.viewQuotes(); await wait(250);
  const a1 = global.ARGS.officeB24, r1 = (global.RES.find(x => x[0] === 'officeB24') || [])[1] || {}, s1 = main();
  ok('B24P1 the quote list goes through officeB24 (inner name + its arguments, token first), not the direct call', calls.indexOf('officeB24') >= 0 && calls.indexOf('officeQuoteList') < 0 && a1 && a1[0] === 'officeTblPage' && a1[1][0] === 'officeQuoteList' && JSON.stringify(a1[1][1]) === '[]' && a1[2] === '', [calls, a1]);
  ok('B24P2 first answer = full result + hash; same data as the direct call', !!r1.h && JSON.stringify(r1.r) === JSON.stringify(V("officeTblPage(" + JSON.stringify(V('PE.keys().filter(function(k){return k.indexOf("OS:")===0;})[0]').slice(3)) + ", 'officeQuoteList', [], " + JSON.stringify(a1[1][2]) + ")")), [r1.h, Object.keys(r1)]);
  calls = []; global.RES = []; global.ARGS = {}; w.viewQuotes(); await wait(250);
  const a2 = global.ARGS.officeB24, r2 = (global.RES.find(x => x[0] === 'officeB24') || [])[1] || {};
  ok('B24P3 reopened: the page sends its hash, the server answers {same} (no data), the screen is the same', a2 && a2[2] === r1.h && r2.same === 1 && !('r' in r2) && main() === s1, [a2 && a2[2], r2]);
  V("PD.insert('Quotes', { QuoteNo: 'CAE/Q/2026/4999', QuoteDate: new Date(), QuoteType: 'Sale', CustID: 'CUST-0001', SiteID: 'SITE-0001', Status: 'Draft', Subject: 'Page B24 quote' });");
  calls = []; global.RES = []; global.ARGS = {}; w.viewQuotes(); await wait(250);
  const r3 = (global.RES.find(x => x[0] === 'officeB24') || [])[1] || {};
  ok('B24P4 changed: new hash + full data, the new quote shown', r3.h && r3.h !== r1.h && 'r' in r3 && /4999/.test(main()), [r3.h, main().slice(0, 200)]);
  calls = []; global.RES = []; global.ARGS = {}; w.viewQuotes(); await wait(250);
  ok('B24P5 the page keeps the newest copy (reopen after the change = {same} with the new hash)', (global.ARGS.officeB24 || [])[2] === r3.h && /4999/.test(main()), global.ARGS.officeB24);
  const ERR = global.ERRS || [];
  ok('B24P6 no server errors', ERR.length === 0, ERR);
  console.log('page-b24 ' + pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})();
