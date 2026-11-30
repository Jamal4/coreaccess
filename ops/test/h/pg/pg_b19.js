// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 19: AC › Fixed assets & depreciation (register, add / edit, monthly run, undo, disposal, company P/L, PDF) + HR › Settings › Depreciation
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {} upgradeIE(PD);
  PE.clock.db = PD; PE.clock.now = Date.now();
  ['acc@p.com|2', 'ach@p.com|3', 'acv@p.com|1'].forEach(function (x) { var p = x.split('|'); oSaveLogin_(PE, { email: p[0], name: p[0].split('@')[0] + ' user', depts: { AC: +p[1] }, password: 'GoodPass1' }); });
  oSaveLogin_(PE, { email: 'dir@p.com', name: 'Dir user', depts: oDir_(), password: 'GoodPass1' });
  var T0_ = oQDn_(oDayOf_(PE.now())), DY_ = function (k) { return oQDay_(T0_ + k); }, MON_ = DY_(0).slice(0, 7);
  PD.insert('Settings', [{ Key: 'DepMCHMethod', Value: 'Straight-line' }, { Key: 'DepMCHRate', Value: 0.12 }]);
  PD.insert('Suppliers', { SupID: 'SUP-0991', Name: 'Page Machine Co', Status: 'Active' });
  PD.insert('Bills', { BillID: 'BILL-09901', SupID: 'SUP-0991', SupplierInvNo: 'PM-1', BillDate: oDayCell_(DY_(0)), Amount: 120000, VAT: 0, Status: 'Unpaid' });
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
  const toast = () => $('#toast').textContent;
  const login = async em => { dom = makeDom(); w = dom.window; d = w.document; await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const tab = async k => { click($('#fatb .chip[data-t="' + k + '"]')); await wait(300); };
  const L = () => $('#fal').textContent, MON = V('MON_'), dlg = () => ($('#dlg') || { textContent: '' }).textContent;
  const called = [...new Set([...html.matchAll(/call\('(office\w+)'|arPdf\('(office\w+)'/g)].map(m => m[1] || m[2]))], api = V('OFFICE_WEB_API_');
  const FC = ['officeFaList', 'officeFaGet', 'officeFaSave', 'officeFaCancel', 'officeFaRun', 'officeFaUndo', 'officeFaDispose', 'officeFaUndispose', 'officeFaPl', 'officeFaPdf'];
  ok('B19P0 every server call the page makes is on the web list (all 10 fixed-asset calls used)', called.every(f => api.indexOf(f) >= 0) && FC.every(f => called.indexOf(f) >= 0), [called.filter(f => api.indexOf(f) < 0), FC.filter(f => called.indexOf(f) < 0)]);
  await login('acv@p.com');
  ok('B19P1 AC View: Fixed assets tile live (no SOON)', !!tile('fa') && !tile('fa').querySelector('.soon'));
  click(tile('fa')); await wait(300);
  ok('B19P2 AC View: empty register, no Add / Run, PDF + Print there, rates line (machinery 12%, others not set)', /None yet/.test(L()) && !$('#faadd') && !$('#farun') && !!$('#fapdf') && /Machinery & equipment — Straight-line 12% a year/.test(L()) && /Vehicles — rate not set/.test(L()), [L().slice(0, 300), global.ERRS]);
  await login('acc@p.com'); click(tile('fa')); await wait(300);
  click($('#faadd')); await wait(20);
  pick($('#fac'), 'SCF'); const scOn = $('#fasc').style.display === ''; pick($('#fac'), 'MCH');
  ok('B19P3 Add asset form: class list with rates, scaffold item only for class Scaffold', /rate not set/.test($('#fac').textContent) && scOn && $('#fasc').style.display === 'none', $('#fac').textContent.slice(0, 200));
  type($('#fan'), 'Page welder'); pick($('#fabl'), 'BILL-09901'); const pre = $('#fak').value; type($('#fad'), V('DY_(0)'));
  click($('#fasv')); await wait(300);
  ok('B19P4 the bill fills the cost; saved -> FA-MCH-0001 in the register with its cost', pre === '120000' && /FA-MCH-0001/.test(toast()) && /FA-MCH-0001/.test(L()) && /1,20,000\.00/.test(L()) && V("PD.rows('Assets')[0].BillID") === 'BILL-09901', [pre, toast(), L().slice(0, 200), global.ERRS]);
  click($('#farun')); await wait(300);
  ok('B19P5 Run depreciation (first run): month box = this month, preview 1,200 for the welder', !!$('#frm') && $('#frm').value === MON && /1,200\.00/.test(dlg()) && !$('#dyes').disabled, [dlg().slice(0, 300), global.ERRS]);
  click($('#dyes')); await wait(300);
  ok('B19P6 posted: toast, register shows depreciation 1,200 / book value 1,18,800, posted up to this month, no Run button (next month not here yet)', /posted/.test(toast()) && /1,18,800\.00/.test(L()) && /posted up to/.test($('#facnt').textContent) && !$('#farun'), [toast(), L().slice(0, 300)]);
  click($('#fal tr.go[data-a="FA-MCH-0001"]')); await wait(300);
  ok('B19P7 asset view: bill + supplier, depreciation by month line, Edit; no Dispose for AC Staff', /BILL-09901/.test(dlg()) && /Page Machine Co/.test(dlg()) && /Depreciation by month/.test(dlg()) && !!$('#faed') && !$('#fads'), dlg().slice(0, 400));
  click($('#faed')); await wait(20);
  ok('B19P8 edit after a run: cost / date fixed (read only), class locked', $('#fak').readOnly && $('#fad').readOnly && $('#fac').disabled, null);
  type($('#fal2'), 'Workshop'); click($('#fasv')); await wait(300);
  ok('B19P8b location changed and saved', /saved/.test(toast()) && /Workshop/.test(L()), [toast(), global.ERRS]);
  await tab('pl');
  const PLT = () => $('#fal').textContent;
  ok('B19P9 Company P/L: 12 months to this month, depreciation 1,200 this month, capital bill shown apart (not a cost)', !!$('#faplm') && $('#faplm').value === MON && /1,200\.00/.test(PLT()) && /Capital purchases/.test(PLT()) && /BILL-09901/.test(PLT()) && /12 months/.test(PLT()), [PLT().slice(0, 500), global.ERRS]);
  click($('#fapdf')); await wait(300);
  ok('B19P10 PDF register: made on the server (FA-<day>, folder Fixed assets)', V("PSPEC.docNo === 'FA-' + DY_(0) && PSPEC.folder === 'Fixed assets'") && /PDF/.test(toast()), [toast(), global.ERRS]);
  await login('ach@p.com'); click(tile('fa')); await wait(300); await tab('runs');
  ok('B19P11 head: runs tab with Undo on the latest', !!$('#fal [data-u]') && /DEP-/.test(L()), L().slice(0, 300));
  click($('#fal [data-u]')); await wait(20); click($('#dyes')); await wait(50);
  const e1 = dlg(); type($('#furs'), 'Wrong rate'); click($('#dyes')); await wait(300);
  ok('B19P12 undo needs a reason, then the run is Undone (book value back to cost)', /Give a reason/.test(e1) && /undone/.test(toast()) && /Undone/.test(L()), [toast(), L().slice(0, 300)]);
  await tab('reg'); click($('#fal tr.go[data-a="FA-MCH-0001"]')); await wait(300); click($('#fads')); await wait(20);
  click($('#dyes')); await wait(30); const e2 = dlg();
  pick($('#fdk'), 'Scrapped'); type($('#fdw'), 'Burnt out'); click($('#dyes')); await wait(300);
  ok('B19P13 dispose: sold needs an amount / buyer; scrapped with a reason -> loss = book value, Disposed tab lists it', /Sold for: a number above 0/.test(e2) && /disposed/.test(toast()) && /loss Tk 1,20,000\.00/.test(toast()) && (await tab('disp'), /FA-MCH-0001/.test(L()) && /Scrapped/.test(L())), [e2.slice(0, 200), toast(), L().slice(0, 300)]);
  await login('dir@p.com'); click(tile('settings')); await wait(300); click($('#set .chip[data-t="dep"]')); await wait(20);
  ok('B19P14 HR › Settings › Depreciation: 12 fields, a blank method shows "— not set —" (nothing guessed), the set one shows Straight-line', $$('#sel [id^="sf_Dep"]').length === 12 && $('#sf_DepFURMethod').value === '' && /not set/.test($('#sf_DepFURMethod').textContent) && $('#sf_DepMCHMethod').value === 'Straight-line' && $('#sf_DepMCHRate').value === '12', $('#sel') && $('#sel').textContent.slice(0, 300));
  pick($('#sf_DepVEHMethod'), 'Reducing balance'); type($('#sf_DepVEHRate'), '20'); click($('#ses')); await wait(300);
  ok('B19P15 saving sends only the changed keys (method + rate of one class)', JSON.stringify(Object.keys(global.ARGS.officeSetSave[0].v).sort()) === '["DepVEHMethod","DepVEHRate"]' && /Saved: 2/.test(toast()), [global.ARGS.officeSetSave, toast()]);
  console.log('page-b19', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/NOACCESS|STALE|BADINPUT/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
