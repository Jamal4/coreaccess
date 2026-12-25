// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 13: AC › Supplier bills & payments: outgoing cheque / pay order cleared, edit / deactivate a vendor
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {}
  PE.clock.db = PD; PE.clock.now = Date.now();
  PD.insert('Staff', [{ StaffID: 'STF-0001', Name: 'Jamal Uddin' }]);
  ['acc@p.com|2', 'acv@p.com|1'].forEach(function (x) { var p = x.split('|'); oSaveLogin_(PE, { email: p[0], name: p[0].split('@')[0] + ' user', depts: { AC: +p[1] }, password: 'GoodPass1' }); });
  var T0_ = oQDn_(oDayOf_(PE.now())), DY_ = function (k) { return oDayCell_(oQDay_(T0_ + k)); };
  PD.insert('Suppliers', [{ SupID: 'SUP-0971', Name: 'Page Steel Ltd', Phone: '0171', Status: 'Active' }, { SupID: 'SUP-0972', Name: 'Page Pipe Co', Phone: '0172', Status: 'Active' }]);
  PD.insert('Payments', [{ PayID: 'CAE/PV/2026/971', Direction: 'Out', PartyType: 'Supplier', PartyID: 'SUP-0971', PayDate: DY_(-2), Method: 'Cheque', RefNo: 'CHQ-971', Bank: 'City', Amount: 500, ChequeStatus: 'Pending', Mushak66Received: 'NA' },
    { PayID: 'CAE/PV/2026/972', Direction: 'Out', PartyType: 'Supplier', PartyID: 'SUP-0972', PayDate: DY_(-2), Method: 'Pay order', RefNo: 'PO-972', Bank: 'City', Amount: 300, ChequeStatus: 'Pending', Mushak66Received: 'NA' }]);
  PD.insert('Bills', [{ BillID: 'BILL-00972', SupID: 'SUP-0972', BillDate: DY_(-5), Amount: 800, VAT: 0, Status: 'Unpaid' }]);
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
  ctx.__active = 'staff.personal@gmail.com'; // a staff login: the web app runs as the owner, the person at the keyboard is someone else (live: no active user)
  let dom = makeDom(), w = dom.window, d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const called = [...new Set([...html.matchAll(/(?:call\(|tbCall\('\w+',)'(office\w+)'/g)].map(m => m[1]))], api = V('OFFICE_WEB_API_');
  ok('B13P0 every server call the page makes is on the web list (cleared / vendor calls included)', called.every(f => api.indexOf(f) >= 0) && ['officePayCleared', 'officeSupSave', 'officeSupActive'].every(f => called.indexOf(f) >= 0), called.filter(f => api.indexOf(f) < 0));
  await login('acc@p.com'); click(tile('bills')); await wait(150);
  const tab = k => { click($('#actb .chip[data-k="' + k + '"]')); };
  const card = c => $('#acl tr.go[data-k="' + c + '"]');
  tab('pays'); await wait(10); click(card('CAE/PV/2026/971')); await wait(20);
  ok('B13P1 pending cheque payment: "cheque pending" + Cheque cleared button', /cheque pending/.test($('#acv').textContent) && !!$('#apcl') && /Cheque cleared/.test($('#apcl').textContent), $('#acv') && $('#acv').textContent.slice(0, 200));
  click($('#apcl')); await wait(300);
  ok('B13P2 cleared: the view says cleared, no button; saved on the server', /cleared/.test($('#acv').textContent) && !$('#apcl') && V("find(PD.rows('Payments'), 'PayID', 'CAE/PV/2026/971').ChequeStatus") === 'Cleared' && /cheque cleared/.test(toast()), [$('#acv') && $('#acv').textContent.slice(0, 200), toast(), global.ERRS]);
  w.viewAc('pays', true); await wait(10); click(card('CAE/PV/2026/972')); await wait(20);
  ok('B13P3 pay order: "Pay order cleared" button', !!$('#apcl') && /Pay order cleared/.test($('#apcl').textContent), $('#apcl') && $('#apcl').textContent);
  w.viewAc('sups', true); await wait(10); click(card('SUP-0971')); await wait(20);
  ok('B13P4 vendor view: Edit vendor + Deactivate', !!$('#ase') && /Deactivate/.test($('#asx').textContent), $('#acv').textContent.slice(0, 200));
  click($('#ase')); await wait(10); const n0 = calls.length;
  type($('#ase1'), 'Page Steel Limited'); type($('#b50 [data-b50="c"] [data-k="email"]'), 'not-an-email'); click($('#dyes')); await wait(20);
  ok('B13P5 bad email refused on the page (no call)', /doesn.t look right/.test($('#derr').textContent) && calls.length === n0, $('#derr').textContent);
  type($('#b50 [data-b50="c"] [data-k="email"]'), 'acc@steel.test'); type($('#b50 [data-b50="c"] [data-k="name"]'), 'Mr Rahim'); type($('#ase6'), '000123456'); type($('#ase7'), '30 days'); click($('#dyes')); await wait(300);
  ok('B13P6 saved: view shows the new name, email, contact, BIN, terms', /Page Steel Limited/.test($('#acv').textContent) && /acc@steel\.test/.test($('#acv').textContent) && /Mr Rahim/.test($('#acv').textContent) && /000123456/.test($('#acv').textContent) && /30 days/.test($('#acv').textContent) && /saved/.test(toast()), [$('#acv') && $('#acv').textContent.slice(0, 300), global.ERRS]);
  click($('#asx')); await wait(10); click($('#dyes')); await wait(300);
  ok('B13P7 deactivated: inactive, no Record bill / Pay, "Make active" offered', /inactive/.test($('#acv').textContent) && !$('#asb') && !$('#asp') && /Make active/.test($('#asx').textContent) && /deactivated/.test(toast()), [$('#acv') && $('#acv').textContent.slice(0, 300), global.ERRS]);
  click($('#asx')); await wait(10); click($('#dyes')); await wait(300);
  ok('B13P8 active again: Record bill + Pay back', !!$('#asb') && !!$('#asp') && /Deactivate/.test($('#asx').textContent), $('#acv').textContent.slice(0, 200));
  w.viewAc('sups', true); await wait(10); click(card('SUP-0972')); await wait(20); click($('#asx')); await wait(10); click($('#dyes')); await wait(300);
  ok('B13P9 a vendor we owe: deactivate refused with the amount owed (dialog stays)', /still owe this vendor Tk 800\.00/.test($('#derr').textContent), $('#derr') && $('#derr').textContent);
  dom = makeDom(); w = dom.window; d = w.document; await login('acv@p.com'); click(tile('bills')); await wait(150);
  tab('pays'); await wait(10); click(card('CAE/PV/2026/972')); await wait(20); const noClr = !$('#apcl');
  w.viewAc('sups', true); await wait(10); click(card('SUP-0971')); await wait(20);
  ok('B13P10 AC View: no Cleared button, no Edit / Deactivate', noClr && !$('#ase') && !$('#asx'), $('#acv') && $('#acv').textContent.slice(0, 200));
  console.log('page-b13', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/NOACCESS|STALE|BADINPUT|SUPOWED/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
