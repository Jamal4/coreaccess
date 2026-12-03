// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 17: AC › Expenses — record (VAT / cash / job / Office), day + month totals by category, recurring drafts -> confirm, site claims, cancel, PDF
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {} upgradeIE(PD);
  PE.clock.db = PD; PE.clock.now = Date.now();
  PD.insert('Staff', [{ StaffID: 'STF-0001', Name: 'Jamal Uddin' }, { StaffID: 'STF-0971', Name: 'Site Rahim', AppRole: 'Field' }]);
  ['acc@p.com|2', 'acv@p.com|1', 'ach@p.com|3'].forEach(function (x) { var p = x.split('|'); oSaveLogin_(PE, { email: p[0], name: p[0].split('@')[0] + ' user', depts: { AC: +p[1] }, password: 'GoodPass1' }); });
  var T0_ = oQDn_(oDayOf_(PE.now())), DY_ = function (k) { return oQDay_(T0_ + k); }, MON_ = DY_(0).slice(0, 7), PM_ = oB17MonAdd_(MON_, -1);
  PD.insert('Customers', { CustID: 'CUST-0971', Name: 'Page Client Ltd', Status: 'Active' }); PD.insert('Sites', { SiteID: 'SITE-0971', CustID: 'CUST-0971', Project: 'Page site', Address: 'x' }); ensureSiteLoc(PD, must(PD, 'Sites', 'SiteID', 'SITE-0971'));
  testQuote_(PD, 'CAE/Q/2026/971', 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 4, '', 250]], { CustID: 'CUST-0971', SiteID: 'SITE-0971' }); var JOB_ = quoteToJob(PD, 'CAE/Q/2026/971');
  oB17Setup_(PE, PD);
  var PMADE = 0, PSPEC = null; QF5_STUB_ = { make: function (d, w, n) { PSPEC = PDF_SPECS[w](d, n); return { url: 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view', file: 'x.pdf', placeholders: 0 }; } };
  PD.insert('RecurExp', { RecID: 'REX-971', Payee: 'Landlord', Category: 'Office', Amount: 50000, VAT: 0, Method: 'Bank transfer', JobNo: '', Day: 1, Notes: 'Office rent', FromMonth: MON_, Active: 'Yes' });
  PD.insert('Expenses', { ExpID: 'EXP-09701', ExpDate: oDayCell_(DY_(0)), Category: 'Fuel', JobNo: JOB_, Payee: 'Pump', Amount: 500, VAT: 0, Method: 'Cash', Status: 'Confirmed' });
  PD.insert('ExpenseClaims', { ClaimID: 'CL-0971', ClaimDate: oDayCell_(DY_(-1)), StaffID: 'STF-0971', JobNo: JOB_, Category: 'Transport', Payee: 'Van', Amount: 700, ReceiptPhoto: 'ExpenseClaims_Images/a.jpg', Status: 'Submitted' });
`);
let calls = [];
function makeDom() {
  const dom = new JSDOM(html.replace(/<script>/, '<script>window.__ok=1;'), { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://x.test/exec',
    beforeParse(w) {
      w.google = { script: { get run() { let ok = () => {}, fail = () => {};
        const p = new Proxy({}, { get(_, k) {
          if (k === 'withSuccessHandler') return f => { ok = f; return p; };
          if (k === 'withFailureHandler') return f => { fail = f; return p; };
          return (...args) => { calls.push(k); setTimeout(() => {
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
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const tab = async k => { click($('#extb .chip[data-t="' + k + '"]')); await wait(10); };
  const called = [...new Set([...html.matchAll(/call\('(office\w+)'|arPdf\('(office\w+)'/g)].map(m => m[1] || m[2]))], api = V('OFFICE_WEB_API_');
  const B17 = ['officeExpList', 'officeExpSave', 'officeExpConfirm', 'officeExpCancel', 'officeExpPicPut', 'officeExpClaim', 'officeRecSave', 'officeRecRun', 'officeExpPdf'];
  ok('B17P0 every server call the page makes is on the web list (all 9 expense calls used)', called.every(f => api.indexOf(f) >= 0) && B17.every(f => called.indexOf(f) >= 0), [called.filter(f => api.indexOf(f) < 0), B17.filter(f => called.indexOf(f) < 0)]);
  await login('acc@p.com');
  ok('B17P1 AC staff: Expenses tile live (no SOON)', !!tile('expenses') && !tile('expenses').querySelector('.soon'));
  click(tile('expenses')); await wait(400);
  const drafts = V("PD.rows('Expenses').filter(function (e) { return e.RecurID === 'REX-971'; }).length");
  ok('B17P2 opening the screen made this month\'s rent draft (toast, Drafts 1); This month shows the fuel expense with its category total', drafts === 1 && /draft/.test(toast()) && /Drafts\s*1/.test($('#extb').textContent) && /EXP-09701/.test($('#exl').textContent) && /Fuel/.test($('#exl').textContent) && /Tk 500\.00/.test($('#excnt').textContent),
    [drafts, toast(), $('#extb').textContent, $('#excnt').textContent, global.ERRS]);
  click($('#exnew')); await wait(20); const n0 = calls.length;
  type($('#expy'), 'Truck owner'); type($('#exka'), '1150'); click($('#exsv')); await wait(20);
  ok('B17P3 no category: refused on the page (no call)', /category/.test($('#exm2').textContent) && calls.length === n0, $('#exm2').textContent);
  pick($('#exct'), 'Transport'); pick($('#exkvt'), '1'); type($('#exkv'), '150'); pick($('#exj2'), V('JOB_')); pick($('#exkm'), 'Cheque'); click($('#exsv')); await wait(20);
  ok('B17P4 cheque without its no.: refused on the page', /cheque no/.test($('#exm2').textContent), $('#exm2').textContent);
  type($('#exkr'), 'CHQ-1'); type($('#exn'), 'lorry to site'); click($('#exsv')); await wait(400);
  const nw = V("JSON.stringify(PD.rows('Expenses').filter(function (e) { return e.Payee === 'Truck owner'; }).map(function (e) { return [e.Amount, e.VAT, e.Method, e.RefNo, e.JobNo === JOB_, e.Status]; }))");
  ok('B17P5 saved: Amount before VAT 1000 + VAT 150, cheque, on the job; month list + totals show it (Transport 1,150, total 1,650)', nw === '[[1000,150,"Cheque","CHQ-1",true,"Confirmed"]]' && /saved/.test(toast()) && /Transport/.test($('#exl').textContent) && /1,650\.00/.test($('#exl').textContent),
    [nw, toast(), $('#exl') && $('#exl').textContent.slice(0, 300), global.ERRS]);
  pick($('#exc'), 'Fuel'); await wait(10);
  ok('B17P6 category filter: Fuel only', /EXP-09701/.test($('#exl').textContent) && !/Truck owner/.test($('#exl').textContent), $('#exl').textContent.slice(0, 200));
  pick($('#exc'), ''); pick($('#exj'), '-'); await wait(10);
  ok('B17P7 Office-only filter: nothing (both are on the job)', /No expenses/.test($('#exl').textContent), $('#exl').textContent.slice(0, 200));
  pick($('#exj'), ''); await tab('draft'); const dr = $('#exl tr.go[data-k]');
  ok('B17P8 Drafts tab: the rent draft (Landlord, Tk 50,000)', !!dr && /Landlord/.test(dr.textContent) && /50,000\.00/.test(dr.textContent), $('#exl').textContent.slice(0, 200));
  click(dr); await wait(20); type($('#exkca'), '52000'); click($('#dyes')); await wait(400);
  const cf = V("JSON.stringify(PD.rows('Expenses').filter(function (e) { return e.RecurID === 'REX-971'; }).map(function (e) { return [e.Status, e.Amount, e.AmountOff]; }))");
  ok('B17P9 confirm with a new amount: Confirmed 52,000 (counts), no drafts left', cf === '[["Confirmed",52000,""]]' && /confirmed/.test(toast()) && !/Drafts\s*\d/.test($('#extb').textContent), [cf, toast(), $('#extb').textContent, global.ERRS]);
  await tab('claims'); click($('#exl tr.go[data-k="CL-0971"]')); await wait(20);
  ok('B17P10 claim dialog: by Site Rahim, Approve + Reject', /Site Rahim/.test($('#dlg').textContent) && !!$('#dyes') && !!$('#dsk'), $('#dlg') && $('#dlg').textContent.slice(0, 200));
  click($('#dyes')); await wait(400);
  const cl = V("JSON.stringify([find(PD.rows('ExpenseClaims'), 'ClaimID', 'CL-0971').Status, (function (e) { return [e.Method, e.Amount, e.Status]; })(find(PD.rows('Expenses'), 'ExpID', find(PD.rows('ExpenseClaims'), 'ClaimID', 'CL-0971').ExpID))])");
  ok('B17P11 approved in cash (petty cash) -> a confirmed expense', cl === '["Approved",["Cash",700,"Confirmed"]]' && /approved/.test(toast()), [cl, toast(), global.ERRS]);
  await tab('rec'); click($('#exrn')); await wait(20);
  type($('#exrp'), 'ISP'); pick($('#exrc'), 'Utilities'); type($('#exkra'), '2300'); pick($('#exkrvt'), '1'); type($('#exkrv'), '300'); type($('#exrd'), '5'); click($('#dyes')); await wait(500);
  const rx = V("JSON.stringify(PD.rows('RecurExp').filter(function (r) { return r.Payee === 'ISP'; }).map(function (r) { return [r.Amount, r.VAT, r.Day, r.Active]; }))");
  ok('B17P12 recurring added (2,000 + VAT 300, day 5) and listed', rx === '[[2000,300,5,"Yes"]]' && /ISP/.test($('#exl').textContent), [rx, $('#exl') && $('#exl').textContent.slice(0, 200), global.ERRS]);
  await tab('month'); click($('#expdf')); await wait(300);
  ok('B17P13 PDF of the month: made on the server (preview toast)', calls.indexOf('officeExpPdf') >= 0 && /PDF/.test(toast()) && V("PSPEC.docNo === 'EXP-' + MON_ && PSPEC.blocks.some(function (b) { return b.t === 'grid' && b.rows.some(function (r) { return r[1] === 'Transport'; }); })"), [toast(), global.ERRS]);
  click($('#exl tr.go[data-k="EXP-09701"]')); await wait(20);
  ok('B17P14 AC staff (level 2): expense view, no Cancel (head only)', /Pump/.test($('#dlg').textContent) && !$('#dyes'), $('#dlg') && $('#dlg').textContent.slice(0, 200));
  dom = makeDom(); w = dom.window; d = w.document; await login('ach@p.com'); click(tile('expenses')); await wait(400);
  click($('#exl tr.go[data-k="EXP-09701"]')); await wait(20); click($('#dyes')); await wait(20);
  ok('B17P15 head: cancel needs a reason', /reason/.test($('#derr').textContent), $('#derr') && $('#derr').textContent);
  type($('#exrsn'), 'entered twice'); click($('#dyes')); await wait(400);
  const cx = V("JSON.stringify((function (e) { return [e.Status, e.Amount, e.AmountOff]; })(find(PD.rows('Expenses'), 'ExpID', 'EXP-09701')))");
  ok('B17P16 cancelled: not counted (struck in the list, "1 cancelled" in the count)', cx === '["Cancelled","",500]' && /cancelled/.test($('#excnt').textContent), [cx, $('#excnt').textContent, global.ERRS]);
  dom = makeDom(); w = dom.window; d = w.document; await login('acv@p.com'); click(tile('expenses')); await wait(400);
  ok('B17P17 AC View: list, no Record expense; claims / recurring read only', !$('#exnew') && /EXP-/.test($('#exl').textContent), $('#exa') && $('#exa').innerHTML.slice(0, 200));
  console.log('page-b17', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/NOACCESS|STALE|BADINPUT/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
