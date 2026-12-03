// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 18: AC › VAT / no-VAT books (summary, four books, money in / out, month, PDF) + VAT filter on Receivables & job P/L + B17 cosmetic (month box / selects)
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {} upgradeIE(PD);
  PE.clock.db = PD; PE.clock.now = Date.now();
  ['acc@p.com|2', 'acv@p.com|1'].forEach(function (x) { var p = x.split('|'); oSaveLogin_(PE, { email: p[0], name: p[0].split('@')[0] + ' user', depts: { AC: +p[1] }, password: 'GoodPass1' }); });
  var T0_ = oQDn_(oDayOf_(PE.now())), DY_ = function (k) { return oQDay_(T0_ + k); }, MON_ = DY_(0).slice(0, 7), PM_ = oB17MonAdd_(MON_, -1);
  PD.insert('Customers', { CustID: 'CUST-0981', Name: 'Page Client Ltd', Status: 'Active' }); PD.insert('Sites', { SiteID: 'SITE-0981', CustID: 'CUST-0981', Project: 'Page site', Address: 'x' }); ensureSiteLoc(PD, must(PD, 'Sites', 'SiteID', 'SITE-0981'));
  PD.insert('Suppliers', { SupID: 'SUP-0981', Name: 'Page VAT Supplier', Status: 'Active' });
  testQuote_(PD, 'CAE/Q/2026/981', 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 4, '', 250]], { CustID: 'CUST-0981', SiteID: 'SITE-0981' }); var JV_ = quoteToJob(PD, 'CAE/Q/2026/981');
  testQuote_(PD, 'CAE/Q/2026/982', 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 2, '', 300]], { CustID: 'CUST-0981', SiteID: 'SITE-0981', VATPct: 0 }); var JN_ = quoteToJob(PD, 'CAE/Q/2026/982');
  invoiceFromQuote(PD, JV_, {}); invoiceFromQuote(PD, JN_, {});
  var IV_ = PD.rows('Invoices').filter(function (i) { return i.JobNo === JV_; })[0].InvNo, IN_ = PD.rows('Invoices').filter(function (i) { return i.JobNo === JN_; })[0].InvNo;
  PD.update('Invoices', find(PD.rows('Invoices'), 'InvNo', IV_), { Status: 'Sent' }); PD.update('Invoices', find(PD.rows('Invoices'), 'InvNo', IN_), { Status: 'Sent' });
  PD.insert('Bills', { BillID: 'BILL-09801', SupID: 'SUP-0981', SupplierInvNo: 'SV-77', BillDate: oDayCell_(DY_(0)), Amount: 400, VAT: 60, JobNo: JV_, Status: 'Unpaid' });
  oB17Setup_(PE, PD); PD.insert('Expenses', { ExpID: 'EXP-09801', ExpDate: oDayCell_(DY_(0)), Category: 'Fuel', JobNo: JN_, Payee: 'Pump', Amount: 500, VAT: 0, Method: 'Cash', Status: 'Confirmed' });
  var PMADE = 0, PSPEC = null; QF5_STUB_ = { make: function (d, w, n) { PSPEC = PDF_SPECS[w](d, n); return { url: 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view', file: 'x.pdf', placeholders: 0 }; } };
`);
let calls = [];
function makeDom() {
  const dom = new JSDOM(html.replace(/<script>/, '<script>window.__ok=1;'), { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://x.test/exec',
    beforeParse(w) {
      w.google = { script: { get run() { let ok = () => {}, fail = () => {};
        const p = new Proxy({}, { get(_, k) {
          if (k === 'withSuccessHandler') return f => { ok = f; return p; };
          if (k === 'withFailureHandler') return f => { fail = f; return p; };
          return (...args) => { calls.push(k); (global.ARGS = global.ARGS || {})[k] = args.slice(1); if (k === 'officeB24') global.ARGS[args[1]] = args[2]; setTimeout(() => {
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
  const $ = s => d.querySelector(s);
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const pick = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const tab = async k => { click($('#vttb .chip[data-t="' + k + '"]')); await wait(10); };
  const L = () => $('#vtl').textContent, MON = V('MON_');
  const called = [...new Set([...html.matchAll(/call\('(office\w+)'|arPdf\('(office\w+)'/g)].map(m => m[1] || m[2]))], api = V('OFFICE_WEB_API_');
  ok('B18P0 every server call the page makes is on the web list (both VAT book calls used)', called.every(f => api.indexOf(f) >= 0) && ['officeVatList', 'officeVatPdf'].every(f => called.indexOf(f) >= 0), called.filter(f => api.indexOf(f) < 0));
  await login('acv@p.com');
  ok('B18P1 AC View: VAT / no-VAT books tile live (no SOON)', !!tile('vat') && !tile('vat').querySelector('.soon'));
  click(tile('vat')); await wait(300);
  ok('B18P2 Summary of this month: output VAT 150, input VAT 60, net payable 90; month box = this month, own width', /150\.00/.test(L()) && /60\.00/.test(L()) && /Net VAT payable/.test(L()) && /Tk 90\.00/.test(L()) && $('#vtm').value === MON && $('#vtm').classList.contains('fit') && /1 VAT invoice has no Mushak-6\.3/.test(L()),
    [L().slice(0, 400), $('#vtm').value, global.ERRS]);
  await tab('sv');
  ok('B18P3 Sales with VAT: the VAT invoice (1,000 + 150, "no 6.3 no."), not the other', new RegExp(V('IV_').replace(/\//g, '\\/')).test(L()) && !new RegExp(V('IN_').replace(/\//g, '\\/')).test(L()) && /1,150\.00/.test(L()) && /no 6\.3 no\./.test(L()), L().slice(0, 300));
  await tab('sn');
  ok('B18P4 Sales without VAT: the no-VAT invoice 600', new RegExp(V('IN_').replace(/\//g, '\\/')).test(L()) && /600\.00/.test(L()) && !new RegExp(V('IV_').replace(/\//g, '\\/')).test(L()), L().slice(0, 300));
  await tab('pv');
  ok('B18P5 Purchases with VAT: the bill (SV-77, 400 + 60); without VAT: the fuel expense 500', /BILL-09801/.test(L()) && /SV-77/.test(L()) && /460\.00/.test(L()) && !/EXP-09801/.test(L()), L().slice(0, 300));
  await tab('pn');
  ok('B18P5b Purchases without VAT: the fuel expense', /EXP-09801/.test(L()) && /Pump/.test(L()) && !/BILL-09801/.test(L()), L().slice(0, 300));
  type($('#vtq'), 'zzz'); await wait(10);
  ok('B18P6 search: nothing matches', /Nothing matches/.test(L()), L().slice(0, 200));
  type($('#vtq'), ''); pick($('#vtm'), V('PM_')); await wait(300);
  ok('B18P7 previous month: loaded again with that month, nothing in it', JSON.stringify(global.ARGS.officeVatList) === JSON.stringify([V('PM_')]) && /None in/.test(L()), [global.ARGS.officeVatList, L().slice(0, 200)]);
  pick($('#vtm'), MON); await wait(300); click($('#vtpdf')); await wait(300);
  ok('B18P8 PDF of the month: made on the server (VAT-<month>, summary grid)', JSON.stringify(global.ARGS.officeVatPdf) === JSON.stringify([MON]) && V("PSPEC.docNo === 'VAT-' + MON_ && PSPEC.folder === 'VAT books'") && /PDF/.test(toast()), [global.ARGS.officeVatPdf, toast(), global.ERRS]);
  click($('#vtb')); await wait(20); click(tile('receivables')); await wait(300);
  const RL = () => $('#rvl').textContent;
  ok('B18P9 Receivables: VAT filter (all by default) shows both invoices (1,150 + 600 = 1,750 open)', !!$('#rvvf') && $('#rvvf').value === '' && $('#rvvf').classList.contains('fit') && /1,750\.00/.test(RL()), [RL().slice(0, 300), global.ERRS]);
  pick($('#rvvf'), 'VAT'); await wait(300);
  ok('B18P10 VAT documents only: the server is asked for VAT, open 1,150', JSON.stringify(global.ARGS.officeRecvList) === '["VAT"]' && /1,150\.00/.test(RL()) && !/1,750\.00/.test(RL()) && /VAT documents only/.test($('#rvcnt').textContent), [global.ARGS.officeRecvList, RL().slice(0, 300)]);
  pick($('#rvvf'), 'NOVAT'); await wait(300); click($('#rvtb .chip[data-t="pl"]')); await wait(10);
  const jr = j => [...d.querySelectorAll('#rvl tr.go[data-k]')].filter(t => t.getAttribute('data-k') === j)[0];
  ok('B18P11 Job P/L without VAT: the no-VAT job income 600 − fuel 500, the VAT job shows nothing', /600\.00/.test(jr(V('JN_')).textContent) && /100\.00/.test(jr(V('JN_')).textContent) && !/1,000\.00|400\.00/.test(jr(V('JV_')).textContent), [jr(V('JN_')).textContent, jr(V('JV_')).textContent]);
  click(jr(V('JN_'))); await wait(300);
  ok('B18P12 job drill-down asks with the same filter', JSON.stringify(global.ARGS.officeJobPl) === JSON.stringify([V('JN_'), 'NOVAT']) && /Pump/.test($('#dlg').textContent), [global.ARGS.officeJobPl, $('#dlg') && $('#dlg').textContent.slice(0, 200)]);
  click($('#dno')); await wait(10); click($('#rvtb .chip[data-t="recv"]')); await wait(10); click($('#rvpdf')); await wait(300);
  ok('B18P13 receivables PDF carries the filter', JSON.stringify(global.ARGS.officeRecvPdf) === '["NOVAT"]' && V("/without VAT only/.test(PSPEC.blocks[0].sub)"), [global.ARGS.officeRecvPdf, global.ERRS]);
  click($('#rvb')); await wait(20); click(tile('expenses')); await wait(400);
  ok('B18P14 B17 cosmetic: Expenses month box + both filter selects take their own width (class fit, no 170 px cap)', $('#exm').classList.contains('fit') && !/max-width:170px/.test($('#exm').getAttribute('style') || '') && $('#exc').classList.contains('fit') && $('#exj').classList.contains('fit'), $('#exf') && $('#exf').innerHTML.slice(0, 300));
  console.log('page-b18', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/NOACCESS|STALE|BADINPUT/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
