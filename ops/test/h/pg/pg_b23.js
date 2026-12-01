// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 23: e-stamp / e-sign block — E-stamp button (Directors only), director picker, the call; seals in HR › Users & access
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
            try { ctx.__a = JSON.parse(JSON.stringify(args)); const r = V(k + '.apply(null, __a)'); ok(r === undefined ? null : JSON.parse(JSON.stringify(r))); }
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
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const key = (k) => d.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
  const toast = () => $('#toast').textContent;
  const login = async em => { dom = makeDom(); w = dom.window; d = w.document; await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  await login('sal@p.com'); w.viewQuote('CAE/Q/2026/002'); await wait(200);
  ok('B23P1 not a Director: no E-stamp button on the quote', !!$('#qpdf') && !$('[data-es]'));
  await login('dir@p.com'); w.viewQuote('CAE/Q/2026/002'); await wait(200);
  const eb = $('[data-es="Quote"]');
  ok('B23P2 Director: E-stamp button next to PDF / Print on the quote', !!eb && eb.getAttribute('data-esn') === 'CAE/Q/2026/002' && /E-stamp/.test(eb.textContent));
  calls = []; click(eb); await wait(80);
  const rad = $$('input[name=esd]'), dis = rad.filter(r => r.disabled).map(r => r.value), chk = rad.filter(r => r.checked).map(r => r.value);
  ok('B23P3 dialog lists the directors (Director / Chairman only), one without a signature cannot be picked, the one with a signature is picked', calls.includes('officeEStampList') && rad.map(r => r.value).join() === 'STF-904,STF-905' && dis.join() === 'STF-905' && chk.join() === 'STF-904' && !$('#dyes').disabled && /Page Sales/.test($('#dlg') ? $('#dlg').textContent : '') === false, [rad.map(r => r.value), dis, chk]);
  calls = []; click($('#dyes')); await wait(120);
  ok('B23P4 Make e-stamped PDF = one call officeEStampPdf(Quote, no, STF-904), dialog closed, toast', calls.filter(c => c === 'officeEStampPdf').length === 1 && JSON.stringify(ARGS.officeEStampPdf) === JSON.stringify(['Quote', 'CAE/Q/2026/002', 'STF-904']) && !$('#dyes') && /e-stamped PDF (saved in Drive|would open from Drive)/i.test(toast()), [ARGS.officeEStampPdf, toast(), global.ERRS]);
  w.viewUsers(); await wait(250);
  const sc = $$('#useals [data-seal]');
  ok('B23P5 HR › Users & access: a seal card per director (Add / Replace)', sc.length === 2 && /Seal \/ chop — Page MD/.test($('#useals').textContent) && /no own seal/.test($('#useals').textContent), $('#ustamp') && $('#ustamp').textContent.slice(0, 300));
  calls = []; click(sc[0]); await wait(80);
  ok('B23P6 the seal dialog loads that director\'s seal (officeSealGet) with seal wording', calls.includes('officeSealGet') && /Seal \/ chop — Page MD/.test($('#dlgt').textContent) && /e-stamped copy/.test($('#sgs').textContent), [calls, $('#dlgt') && $('#dlgt').textContent]);
  console.log('page-b23 ' + pass + '/' + (pass + fail)); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH ' + (e && e.stack || e)); process.exit(1); });
