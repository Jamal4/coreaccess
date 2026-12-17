// B40: Timesheets (the page + the REAL server in jsdom) (the page + the REAL server in jsdom): node pg_b40.js <dir with .gs + Office.html>
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {}
  PE.clock.db = PD; PE.clock.now = Date.now();
  PD.insert('Staff', [{ StaffID: 'STF-0001', Name: 'Jamal Uddin' }, { StaffID: 'STF-0002', Name: 'Md. Junaid' }]);
  nextIds(PD, 'Q', 4, new Date());
  [['RL-STD-20', 'Ringlock', 'Yes', 'No'], ['BD-ST-207', 'Board', 'Yes', 'Yes'], ['TC-TUBE-3', 'Tube & coupler', 'Yes', 'Yes'], ['SV-TRANS', 'Service', 'No', 'No'], ['SV-AREA-M2', 'Service', 'No', 'No'], ['SV-ERECT', 'Service', 'No', 'No']].forEach(function (x) {
    PD.update('Items', must(PD, 'Items', 'ItemCode', x[0]), { Category: x[1], ForHire: x[2], ForSale: x[3], SalePrice: x[0] === 'TC-TUBE-3' ? 1250 : '' }); });
  oQeScopeAdd_(PD); upgradeMP(PD);
  ['dir@p.com|D', 'sales@p.com|AC3', 'view@p.com|SC1', 'yard@p.com|YW2'].forEach(function (x) { var p = x.split('|'), a = p[1] === 'D' ? oDir_() : p[1] === 'AC3' ? { AC: 3, SC: 2 } : p[1] === 'SC1' ? { SC: 1 } : { YW: 2, PS: 1 };
    oSaveLogin_(PE, { email: p[0], name: p[0].split('@')[0] + ' user', depts: a, password: 'GoodPass1' }); });
  upgradeMP(PD); PD.insert('Customers', [{ CustID: 'CUST-0901', Name: 'TEST Client', Status: 'Active' }]); PD.insert('Sites', [{ SiteID: 'SITE-0901', CustID: 'CUST-0901', Project: 'TEST site', Address: 'x' }]);
  PD.insert('Quotes', [{ QuoteNo: 'CAE/Q/2026/901', QuoteType: 'Manpower', CustID: 'CUST-0901', SiteID: 'SITE-0901', Status: 'Accepted', BillCycle: 'Twice a month', HourRate: 150, DayHours: 10, OTMult: 1.5 }]);
  PD.insert('Jobs', [{ JobNo: 'CAE/J/2026/901', QuoteNo: 'CAE/Q/2026/901', CustID: 'CUST-0901', SiteID: 'SITE-0901', JobType: 'Manpower', Status: 'Active' }]);
  var PMADE = 0; QF5_STUB_ = { make: function (d, w, n) { var u = 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view'; d.update('Quotes', must(d, 'Quotes', 'QuoteNo', n), { PDF: u }); return { url: u, file: 'x.pdf', placeholders: 0 }; }, drive: { name: function () { return ''; }, trash: function () {} } };`);
let calls = [], TT0 = '';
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
  let dom = makeDom(), w = dom.window, d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const change = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const key = (el, k) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
  const focus = el => { el.focus(); el.dispatchEvent(new w.FocusEvent('focusin', { bubbles: true })); el.dispatchEvent(new w.FocusEvent('focus')); };
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const pickOp = txt => $$('#qepick .op').find(b => b.textContent.indexOf(txt) >= 0);
  const row = i => $('#qerows tr[data-r="' + i + '"]'), cell = (i, f) => row(i).querySelector('[data-f="' + f + '"]');
  const db = s => V(s);
  const sizes = no => db("PD.rows('QuoteLines').filter(function(l){return l.QuoteNo==='" + no + "'}).sort(function(a,b){return a.LineNo-b.LineNo}).map(function(l){return String(l.SizeText||'')}).join('|')");
  await login('sales@p.com'); await wait(30);
  ok('T1 the Timesheets tile is there', !!tile('timesheets'));
  click(tile('timesheets')); await wait(80);
  const tr = $('#tlist tr.go'); ok('T2 the Manpower job is listed', !!tr && /CAE\/J\/2026\/901/.test(tr.textContent), $('#tlist') && $('#tlist').textContent);
  click(tr); await wait(100);
  ok('T3 job screen: entry table, bill block, cycle buttons "1st–15th" / "16th–end" / all, PDF button', !!$('#tsrows') && !!$('#tsbill') && /Bill 1st–15th/.test($('#tsbill').textContent) && /Bill 16th–end/.test($('#tsbill').textContent) && /Bill all/.test($('#tsbill').textContent) && !!$('#tspdf'));
  click($('#tsadd')); await wait(20);
  const f = k => $('#tsrows [data-f="' + k + '"][data-i="0"]'), today = db('oDayOf_(PE.clock.now)');
  ok('T4 a new row starts with the quote rate (150, Normal)', f('r') && f('r').value === '150' && f('t').value === 'Normal', f('r') && f('r').value);
  change(f('d'), today); type(f('w'), 'Ali'); type(f('q'), '8'); await wait(10);
  ok('T5 line total updates as hours × rate (8 × 150 = 1,200)', /1,?200/.test($('#tsrows tr[data-i="0"] .tsa').textContent), $('#tsrows tr[data-i="0"] .tsa').textContent);
  ok('T6 day-minimum suggestion (8 h of a 10-hour day) is shown, nothing forced', /10/.test($('#tshint').textContent) && f('q').value === '8', $('#tshint').textContent);
  click($('#tssave button') || $('#tssave')); await wait(100);
  ok('T7 saved: the entry has its number and stays open', db("PD.rows('Timesheet').length") === 1 && db("PD.rows('Timesheet')[0].Status") === 'Open' && db("PD.rows('Timesheet')[0].Amount") === 1200, [toast(), db("JSON.stringify(PD.rows('Timesheet'))")]);
  click($('#tsbill .tspb[data-k="z"]')); await wait(150);
  ok('T8 Bill all ticks the entry and shows the invoice lines (subtotal 1,200)', /1,?200/.test($('#tsplan').textContent) && !$('#tsmk').disabled, $('#tsplan').textContent);
  click($('#tsmk')); await wait(40);
  const ys = $$('.dlg button, dialog button, .modal button').find(b => /Create|Yes|OK|Confirm/i.test(b.textContent) && !/Cancel/i.test(b.textContent));
  click(ys); await wait(150);
  ok('T9 invoice made: one Draft Service invoice, entry Billed with its number', db("PD.rows('Invoices').filter(function(i){return i.Kind==='Service'}).length") === 1 && db("PD.rows('Timesheet')[0].Status") === 'Billed' && /CAE\/INV/.test(db("PD.rows('Timesheet')[0].InvNo")), [toast(), db("JSON.stringify(PD.rows('Timesheet'))")]);
  ok('T10 the billed row (invoice unpaid) shows its number and the Billed mark, has input boxes but no invoice tick-box (B41)', !!$('#tsrows [data-f="q"][data-i="0"]') && !$('#tsrows tr[data-i="0"] .tsck') && /CAE\/INV/.test($('#tsrows').textContent) && /Billed/.test($('#tsrows').textContent), [!!$('#tsrows [data-f="q"][data-i="0"]'), $('#tsrows').textContent]);
  type($('#tsrows [data-f="q"][data-i="0"]'), '9'); await wait(10); click($('#tssave button') || $('#tssave')); await wait(150);
  ok('T16 B41: editing the billed row (8 -> 9 h) and Save updates the entry (1,350, still Billed) and the invoice line (9 h); the toast names the invoice', db("PD.rows('Timesheet')[0].Amount") === 1350 && db("PD.rows('Timesheet')[0].Status") === 'Billed' && db("PD.rows('InvoiceLines').filter(function(l){return String(l.InvNo)===String(PD.rows('Timesheet')[0].InvNo)})[0].Qty") === 9 && /updated/.test(toast()), [toast(), db("JSON.stringify(PD.rows('InvoiceLines'))")]);
  ok('T11 CR: a Save in flight blocks a second Save (guard outside the button, cleared on success and failure)', /function tsSaveGo\(\)\{if\(TS\.saving\)return;/.test(html) && (html.match(/TS\.saving=false;/g) || []).length >= 3 && /\(TS\.saving\?' disabled':''\)/.test(html));
  ok('T12 CR: deleting a saved entry while other rows are unsaved is blocked, and the delete sends the entry version', /if\(tsDirty\(\)\)return tsErr\('Save your changes first, then delete this entry\.'\)/.test(html) && /officeTsDel',S\.token,TS\.v\.job\.no,r\.id,r\.v/.test(html));
  ok('T13 CR: a new plan request drops the old plan and disables Create invoice until it arrives; the bill carries the previewed totals', /function tsPlan\(\)\{[^]*?TS\.plan=null;var mk0=[^]*?mk0\.disabled=true/.test(html) && /a\.expect=\{sub:p\.sub,total:p\.total,adv:p\.adv\}/.test(html));
  ok('T14 CR: a new row carries its own id (cid) from the moment it is made and a Save sends it, so a Save sent again never adds the row twice; the row saved in T7 was stored with it', /function tsNew\(from\)\{[^]*?cid:acNonce\(\)/.test(html) && /else o\.cid=r\.cid;/.test(html) && /^[a-z0-9]{16,40}$/.test(String(db("PD.rows('Timesheet')[0].Cid"))), db("PD.rows('Timesheet')[0].Cid"));
  ok('T15 CR: an entry in Billing (a bill under way) is locked on the page like a billed one, with its own mark', /if\(!tsEd\(r\)\|\|!W\)return/.test(html) && /Billing…/.test(html) && /if\(!r\|\|!tsEd\(r\)\)return;r\[f\]=t\.value/.test(html));
  const html2 = d.documentElement.outerHTML; try { require('fs').writeFileSync(process.env.PREVIEW || '/tmp/Office_B40_preview.html', html2); } catch (e) {}
  console.log('page', pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
