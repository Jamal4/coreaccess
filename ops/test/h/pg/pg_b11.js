// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 11: AC › Receivables & job P/L screen + B11-fix (staff logins on a personal Google account = not the script owner: every page call must be on the web list)
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {}
  PE.clock.db = PD; PE.clock.now = Date.now();
  PD.insert('Staff', [{ StaffID: 'STF-0001', Name: 'Jamal Uddin' }]);
  ['acc@p.com|AC2', 'pr@p.com|PR2', 'sc@p.com|SC2'].forEach(function (x) { var p = x.split('|'), a = p[1] === 'AC2' ? { AC: 2 } : p[1] === 'PR2' ? { PR: 2 } : { SC: 2 };
    oSaveLogin_(PE, { email: p[0], name: p[0].split('@')[0] + ' user', depts: a, password: 'GoodPass1' }); });
  var PMADE = 0; QF5_STUB_ = { make: function (d, w, n) { PDF_SPECS[w](d, n); return { url: 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view', file: 'x.pdf', placeholders: 0 }; } };
  var T0_ = oQDn_(oDayOf_(PE.now())), DY_ = function (k) { return oDayCell_(oQDay_(T0_ + k)); };
  PD.insert('Customers', [{ CustID: 'CUST-0951', Name: 'Page Alpha Ltd', Phone: '017', Status: 'Active' }]);
  PD.insert('Jobs', [{ JobNo: 'CAE/J/2026/951', CustID: 'CUST-0951', JobType: 'Sale', Status: 'Completed' }, { JobNo: 'CAE/J/2026/952', CustID: 'CUST-0951', JobType: 'Rental', Status: 'On hire' }]);
  PD.insert('Invoices', [{ InvNo: 'CAE/INV/2026/951', Kind: 'Sale', InvDate: DY_(-70), DueDate: DY_(-63), CustID: 'CUST-0951', JobNo: 'CAE/J/2026/951', VATPct: 0.15, Status: 'Sent' },
    { InvNo: 'CAE/INV/2026/952', Kind: 'Hire', InvDate: DY_(-3), DueDate: DY_(4), CustID: 'CUST-0951', JobNo: 'CAE/J/2026/952', VATPct: 0.15, Status: 'Sent' }]);
  PD.insert('InvoiceLines', [{ LineID: 'IL-0951', InvNo: 'CAE/INV/2026/951', Qty: 10, Rate: 200 }, { LineID: 'IL-0952', InvNo: 'CAE/INV/2026/952', Qty: 1, Rate: 1000 }]);
  PD.insert('Suppliers', [{ SupID: 'SUP-0951', Name: 'Page Vendor', Status: 'Active' }]);
  PD.insert('Bills', [{ BillID: 'BILL-00951', SupID: 'SUP-0951', BillDate: DY_(-60), JobNo: 'CAE/J/2026/951', Amount: 800, VAT: 0, Status: 'Unpaid' }]);
  PD.insert('Expenses', [{ ExpID: 'EXP-00951', ExpDate: DY_(-60), Category: 'Labour', JobNo: 'CAE/J/2026/951', Payee: 'Crew', Amount: 200 }]);`);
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
  ctx.__active = 'staff.personal@gmail.com'; // a staff login: the web app runs as the owner, the person at the keyboard is someone else (live: no active user)
  let dom = makeDom(), w = dom.window, d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const called = [...new Set([...html.matchAll(/(?:call\(|tbCall\('\w+',)'(office\w+)'/g)].map(m => m[1]))], api = V('OFFICE_WEB_API_');
  ok('B11P0 every server call the page makes is on the web list (a staff login is never the script owner)', called.every(f => api.indexOf(f) >= 0) && called.length > 60, called.filter(f => api.indexOf(f) < 0));
  await login('acc@p.com');
  ok('B11P1 Accounts: Receivables tile ready (no SOON)', !!tile('receivables') && !tile('receivables').querySelector('.soon'));
  click(tile('receivables')); await wait(150);
  const rows = $$('#rvl tbody tr'), alpha = rows.find(r => /Page Alpha Ltd/.test(r.textContent));
  ok('B11P2 who owes: Alpha row = 61-90 2,300.00 + not due 1,150.00, open + net 3,450.00; total row; PDF + Print', !!alpha && alpha.children[1].textContent === '1,150.00' && alpha.children[4].textContent === '2,300.00' && alpha.children[8].textContent === '3,450.00' &&
    /Total/.test(rows[rows.length - 1].textContent) && !!$('#rvpdf') && !!$('#rvpr') && !(global.ERRS || []).length, [alpha && alpha.textContent, global.ERRS]);
  type($('#rvq'), 'nobody-here'); await wait(5);
  ok('B11P3 search filters (no total row while searching)', /No customer matches/.test($('#rvl').textContent) && !/Total/.test($('#rvl').textContent));
  type($('#rvq'), 'alpha'); await wait(5); click($$('#rvl tr.go')[0]); await wait(20);
  ok('B11P4 customer dialog: open documents oldest first with days late, not-due shown', $$('#dlg tbody tr').length === 2 && /CAE\/INV\/2026\/951/.test($$('#dlg tbody tr')[0].textContent) && /63/.test($$('#dlg tbody tr')[0].textContent) && /not due/.test($$('#dlg tbody tr')[1].textContent), $('#dlg') && $('#dlg').textContent.slice(0, 300));
  w.closeDlg(); click($('#rvpdf')); await wait(150);
  ok('B11P5 PDF made', calls.indexOf('officeRecvPdf') >= 0 && /PDF/.test(toast()), toast());
  type($('#rvq'), ''); click($$('#rvtb .chip')[1]); await wait(20);
  const jr = $$('#rvl tr.go').find(r => /951/.test(r.textContent));
  ok('B11P6 job P/L tab: J/951 income 2,000.00, bills 800.00, expenses 200.00, no cost of goods (B20 column), P/L 1,000.00 = 50%', !!jr && jr.children[3].textContent === '2,000.00' && jr.children[4].textContent === '800.00' && jr.children[6].textContent === '200.00' && jr.children[7].textContent === '—' && jr.children[8].textContent === '1,000.00' && jr.children[9].textContent === '50%', jr && jr.textContent);
  click(jr); await wait(150);
  ok('B11P7 job drill-down: invoice, bill, expense listed with P/L', /P\/L/.test($('#rvj').textContent) && /CAE\/INV\/2026\/951/.test($('#rvj').textContent) && /Page Vendor/.test($('#rvj').textContent) && /Labour/.test($('#rvj').textContent), $('#rvj').textContent.slice(0, 300));
  w.closeDlg();
  dom = makeDom(); w = dom.window; d = w.document; await login('sc@p.com');
  ok('B11P8 Sales login: no Receivables tile', !tile('receivables'));
  dom = makeDom(); w = dom.window; d = w.document; global.ERRS = []; await login('pr@p.com'); click(tile('pos')); await wait(150);
  ok('B11P9 B11-fix: a PR staff login (not the script owner) opens Purchase orders (no NOACCESS)', /No purchase orders yet/.test($('#pol').textContent) && !global.ERRS.length, [$('#pol').textContent.slice(0, 100), global.ERRS]);
  console.log('page-b11', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/NOACCESS|STALE|BADINPUT/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
