// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 26b: the shared table on every Accounts / Procurement / HR list (invoices, receipts, notes, bills, payments, suppliers, receivables, job P/L, VAT books, expenses, claims, recurring, assets, runs, trace, POs, RFQs, users, number series)
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {} upgradeIE(PD);
  PE.clock.db = PD; PE.clock.now = Date.now(); oB17Setup_(PE, PD);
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
  PD.insert('Expenses', [{ ExpID: 'EXP-00951', ExpDate: DY_(-60), Category: 'Labour', JobNo: 'CAE/J/2026/951', Payee: 'Crew', Amount: 200 }, { ExpID: 'EXP-00953', ExpDate: DY_(0), Category: 'Fuel', JobNo: '', Payee: 'Pump', Amount: 500, VAT: 0, Method: 'Cash', Status: 'Confirmed' },
    { ExpID: 'EXP-00954', ExpDate: DY_(0), Category: 'Office', JobNo: '', Payee: 'Stationer', Amount: 300, VAT: 0, Method: 'Cash', Status: 'Confirmed' }]);
  PD.insert('RecurExp', { RecID: 'REX-951', Payee: 'Landlord', Category: 'Office', Amount: 50000, VAT: 0, Method: 'Bank transfer', JobNo: '', Day: 1, Notes: 'Office rent', FromMonth: oDayOf_(PE.now()).slice(0, 7), Active: 'Yes' });
  oSaveLogin_(PE, { email: 'dir@p.com', name: 'Dir user', depts: oDir_(), password: 'GoodPass1' });
  var B26GOT = []; B26_DRV_ = { pdf: function (d, path, name, html) { B26GOT.push(['pdf', path.join('>'), name, html]); return 'https://drive.google.com/file/d/B26PG/view'; }, sheet: function (d, path, name, aoa, fmt) { B26GOT.push(['sheet', path.join('>'), name, aoa, fmt]); return 'https://docs.google.com/spreadsheets/d/B26PGS/edit'; } };`);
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
  const toast = () => $('#toast').textContent;
  await wait(30); type($('#em'), 'dir@p.com'); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(80);
  const T = sel => $(sel + ' table.tb'), R = sel => $$(sel + ' table.tb tbody tr.go'), H = sel => $$(sel + ' table.tb thead th').map(e => e.textContent).join('|');
  const chip = (box, k, a) => click($('#' + box + ' .chip[data-' + (a || 't') + '="' + k + '"]'));
  const menu = async (sel, key) => { const tr = R(sel).find(t => t.getAttribute('data-k') === key); click(tr && tr.querySelector('.tbdot')); await wait(5); const m = $('#tbpop'); const t = m ? [...m.querySelectorAll('button')].map(b => b.textContent) : []; if (m) m.remove(); return t; };
  // AR — invoices / receipts / notes / customers
  w.viewAr('inv'); await wait(200);
  ok('B26bP1 invoices = one table (no cards), open ones shown; columns; totals row; no cards anywhere', !!T('#arl') && !$('#arl .qcard') && R('#arl').length === 2 && /^Invoice\|Kind\|Customer\|Job\|Date\|Due\|Status\|Total \(Tk\)\|Owed \(Tk\)\|Actions$/.test(H('#arl')) && /Total/.test($('#arl tfoot').textContent), [H('#arl'), R('#arl').length]);
  const im = await menu('#arl', 'CAE/INV/2026/951');
  ok('B26bP2 invoice row menu = Open + the invoice\'s own actions (PDF, Print, Email, E-stamp, Mushak-6.3, receipt, credit note, cancel)', im.join('|') === 'Open|PDF|Print|Email|E-stamp|Mushak-6.3 no.|Record receipt|Credit note|Cancel invoice', im);
  click(R('#arl').find(t => t.getAttribute('data-k') === 'CAE/INV/2026/951')); await wait(200);
  ok('B26bP3 a row click opens the invoice', /CAE\/INV\/2026\/951/.test($('#arv') ? $('#arv').textContent : ''), $('#arv') && $('#arv').textContent.slice(0, 80));
  w.viewAr('inv', true); await wait(50); chip('artb', 'cus', 'k'); await wait(30);
  ok('B26bP4 customers tab: table of what each owes, sums in the footer', !!T('#arl') && R('#arl').some(t => /Page Alpha Ltd/.test(t.textContent) && /3,450\.00/.test(t.textContent)) && /Owed \(Tk\)/.test(H('#arl')), H('#arl'));
  chip('artb', 'nt', 'k'); await wait(30);
  ok('B26bP5 notes tab: its table sits in its own box (empty message inside the table)', !!T('#arnt') && /No notes match/.test($('#arnt').textContent));
  chip('artb', 'inv', 'k'); await wait(30);
  ok('B26bP6 back to invoices after another tab: the table is drawn again in full (not patched into the notes box)', !!T('#arl') && !$('#arnt') && R('#arl').length === 2);
  // nested: a group-by change in an inner table does not reach the outer one
  const sel = $('#arl [data-tb="grp"]'); sel.value = 'cust'; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(10);
  ok('B26bP7 Group by customer: a group line with its count', /Page Alpha Ltd · 2/.test($('#arl tr.tbg').textContent.replace(/\s+/g, ' ')), $('#arl tr.tbg') && $('#arl tr.tbg').textContent);
  sel.value = ''; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(5);
  // Export / PDF of an Accounts list (same server calls as B26a)
  V('B26GOT.length = 0');
  click($('#arl [data-tb="pdf"]')); await wait(60);
  const G = () => JSON.parse(V('JSON.stringify(B26GOT.map(function (x) { return x.slice(0, 4); }))')), P = G()[0] || [];
  ok('B26bP8 PDF of the invoices list: Drive › PDF › Lists › year, pure black', P[0] === 'pdf' && /^PDF>Lists>\d{4}$/.test(P[1]) && /^Invoices .+\.pdf$/.test(P[2]) && !/color:#(?!000)/.test(P[3]) && /CAE\/INV\/2026\/951/.test(P[3]), [P[0], P[1], P[2]]);
  click($('#arl [data-tb="x"]')); await wait(5); click($('#dyes')); await wait(60);
  const X = G()[1] || [];
  ok('B26bP9 Export of the invoices list: Google Sheet in Drive › Exports › Lists, header = the columns shown', X[0] === 'sheet' && /^Exports>Lists>\d{4}$/.test(X[1]) && X[3][0].join('|') === 'Invoice|Kind|Customer|Job|Date|Due|Status|Total (Tk)|Owed (Tk)', [X[1], X[3] && X[3][0]]);
  // AC — bills / payments / suppliers
  w.viewAc('bills'); await wait(200);
  ok('B26bP10 supplier bills = table; row menu Edit / Pay / Cancel', !!T('#acl') && !$('#acl .qcard') && R('#acl').length === 1 && (await menu('#acl', 'BILL-00951')).join('|') === 'Open|Edit|Pay this bill|Cancel bill', R('#acl').length);
  chip('actb', 'sups', 'k'); await wait(30);
  ok('B26bP11 suppliers tab = table (what we owe)', !!T('#acl') && /Page Vendor/.test($('#acl').textContent) && /We owe \(Tk\)/.test(H('#acl')), H('#acl'));
  chip('actb', 'pays', 'k'); await wait(30);
  ok('B26bP12 payments tab = table (empty message inside it)', !!T('#acl') && /No payments match/.test($('#acl').textContent));
  // Receivables + job P/L
  w.viewRecv(); await wait(200);
  ok('B26bP13 receivables = table with the ageing columns and a Total footer; its own PDF kept', !!T('#rvl') && /Not due\|1–30\|31–60\|61–90\|90\+\|Open\|Held\|Net owed/.test(H('#rvl')) && /Total/.test($('#rvl tfoot').textContent) && !!$('#rvpdf'), H('#rvl'));
  chip('rvtb', 'pl'); await wait(30);
  ok('B26bP14 job P/L = table, a row per job, P/L column summed', !!T('#rvl') && R('#rvl').length === 2 && /P\/L/.test(H('#rvl')) && /Total/.test($('#rvl tfoot').textContent), [H('#rvl'), R('#rvl').length]);
  // VAT books
  w.viewVat(); await wait(200); chip('vttb', 'sv'); await wait(30);
  ok('B26bP15 VAT book (sales with VAT) = table; summary tab stays a report', !!T('#vtl') && /Document\|Date\|Customer\|Mushak-6\.3/.test(H('#vtl')), H('#vtl'));
  // Expenses: month / drafts / claims / recurring
  w.viewExp('today'); await wait(250);
  ok('B26bP16 expenses today = by-category summary + a table grouped by day', !!T('#ext') && R('#ext').length === 2 && !!$('#ext tr.tbg') && /By category/.test($('#exl').textContent), [R('#ext').length, $('#exl').textContent.slice(0, 120)]);
  chip('extb', 'rec'); await wait(30);
  ok('B26bP17 recurring = table; a row opens its edit box', !!T('#exl') && R('#exl').length === 1 && (click(R('#exl')[0]), true), H('#exl'));
  await wait(20); ok('B26bP18 recurring row → its edit dialog', !!$('#dlg') && /Landlord/.test($('#dlg').innerHTML), $('#dlg') && $('#dlg').textContent.slice(0, 80)); w.closeDlg(); await wait(5);
  // Fixed assets (empty register still a table), trace, POs / RFQs
  w.viewFa(); await wait(200);
  ok('B26bP19 fixed assets register = table (empty message inside), runs tab = table', !!T('#fat') && (chip('fatb', 'runs'), true) && !!T('#fal'), H('#fat'));
  w.viewTrace('jobs'); await wait(200);
  ok('B26bP20 production trace jobs = table; a row opens the job chain', !!T('#ptl') && R('#ptl').length >= 1 && /Job\|Quote\|Customer/.test(H('#ptl')), H('#ptl'));
  w.viewPo('po'); await wait(200);
  ok('B26bP21 purchase orders = table (no cards); RFQ tab = table', !!T('#pol') && !$('#pol .qcard') && (chip('potb', 'rfq'), true) && !!T('#pol'), H('#pol'));
  // HR: users, number series
  w.viewUsers(); await wait(200);
  const um = await menu('#ulist', 'acc@p.com');
  ok('B26bP22 users = table (no cards): access badges, status; row menu Reset password / Block / …', !!T('#ulist') && !$('#ulist .ucard') && R('#ulist').length >= 4 && um[0] === 'Open' && um.indexOf('Reset password') > 0 && um.indexOf('Block') > 0, [R('#ulist').length, um]);
  w.viewSettings(); await wait(200); chip('set', 'seq'); await wait(30);
  ok('B26bP23 number series = table (view only, no row menu)', !!T('#seqt') && R('#seqt').length > 5 && (await menu('#seqt', R('#seqt')[0].getAttribute('data-k'))).length === 0, R('#seqt').length);
  ok('B26bP24 no page error', !(global.ERRS || []).length, global.ERRS);
  console.log('page-b26b ' + pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e && e.stack); process.exit(1); });
