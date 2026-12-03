// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 14: PS › Jobs — list, view, status, close + settlement
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {}
  PE.clock.db = PD; PE.clock.now = Date.now();
  PD.insert('Staff', [{ StaffID: 'STF-0001', Name: 'Jamal Uddin' }]);
  [['ps@p.com', { PS: 2 }], ['pv@p.com', { PS: 1 }], ['ah@p.com', { AC: 3, PS: 2 }]].forEach(function (x) { oSaveLogin_(PE, { email: x[0], name: x[0].split('@')[0] + ' user', depts: x[1], password: 'GoodPass1' }); });
  var T0_ = oQDn_(oDayOf_(PE.now())), DY_ = function (k) { return oDayCell_(oQDay_(T0_ + k)); };
  PD.insert('Customers', [{ CustID: 'CUST-0981', Name: 'Page Jobs Ltd', Status: 'Active' }]); PD.insert('Sites', { SiteID: 'SITE-0981', CustID: 'CUST-0981', Project: 'Page tower', Address: 'Banani' }); ensureSiteLoc(PD, must(PD, 'Sites', 'SiteID', 'SITE-0981'));
  testQuote_(PD, 'CAE/Q/2026/981', 'Rental', [['RL-STD-20', 'Ringlock standard 2.0 m', 'pc', 10, 1, 90]], { CustID: 'CUST-0981', SiteID: 'SITE-0981' });
  testQuote_(PD, 'CAE/Q/2026/982', 'Sale', [['TC-TUBE-3', 'MS tube 3.0 m', 'pc', 4, '', 250]], { CustID: 'CUST-0981', SiteID: 'SITE-0981' });
  var PJ1 = quoteToJob(PD, 'CAE/Q/2026/981'), PJ2 = quoteToJob(PD, 'CAE/Q/2026/982');
  postOpeningStock(PD, [{ ItemCode: 'RL-STD-20', Qty: Math.max(0, -stockAt(PD, 'RL-STD-20', LOC.YARD)) + 20 }, { ItemCode: 'TC-TUBE-3', Qty: Math.max(0, -stockAt(PD, 'TC-TUBE-3', LOC.YARD)) + 20 }], DY_(-60));
  postChallan(PD, createChallan(PD, { jobNo: PJ1, date: DY_(-20), lines: [{ itemCode: 'RL-STD-20', qty: 10 }] }));
  createChallan(PD, { jobNo: PJ2, date: DY_(-1), lines: [{ itemCode: 'TC-TUBE-3', qty: 4 }] });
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
  const J1 = V('PJ1'), J2 = V('PJ2'), row = n => $('#jbl tr.go[data-k="' + n + '"]');
  ok('B14P0 every server call the page makes is on the web list (job calls included)', called.every(f => api.indexOf(f) >= 0) && ['officeJobList', 'officeJobGet', 'officeJobStatus', 'officeJobClose'].every(f => called.indexOf(f) >= 0), called.filter(f => api.indexOf(f) < 0));
  await login('ps@p.com');
  ok('B14P1 PS Staff: Jobs tile ready (no SOON)', !!tile('jobs') && !tile('jobs').querySelector('.soon'), tile('jobs') && tile('jobs').outerHTML.slice(0, 200));
  click(tile('jobs')); await wait(150);
  ok('B14P2 list: both jobs, rental On hire with 10 on site, no Owed column for PS', !!row(J1) && !!row(J2) && /On hire/.test(row(J1).textContent) && /10/.test(row(J1).querySelector('td[data-t="On site"]').textContent) && !/Owed/.test($('#jbl thead').textContent), $('#jbl').textContent.slice(0, 300));
  click(row(J1)); await wait(150);
  ok('B14P3 view: settlement open (items on site, billing), on site 10 ours, Change status, no Close for PS Staff, no amounts', /Items still on site/.test($('#jbv').textContent) && /2 open/.test($('#jbv').textContent) && /Ours/.test($('#jbv').textContent) && !!$('#jbst') && !$('#jbcl') && !/Tk /.test($('#jbv').textContent), $('#jbv').textContent.slice(0, 400));
  click($('#jbst')); await wait(10); $('#jbs1').value = 'Off-hire'; $('#jbs1').dispatchEvent(new w.Event('change')); const dshow = !$('#jbsd').hidden; click($('#dyes')); await wait(300);
  ok('B14P4 status dialog: Off-hire shows the date, saves; the view says Off-hire', dshow && /is Off-hire/.test(toast()) && /Off-hire/.test($('#jbv').textContent), [toast(), global.ERRS]);
  click($('#jbst')); await wait(10); $('#jbs1').value = 'Completed'; click($('#dyes')); await wait(300);
  ok('B14P5 Completed with items on site: refused in the dialog', /still on site/.test($('#derr').textContent), $('#derr') && $('#derr').textContent);
  dom = makeDom(); w = dom.window; d = w.document; await login('ah@p.com'); click(tile('jobs')); await wait(150);
  ok('B14P6 AC Head: Owed column', /Owed/.test($('#jbl thead').textContent), $('#jbl thead').textContent);
  click(row(J2)); await wait(150); click($('#jbcl')); await wait(10);
  ok('B14P7 Sale job with a Draft challan: close dialog says finish / cancel first, button off', /Finish or cancel these first/.test($('#dlg').textContent) && $('#dyes').disabled, $('#dlg') && $('#dlg').textContent.slice(0, 300));
  click($('#dno')); click($('#jbb')); await wait(50); click(row(J1)); await wait(150); click($('#jbcl')); await wait(10);
  const nIn = $$('#dlg input[id^="jbw"]').length; click($('#dyes')); await wait(20); const e1 = $('#derr').textContent;
  $$('#dlg input[id^="jbw"]').forEach(e => { e.value = 'Agreed at handover'; }); click($('#dyes')); await wait(400);
  ok('B14P8 rental close: a reason per open point (items + billing), blank refused, then closed: view read only with the settlement notes', nIn === 2 && /Give a reason/.test(e1) && /is closed/.test(toast()) && /Closed/.test($('#jbv').textContent) && /Agreed at handover/.test($('#jbv').textContent) && !$('#jbst') && !$('#jbcl'), [nIn, e1, toast(), $('#jbv') && $('#jbv').textContent.slice(0, 300), global.ERRS]);
  dom = makeDom(); w = dom.window; d = w.document; await login('pv@p.com'); click(tile('jobs')); await wait(150); click($('#jbf .chip[data-f="all"]')); await wait(10); click(row(J2)); await wait(150);
  ok('B14P9 PS View: sees the job, no Change status / Close', /Page Jobs Ltd/.test($('#jbv').textContent) && !$('#jbst') && !$('#jbcl'), $('#jbv') && $('#jbv').textContent.slice(0, 200));
  console.log('page-b14', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/NOACCESS|STALE|BADINPUT|ITEMSOUT/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
