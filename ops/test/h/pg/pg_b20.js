// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 20: production traced end to end (workshop For tag, trace screen: jobs / production orders / untraced, direct-cost links, fleet → fixed asset)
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
            try { ctx.__a = JSON.parse(JSON.stringify(args)); const r = V(k + '.apply(null, __a)'); ok(r === undefined ? null : JSON.parse(JSON.stringify(r))); }
            catch (e) { (global.ERRS = global.ERRS || []).push(k + ':' + e.message); fail(new w.Error(e.message)); } }, 1); };
        } }); return p; } } };
      w.open = () => null; w.CONFIRM2_AUTO = true; /* B21: the 2nd cancel box is tested in pg_b21 */ w.HTMLElement.prototype.scrollIntoView = function () {};
    } });
  return dom;
}
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) pass++; else { fail++; console.log('FAIL ' + n + (extra !== undefined ? ' :: ' + JSON.stringify(extra).slice(0, 300) : '')); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  ctx.__active = 'staff.personal@gmail.com';
  let dom = makeDom(), w = dom.window, d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const pick = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const toast = () => $('#toast').textContent, dlg = () => ($('#dlg') || { textContent: '' }).textContent;
  const login = async em => { dom = makeDom(); w = dom.window; d = w.document; await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]'), J = 'CAE/J/2026/4920';
  const called = [...new Set([...html.matchAll(/call\('(office\w+)'|arPdf\('(office\w+)'/g)].map(m => m[1] || m[2]))], api = V('OFFICE_WEB_API_');
  const TC = ['officeTrList', 'officeTrJob', 'officeTrProd', 'officeTrTag', 'officeTrLink', 'officeTrAsset'];
  ok('B20P0 every server call the page makes is on the web list (all 6 trace calls used)', called.every(f => api.indexOf(f) >= 0) && TC.every(f => called.indexOf(f) >= 0), [called.filter(f => api.indexOf(f) < 0), TC.filter(f => called.indexOf(f) < 0)]);
  await login('sal@p.com'); const noT = !tile('trace'); await login('psv@p.com'); const psT = !!tile('trace');
  ok('B20P1 trace tile: PS View sees it, a Sales-only login does not', noT && psT);
  await login('dir@p.com'); click(tile('stock')); await wait(80); click($('#sws')); await wait(150);
  click($('#wsin')); await wait(30); pick($('#wii'), 'RM-2001'); type($('#wiq'), '100'); type($('#wic'), '100'); pick($('#wis'), 'SUP-2001');
  const jw0 = $('#wifjw').hidden; click($('#dyes')); await wait(60); const e0 = dlg();
  pick($('#wif'), 'Job'); const jw1 = $('#wifjw').hidden; pick($('#wifj'), 'J:' + J); click($('#dyes')); await wait(200);
  ok('B20P2 GRN: "made / bought for" needed (job picker only for Job), saved with the job; the list says what it is for', jw0 && /Choose what it is for/.test(e0) && !jw1 && /GRN\/2026\/001 posted/.test(toast()) && /for job CAE\/J\/2026\/4920/.test($('#wsl').textContent) && V("PD.rows('StockIns')[0].ForJob") === J, [e0.slice(0, 200), toast(), $('#wsl').textContent.slice(0, 300)]);
  click($('#wspr')); await wait(30); pick($('#wpi .wli'), 'RM-2001'); type($('#wpi .wlq'), '50'); pick($('#wpo .wli'), 'MD-2001'); type($('#wpo .wlq'), '10');
  const hasRate = !!$('#wpr'); pick($('#wpf'), 'Job'); pick($('#wpfj'), 'J:' + J); click($('#dyes')); await wait(200);
  ok('B20P3 production order for the job: scrap value box (money login), posted, list says for the job', hasRate && /PRD\/2026\/001 posted/.test(toast()) && /for job CAE\/J\/2026\/4920/.test($('#wsl').textContent), [toast(), global.ERRS]);
  click($('#wsl tr.go[data-k^="prod:"]')); await wait(30); const v1 = dlg(); click($('#wstr')); await wait(300);
  ok('B20P4 production view: For line + "Trace + cost" → raw material ← GRN (supplier), cost 5,000, a direct cost can be linked', /For/.test(v1) && /job CAE\/J\/2026\/4920/.test(v1) && /Raw material used/.test(dlg()) && /GRN CAE\/GRN\/2026\/001/.test(dlg()) && /Page Steel Co/.test(dlg()) && /5,000\.00/.test(dlg()) && !!$('#ptlk'), [v1.slice(0, 200), dlg().slice(0, 500), global.ERRS]);
  pick($('#ptlk'), 'E|EXP-20901'); click($('#ptlkb')); await wait(400);
  ok('B20P5 linked the labour expense: cost 5,600, listed with Take off', /EXP-20901 is now a cost/.test(toast()) && /5,600\.00/.test(dlg()) && !!$('.ptul'), [toast(), dlg().slice(0, 400), global.ERRS]);
  w.closeDlg(); click($('#wsb')); await wait(50); w.viewHome(); await wait(50); click(tile('trace')); await wait(300);
  ok('B20P6 trace screen: Jobs tab lists the job with 1 GRN + 1 production and money columns', /CAE\/J\/2026\/4920/.test($('#ptl').textContent) && /Cost of goods/.test($('#ptl').textContent) && /Production orders/.test($('#pttb').textContent), $('#ptl').textContent.slice(0, 300));
  click($('#ptl tr.go[data-j="' + J + '"]')); await wait(300);
  ok('B20P7 job chain: quote, raw material received, production for the job (0 of 10 gone), profit', /CAE\/Q\/2026\/4920/.test(dlg()) && /Raw material received/.test(dlg()) && /CAE\/PRD\/2026\/001/.test(dlg()) && /0 of 10/.test(dlg()) && /Profit/.test(dlg()), [dlg().slice(0, 500), global.ERRS]);
  w.closeDlg();
  V(`PD.insert('Productions', { ProdID: 'CAE/PRD/2026/990', ProdDate: oDayCell_(DY_(-2)), LocID: 'LOC-YARD', Status: 'Posted', InCost: 900 }); PD.insert('ProdLines', { ProdLineID: 'PRL-99001', ProdID: 'CAE/PRD/2026/990', Dir: 'Out', ItemCode: 'MD-2001', Qty: 1, UnitCost: 900, Cost: 900 });`);
  w.viewTrace('untr'); await wait(300);
  const u0 = $('#ptl').textContent; click($('#ptl tr.go[data-u="PRD|CAE/PRD/2026/990"]')); await wait(30); pick($('#ptf'), 'Rental fleet'); click($('#dyes')); await wait(300);
  ok('B20P8 untraced: an old production without a tag is listed; tagged Rental fleet from the dialog → nothing untraced', /CAE\/PRD\/2026\/990/.test(u0) && /tagged/.test(toast()) && /Everything is traced/.test($('#ptcnt').textContent), [u0.slice(0, 200), toast(), global.ERRS]);
  click($('#pttb .chip[data-t="prods"]')); await wait(30); click($('#ptl tr.go[data-p="CAE/PRD/2026/990"]')); await wait(300);
  const fa = !!$('#ptfa'); click($('#ptfa')); await wait(400);
  ok('B20P9 rental fleet production: "Add to fixed assets (SCF)" → asset made, button gone', fa && /Fixed asset FA-SCF-0001 added/.test(toast()) && !$('#ptfa') && /FA-SCF-0001/.test(dlg()), [fa, toast(), dlg().slice(0, 300), global.ERRS]);
  await login('psv@p.com'); click(tile('trace')); await wait(300);
  ok('B20P10 PS View: trace list without money (no Cost of goods / Profit columns), the chain opens', /CAE\/J\/2026\/4920/.test($('#ptl').textContent) && !/Cost of goods|Profit/.test($('#ptl').textContent), $('#ptl').textContent.slice(0, 300));
  await login('acc@p.com'); click(tile('receivables')); await wait(300); click($('#rvtb .chip[data-t="pl"]')); await wait(50);
  const rv = $('#rvl').textContent; w.viewFa('pl'); await wait(400);
  ok('B20P11 Job P/L table and company P/L have the Cost of goods column', /Cost of goods/.test(rv) && /Cost of goods/.test($('#fal').textContent), [rv.slice(0, 200), $('#fal').textContent.slice(0, 300)]);
  console.log('page-b20', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/NOACCESS|STALE|BADINPUT/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
